# First playable milestones

Current playtest: public/private 1v1 and 2v2 with explicit host starts, exclusive
character picks and teams. All four kits, mouse-release controls and readable
health/effects are implemented. Central performance collection runs locally and
on the Node server; see [TELEMETRY.md](TELEMETRY.md). Remaining physical-device
checks are tracked in [TODO.md](TODO.md). The sections below retain milestone
history; the latest updates supersede earlier prototype limitations.

Authorized scope: implement, review, commit and push milestones 1–5 in order.
Those milestones delivered the initial basic-attack 1v1 playtest. Full skill kits
were added subsequently (see below), followed by public room browsing and 2v2. No remote deployment is requested.
The later authorized map/concealment addition is recorded below.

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
5. Complete — 3-second countdowns, configurable elimination rounds (5 minutes by default), full resets,
   configurable win target (default 3), tied rounds without points, scaling match cap,
   disconnect forfeits, mutual rematch and return to lobby. Review: real-socket
   three-win match/rematch, timeout/double-knockout/forfeit and global 10-slot
   reservation tests; browser countdown, score/health HUD, refresh/resume,
   forfeit result and return to lobby. Reviewed interpolation and attack counter
   resets across rounds. All 41 repository tests and production build pass.
   Production smoke check passed for page/asset routes, missing-asset 404,
   Socket.IO room creation and live capacity metrics.

## Larger arena, follow camera and authoritative concealment

Implemented: 40 × 32 arena, north/south spawns, expanded flanks and cover, primitive
instanced bushes, smoothly scrolling angled camera, local player framed near 68%
of screen height away from edges. Camera clamps at map boundaries; both teams
see their own end below and the enemy end ahead. Keyboard and mobile sticks use
screen-relative directions; mouse aim raycasts through the current camera.

Server-owned bush membership hides enemy state. Successful basic attacks create
2.5-unit reveal circles for 1.5 seconds at the attack location. All concealed actors
within the area become visible to opponents, including a nearby hidden teammate;
the rest of the bush remains concealed. Movement/aiming alone do not reveal.
Allies stay visible with a green concealed marker. Reveal rings indicate exposure.
Visibility is filtered per recipient in world snapshots, room updates and resume
acknowledgements. Hidden actors' coordinates, HP, aim and combat state are omitted;
the client removes their mesh and interpolation history. Round cleanup clears
reveal areas. Skills/ultimates use the same reveal hook; sustained mist and an axe in flight
refresh exposure, and leap landing exposes its impact area.

Every gameplay outcome is simulated by the server, including solo practice. The
client sends input/action commands and handles camera/rendering, prediction and
interpolation; predicted movement is corrected by authoritative snapshots and
cannot decide hits, damage, status or visibility. Practice reserves one player
slot and requires the backend, supports server-validated character changes and
cannot admit opponents. No client-owned offline combat simulation remains.

Review: pure rules tests cover hidden allies, local-area exposure, expiry, invalid
attack/cooldown behavior and cleanup. Real Socket.IO tests cover hidden-state
omission, reconnect privacy, malicious outcome fields and authoritative practice.
Projection tests cover both team orientations, desktop/phone aspect ratios, low
player framing and clamping. Two-browser inspection verified opposite-team hiding
and attack exposure; solo inspection verified bush feedback and camera scrolling.
All 46 repository tests pass; production build succeeds.
Physical-phone multi-touch/performance still require device playtesting.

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
4. Desktop: WASD/arrows move, mouse aims, hold left click to preview, release to attack once.
   Mobile: left stick moves, right stick aims while held and attacks once on release. The
   Touch controls button also exposes sticks on desktop. Landscape is recommended.
5. Check cover collision, ranged impacts and poison, melee range, HP and knockouts.
   Enter bushes to conceal; attack to reveal yourself and anyone within 2.5 units
   for 1.5 seconds. A distant character in the same patch stays hidden.
   Refresh one tab during a match to check its 15-second reconnect reservation.
6. The configured win target ends the match (default first to 3). Everyone votes
   for rematch, then the host starts it, or returns everyone to the lobby.
   The host chooses 1–10 minutes per round and first to 1–10 at creation or in the
   lobby. Changes reset readiness; rematches preserve settings.

