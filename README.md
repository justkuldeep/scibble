# Scibble

A real-time drawing game for 2–12 people. Each player draws once per round. Friends can join by link or six-character code.

## Start locally

Use Node.js 24 and pnpm 11.25.0. Install pnpm with `npm install -g pnpm@11.25.0` if needed.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:5173](http://localhost:5173). Vite forwards Socket.IO and health requests to the Node server on port 3000. Use a different name for each player.

### Rejoin a room

The current tab reconnects automatically. Within 60 seconds of a disconnect, reopen the same link or enter the room code and the same name in the same browser profile. Select **Rejoin room**. Your seat, score and current drawing are restored even when all seats are reserved. A fast reconnect replaces the old connection, so only one tab controls the seat.

The browser stores a private rotating credential in session storage for automatic recovery and local storage for recovery after tab closure. Anyone using the same browser profile can access that seat. Use **Leave room** on shared devices when finished. Leaving or being removed revokes the credential. A different device, browser profile or site origin cannot claim a reserved seat by name alone. Once the reservation expires, joining again starts a fresh score if the room still exists.

## Free hosting for personal play

Commit the repository to a personal GitHub account. Keep the repository root as the build directory. Do not commit local environment files. Neither a database nor a custom domain is required.

### Option A — One Render web service

1. In the [Render dashboard](https://dashboard.render.com/), choose **New → Blueprint**, connect the repository and review the root [render.yaml](render.yaml). It requests a single free Docker web service with a health check at `/health`. Check that the plan shows Free before applying. Alternatively choose **New → Web Service**, Docker, Free, the root Dockerfile and `/health`.
2. Wait for a successful deploy. The server uses Render's assigned PORT and automatically accepts its [RENDER_EXTERNAL_URL](https://render.com/docs/environment-variables). Leave VITE_SERVER_URL unset.
3. Open the assigned HTTPS URL and check that `/health` returns `ok: true`. Create a room and open the invitation in a second browser profile.

### Option B — Vercel Hobby frontend with Render Free backend

1. Complete Option A. Copy the backend origin, for example `https://your-game.onrender.com`.
2. Import the same personal repository into [Vercel](https://vercel.com/new). Select Hobby for personal use, the Other framework preset, Node.js 24.x and the repository root. [vercel.json](vercel.json) installs the pinned pnpm version, builds the app, publishes `apps/web/dist` and rewrites direct room links to the web entry point.
3. Before deploying, add the Vercel production environment variable `VITE_SERVER_URL=https://your-game.onrender.com`. Substitute the real Render origin. This value is public and baked into the bundle. Redeploy Vercel after changing it.
4. On Render set `ORIGINS=https://your-game.vercel.app` to the actual Vercel production origin, with no path or trailing slash. Save and redeploy. Only add exact trusted origins, separated by commas. Render also accepts its own assigned URL.
5. Share the Vercel URL consistently. Each site's browser storage is separate. Open an invite in another browser and verify drawing and guessing. Socket.IO connects directly to [Render's WebSocket service](https://render.com/docs/websocket).

[Render Free](https://render.com/docs/free) includes 750 free instance hours per workspace each month and has traffic and build quotas. After 15 minutes of inactivity the service can sleep. Waking can take about a minute. Restarts, sleep and redeploys discard in-memory games. Stay within free allowances and review billing controls before adding a payment method. [Vercel Hobby](https://vercel.com/docs/plans/hobby) is for personal, noncommercial projects.

For a production build served by Node, run these commands from the repository root.

```sh
pnpm build
pnpm --filter @game/server start
```

Alternatively, start the single-container deployment with Docker Compose.

```sh
docker compose up --build -d --wait
docker compose ps
docker compose down
```

The application listens at [localhost:3000](http://localhost:3000). [Health](http://localhost:3000/health) returns JSON containing `ok` and a room count. Stop a running container before using the same port for development.

## Configuration

Compose reads a root `.env` based on `.env.example`. For direct Node execution, export the variables in the shell. Set ORIGINS to the exact comma-separated browser origins including scheme and port. Set the public origin before sharing invitations outside localhost. Terminate HTTPS at a trusted reverse proxy that forwards WebSocket upgrades and polling. Use one server process. The server uses the connection address for IP limits, so shared proxies can combine users into one quota.

| Variable | Default | Purpose |
| --- | --- | --- |
| PORT | 3000 | Server port or Compose host port |
| ORIGINS | Localhost in Compose | Browser origin allowlist |
| LOG_LEVEL | info | Pino JSON logging level |
| CHAT_LIMIT | 5 | Messages per seat per 3 seconds |
| STROKE_LIMIT | 90 | Batches per seat per second |
| CREATE_LIMIT | 5 | Rooms per connection address per minute |

## Verification

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

Playwright serves the compiled web app. Start with port 3000 free, or deliberately reuse an existing local server. Set PW_CHANNEL to chrome to use installed Chrome. Set AUDIT to 1 to save review screenshots in .audit. CI builds and runs both suites.

Vitest covers scoring, grapheme-aware hints, rotation, word privacy, vote thresholds, reconnection, validation and replay. Three live Socket.IO clients play a round through the next round boundary. Playwright uses separate browser contexts for desktop and mobile play, drawing, refresh recovery, keyboard tools, guessing, appearance, a two-round match and a return to the lobby.

## Architecture

```mermaid
flowchart LR
  React[React screens] <--> Store[Zustand]
  Store <--> Client[Socket.IO client]
  Canvas[Canvas 2D] --> Frames[Frame buffer] --> Client
  Client --> Canvas
  Client <-->|Shared Zod contracts| Gateway[Socket.IO gateway]
  Gateway --> Queue[Per-room queue] --> Room[Room and game rules]
  Clock[Server clock] --> Queue
  Room --> Repo[RoomRepository] --> Memory[MemoryRoomRepository]
  Room --> Gateway
```

- `packages/shared/src/index.ts` defines strict Zod objects and derives TypeScript event maps for requests, responses and acknowledgements.
- `apps/server/src/app.ts` handles transport, admission, serialized mutations, health and static assets. `room.ts` owns phase transitions, private seats, drawing history and public snapshots. `rules.ts` supplies dictionaries, filtering, hints, scoring and limits.
- `apps/web/src/realtime.ts` updates Zustand and routes drawing packets directly to the renderer. `Canvas.tsx` collects pointer or keyboard points in refs, renders immediately and batches socket traffic on animation frames. Received operations use turn IDs and sequence numbers. A sequence gap requests a complete replay.
- `apps/web/src/tokens.css` provides light and dark CSS variables and Tailwind theme mappings. Both themes keep the drawing surface paper colored.

Rooms live in process memory and disappear on restart. A Redis deployment would need a serializable state representation, shared Socket.IO adapter, cross-worker serialization and one timer owner per room. The current repository stores live room objects.

## Protocol

Each lobby has one Socket.IO room. Commands use a callback with `{ ok: true, serverTime }` or `{ ok: false, code, message }`. Client and server parse payloads before use. Phase broadcasts carry complete public snapshots, so each receiver can replace its public state atomically.

| Direction | Events | Data or effect |
| --- | --- | --- |
| Client → server | room:create, room:join | Name plus settings or room code |
| Client → server | room:resume, room:leave | Code and token, or intentional departure |
| Client → server | room:configure, game:start, game:return | Host configuration and match controls |
| Client → server | room:kick, room:vote-kick | Target player ID |
| Client → server | word:choose | Turn ID and private choice ID |
| Client → server | chat:send | Text checked as a guess before broadcast |
| Client → server | canvas:batch | Turn ID, batch ID and segments with stroke ID, points, color, width, tool and end flag |
| Client → server | canvas:undo, canvas:clear | Current turn ID |
| Client → server | sync:request, clock:sync | Last sequence or client time |
| Server → seat | session:ready, session:replaced, room:kicked, server:error | Credentials, tab handoff, removal or validation error |
| Server → room | room:state, room:updated, room:host-changed, room:vote-updated | Membership, public settings, votes |
| Server → room | game:started, game:paused, game:resumed, game:finished | Match state and standings |
| Server → room | turn:started, turn:drawing, turn:hint, turn:ended | Drawer, timing, masked hint and results |
| Server → drawer | word:options | Three choices |
| Server → drawer and correct guessers | word:secret | Private answer for the current turn, including the scoreboard. Everyone sees the letter count in the header. |
| Client -> server | team:move | Lobby only, playerId and zero-based team index. Host moves anyone, guests move themselves. Changes broadcast via room:updated. |
| Client -> room via server | reaction:send, reaction:show | Current turn only, server adds sender identity |
| Server → room | chat:message, guess:correct | Sanitized message or score update without answer |
| Server → room | canvas:batch, canvas:undo, canvas:clear | Sequenced operations |
| Server → seat | sync:state, canvas:replay | Public projection and ordered history chunks |

## Rules and controls

The host selects 2–10 rounds, 30–180 seconds, 2–12 seats and one word category before starting. Mixed, Animals, Countries and Items use English, Hindi or Spanish. Cars, Indian names, Movies, Superheroes and Celebrities use the same names in all languages. Superheroes combines visual powers and roles into original hero names. The server keeps the category fixed for every round.

Custom words supplement Mixed only. The server broadcasts only the size of the list. All categories support 120 turns with three options on the final turn. Each selected answer, including a timeout pick, leaves the pool until the next match. Unpicked options remain eligible. Matching ignores case, whitespace and punctuation.

Chat stays available to every player from lobby to podium, including while drawing, after guessing and during a pause. Only active guessers can score. The server withholds correct guesses and blocks messages that contain the current answer. It retains the last 80 chat entries across turns. Filtering uses text normalization and a limited denylist, so public deployments need additional moderation.

Classic is the default. For Team battle, the host chooses 2 to 6 teams in Game settings. The team roster appears immediately for everyone. Use Join on the desired team, drag an avatar with a grip onto a team, or open the player profile and select a team. Choosing more teams than the current player limit raises that limit to fit them. The host can move anyone. Other players can move themselves. Changing the team count redistributes players. Other settings, reconnects and rematches preserve assignments. Teams lock when play begins. Each team needs a connected player to start. Everyone except the drawer can guess. Each team draws once per round, rotating drawers within the team. The first correct guess earns speed points for the solver and their team alone. The turn closes immediately, then the scoreboard appears for five seconds before the next team draws. Teams with nobody online are skipped. Equal team sizes work best. New arrivals join the smallest team, reserved seats keep their team, and points already earned stay with the team if someone leaves. The crown tracks individual scores. The highest team total wins, including ties.

During play, use the reaction buttons by chat to send Love, Laugh, Like or Fire. Reactions disappear after 2.2 seconds and are limited to four per player every four seconds. The speaker button and Settings share a browser-local mute preference. Sound starts after user interaction.

The drawer gets 15 seconds to choose before the first option is picked automatically. At each quarter of the drawing time, one more letter can appear, up to half the letters. Correct guesses earn 100 plus 400 times the fraction of time remaining, rounded to the nearest point. In Classic, the drawer earns 100 per correct player. If time expires with a guesser still waiting for the answer, the five-second scoreboard reveals the word. Other turns keep it private. After the final turn, the server records all players or teams tied for the highest score and the app announces the result with a trophy and confetti. Reduced-motion mode skips the confetti.

Late arrivals may guess immediately and draw next round. A disconnected seat retains its score for 60 seconds. The host role moves to the next connected player. A departing drawer ends the turn. Fewer than two connected players pauses play while a seat is reserved. Select a player to remove them as host or vote with at least three connected players. A strict majority excluding the target removes the seat. Kicks revoke that session, without an account-level ban.

Use B for brush, E for eraser, F for fill, Z for undo and / for chat. On a focused canvas use arrows to move, Shift for larger steps and Space to start or stop a stroke. Canvas coordinates use a 1600 × 1000 grid. Batches are limited to 128 points and 8 KiB, with a 64 KiB transport ceiling. The server keeps a bounded operation log for the current turn.
#   s c i b b l e 
 
 