import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_PATH } from '../../shared/network/protocol.mjs';
import { catalogAuth, fetchGameCatalog } from './catalog-client.mjs';
// Information pages also use the approved server view, never a compiled roster.
export function useGameCatalog() {
  const [catalog, setCatalog] = useState(null),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const socket = io({
      path: SOCKET_PATH,
      transports: ['websocket'],
      auth: catalogAuth(),
      forceNew: true,
    });
    socket.on('connect', () => {
      fetchGameCatalog(socket)
        .then((data) => {
          if (alive) {
            setCatalog(data);
            setError('');
          }
        })
        .catch((reason) => {
          if (alive) setError(reason.message);
        });
    });
    socket.on('connect_error', () => {
      if (alive) setError('Unable to load the game catalog.');
    });
    return () => {
      alive = false;
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [attempt]);
  return {
    catalog,
    error,
    retry: () => {
      setError('');
      setAttempt((n) => n + 1);
    },
  };
}
export function CatalogStatus({ error, retry }) {
  return (
    <div className="ka-error" role="status">
      {error || 'Loading available game content…'}
      {error && <button onClick={retry}>Retry</button>}
    </div>
  );
}