No respawn during a round. A round timeout or simultaneous knockout awards
no point. Default rounds last 5 minutes. The match cap is 2 × win target ×
(round length + 6 seconds), allowing the longest decisive series plus one tied
round. At the cap, the higher round score wins; an equal score draws.
Leaving during an active match forfeits immediately. A disconnected avatar remains
vulnerable during its 15-second reservation, then forfeits if it fails to return.
Rooms are in memory and disappear when the backend restarts. Session restoration
is per tab, using sessionStorage. Capacity is 10 reserved player slots globally;
this is a limit, not a measured droplet load benchmark.

Current playtest is private 1v1 with basic attacks, E skills and Q ultimates. All four models and
weapons are available; solo practice lets you check movement, attacks and effects
without an opponent, using the same server simulation. Public room discovery, 2v2, audio and remote
server deployment remain later work. Touch input and responsive styles are
implemented; browser visual checks covered narrow and wide layouts. Physical-phone
performance and simultaneous multi-touch still need device playtesting.

Production: `npm run build` then `npm start` serves pages and Socket.IO together
on port 3000 (or PORT). Docker includes the server and shared simulation modules.
Any reverse proxy must forward WebSocket upgrades for
`/games/karczmageddon/socket.io/`. Health: `/health` and
`/games/karczmageddon/health`. Matchmaking is single-process; do not run multiple
independent backend instances behind a load balancer for this prototype.

## Attack playback and full E/Q playtest kits

All four accepted skill/ultimate kits are implemented for the current playtest.
Animations now give idle attacks their matching lower-body motion too, keep
running legs for moving attacks, explicitly stop competing layers and reset action
weights. Bone-pose regression checks verify repeated attacks actually move the
arms; skill, charge, leap, stun, death and reset clips are exercised as well.

- Fox E: targeted restorative bottle, 30 healing in 1.8 units, poison cleanse,
  9-second cooldown. Can target self. Q: 45 personal / 25 nearby ally shield for
  6 seconds, visible transformation stance; shield absorbs damage before HP.
- Krecik E: short rush with 50% damage reduction and sideways knockback, 10-second
  cooldown. E again stops immediately; manual stop, range end and wall collision
  stomp once for 12 damage in 2 units. Stun cancels without a stomp. Q: targeted
  leap up to 7 units, airborne immunity, 40 damage in a 3-unit landing area.
- Janosik E: up to 8-unit axe throw, 22 outward / 18 return damage (once per leg)
  plus 8 impact damage within 1 unit; 8-second cooldown. Held weapon disappears
  while away, basic becomes a 10-damage fist; catch restores the axe. Invalid
  wall-blocked throws are rejected. Q empowers the next three held-axe swings
  with 16-damage piercing shockwaves, expiring after 10 seconds.
- King E: 4.5-second poison trail, 11-second cooldown; 7 poison damage/sec per
  source and a brief slow after 700 ms exposure. Q: 500 ms telegraphed 75-degree
  cone, 6-unit range, hard 2-second stun; cover blocks it and damage does not wake.

Ultimate charge: 3/sec while alive/connected in active combat plus 0.8 per effective
HP damage to enemies. Caps at 100; no shield/overkill/friendly damage credit and
no earning during one's own ultimate effect. Unused charge survives round resets,
resets per match. Cooldowns, shields, poison, stun, throws and effects clear on
round cleanup. These balance values are initial playtest defaults in shared data.

Desktop: hold E/Q, aim with mouse, release to cast; Escape cancels. Keyboard ignores
text fields; character selection returns focus to the game. Mobile: drag from the
E/Q button to target, release to cast; drag over 180px away to cancel. Ability aim
suppresses basic firing. Target markers, cooldown/charge buttons and shield/stun
feedback are visible. Solo practice starts with a full ultimate and offers a
server-validated Refill abilities button, denied in multiplayer. Practice still
has no opponents; support-to-ally and damage interactions are covered by simulation
tests until 2v2 arrives. Test actual multi-touch and balancing on real phones.

Validation: all 57 repository tests pass, production build succeeds, and browser
checks exercised all four E/Q kits, charge stop, weapon return, resource feedback
and attack poses. No new browser runtime errors during the final checks.

## Input, targeting and readability refinements

