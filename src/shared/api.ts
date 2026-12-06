// Shared contract between the daily-arcade server and any game module.
// A game module only needs window.DailyBridge: init / submit / comment / pickLake.

export const GAME_ID = 'skip';
export const GAME_TITLE = 'Skip Stones';
export const DAY_ONE = '2026-11-30'; // UTC date of Day 1

export type SkipData = { skips: number; skipXs: number[] };

export type GhostRun = {
  user: string;
  score: number; // meters
  data: SkipData;
  champ?: boolean; // yesterday's champion replay
};

export type LeaderEntry = { user: string; score: number };
export type Lake = { variant: number; by: string | null };

export type InitResponse = {
  type: 'init';
  game: string;
  dateKey: string; // YYYY-MM-DD (UTC)
  dayNum: number;
  postDay?: number; // day number of the post being viewed (older posts)
  username: string;
  best: number;
  mySkips?: number;
  rank: number | null;
  players: number;
  top: LeaderEntry[];
  ghosts: GhostRun[];
  yesterdayChamp: LeaderEntry | null;
  streak: number;
  lake: Lake;
  played: boolean; // ranked round already used today
  bestRun: GhostRun | null; // today's #1 throw, drawn on the feed card
};

export type SubmitRequest = { score: number; data: SkipData };

export type SubmitResponse = {
  type: 'submit';
  best: number;
  isNewBest: boolean;
  rank: number;
  players: number;
  beat: number;
  streak: number;
  isTop: boolean;
};

export type PickLakeResponse = { type: 'pick'; ok: boolean; message?: string };
export type CommentRequest = { text: string };
export type CommentResponse = { type: 'comment'; ok: boolean; message?: string };

export function utcDateKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}
export function dayNumber(dateKey: string): number {
  const a = Date.parse(DAY_ONE + 'T00:00:00Z');
  const b = Date.parse(dateKey + 'T00:00:00Z');
  return Math.max(1, Math.floor((b - a) / 86400000) + 1);
}
export function prevDateKey(dateKey: string): string {
  return new Date(Date.parse(dateKey + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
}
export function nextDateKey(dateKey: string): string {
  return new Date(Date.parse(dateKey + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
}
