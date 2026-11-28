import { Hono } from 'hono';
import type { TaskRequest, TaskResponse } from '@devvit/web/server';
import { finalizeYesterday } from '../core/daily';
import { createPost } from '../core/post';

export const scheduler = new Hono();

scheduler.post('/daily-post', async (c) => {
  try {
    await c.req.json<TaskRequest>();
  } catch {
    // Allow empty body if invoked without JSON payload
  }

  try {
    await finalizeYesterday();
  } catch (error) {
    console.error('finalizeYesterday error:', error);
  }

  try {
    await createPost();
    return c.json<TaskResponse>({}, 200);
  } catch (error) {
    console.error('daily-post scheduler error:', error);
    return c.json<TaskResponse>({}, 500);
  }
});
