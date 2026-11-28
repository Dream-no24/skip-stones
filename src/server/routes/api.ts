import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { context, reddit, redis } from '@devvit/web/server';
import type {
  ApiErrorResponse,
  CommentResponse,
  Drawing,
  InitResponse,
  JudgeResponse,
  ReportResponse,
  ResultsResponse,
  SubmitResponse,
  VoteKind,
  VoteResponse,
} from '../../shared/api';
import { getDayInfo } from '../../shared/prompts';
import {
  getCurrentUsername,
  getTopDrawingsByMetric,
  getUserStreak,
  keysForDay,
  MAX_PAYLOAD_BYTES,
  parseDrawing,
  parseWinnersSummary,
  REPORT_HIDE_THRESHOLD,
  sanitizeStrokes,
} from '../core/daily';

export const api = new Hono();

function isVoteKind(val: unknown): val is VoteKind {
  return val === 'm' || val === 'c' || val === 's';
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

async function computeDescRank(
  zKey: string,
  member: string,
  totalDrawings: number
): Promise<number | null> {
  if (totalDrawings <= 0) return null;
  const ascRank = await redis.zRank(zKey, member);
  if (ascRank === undefined) return null;
  const card = await redis.zCard(zKey);
  const total = card > 0 ? card : totalDrawings;
  return Math.max(1, total - ascRank);
}

api.get('/init', async (c) => {
  try {
    const { dateStr, yesterdayStr, day, prompt } = getDayInfo();
    const k = keysForDay(dateStr);
    const yk = keysForDay(yesterdayStr);
    const username = await getCurrentUsername();

    const [
      countStr,
      votesStr,
      top3,
      yesterdayRaw,
      myDrawingId,
    ] = await Promise.all([
      redis.get(k.count),
      redis.get(k.votes),
      getTopDrawingsByMetric(dateStr, 'm', 3),
      redis.get(yk.winners),
      username ? redis.get(k.userDrawing(username)) : Promise.resolve(undefined),
    ]);

    let myDrawing: Drawing | null = null;
    if (myDrawingId) {
      myDrawing = parseDrawing(await redis.hGet(k.drawings, myDrawingId));
    }

    return c.json<InitResponse>({
      day,
      date: dateStr,
      prompt,
      username,
      hasDrawn: Boolean(myDrawing),
      myDrawing,
      top3,
      drawingsCount: Number.parseInt(countStr ?? '0', 10) || 0,
      votesCount: Number.parseInt(votesStr ?? '0', 10) || 0,
      yesterdayWinners: parseWinnersSummary(yesterdayRaw),
    });
  } catch (error) {
    console.error('GET /api/init error:', error);
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'Failed to load game state' },
      500
    );
  }
});

api.post('/submit', async (c) => {
  try {
    const username = await getCurrentUsername();
    if (!username) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Please sign in to Reddit to submit' },
        401
      );
    }

    const rawText = await c.req.text();
    if (rawText.length > MAX_PAYLOAD_BYTES) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Drawing payload too large' },
        413
      );
    }

    let body: unknown;
    try {
      body = JSON.parse(rawText);
    } catch {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Invalid JSON payload' },
        400
      );
    }

    if (!isPlainObject(body)) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Invalid request body' },
        400
      );
    }

    const strokes = sanitizeStrokes(body.strokes);
    if (!strokes) {
      return c.json<ApiErrorResponse>(
        {
          status: 'error',
          message: 'Drawing must contain 1 to 2000 valid points',
        },
        400
      );
    }

    const { dateStr, yesterdayStr } = getDayInfo();
    const k = keysForDay(dateStr);

    const existingId = await redis.get(k.userDrawing(username));
    if (existingId) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'You already submitted a drawing today' },
        409
      );
    }

    const id = randomUUID();
    const drawing: Drawing = {
      id,
      user: username,
      strokes,
      ts: Date.now(),
    };

    const [, , , , drawingsCount, streakData] = await Promise.all([
      redis.hSet(k.drawings, { [id]: JSON.stringify(drawing) }),
      redis.set(k.userDrawing(username), id),
      redis.zAdd(k.masterpiece, { member: id, score: 0 }),
      redis.zAdd(k.cursed, { member: id, score: 0 }),
      redis.incrBy(k.count, 1),
      redis.hGetAll(k.streak(username)),
    ]);

    const prevCount = Number.parseInt(streakData.count ?? '0', 10) || 0;
    let nextStreak = 1;
    if (streakData.last === dateStr) {
      nextStreak = Math.max(1, prevCount);
    } else if (streakData.last === yesterdayStr) {
      nextStreak = prevCount + 1;
    }

    await redis.hSet(k.streak(username), {
      last: dateStr,
      count: String(nextStreak),
    });

    return c.json<SubmitResponse>({
      drawing,
      streak: nextStreak,
      drawingsCount,
    });
  } catch (error) {
    console.error('POST /api/submit error:', error);
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'Failed to submit drawing' },
      500
    );
  }
});

