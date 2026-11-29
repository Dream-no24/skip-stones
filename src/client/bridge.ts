// Game-agnostic bridge between any daily-arcade game page and the Devvit server.
// Swap the game by replacing game.html; keep this contract.
import type { CommentResponse, InitResponse, PickLakeResponse, SubmitRequest, SubmitResponse } from '../shared/api';

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return (await res.json()) as T;
}

const bridge = {
  init: () => json<InitResponse>('/api/init'),
  submit: (req: SubmitRequest) =>
    json<SubmitResponse>('/api/submit', { method: 'POST', body: JSON.stringify(req) }),
  comment: async (text: string) =>
    (await json<CommentResponse>('/api/comment', { method: 'POST', body: JSON.stringify({ text }) })).ok,
  pickLake: async (variant: number) =>
    (await json<PickLakeResponse>('/api/pick-lake', { method: 'POST', body: JSON.stringify({ variant }) })).ok,
};

declare global {
  interface Window {
    DailyBridge: typeof bridge;
  }
}
window.DailyBridge = bridge;