- Touch attack stick aims freely within its travel and only fires at the physical
  rim. Firing has an amber rim indicator; retracting immediately stops fire.
- Fox basics use the mouse's ground target, with server-owned direction/range
  clamping and earlier enemy/cover collisions. Touch aim clears stale mouse target
  coordinates and retains directional maximum-range throws.
- Attack recovery crossfades for 140 ms, retaining the final pose during recovery
  and preserving moving leg cycles through attacks. Regression checks measure arm
  and pelvis continuity for Krecik/Janosik and verify leg animation phase.
- `/games/karczmageddon/characters/` is a lightweight character/skill guide linked
  from menu, lobby and practice. Guide links open separately to preserve a match.
- Janosik's ultimate has charge motes, a local direction/reach lane and particle
  trails on shockwaves. The King's wind-up/lecture has a lit cone edge and moving
  particles, clipped by static cover. Cosmetic effects use server state and never
  change hits or reveal hidden enemies.

Validation for these refinements: all 61 repository tests pass; browser checks
covered inner/rim stick input, nearby cursor landing, melee playback, ultimate
particles and guide navigation. Physical-phone multi-touch remains a device check.

## Batch update 2026-12-06 — item 1

Mouse hold previews the primary attack; release sends one sequenced command with
its aim/target captured at release. The server deduplicates it, validates state
and cooldown, and consumes rejected requests instead of queuing them. Escape,
blur, cancellation and round transitions clear mouse aiming. Touch rim-fire and
Fox cursor-distance targeting remain available. Primary previews distinguish
melee cones, bottle landing areas and ranged lanes.

## Batch update 2026-12-06 — item 2

Krecik/Janosik primary and empowered swings use an 88-degree weapon yaw sweep
(previously 52), greater pitch/roll and follow-through, and a stronger torso turn.
Throw and other skill poses retain their previous amplitude. Combat range, arcs,
damage and collision are unchanged. Sampled grip/weapon-head clearance checks and
stationary/moving/recovery pose regressions pass. Imported GLBs remain unchanged.

## Batch update 2026-12-06 — item 4

Heal impacts show mint crosses and rising motes, restorative bottles carry a mint
trail, and shields/transformation have blue orbiting particles and expiry wisps.
Charge produces ground dust; landing has a persistent warning perimeter, followed
by an expanding impact pulse and debris. Axes distinguish outward and return
trails, impact and catch. King mist uses one bounded batch for recent patches.
Actor-attached effects require visible player state; transient effects use server
event lifetimes and clear with rounds. No damage/timing/range changes. Rules and
visibility regressions, build and browser cast checks pass; real-phone performance
remains part of device playtesting.

## Batch update 2026-12-06 — item 5

World-anchored health HUDs now show high-contrast numeric HP, team/relation labels
and a separate temporary-shield row. DOM text remains crisp at different pixel
ratios; positions update without per-frame React renders. Concealed enemy HUDs
unmount with their server-filtered actors. A two-client browser check confirmed
hide → action reveal → hide removes and restores the bar correctly. Camera zoom
is 12% closer while retaining the low player anchor and map-edge clamping.

Batch validation: all 63 repository tests pass and the production build succeeds.
Browser checks covered ability effects, numbered HP/shields, narrow and desktop
framing, and enemy concealment. Real-phone performance/multi-touch remains a
device playtest. Items 3 (full lobby) and 6 (telemetry) remain planned.

## Batch update 2026-12-06 — item 6

Client rendering/network/prediction summaries and independent server measurements
now share a bounded asynchronous JSONL sink with rotation and persisted Compose
storage. Reports merge histograms, preserve lifecycle context and support session,
room, match, phase and UTC-window filters. See TELEMETRY.md for commands, units,
privacy and failure behavior. Browser practice produced actual frame/RTT records
and a readable report; tests cover collection, validation, rotation and failures.
Physical-phone overhead and multi-device network characterization remain playtests.

## Batch update 2026-12-06 — item 3

Public/private 1v1 and 2v2 lobbies now expose exclusive character cards, team slots,
readiness, host identity and explicit Start. Public discovery lists only joinable
public rooms; private invites remain separate. The host can change format and
visibility in the lobby. Two-player formats cannot be chosen with more than two
occupants. All admission and start conditions are checked on the server.