api.get('/judge', async (c) => {
  try {
    const { dateStr } = getDayInfo();
    const k = keysForDay(dateStr);
    const username = await getCurrentUsername();

    const [allIds, myDrawingId, votedMap] = await Promise.all([
      redis.hKeys(k.drawings),
      username ? redis.get(k.userDrawing(username)) : Promise.resolve(undefined),
      username ? redis.hGetAll(k.voted(username)) : Promise.resolve({}),
    ]);

    const candidates = allIds.filter(
      (id) => id !== myDrawingId && !(id in votedMap)
    );

    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const a = candidates[i];
      const b = candidates[j];
      if (a !== undefined && b !== undefined) {
        candidates[i] = b;
        candidates[j] = a;
      }
    }

    const selected: Drawing[] = [];
    const batchSize = 16;

    for (
      let offset = 0;
      offset < candidates.length && selected.length < 10;
      offset += batchSize
    ) {
      const slice = candidates.slice(offset, offset + batchSize);
      if (slice.length === 0) break;

      const [reportScores, rawDrawings] = await Promise.all([
        Promise.all(slice.map((id) => redis.zScore(k.reports, id))),
        redis.hMGet(k.drawings, slice),
      ]);

      for (let i = 0; i < slice.length && selected.length < 10; i += 1) {
        if ((reportScores[i] ?? 0) >= REPORT_HIDE_THRESHOLD) continue;
        const drawing = parseDrawing(rawDrawings[i]);
        if (drawing) {
          selected.push(drawing);
        }
      }
    }

    return c.json<JudgeResponse>({
      drawings: selected,
      remaining: Math.max(0, candidates.length - selected.length),
    });
  } catch (error) {
    console.error('GET /api/judge error:', error);
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'Failed to load drawings to judge' },
      500
    );
  }
});

api.post('/vote', async (c) => {
  try {
    const username = await getCurrentUsername();
    if (!username) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Please sign in to vote' },
        401
      );
    }

    const body = await c.req.json<unknown>();
    if (
      !isPlainObject(body) ||
      typeof body.id !== 'string' ||
      !body.id ||
      !isVoteKind(body.kind)
    ) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Invalid vote payload' },
        400
      );
    }

    const { dateStr } = getDayInfo();
    const k = keysForDay(dateStr);

    const drawing = parseDrawing(await redis.hGet(k.drawings, body.id));
    if (!drawing) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Drawing not found' },
        404
      );
    }

    if (drawing.user === username) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Cannot vote on your own drawing' },
        400
      );
    }

    const inserted = await redis.hSetNX(k.voted(username), body.id, body.kind);
    if (inserted === 0) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Already voted on this drawing' },
        409
      );
    }

    let votesCount = 0;
    if (body.kind === 'm') {
      const [, nextVotes] = await Promise.all([
        redis.zIncrBy(k.masterpiece, body.id, 1),
        redis.incrBy(k.votes, 1),
      ]);
      votesCount = nextVotes;
    } else if (body.kind === 'c') {
      const [, nextVotes] = await Promise.all([
        redis.zIncrBy(k.cursed, body.id, 1),
        redis.incrBy(k.votes, 1),
      ]);
      votesCount = nextVotes;
    } else {
      votesCount = Number.parseInt((await redis.get(k.votes)) ?? '0', 10) || 0;
    }

    return c.json<VoteResponse>({ ok: true, votesCount });
  } catch (error) {
    console.error('POST /api/vote error:', error);
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'Failed to record vote' },
      500
    );
  }
});

