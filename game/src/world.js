// The world a route flies over: seeded terrain, the mail rings, the
// runway, villages, the lighthouse, thermals and storm cells. Built once
// per route from its seed, so the same route is the same valley every time.

import { makeNoise, makeRng } from './rng.js';

/** The ground under the plane: a heightfield with a flat runway at the end. */
export class World {
  constructor(route, difficulty) {
    this.route = route;
    this.difficulty = difficulty;
    this.length = route.length;
    this.rng = makeRng(route.seed);
    this.noise = makeNoise(route.seed * 7 + 13);
    const t = route.terrain;
    this.base = t.base;
    this.hills = t.hills;
    this.rough = t.rough;
    // Runway: flat strip at the far end, its height the terrain there.
    this.runwayX = route.length - 420;
    this.runwayH = this.rawHeight(this.runwayX + 210);
    this.buildRings();
    this.buildVillages();
    this.buildThermals();
    this.buildStorms();
    this.buildClouds();
    this.buildBirds();
  }

  /** Terrain height in metres at world x, before the runway flattening. */
  rawHeight(x) {
    const { base, hills, rough } = this;
    const n = this.noise(x / 1400);
    const n2 = this.noise(x / 520 + 40);
    let h = base + n * hills + n2 * hills * 0.35 * rough;
    // A river valley dips to the water around 38% of the route.
    const riverX = this.length * 0.38;
    const d = Math.abs(x - riverX) / 260;
    if (d < 1) h = h * (0.15 + 0.85 * d * d) + 4 * (1 - d);
    return Math.max(6, h);
  }

  /** Height with the runway shelf flattened at the end of the route. */
  height(x) {
    if (x >= this.runwayX) return this.runwayH;
    const edge = this.runwayX - x;
    if (edge < 260) {
      const f = edge / 260;
      return this.rawHeight(x) * f + this.runwayH * (1 - f);
    }
    return this.rawHeight(x);
  }

  /** Mail rings hung along the route, each above the ground it crosses. */
  buildRings() {
    const rng = this.rng;
    const n = this.route.rings;
    this.rings = [];
    for (let i = 0; i < n; i += 1) {
      const fx = 0.1 + (0.82 * (i + 0.5)) / n;
      const x = this.length * fx;
      const ground = this.height(x);
      const y = ground + 110 + rng() * 150;
      this.rings.push({ x, y, r: 42, taken: false, id: i + 1 });
    }
  }

  /** Villages: clusters of houses with lit windows along the valley floor. */
  buildVillages() {
    const rng = this.rng;
    this.villages = [];
    const spots = [0.18, 0.47, 0.72];
    for (const fx of spots) {
      const cx = this.length * fx;
      const houses = [];
      const count = 3 + Math.floor(rng() * 4);
      for (let i = 0; i < count; i += 1) {
        const hx = cx + (i - count / 2) * 55 + rng() * 20;
        houses.push({ x: hx, w: 26 + rng() * 14, h: 18 + rng() * 12, lit: rng() > 0.3 });
      }
      this.villages.push({ x: cx, houses });
    }
  }

  /** Thermals: rising columns of warm air that lift the plane, marked by
   * drifting motes so the pilot can see them. */
  buildThermals() {
    const rng = this.rng;
    this.thermals = [];
    const count = 5 + Math.floor(rng() * 3);
    for (let i = 0; i < count; i += 1) {
      const x = this.length * (0.08 + rng() * 0.85);
      this.thermals.push({ x, width: 70 + rng() * 50, lift: 14 + rng() * 8, phase: rng() * 6.28 });
    }
  }

  /** Storm cells: dark masses that drift slowly and damage the plane inside. */
  buildStorms() {
    const rng = this.rng;
    this.storms = [];
    for (let i = 0; i < this.difficulty.stormCells; i += 1) {
      const x = this.length * (0.25 + rng() * 0.6);
      this.storms.push({
        x,
        y: 420 + rng() * 120,
        r: 120 + rng() * 50,
        vx: (rng() - 0.5) * 4,
        flash: 0,
      });
    }
  }

  /** Clouds: soft shapes drifting across the sky, three depths for parallax. */
  buildClouds() {
    const rng = this.rng;
    this.clouds = [];
    for (let i = 0; i < 26; i += 1) {
      this.clouds.push({
        x: rng() * (this.length + 1200) - 600,
        y: 480 + rng() * 260,
        s: 60 + rng() * 130,
        depth: 0.25 + rng() * 0.5,
        vx: 2 + rng() * 4,
      });
    }
  }

  /** Birds that cross the sky now and then, for life in the frame. */
  buildBirds() {
    const rng = this.rng;
    this.birds = [];
    for (let i = 0; i < 7; i += 1) {
      this.birds.push({
        x: rng() * this.length,
        y: 320 + rng() * 220,
        vx: 18 + rng() * 14,
        phase: rng() * 6.28,
      });
    }
  }

  /** Wind at world x and time t: base flow plus slow gusts that roll down
   * the valley, stronger on harder difficulties. */
  windAt(x, t) {
    const d = this.difficulty;
    const gust = Math.sin(x / 700 + t * 0.5) * 0.6 + Math.sin(x / 260 - t * 0.9) * 0.4;
    return d.wind + gust * d.gust;
  }

  /** Lift from thermals at (x, y): strongest at the column's heart. */
  thermalAt(x) {
    let lift = 0;
    for (const th of this.thermals) {
      const d = Math.abs(x - th.x) / th.width;
      if (d < 1) lift += th.lift * (1 - d * d);
    }
    return lift;
  }
}