Team capacity is enforced; temporarily unassign a slot to swap full teams. Picks,
teams, settings and membership changes reset everyone's readiness. Ready is a
toggle in lobby, not an auto-start trigger. A valid host start transitions once to
countdown. Duplicate starts and non-host starts are rejected. Rematches require
all votes plus explicit host start, or the host can return everyone to lobby.

The first connected player inherits host on departure/disconnect; reconnecting
retains player identity/pick/team but does not reclaim host. Countdown disconnects
return to lobby and reset readiness; active matches retain the 15-second resume
reservation and forfeit on expiry/explicit leave. Joins during matches are denied.

2v2 has separate spawn positions for teammates. A round ends only when an entire
team is eliminated; simultaneous elimination draws. Team health panels preserve
concealed-enemy privacy. Telemetry windows retain phase/session context through
these transitions. Logs are not exposed through public room listings.

Validation: 71 tests pass and production build succeeds. Four browser clients
joined via discovery/invites, selected all characters, swapped teams, readied and
waited for the host start. Narrow/desktop layouts and in-game framing were
reviewed. Automated sockets cover permissions, races, host migration, countdown
cancellation, capacity and team elimination. Real phones and internet latency
remain device/network playtests; no remote deployment was performed.

## Playtest feedback — 2026-12-06

Enemy team HUDs now remain static nickname/character entries, avoiding a global
concealment signal. Above-character HP still appears when that enemy is visible;
concealment labels are restricted to the local team and say Bush cover. The server
provides 2.25-unit spotting only to a living connected viewer in the same patch
with clear line of sight. It does not create an action reveal or expose the whole
bush. Local foliage lowers inside that radius as a cosmetic clarity aid.

Action reveal rings are no longer rendered; server reveal rules still apply.
Primary melee previews show a cover-clipped hit cone (including server collision
allowance), and distinguish Janosik's fist reach. E/Q previews show their actual
cast limits, travel lanes and affected areas, with shared target resolution. Charge
uses speed × duration and cover-limited movement, plus its stopping stomp. Because
charge is fixed-step, nominal full distance may vary by a fraction of a tick.
Echo, lecture, shields, healing and mist each show the relevant reach or footprint.
Touch aiming now displays primary previews inside the stick rim as well.

Hammer/axe swings now sweep 112/120 degrees respectively, with a held wind-up,
faster strike, follow-through and stronger body turn. Higher key sampling preserves
both hand grips through the faster motion. Original GLBs, damage, attack cooldowns
and gameplay reach are unchanged. Weapon-head clearance and recovery checks pass.

Prepared IK clips are cached by source asset/character, so a hidden actor becoming
visible does not rebake dense swing keys on every visibility transition.

### Damage spotting — 2026-12-06

Enemy damage reveals the struck character for 1.5 seconds from the latest hit.
Shield absorption and poison ticks count; fully prevented/zero damage does not.
The reveal follows that actor, does not expose nearby teammates, and clears on
round/practice reset. The server owns the timer; clients cannot request it.
Action-triggered area reveals and neutral enemy HUDs remain as specified above.

## Portfolio synthwave UI — 2026-12-06

Games are stacked vertically, with a matching illustrated card for each title.
Karczmageddon now has a game overview at `/games/karczmageddon/about/`, linked to
play, character skills and the model lab. All game screens share the portfolio's
chrome display headings, dark violet surfaces, pink/cyan accents and synthwave
scene: menu, discovery, lobby, results, in-game HUD, guide and model lab.

Four transparent PNG portraits were rendered from the existing character/weapon
GLBs and prepared Idle clips, not new character designs. The small static images
avoid loading 3D models for the game library and guide. To regenerate, run the
Vite dev server, open `/scripts/render-karczmageddon-portraits.html`, and save each
Download portrait link into `public/games/karczmageddon/portraits/`. The utility is
not part of the production site. Camera framing keeps the melee weapons from
covering character faces in the artwork.

Gameplay, balance and server authority are unchanged. Menus/lobbies/results hide
the 3D world behind the synthwave scene; the Canvas uses demand rendering there
and switches back to continuous rendering for rounds. Navigation restores page
position and character deep links scroll after the guide mounts.

