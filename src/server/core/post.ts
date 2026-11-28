import { context, reddit } from '@devvit/web/server';
import { getDayInfo } from '../../shared/prompts';

export const createPost = async () => {
  const { day, dateStr, prompt } = getDayInfo();
  const title = `Day ${day}: Draw ${prompt} blind 🙈`;

  return await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title,
    entry: 'default',
    postData: {
      date: dateStr,
      day,
      prompt,
    },
    textFallback: {
      text: `NO PEEK! ${title}`,
    },
  });
};
