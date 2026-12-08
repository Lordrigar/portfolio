# Gameplay behavior architecture

All gameplay extensions use typed contracts and reusable behavior classes. Add
character configuration and compose existing behavior first. Introduce a new
subclass when an actual new mechanic is needed. Never dispatch combat, movement,
readiness or previews by character name in the engines.

## Base contracts and inheritance

`shared/types/contracts.ts` declares `AttackBehavior`, `AbilityBehavior`,
`CharacterBehavior`, simulation context and preview shapes. `shared/types/state.ts`
defines plain actor/input/projectile state, independently of server transports.
Server `Player` extends that actor state with the registered character ID type.

```mermaid
classDiagram
  BaseCharacter <|-- ConfiguredCharacter
  BaseCharacter o-- BaseAttack
  BaseCharacter o-- BaseAbility
  BaseAttack <|-- MeleeAttack
  BaseAttack <|-- ProjectileAttack
  ProjectileAttack <|-- TargetedThrowAttack
  BaseAbility <|-- HealingThrowAbility
  BaseAbility <|-- ShieldAuraAbility
  BaseAbility <|-- ChargeAbility
  BaseAbility <|-- LeapSlamAbility
  BaseAbility <|-- ReturningWeaponAbility
  BaseAbility <|-- EmpoweredAttacksAbility
  BaseAbility <|-- PoisonTrailAbility
  BaseAbility <|-- ConeStunAbility
```

Definitions are shared stateless behavior objects. Mutable health, cooldowns,
charge, position and ability progress live on each actor or its world entities.
Never store a match's state in a behavior instance: multiple actors, rooms and
rounds reuse those instances. Instances and methods never travel over Socket.IO.

## Characters

`shared/characters/BaseCharacter.ts` contains `BaseCharacter` and `ConfiguredCharacter`.
The base owns movement, collision-aware movement dispatch, combat reset, ability
cleanup and ability snapshot composition. Stats, attack, two ability slots and
presentation settings are composed in `shared/characters/registry.ts`.
`shared/index.ts` exposes the definitions, balance and primitive input commands.
The [code map](../README.md) lists the feature folders and public module entry points.

A character normally needs one `ConfiguredCharacter` entry. Subclass
`BaseCharacter` only to override a real character lifecycle behavior. Movement
physics is shared by server simulation and client presentation prediction;
authoritative snapshots still correct the client. A character's speed/HP and
reset are read from its definition, with no default-Fox fallback.

Presentation settings choose an extra prop, prop-switch action, weapon-hidden
state, unarmed locomotion prefix, empowered idle and scale. The renderer and
animation controller consume those settings without character-name branches.
Models, rig/grip corrections and visual assets remain asset-specific.

## Attacks

`shared/attacks/BaseAttack.ts` defines the abstract `BaseAttack`. It owns animation sequencing,
normalised aiming and optional alternate/empowered modifiers. Subtypes implement
hit execution and footprint geometry:

| Subtype                                        | Behavior                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------ |
| `MeleeAttack`                                  | Fixed-range cone with cover checks and simultaneous queued damage. |
| `ProjectileAttack`                             | Directional projectile travels up to maximum configured range.     |
| `TargetedThrowAttack extends ProjectileAttack` | Overrides aiming with a clamped mouse/stick-selected endpoint.     |

`kind` selects artwork, independently of the subtype. `primary-aim.mjs` and
`ability-aim.mjs` delegate to these definitions. Server execution, mouse/touch aim
and previews therefore use the same behavior. The convenience factories in
`shared/attacks/factories.mjs` remain supported. Optional impact, alternate and charged piercing
projectiles retain their previous balance and deduplication semantics.

## Abilities

`abilities/BaseAbility.ts` is an abstract generic class with typed parameters.
Every E/Q implementation extends it. Its optional second constructor argument
sets animation-name overrides, an icon key and projectile artwork, independently
of mechanics. For example `new HealingThrowAbility(params, { animations: {
SkillToast: "CastPotion" }, projectileKind: "coin", icon: "shieldAura" })` reuses
healing with another presentation. Its base supplies shared readiness,
cooldown/ultimate status, progress and optional lifecycle hooks. Required methods
are `cast(context)` and `preview(actor, input)`.

