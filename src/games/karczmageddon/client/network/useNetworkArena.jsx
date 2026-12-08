import { catalogAuth, fetchGameCatalog } from './catalog-client.mjs';
import { createClientTelemetry } from '../telemetry/telemetry.mjs';
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { DT } from '../../shared/index.ts';
import { createLocalMovement } from './local-movement.mjs';
import { SOCKET_PATH } from '../../shared/network/protocol.mjs';
const SESSION_KEY = 'karczmageddon-session';
const readSession = () => {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
};
const saveSession = (session) => {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* Private browsing can disable storage. */
  }
};

export function useNetworkArena(controls) {
  const [publicRooms, setPublicRooms] = useState([]),
    [discovering, setDiscovering] = useState(false),
    [discoveryError, setDiscoveryError] = useState('');
  const [catalog, setCatalog] = useState(null),
    [catalogError, setCatalogError] = useState('');
  const [room, setRoom] = useState(null),
    [status, setStatus] = useState('offline');
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const roomRef = useRef(null),
    idRef = useRef(null),
    socketRef = useRef(null);
  const entities = useRef(new Map()),
    buffers = useRef(new Map()),
    localMovement = useRef(null);
  if (!localMovement.current) localMovement.current = createLocalMovement();
  const sequence = useRef(0),
    session = useRef(readSession()),
    acceptRef = useRef(null);
  const latest = useRef(null),
    telemetryRef = useRef(null);
  if (!telemetryRef.current) telemetryRef.current = createClientTelemetry();
  const telemetry = telemetryRef.current;
  useEffect(() => {
    const socket = io({
      path: SOCKET_PATH,
      transports: ['websocket'],
      autoConnect: false,
      forceNew: true,
      auth: catalogAuth(),
    });
    socketRef.current = socket;
    function flushTelemetry(reason = 'periodic', partial = false) {
      const data = {
        ...telemetry.take(reason, partial),
        reportedPhase: roomRef.current?.phase ?? 'menu',
      };
      if (socket.connected && idRef.current) socket.emit('telemetry:summary', data);
    }
    const visibility = () => flushTelemetry('visibility', document.visibilityState === 'hidden');
    const shutdown = () => flushTelemetry('shutdown', true);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', shutdown);
    const telemetryTimer = setInterval(() => flushTelemetry(), 5000);
    let probing = false;
    const probeTimer = setInterval(async () => {
      if (!socket.connected || !idRef.current || probing) return;
      probing = true;
      const at = performance.now();
      try {
        await socket.timeout(3000).emitWithAck('telemetry:ping', {});
        telemetry.rtt(performance.now() - at);
      } catch {
        telemetry.stats.inc('probeTimeouts');
      } finally {
        probing = false;
      }
    }, 2000);
    function hydrate(data) {
      const previous = roomRef.current?.code === data.code ? roomRef.current : {};
      const merged = { ...previous, ...data };
      return { ...merged, players: data.players.map((p) => ({ ...p, map: merged.map })) };
    }
    function updateRoster(data) {
      data = hydrate(data);
      const phaseChanged = roomRef.current?.phase !== data.phase;
      if (phaseChanged) {
        flushTelemetry('phase', true);
        telemetry.resetStream();
        localMovement.current.clear();
        buffers.current.clear();
        controls.reset();
        latest.current = { snapshot: data, at: performance.now() };
      }
      for (const p of data.players) {
        if (p.visible === false) {
          entities.current.delete(p.id);
          buffers.current.delete(p.id);
          continue;
        }
        if (!entities.current.has(p.id)) entities.current.set(p.id, { current: { ...p } });
        if (data.phase !== 'playing') entities.current.get(p.id).current = { ...p };
        if (p.id === idRef.current && (data.phase !== 'playing' || phaseChanged))
          entities.current.get(p.id).current = localMovement.current.reset(p, performance.now());
      }
      for (const id of entities.current.keys())
        if (!data.players.some((p) => p.id === id && p.visible !== false)) {
          entities.current.delete(id);
          buffers.current.delete(id);
        }
      roomRef.current = data;
      setRoom(data);
    }
    function accept(response) {
      response.room = hydrate(response.room);
      const resumedWindow = telemetry.take('resume', true);
      telemetry.resetStream();
      idRef.current = response.playerId;
      localMovement.current.clear();
      sequence.current = 0;
      buffers.current.clear();
      session.current = { code: response.room.code, token: response.token };
      saveSession(session.current);
      controls.resetSession();
      entities.current.clear();
      for (const p of response.room.players)
        if (p.visible !== false) entities.current.set(p.id, { current: { ...p } });
      const own = response.room.players.find((p) => p.id === response.playerId);
      sequence.current = own?.ack ?? 0;
      if (own) localMovement.current.reset(own, performance.now());
      updateRoster(response.room);
      setStatus('connected');
      setError('');
      if (resumedWindow.counts.disconnects)
        socket.emit('telemetry:summary', { ...resumedWindow, reportedPhase: 'reconnecting' });
    }
    acceptRef.current = accept;
    socket.on('connect', async () => {
      telemetry.stats.inc('connects');
      setStatus('connected');
      try {
        setCatalog(await fetchGameCatalog(socket));
        setCatalogError('');
      } catch (reason) {
        setCatalogError(reason.message);
      }
      if (!session.current) return;
      try {
        const response = await socket.timeout(5000).emitWithAck('room:resume', session.current);
        if (!response.ok) {
          session.current = null;
          saveSession(null);
          roomRef.current = null;
          setRoom(null);
          setError(response.error);
        } else accept(response);
      } catch {
        setError('Unable to restore the previous room.');
      }
    });
    socket.on('disconnect', () => {
      telemetry.stats.inc('disconnects');
      telemetry.resetStream();
      setStatus('disconnected');
      localMovement.current.clear();
      controls.reset();
    });
    socket.on('connect_error', () => setStatus('disconnected'));
    socket.on('room:state', (data) => {
      updateRoster(data);
    });
    socket.on('world:snapshot', (data) => {
      data = hydrate(data);
      telemetry.snapshot(data.snapshotSeq);
      latest.current = { snapshot: data, at: performance.now() };
      if (roomRef.current?.phase !== data.phase) {
        localMovement.current.clear();
        buffers.current.clear();
        controls.reset();
      }
      for (const p of data.players) {
        if (p.visible === false) {
          entities.current.delete(p.id);
          buffers.current.delete(p.id);
          continue;
        }
        if (!entities.current.has(p.id)) entities.current.set(p.id, { current: { ...p } });
        if (p.id === idRef.current) {
          const result = localMovement.current.reconcile(p, performance.now());
          if (data.phase === 'playing' && roomRef.current?.phase === 'playing')
            telemetry.correction(result.correction);
          entities.current.get(p.id).current = result.value;
        } else {
          const queue = buffers.current.get(p.id) ?? [];
          queue.push({ ...p, at: data.now });
          if (queue.length > 8) queue.shift();
          buffers.current.set(p.id, queue);
        }
      }
      updateRoster(data);
    });
    const send = setInterval(() => {
      if (!socket.connected || roomRef.current?.phase !== 'playing' || !idRef.current) return;
      const p = entities.current.get(idRef.current)?.current;
      if (!p) return;
      const input = { ...controls.read(), seq: ++sequence.current };
      if (!p.alive) {
        input.moveX = input.moveZ = 0;
        input.attack = false;
      }
      telemetry.stats.inc('inputSent');
      telemetry.stats.inc('inputBytes', new TextEncoder().encode(JSON.stringify(input)).length);
      telemetry.stats.add('pendingInputs', localMovement.current.pendingCount);
      socket.volatile.emit('player:input', input);
      if (localMovement.current.sent(input, performance.now())) telemetry.stats.inc('pendingDrops');
    }, DT * 1000);
    let raf;
    const interpolate = () => {
      if (latest.current && roomRef.current?.phase === 'playing') {
        const own = entities.current.get(idRef.current);
        const value = localMovement.current.frame(controls.read(), performance.now());
        if (own && value) own.current = value;
        const time = latest.current.snapshot.now + performance.now() - latest.current.at - 100;
        let extrapolating = false;
        for (const [id, queue] of buffers.current) {
          if (!queue.length || id === idRef.current) continue;
          const after = queue.find((p) => p.at >= time) ?? queue.at(-1);
          const before = [...queue].reverse().find((p) => p.at <= time) ?? queue[0];
          const alpha =
            before.at === after.at
              ? 1
              : Math.max(0, Math.min(1, (time - before.at) / (after.at - before.at)));
          const value = {
            ...after,
            x: before.x + (after.x - before.x) * alpha,
            z: before.z + (after.z - before.z) * alpha,
          };
          if (time > after.at && after.alive) {
            extrapolating = true;
            const extra = Math.min(0.1, (time - after.at) / 1000);
            value.x += after.vx * extra;
            value.z += after.vz * extra;
          }
          if (entities.current.has(id)) entities.current.get(id).current = value;
        }
        telemetry.interpolate(extrapolating);
      }
      raf = requestAnimationFrame(interpolate);
    };
    raf = requestAnimationFrame(interpolate);
    if (session.current) socket.connect();
    return () => {
      flushTelemetry('shutdown', true);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', shutdown);
      clearInterval(telemetryTimer);
      clearInterval(probeTimer);
      clearInterval(send);
      cancelAnimationFrame(raf);
      localMovement.current.clear();
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [controls]);
  async function connect() {
    const socket = socketRef.current;
    if (!socket) throw Error('Connection is not ready. Try again.');
    if (!socket.connected)
      await new Promise((resolve, reject) => {
        const done = () => {
          socket.off('connect_error', failed);
          resolve();
        };
        const failed = () => {
          socket.off('connect', done);
          reject(Error('Unable to connect. Please try again.'));
        };
        socket.once('connect', done);
        socket.once('connect_error', failed);
        setStatus('connecting');
        socket.connect();
      });
    return socket;
  }
  async function inspectRoom(code) {
    try {
      const socket = await connect();
      const result = await socket.timeout(5000).emitWithAck('room:info', { code });
      if (!result.ok) throw Error(result.error);
      return result.details;
    } catch (reason) {
      setError(reason.message);
      return null;
    }
  }
  async function refreshCatalog() {
    try {
      const socket = await connect();
      setCatalog(await fetchGameCatalog(socket));
      setCatalogError('');
    } catch (reason) {
      setCatalogError(reason.message);
    }
  }
  async function discover() {
    setDiscovering(true);
    setDiscoveryError('');
    try {
      const socket = await connect();
      const result = await socket.timeout(5000).emitWithAck('room:list', {});
      if (!result.ok) throw Error(result.error);
      setPublicRooms(result.rooms);
    } catch {
      setDiscoveryError('Unable to refresh rooms. Try again.');
    } finally {
      setDiscovering(false);
    }
  }
  async function request(event, payload = {}) {
    setBusy(true);
    setError('');
    try {
      if (event === 'room:create' || event === 'room:join' || event === 'room:practice') {
        session.current = null;
        saveSession(null);
      }
      const socket = await connect();
      if (event === 'room:leave') socket.emit('telemetry:summary', telemetry.take('leave', true));
      const response = await socket.timeout(5000).emitWithAck(event, payload);
      if (!response.ok) throw Error(response.error);
      if (response.room) acceptRef.current(response);
      if (event === 'room:leave') {
        session.current = null;
        saveSession(null);
        roomRef.current = null;
        idRef.current = null;
        setRoom(null);
        localMovement.current.clear();
        entities.current.clear();
        buffers.current.clear();
        controls.reset();
      }
      return true;
    } catch (reason) {
      setError(reason.message || 'The request timed out. Please try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }
  return {
    catalog,
    catalogError,
    refreshCatalog,
    inspectRoom,
    publicRooms,
    discovering,
    discoveryError,
    discover,
    telemetry,
    room,
    status,
    error,
    busy,
    playerId: idRef.current,
    entities: entities.current,
    latest,
    request,
    clearError: () => setError(''),
  };
}
