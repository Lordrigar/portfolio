# Karczmageddon — next work

Requested order. Completed items are checked; remaining items are planned.

## 1. Mouse attack: aim while held, fire on release

- [x] Holding the mouse button shows a character-appropriate attack preview:
      melee cone/swing area, Fox bottle landing area, or a ranged direction indicator.
- [x] Holding does not fire or repeat attacks. Releasing requests exactly one
      attack; the server validates cooldown, character state, direction and target.
- [x] Cancel aiming on Escape, focus loss or round transition without firing.
- [x] Preserve Fox's cursor-distance targeting and maximum-range clamp.
- [x] Touch attack stick aims while held and fires once on release; center or cancel
      the gesture to discard it (supersedes the original rim-fire behavior).
- [x] Update the character guide and control hints to match the new mouse behavior.
- [x] Gentler touch aiming shared by attacks/abilities: 60 px full-range drag,
      fine short-range curve and center dead zone; movement response unchanged.

## 2. Bigger melee swings

- [x] Increase the visible swing amplitude for Krecik and Janosik: more body,
      shoulder and weapon follow-through, with the current smooth recovery retained.
- [x] Preserve the current gameplay range and hitboxes; the requested change is
      animation amplitude. The existing melee reach feels good.
- [x] Keep weapons forward of the torso/face and both hands correctly attached.
- [x] Review stationary attacks, moving attacks, repeated swings and recovery.

## 3. UI and full room/lobby flow

Implemented: public/private 1v1 and 2v2 lobbies with server-validated host starts.

- [x] Design and polish room creation, room discovery/joining and private invites.
- [x] Add team selection for the agreed 1v1/2v2 formats, exclusive character picks,
      clear player slots, host identity and ready/not-ready states.
- [x] Add a host Start button. All required players must be ready and teams valid;
      the server checks host permission and eligibility before starting the countdown.
- [x] Replace the prototype's automatic start when both players become ready with
      the explicit host-start flow.
- [x] Handle team/character changes, leaving, reconnecting and host departure;
      reset readiness where needed and prevent duplicate starts or conflicting picks.
- [x] Keep the server authoritative; the lobby host controls the start request,
      while simulation and all match outcomes remain on the server.

## 4. Effects for the other abilities

- [x] Extend readable particles and area indicators to Fox's heal/transformation,
      Krecik's charge/stomp/leap and Janosik's throw/return, alongside the existing
      Janosik/King ultimate effects.
- [x] Distinguish targeting, activation, impact and lingering effect states.
- [x] Match effect areas/timing to server-owned gameplay and preserve bush privacy.
- [x] Review desktop/browser clarity; cap transient bursts and batch mist particles.
- [ ] Validate sustained particle cost and clarity on real phones during playtesting.

## 5. Health bars and character framing

- [x] Make above-character health bars larger and easier to see against the map,
      bushes and effects, with stronger contrast and a clear background/outline.
- [x] Show readable numeric health, plus clear temporary-shield feedback.
- [x] Keep allies/enemies distinguishable and hide enemy bars/numbers while concealed.
- [x] Slightly increase the camera zoom so characters read larger on screen;
      tune the amount while preserving the low player anchor and scrolling camera.
- [x] Check narrow/desktop browser HUD overlap, targeting visibility and combat readability.
- [ ] Validate actual phone readability and multi-touch during device playtesting.

## 6. Client/server performance telemetry and playtest reports

Goal: collect enough evidence to produce a connection/performance summary like
its reference screenshot after a session. Start with one central log location;
a dashboard can follow later. Collection and a local report command are implemented;
see TELEMETRY.md for operation and measurement definitions.

- [x] Client rendering: measure actual rendered FPS and frame times (average,
      p50/p95/max), long frames and sample counts. Record visible/background state,
      viewport, pixel ratio and graphics settings so lobby/background throttling and
      high-refresh displays can be distinguished from gameplay performance.
- [x] Network: measure client↔server round-trip latency using timed acknowledgements,
      plus latency variation, snapshot arrival intervals/gaps, reconnects and disconnects.
      Record actual transport: the current game uses WebSocket client↔server connections.
- [x] Simulation quality: count prediction corrections and their distances,
      interpolation underruns, input sequence gaps, input age, stale-input timeouts and
      rejected/rate-limited commands. Distinguish normal small reconciliation from
      noticeable corrections using a documented threshold.
- [x] Server: collect simulation tick duration/interval and overruns, event-loop lag,
      CPU and memory use, active rooms/players, snapshot/input rates and application
      payload sizes. Keep client-reported and server-measured metrics distinguishable.
- [x] Correlate records by build/version, server instance, anonymous session/player
      ID, internal room/match ID, round, phase and sampling window. Include join,
      leave, reconnect and match/round lifecycle events so spikes can be related to
      startup or departure rather than automatically labeled as lag.
- [x] Use UTC timestamps for storage and monotonic clocks for durations. Reports
      can display Europe/Prague local time. Do not infer one-way latency from RTT.
- [x] Do not label snapshot/input sequence gaps as network packet loss. WebSocket
      runs over TCP; volatile snapshot drops, congestion, background throttling and
      disconnection need their own counters/context. P2P/STUN/TURN fields from the
      reference are inapplicable to the current architecture.
- [x] Aggregate client samples periodically and upload them through the existing
      authenticated room/session connection. Proposed starting cadence: one summary
      every 5 seconds, plus lifecycle events; avoid per-frame network or disk writes.
      Retain counts and bounded distributions/histograms for later percentile analysis.
- [x] Write client summaries and server records to versioned JSONL in a configurable
      directory, initially `logs/karczmageddon/`. Provide one collection point covering
      both sources, with structured event types and stable units/field definitions.
