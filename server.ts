import express from 'express';
import path from 'node:path';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';

const port = Number(process.env.PORT ?? 3000);
const dist = path.resolve('dist');

if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('Missing production build. Run npm run build first.');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use(express.static(dist));

// Explicit app routes support direct links without masking missing assets.
app.get(
  [
    '/',
    '/games',
    '/games/',
    '/games/fox-adventure',
    '/games/fox-adventure/',
    '/games/karczmageddon',
    '/games/karczmageddon/',
    '/games/karczmageddon/about',
    '/games/karczmageddon/about/',
    '/games/karczmageddon/characters',
    '/games/karczmageddon/characters/',
    '/games/karczmageddon/model-preview',
    '/games/karczmageddon/model-preview/',
  ],
  (_req, res) => {
    res.sendFile(path.join(dist, 'index.html'));
  },
);

async function start() {
  const { attachArenaServer } = await import('./src/games/karczmageddon/server/arena-server.ts');
  const server = createServer(app);
  const arena = attachArenaServer(server);
  app.get('/games/karczmageddon/health', (_req, res) => res.json(arena.metrics()));
  app.use((_req, res) => res.status(404).type('text').send('Not found'));
  server.listen(port, '0.0.0.0', () => console.log(`Portfolio listening on port ${port}`));
  for (const signal of ['SIGTERM', 'SIGINT'])
    process.once(signal, async () => {
      await arena.close();
      process.exit(0);
    });
}
start().catch((error) => {
  console.error(error);
  process.exit(1);
});
