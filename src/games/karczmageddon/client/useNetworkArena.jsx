import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { DT } from '../shared/fighters.mjs';
import { movePlayer } from '../shared/movement.mjs';
import { SOCKET_PATH } from '../shared/protocol.mjs';
const SESSION_KEY = 'karczmageddon-session';
const readSession = () => { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; } };
const saveSession = session => { try { if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); else sessionStorage.removeItem(SESSION_KEY); } catch { /* Private browsing can disable storage. */ } };

export function useNetworkArena(controls) {
  const [room, setRoom] = useState(null), [status, setStatus] = useState('offline');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const roomRef = useRef(null), idRef = useRef(null), socketRef = useRef(null);
  const entities = useRef(new Map()), buffers = useRef(new Map()), pending = useRef([]);
  const sequence = useRef(0), session = useRef(readSession()), acceptRef = useRef(null);
  const latest = useRef(null);
  useEffect(() => {
    const socket = io({ path: SOCKET_PATH, transports: ['websocket'], autoConnect: false, forceNew: true });
    socketRef.current = socket;
    function updateRoster(data) {
      if (roomRef.current?.phase !== data.phase) {
        pending.current = []; buffers.current.clear(); controls.reset();
        latest.current = { snapshot: data, at: performance.now() };
      }
      for (const p of data.players) {
        if (p.visible === false) { entities.current.delete(p.id); buffers.current.delete(p.id); continue; }
        if (!entities.current.has(p.id)) entities.current.set(p.id, { current: { ...p } });
        if (data.phase !== 'playing') entities.current.get(p.id).current = { ...p };
      }
      for (const id of entities.current.keys()) if (!data.players.some(p => p.id === id && p.visible !== false)) { entities.current.delete(id); buffers.current.delete(id); }
      roomRef.current = data; setRoom(data);
    }
    function accept(response) {
      idRef.current = response.playerId;
      pending.current = []; sequence.current = 0; buffers.current.clear();
      session.current = { code: response.room.code, token: response.token }; saveSession(session.current);
      controls.resetSession();
      entities.current.clear();
      for (const p of response.room.players) if (p.visible !== false) entities.current.set(p.id, { current: { ...p } });
      updateRoster(response.room); setStatus('connected'); setError('');
    }
    acceptRef.current = accept;
    socket.on('connect', async () => {
      setStatus('connected');
      if (!session.current) return;
      try {
        const response = await socket.timeout(5000).emitWithAck('room:resume', session.current);
        if (!response.ok) { session.current = null; saveSession(null); roomRef.current = null; setRoom(null); setError(response.error); }
        else accept(response);
      } catch { setError('Unable to restore the previous room.'); }
    });
    socket.on('disconnect', () => { setStatus('disconnected'); pending.current = []; controls.reset(); });
    socket.on('connect_error', () => setStatus('disconnected'));
    socket.on('room:state', data => {
      updateRoster(data);
    });
    socket.on('world:snapshot', data => {
      latest.current = { snapshot: data, at: performance.now() };
      if (roomRef.current?.phase !== data.phase) { pending.current = []; buffers.current.clear(); controls.reset(); }
      for (const p of data.players) {
        if (p.visible === false) { entities.current.delete(p.id); buffers.current.delete(p.id); continue; }
        if (!entities.current.has(p.id)) entities.current.set(p.id, { current: { ...p } });
        if (p.id === idRef.current) {
          pending.current = pending.current.filter(input => input.seq > p.ack);
          const predicted = { ...p };
          if (data.phase === 'playing') for (const input of pending.current) movePlayer(predicted, input, DT, data.now);
          entities.current.get(p.id).current = predicted;
        } else {
          const queue = buffers.current.get(p.id) ?? [];
          queue.push({ ...p, at: data.now }); if (queue.length > 8) queue.shift();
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
      if (!p.alive) { input.moveX = input.moveZ = 0; input.attack = false; }
      socket.volatile.emit('player:input', input);
      pending.current.push(input); if (pending.current.length > 90) pending.current.shift();
      movePlayer(p, input, DT, latest.current?.snapshot.now ?? Date.now());
    }, DT * 1000);
    let raf;
    const interpolate = () => {
      if (latest.current && roomRef.current?.phase === 'playing') {
        const time = latest.current.snapshot.now + performance.now() - latest.current.at - 100;
        for (const [id, queue] of buffers.current) {
          if (!queue.length || id === idRef.current) continue;
          const after = queue.find(p => p.at >= time) ?? queue.at(-1);
          const before = [...queue].reverse().find(p => p.at <= time) ?? queue[0];
          const alpha = before.at === after.at ? 1 : Math.max(0, Math.min(1, (time - before.at) / (after.at - before.at)));
          const value = { ...after, x: before.x + (after.x - before.x) * alpha, z: before.z + (after.z - before.z) * alpha };
          if (time > after.at && after.alive) {
            const extra = Math.min(0.1, (time - after.at) / 1000);
            value.x += after.vx * extra; value.z += after.vz * extra;
          }
          if (entities.current.has(id)) entities.current.get(id).current = value;
        }
      }
      raf = requestAnimationFrame(interpolate);
    };
    raf = requestAnimationFrame(interpolate);
    if (session.current) socket.connect();
    return () => { clearInterval(send); cancelAnimationFrame(raf); socket.removeAllListeners(); socket.disconnect(); socketRef.current = null; };
  }, [controls]);
  async function connect() {
    const socket = socketRef.current;
    if (!socket) throw Error('Connection is not ready. Try again.');
    if (!socket.connected) await new Promise((resolve, reject) => {
      const done = () => { socket.off('connect_error', failed); resolve(); };
      const failed = () => { socket.off('connect', done); reject(Error('Unable to connect. Please try again.')); };
      socket.once('connect', done); socket.once('connect_error', failed); setStatus('connecting'); socket.connect();
    });
    return socket;
  }
  async function request(event, payload = {}) {
    setBusy(true); setError('');
    try {
      if (event === 'room:create' || event === 'room:join' || event === 'room:practice') { session.current = null; saveSession(null); }
      const socket = await connect();
      const response = await socket.timeout(5000).emitWithAck(event, payload);
      if (!response.ok) throw Error(response.error);
      if (response.room) acceptRef.current(response);
      if (event === 'room:leave') {
        session.current = null; saveSession(null); roomRef.current = null; idRef.current = null;
        setRoom(null); pending.current = []; entities.current.clear(); buffers.current.clear(); controls.reset();
      }
      return true;
    } catch (reason) { setError(reason.message || 'The request timed out. Please try again.'); return false; }
    finally { setBusy(false); }
  }
  return { room, status, error, busy, playerId: idRef.current, entities: entities.current, latest, request, clearError: () => setError('') };
}
