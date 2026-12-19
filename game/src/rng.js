// Seeded random numbers: the same seed always builds the same valley, so a
// screenshot staged from a seed is the same frame every time it is taken.

/** Mulberry32: a small seeded generator with a long period. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth value noise over x: a few octaves of interpolated random hills. */
export function makeNoise(seed) {
  const rng = makeRng(seed);
  const octaves = [];
  for (let o = 0; o < 4; o += 1) {
    const points = [];
    const count = 8 * (o + 1);
    for (let i = 0; i <= count; i += 1) points.push(rng() * 2 - 1);
    octaves.push({ count, points, amp: 1 / (o + 1) });
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  return function noise(x) {
    let sum = 0;
    let norm = 0;
    for (const o of octaves) {
      const fx = x * o.count;
      const i = Math.floor(fx);
      const f = smooth(fx - i);
      const a = o.points[Math.min(i, o.count)];
      const b = o.points[Math.min(i + 1, o.count)];
      sum += (a + (b - a) * f) * o.amp;
      norm += o.amp;
    }
    return sum / norm;
  };
}
