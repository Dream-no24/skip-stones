import { Hono } from 'hono';
import { context, reddit } from '@devvit/web/server';
import {
  GAME_ID,
  dayNumber,
  utcDateKey,
  type CommentRequest,
  type CommentResponse,
  type InitResponse,
  type SubmitResponse,
} from '../../shared/api';
import {
  getBest,
  getPlayers,
  getRank,
  getStreak,
  getTop,
  getYesterdayChamp,
  pickGhosts,
  sanitizeShots,
  submitRun,
} from '../core/arcade';

export const api = new Hono();

const err = (message: string) => ({ status: 'error' as const, message });

api.get('/init', async (c) => {
  try {
    const d = utcDateKey();
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const [best, rank, players, top, ghosts, yesterdayChamp, streak] = await Promise.all([
      getBest(d, username),
      getRank(d, username),
      getPlayers(d),
      getTop(d, 3),
      pickGhosts(d, username),
      getYesterdayChamp(d),
      getStreak(username, d),
    ]);
    return c.json<InitResponse>({
      type: 'init',
      game: GAME_ID,
      dateKey: d,
      dayNum: dayNumber(d),
      username,
      best,
      rank,
      players,
      top,
      ghosts,
      yesterdayChamp,
      streak,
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
    const body = await c.req.json<{ shots?: unknown }>();
    const shots = sanitizeShots(body.shots);
    if (!shots) return c.json(err('bad run'), 400);
    const r = await submitRun(utcDateKey(), username, shots);
    return c.json<SubmitResponse>({ type: 'submit', ...r });
  } catch (e) {
    console.error('submit error', e);
    return c.json(err('submit failed'), 500);
  }
});

api.post('/comment', async (c) => {
  try {
    const { postId } = context;
    if (!postId) return c.json(err('no post'), 400);
    const body = await c.req.json<CommentRequest>();
    const text = String(body.text ?? '').slice(0, 400);
    if (!text) return c.json(err('empty'), 400);
    await reddit.submitComment({ id: postId, text, runAs: 'USER' });
    return c.json<CommentResponse>({ type: 'comment', ok: true });
  } catch (e) {
    console.error('comment error', e);
    return c.json<CommentResponse>({ type: 'comment', ok: false, message: String(e) }, 500);
  }
});
