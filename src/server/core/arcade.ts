import { redis, reddit } from '@devvit/web/server';
import {
  GAME_ID,
  prevDateKey,
  type GhostRun,
  type LeaderEntry,
  type Shot,
} from '../../shared/api';

const k = {
  lb: (d: string) => `g:${GAME_ID}:${d}:lb`,
  run: (d: string, u: string) => `g:${GAME_ID}:${d}:run:${u}`,
  champ: (d: string) => `g:${GAME_ID}:${d}:champ`,
  streak: (u: string) => `g:${GAME_ID}:streak:${u}`,
};

export const MAX_SHOTS = 300;

export function sanitizeShots(raw: unknown): Shot[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_SHOTS) return null;
  const out: Shot[] = [];
  for (const s of raw) {
    if (s !== 'swish' && s !== 'make' && s !== 'miss') return null;
    out.push(s);
  }
  return out;
}

// Score must be consistent with the shot log (swish = 2, make = 1).
export function scoreFromShots(shots: Shot[]): number {
  return shots.reduce((t, s) => t + (s === 'swish' ? 2 : s === 'make' ? 1 : 0), 0);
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

async function getRun(d: string, user: string): Promise<GhostRun | null> {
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

export async function submitRun(d: string, user: string, shots: Shot[]) {
  const score = scoreFromShots(shots);
  const prev = await getBest(d, user);
  const isNewBest = score > prev || (await redis.zScore(k.lb(d), user)) === undefined;
  if (isNewBest) {
    await redis.zAdd(k.lb(d), { member: user, score });
    await redis.set(k.run(d, user), JSON.stringify({ user, score, shots } satisfies GhostRun));
    await redis.expire(k.run(d, user), 60 * 60 * 24 * 14);
  }
  const streak = await bumpStreak(user, d);
  const best = Math.max(prev, score);
  const players = await getPlayers(d);
  const rank = (await getRank(d, user)) ?? players;
  return { score, best, isNewBest, rank, players, beat: Math.max(0, players - rank), streak };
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
      text: `🏆 Court King · ${first.score}`,
    });
  } catch (e) {
    console.error('flair failed', e);
  }
}
