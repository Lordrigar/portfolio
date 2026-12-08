# Karczmageddon — working specification

Status: playable 1v1/2v2, all four character kits, public/private lobbies, team and
exclusive character selection, ready-up and explicit host starts are implemented.
Mouse-release attacks, larger melee animation swings, remaining ability effects,
numbered health/shield bars and closer framing are complete. Central client/server
telemetry and the local report command are available; see TELEMETRY.md.
See IMPLEMENTATION.md and TODO.md for validation and remaining physical-device
playtests. Remote deployment remains future work.
Created: 2026-12-04. Update this document as decisions are made.

## 1. Confirmed brief

- Original browser multiplayer battle arena with a top-down view.
- Four initial characters: Fox (the established drunken fox), Krecik (little mole),
  Janosik (Polish góral), and Cygan (Gypsy King, emphasizing royalty).
- Small matches: implemented 1v1 duels and 2v2 team brawls.
- AI-generated character models and separate weapons; map built with R3F primitives.
- Integrate into this portfolio and ultimately deploy on the user's own server at
  `/games/karczmageddon/`.
- Desktop keyboard/mouse and mobile touch browsers from day one.
- Round-based elimination, with no respawn within a round.
- Public room browser plus private invites; no duplicate characters in a match.
- Basic attack + one cooldown skill + one ultimate per character.
- Chunky, colorful low-poly 3D with absurd comedy.
- Audience: friends in Europe, up to 10 concurrent players total on a small droplet.
- Krecik's single skill is Charge; Burrow is a backlog alternative.
- Ultimate charge carries between rounds and resets each match. The initial earning baseline
  uses character-specific point costs and configurable rewards, as detailed below.
- Fox's transformation grants a temporary shield only, not additional actual health.
- Compare self-hosted Socket.IO, geckos.io and Playroom; self-hosting is the direction.
- Character models and their dedicated preview are imported. The user authorized
  implementation, review and sequential commit/push of the first five gameplay
  milestones; these now form the private 1v1 basic-attack playtest. New map and
  concealment requirements are tracked below; remote deployment remains pending.

Everything labeled **proposed** is a starting point, not an accepted decision.

## 2. First playable release

Aim for a readable, responsive arena game that friends can join from a link or
public room list and replay immediately. Establish movement and combat before
polishing models. Confirmed choices and the accepted playtest baseline below come
from the user; other numeric values and unresolved kit details remain proposals.

| Area               | MVP scope / status                                                                                                                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Presentation       | Confirmed: chunky, colorful low-poly 3D, top-down view, absurd comedy                                                                                                                                            |
| Camera/rendering   | Confirmed direction: elevated angled view, scrolling follow camera, local player toward bottom of screen; R3F/Three.js and DOM HUD                                                                               |
| Devices            | Confirmed: desktop browser and mobile touch from launch                                                                                                                                                          |
| Players            | 1v1 requires one player per team. 2v2 rooms allow 1–2 players per team, including uneven 2v1 matches; everyone present must be assigned, connected and ready                                                     |
| Joining            | Confirmed: public rooms and private invites; proposed guest nicknames without accounts                                                                                                                           |
| Lobby              | Implemented: public/private rooms, unassigned arrivals, host drag/drop or click/tap team placement, player self-selection, exclusive character picks, ready-up, explicit host start, reconnect and host transfer |
| Mode               | Confirmed: round-based elimination; no respawn until next round                                                                                                                                                  |
| Victory            | Default: first to 3 round wins, 5-minute rounds. Host chooses 1–10 wins and 1–10 minutes at creation or in the lobby; server validates and enforces both                                                         |
| Round tie          | Accepted playtest baseline: simultaneous elimination or time limit is a drawn round; no point awarded                                                                                                            |
| Match duration cap | Scales with settings: 2 × win target × (round duration + 3-second countdown + 3-second break). Allows the longest decisive series plus one tied round; highest score wins at the cap, equal scores draw          |
| Combat             | Confirmed: aimed basic attack + one cooldown skill + one ultimate                                                                                                                                                |
| Team rules         | Confirmed: no duplicate characters across either team; proposed friendly fire off                                                                                                                                |
| Reset              | Proposed: reset health, shield, skill cooldowns, status effects, projectiles and ground hazards each round                                                                                                       |
| Ultimate           | Confirmed: unused charge carries across rounds and resets for each match                                                                                                                                         |
| Map                | Confirmed direction: larger arena extending beyond the viewport, with concealment bushes; exact dimensions/layout proposed                                                                                       |
| End flow           | Proposed: scoreboard, rematch with same room, or return to lobby                                                                                                                                                 |
| Persistence        | Proposed: in-memory rooms/matches; no durable player progression                                                                                                                                                 |

Round lifecycle: countdown → active round → round result → next countdown;
match result when the score or duration cap is reached. Eliminated players watch
the arena with their combat controls disabled until the next round. No separate
spectator slots. Clear persistent poison and other hazards at round end.

### Desktop and mobile controls

- Desktop: WASD movement, mouse aim, **E skill**, **Q ultimate**. Confirmed next
  change: hold the mouse button to preview the attack, release to fire once; holding
  does not repeat fire. Implemented: releasing sends a single server-validated attack command.
  Escape cancels targeting. Shift remains reserved.
- Mobile: left movement joystick, right attack/aim joystick, separate skill and
  ultimate controls. Movement and aiming remain independent, including while moving.
- Confirmed attack-stick behavior: hold and drag to rotate/aim without firing,
  including at the physical rim. Release outside the center dead zone to request
  exactly one basic attack. Returning to center or canceling the gesture discards
  it. The server validates and deduplicates the release. Do not silently add auto-aim; tap-to-auto-aim remains an open choice.
- Proposed targeted skill/ultimate behavior: hold E/Q and move the mouse to position
  a ground/cone preview; release to cast. On mobile, drag from that ability's button
  to aim and release to cast, with an explicit cancel region. Instant self-buffs cast
  on press. Starting an ability aim suppresses basic fire until cast or cancel.