- [x] Keep logging asynchronous with a bounded queue, log rotation/retention and
      counters for dropped records/write errors. Logging failure must not stop matches.
      Preserve logs across server restarts/deployments and keep generated logs out of Git.
- [x] Validate/rate-limit telemetry payloads and derive identity/context on the
      server. Treat client metrics as diagnostic reports, never authoritative gameplay
      input. Exclude resume tokens, private invite codes and unnecessary personal data;
      keep raw logs out of public static routes.
- [x] Handle visibility changes, reconnects and shutdown with best-effort flushing;
      mark missing windows/partial sessions rather than claiming complete collection.
- [x] Add a local report/export command that groups a chosen session or time window
      into a readable table: per-client FPS/frame times, RTT, snapshot gaps, prediction
      corrections, input health and server load, followed by a timeline of notable events.
      Report measured values and evidence; keep evaluations separate from raw data.
- [ ] Finish device playtesting with two browsers and a real phone: normal play, background tab,
      injected delay, disconnect/reconnect, round reset and log rotation. Confirm the
      report identifies those events and collection overhead stays small.

## 7. Playtest feedback — bushes, swings and reach

- [x] Remove enemy concealment announcements and keep the enemy HUD neutral.
- [x] Add server-owned short-range spotting in the same bush; preserve remote privacy.
- [x] Make local foliage clearer within the proximity vision area.
- [x] Enlarge and define hammer/axe swings while retaining grips and body clearance.
- [x] Remove action reveal circles; retain melee hit cones and actual ground effects.
- [x] Preview every E/Q reach or footprint, including charge/stomp and echo reach.
- [x] Support both mouse/key aiming and touch-stick/button targeting previews.
- [ ] Review the new indicators and bush spotting on real phones during playtesting.

- [x] Enemy damage briefly reveals the struck character in bushes; repeated hits and poison refresh it.

## 8. Portfolio neon synthwave UI

- [x] Stack game-library entries and add matching Karczmageddon artwork.
- [x] Add an illustrated game overview and redesign character/skill pages.
- [x] Apply shared synthwave styling to menu, discovery, lobby, results and HUD.
- [x] Restyle the model lab and use actual character portraits in selection.
- [x] Review desktop/narrow layouts, navigation, character anchors and match flow.

## 9. Unassigned lobby and host team assignment

- [x] Place newly joining players in an unassigned lobby area instead of assigning
      them to a team automatically.
- [x] Let the room host drag and drop players from the lobby into team slots.
- [x] Let players join a team themselves by clicking its available slot/button.
- [x] Keep assignment server-validated: host permissions, team capacity, readiness
      resets and balanced teams before starting; support touch alongside mouse input.

## 10. Bots to fill empty slots

- [x] Host can add/remove bots in free team slots, choose an unused enabled character
      or auto-pick, and move bots through the existing team-placement controls.
- [x] Run decisions on the authoritative server at 10 Hz. Bots produce ordinary
      movement/attack/ability intents; the shared simulation enforces all rules.
- [x] Radius-aware pathfinding around cover, basic ranged spacing/melee pursuit,
      pickup seeking and reusable tactics by ability type (including allied healing).
- [x] Respect bush concealment/reveals and line of sight; explore public terrain
      rather than reading hidden opponent coordinates.
- [x] Bots are labeled in lobby/HUD, always ready, auto-accept rematches, and never
      become host or expose a resumable session. Human readiness is still required.
      Remove bots to free seats/characters for friends. Global actor capacity applies.
- [x] Delete rooms when no humans/reservations remain; exclude bots from per-client
      connection metrics while including them in server actor/bot load counts.
- [ ] Human playtest and tune starter AI. Difficulty levels and advanced tactics
      remain future work; no claim of human-level strategy.

## 11. Ultimate charge pacing and HUD

- [x] Use per-character ultimate point costs (initially Janosik 800; others 1,000),
      with configurable action rewards: damage 1, effective healing 1.5, blocked
      damage 0.5 points per unit. Passive gain 10 points/s; per-character overrides
      allow independent tuning of every rate. Show actual points/cost in the HUD.
- [x] Reuse the mobile ability icons on desktop with larger 86px buttons and E/Q
      key badges. Center the ultimate icon and polished charge bar at the bottom,
      with explicit charging, ready and active states.
- [x] Keep the display clear of touch controls and the local character, including
      compact short-phone/landscape layouts; show server-owned charge and preserve
      red unavailable-input feedback, drag aiming and release casting.

Pacing is an initial balance baseline for the next human playtest. Responsive
browser review is complete; physical-phone checks remain in sections 4–7.

## 12. Map pickups

- [x] Place two pickups on opposite sides of the central well: a neon green health
      cross at (-3.3, 0), and a glowing red damage sword at (3.3, 0).
- [x] Health restores up to 40 HP instantly; full-health players leave it available.
      Damage boost gives +30% outgoing damage for 15 seconds. Initial values need
      human balance testing.
- [x] Server resolves collection, eligibility, closest-player contention, expiry
      and damage. HUD shows only collected effects: instant heal confirmation and active buff timer.
- [x] Reusable pickup/effect classes and typed state. Optional per-spawn respawnMs
      enables timed respawning in the same position; disabled in current modes.
      New rounds/rematches reset both pickups; death removes active effects.
- [ ] Playtest pickup strength, duration, placement and mobile readability on devices.

## 13. Destructible environment

- [ ] Add destructible map elements with clear damage and destruction feedback.
- [ ] Define which abilities can destroy which elements, especially Krecik's jump
      impact and charge; distinguish destructible cover from permanent obstacles.
- [ ] Make destruction server-authoritative and synchronize collision, line of
      sight, targeting previews and visibility changes for all players.
- [ ] Define round-reset restoration and tune destruction so routes remain fair
      and readable; keep debris/effects within mobile performance limits.
