# NO PEEK! — daily blind-drawing game for Reddit (Devvit Web, React template)

## Core loop (one per user per day, day = UTC date)
1. Splash (inline post in feed, splash.tsx): big hand-lettered prompt "DAY {n} · Draw {prompt} — blind." + up to 3 thumbnails of today's top drawings (render stroke data as SVG) + counters ("{x} drawn · {y} votes") + one big button "CLOSE YOUR EYES ✏️" (requestExpandedMode to game entry). If user already drew today: button "SEE TODAY'S GALLERY".
2. Game (game.tsx) states:
   a. READY: prompt card, one-line hint "15 seconds. You won't see your lines." Button "I'M READY". 
   b. BLIND: paper canvas covered by a dark "eyelid" overlay (two lids closing animation from top/bottom). Pointer/touch strokes recorded but NOT rendered; only a small pulsing dot at the finger position. 15s countdown ring + "DONE" button. Max 2000 points total; record points as normalized [0..1] x,y rounded to 3 decimals, per stroke arrays.
   c. REVEAL: lids open (CSS animation), then strokes replay-drawn on cream paper with SVG stroke-dashoffset animation over ~2.5s, slight wobble. Show the prompt above. Buttons: "SUBMIT TO GALLERY" (POST /api/submit) and small "practice again (not counted)" only if not yet submitted.
   d. JUDGE: show other users' drawings for today one at a time (from GET /api/judge, excludes own and already voted), two big buttons "🎨 MASTERPIECE" / "💀 CURSED" plus "skip". After 5 votes (or no more drawings) go to RESULTS.
   e. RESULTS: one result card: your drawing, your masterpiece votes / cursed votes, your rank in each, streak 🔥 n, today's current top Masterpiece and top Cursed (with author u/name), yesterday's winners. Buttons: "Post my drawing to comments" (POST /api/comment -> server comments on the post as the user: "I drew '{prompt}' blind 🙈 — {m} 🎨 / {c} 💀 so far. Streak {s}🔥") and "Keep judging".
3. Flair: daily at 00:05 UTC scheduler job "daily-post": create today's post (title "Day {n}: Draw {prompt} blind 🙈") and finalize yesterday: winner of masterpiece gets user flair "🎨 Blind Picasso", winner of cursed gets "💀 Certified Cursed" (try/catch; ignore errors). Store yesterday winners for display.
4. Moderation: menu item for moderators on post "Remove a drawing" is out of scope; instead: any drawing with >=5 reports via POST /api/report is hidden. Mod menu "Post today's NO PEEK!" creates today's post manually.

## Prompts
src/shared/prompts.ts: export 90 short funny, SFW, drawable prompts (e.g. "a cat doing its taxes", "a horse riding a bicycle", "a shark at a job interview", "your fridge at 3am", "a giraffe in a tiny car", "a snowman on vacation", "a dog walking a human", "a pizza who is in love"). Prompt for a day = PROMPTS[dayIndex % length], dayIndex = days since 2026-11-30 UTC (day 1 = 2026-11-30).

## Server (Hono, src/server/routes/api.ts) using redis from @devvit/web/server
Keys (d = YYYY-MM-DD):
- `d:{d}:drawings` hash id -> JSON {id, user, strokes, ts}
- `d:{d}:user:{user}` -> drawing id
- `d:{d}:m` zset (masterpiece votes), `d:{d}:c` zset (cursed votes)
- `d:{d}:voted:{user}` hash drawingId -> 'm'|'c'|'s'
- `d:{d}:reports` zset
- `streak:{user}` hash {last: d, count}
- `d:{d}:count` drawings count, `d:{d}:votes` total votes
- `winners:{d}` JSON
Endpoints: GET /api/init (day, prompt, username, hasDrawn, myDrawing, top3 thumbnails, counts, yesterday winners), POST /api/submit {strokes} (validate size, one per user per day, update streak), GET /api/judge (up to 10 random others not voted, not hidden), POST /api/vote {id, kind}, GET /api/results, POST /api/comment, POST /api/report {id}.
Scheduler in devvit.json: "scheduler": {"tasks": {"daily-post": {"endpoint": "/internal/scheduler/daily-post", "cron": "5 0 * * *"}}} — check node_modules/@devvit/web and the devvit.json schema for exact format. onAppInstall creates today's post.

## Visual identity (no generic UI kit look)
Cream paper background (#FBF6EA) with faint ruled lines, thick black ink outlines (3px), marker-yellow (#FFD23F) and tomato (#FF5A36) accents, chunky rounded sans (system-ui, weight 800) for headings, slightly rotated sticker cards, everything fits the viewport (no page scroll) on 390x700 mobile and inline splash ~ 320px tall. Big tap targets. Small credit line: none. No emoji walls. Tailwind is available.

## Constraints
- TypeScript, React 19, Hono server. Keep shared types in src/shared/api.ts.
- Must pass `npm run build` and `npx tsc --build`. Do NOT run devvit upload/playtest/publish.
- README.md at root: what the game is, how to play, features, tech.
