# NO PEEK!

A daily blind-drawing game built for Reddit with **Devvit Web**. Every UTC day brings a new absurd prompt—you have 15 seconds to draw it without seeing a single line until your eyes open.

## How to Play

1. **Read the Prompt**: Check today's prompt on the inline post card and tap **CLOSE YOUR EYES ✏️** to open the game.
2. **Draw Blind (15s)**: Tap **I'M READY**. Dark eyelids close over the paper—you only see a pulsing dot at your finger while your strokes are recorded.
3. **The Reveal**: Watch your drawing replay stroke-by-stroke on cream paper. Practice again if you want, or tap **SUBMIT TO GALLERY** (one submission per user per UTC day).
4. **Judge & Results**: Vote on other players' drawings as **🎨 MASTERPIECE** or **💀 CURSED**, see your rank and daily streak 🔥, and share your score in the post comments.

## Features

- **Daily UTC Prompts**: 90 curated SFW prompts rotating daily (Day 1 = 2026-11-30 UTC).
- **Blindfold Canvas**: Normalized `[0..1]` stroke capture (up to 2000 points), 15-second countdown ring, and animated eyelid reveal with SVG stroke-dashoffset replay.
- **Gallery Judging & Ranks**: Random unvoted queue, Masterpiece vs. Cursed leaderboards, streak tracking, and community reporting (auto-hides drawings at 5+ reports).
- **Daily Post & Flair Automation**: Scheduled job at `00:05 UTC` posts the new day's challenge and awards user flairs (`🎨 Blind Picasso` and `💀 Certified Cursed`) to yesterday's winners, plus a moderator menu action (**Post today's NO PEEK!**) for manual posts.
- **Comment Sharing**: Post your daily result summary directly to the Reddit thread as your user account.

## Tech Stack

- **Platform**: Reddit Devvit Web (`@devvit/web` 0.15.6)
- **Frontend**: React 19, TypeScript, Tailwind CSS 4, Vite
- **Backend**: Hono on Node.js (`@devvit/web/server` `redis`, `reddit`, `context`, `scheduler`)
