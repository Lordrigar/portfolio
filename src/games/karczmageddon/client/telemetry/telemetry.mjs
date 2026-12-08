import { meter } from '../../shared/network/telemetry.mjs';
export function createClientTelemetry({
  now = () => performance.now(),
  visible = () => document.visibilityState,
  viewport = () => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio }),
} = {}) {
  const stats = meter();
  let started = now(),
    visibility = visible(),
    lastFrame = null,
    lastSnapshot = null,
    lastSeq = null,
    lastRtt = null,
    underrun = false;
  return {
    stats,
    frame(at) {
      if (lastFrame !== null) {
        const ms = at - lastFrame;
        stats.add('frameMs', ms);
        stats.inc('renderedFrames');
        if (ms > 50) stats.inc('longFrames');
      }
      lastFrame = at;
    },
    snapshot(seq) {
      const at = now();
      stats.inc('snapshotCount');
      if (lastSnapshot !== null) stats.add('snapshotIntervalMs', at - lastSnapshot);
      if (lastSeq !== null && seq > lastSeq + 1) stats.inc('snapshotGaps', seq - lastSeq - 1);
      lastSnapshot = at;
      lastSeq = seq;
    },
    rtt(ms) {
      stats.add('rttMs', ms);
      if (lastRtt !== null) stats.add('rttDeltaMs', Math.abs(ms - lastRtt));
      lastRtt = ms;
    },
    correction(distance) {
      if (distance > 0.05) {
        stats.inc('corrections');
        stats.add('correctionDistance', distance);
        if (distance > 0.5) stats.inc('noticeableCorrections');
      }
    },
    interpolate(extrapolating) {
      if (extrapolating && !underrun) stats.inc('interpolationUnderruns');
      underrun = extrapolating;
    },
    resetStream() {
      lastSnapshot = lastSeq = null;
      underrun = false;
    },
    take(reason = 'periodic', partial = false) {
      const at = now(),
        data = {
          ...stats.take(),
          durationMs: Math.max(1, at - started),
          visibility,
          reason,
          partial,
          viewport: viewport(),
        };
      started = at;
      visibility = visible();
      lastFrame = null;
      return data;
    },
  };
}
