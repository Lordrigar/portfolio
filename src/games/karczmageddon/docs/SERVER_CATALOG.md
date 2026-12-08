# Server-controlled game catalog

`server/catalog/GameCatalog.ts` owns availability policy. The client requests
`game:catalog` with `{ gameId: 'karczmageddon' }` and receives JSON containing:

- Game ID/name/description and catalog schema version.
- Approved characters with portrait, role, descriptions, HP/speed, attack data,
  skill/ultimate names and server-formatted numeric descriptions.
- Approved maps with arena bounds, spawns, cover and bushes.
- Approved modes, team sizes, capacities and compatible map IDs.
- Default room settings, allowed round lengths/win targets and visibility choices.

The game menu, practice selector, room lobby, About page and character guide use
this server view. They show loading/error states instead of silently substituting
the compiled roster. The client advertises supported character IDs to prevent
old builds receiving models/behaviors they do not have. Capabilities can only
narrow availability; they cannot unlock content.

## Availability flags

These server environment variables take comma-separated registered IDs:

| Variable                                    | Effect                                                             |
| ------------------------------------------- | ------------------------------------------------------------------ |
| `ARENA_DISABLED_CHARACTERS`                 | Remove characters for all clients.                                 |
| `ARENA_TEST_CHARACTERS`                     | Expose characters only to authorized testers.                      |
| `ARENA_DISABLED_MODES` / `ARENA_TEST_MODES` | Equivalent mode policy.                                            |
| `ARENA_DISABLED_MAPS` / `ARENA_TEST_MAPS`   | Equivalent map policy.                                             |
| `ARENA_DEFAULT_MODE` / `ARENA_DEFAULT_MAP`  | Preferred defaults, with an enabled fallback for each client view. |
| `ARENA_TEST_TOKEN`                          | Server-only secret used to authorize tester clients.               |

Character IDs are `fox`, `krecik`, `janosik`, `gypsy-king`. Mode IDs are `1v1` and
`2v2`. The current map ID is `tavern-courtyard`. Unknown policy IDs fail startup
rather than silently ignoring a typo. With no flags, all current content is
available. Restart the server to apply policy changes. This is separate from
host-editable room settings.

A tester supplies the token in Socket.IO handshake `auth.testToken`. The browser
client reads it from session storage key `karczmageddon-test-token`, set explicitly
by a tester in their own browser. It is never put into invite links, catalog
responses, room state or logs by the catalog service. A client-supplied boolean
such as `testing: true` grants nothing. Missing/incorrect tokens get the public
view. Disabled content remains disabled even for testers.

Server code can also inject `ArenaOptions.catalog` with the same policy fields.
`roundMinutes`, `wins` and `defaults` constrain the room settings offered and
accepted; defaults must belong to their allowed choices. This lets deployments
or tests supply a policy without changing client bundles. New character behaviors
still require the corresponding client renderer/prediction modules and assets.

## Room contract and enforcement

Every room pins its creator's approved catalog, selected map, mode information
and settings. Create/join/select/settings/resume validate these choices on the
server. Client payloads select IDs only; they cannot submit a replacement map,
roster, stat block or mode definition. Changing a map or mode clears team
assignments and readiness, then resets actors at the map's spawns.

Tester-created rooms are testing rooms. They are excluded from public discovery
and reject public clients even through direct invites or resume tokens. A tester
joining a public room receives that room's public roster and cannot switch to a
tester-only character there. Joining requires support for the room's whole
approved roster so a later pick cannot introduce an unknown character model.

`room:list` includes map names and approved character IDs. `room:info` resolves a
private invite's approved roster and current picks without joining; it applies
the same access checks. The browser chooses an available character from that
roster before joining, rather than assuming its menu pick is available there.

Room bootstrap and roster updates contain catalog/map JSON. Frequent world
snapshots carry only their selected map ID and current state, avoiding repeated
geometry/description transfers. The client retains the approved bootstrap data.
Each server actor and client prediction actor uses its room map. Collision,
projectiles, line of sight, bush visibility, targeting, spawns, camera bounds and
primitive map rendering consume that map; different rooms never replace a global
map. The original geometry exports remain defaults for standalone simulation
fixtures.

## Authority and tests

Shared behavior classes remain available on clients for visuals and local
movement prediction. They are not an availability list and cannot authorize a
pick. Only the server simulates damage, effects, cooldowns, rounds and outcomes.

Catalog tests cover disabled/testing content, forged permissions, narrowed client
capabilities, settings validation, room access, invite/resume isolation, custom
map bounds and prediction, and omission of catalogs from regular snapshots.
Existing game, input and frame-rate regression tests also run against this path.