| Hook                              | Responsibility                                                       |
| --------------------------------- | -------------------------------------------------------------------- |
| `ready`                           | Shared local feedback and server readiness; subclass-specific locks. |
| `canCast`                         | Additional server validation, such as a clear throwing path.         |
| `cast`                            | Start the mechanic after server resource/cooldown checks.            |
| `update`                          | Advance actor-bound effects each simulation tick.                    |
| `updateProjectiles`               | Advance owned returning objects after actor updates.                 |
| `expire`                          | End timed effects before a simulation tick.                          |
| `interrupt` / `onDeath`           | Cancel actions without accidental end-of-charge damage.              |
| `reset`                           | Clear the ability's state for another round/match.                   |
| `snapshot`                        | Explicit plain public fields needed by its client presentation.      |
| `preview`                         | Cosmetic range/area geometry without consulting enemies.             |
| `damageMultiplier`                | Shared damage pipeline modifiers, e.g. charge protection.            |
| `status` / `counter` / `progress` | HUD feedback, inherited or overridden.                               |

`shared/combat/ability-engine.ts` handles deduplication, passive charge, slot resources,
readiness, timing and lifecycle dispatch. It never switches on a character ID.
`shared/combat/health.ts` applies shields, damage, charge rewards and ability damage/death
hooks. Healing, radial damage, animations and visual events are reusable helpers
in `abilities/effects.ts`. Poison trails carry their configured damage/slow timing
on zones. Healing projectiles carry healing parameters instead of asking for a
particular character's kit.

## Adding or extending a character

1. Register a typed `ConfiguredCharacter` in `shared/characters/registry.ts` with stats.
2. Compose an attack subtype and two `BaseAbility` instances with balance values.
3. If a mechanic is new, extend the appropriate base and implement its hooks.
   Keep state on the actor; add typed state fields when needed. Use `snapshot`
   to expose only presentation state, without changing the engine serializer.
4. Add artwork/rig configuration, descriptions and icons for new visual types.
   Existing ability types automatically reuse their icons and HUD behavior.
5. Test the mechanic on an unrelated identity and test reset/interruption/state
   isolation. Add an integration test if transport or room behavior changes.

## Authority and compatibility

Only the server calls casts and simulation updates. Clients submit commands;
they never submit definitions, damage, cooldowns, HP or effect outcomes. The
existing hidden-enemy filtering runs before public actor/ability fields reach a
viewer. Snapshot hooks must return plain public data only. Private actor state,
credentials and server references must never be returned.

Feature entry points export checked TypeScript classes. Small `.mjs` modules
contain shared math, input, orchestration and convenience factories.
`npm run build` checks/transpiles the imported TypeScript graph and rewrites
extensions for plain-Node production output. Dev/tests use the existing `tsx`
loader. Client builds compile these shared classes through Vite. Geometry and
primitive input/balance modules do not import the character registry; this
prevents dependency cycles as new definitions are composed.

Validation includes the combat/input/visibility/room regressions, all eight
abilities borrowed by another identity, inherited movement/reset, isolated actor
state, custom subclass lifecycle/damage hooks and compiled plain-Node imports.

## Time and client frame rate

Client render FPS must never control gameplay speed. The server advances movement,
combat, projectiles and ability updates at `DT` (30 simulation ticks/second).
Cooldowns, charge duration and round deadlines use server timestamps. Receiving
input stores a held command; receiving more packets does not advance simulation.
The client sends input on a separate 30 Hz timer and receives snapshots at 20 Hz.
Attack/ability commands use sequence counters, not frames held.

Client rendering only interpolates snapshots and predicts presentation. Local
movement integrates elapsed milliseconds through shared movement rules; replay
uses command durations instead of counting packets. Animations/particles use
elapsed time and do not determine hit timing. A 144 FPS display can look smoother
and respond visually sooner than 60 FPS, but cannot increase authoritative speed,
attack frequency, damage, cooldown recovery or ultimate generation. Stalled tabs
and lost connections intentionally stop extrapolation until fresh state arrives.

Regression checks compare all characters' straight-line presentation movement at
15, 30, 60, 90, 120, 144 and 240 FPS, with and without slow. A socket integration
test interleaves 60/144 FPS presentation with the same timed commands and server
ticks, comparing authoritative position, HP, attack count, next attack time,
skill cooldown and ultimate charge after every tick. Presentation must never
mutate authoritative state.

## Server content and room configuration

`server/catalog/GameCatalog.ts` filters approved characters, modes and maps for
each connection. Client menus and information pages render the returned catalog;
compiled definitions only provide behavior/rendering/prediction support. Rooms
pin the catalog and approved map, and the server validates every selection and
setting. Per-actor map context keeps server simulation, client prediction and
preview geometry consistent without mutating global geometry for other rooms.
See [server catalog policy](SERVER_CATALOG.md) for flags, test access and the API.

