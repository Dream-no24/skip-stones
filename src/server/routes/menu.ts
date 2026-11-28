import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createPost } from '../core/post';

export const menu = new Hono();

menu.post('/post-daily', async (c) => {
  try {
    const post = await createPost();

    return c.json<UiResponse>(
      {
        showToast: { text: "Posted today's NO PEEK!", appearance: 'success' },
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating daily post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: "Failed to post today's NO PEEK!",
      },
      400
    );
  }
});
