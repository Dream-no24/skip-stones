# FLICK HOOPS — a daily flick-basketball game for Reddit

Flick the ball into the hoop. Miss once and your run is over. Every day the court changes (wind, hoop movement, blockers), and **today's players shoot beside you as ghost balls** — you watch them drop out one by one as you keep scoring.

## How to play
1. Open today's post and tap **SHOOT**.
2. Swipe up from the ball to throw. Faster swipe = stronger shot; angle your swipe against the wind.
3. Clean shots (no rim) are **SWISH** for 2 points; regular makes are 1 point.
4. One miss ends the run. Your best score of the day goes on the leaderboard. Play again as often as you like.

## Daily loop and community features
- **New court every day** (UTC): wind, hoop movement and blockers come from the date seed, so everyone plays the same court.
- **Ghosts**: your best run is saved; other players see it as a ghost ball shooting alongside them. Yesterday's champion returns as a gold 👑 ghost.
- **Leaderboard & streaks**: today's top 3 on the feed card, your rank on the result card, daily play streak.
- **Post to comments**: one tap posts your score line and shot emojis to the thread.
- **Court King flair**: yesterday's #1 gets the 🏆 Court King flair when the daily post goes up.
- **Daily post**: a scheduler posts the new court at 00:05 UTC; moderators can also post it from the subreddit menu.

## Tech
Devvit Web (Hono server + Redis), plain canvas game with Web Audio sound (no assets). Game page `src/client/game.html` talks to the server only through `window.DailyBridge` (`src/client/bridge.ts`: init / submit / comment), so the game module can be swapped without touching the daily backend (`src/server/core/arcade.ts`).
