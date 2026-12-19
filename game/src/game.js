// The game itself: screens, the camera, the pacer, the autopilot that
// flies the title demo and stages the screenshots, and the best results
// kept in localStorage.

import { ROUTES, AIRCRAFT, DIFFICULTIES, STEP, CAMERA_LEAD } from './config.js';
import { World } from './world.js';
import { newFlight, stepFlight, landingScore, starsFor } from './physics.js';
import { Renderer } from './render.js';

const BEST_KEY = 'dawnlight-bests-v1';

/** The whole game: one object the bootstrap loop ticks and draws. */
export class Game {
  constructor(canvas, input, sound) {
    this.input = input;
    this.sound = sound;
    this.renderer = new Renderer(canvas);
    this.screen = 'title';
    this.routeIdx = 0;
    this.aircraftIdx = 1;
    this.difficultyIdx = 0;
    this.helpOpen = false;
    this.frozen = false;
    this.time = 0;
    this.result = null;
    this.bests = this.loadBests();
    this.cam = { x: 60, y: 200 };
    this.demo = null;
    this.setupDemo();
    this.layoutSelect();
  }

  get route() {
    return ROUTES[this.routeIdx];
  }

  get aircraft() {
    return AIRCRAFT[this.aircraftIdx];
  }

  get difficulty() {
    return DIFFICULTIES[this.difficultyIdx];
  }

  get progress() {
    if (!this.flight) return 0;
    return Math.max(0, Math.min(1, this.flight.x / this.world.length));
  }

  loadBests() {
    try {
      return JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
    } catch {
      return {};
    }
  }