- Aimed ground skills use a clamped targeting distance. Joystick displacement maps
  to direction and distance, so Janosik's throw and Krecik's slam can select areas.
- Handle simultaneous pointers, pointer capture/cancel, left/right handed reach,
  safe-area insets, orientation changes, and scrolling/zoom gestures on the game
  surface. Disabling gestures applies only inside active gameplay.
- Proposed mobile layout: landscape recommended, rotate prompt in portrait, large
  adjustable controls and quality presets. Actual iOS Safari and Android Chrome
  device testing is a release gate; landscape-only play is not yet confirmed.
- Both input systems produce the same server-validated intents, cooldowns and ranges.

Mobile HUD requirement: independent movement and attack/aim joysticks, plus
separate skill and ultimate buttons, as described by the user.

### Public and private rooms

- Public room list shows joinable lobbies with mode, occupancy, available characters
  on this server; no automatic matchmaking or accounts required initially.
- Private rooms stay out of listings; share a code/link. Listing visibility is a
  lobby setting, not a separate transport or a separate simulation process.
- Implemented exclusive picks: first valid server-accepted selection reserves the
  character; changing/leaving releases it. Simultaneous conflicting picks receive
  a clear rejection. All four characters are used in a full 2v2 lobby.
- Never expose resume tokens or private-room details through public listings.
- Implemented admission cap: 10 player slots total, including lobby
  occupants and disconnected reservations. Full server/room states must be visible; do not silently overfill.

Defer automatic matchmaking, ranks, accounts, unlocks, shop, chat/voice,
external spectators, shipped bots, destructible cover, extra maps, additional
characters and gamepad controls. A scripted development client can test capacity.

## 3. Character kits

Confirmed roles: **Krecik = tank; Janosik = DPS; Fox = support;
Gypsy King = crowd control.** The role-based kits below were accepted by the user.
Damage, ranges, durations and cooldowns still need balance tuning.

User-specified attacks and identities below are requirements. Unspecified abilities,
precise mechanics and all balance numbers other than the requested 15% slow / 2s
control duration are proposals. Keep all values configurable in shared data.

| Character          | Identity / role                                       | Basic attack                                                                                     | Cooldown skill                                                                                                                                                   | Ultimate                                                                                                                      |
| ------------------ | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Fox                | Established drunken fox, familiar yellow hat; support | Bottle: small impact damage and sticky poisonous ground AoE, roughly 15% slow plus poison damage | **Accepted:** Na Zdrowie!, a targeted restorative bottle healing an ally or self and clearing poison                                                             | **Accepted:** Liquid Courage, transformation granting a personal temporary shield and a smaller shield to the nearby teammate |
| Krecik             | Bodybuilder mole with barbell-shaped hammer; tank     | Hammer swing with a weight at each end                                                           | **Confirmed:** Bulking Through, charge with sideways knockback and reduced incoming damage; manually stoppable at any time, ending in a small damaging AoE stomp | **Accepted:** Heavy Landing, aimed leap with an expanding impact slam                                                         |
| Janosik            | Polish góral with ciupaga; DPS                        | Ciupaga swing                                                                                    | **Accepted:** aimed ciupaga throw with outward/impact damage, followed by a damaging automatic return; weaker fist basic while the axe is away                   | **Accepted:** Mountain Echo, next three swings send damaging shockwaves forward                                               |
| Cygan / Gypsy King | Crown, cape and regal posture; crowd control          | Gold coin thrown forward like a shuriken                                                         | **Accepted:** Royal Presence, activated poisonous trail; sustained exposure adds a brief non-stacking slow                                                       | **Confirmed:** History Lecture, a forward cone causing a hard 2-second stun; damage does not wake enemies                     |

### Accepted mechanics and proposed details to settle in playtests

- Fox: bottle breaks on first valid hit or range end and leaves a visible puddle.
  Overlapping puddles from Fox refresh exposure rather than multiply poison damage
  or slow. Poison may linger briefly after leaving; duration and puddle lifetime
  TBD. Na Zdrowie! provides limited burst healing and poison removal, not resurrection;
  its cooldown must preserve elimination pressure. Liquid Courage also grants the
  nearby teammate a smaller shield; exact ally range and shield values need tuning.
  Transformation preserves the bottle basic
  attack initially; do not add a second transformed attack kit without a decision.
  Shield expires at transformation end; any remaining shield is removed. No max-HP
  increase, actual-health grant or percentage armor reduction is implied.
- Krecik: charge pushes enemies sideways so it can peel attackers off a teammate.
  The player can stop at any point during the rush, immediately ending movement
  and stomping the ground in a small radius for minor damage. Proposed input:
  press E again on desktop or tap the skill button again on mobile to stop.
  Charge has a readable startup, fixed maximum distance and ends at solid cover;
  each enemy can be knocked back once per cast. Proposed: manual stop, range end
  and wall collision each trigger exactly one stomp; a stun/death interrupts without
  a stomp. Round cleanup never triggers damage. These forced-ending rules remain
  to be confirmed. Damage reduction ends with the rush and does not grant
  crowd-control immunity. The stomp adds no stun. Ultimate slam has a ground
  telegraph and bounded travel time. Proposed: airborne travel is invulnerable;
  departure/recovery are vulnerable. Landing must be valid and inside arena bounds.
  Burrow (short underground movement with speed boost) is retained as a backlog
  alternative and does not occupy an additional MVP button.
- Janosik: show a ground target marker for the throw; clamp range and reject blocked
  or invalid destinations consistently. Accepted: axe plants briefly at the target,
  then returns automatically; both outward and return paths can hit. His basic
  becomes a weaker fist strike while the axe is away. Mountain Echo empowers the
  next three axe swings with damaging shockwaves. Proposed: those empowered swings
  require the axe to be held; range, timeout and interactions with throw need tuning.
  Exact impact shape and per-leg hit limits remain proposed balance decisions.
