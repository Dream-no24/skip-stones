import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import { context } from '@devvit/web/server';
import { prevDateKey, utcDateKey } from '../../shared/api';
import { finalizeDay } from '../core/arcade';
import { createPost } from '../core/post';

export const scheduler = new Hono();

scheduler.post('/daily-post', async (c) => {
  try {
    await finalizeDay(prevDateKey(utcDateKey()), context.subredditName ?? '');
  } catch (e) {
    console.error('finalize error', e);
  }
  try {
    await createPost();
    return c.json<TaskResponse>({}, 200);
  } catch (e) {
    console.error('daily-post error', e);
    return c.json<TaskResponse>({}, 500);
  }
});
