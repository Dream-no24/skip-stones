import { context, reddit } from '@devvit/web/server';
import { GAME_TITLE, dayNumber, utcDateKey } from '../../shared/api';

export const createPost = async () => {
  const d = utcDateKey();
  const n = dayNumber(d);
  const title = `🏀 ${GAME_TITLE} · Day ${n} — new court, same ghosts. How far can you go?`;
  return await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title,
    entry: 'default',
    postData: { date: d, day: n },
    textFallback: { text: `${GAME_TITLE} Day ${n}` },
  });
};
