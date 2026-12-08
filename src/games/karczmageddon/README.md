# Karczmageddon code map

The game entry point is `Karczmageddon.jsx`. Features are grouped by responsibility;
base classes and each concrete behavior have their own modules.

```text
karczmageddon/
├── Karczmageddon.jsx       Game composition and React state
├── shared/
│   ├── index.ts           Shared definitions, balance and input entry point
│   ├── characters/        Base/configured characters, registry, lookup
│   ├── attacks/           Base attack, concrete subtypes, aim and factories
│   ├── abilities/         Base ability, individual E/Q behaviors, previews
│   ├── combat/            Authoritative orchestration, health, impact effects
│   ├── physics/           Movement, collision, geometry and targeting
│   ├── world/             Map layout, bushes and visibility
│   ├── match/             Lobby rules, rounds and match lifecycle
│   ├── network/           Protocol validation and telemetry schemas
│   ├── input/             Primitive input commands and normalization
│   ├── config/            Shared balance constants
│   └── types/             Actor state, behavior interfaces and contexts
├── client/
│   ├── actors/            Character rendering, animations and health bars
│   ├── effects/           Ability/projectile/ultimate visuals and particles
│   ├── input/             Keyboard, pointer, touch and ability input
│   ├── hud/               Icon ability controls, ultimate meter and practice panel
│   ├── lobby/             Room creation, team assignment and readiness UI
│   ├── network/           Socket client, snapshots and local movement
│   ├── scene/             Arena, camera and targeting previews
│   └── telemetry/         Browser metrics and frame sampling
├── server/                Socket server, catalog policy, server types and telemetry storage
├── pages/                 About/character pages and shared page layout
├── preview/               Model and animation inspection tool
├── assets/                Model catalog, rig helpers and audit report
├── styles/                Game, mobile HUD, pages and preview styles
└── docs/                  Design, architecture, backlog and asset guidance
```

Import reusable classes from `shared/characters/index.ts`,
`shared/attacks/index.ts` and `shared/abilities/index.ts`. Internal inheritance
modules import their bases directly to avoid circular barrel dependencies.
`shared/index.ts` only exposes definitions, balance and primitive input; it does
not export the simulation engines or React components.

Keep per-player mutable state on actors, authoritative logic in `shared/combat/`,
and visual presentation in `client/`. New mechanics follow the typed base-class
contracts described in [Architecture](docs/ARCHITECTURE.md). The shared simulation
is called by the server; clients send input commands.

- [Game specification](docs/SPEC.md)
- [Architecture and extension contracts](docs/ARCHITECTURE.md)
- [Implementation history](docs/IMPLEMENTATION.md)
- [Backlog](docs/TODO.md)
- [Asset prompts](docs/ASSET_PROMPTS.md)
- [Telemetry](docs/TELEMETRY.md)
- [Server catalog and content flags](docs/SERVER_CATALOG.md)

From the repository root, use `npm run build`, `npm test` and
`npm run audit:models` for the relevant checks. `npm run dev:game` starts the
local game servers. The reorganization keeps game URLs and public asset URLs
unchanged. Asset scripts and tests import the same feature modules as the app.

Project formatting uses the pinned Prettier version and root `.prettierrc.json`.
Run `npm run format` to format supported source/configuration/docs, or
`npm run format:check` to verify formatting without changing files. Generated
builds, public assets and the model audit report are excluded in `.prettierignore`.
