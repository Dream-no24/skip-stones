import { context, reddit, redis } from '@devvit/web/server';
import type {
  Drawing,
  DrawingWithVotes,
  Point,
  Stroke,
  WinnerEntry,
  WinnersSummary,
} from '../../shared/api';
import { getDayInfo } from '../../shared/prompts';

export const REPORT_HIDE_THRESHOLD = 5;
export const MAX_TOTAL_POINTS = 2000;
export const MAX_PAYLOAD_BYTES = 120_000;

export function keysForDay(d: string) {
  return {
    drawings: `d:${d}:drawings`,
    userDrawing: (user: string) => `d:${d}:user:${user}`,
    masterpiece: `d:${d}:m`,
    cursed: `d:${d}:c`,
    voted: (user: string) => `d:${d}:voted:${user}`,
    reports: `d:${d}:reports`,
    reported: (user: string) => `d:${d}:reported:${user}`,
    count: `d:${d}:count`,
    votes: `d:${d}:votes`,
    winners: `winners:${d}`,
    streak: (user: string) => `streak:${user}`,
  };
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function sanitizeStrokes(raw: unknown): Stroke[] | null {
  if (!Array.isArray(raw)) return null;

  const strokes: Stroke[] = [];
  let totalPoints = 0;

  for (const rawStroke of raw) {
    if (!Array.isArray(rawStroke) || rawStroke.length === 0) continue;
    const stroke: Point[] = [];
    for (const rawPt of rawStroke) {
      if (!Array.isArray(rawPt) || rawPt.length < 2) return null;
      const rx = rawPt[0];
      const ry = rawPt[1];
      if (
        typeof rx !== 'number' ||
        typeof ry !== 'number' ||
        !Number.isFinite(rx) ||
        !Number.isFinite(ry)
      ) {
        return null;
      }
      totalPoints += 1;
      if (totalPoints > MAX_TOTAL_POINTS) {
        return null;
      }
      const x = Math.round(Math.min(1, Math.max(0, rx)) * 1000) / 1000;
      const y = Math.round(Math.min(1, Math.max(0, ry)) * 1000) / 1000;
      stroke.push([x, y]);
    }
    if (stroke.length > 0) {
      strokes.push(stroke);
    }
  }

  if (totalPoints < 1 || strokes.length === 0) return null;
  return strokes;
}

export function parseDrawing(raw: string | null | undefined): Drawing | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (
      typeof parsed.id !== 'string' ||
      typeof parsed.user !== 'string' ||
      typeof parsed.ts !== 'number'
    ) {
      return null;
    }
    const strokes = sanitizeStrokes(parsed.strokes);
    if (!strokes) return null;
    return {
      id: parsed.id,
      user: parsed.user,
      strokes,
      ts: parsed.ts,
    };
  } catch {
    return null;
  }
}

function parseWinnerEntry(raw: unknown): WinnerEntry | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    typeof raw.user !== 'string' ||
    typeof raw.votes !== 'number'
  ) {
    return null;
  }
  const strokes = sanitizeStrokes(raw.strokes);
  if (!strokes) return null;
  return {
    id: raw.id,
    user: raw.user,
    strokes,
    votes: raw.votes,
  };
}

export function parseWinnersSummary(
  raw: string | null | undefined
): WinnersSummary | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (typeof parsed.date !== 'string' || typeof parsed.prompt !== 'string') {
      return null;
    }
    return {
      date: parsed.date,
      prompt: parsed.prompt,
      masterpiece: parseWinnerEntry(parsed.masterpiece),
      cursed: parseWinnerEntry(parsed.cursed),
    };
  } catch {
    return null;
  }
}

export async function isDrawingHidden(d: string, id: string): Promise<boolean> {
  const k = keysForDay(d);
  const reports = await redis.zScore(k.reports, id);
  return (reports ?? 0) >= REPORT_HIDE_THRESHOLD;
}