### Ultimate points

`shared/types/ultimate.ts` defines the economy contract. Global defaults live in
`shared/config/balance.mjs`; character definitions accept `ultimate: { cost,
passivePerSecond, rewards: { damageDealt, healingDone, damageBlocked } }` with
partial overrides. `ultimate-config.ts` validates and merges them without mutating
the defaults. Adding a character never requires a reward-handler branch.

`shared/combat/ultimate-points.ts` applies the configured event rate and caps points
at cost. Damage/healing handlers supply effective amounts (no overkill/overheal);
blocked damage belongs to the defender and includes actual shield absorption and
reduction of a real threat. Awards stop during the recipient's own ultimate.
`ultCharge` now holds points, not percent; authoritative snapshots include
`ultCost`. Clients derive fill as points/cost and never accumulate points locally.
The server catalog exposes each character's complete economy to the guide.
Unused points carry between rounds; a new match resets them, and a cast spends
all points once. Client input cannot set either points or cost.

### Pickups and temporary effects

`shared/pickups/` contains BasePickup, HealthPickup and DamageBoostPickup plus
BasePickupEffect implementations. Definitions are registered once in registry.ts;
PickupSystem owns per-world state initialization, eligibility, deterministic
collection, optional respawn scheduling and the shared outgoing-damage multiplier.
Plain PickupState/PickupEffectState interfaces are the snapshot boundary. No
behavior/class instances or client collection commands cross the wire.

Map definitions declare pickup spawns. Set a spawn's respawnMs to a positive
millisecond interval to enable future timed respawning, or null/omit it for the
current one-use-per-round behavior. Reset initializes independent state without
mutating map definitions. Round preparation and practice character changes reset
spawns; BaseCharacter.reset clears actor effects. A server tick expires effects
and collects before combat, so a newly collected boost affects that tick's attacks.
The damage handler applies boosts to all incoming damage sources at resolution
before shields/reduction. Pending projectiles/poison use the owner's active boost
at hit time rather than baking a multiplier into projectile damage.

To add a pickup: implement/compose an effect, extend BasePickup, register it, and
add a map spawn. To add its art, extend the client symbol/icon registry. The client
renders world availability and collected effect labels/deadlines only; the HUD
is absent until collection and never reports availability or respawns. Visual
bobbing/rotation is independent of collection/damage simulation. Global availability
is public; actor buffs remain subject to the existing bush visibility filter.

### Bot controllers

`server/bots/` keeps decision-making outside the shared combat simulation.
BaseBotController defines the intent contract; ArenaBotController composes a
BotNavigator and AbilityTactics. BotManager owns controller lifetimes and shares
one static radius-aware navigation grid per map object. Map changes replace
controllers/navigation; removed bots/rooms are pruned. A* routes are cached for
600 ms, with direct-path smoothing; decisions run at 10 Hz and inputs are held
between decisions. Physics/combat remain fixed at 30 Hz, independent of client FPS.

BotAbilityTactic subclasses (healing, shield, offensive, charge) are registered by
ability type. Add a new tactic or controller without branching on character IDs.
Controllers only produce Input objects: movement, one-shot fire counters, skill/
ultimate counters and aim/target coordinates. They never assign final positions,
HP, damage, cooldowns or charge. The existing engine validates and resolves casts.
Target selection calls canSee; hidden actors cannot influence pursuit or targeting.
Exploration uses public map points. Static navigation is intentionally separate
from future destructible-map updates, which must invalidate the navigation cache.

Server lobby handlers validate host, phase, team/room/global capacity, room-catalog
availability and exclusive picks. Bot flags are server-created, serialized for UI,
and excluded from session adoption/host transfer/socket snapshots. Readiness and
rematch rules distinguish bots from humans. Rooms without humans/reservations are
deleted, and bots have no per-client telemetry streams.

### Touch aim response

`client/input/aim-response.ts` exposes a configurable AimResponse class and a shared
instance for attack-stick and ability drags. It maps raw pixel displacement to a
normalized radial vector without temporal smoothing or direction changes. Keeping
physical aiming travel separate from visual knob travel avoids saturating range
on small phone controls. Movement continues through stickInput unchanged. Neither
response changes authoritative attack/ability ranges.
