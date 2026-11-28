export type Point = [number, number];

export type Stroke = Point[];

export type Drawing = {
  id: string;
  user: string;
  strokes: Stroke[];
  ts: number;
};

export type DrawingWithVotes = Drawing & {
  mVotes: number;
  cVotes: number;
};

export type WinnerEntry = {
  id: string;
  user: string;
  strokes: Stroke[];
  votes: number;
};

export type WinnersSummary = {
  date: string;
  prompt: string;
  masterpiece: WinnerEntry | null;
  cursed: WinnerEntry | null;
};

export type InitResponse = {
  day: number;
  date: string;
  prompt: string;
  username: string | null;
  hasDrawn: boolean;
  myDrawing: Drawing | null;
  top3: DrawingWithVotes[];
  drawingsCount: number;
  votesCount: number;
  yesterdayWinners: WinnersSummary | null;
};

export type SubmitRequest = {
  strokes: Stroke[];
};

export type SubmitResponse = {
  drawing: Drawing;
  streak: number;
  drawingsCount: number;
};

export type JudgeResponse = {
  drawings: Drawing[];
  remaining: number;
};

export type VoteKind = 'm' | 'c' | 's';

export type VoteRequest = {
  id: string;
  kind: VoteKind;
};

export type VoteResponse = {
  ok: true;
  votesCount: number;
};

export type ResultsResponse = {
  day: number;
  date: string;
  prompt: string;
  username: string | null;
  myDrawing: Drawing | null;
  myMasterpieceVotes: number;
  myCursedVotes: number;
  myMasterpieceRank: number | null;
  myCursedRank: number | null;
  totalDrawings: number;
  streak: number;
  topMasterpiece: DrawingWithVotes | null;
  topCursed: DrawingWithVotes | null;
  yesterdayWinners: WinnersSummary | null;
};

export type CommentResponse = {
  ok: true;
  commentId: string;
  permalink: string;
};

export type ReportRequest = {
  id: string;
};

export type ReportResponse = {
  ok: true;
  hidden: boolean;
  reportsCount: number;
};

export type ApiErrorResponse = {
  status: 'error';
  message: string;
};