export async function getTopDrawingsByMetric(
  d: string,
  metric: 'm' | 'c',
  limit: number
): Promise<DrawingWithVotes[]> {
  const k = keysForDay(d);
  const zKey = metric === 'm' ? k.masterpiece : k.cursed;
  const entries = await redis.zRange(zKey, 0, Math.max(limit * 4, 20), {
    by: 'rank',
    reverse: true,
  });
  if (entries.length === 0) return [];

  const candidateIds = entries.map((e) => e.member);
  const [reportScores, rawDrawings] = await Promise.all([
    Promise.all(candidateIds.map((id) => redis.zScore(k.reports, id))),
    redis.hMGet(k.drawings, candidateIds),
  ]);

  const visibleIds: string[] = [];
  const parsedMap = new Map<string, Drawing>();

  for (let i = 0; i < candidateIds.length; i += 1) {
    const id = candidateIds[i];
    if (!id) continue;
    const reports = reportScores[i] ?? 0;
    if (reports >= REPORT_HIDE_THRESHOLD) continue;
    const drawing = parseDrawing(rawDrawings[i]);
    if (!drawing) continue;
    visibleIds.push(id);
    parsedMap.set(id, drawing);
    if (visibleIds.length >= limit) break;
  }

  if (visibleIds.length === 0) return [];

  const [mScores, cScores] = await Promise.all([
    Promise.all(visibleIds.map((id) => redis.zScore(k.masterpiece, id))),
    Promise.all(visibleIds.map((id) => redis.zScore(k.cursed, id))),
  ]);

  const result: DrawingWithVotes[] = [];
  for (let i = 0; i < visibleIds.length; i += 1) {
    const id = visibleIds[i];
    if (!id) continue;
    const drawing = parsedMap.get(id);
    if (!drawing) continue;
    result.push({
      ...drawing,
      mVotes: mScores[i] ?? 0,
      cVotes: cScores[i] ?? 0,
    });
  }

  return result;
}

export async function getUserStreak(
  username: string,
  todayStr: string,
  yesterdayStr: string
): Promise<number> {
  const k = keysForDay(todayStr);
  const data = await redis.hGetAll(k.streak(username));
  const last = data.last;
  const count = Number.parseInt(data.count ?? '0', 10);
  if (!Number.isFinite(count) || count <= 0) return 0;
  if (last === todayStr || last === yesterdayStr) {
    return count;
  }
  return 0;
}

export async function getCurrentUsername(): Promise<string | null> {
  try {
    const u = await reddit.getCurrentUsername();
    if (u) return u;
  } catch {
    // Fallback to context.username when reddit user lookup is unavailable
  }
  return context.username ?? null;
}

export async function finalizeYesterday(): Promise<WinnersSummary | null> {
  const todayInfo = getDayInfo();
  const yesterdayDate = new Date(`${todayInfo.yesterdayStr}T00:00:00.000Z`);
  const yesterdayInfo = getDayInfo(yesterdayDate);
  const yk = keysForDay(yesterdayInfo.dateStr);

  const existing = parseWinnersSummary(await redis.get(yk.winners));
  if (existing) {
    return existing;
  }

  const [topMList, topCList] = await Promise.all([
    getTopDrawingsByMetric(yesterdayInfo.dateStr, 'm', 1),
    getTopDrawingsByMetric(yesterdayInfo.dateStr, 'c', 1),
  ]);

  const topM = topMList[0] ?? null;
  const topC = topCList[0] ?? null;

  const summary: WinnersSummary = {
    date: yesterdayInfo.dateStr,
    prompt: yesterdayInfo.prompt,
    masterpiece: topM
      ? {
          id: topM.id,
          user: topM.user,
          strokes: topM.strokes,
          votes: topM.mVotes,
        }
      : null,
    cursed: topC
      ? {
          id: topC.id,
          user: topC.user,
          strokes: topC.strokes,
          votes: topC.cVotes,
        }
      : null,
  };

  await redis.set(yk.winners, JSON.stringify(summary));

  const subredditName = context.subredditName;
  if (subredditName) {
    if (summary.masterpiece) {
      try {
        await reddit.setUserFlair({
          subredditName,
          username: summary.masterpiece.user,
          text: '🎨 Blind Picasso',
          backgroundColor: '#FFD23F',
          textColor: 'dark',
        });
      } catch {
        // Ignore flair errors per spec
      }
    }
    if (summary.cursed) {
      try {
        await reddit.setUserFlair({
          subredditName,
          username: summary.cursed.user,
          text: '💀 Certified Cursed',
          backgroundColor: '#FF5A36',
          textColor: 'light',
        });
      } catch {
        // Ignore flair errors per spec
      }
    }
  }

  return summary;
}
