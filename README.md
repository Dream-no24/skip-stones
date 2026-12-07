# Skip Stones: a daily stone-skipping game for Reddit

![Skip Stones Live Gameplay](./preview.jpg)


Pull the stone back, let go, and skip it across today's lake. Everyone plays the same lake, and everyone's throws stay on the water.

Demo video: https://www.youtube.com/watch?v=wKyOKwsdg3c

Play it: https://www.reddit.com/r/SkipStonesGame/

## How to play
1. Open today's post and tap **Throw**.
2. Drag the stone back like a slingshot and release. Pull further for more power; a flat angle near 12° skips best, too steep and it goes *kerplunk*.
3. **Fish moments**: when a fish rises ahead of your stone, time slows and a gauge appears. Tap while the needle is in the **green** for a PERFECT tail slap that launches your stone forward (yellow is GOOD, grey misses). Each fish further out has a narrower green and a faster needle.
4. Lily pads and logs help, ducks, rocks, weed beds and the turtle slow you down. The lake never ends: past 100 m the scenery changes (reeds, islands, a lighthouse), past 250 m night falls (moon, village lights, the Milky Way), with a small celebration every 100 m from 300 m.

## One ranked round a day
- You get **3 stones** per day. Your best of the three is your ranked score for the day.
- After that you can keep throwing as **practice** (not ranked) until a new lake opens at 00:00 UTC.
- The server accepts one ranked round per user per day.

## The lake is shared
- Other players' skip paths, ripple marks and resting stones (with names) are drawn on your lake as ghosts, so you can see who you pass.
- The feed card shows today's lake number, the best distance, how many people played, and today's best throw drawn on the water.
- **Lake Keeper**: today's #1 picks tomorrow's lake: Calm, Windy or Duck party. Yesterday's #1 gets a flair; daily streaks; one tap posts your result as a reply under the day's pinned comment.

## Daily content
A scheduler posts a new lake every day at 00:05 UTC (moderators can also post it from the subreddit menu). The layout comes from the date and the keeper's pick, so everyone plays the same lake.

## Tech
Devvit Web: Hono server + Redis (daily leaderboard, best-run ghost data, streaks, lake pick, one-round-per-day flag), a canvas game with Web Audio sound and vibration, no external assets. The game page (`src/client/game.html`) talks to the server only through `window.DailyBridge` (`src/client/bridge.ts`).
