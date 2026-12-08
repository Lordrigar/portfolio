# Playtest telemetry

Collection runs on the authoritative server. Clients submit diagnostic summaries
through their existing room connection every five seconds, plus best-effort
visibility/phase/leave/shutdown windows. An abrupt close can lose the last window;
there is no claim of uninterrupted collection. Server identity, room/match UUIDs,
round, phase, session and UTC receipt time are attached by the server. Client
reported phase is separate, because a transition can end the preceding window.
No nickname, invite code, resume token, IP or user agent is stored.

## Collect and report

`npm run dev:game` and `npm start` collect by default into `logs/karczmageddon/`.
Set `ARENA_LOG_DIR` to change the directory and `ARENA_BUILD` to a release/Git SHA
for production attribution (default: development). Logs are outside static assets
and ignored by Git. Compose persists `/app/logs` in the `arena-logs` named volume.
Do not use `docker compose down -v` if logs should be preserved.

```
npm run report:game
npm run report:game -- --phase playing
npm run report:game -- --session SESSION_UUID
npm run report:game -- --room INTERNAL_ROOM_UUID --from 2026-12-06T10:00:00.000Z --to 2026-12-06T12:00:00.000Z
npm run report:game -- --match MATCH_UUID --json
```

`--dir` overrides the log directory. Reports include a per-source table and
lifecycle timeline. JSON output retains mergeable histograms and correlation IDs.
In Docker: `docker compose exec portfolio npm run report:game`.
Filter gameplay to avoid mixing lobby/loading/background-tab windows. Missing
windows are not interpolated. Server-window totals are instance-wide; room/session
filters intentionally show only attributable player/client records.

## Measurements and units

- Client: actual Canvas render-loop frame intervals in ms; average FPS is
  1000 / average frame time, not an average of per-window FPS. Long frames >50ms.
  Records include viewport, visibility, pixel ratio and current graphics settings.
- RTT: timed Socket.IO acknowledgement every two seconds, timeout three seconds;
  latency variation is absolute change between consecutive RTT samples. RTT is
  not one-way latency. Transport is WebSocket/TCP, not P2P.
- Snapshots: arrival intervals and missing sequence numbers. Sequence gaps count
  application delivery gaps (volatile drops, congestion, background throttling,
  reconnect), never measured UDP/network packet loss. Stream resets on reconnect.
- Prediction: correction distances in world units after replaying unacknowledged
  movement. >0.05 units counts a correction; >0.5 counts a noticeable correction.
  Interpolation underruns count transitions into extrapolation, not every frame.
- Server: fixed-step tick duration/interval, overruns (>33.33ms), event-loop delay,
  process CPU usage (100% equals one CPU), RSS/heap memory, active room/player
  counts, input age, stale-input transitions (250ms), accepted inputs, sequence
  gaps, rejected/rate-limited commands and telemetry. Payload bytes measure JSON
  application data; Socket.IO/TCP framing is excluded. Disconnection reservations
  count toward capacity.
- Histograms: fixed buckets, count/sum/min/max. Merge windows before calculating
  percentiles. Reported p50/p95 are approximate bucket upper bounds, capped by
  observed maximum. Durations use monotonic clocks; storage timestamps use UTC.

## Storage and failure behavior

One asynchronous sink rotates at 5MiB/file and retains 20 files (~100MiB). The
queue is capped at 256 records. Dropped records and write errors appear in server
windows. Disk failure never blocks the simulation; a failed write drops queued
records and later windows retry. Orderly shutdown drains logs. Shutdown flushing
is best effort; killing the process can leave an incomplete final line, which the
report counts and skips. Payloads use an allowlist, finite numeric bounds, a
16KiB socket limit and a separate four-per-second telemetry rate limit. Client
metrics never influence simulation state. Manual simulation tests disable logging
unless they explicitly supply a telemetry sink.

Automated checks cover summary validation, aggregation, stream resets, rotation,
retention, queue bounds, disk errors, identity/privacy and real socket collection.
Real-phone overhead and background throttling must still be measured in playtests.