- King: accepted mist direction is a cooldown activation leaving poisonous trail
  zones; sustained exposure adds a brief slow with a visible buildup indicator.
  Slow refreshes rather than stacks. Activation duration, trail lifetime and
  buildup threshold need tuning. Keep poison damage non-stacking within one source.
  Proposed: Lecture has a visible cone/wind-up and is blocked by walls. Confirmed:
  **hard stun lasting 2 seconds, not broken by poison or other damage**, with no
  attacks, skills or movement during that time.
- Status effects are authoritative. Reapplying one source refreshes duration; slows
  do not add together, use the strongest. Distinct Fox/King poison sources may each
  deal damage. Cap active zones/projectiles and apply poison on simulation ticks.
- Ultimate charge is measured in **points**, with a separate cost per character:
  **Janosik 800; Fox, Krecik and King 1,000** as initial playtest values.
  Defaults: **1 point per enemy HP damaged, 1.5 per HP actually healed, 0.5 per
  damage blocked** by the recipient's shield or damage reduction. Self-healing
  counts; overhealing and overkill do not. Shield damage grants no attacker points.
  Friendly/environment damage and offensive ultimate damage grant no points.
  Passive gain is **10 points/second** while alive, connected and in an active
  round (100 seconds for a 1,000-point ultimate, 80 seconds for Janosik).
  All rewards pause during the recipient's own active ultimate. Each character
  can override cost, passive rate and individual action rates independently.
  Points cap at the character's cost; an accepted cast consumes them once.
  Death and round transitions retain unused points; new matches reset to zero.
  HUD and field guide display the authoritative cost and points/rates.
- Ability HUD uses the same icons across input devices: larger desktop buttons
  with E/Q badges, compact touch buttons, and the ultimate icon/charge bar at the
  bottom center. Charging/ready/active states use authoritative snapshots only.
  Short-phone and landscape layouts keep the local character and sticks clear.

Fox's existing bottle throwing/drinking art supplies continuity references; adapt
those to 3D instead of reusing Phaser gameplay code. Krecik must read as muscular,
and the King must read as royal at the gameplay camera scale. Confirm remaining
visual references before generating models.

Keep animation cosmetic: gameplay timing and hitboxes come from the simulation.
A leap may animate above the arena while its authoritative path/landing resolves
on the flat gameplay plane. There is no general jump button or free vertical combat.

## 4. Arena proposal

Confirmed construction approach: build the map with R3F primitives. Do not generate
an arena model or environment asset pack. Layout and theme below remain proposed.

Working theme: an absurd mountain tavern courtyard, pending visual direction.

- Mirrored team spawns on opposite sides, three connected approaches, central
  contest area, a mix of open shooting lanes and flanking cover.
- Primitive ground, walls, rocks, barrels, fences and simple tavern silhouettes.
- One flat XZ gameplay plane; Y reserved for art, particles and animation.
- Store static cover, spawn points and bounds in shared map data. Client meshes
  and authoritative collision must use the same definitions.
- No dynamic rigid-body props in the first version. Use circles for players,
  rectangles/circles for obstacles and swept projectile collisions.
- Separate initial spawns and multiple exits prevent immediate spawn trapping;
  reset spawn positions before each elimination round.
- Validate map size using time-to-contact and typical attack range before fixing
  world dimensions or making decorative assets.
- Keep team identity readable through rings, icons and silhouettes as well as color.

### Larger map, follow camera and concealment

Status: implemented in the current playtest. These replace the compact arena /
fit-entire-map camera direction. Numeric settings remain tunable playtest defaults.

**Confirmed by the user:**

- Bush patches conceal characters from the enemy. Attacking or performing a
  revealing action exposes a small area around the actor, rather than only the
  actor. A teammate hiding nearby inside that area is exposed too.
- Make the arena larger than the visible play area so moving produces some camera
  scrolling. Retain the elevated angled view and frame the local character toward
  the bottom of the screen, with more visible arena ahead.
- Continue building terrain and vegetation with R3F primitives.

**Implemented defaults, subject to playtesting:**

- The arena is 40 × 32 units (previous prototype: 26 × 18). Retain balanced routes,
  cover, multiple spawn exits and bush flanks. Tune dimensions against travel time
  and attack range; enlarging the floor alone is insufficient.
- Smoothly follow the local player with a fixed, team-relative orientation: each
  team sees its own end toward the bottom and the opposing end ahead. Target a
  player anchor around 65–70% of viewport height. Do not rotate with mouse aim.
  Translate mouse and joystick directions through that camera orientation so
  aiming and movement stay aligned with the screen for both teams.
- Clamp camera travel at arena edges and allow the player anchor to shift there.
  Keep framing, aiming raycasts and touch reach usable across desktop and phone
  aspect ratios; never zoom out simply to fit the entire arena.
- Entering bush coverage conceals an enemy's body, held weapon, nameplate, health
  bar and selection ring. The local player and teammates remain readable, with
  an explicit concealed indicator. Bushes are traversable and do not block shots.
- Valid basic attacks and successful skill/ultimate activations create a small
  reveal circle centered on the actor at activation. Initial playtest tuning:
  radius 2.5 world units, duration 1.5 seconds. Basic attacks and successful skill/ultimate casts invoke this. Active poison
  trail and an axe in flight refresh exposure; leap landing reveals its impact area.
  Repeated actions refresh/create exposure; movement or aiming alone does not.
- Every concealed character inside the active reveal area is visible to the
  opposing team, including a teammate who did not attack. Only the local area is
  exposed; the rest of the bush patch stays concealed. The circle stays at the
  action location for its short lifetime; whether it should follow its creator
  instead remains a tuning decision. Actors hide again once outside all reveal
  areas and still inside bushes, including after a reveal expires.
