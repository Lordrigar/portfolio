import { FIGHTERS } from '../../shared/index.ts';
export function catalogAuth() {
  let testToken;
  try {
    testToken = sessionStorage.getItem('karczmageddon-test-token') || undefined;
  } catch {}
  return { supportedCharacters: Object.keys(FIGHTERS), ...(testToken ? { testToken } : {}) };
}
export async function fetchGameCatalog(socket) {
  const result = await socket
    .timeout(5000)
    .emitWithAck('game:catalog', { gameId: 'karczmageddon' });
  if (!result.ok) throw Error(result.error || 'Unable to load game configuration.');
  return result.catalog;
}