Validation: 78 tests and the production build pass. Browser review covers desktop
and 381px layouts, images, navigation, guide anchors, model tools, and two-client
ready/start/game/results transitions. Production route and portrait responses were
checked independently. Real-phone touch/device checks remain in the playtest list.

## Numeric character and skill descriptions — 2026-12-06

The field guide now shows prominent max health and movement speed, plus numeric
basic/skill/ultimate damage, healing, shields, damage reduction, cast reach, area
radii, durations, attack intervals and cooldowns. Non-damaging skills say zero
damage; conditional combined hits and poison damage per second are identified.
Values come from shared balance data, also used by server simulation and previews.
Previously inline contact/impact/fist/mist/echo values were named in KITS without
changing their values; poison settings now share the same source with movement.

## Local movement smoothing

Local movement presentation advances on animation frames rather than the 30 Hz
input-send timer. Snapshots still rebase it on authoritative server state;
unacknowledged held commands replay by elapsed time, capped at 250 ms, rather
than assuming each packet is exactly one server tick. Small positional errors
blend out over an 80 ms decay time. The character and follow camera consume the
same displayed position, without a second local character position filter.
Death, respawn, character changes, long snapshot gaps and corrections over two
units reset presentation immediately. Prediction freezes after 250 ms without
snapshots and bounds long frame integration. Resume continues input sequencing
from the server acknowledgement instead of restarting below accepted commands.

This predicts movement for presentation only. Clients still send commands only;
server positions, player separation, damage, ability movement and visibility
remain authoritative. Remote interpolation is unchanged. Regression tests cover
30/60/120/144 Hz displays, irregular snapshot timing, release convergence,
packet-rate-independent replay, cover/status locks and lifecycle resets.
Physical-device/LAN feel still needs the next playtest.

## TypeScript server

The Express entry point (`server.ts`) and multiplayer server modules in
`server/` use strict TypeScript. `server/types.ts` describes room/player state,
commands, socket metadata and configuration; telemetry has typed sinks/options.
Socket payloads remain untrusted and retain runtime validation. Shared browser
simulation modules remain JavaScript for this incremental migration (`allowJs`,
`checkJs: false`); they are copied into the emitted server dependency graph.

- `npm run typecheck`: check server types without emitting files.
- `npm run dev:game`: run the TypeScript backend through `node --import tsx`,
  alongside Vite.
- `npm test`: run existing tests against TypeScript source using the same loader.
- `npm run build`: compile the server to `build/server`, then build the frontend.
- `npm start`: run the emitted JavaScript with plain Node from the project root.

TypeScript/tsx and type definitions are development dependencies. The Docker
build compiles the server before installing production-only dependencies in the
runtime stage; production does not load TypeScript or require `tsx`. Node's native
type-stripping support is not required, preserving the existing Node minimum.

## Unavailable ability feedback

E/Q and ability-button input share the same readiness gate. Cooldowns, empty
ultimate charge, active ultimates, stun, death, returning axes, ability movement
and short action locks block targeting and command counters. Unavailable attempts
flash the corresponding button red; releasing a rejected press after it becomes
ready does not cast. A successful release remains pending until the server echoes
its skill/ultimate command acknowledgement, preventing repeat-tap previews during
network latency. Losing readiness cancels an active preview. Krecik can still
stop/stomp an active charge during its skill cooldown.

New multiplayer matches reset every character to zero ultimate charge. Real-socket
coverage verifies countdown and first combat snapshots for all four characters;
a fresh two-browser match visibly starts at 0%. Previously Q could open targeting
with no charge, giving a misleading impression that the ultimate was available.
The existing 3 charge/second passive gain and between-round carry remain intact.
Browser checks cover rejected Q, cooldown E, pointer-button feedback and no console
errors; unit checks also cover pending acknowledgements and cancellation.

## Unassigned lobby and host placement

All multiplayer arrivals, including the room creator, start with no team. Solo
practice still starts on Blue. A player must choose a team before readying up;
start requires everyone assigned and ready, with at least one player per team
and no more than the chosen format allows (2v2 rooms may start 2v1 or 1v1). Changing match format
returns everyone to the unassigned lobby. Rematches retain the existing teams.