- Do not silently add proximity detection or reveal-on-damage rules; these are
  separate, unresolved mechanics. Damaging effects can hit concealed characters.
- The server owns bush membership and reveal areas. Filter enemy state per
  recipient/team: undiscovered enemy positions and private combat state must not
  be sent to a client and merely hidden by rendering. Public roster/round scores
  remain available. On reveal send fresh state; on conceal discard interpolation,
  mesh/nameplate state and stale effects that would track the hidden actor.
- Clear reveal areas on round reset/end. Reconnect uses current visibility only;
  knockout/spectator views must not expose concealed enemies to a teammate.

**Review / acceptance checks:**

- An idle hidden enemy disappears; own character and allies remain readable.
- One character attacks while another hides beside them: both become visible
  inside the reveal radius, while a more distant character in the same patch
  remains hidden. Exposure expires correctly and moving out of bushes reveals.
- Both clients receive only the enemy state their team is entitled to see; test
  conceal/reveal transitions, stale interpolation, reconnection and round resets.
- Camera scrolls smoothly through the larger map with the player low in frame;
  both team perspectives and mouse/twin-stick aim agree with screen directions.
- Check map borders, cover occlusion, phone landscape/portrait framing and travel
  time; the arena should support tactical movement without long empty walks.

## 5. Multiplayer options and recommendation

Research checked 2026-12-04. Pricing and provider limits must be rechecked before
purchasing or publishing. The judgments below are project-specific assessments.

| Option                         | R3F fit                                                | Work we own                                                                                  | Hosting/scaling tradeoff                                                                   | Assessment                                                                   |
| ------------------------------ | ------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Socket.IO, WebSocket transport | Render snapshots in R3F; independent of renderer       | Rooms, simulation, prediction, reconciliation, rules and capacity management                 | Fits existing Node/HTTP deployment; ordered TCP traffic can stall under packet loss        | Recommended starting point for this small self-hosted game                   |
| geckos.io                      | Same separation between transport and renderer         | Same game systems plus WebRTC deployment                                                     | Unreliable/unordered WebRTC data channels over UDP; requires UDP exposure and ICE planning | Revisit if measured network behavior justifies extra operational work        |
| Playroom Kit                   | Official React hooks, R3F demo and shooter walkthrough | Combat, presentation, game rules, smoothing; authority/recovery design still needs attention | Managed room/state layer; frontend can stay on our server, multiplayer depends on Playroom | Credible rapid-prototype alternative if managed infrastructure is acceptable |

### Playroom findings

- R3F integration is documented and demonstrated in an official shooter example.
  The initial integration is likely straightforward; that is an engineering
  assessment, not an estimate for finishing this game's netcode.
- Its shooter example performs combat and physics in the host browser. That
  example is not evidence of a trusted dedicated simulation service. If adopting
  that pattern, assess host cheating, background tabs, host departure and state
  continuity. Verify whether another supported authority model meets our needs.
- Published billing currently lists Free at **10 unique users/day**, and Lite at
  **$10/month including 10,000 MAU**, then **$0.0015/additional MAU**. MAU counts
  unique devices over the calendar month. Illustratively, 20,000 MAU is $25/month
  under that published formula, before any applicable taxes.
- MAU is not simultaneous capacity. Reviewed documentation does not establish a
  guaranteed CCU limit, update rate, region/latency SLA or capacity for this game.
  Confirm these with the provider and test four-player rooms before relying on it.
- `maxPlayersPerRoom` can enforce our two/four-player room limit. This setting
  alone says nothing about total service concurrency.

### Proposed decision

Start with **self-hosted authoritative Node.js + Socket.IO over WebSocket**.
This fits the existing deployment and keeps match authority independent of any
player's browser. Four players per match makes this a reasonable candidate to
validate, not proof of sufficient capacity. Socket.IO provides transport and room
messaging, not a game engine or automatic authoritative multiplayer.

Keep networking behind a small application interface, but implement only one
transport. Switching to geckos or Playroom later would still require protocol,
recovery and potentially authority changes; do not promise a drop-in replacement.

Sources:

