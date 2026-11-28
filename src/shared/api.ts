// Shared contract between the daily-arcade server and any game module.
// A game module only needs: init() -> InitResponse, submit(SubmitRequest), comment(text).

export const GAME_ID = 'hoops';
export const GAME_TITLE = 'FLICK HOOPS';
export const DAY_ONE = '2026-11-30'; // UTC date of Day 1

export type Shot = 'swish' | 'make' | 'miss';

export type GhostRun = {
  user: string;
  score: number;
  shots: Shot[];
  champ?: boolean; // yesterday's champion replay
};

export type LeaderEntry = { user: string; score: number };

export type InitResponse = {
  type: 'init';
  game: string;
  dateKey: string; // YYYY-MM-DD (UTC)
  dayNum: number;
  username: string;
  best: number;
  rank: number | null;
  players: number;
  top: LeaderEntry[];
  ghosts: GhostRun[];
  yesterdayChamp: LeaderEntry | null;
  streak: number;
};

export type SubmitRequest = { score: number; shots: Shot[] };

export type SubmitResponse = {
  type: 'submit';
  best: number;
  isNewBest: boolean;
  rank: number;
  players: number;
  beat: number; // players with a lower best today
  streak: number;
};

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