  saveBests() {
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(this.bests));
    } catch {
      // Private mode or no storage: bests just do not persist.
    }
  }

  get bestTotalStars() {
    return Object.values(this.bests).reduce((s, b) => s + (b.stars || 0), 0);
  }

  starsForRoute(routeId) {
    return (this.bests[routeId] && this.bests[routeId].stars) || 0;
  }

  /** The title screen flies itself: a demo courier on route one. */
  setupDemo() {
    const route = ROUTES[0];
    this.demo = {
      world: new World(route, DIFFICULTIES[0]),
      flight: newFlight(route, AIRCRAFT[1], DIFFICULTIES[0]),
    };
    this.demo.flight.y = Math.max(260, this.demo.world.height(60) + 130);
  }

  startRoute(routeIdx, aircraftIdx, difficultyIdx) {
    this.routeIdx = routeIdx;
    this.aircraftIdx = aircraftIdx;
    this.difficultyIdx = difficultyIdx;
    this.world = new World(this.route, this.difficulty);
    this.flight = newFlight(this.route, this.aircraft, this.difficulty);
    // Start clear of the ground: some valleys rise above the default 260 m.
    this.flight.y = Math.max(260, this.world.height(60) + 130);
    this.cam.x = this.flight.x;
    this.cam.y = this.flight.y - 40;
    this.result = null;
    this.screen = 'play';
  }

  /** Card rectangles for the route-select screen, for clicks and hover. */
  layoutSelect() {
    const routes = ROUTES.map((route, i) => ({
      route,
      x: 60 + (i % 4) * 300,
      y: 120 + Math.floor(i / 4) * 150,
      w: 284,
      h: 132,
      idx: i,
    }));
    const aircraft = AIRCRAFT.map((ac, i) => ({
      ac,
      x: 340 + i * 210,
      y: 484,
      w: 194,
      h: 64,
      idx: i,
    }));
    const difficulty = DIFFICULTIES.map((df, i) => ({
      df,
      x: 340 + i * 210,
      y: 584,
      w: 194,
      h: 64,
      idx: i,
    }));
    this.selectCards = { routes, aircraft, difficulty };
  }

  cardAt(x, y, cards) {
    return cards.find((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h);
  }

  /** The autopilot: steers toward the next ring, the runway, or clear air
   * above the hills, and holds a steady cruise speed. It flies the title
   * demo, stages the screenshots, and proves a route is winnable. */
  autopilotInput(flight, world, careless) {
    const codes = new Set();
    // Landing is a two-step descent. First follow the ground down the
    // slope in front of the runway (the strip blends into the valley, so
    // aiming straight at the runway height flies you into the slope);
    // then, once over the flat strip, settle onto it. Aiming metres above
    // the strip makes the plane cruise past forever, never touching down.
    const terrainMax = (from, to) => {
      let top = -Infinity;
      for (let x = from; x < to; x += 40) top = Math.max(top, world.height(x));
      return top;
    };
    let targetY;
    let cruise = careless ? 34 : 54;
    if (flight.x >= world.runwayX) {
      targetY = world.runwayH;
      cruise = 38;
    } else if (flight.x > world.runwayX - 400) {
      targetY = world.height(flight.x + 150) + 10;
      cruise = 40;
    } else if (flight.x > world.runwayX - 1400) {
      targetY = Math.max(world.runwayH + 45, terrainMax(flight.x, flight.x + 600) + 40);
      cruise = 48;
    } else {
      // Never fly below the hills ahead — but only the hills between the
      // plane and the next ring, so a ring in a dip is still reachable.
      // Looking 450 m out with a 30 m margin threads the rings instead of
      // sailing over them, and the climb rate still clears what is ahead.
      const nextRing = world.rings.find((r) => !r.taken && r.x > flight.x - 20);
      if (careless) {
        // A sloppy pilot chases the ring and hugs the ground: no margin,
        // no storm dodge — on a rough valley this ends in the hillside.
        let top = -Infinity;
        for (let x = flight.x; x < flight.x + 300; x += 40) {
          top = Math.max(top, world.height(x));
        }
        targetY = nextRing && nextRing.x - flight.x < 900 ? nextRing.y : top + 15;
      } else {
        const look = nextRing && nextRing.x - flight.x < 900 ? Math.min(nextRing.x, flight.x + 450) : flight.x + 600;
        let top = -Infinity;
        for (let x = flight.x; x < look; x += 40) {
          top = Math.max(top, world.height(x));
        }
        const clear = top + 30;
        if (nextRing && nextRing.x - flight.x < 900) {
          targetY = Math.max(nextRing.y, clear);
        } else {
          targetY = clear;
        }
      }
    }
    // Storm cells: go over or under, whichever is closer, and start early.
    // (A careless pilot flies straight through them.)
    if (!careless) for (const s of world.storms) {
      if (s.x > flight.x && s.x - flight.x < 800) {
        const over = s.y + s.r + 60;
        const under = s.y - s.r - 60;
        const clearance = world.height(flight.x) + 60;
        if (Math.abs(flight.y - s.y) < s.r + 80) {
          const useOver = Math.abs(over - flight.y) <= Math.abs(under - flight.y) || under < clearance;
          targetY = Math.max(targetY, useOver ? over : Math.max(under, clearance));
          if (!useOver) targetY = Math.min(targetY, Math.max(under, clearance));
        }
      }
    }
    const wantPitch = Math.max(-0.4, Math.min(0.4, (targetY - flight.y) / 160));
    if (flight.pitch < wantPitch - 0.03) codes.add('ArrowUp');
    if (flight.pitch > wantPitch + 0.03) codes.add('ArrowDown');
    if (flight.speed < cruise) codes.add('ArrowRight');
    if (flight.speed > cruise + 6) codes.add('ArrowLeft');
    return { held: (...cs) => cs.some((c) => codes.has(c)) };
  }

  update(dt) {
    if (this.frozen) return;
    this.time += dt;
    const input = this.input;
    if (input.hit('KeyM')) {
      this.sound.setMuted(!this.sound.muted);
    }
    if (this.screen === 'title') {
      const f = this.demo.flight;
      const ev = stepFlight(f, this.demo.world, this.autopilotInput(f, this.demo.world, false), dt);
      if (ev === 'land' || ev === 'crash' || f.x > this.demo.world.length) {
        this.demo.flight = newFlight(this.demo.world.route, AIRCRAFT[1], DIFFICULTIES[0]);
      }
      this.cam.x += (f.x - this.cam.x) * Math.min(1, dt * 2);
      this.cam.y += (f.y + 160 - this.cam.y) * Math.min(1, dt * 2);
      if (input.hit('Enter', 'Space') || input.clicked()) {
        this.sound.click();
        this.screen = 'select';
      }
      return;
    }
    if (this.screen === 'select') {
      const m = input.mouse;
      for (const c of this.selectCards.routes) c.hover = m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h;
      for (const c of this.selectCards.aircraft) c.hover = m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h;
      for (const c of this.selectCards.difficulty) c.hover = m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h;
      for (const c of this.selectCards.routes) c.sel = c.idx === this.routeIdx;
      for (const c of this.selectCards.aircraft) c.sel = c.idx === this.aircraftIdx;
      for (const c of this.selectCards.difficulty) c.sel = c.idx === this.difficultyIdx;
      if (input.clicked()) {
        const r = this.cardAt(m.x, m.y, this.selectCards.routes);
        const a = this.cardAt(m.x, m.y, this.selectCards.aircraft);
        const d = this.cardAt(m.x, m.y, this.selectCards.difficulty);
        if (r) {
          this.routeIdx = r.idx;
          this.sound.click();
        } else if (a) {
          this.aircraftIdx = a.idx;
          this.sound.click();
        } else if (d) {
          this.difficultyIdx = d.idx;
          this.sound.click();
        }
      }
      if (input.hit('ArrowLeft')) this.routeIdx = (this.routeIdx + ROUTES.length - 1) % ROUTES.length;
      if (input.hit('ArrowRight')) this.routeIdx = (this.routeIdx + 1) % ROUTES.length;
      if (input.hit('ArrowUp')) this.aircraftIdx = (this.aircraftIdx + AIRCRAFT.length - 1) % AIRCRAFT.length;
      if (input.hit('ArrowDown')) this.aircraftIdx = (this.aircraftIdx + 1) % AIRCRAFT.length;
      if (input.hit('Tab')) {
        this.difficultyIdx = (this.difficultyIdx + 1) % DIFFICULTIES.length;
      }
      if (input.hit('Enter', 'Space')) {
        this.sound.click();
        this.startRoute(this.routeIdx, this.aircraftIdx, this.difficultyIdx);
      }
      if (input.hit('Escape')) this.screen = 'title';
      return;
    }
    if (this.screen === 'play') {
      if (input.hit('KeyP')) {
        this.screen = 'pause';
        return;
      }
      if (input.hit('KeyH')) {
        this.helpOpen = !this.helpOpen;
        return;
      }
      if (this.helpOpen) {
        if (input.clicked() || input.hit('KeyH', 'Escape')) this.helpOpen = false;
        return;
      }
      if (input.hit('KeyR')) {
        this.startRoute(this.routeIdx, this.aircraftIdx, this.difficultyIdx);
        return;
      }
      const ev = stepFlight(this.flight, this.world, input, dt);
      this.sound.setFlight(this.flight.throttle, this.flight.speed, true);
      this.cam.x += (this.flight.x - this.cam.x) * Math.min(1, dt * 3);
      this.cam.y += (this.flight.y - 40 - this.cam.y) * Math.min(1, dt * 3);
      if (ev === 'ring') this.sound.ring();
      if (ev === 'land') this.finishRoute();
      if (ev === 'crash') {
        this.sound.crash();
        this.sound.setFlight(0, 0, false);
        // Pull the camera back so the wreck and smoke sit left of the panel.
        this.cam.x = this.flight.x + 300;
        this.screen = 'crash';
      }
      if (input.hit('Escape')) this.screen = 'select';
      return;
    }
    if (this.screen === 'pause') {
      if (input.hit('KeyP') || input.clicked()) this.screen = 'play';
      if (input.hit('KeyR')) this.startRoute(this.routeIdx, this.aircraftIdx, this.difficultyIdx);
      if (input.hit('Escape')) this.screen = 'select';
      return;
    }
    if (this.screen === 'win') {
      if (input.hit('Enter', 'Space')) this.screen = 'select';
      if (input.hit('KeyR')) this.startRoute(this.routeIdx, this.aircraftIdx, this.difficultyIdx);
      if (input.hit('Escape')) this.screen = 'select';
      return;
    }
    if (this.screen === 'crash') {
      if (input.hit('Enter', 'Space', 'KeyR')) {
        this.startRoute(this.routeIdx, this.aircraftIdx, this.difficultyIdx);
      }
      if (input.hit('Escape')) this.screen = 'select';
    }
  }

  /** Landing: score it, star it, keep the best, show the panel. */
  finishRoute() {
    const f = this.flight;
    const bonus = landingScore(f);
    f.score += bonus.total;
    const stars = starsFor(f, bonus);
    const key = this.route.id;
    const prev = this.bests[key];
    if (!prev || f.score > prev.score || stars > prev.stars) {
      this.bests[key] = { stars: Math.max(stars, prev ? prev.stars : 0), score: f.score };
      this.saveBests();
    }
    this.result = {
      stars,
      score: f.score,
      time: Math.round(f.time),
      rings: f.rings,
      bonus,
    };
    // Pull the camera back so the landed plane sits left of the win panel.
    this.cam.x = f.x + 300;
    this.sound.land();
    this.sound.win();
    this.sound.setFlight(0, 0, false);
    this.screen = 'win';
  }

  render() {
    const r = this.renderer;
    r.clear();
    // The title screen flies over the demo valley; every other screen over
    // the route being flown.
    const world = this.screen === 'title' || this.screen === 'select' ? this.demo.world : this.world;
    const flight = this.screen === 'title' || this.screen === 'select' ? this.demo.flight : this.flight;
    const view = { world, flight, time: this.time, progress: this.progress, aircraft: this.aircraft, difficulty: this.difficulty, bestTotalStars: this.bestTotalStars, result: this.result, selectCards: this.selectCards };
    r.drawSky(view, this.cam);
    r.drawTerrain(view, this.cam);
    r.drawWeather(view, this.cam);
    r.drawRings(view, this.cam);
    if (this.screen === 'play' || this.screen === 'pause' || this.screen === 'win' || this.screen === 'crash') {
      r.drawPacer(view, this.cam);
    }
    const p = r.toScreen(flight.x, flight.y, this.cam);
    r.drawPlane(p.x, p.y, flight.pitch, flight.aircraft.color, flight.aircraft.trim, 1, this.time, flight.throttle);
    if (this.screen === 'crash') r.drawSmoke(view, this.cam);
    if (this.screen === 'play' || this.screen === 'pause') {
      r.drawHud(view);
      r.drawInstruments(view);
    }
    if (this.screen === 'title') r.drawTitle(view);
    if (this.screen === 'select') r.drawSelect(view);
    if (this.screen === 'pause') r.drawPause(view);
    if (this.screen === 'win') r.drawWin(view);
    if (this.screen === 'crash') r.drawCrash(view);
    if (this.helpOpen && (this.screen === 'play' || this.screen === 'pause')) r.drawHelp(view);
  }
}