The host can drag a player card onto Blue, Amber or the unassigned lobby. The
same pointer flow supports mouse, pen and touch, with drop-target feedback,
a floating card label and edge scrolling. Selecting a card then clicking/tapping
a team or empty slot provides a keyboard/mobile alternative. Players can choose
their own team or return to the lobby without host involvement. Room settings
collapse to leave more room for team placement on smaller screens.

`room:team` accepts an optional `playerId`; only the current room host may move
someone else. The server validates room membership, connection state, team
capacity and lobby phase before updating anything. Successful changes clear all
readiness; no-op placements preserve it. Full teams never silently eject or swap
players. Disconnected reservations retain their assignment, and host transfer
immediately changes assignment permissions.

Validation: network regressions cover permission forgery/cross-room targets,
capacity races, new arrivals, format changes, ready/start rules and reconnects.
Browser checks cover mouse drag between teams, click/tap placement on a 381px
layout without horizontal overflow, unassignment/readiness reset, host transfer
and starting a two-player match. Real-phone gesture testing remains a device
playtest item.

## Starting partially filled team brawls

A 2v2 lobby can start with 1–2 players on each team, including 2v1 or 1v1.
The host still starts the match explicitly; all present players must be assigned,
connected and ready. Empty teams, unassigned players and overfilled teams block
start. Duel rooms remain exactly 1v1. Late joins during a match remain blocked.
Rematches use the actual participant count for voting and retain the same teams;
the server checks that every remaining player has voted before the host restarts.

## Mobile primary attack release

The attack stick now aims while held at any pull distance, including the rim;
it never enables held-fire input. Releasing a directional pull captures that
final aim and sends one sequenced primary attack, using the same deduplication
counter as mouse releases. Directional touch throws keep Fox's maximum range;
mouse throws retain cursor-distance targeting.

Centering before release cancels. Pointer cancellation, lost capture, blur,
visibility changes, round/session resets, death and switching to an ability
cancel the held gesture without firing later. The movement stick and ability
buttons keep their independent input. Stick highlighting now means aiming,
and the label/guide explicitly say release to fire. This supersedes all earlier
rim-fire behavior described in the prototype history above.

## Compact mobile HUD

On phones and coarse-pointer devices, practice overview starts as a 52px-high
character/HP pill. Tapping it opens character selection, refill and guide links;
desktop instructions stay out of the mobile overlay. The active-game header uses
44px icon controls, a compact round/score/timer and portrait-based team summaries
with allied HP. Enemy summaries never add health or concealment information.
Desktop retains its text labels, detailed roster and expanded practice panel.

Each of the eight abilities has a distinct SVG icon. Mobile buttons use 60px
circular touch targets, progress rings, cooldown numbers and ultimate percentages;
short landscape screens use 54px targets. Skill names/status remain available to
assistive technology. Existing drag targeting, release casting, charge-stop and
red unavailable feedback are preserved. Portrait stacks the two buttons at the
right edge to clear the local health bar; landscape places them side by side,
with a gap above the attack stick. The separate ultimate pacing/bottom-center-bar
work remains in TODO item 11.

Browser review covers practice expansion, cooldown display, all character icons,
multiplayer roster, desktop labels, 320×568 and 390×844 portrait, and 568×320 and
844×390 landscape. Checked for viewport overflow and local health/control overlap.

## Mobile primary attack distance

The attack stick now preserves analog distance as well as direction. Fox's
landing-area preview moves from near to maximum bottle range as the stick is
pulled outward; releasing freezes that target in the deduplicated attack command.
The target follows the player while aiming and respects either team's camera
orientation. The server still clamps range and resolves projectile collisions.
Melee and coin attacks retain their fixed reach. Centering/cancelling discards
the gesture, and holding never fires repeatedly. Regression tests cover partial,
full and oversized pulls, both teams, movement while aiming, preview/landing
agreement and unchanged melee/coin reach.

## Reusable primary attacks

New primary attacks must compose reusable behavior; do not add character-name
branches to input, targeting, previews or combat. Keep character-specific asset
keys and balance in `shared/index.ts`. `shared/attacks/factories.mjs` provides the
`AttackDefinition` contract and these factories:

| Factory               | Aim and authoritative hit behavior                                                      |
| --------------------- | --------------------------------------------------------------------------------------- |
| `meleeAttack`         | Fixed-range cone with cover checks; configurable arc and damage.                        |
| `projectileAttack`    | Directional projectile travels up to its configured range.                              |
| `targetedThrowAttack` | Mouse position or analog stick distance selects the endpoint, clamped to maximum range. |

