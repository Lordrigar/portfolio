// Fixed histograms are mergeable across windows; percentiles are bucket upper bounds.
export const BOUNDS = [
  1, 2, 4, 8, 12, 16, 20, 25, 33, 50, 75, 100, 150, 250, 500, 1000, 2000, 5000, 10000, 60000,
];
export const histogram = () => ({
  count: 0,
  sum: 0,
  min: null,
  max: 0,
  bins: Array(BOUNDS.length + 1).fill(0),
});
export function sample(h, value) {
  if (!Number.isFinite(value) || value < 0) return;
  h.count++;
  h.sum += value;
  h.min = h.min === null ? value : Math.min(h.min, value);
  h.max = Math.max(h.max, value);
  const i = BOUNDS.findIndex((b) => value <= b);
  h.bins[i < 0 ? BOUNDS.length : i]++;
}
export function merge(a, b) {
  if (!b?.count) return a;
  a.count += b.count;
  a.sum += b.sum;
  a.min = a.min === null ? b.min : Math.min(a.min, b.min);
  a.max = Math.max(a.max, b.max);
  a.bins = a.bins.map((n, i) => n + b.bins[i]);
  return a;
}
export function percentile(h, p) {
  if (!h.count) return null;
  let n = 0;
  for (let i = 0; i < h.bins.length; i++) {
    n += h.bins[i];
    if (n >= Math.ceil(h.count * p)) return Math.min(BOUNDS[i] ?? h.max, h.max);
  }
  return h.max;
}
export function summary(h) {
  return {
    count: h.count,
    avg: h.count ? h.sum / h.count : null,
    p50: percentile(h, 0.5),
    p95: percentile(h, 0.95),
    max: h.count ? h.max : null,
  };
}
export function meter() {
  const hist = {},
    counts = {};
  return {
    hist,
    counts,
    add(name, value) {
      sample((hist[name] ??= histogram()), value);
    },
    inc(name, n = 1) {
      counts[name] = (counts[name] ?? 0) + n;
    },
    take() {
      const result = { hist: { ...hist }, counts: { ...counts } };
      for (const k of Object.keys(hist)) delete hist[k];
      for (const k of Object.keys(counts)) delete counts[k];
      return result;
    },
  };
}
export const CLIENT_HIST = [
  'frameMs',
  'rttMs',
  'rttDeltaMs',
  'snapshotIntervalMs',
  'correctionDistance',
  'pendingInputs',
];
export const CLIENT_COUNTS = [
  'renderedFrames',
  'longFrames',
  'snapshotCount',
  'snapshotGaps',
  'interpolationUnderruns',
  'corrections',
  'noticeableCorrections',
  'pendingDrops',
  'inputSent',
  'inputBytes',
  'connects',
  'disconnects',
  'probeTimeouts',
];
export function validClientSummary(v) {
  if (
    !v ||
    !Number.isFinite(v.durationMs) ||
    v.durationMs < 1 ||
    v.durationMs > 120000 ||
    !['visible', 'hidden'].includes(v.visibility) ||
    !['periodic', 'visibility', 'phase', 'leave', 'disconnect', 'shutdown', 'resume'].includes(
      v.reason,
    )
  )
    return null;
  const hist = {},
    counts = {};
  for (const [key, h] of Object.entries(v.hist ?? {})) {
    if (
      !CLIENT_HIST.includes(key) ||
      !h ||
      !Number.isSafeInteger(h.count) ||
      h.count < 0 ||
      h.count > 1e6 ||
      !Number.isFinite(h.sum) ||
      h.sum < 0 ||
      h.sum > 1e12 ||
      !Number.isFinite(h.max) ||
      h.max < 0 ||
      h.max > 1e9 ||
      !(h.min === null || (Number.isFinite(h.min) && h.min >= 0 && h.min <= h.max)) ||
      !Array.isArray(h.bins) ||
      h.bins.length !== BOUNDS.length + 1 ||
      !h.bins.every((n) => Number.isSafeInteger(n) && n >= 0) ||
      h.bins.reduce((a, b) => a + b, 0) !== h.count
    )
      return null;
    if (
      h.count > 0 &&
      (h.min === null || h.sum < h.min * h.count - 0.001 || h.sum > h.max * h.count + 0.001)
    )
      return null;
    hist[key] = { count: h.count, sum: h.sum, min: h.min, max: h.max, bins: [...h.bins] };
  }
  for (const [key, n] of Object.entries(v.counts ?? {})) {
    if (!CLIENT_COUNTS.includes(key) || !Number.isSafeInteger(n) || n < 0 || n > 1e9) return null;
    counts[key] = n;
  }
  const viewport = v.viewport;
  if (
    !viewport ||
    ![viewport.width, viewport.height, viewport.dpr].every(
      (n) => Number.isFinite(n) && n > 0 && n <= 20000,
    )
  )
    return null;
  if (
    v.reportedPhase !== undefined &&
    !['menu', 'lobby', 'countdown', 'playing', 'round-result', 'results', 'reconnecting'].includes(
      v.reportedPhase,
    )
  )
    return null;
  return {
    reportedPhase: v.reportedPhase ?? null,
    durationMs: v.durationMs,
    visibility: v.visibility,
    reason: v.reason,
    hist,
    counts,
    viewport: { width: viewport.width, height: viewport.height, dpr: viewport.dpr },
    graphics: { shadows: true, dprCap: 1.5 },
    partial: Boolean(v.partial),
  };
}
