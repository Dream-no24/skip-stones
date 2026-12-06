import { redis, reddit } from '@devvit/web/server';
import {
  GAME_ID,
  nextDateKey,
  prevDateKey,
  type GhostRun,
  type Lake,
  type LeaderEntry,
  type SkipData,
} from '../../shared/api';

const k = {
  lb: (d: string) => `g:${GAME_ID}:${d}:lb`,
  run: (d: string, u: string) => `g:${GAME_ID}:${d}:run:${u}`,
  champ: (d: string) => `g:${GAME_ID}:${d}:champ`,
  streak: (u: string) => `g:${GAME_ID}:streak:${u}`,
  lake: (d: string) => `g:${GAME_ID}:${d}:lake`,
  done: (d: string, u: string) => `g:${GAME_ID}:${d}:done:${u}`,
};

/** One ranked round (3 stones) per user per UTC day. */
export async function hasPlayed(d: string, user: string): Promise<boolean> {
  return (await redis.get(k.done(d, user))) !== undefined;
}

export const MAX_DIST = 5000; // meters; lake runs past 2000m so allow long chained runs
export const MAX_SKIPS = 200;

export function sanitizeRun(score: unknown, raw: unknown): { score: number; data: SkipData } | null {
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > MAX_DIST) return null;
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as { skips?: unknown; skipXs?: unknown };
  if (typeof r.skips !== 'number' || !Number.isInteger(r.skips) || r.skips < 0 || r.skips > MAX_SKIPS) return null;
  if (!Array.isArray(r.skipXs) || r.skipXs.length > MAX_SKIPS) return null;
  const xs: number[] = [];
  let prev = -1;
  for (const v of r.skipXs) {
    const rounded = typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : NaN;
    if (!Number.isFinite(rounded) || rounded < prev || rounded > score + 0.5) return null;
    xs.push(rounded);
    prev = rounded;
  }
  return { score: Math.round(score * 10) / 10, data: { skips: r.skips, skipXs: xs } };
}

export async function getBest(d: string, user: string): Promise<number> {
  const s = await redis.zScore(k.lb(d), user);
  return typeof s === 'number' ? s : 0;
}

export async function getPlayers(d: string): Promise<number> {
  return await redis.zCard(k.lb(d));
}

export async function getRank(d: string, user: string): Promise<number | null> {
  const r = await redis.zRank(k.lb(d), user); // ascending
  if (r === undefined || r === null) return null;
  const n = await getPlayers(d);
  return n - r;
}

export async function getTop(d: string, n: number): Promise<LeaderEntry[]> {
  const rows = await redis.zRange(k.lb(d), 0, n - 1, { by: 'rank', reverse: true });
  return rows.map((r) => ({ user: r.member, score: r.score }));
}

export async function getRun(d: string, user: string): Promise<GhostRun | null> {
  const raw = await redis.get(k.run(d, user));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as GhostRun;
  } catch {
    return null;
  }
}

// Ghosts = today's top player + players around you + random others (max 8), plus yesterday's champion.
export async function pickGhosts(d: string, user: string): Promise<GhostRun[]> {
  const n = await getPlayers(d);
  const names = new Set<string>();
  if (n > 0) {
    const all = await redis.zRange(k.lb(d), 0, Math.min(n, 60) - 1, { by: 'rank', reverse: true });
    const members = all.map((r) => r.member).filter((m) => m !== user);
    if (members[0]) names.add(members[0]);
    const pool = members.slice(1);
    while (names.size < 7 && pool.length > 0) {
      const i = Math.floor(Math.random() * pool.length);
      names.add(pool.splice(i, 1)[0]!);
    }
  }
  const runs = (await Promise.all([...names].map((u) => getRun(d, u)))).filter(
    (r): r is GhostRun => r !== null
  );
  const champRaw = await redis.get(k.champ(prevDateKey(d)));
  if (champRaw) {
    try {
      const c = JSON.parse(champRaw) as GhostRun;
      if (c.user !== user) runs.push({ ...c, champ: true });
    } catch {
      /* ignore */
    }
  }
  return runs;
}

export async function getYesterdayChamp(d: string): Promise<LeaderEntry | null> {
  const raw = await redis.get(k.champ(prevDateKey(d)));
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as GhostRun;
    return { user: c.user, score: c.score };
  } catch {
    return null;
  }
}

export async function getStreak(user: string, d: string): Promise<number> {
  const h = await redis.hGetAll(k.streak(user));
  if (!h || !h.last) return 0;
  if (h.last === d || h.last === prevDateKey(d)) return parseInt(h.count ?? '0', 10) || 0;
  return 0;
}

async function bumpStreak(user: string, d: string): Promise<number> {
  const h = await redis.hGetAll(k.streak(user));
  let count = 1;
  if (h && h.last === d) count = parseInt(h.count ?? '1', 10) || 1;
  else if (h && h.last === prevDateKey(d)) count = (parseInt(h.count ?? '0', 10) || 0) + 1;
  await redis.hSet(k.streak(user), { last: d, count: String(count) });
  return count;
}

export async function submitRun(d: string, user: string, score: number, data: SkipData) {
  // first ranked round of the day only; later calls are refused by the route
  await redis.set(k.done(d, user), '1');
  await redis.expire(k.done(d, user), 60 * 60 * 48);
  const prev = await getBest(d, user);
  const isNewBest = score > prev || (await redis.zScore(k.lb(d), user)) === undefined;
  if (isNewBest) {
    await redis.zAdd(k.lb(d), { member: user, score });
    await redis.set(k.run(d, user), JSON.stringify({ user, score, data } satisfies GhostRun));
    await redis.expire(k.run(d, user), 60 * 60 * 24 * 14);
  }
  const streak = await bumpStreak(user, d);
  const best = Math.max(prev, score);
  const players = await getPlayers(d);
  const rank = (await getRank(d, user)) ?? players;
  return { score, best, isNewBest, rank, players, beat: Math.max(0, players - rank), streak, isTop: rank === 1 };
}

// Called by the daily scheduler: freeze yesterday's champion (ghost + flair).
export async function finalizeDay(d: string, subredditName: string): Promise<void> {
  const top = await getTop(d, 1);
  const first = top[0];
  if (!first) return;
  const run = await getRun(d, first.user);
  if (run) await redis.set(k.champ(d), JSON.stringify(run));
  try {
    await reddit.setUserFlair({
      subredditName,
      username: first.user,
      text: `👑 Lake Keeper · ${first.score}m`,
    });
  } catch (e) {
    console.error('flair failed', e);
  }
}

// Today's #1 may choose tomorrow's lake variant (0 calm, 1 windy, 2 duck party).
export async function pickLake(d: string, user: string, variant: number): Promise<boolean> {
  if (![0, 1, 2].includes(variant)) return false;
  const top = await getTop(d, 1);
  if (!top[0] || top[0].user !== user) return false;
  await redis.set(k.lake(nextDateKey(d)), JSON.stringify({ variant, by: user } satisfies Lake));
  return true;
}

export async function getLake(d: string): Promise<Lake> {
  const raw = await redis.get(k.lake(d));
  if (raw) {
    try {
      return JSON.parse(raw) as Lake;
    } catch {
      /* ignore */
    }
  }
  // no keeper picked: rotate by date
  const n = Math.floor(Date.parse(d + 'T00:00:00Z') / 86400000);
  return { variant: n % 3, by: null };
}
