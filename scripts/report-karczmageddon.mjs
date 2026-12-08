import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { histogram, merge, summary } from '../src/games/karczmageddon/shared/network/telemetry.mjs';
export function buildReport(records, { session, room, phase, match, from, to } = {}) {
  const selected = records.filter(
    (r) =>
      r.schema === 1 &&
      (!session || r.sessionId === session) &&
      (!room || r.roomId === room) &&
      (!match || r.matchId === match) &&
      (!phase || (r.reportedPhase ?? r.phase) === phase) &&
      (!from || r.at >= from) &&
      (!to || r.at <= to),
  );
  const clients = new Map();
  let malformed = 0;
  for (const r of selected) {
    if (!['client-window', 'player-window', 'server-window'].includes(r.type)) continue;
    const key =
      r.type === 'server-window'
        ? `server:${r.instance}`
        : `${r.type === 'client-window' ? 'client' : 'server-observed'}:${r.playerId}:${r.sessionId}:${r.reportedPhase ?? r.phase ?? 'unknown'}${r.visibility ? ':' + r.visibility : ''}`;
    const group = clients.get(key) ?? {
      key,
      source: r.type,
      player: r.playerId ?? 'server',
      session: r.sessionId ?? '',
      hist: {},
      counts: {},
      durationMs: 0,
      windows: 0,
      visibleMs: 0,
      hiddenMs: 0,
      partial: 0,
      first: r.at,
      last: r.at,
      cpuMs: 0,
      eventLoopMax: 0,
      loggerDropped: 0,
      loggerErrors: 0,
      peakRss: 0,
      peakHeap: 0,
      peakPlayers: 0,
      peakRooms: 0,
    };
    clients.set(key, group);
    group.durationMs += r.durationMs;
    group.windows++;
    group.last = r.at;
    group.partial += r.partial ? 1 : 0;
    if (r.visibility === 'hidden') group.hiddenMs += r.durationMs;
    else if (r.visibility === 'visible') group.visibleMs += r.durationMs;
    for (const [name, h] of Object.entries(r.hist ?? {})) {
      if (Array.isArray(h.bins) && h.bins.length === 21)
        merge((group.hist[name] ??= histogram()), h);
      else malformed++;
    }
    for (const [name, n] of Object.entries(r.counts ?? {}))
      group.counts[name] = (group.counts[name] ?? 0) + n;
    group.peakRss = Math.max(group.peakRss, r.memory?.rss ?? 0);
    group.peakHeap = Math.max(group.peakHeap, r.memory?.heapUsed ?? 0);
    group.peakPlayers = Math.max(group.peakPlayers, r.players ?? 0);
    group.peakRooms = Math.max(group.peakRooms, r.rooms ?? 0);
    group.cpuMs += r.cpuMs ?? 0;
    group.eventLoopMax = Math.max(group.eventLoopMax, r.eventLoop?.maxMs ?? 0);
    group.loggerDropped = Math.max(group.loggerDropped, r.logger?.dropped ?? 0);
    group.loggerErrors = Math.max(group.loggerErrors, r.logger?.writeErrors ?? 0);
  }
  return {
    records: selected.length,
    malformed,
    groups: [...clients.values()],
    timeline: selected
      .filter((r) => !r.type.endsWith('-window'))
      .sort((a, b) => a.at.localeCompare(b.at))
      .map(({ at, type, roomId, matchId, playerId, sessionId, phase, round, reason }) => ({
        at,
        type,
        roomId,
        matchId,
        playerId,
        sessionId,
        phase,
        round,
        reason,
      })),
  };
}
const num = (n) => (n == null ? '—' : Number(n).toFixed(1));
function render(report) {
  const lines = [
    '# Karczmageddon playtest report',
    '',
    `${report.records} records. Times are UTC; percentiles are histogram bucket upper bounds.`,
    '',
    '| Source / player / session | Windows | Frame ms avg / p50 / p95 / max | FPS (frames / sampled time) | RTT ms avg / p95 / max | Corrections >0.05 / >0.5 units | Snapshot sequence gaps |',
    '|---|---:|---|---:|---|---|---:|',
  ];
  for (const g of report.groups) {
    const f = summary(g.hist.frameMs ?? histogram()),
      r = summary(g.hist.rttMs ?? histogram());
    lines.push(
      `| ${g.key} | ${g.windows} | ${[f.avg, f.p50, f.p95, f.max].map(num).join(' / ')} | ${num(f.avg ? 1000 / f.avg : null)} | ${[r.avg, r.p95, r.max].map(num).join(' / ')} | ${g.counts.corrections ?? 0} / ${g.counts.noticeableCorrections ?? 0} | ${g.counts.snapshotGaps ?? 0} |`,
    );
  }
  lines.push('', '## Collection and server evidence', '');
  for (const g of report.groups) {
    lines.push(
      `- ${g.key}: ${num(g.durationMs / 1000)}s collected, ${g.partial} partial windows; visible ${num(g.visibleMs / 1000)}s / hidden ${num(g.hiddenMs / 1000)}s. Range ${g.first} → ${g.last}.`,
    );
    for (const [name, h] of Object.entries(g.hist)) {
      const s = summary(h);
      lines.push(
        `  - ${name}: n=${s.count}, avg=${num(s.avg)}, p50≤${num(s.p50)}, p95≤${num(s.p95)}, max=${num(s.max)}.`,
      );
    }
    lines.push(`  - Counters: ${JSON.stringify(g.counts)}.`);
    if (g.source === 'server-window')
      lines.push(
        `  - CPU ${num(g.cpuMs)}ms (${num((g.cpuMs / g.durationMs) * 100)}% of one CPU); peak RSS ${num(g.peakRss / 1048576)}MiB / heap ${num(g.peakHeap / 1048576)}MiB; peak rooms/players ${g.peakRooms}/${g.peakPlayers}; event-loop max ${num(g.eventLoopMax)}ms; log drops ${g.loggerDropped}, write errors ${g.loggerErrors}.`,
      );
  }
  lines.push('', '## Lifecycle timeline', '');
  for (const r of report.timeline)
    lines.push(
      `- ${r.at} ${r.type} ${r.phase ?? ''} round=${r.round ?? '—'} player=${r.playerId ?? '—'} ${r.reason ?? ''}`,
    );
  lines.push(
    '',
    'Sequence gaps are application delivery gaps over WebSocket/TCP, not a packet-loss measurement. RTT is round-trip time. No delivery acknowledgement means abrupt shutdown may leave missing windows. Frame windows can include loading, lobby or hidden-tab throttling: filter or inspect lifecycle/context before interpreting them. Client reports are untrusted diagnostic measurements; server-observed records are separate.',
  );
  return lines.join('\n');
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)
) {
  const args = process.argv.slice(2),
    opts = {};
  let directory = process.env.ARENA_LOG_DIR ?? 'logs/karczmageddon';
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dir') directory = args[++i];
    else if (['--session', '--room', '--match', '--phase', '--from', '--to'].includes(args[i]))
      opts[args[i].slice(2)] = args[++i];
    else if (args[i] !== '--json') throw Error(`Unknown option ${args[i]}`);
  }
  const rows = [];
  let unreadable = 0;
  for (const name of (await readdir(directory)).filter((n) => n.endsWith('.jsonl')).sort()) {
    for (const line of (await readFile(path.join(directory, name), 'utf8')).split('\n')) {
      if (!line) continue;
      try {
        rows.push(JSON.parse(line));
      } catch {
        unreadable++;
      }
    }
  }
  rows.sort((a, b) => a.at.localeCompare(b.at));
  const report = buildReport(rows, opts);
  console.log(
    args.includes('--json')
      ? JSON.stringify({ ...report, unreadable }, null, 2)
      : render(report) + `\n\nUnreadable/incomplete lines: ${unreadable}.`,
  );
}