`kind` is the projectile artwork key, independent of behavior. A bottle can be a
fixed-range projectile; a coin can be a targeted throw. Set `animations` for one
clip or a rotating sequence. Optional `impact: { type: 'poisonPuddle', radius,
lifetime }` adds the existing poison effect at impact. Optional `alternate:
{ when, attack }` selects a replacement definition while an actor state is true.
Optional `empowered: { charges, animations, projectile }` consumes a state counter
to add an empowered piercing projectile; this handles echo swings without a
character check. Fist/echo skill balance reads the same definition values.

For example, another ranged character can reuse existing mechanics:

```js
attack: targetedThrowAttack({
  kind: 'coin',
  animations: ['AttackCoin'],
  damage: 15,
  cooldown: 850,
  range: 7,
  speed: 12,
  impact: { type: 'poisonPuddle', radius: 1.5, lifetime: 2000 },
});
```

Shared aiming drives both previews and authoritative simulation. Input sends
commands only; attack definitions are never accepted from clients. Touch keeps
analog distance and release-to-fire for every definition. Tests register a new
identity and combine different artwork/behavior to verify this separation.
Adding a whole character still requires roster/protocol/asset registration.
All E/Q skills now use typed BaseAbility subclasses, with the same configuration-first rule.
See [ARCHITECTURE.md](ARCHITECTURE.md) for the complete character, attack, ability
and snapshot extension contracts.

## Feature folders and module entry points

Gameplay classes now live in `shared/characters/`, `shared/attacks/` and
`shared/abilities/`, with one concrete behavior per file and explicit `index.ts`
exports. Combat orchestration, physics, world, match, protocol, configuration,
input and shared types have separate folders. Client rendering, effects, input,
HUD, lobby, networking, scene and telemetry modules are grouped independently.
Pages, preview tooling, styles, assets and documentation have their own folders.
App routes, tests, model-audit output and portrait tooling use the updated paths.
See [the code map](../README.md) for navigation and import conventions.

## Server-controlled catalog and map context

`game:catalog` now provides each connection's approved characters, modes, maps,
game information, numeric skill descriptions and room-setting choices. Server
availability flags can disable content globally or reserve it for authenticated
testers. Rooms pin their creator's approved view, and server validation rejects
forged or unavailable selections through create/join/select/settings/resume.
Invite inspection selects an approved free character before joining. Testing
rooms remain isolated from public discovery, invites and resume.

Menus, practice picks, room settings, About and character pages render catalog
metadata instead of enumerating compiled definitions. Room bootstrap carries map
geometry; normal snapshots retain only the map ID and dynamic state. Per-room
map context drives server collision/combat/visibility and client prediction,
targeting, camera and primitive rendering. Controls synchronize eligibility/team
from room state through refs rather than mirroring every snapshot in React state.

Catalog policy tests cover forged flags, restricted modes/maps/characters,
settings choices/defaults, testing access, client capabilities, simultaneous maps
and omitted bootstrap metadata in frequent snapshots. Browser review used a
server with Janosik disabled, Krecik restricted to testers and 2v2 disabled: only
Fox/King and 1v1 appeared, including the character guide. Invite joining chose the
free approved King; team selection, readiness, multiplayer start, reconnect,
shield and mist usage worked. Temporary flags were for verification only.
See [SERVER_CATALOG.md](SERVER_CATALOG.md) for deployment configuration.

## Shared icon HUD and ultimate pacing

Desktop now uses the same SVG ability icons as mobile, in 86px controls with
small E/Q badges, progress rings, cooldown numbers and name/status tooltips.
`client/hud/AbilityButton.jsx` retains the existing shared input handlers;
`AbilityHud.jsx` composes the skill and centered ultimate display, and
`UltimateMeter.jsx` renders accessible charge progress. All ability layout rules
now live in `styles/ability-hud.css`, replacing old desktop/mobile button rules.

