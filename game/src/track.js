// The circuit: a closed Catmull-Rom spline through TRACK_POINTS, sampled into
// a dense polyline with a distance table, so cars can ask "where am I on the
// track" and "how sharp is the corner ahead" in constant time.
import { TRACK_POINTS, TRACK } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centreline: points, heading per point, cumulative
// distance and a curvature estimate (turn rate per metre) per point.
export function buildTrack() {
  const n = TRACK_POINTS.length;
  const per = TRACK.samplesPerSegment;
  const points = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let s = 0; s < per; s += 1) points.push(catmullRom(p0, p1, p2, p3, s / per));
  }
  const count = points.length;
  const dist = new Array(count + 1).fill(0);
  for (let i = 1; i <= count; i += 1) {
    const a = points[i - 1];
    const b = points[i % count];
    dist[i] = dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = dist[count];
  const heading = points.map((_, i) => {
    const a = points[(i - 1 + count) % count];
    const b = points[(i + 1) % count];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  // Curvature: how much the heading turns between neighbours, per metre.
  const curve = points.map((_, i) => {
    const prev = heading[(i - 2 + count) % count];
    const next = heading[(i + 2) % count];
    let turn = next - prev;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    const seg = Math.max(1, dist[Math.min(i + 2, count)] - dist[Math.max(i - 2, 0)]);
    return Math.abs(turn) / seg;
  });
  return { points, dist, length, heading, curve, count };
}

// Nearest centreline sample to (x, y), searching around a previous index so
// a car that moves a little each frame never scans the whole track. The
// window is deliberately tight (a car moves about one sample a frame), so a
// car that cuts across the infield cannot teleport its progress forward.
export function nearestSample(track, x, y, hint) {
  const window = 12;
  let best = hint;
  let bestD = Infinity;
  for (let k = -window; k <= window; k += 1) {
    const i = (((hint + k) % track.count) + track.count) % track.count;
    const p = track.points[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

// Distance along the track from sample a to sample b, going forward.
export function forwardDistance(track, a, b) {
  let d = track.dist[b] - track.dist[a];
  if (d < 0) d += track.length;
  return d;
}

// Point on the centreline a given distance ahead of a sample, plus heading.
export function pointAhead(track, index, ahead) {
  const target = track.dist[index] + ahead;
  const wrapped = ((target % track.length) + track.length) % track.length;
  let lo = 0;
  let hi = track.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.dist[mid] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1) % track.count;
  const j = (i + 1) % track.count;
  const span = track.dist[j] - track.dist[i] || 1;
  const t = Math.min(1, Math.max(0, (wrapped - track.dist[i]) / span));
  return {
    x: track.points[i][0] + (track.points[j][0] - track.points[i][0]) * t,
    y: track.points[i][1] + (track.points[j][1] - track.points[i][1]) * t,
    heading: track.heading[i],
    curve: track.curve[i],
    index: i,
  };
}
