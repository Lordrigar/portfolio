# First playable milestones

Authorized scope: implement, review, commit and push milestones 1–5 in order.
This delivers a basic-attack 1v1 playtest. Full skill/ultimate kits, public room
browsing and 2v2 remain later milestones. No remote deployment is requested.

1. Complete — arena: shared primitive map, mirrored spawns, three routes and elevated camera.
   Review: spawn/cover checks and production build; browser inspection.
2. Complete — desktop and mobile movement/aiming using supplied models and corrected
   weapon clips. Review: normalized movement/collision tests, production build,
   browser keyboard movement and visible twin-stick controls.
3. Complete — authoritative Socket.IO rooms, exclusive picks, validated input,
   fixed server ticks, local prediction, remote interpolation and reconnect tokens.
   Review: real-socket room/isolation/flood/reconnect tests and two-browser lobby
   and movement checks. Development: npm run dev:game. Production: npm start.
4. Complete — server-owned bottle impact, poison ground zones, 15% slow and
   lingering damage; basic melee/coin attacks for the other characters. Review:
   swept collision, wall blocking, friendly-fire, cooldown, poison stacking and
   same-tick trade tests; real-socket damage replication; browser sustained throws.
   Fixed an animation lifecycle issue and added repeated attack/knockout restart tests.
5. Complete — 3-second countdowns, 90-second elimination rounds, full resets,
   first-to-three scoreboard, tied rounds without points, 10-minute match cap,
   disconnect forfeits, mutual rematch and return to lobby. Review: real-socket
   three-win match/rematch, timeout/double-knockout/forfeit and global 10-slot
   reservation tests; browser countdown, score/health HUD, refresh/resume,
   forfeit result and return to lobby. Reviewed interpolation and attack counter
   resets across rounds. All 41 repository tests and production build pass.
   Production smoke check passed for page/asset routes, missing-asset 404,
   Socket.IO room creation and live capacity metrics.

## Local playtest

Run `npm run dev:game` from the portfolio root. It starts Vite on port 5173 and
an authoritative Socket.IO backend on loopback port 3001. `npm run dev` alone
serves the page without the multiplayer backend. Open `/games/karczmageddon/`;
the model preview remains at `/games/karczmageddon/model-preview/`.

1. Choose a nickname and character, then Create room.
2. Open the copied invite in a second tab/browser or another device. Choose a
   different character and Join. For a phone on the same Wi-Fi, use Vite's printed
   Network URL instead of localhost; copy invites from that address too.
3. Both players choose Ready up. A 3-second countdown starts each round.
4. Desktop: WASD/arrows move, mouse aims, hold left click to repeat attacks.
   Mobile: left stick moves, right stick aims and fires while dragged. The
   Touch controls button also exposes sticks on desktop. Landscape is recommended.
5. Check cover collision, ranged impacts and poison, melee range, HP and knockouts.
   Refresh one tab during a match to check its 15-second reconnect reservation.
6. First to 3 round wins ends the match. Both players choose Rematch to restart,
   or either player can return the room to the lobby for character changes.

No respawn during a round. A 90-second timeout or simultaneous knockout awards
no point. At 10 minutes, the higher round score wins; an equal score draws.
Leaving during an active match forfeits immediately. A disconnected avatar remains
vulnerable during its 15-second reservation, then forfeits if it fails to return.
Rooms are in memory and disappear when the backend restarts. Session restoration
is per tab, using sessionStorage. Capacity is 10 reserved player slots globally;
this is a limit, not a measured droplet load benchmark.

Current playtest is private 1v1 with basic attacks only. All four models and
weapons are available; solo practice lets you check movement, attacks and effects
without an opponent. Full E/Q kits, public room discovery, 2v2, audio and remote
server deployment remain later work. Touch input and responsive styles are
implemented; physical-phone performance and simultaneous multi-touch need device
playtesting. Browser visual checks used the narrow embedded viewport; landscape layout and
physical-phone performance still need device playtesting.

Production: `npm run build` then `npm start` serves pages and Socket.IO together
on port 3000 (or PORT). Docker includes the server and shared simulation modules.
Any reverse proxy must forward WebSocket upgrades for
`/games/karczmageddon/socket.io/`. Health: `/health` and
`/games/karczmageddon/health`. Matchmaking is single-process; do not run multiple
independent backend instances behind a load balancer for this prototype.
