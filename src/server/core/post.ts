import { context, reddit } from '@devvit/web/server';
import { GAME_TITLE, dayNumber, utcDateKey } from '../../shared/api';
import { getLake } from './arcade';

const LAKE_NAMES = ['calm', 'windy', 'duck party'];

export const createPost = async () => {
  const d = utcDateKey();
  const n = dayNumber(d);
  const lake = await getLake(d);
  const title = `${GAME_TITLE} #${n} · Today's lake: ${LAKE_NAMES[lake.variant] ?? 'calm'}${lake.by ? ` (picked by u/${lake.by})` : ''}`;
  return await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title,
    entry: 'default',
    postData: { date: d, day: n },
    textFallback: { text: `${GAME_TITLE} Day ${n}` },
  });
};
