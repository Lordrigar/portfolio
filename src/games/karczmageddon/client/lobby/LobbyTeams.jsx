import '../../styles/lobby.css';
import BotControls from './BotControls.jsx';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { teamSize } from '../../shared/match/lobby.mjs';

const teamName = (team) => (team === 0 ? 'Blue' : 'Amber');
const dropKey = (team) => (team === null ? 'lobby' : String(team));

export default function LobbyTeams({ network, room, me }) {
  const fighter = (id) => room.catalog.characters.find((c) => c.id === id);
  const isHost = room.hostId === me?.id,
    size = teamSize(room);
  const [selectedId, setSelectedId] = useState(null);
  const [drag, setDrag] = useState(null);
  const [over, setOver] = useState(null);
  const [notice, setNotice] = useState('');
  const gesture = useRef(null),
    suppressClick = useRef(false);
  const selected = room.players.find((p) => p.id === selectedId && p.connected);
  const moving = isHost && selected ? selected : me;
  const dragged = room.players.find((p) => p.id === drag?.id);
  const assignments = room.players.map((p) => `${p.id}:${p.team}`).join('|');
  useEffect(() => {
    setNotice('');
  }, [assignments, room.hostId]);
  const interactive = network.status === 'connected' && !network.busy;

  function cancelDrag() {
    gesture.current = null;
    setDrag(null);
    setOver(null);
  }
  useEffect(() => {
    if (
      (!isHost && selectedId && selectedId !== me?.id) ||
      !interactive ||
      (selectedId && !selected) ||
      (drag && (!isHost || !dragged?.connected))
    ) {
      setSelectedId(null);
      cancelDrag();
    }
  }, [isHost, interactive, selectedId, selected?.id, me?.id, drag?.id, dragged?.connected]);

  const full = (team, p = moving) =>
    team !== null && room.players.filter((q) => q.team === team && q.id !== p?.id).length >= size;
  async function assign(team, p = moving) {
    if (!interactive || !p?.connected || (p.id !== me?.id && !isHost) || full(team, p)) return;
    if (p.team === team) {
      setSelectedId(null);
      return;
    }
    const ok = await network.request('room:team', { team, ...(isHost ? { playerId: p.id } : {}) });
    if (ok) {
      setSelectedId(null);
      setNotice('');
    }
  }
  function dropAt(x, y) {
    return (
      document
        .elementFromPoint(x, y)
        ?.closest('[data-team-drop]')
        ?.getAttribute('data-team-drop') ?? null
    );
  }
  function beginDrag(event, p) {
    if (!isHost || !interactive || !p.connected || event.button !== 0 || gesture.current) return;
    suppressClick.current = false;
    gesture.current = {
      id: p.id,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveDrag(event) {
    const g = gesture.current;
    if (!g || g.pointerId !== event.pointerId) return;
    if (!g.moved && Math.hypot(event.clientX - g.x, event.clientY - g.y) < 8) return;
    g.moved = true;
    event.preventDefault();
    setDrag({ id: g.id, x: event.clientX, y: event.clientY });
    setOver(dropAt(event.clientX, event.clientY));
    // Keep teams reachable when dragging through a scrolling mobile lobby.
    const panel = event.currentTarget.closest('.ka-lobby'),
      rect = panel?.getBoundingClientRect();
    if (rect && event.clientY > rect.bottom - 35) panel.scrollBy(0, 18);
    else if (rect && event.clientY < rect.top + 35) panel.scrollBy(0, -18);
  }
  function endDrag(event) {
    const g = gesture.current;
    if (!g || g.pointerId !== event.pointerId) return;
    const target = dropAt(event.clientX, event.clientY),
      p = room.players.find((p) => p.id === g.id);
    suppressClick.current = g.moved;
    cancelDrag();
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (g.moved && target !== null && p) {
      const team = target === 'lobby' ? null : Number(target);
      if (full(team, p)) setNotice(`${teamName(team)} team is full. Free a slot first.`);
      else void assign(team, p);
    }
  }
  function card(p) {
    const canSelect = interactive && p.connected && (isHost || p.id === me?.id);
    const className = `ka-slot ka-player-card ${selectedId === p.id ? 'ka-player-selected' : ''} ${drag?.id === p.id ? 'ka-player-dragging' : ''}`;
    const content = (
      <>
        <span className={`ka-portrait ka-pick-${p.character}`} aria-hidden="true">
          <img
            src={`/games/karczmageddon/portraits/${p.character}.png`}
            alt=""
            width="512"
            height="512"
            draggable="false"
          />
        </span>
        <span className="ka-slot-body">
          <span>
            <strong>
              {p.nickname}
              {p.id === me?.id ? ' (you)' : ''}
            </strong>
            {p.id === room.hostId && <span className="ka-badge">HOST</span>}
            {p.bot && <span className="ka-badge ka-bot-badge">BOT</span>}
          </span>
          <span>
            {fighter(p.character)?.name} · {fighter(p.character)?.role}
          </span>
          <b className={!p.connected ? 'ka-absent' : p.ready ? 'ka-ready' : ''}>
            {!p.connected ? 'Reconnecting…' : p.ready ? '✓ Ready' : 'Not ready'}
          </b>
        </span>
        {isHost && p.connected && (
          <span className="ka-drag-grip" aria-hidden="true">
            ⠿
          </span>
        )}
      </>
    );
    const result = canSelect ? (
      <button
        key={p.id}
        type="button"
        className={className}
        aria-label={`Select ${p.nickname}${p.id === me?.id ? ' (you)' : ''} for team placement`}
        aria-pressed={selectedId === p.id}
        onPointerDown={(event) => beginDrag(event, p)}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={cancelDrag}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          setSelectedId(selectedId === p.id ? null : p.id);
          setNotice('');
        }}
      >
        {content}
      </button>
    ) : (
      <div key={p.id} className={className}>
        {content}
      </div>
    );
    return p.bot && isHost ? (
      <div key={p.id} className="ka-bot-slot">
        {result}
        <button
          className="ka-bot-remove"
          type="button"
          aria-label={`Remove ${p.nickname}`}
          disabled={!interactive}
          onClick={() => network.request('room:bot:remove', { playerId: p.id })}
        >
          Remove
        </button>
      </div>
    ) : (
      result
    );
  }
  const dropClass = (team) =>
    over === dropKey(team) ? (full(team, dragged) ? 'ka-drop-full' : 'ka-drop-ready') : '';
  const unassigned = room.players.filter((p) => p.team === null);
  return (
    <div
      className="ka-team-placement"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setSelectedId(null);
          cancelDrag();
        }
      }}
    >
      <div className="ka-placement-help">
        <p>
          {isHost
            ? 'Drag players onto a team, or select a player and choose their team.'
            : 'Choose a team below to join the match.'}
        </p>
        {selected && (
          <button type="button" onClick={() => setSelectedId(null)}>
            Cancel selection
          </button>
        )}
      </div>
      <section
        className={`ka-unassigned ${dropClass(null)}`}
        aria-label="Unassigned lobby"
        data-team-drop="lobby"
      >
        <div className="ka-team-heading">
          <h3>
            Lobby <span>{unassigned.length} unassigned</span>
          </h3>
          <button
            type="button"
            disabled={!interactive || !moving || moving.team === null || !moving.connected}
            onClick={() => assign(null)}
          >
            {isHost && selected && selected.id !== me?.id
              ? `Unassign ${selected.nickname}`
              : 'Return to lobby'}
          </button>
        </div>
        <div className="ka-lobby-pool">
          {unassigned.length ? (
            unassigned.map(card)
          ) : (
            <p className="ka-muted">
              Everyone has a team.{isHost ? ' Drop a player here to unassign them.' : ''}
            </p>
          )}
        </div>
      </section>
      <div className="ka-teams">
        {[0, 1].map((team) => {
          const players = room.players.filter((p) => p.team === team);
          return (
            <section
              key={team}
              aria-label={`${teamName(team)} team`}
              data-team-drop={dropKey(team)}
              className={`ka-team ka-team-${team} ${dropClass(team)}`}
            >
              <div className="ka-team-heading">
                <h3>
                  {teamName(team)}{' '}
                  <span>
                    {players.length}/{size}
                  </span>
                </h3>
                <button
                  type="button"
                  disabled={
                    !interactive || !moving?.connected || moving.team === team || full(team)
                  }
                  onClick={() => assign(team)}
                >
                  {moving?.team === team
                    ? moving.id === me?.id
                      ? 'Your team'
                      : 'Already placed'
                    : isHost && selected && selected.id !== me?.id
                      ? `Place ${selected.nickname}`
                      : `Join ${teamName(team)}`}
                </button>
              </div>
              {players.map(card)}
              {Array.from({ length: Math.max(0, size - players.length) }, (_, index) => (
                <button
                  key={`empty-${index}`}
                  type="button"
                  className="ka-slot ka-empty-slot"
                  disabled={!interactive || !moving?.connected || moving.team === team}
                  aria-label={
                    isHost && selected && selected.id !== me?.id
                      ? `Place ${selected.nickname} in ${teamName(team)} team`
                      : `Join ${teamName(team)} team`
                  }
                  onClick={() => assign(team)}
                >
                  <span className="ka-empty-mark" aria-hidden="true">
                    +
                  </span>
                  <span>
                    {isHost && selected ? `Place ${selected.nickname} here` : 'Join this team'}
                  </span>
                </button>
              ))}
              {isHost && (
                <BotControls
                  network={network}
                  room={room}
                  team={team}
                  disabled={
                    !interactive || players.length >= size || room.players.length >= size * 2
                  }
                />
              )}
            </section>
          );
        })}
      </div>
      <p className="ka-placement-notice" role="status">
        {notice ||
          (selected
            ? `Choose a team for ${selected.nickname}, or return them to the lobby.`
            : me?.team === null
              ? 'Pick a team before readying up.'
              : `You are on ${teamName(me?.team)}. Team changes reset everyone’s readiness.`)}
      </p>
      {drag &&
        dragged &&
        createPortal(
          <div
            className="ka-drag-ghost"
            style={{
              left: Math.max(8, Math.min(drag.x + 14, window.innerWidth - 180)),
              top: Math.max(8, Math.min(drag.y + 14, window.innerHeight - 80)),
            }}
            aria-hidden="true"
          >
            {dragged.nickname}
            <small>{fighter(dragged.character)?.name}</small>
          </div>,
          document.body,
        )}
    </div>
  );
}
