# Portfolio

My personal portfolio website, built with React and Vite.

## Development

Requires Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

For Karczmageddon multiplayer, run `npm run dev:game` instead. It starts Vite
and the TypeScript game server together. Server types can be checked with
`npm run typecheck`; `npm test` runs the game and network regression tests.

## Production

```sh
npm run build
npm start
```

The build compiles the TypeScript server into `build/server` and the frontend
into `dist`. Production runs emitted JavaScript with plain Node; TypeScript and
`tsx` are development dependencies. Run these commands from the project root.
Shared browser/server simulation modules remain JavaScript for now.

## Docker

```sh
git pull
docker compose up -d --build
```

The application is available on port 3000. Docker installs dependencies and
compiles the server and builds the frontend automatically.