- [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/)
- [Socket.IO transport options](https://socket.io/docs/v4/client-options/)
- [geckos.io official README and deployment notes](https://github.com/geckosio/geckos.io)
- [Playroom R3F integration](https://docs.joinplayroom.com/frameworks/web/r3f)
- [Playroom shooter example](https://docs.joinplayroom.com/examples/multiplayer-shooter-game)
- [Playroom pricing](https://docs.joinplayroom.com/billing)
- [Playroom room options](https://docs.joinplayroom.com/api-reference/js/InitOptions)

## 6. Server authority and network contract

**Confirmed requirement:** clients send commands / input intent; the dedicated
server simulates gameplay and decides all outcomes. Applies to multiplayer and
solo practice. A room creator is an ordinary client, never the authoritative host.

- Commands contain movement/aim intent, action requests, bounded targets and
  sequence IDs. The server validates identity, room/phase, finite values, input
  rate, cooldowns and legal actions before applying them on its fixed tick.
- Clients cannot set position, speed, hits, damage, HP, death, cooldowns, status
  effects, bush concealment, reveal areas, scores or timers. Extra outcome fields
  are ignored. Client clocks and frame rates never advance server simulation.
- Client movement prediction, reconciliation and interpolation affect presentation
  only. The server's position always wins; prediction cannot resolve combat or
  reveal a concealed enemy. Camera, controls, animation and effects are client work.
- Bush membership, action-triggered exposure and reveal expiry are server-owned.
  Each team receives filtered snapshots and reconnect state; hidden enemy positions
  and private combat state are omitted, not merely rendered transparent.

- Pure shared JavaScript modules define movement, collision, character stats,
  abilities and map data; no React, Three.js or browser imports in these modules.
- Server owns movement validation, projectile spawning/collision, damage,
  cooldowns, shield, poison, crowd control, deaths, round resets, score, timers
  and match transitions.
- Clients send bounded input intent: sequence number, movement vector, aim and
  attack/skill/ultimate intent and bounded ground target. Never accept client-reported
  hits, health or final position. Validate cast eligibility, charge and target range.
- Initial tuning values: **30 Hz fixed server simulation**, **20 Hz snapshots**,
  and up to **30 Hz input packets**. Measure before increasing rates.
- Predict local movement immediately; reconcile using acknowledged input sequence
  numbers and replay pending inputs. Interpolate remote snapshots using a small
  adaptive buffer, initially around 100 ms. Use monotonic server ticks for timing.
- Render effects immediately where useful, but resolve damage only on the server.
  Support projectile, melee sweep, cone and ground-zone queries; defer historical
  hit rewinding/lag compensation. Use the same geometry for previews and hit queries.
- Give snapshots ticks and current state visible to each recipient team. The
  current prototype filters both snapshots and reconnect acknowledgements per team.
  Discard stale state and avoid queueing obsolete motion during congestion or disconnection.
- Repeated input packets carry held state; sequence and deduplicate one-shot
  ability actions. A short server input timeout releases stale movement/fire.
- Acknowledge and deduplicate lobby/start/rematch commands. Socket.IO ordering
  does not guarantee delivery across disconnections; reconnect gets a fresh state.
- Proposed lifecycle: lobby → countdown → active round → round result →
  next countdown or match results → lobby/rematch. Resolve all same-tick deaths
  before checking round winners so simultaneous elimination is consistent.
- Implemented lobby flow: the host explicitly requests Start after all required
  players are ready and teams are valid; the server validates the host and start
  conditions. Readying up never starts a match. A fifth player
  cannot enter a 2v2 match; joins during play are denied except reconnection.
- Proposed reconnect window: 15 seconds using a server-issued resume token.
  Disconnected avatars stop receiving input and remain vulnerable. After expiry,
  end the match as a forfeit; simultaneous team expiry produces an abandoned match.
  Countdown disconnections cancel back to the lobby; active-match departure or
  expired reservations forfeit. Teams can temporarily unassign a slot to swap.
  Team, character, membership and settings changes reset readiness. Rematches
  require everyone to vote and then the host to start; the host can return to lobby.
- Room creator controls lobby settings, but is not simulation authority. Leaving
  or disconnecting transfers controls to the first connected player and resets
  readiness. Returning does not reclaim host privileges. During play the server continues the match
  under the same disconnect policy as for every other player.
- Validate payload shape/size, finite vectors and room membership; cap input rates,
  rooms, public listings, projectile and hazard counts. Expire empty rooms. No room-code guessing protection
  should depend solely on obscurity; throttle joins and use unpredictable codes.

## 7. Repository and deployment integration

Observed existing setup: React 19/Vite, React Router, Express 5, Docker Compose,
port 3000 bound to host loopback. Fox Adventure is a lazy-loaded Phaser game.
Three.js, R3F and multiplayer libraries are not currently declared dependencies.
The production server has an explicit route allowlist rather than a universal
SPA fallback. Reverse-proxy configuration and remote server hardware are unknown.

Proposed future layout (only this spec exists initially):

```text
src/games/karczmageddon/
  SPEC.md
  Karczmageddon.jsx       # lazy-loaded entry and lifecycle
  client/                # scene, camera, inputs, HUD, prediction, network adapter
  shared/                # headless simulation, map, stats, protocol
  server/                # room manager and authoritative match runner
public/games/karczmageddon/
  models/
    characters/          # fox, krecik, janosik, gypsy-king; each has animations/
    weapons/             # separate props grouped by the same character slugs
  audio/
```

Integrate the match runner with the existing Express HTTP server initially;
replace `app.listen` with an explicit HTTP server attachment when implementing.
Use a distinct Socket.IO path, proposed `/games/karczmageddon/socket.io/`, configured
identically on client/server and reverse proxy. The game page route and Socket.IO
path are separate concepts. Vite development needs a matching WebSocket proxy.

Future integration checklist:

- Add lazy frontend route, document title and Games library card.
- Add `/games/karczmageddon` and trailing-slash form to production route allowlist;
  room invites can use `?room=...` without introducing dynamic path routes.
- Compile the TypeScript server during the Docker build. Runtime copies
  `build/server`, production dependencies and built static assets; shared source
  for the telemetry report is also included. No TypeScript runner is needed.
- Verify HTTPS/WSS upgrade forwarding and proxy timeouts; no extra public port
  is needed for the proposed same-origin Socket.IO setup.
- Keep deployment configuration server-side; never embed secrets in Vite assets.
- Add game health/capacity metrics and graceful shutdown. In-memory matches do not
  survive process restart; initially deploy between play sessions and communicate
  interruptions. Clean up render loops, sockets and GPU assets when leaving the game.

### Capacity plan

Confirmed audience: friends in Europe, up to **10 concurrent players total** on
the user's small droplet. This is not a ten-player arena. Test two full 2v2 rooms
plus one 1v1 room, and separately five 1v1 rooms. Include connected lobby occupants
in the cap. Actual capacity is unknown until measured; confirm droplet CPU/RAM,
region, bandwidth, reverse proxy and other workloads before deployment.

Measure tick duration (p50/p95), event-loop lag, memory, room/player counts,
bytes per player, RTT, disconnects and frame time. At 30 Hz, the tick budget is
33.3 ms; maintain substantial headroom rather than treating that as a target.
Load-test multiple independent rooms and cap admission before overload.

Scale later by pinning each match to one simulation worker/process and routing
clients to its owner. A Socket.IO adapter alone does not distribute simulation
authority. Add cross-worker room discovery only when needed; no Redis/database
requirement for the MVP.

## 8. AI model and art workflow

All four characters and five separate props are now imported. See
[MODEL_ASSET_REVIEW.md](MODEL_ASSET_REVIEW.md) for the complete roster inventory,
validation and preview instructions. All 55 required clips plus five optional
Janosik variants are present. Krecik's stomp animation still needs visual refinement.

The Fox v2 archive replaces the initial assets and has been reviewed. See
[FOX_ASSET_REVIEW.md](/Users/nerdy/Developer/portfolio/src/games/karczmageddon/docs/FOX_ASSET_REVIEW.md)
for the measured inventory, validation findings and remaining integration checks.
The local preview is at `/games/karczmageddon/model-preview/`; `npm run audit:models`
refreshes its audit data after model replacement. This validates the initial
pipeline; v2 contains all 13 planned clips and both bottles with no format errors
or warnings. Visual approval, runtime effects and mobile performance remain open.

Use [ASSET_PROMPTS.md](/Users/nerdy/Developer/portfolio/src/games/karczmageddon/docs/ASSET_PROMPTS.md)
for character model prompts, separate weapon/prop prompts, per-action animation
briefs, and proposed rig/export conventions. These are asset briefs; exact costume
choices and animation durations remain subject to visual approval and balance.
Map geometry uses R3F primitives; ground effects, shields, projectiles and telegraphs
are runtime visuals rather than effects baked into the character animation files.

1. Confirm visual direction, reference ownership, character silhouettes and palette.
2. Prototype with primitive stand-ins; keep gameplay development independent of art.
3. Generate one character first and prove the full pipeline before producing four.
4. Inspect mesh, repair topology as needed, simplify materials, rig and animate.
   AI generation does not guarantee game-ready topology or usable animation.
5. Normalize GLB scale, ground origin, facing axis and animation names. Required
   clips: idle, locomotion, basic attack, skill, ultimate, hit and knockout.
   Additional needs include Fox transformation, Krecik charge/leap and King lecture.
   Character-specific skeletons are acceptable; share naming and runtime contracts.
6. Initial art budgets: roughly 10–20k triangles per character, 1–2 materials where
   possible and up to 1K textures. Adjust based on visual quality and profiling.
7. Test silhouettes and attack telegraphs at actual camera size. Verify exported
   assets, texture size, animation transitions and load time in the browser.
8. Track generation source/tool, usage rights, source files and optimized runtime
   exports. Select a generation/rigging tool and budget before spending on assets.

Suggested rendering baseline: simple lighting, restrained shadows, instanced
repeated props, capped pixel ratio, modest particles and no mandatory postprocessing.
Target 60 FPS on an agreed desktop and stable 30 FPS minimum on an agreed midrange
phone, with 60 FPS preferred. Start mobile at reduced shadows/pixel ratio and
profile thermal behavior during repeated matches. Reference devices remain open.

## 9. Work phases and completion gates

| Phase             | Deliverable                                                                                            | Gate before moving on                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| 0 — Scope         | Resolve questions, choose launch mode/platform/transport, record decisions                             | MVP scope and server constraints are clear                                                      |
| 1 — Network proof | Primitive arena, one generic character, two remote browsers, authoritative movement and one projectile | Move, aim and hit from desktop and phone over the real HTTPS/proxy path; inspect 100–150 ms RTT |
| 2 — Full match    | Public/private rooms, exclusive picks, elimination rounds, scoring, timers, rematch and reconnect      | Complete both match sizes; no duplicate picks, score divergence or room leaks                   |
| 3 — Four kits     | Four stand-in kits: basic, skill and ultimate; poison, shield, charge, leap and stun                   | Playtests show readable counterplay and useful team combinations                                |
| 4 — Art and feel  | Proven AI asset pipeline, four models, primitive map polish, effects, sound and HUD                    | Assets fit budgets; silhouettes, hit feedback and abilities remain clear                        |
| 5 — Release       | Routing, container packaging, proxy, capacity checks and deploy runbook                                | Direct links work; remote devices finish matches; target load retains headroom                  |

Build 1v1 first as the smallest network proof even if 2v2 is the headline mode.
Do not treat an offline prototype as proof that multiplayer works. Effort estimates
should follow phase 0 and the network proof; AI asset cleanup and netcode are the
largest current uncertainties.

## 10. Verification and release acceptance

- Headless simulation checks: collision, projectile tunneling, cooldowns, damage,
  deaths, round winners/ties, resets, shield absorption/expiry, poison/slow stacking,
  charge carryover, ultimate consumption, knockback, stun and valid leap landings.
- Charge checks: manual stop applies promptly, reduction ends with the rush, one
  stomp per permitted ending, duplicate stop commands cannot repeat damage, and
  forced interruption/round cleanup follow the agreed ending rules.
- Network integration checks: room isolation/capacity, illegal input rejection,
  public/private listing, exclusive picks, ready/start rules, duplicate cast commands,
  10-player server cap, reconnect expiry and match cleanup.
- Real independent-browser tests for two/four players, multiple simultaneous rooms,
  refresh/disconnect, background tab and creator departure. Local tabs alone are
  insufficient for release validation.
- Simulated latency/jitter/loss: evaluate corrections, stalled TCP traffic, stale
  input release and recovery. Record observed limits; no zero-lag claim.
- Test iOS Safari and Android Chrome on real phones: multi-touch move/aim/cast,
  cancel, safe areas, orientation changes, connection switching and sustained FPS.
- Confirm controls clear on blur/pointer cancel, resizing keeps aim accurate, HUD is readable,
  sound can be muted, and reduced motion disables shake/flashes where practical.
- Build portfolio and run relevant existing tests; verify Fox Adventure and the
  portfolio still load. Confirm production direct links and missing-asset 404s.
- Record reference-device FPS and server load results at the chosen launch cap.
- Release scope is met only when remote desktop and mobile users can discover a
  public room or use a private invite, select from the four exclusive characters,
  use all three actions, finish elimination matches and rematch on the server.

## 11. Remaining questions and proposals to resolve

Highest priority before implementation:

1. Tune the accepted kits: healing/shields, transformation duration, returning axe,
   three shockwave swings, poison exposure slow, and skill/ultimate timings. Earlier
   Tipsy Dash and Highland Fury pitches are superseded. No extra Fox offensive
   transformation bonus is currently agreed.
2. Confirm Krecik charge ending details: E/button recast to stop, and whether range
   end/wall collision also stomp. Proposed forced stun/death does not trigger a stomp.
3. Playtest the slower ultimate earning baseline; review attack cadence versus
   ammo/reloading and whether any passive health regeneration belongs in the game.
4. Mobile: landscape-only acceptable? Do we want tap-to-auto-aim, and which reference
   phones should set the quality budget? Camera tilt and map theme remain proposed.
5. Droplet CPU/RAM/region and reverse proxy; no exact capacity claim until tested.
6. Preferred model-generation/rigging tools, existing subscriptions, asset budget,
   deadline, and Polish/English UI preference.

Do not treat unanswered proposals as accepted requirements. The user subsequently
authorized the first five playable milestones, tracked in IMPLEMENTATION.md. This
1v1 basic-attack slice does not yet deliver the full launch scope above.

## 12. Decision log

| Date       | Decision                                                                                                                                                                                                    | Status                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| 2026-12-04 | Name, four named characters, top-down multiplayer, portfolio/server destination                                                                                                                             | Confirmed brief                                                     |
| 2026-12-04 | Import Krecik, Janosik and King bodies/props, extend shared roster preview, validate all nine GLBs and commit/push assets plus preview                                                                      | Authorized by user                                                  |
| 2026-12-04 | Replace Fox with supplied v2 assets: all 13 planned clips, restorative bottle and blended skinning; all three GLBs validate without errors/warnings                                                         | V2 assets imported and audited                                      |
| 2026-12-04 | Inspect supplied Fox/bottle GLBs and build local R3F model preview; report 3 available clips and 10 missing planned clips                                                                                   | User-requested asset validation                                     |
| 2026-12-04 | Map built with R3F primitives; character/weapon/animation prompt pack added in ASSET_PROMPTS.md                                                                                                             | Confirmed map approach; asset production briefs drafted             |
| 2026-12-04 | Krecik tank, Janosik DPS, Fox support, Gypsy King crowd control                                                                                                                                             | Confirmed by user                                                   |
| 2026-12-04 | Desktop + mobile launch; public rooms + private invites; no duplicate characters; elimination rounds                                                                                                        | Confirmed by user                                                   |
| 2026-12-04 | Basic attack + one cooldown skill + one ultimate; E skill, Q ultimate, mouse basic; mobile twin-stick controls                                                                                              | Confirmed by user                                                   |
| 2026-12-04 | Colorful chunky low-poly comedy; friends in Europe, max 10 concurrent players on small droplet                                                                                                              | Confirmed by user                                                   |
| 2026-12-04 | Krecik uses Charge; Burrow goes to backlog                                                                                                                                                                  | Confirmed by user                                                   |
| 2026-12-04 | Ultimate charge carries across rounds and resets per match; earning formula proposed                                                                                                                        | Confirmed charge persistence                                        |
| 2026-12-04 | Fox transformation provides temporary shield only, consumed before health                                                                                                                                   | Confirmed by user                                                   |
| 2026-12-04 | R3F + authoritative Node/Socket.IO                                                                                                                                                                          | Implemented locally for the 1v1 playtest; remote deployment pending |
| 2026-12-04 | Both 1v1 and 2v2, first to 3 round wins, 90-second rounds, no points for tied rounds, 10-minute match cap                                                                                                   | Accepted initial playtest baseline                                  |
| 2026-12-04 | King Lecture is a hard 2-second stun; incoming damage does not break it                                                                                                                                     | Confirmed by user                                                   |
| 2026-12-04 | Fox Na Zdrowie! heal/poison cleanse and Liquid Courage ally shield; Janosik damaging return axe/fist fallback and Mountain Echo; King trail exposure slow; Krecik sideways peel and expanding ultimate slam | Accepted role-based kit direction                                   |
| 2026-12-04 | Krecik can stop his charge at any time and stomp nearby ground for small AoE damage                                                                                                                         | Confirmed by user                                                   |
| 2026-12-04 | Charge stop input and forced-ending/stomp rules                                                                                                                                                             | Proposed                                                            |
| 2026-12-04 | Other unfinished kit mechanics and targeting details                                                                                                                                                        | Proposed                                                            |
| 2026-12-04 | Implement, review, commit and push milestones 1–5: arena, controls, private 1v1 networking, basic attacks and elimination match loop                                                                        | Authorized by user; see IMPLEMENTATION.md                           |

| 2026-12-04 | Bush concealment with action-triggered area reveal that can expose nearby hidden teammates; larger scrolling arena with local player low in frame | Implemented in playtest; numeric tuning defaults remain adjustable |
| 2026-12-04 | Clients send intent; server simulates every gameplay outcome, including solo practice and bush visibility; client prediction is presentation only | Confirmed requirement; implemented |
| 2026-12-04 | Fix attack playback and implement the accepted E/Q kits with server-owned cooldowns, ultimate charge, targeting, status effects and animations | Implemented playtest defaults; see IMPLEMENTATION.md |
| 2026-12-04 | Touch aiming fires only at the rim; Fox bottles land at mouse target within range; character guide page; blended melee recovery and ultimate area particles | Implemented playtest refinement |
| 2026-12-04 | Queue mouse-release attacks, larger melee animation swings with existing range, full lobby/team/ready/host-start UI, remaining ability effects, larger numbered health bars and slightly closer camera | Planned in TODO.md, in the user-requested order |
| 2026-12-04 | Add centralized client/server performance collection: FPS/frame time, RTT, snapshot/input gaps, prediction corrections, server load and correlated lifecycle events; initially JSONL logs with later session reports | Planned in TODO.md §6; not collecting yet |
| 2026-12-06 | Implement telemetry first, then full 1v1/2v2 lobbies and host starts, with separate commits | Implemented and reviewed; device playtests remain |

## Playtest feedback — 2026-12-06

- Enemy HUD entries remain a neutral nickname/character roster at all times. Do not
  display concealment messages or switch their global health/status display when
  they enter a bush. Enemy HP is shown only above an actually visible character.
- Local bush vision: a living, connected player can see an enemy within 2.25 units
  in the same bush patch with clear line of sight. This is viewer-specific, not a
  whole-patch or team-wide reveal. Nearby foliage lowers cosmetically around the
  local player. Dead/disconnected viewers do not provide this proximity vision.
- Successful actions still reveal the existing local area, including nearby allies;
  remove the cosmetic reveal ring around attacks. Melee aiming shows the hit cone.
  Bottle landing areas and real ground hazards remain visible.
- Increase melee motion again: deliberate wind-up, sharper strike and follow-through,
  preserving grip, forward weapon clearance, recovery, damage and gameplay reach.
- Every E/Q press previews the relevant reach/footprint: charge lane plus stopping
  stomp, cast limit and landing area, shield radius, poison footprint, echo lane or
  lecture cone. Use shared kit/target rules and account for cover. Janosik's basic
  preview distinguishes fist reach while the axe is away. Practice controls dim
  while an ability is being aimed so they do not obscure the preview.

### Damage spotting — 2026-12-06

Enemy damage reveals the struck character for 1.5 seconds from the latest hit.
Shield absorption and poison ticks count; fully prevented/zero damage does not.
The reveal follows that actor, does not expose nearby teammates, and clears on
round/practice reset. The server owns the timer; clients cannot request it.
Action-triggered area reveals and neutral enemy HUDs remain as specified above.

## Portfolio UI direction — 2026-12-06

Use the portfolio's existing neon synthwave style across all game-related pages
and new screens: dark violet panels, chrome italic display typography, pink/cyan
borders and accents, and the existing stars/sun/grid scene. Stack game-library
cards and give both games small character artwork. Include a game overview,
illustrated character/skill guide, and matching model-lab/menu/lobby/results/HUD
styling. Character thumbnails use the existing models. Preserve gameplay rules,
readable combat/team cues, responsive layouts, keyboard focus and reduced motion.

## Map pickups — implemented playtest baseline (2026-12-08)

Each round starts with two server-owned pickups beside the central well:

| Pickup            | Location (x, z) | Effect                              | HUD                                                             |
| ----------------- | --------------- | ----------------------------------- | --------------------------------------------------------------- |
| Neon green cross  | (-3.3, 0)       | Restore up to 40 HP instantly       | Brief actual-healing confirmation after collection              |
| Glowing red sword | (3.3, 0)        | +30% outgoing damage for 15 seconds | Remaining seconds and a shrinking duration bar after collection |

Walk within collection reach to collect automatically, with clear line of sight.
Only living, connected, grounded players qualify. Full-health players cannot
consume healing. The closest eligible player wins contention; stable actor ID
breaks exact ties. Pickup collection alone does not reveal someone in a bush.
Availability is represented by world icons only; there are no availability, collected
or respawn indicators on the HUD. Snapshots never identify a hidden collector.

Boost applies to all outgoing damage at impact/tick time, including abilities and
poison, before defender shields/reduction. It refreshes rather than stacks, expires
at an authoritative deadline and is removed on death or round reset. Environmental
healing from packs does not award ultimate points. Health has no lingering buff;
the HUD confirmation lasts three seconds. Boost duration advances on server time,
independently of rendering FPS.

Pickups do **not** respawn within the current round. Fresh rounds, rematches and
practice character resets restore both. Definitions use reusable BasePickup and
BasePickupEffect classes. A positive per-spawn respawnMs enables timed reuse at
the same coordinates for a future mode; null/omitted disables it.

## Server bots — implemented playtest baseline (2026-12-08)

The host can add bots to either team's free slots in a 1v1/2v2 lobby, choose an
unused enabled character or let the server choose, and remove or reassign bots.
Bots reserve seats and character picks; remove one before a friend joins a full
room. Bots are always ready. Humans must still ready up and the host starts the
match. Rematches require only human votes. Team/roster changes reset human
readiness. Bot management is unavailable during combat and in solo practice.

Bots have the same health, speed, attacks, cooldowns, ultimate point costs,
visibility rules and pickup rules as humans. Server-only controllers decide at
10 Hz and submit ordinary movement/fire/ability intents to the existing 30 Hz
simulation. They navigate around cover, approach targets, keep basic ranged
spacing, use attacks/skills/ultimates and seek nearby pickups. Ability tactics
are reusable by ability type rather than character identity. Unknown ability
types safely opt out until a tactic is registered.

Bots can target only currently visible enemies under the shared bush/reveal
rules. Without visible enemies they explore public terrain, not hidden actor
positions. Starter bots have no difficulty selector, aim-leading or coordinated
team tactics yet. Human playtesting will guide difficulty/balance refinements.

Bots never become room host, cannot be resumed/adopted by a socket, and do not
keep a room alive after all humans and reconnect reservations leave/expire.
The server's 10-actor budget includes bots to bound simulation load. Lobby and
match HUD label bots. Per-client FPS/network metrics exclude them; server load
metrics include total actors plus a separate bot count.

## Touch aiming response (2026-12-08)

Attack-stick and ability drags share a gentler radial response: 8-pixel dead zone,
60-pixel full-range drag and exponent 1.35 for finer short-range targeting. A
30-pixel drag selects about 31% range. Direction is preserved, max range remains
reachable on compact phones, and the knob shows selected pull strength. Movement
keeps its existing response. Fire-on-release and cancel behavior remain unchanged.
