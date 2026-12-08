import { createServer } from 'node:http';
import { attachArenaServer } from './arena-server.ts';
const server = createServer((_req, response) => {
  response.writeHead(404);
  response.end('Not found');
});
const arena = attachArenaServer(server);
server.listen(3001, '127.0.0.1', () => console.log('Arena multiplayer ready on 127.0.0.1:3001'));
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, async () => {
    await arena.close();
    process.exit(0);
  });
