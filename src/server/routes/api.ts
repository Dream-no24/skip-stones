import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import {
  GAME_ID,
  dayNumber,
  utcDateKey,
  type CommentRequest,
  type CommentResponse,
  type InitResponse,
  type PickLakeResponse,
  type SubmitResponse,
} from '../../shared/api';
import {
  getBest,
  getLake,
  pickLake,
  getPlayers,
  getRank,
  getStreak,
  getTop,
  getYesterdayChamp,
  pickGhosts,
  sanitizeRun,
  submitRun,
  hasPlayed,
  getRun,
} from '../core/arcade';

export const api = new Hono();

const err = (message: string) => ({ status: 'error' as const, message });

api.get('/init', async (c) => {
  try {
    const d = utcDateKey();
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const [best, rank, players, top, ghosts, yesterdayChamp, streak, lake, played, myRun] = await Promise.all([
      getBest(d, username),
      getRank(d, username),
      getPlayers(d),
      getTop(d, 3),
      pickGhosts(d, username),
      getYesterdayChamp(d),
      getStreak(username, d),
      getLake(d),
      hasPlayed(d, username),
      getRun(d, username),
    ]);
    const bestRun = top[0] ? await getRun(d, top[0].user) : null;
    return c.json<InitResponse>({
      type: 'init',
      game: GAME_ID,
      dateKey: d,
      dayNum: dayNumber(d),
      postDay: Number((context.postData as { day?: number } | undefined)?.day) || undefined,
      username,
      best,
      mySkips: myRun?.data?.skips ?? 0,
      rank,
      players,
      top,
      ghosts,
      yesterdayChamp,
      streak,
      lake,
      played,
      bestRun,
    });
  } catch (e) {
    console.error('init error', e);
    return c.json(err('init failed'), 500);
  }
});

api.post('/submit', async (c) => {
  try {
    const username = await reddit.getCurrentUsername();
    if (!username) return c.json(err('login required'), 401);
    const body = await c.req.json<{ score?: unknown; data?: unknown }>();
    const run = sanitizeRun(body.score, body.data);
    if (!run) return c.json(err('bad run'), 400);
    const d = utcDateKey();
    if (await hasPlayed(d, username)) return c.json(err('already played today'), 409);
    const r = await submitRun(d, username, run.score, run.data);
    return c.json<SubmitResponse>({ type: 'submit', ...r });
  } catch (e) {
    console.error('submit error', e);
    return c.json(err('submit failed'), 500);
  }
});

async function ensureScoreThread(postId: string): Promise<string> {
  const key = `g:${GAME_ID}:scorethread:${postId}`;
  const have = await redis.get(key);
  if (have) return have;
  const c = await reddit.submitComment({
    id: postId as `t3_${string}`,
    text: 'Post your result as a reply to this comment. Which lake did you get, and did the fish behave?',
    runAs: 'APP',
  });
  try {
    await c.distinguish(true);
  } catch (e) {
    console.error('sticky error', e);
  }
  await redis.set(key, c.id);
  return c.id;
}

api.post('/comment', async (c) => {
  try {
    const { postId } = context;
    if (!postId) return c.json(err('no post'), 400);
    const body = await c.req.json<CommentRequest>();
    const text = String(body.text ?? '').slice(0, 400);
    if (!text) return c.json(err('empty'), 400);
    // Scores go in as replies under one pinned app comment (Devvit Rules), falling back to the post itself.
    let parent = postId as string;
    try {
      parent = await ensureScoreThread(postId);
    } catch (e) {
      console.error('score thread error', e);
    }
    await reddit.submitComment({ id: parent as `t1_${string}`, text, runAs: 'USER' });
    return c.json<CommentResponse>({ type: 'comment', ok: true });
  } catch (e) {
    console.error('comment error', e);
    return c.json<CommentResponse>({ type: 'comment', ok: false, message: String(e) }, 500);
  }
});

api.post('/pick-lake', async (c) => {
  try {
    const username = await reddit.getCurrentUsername();
    if (!username) return c.json(err('login required'), 401);
    const body = await c.req.json<{ variant?: unknown }>();
    const ok = await pickLake(utcDateKey(), username, Number(body.variant));
    return c.json<PickLakeResponse>({ type: 'pick', ok, message: ok ? undefined : 'only today\'s #1 can pick' });
  } catch (e) {
    console.error('pick error', e);
    return c.json<PickLakeResponse>({ type: 'pick', ok: false }, 500);
  }
});