Ultimate charge now earns 1 point/second passively and 0.4 per actual enemy HP
lost (previously 3 and 0.8). Empty-to-full passively takes 100 seconds instead of
about 33. Shields/overkill/friendly fire/ultimate damage remain excluded, charge
pauses during active ultimates, unused charge carries rounds and a new match
starts empty. The meter state helper reads snapshots/server time only and never
simulates charge locally. The server catalog/character guide exposes the new
numbers automatically.

The bottom-center ultimate has charging, READY and ACTIVE/countdown states, with
violet/pink progress and distinct active styling. Compact short-phone badges and
side-by-side landscape layouts preserve the local character and thumb-stick
space. Skill buttons remain at the right edge, above the attack stick on touch.
Cooldown attempts still flash red without aiming; drag-to-target/release-to-cast
behavior is unchanged. Reduced-motion preferences disable progress transitions.

Browser review covers ready/active/cooldown feedback, desktop 1280×720 and
1280×600, portrait 390×844 and 320×568, landscape 844×390 and 568×320, all without
stick intersections or viewport overflow. Pacing tests simulate passive charge,
actual HP rewards and exclusions; meter tests cover state transitions and no
client-side generation. These are starting balance values for the next playtest.

## Ultimate point economy (2026-12-08)

Replaces the earlier percentage charging baseline. Janosik costs 800 points;
Fox, Krecik and King cost 1,000. Defaults award 1 point per enemy HP damaged,
1.5 per effective HP healed (including self-healing), and 0.5 per damage prevented
on the defender by shields/reduction. Overheal, overkill, friendly/environment
and offensive ultimate damage earn no points. All rewards pause during one's
own active ultimate. Passive gain is 10 points/s in combat, independently tunable
per character alongside each action reward and cost.

The server owns awards, caps, spending and resets. The shared typed character
configuration supports partial rate overrides. Snapshots expose points/cost;
the HUD and field guide show them without a local charge timer. Existing round
carryover and match reset behavior remain covered by integration tests.

## Center pickups (2026-12-08)

Added the green 40 HP cross and red +30%/15s damage sword beside the central well.
Reusable class-based pickups/effects share a server PickupSystem. Contact, range,
line of sight, eligibility and contention are authoritative. Healing clamps to
missing HP and full-health actors do not consume packs. Boost refreshes without
stacking, applies to all outgoing damage at hit time, expires on server time and
clears on death/round reset. It never trusts a submitted pickup ID or effect list.

Pickups are single-use per round in the current map. Each spawn supports optional
respawnMs and a replicated respawnAt deadline; tests exercise timed respawn at the
same spot. New rounds/rematches/practice resets restore spawns. HUD shows only collected effects: timed buffs and instant healing feedback.
Availability and collected/respawn indicators are omitted. World icons use R3F
primitives with emissive materials and lightweight glow halos.

Validation: full combat/network suite (135 tests), production build, desktop
collection/expiry/full-health browser checks and compact mobile layout review.
Human balance and physical-device playtesting remain outstanding.

## Server bots (2026-12-08)

Host-only lobby controls add/remove bots per team, optionally selecting an unused
enabled character. Bot cards support existing host assignment, auto readiness,
clear BOT badges, and human-only rematch votes. Mobile teams stack to keep bot
cards and removal controls readable. Full rooms require bot removal before a
human joins. Bots count toward the small server's actor capacity, never become
host or a resumable socket session, and abandoned bot rooms are cleaned up.

Server controllers think at 10 Hz, using radius-aware A* navigation, public-terrain
exploration, visible-enemy pursuit, basic range management and pickup seeking.
Reusable ability-type tactics cover healing, shielding and offensive casts.
Controllers submit ordinary intents through fixed-step movement/combat; they have
no stat/rule advantages. Bush concealment and action/damage reveals remain shared.
Per-client connection metrics exclude bots; server telemetry includes bot load.

Validation: full regression suite (142 tests), production build, desktop bot lobby
and a live three-round match, result voting counts and mobile lobby review.
Starter AI difficulty and physical-device controls still need human playtesting.

## Gentler touch targeting (2026-12-08)

Shared AimResponse now uses 60 px for full range, an 8 px center dead zone and a
1.35 radial exponent. Attack and ability aiming share this response; movement
retains physical knob travel. Tests cover progressive precision, every aiming
direction, max range, release commands and actual bottle landing after simulated
thumb drags. All 143 tests and build pass; compact browser gestures reviewed.