api.get('/results', async (c) => {
  try {
    const { dateStr, yesterdayStr, day, prompt } = getDayInfo();
    const k = keysForDay(dateStr);
    const yk = keysForDay(yesterdayStr);
    const username = await getCurrentUsername();

    const [
      countStr,
      topMList,
      topCList,
      yesterdayRaw,
      myDrawingId,
      streak,
    ] = await Promise.all([
      redis.get(k.count),
      getTopDrawingsByMetric(dateStr, 'm', 1),
      getTopDrawingsByMetric(dateStr, 'c', 1),
      redis.get(yk.winners),
      username ? redis.get(k.userDrawing(username)) : Promise.resolve(undefined),
      username
        ? getUserStreak(username, dateStr, yesterdayStr)
        : Promise.resolve(0),
    ]);

    const totalDrawings = Number.parseInt(countStr ?? '0', 10) || 0;
    let myDrawing: Drawing | null = null;
    let myMasterpieceVotes = 0;
    let myCursedVotes = 0;
    let myMasterpieceRank: number | null = null;
    let myCursedRank: number | null = null;

    if (myDrawingId) {
      const [rawDrawing, mScore, cScore, mRank, cRank] = await Promise.all([
        redis.hGet(k.drawings, myDrawingId),
        redis.zScore(k.masterpiece, myDrawingId),
        redis.zScore(k.cursed, myDrawingId),
        computeDescRank(k.masterpiece, myDrawingId, totalDrawings),
        computeDescRank(k.cursed, myDrawingId, totalDrawings),
      ]);
      myDrawing = parseDrawing(rawDrawing);
      myMasterpieceVotes = mScore ?? 0;
      myCursedVotes = cScore ?? 0;
      myMasterpieceRank = mRank;
      myCursedRank = cRank;
    }

    return c.json<ResultsResponse>({
      day,
      date: dateStr,
      prompt,
      username,
      myDrawing,
      myMasterpieceVotes,
      myCursedVotes,
      myMasterpieceRank,
      myCursedRank,
      totalDrawings,
      streak,
      topMasterpiece: topMList[0] ?? null,
      topCursed: topCList[0] ?? null,
      yesterdayWinners: parseWinnersSummary(yesterdayRaw),
    });
  } catch (error) {
    console.error('GET /api/results error:', error);
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'Failed to load results' },
      500
    );
  }
});

api.post('/comment', async (c) => {
  try {
    const { postId } = context;
    if (!postId) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Missing postId in context' },
        400
      );
    }

    const username = await getCurrentUsername();
    if (!username) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Please sign in to post a comment' },
        401
      );
    }

    const { dateStr, yesterdayStr, prompt } = getDayInfo();
    const k = keysForDay(dateStr);

    const myDrawingId = await redis.get(k.userDrawing(username));
    if (!myDrawingId) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Submit a drawing first before commenting' },
        400
      );
    }

    const [mScore, cScore, streak] = await Promise.all([
      redis.zScore(k.masterpiece, myDrawingId),
      redis.zScore(k.cursed, myDrawingId),
      getUserStreak(username, dateStr, yesterdayStr),
    ]);

    const mVotes = mScore ?? 0;
    const cVotes = cScore ?? 0;
    const text = `I drew '${prompt}' blind 🙈 — ${mVotes} 🎨 / ${cVotes} 💀 so far. Streak ${streak}🔥`;

    const comment = await reddit.submitComment({
      id: postId,
      text,
      runAs: 'USER',
    });

    return c.json<CommentResponse>({
      ok: true,
      commentId: comment.id,
      permalink: comment.permalink,
    });
  } catch (error) {
    console.error('POST /api/comment error:', error);
    return c.json<ApiErrorResponse>(
      {
        status: 'error',
        message:
          error instanceof Error ? error.message : 'Failed to post comment',
      },
      500
    );
  }
});

api.post('/report', async (c) => {
  try {
    const username = await getCurrentUsername();
    if (!username) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Please sign in to report drawings' },
        401
      );
    }

    const body = await c.req.json<unknown>();
    if (!isPlainObject(body) || typeof body.id !== 'string' || !body.id) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Invalid report payload' },
        400
      );
    }

    const { dateStr } = getDayInfo();
    const k = keysForDay(dateStr);

    const raw = await redis.hGet(k.drawings, body.id);
    if (!raw) {
      return c.json<ApiErrorResponse>(
        { status: 'error', message: 'Drawing not found' },
        404
      );
    }

    const added = await redis.hSetNX(k.reported(username), body.id, '1');
    const reportsCount =
      added === 1
        ? await redis.zIncrBy(k.reports, body.id, 1)
        : (await redis.zScore(k.reports, body.id)) ?? 0;

    return c.json<ReportResponse>({
      ok: true,
      hidden: reportsCount >= REPORT_HIDE_THRESHOLD,
      reportsCount,
    });
  } catch (error) {
    console.error('POST /api/report error:', error);
    return c.json<ApiErrorResponse>(
      { status: 'error', message: 'Failed to report drawing' },
      500
    );
  }
});
