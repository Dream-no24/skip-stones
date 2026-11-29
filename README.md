# Skip Stones — a daily stone-skipping game for Reddit

Swipe to skip a stone across today's lake. Flick fast and low (about 10–15°) for a long run of skips; throw too steep and it goes *kerplunk*. You get three stones a day; your best counts.

## How to play
1. Open today's post and tap **SKIP A STONE**.
2. Swipe sideways from the stone. The aim arrow turns green and says **PERFECT** in the sweet spot. Faster flick = more power.
3. Every skip gets louder and bigger: rising notes, growing ripples, combo calls (NICE → ON FIRE → SKIPPING LEGEND → UNREAL).
4. Lily pads give an extra skip; ducks get bonked (QUACK!) and slow you down.
5. After three stones you get one result card: best distance, rank today, players you passed.

## The lake is shared
- **Everyone's stones stay on the water**: other players' skip paths, ripple marks and resting stones (with names) are drawn on today's lake. Pass one and you'll see "passed u/name!".
- **Today's #1 path is gold**, with a 👑 flag at its distance.
- **Lake Keeper**: whoever is #1 picks tomorrow's lake — CALM (many lily pads), WINDY (big waves), or DUCK PARTY (moving ducks). The daily post title shows it: "Skip Stones #12 · Today's lake: windy".
- Yesterday's #1 gets the 👑 Lake Keeper flair; daily streaks; one tap posts your result to the comments.

## Daily content
A scheduler posts a new lake every day at 00:05 UTC (moderators can also post it from the subreddit menu). Lake layout comes from the date + the keeper's pick, so everyone plays the same lake.

## Tech
Devvit Web: Hono server + Redis (leaderboard sorted set, best-run ghost data, streaks, lake pick), canvas game with Web Audio sound and vibration, no external assets. The game page (`src/client/game.html`) talks to the server only through `window.DailyBridge` (`src/client/bridge.ts`).
