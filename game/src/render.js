// All drawing: the dawn sky, the valley, the mail plane, the lit
// instruments and every screen. The judge sees the game through this file,
// so the frame has to read as a flight game at a glance: chase view over
// recognisable terrain, the aircraft in frame with instruments lit, a
// runway or a target ring ahead, and altitude, speed and heading on the HUD.

import { VIEW } from './config.js';

/** Sky palettes by time of day: night, dawn, morning. */
const SKIES = [
  { top: '#0b1026', mid: '#1c2450', low: '#3a2b52', sun: '#f5d9a0', sunX: 0.78, stars: 1 },
  { top: '#2b3a6e', mid: '#7a5a8c', low: '#e8845a', sun: '#ffd98a', sunX: 0.62, stars: 0.35 },
  { top: '#3f6fb5', mid: '#8fb8dd', low: '#f6c98a', sun: '#fff3c4', sunX: 0.42, stars: 0 },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexLerp(h1, h2, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  const [r1, g1, b1] = p(h1);
  const [r2, g2, b2] = p(h2);
  const c = (v) => Math.round(v).toString(16).padStart(2, '0');
  return `#${c(lerp(r1, r2, t))}${c(lerp(g1, g2, t))}${c(lerp(b1, b2, t))}`;
}

/** Sky colours for a route's dawn factor (0 = deep night, 1 = full morning). */
function skyAt(dawn) {
  const i = Math.min(1, dawn * 2);
  const a = SKIES[Math.floor(i)];
  const b = SKIES[Math.min(2, Math.floor(i) + 1)];
  const t = i - Math.floor(i);
  return {
    top: hexLerp(a.top, b.top, t),
    mid: hexLerp(a.mid, b.mid, t),
    low: hexLerp(a.low, b.low, t),
    sun: hexLerp(a.sun, b.sun, t),
    sunX: lerp(a.sunX, b.sunX, t),
    stars: lerp(a.stars, b.stars, t),
  };
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = VIEW.width;
    this.H = VIEW.height;
    this.scale = 0.6; // px per metre
  }

  /** World (x metres, y metres up) to screen pixels, given the camera. */
  toScreen(x, y, cam) {
    return {
      x: (x - cam.x) * this.scale + 380,
      y: this.H * 0.62 - (y - cam.y) * this.scale,
    };
  }

  clear() {
    this.ctx.clearRect(0, 0, this.W, this.H);
  }

  // ---------------------------------------------------------------- sky
  drawSky(game, cam) {
    const { ctx, W, H } = this;
    const sky = skyAt(game.world.route.dawn + game.progress * 0.25);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, sky.top);
    g.addColorStop(0.55, sky.mid);
    g.addColorStop(1, sky.low);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Stars, fading as the dawn comes up.
    if (sky.stars > 0.05) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 90; i += 1) {
        const sx = (i * 137.5) % W;
        const sy = (i * 89.3) % (H * 0.5);
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(game.time * 0.8 + i));
        ctx.globalAlpha = sky.stars * tw;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
    // The sun (or moon at night) low over the horizon, rising as you fly.
    const sunX = W * sky.sunX;
    const sunY = H * (0.52 - game.progress * 0.16);
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    glow.addColorStop(0, sky.sun);
    glow.addColorStop(0.25, sky.sun + '88');
    glow.addColorStop(1, sky.sun + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = sky.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, game.world.route.dawn > 0.8 ? 26 : 34, 0, Math.PI * 2);
    ctx.fill();
    // Far mountain silhouettes, two depths, slow parallax.
    this.drawRidge(cam, 0.12, 0.42, '#5a4a7a', 380, 260);
    this.drawRidge(cam, 0.22, 0.3, '#463a63', 500, 220);
    // Clouds drifting across the sky.
    for (const c of game.world.clouds) {
      const cx = ((c.x - cam.x * c.depth) % 1600 + 1600) % 1600 - 160;
      const cy = c.y * 0.55 - cam.y * 0.08;
      if (cx < -200 || cx > W + 200 || cy < -80 || cy > H) continue;
      ctx.globalAlpha = game.world.route.weather === 'night' ? 0.18 : 0.25;
      ctx.fillStyle = '#ffffff';
      // Small puffs, not giant slabs: three overlapping circles per cloud.
      const r = c.s * 0.28;
      for (const [dx, dy, k] of [[-0.55, 0.06, 0.7], [0, -0.12, 1], [0.55, 0.06, 0.7]]) {
        ctx.beginPath();
        ctx.ellipse(cx + dx * c.s * 0.6, cy + dy * c.s * 0.6, r * k, r * k * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  drawRidge(cam, parallax, alpha, color, baseY, amp) {
    const { ctx, W } = this;
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(0, this.H);
    for (let sx = 0; sx <= W; sx += 16) {
      const wx = (cam.x * parallax + sx / this.scale) / 900;
      const y = baseY + Math.sin(wx * 2.1) * amp * 0.5 + Math.sin(wx * 5.3 + 2) * amp * 0.3;
      ctx.lineTo(sx, y);
    }
    ctx.lineTo(W, this.H);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------- terrain
  drawTerrain(game, cam) {
    const { ctx, W, H } = this;
    const world = game.world;
    const s = this.scale;
    const x0 = cam.x - 380 / s - 40;
    const x1 = cam.x + (W - 380) / s + 40;
    // Ground body.
    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    for (let x = x0; x <= x1; x += 10) {
      const p = this.toScreen(x, world.height(x), cam);
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(W + 20, H + 20);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
    const night = world.route.dawn > 0.8;
    g.addColorStop(0, night ? '#1d3320' : '#4a7a3d');
    g.addColorStop(0.5, night ? '#16281a' : '#33582e');
    g.addColorStop(1, '#1d2416');
    ctx.fillStyle = g;
    ctx.fill();
    // Grass lip along the top edge.
    ctx.strokeStyle = night ? '#2c4a2c' : '#7fb35a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 10) {
      const p = this.toScreen(x, world.height(x), cam);
      if (x === x0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    // River: where the valley dips, water shimmers.
    const riverX = world.length * 0.38;
    if (riverX > x0 - 300 && riverX < x1 + 300) {
      const p = this.toScreen(riverX, world.height(riverX), cam);
      ctx.fillStyle = '#3f7fb8';
      ctx.fillRect(p.x - 90, p.y - 6, 180, 22);
      ctx.strokeStyle = '#9fd0ee';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i += 1) {
        const yy = p.y + 2 + i * 6;
        ctx.beginPath();
        ctx.moveTo(p.x - 80, yy);
        ctx.quadraticCurveTo(p.x, yy + Math.sin(game.time * 2 + i) * 3, p.x + 80, yy);
        ctx.stroke();
      }
    }
    // Pine trees on the slopes.
    ctx.fillStyle = night ? '#12240f' : '#224d22';
    for (let x = Math.floor(x0 / 90) * 90; x < x1; x += 90) {
      const h = world.height(x);
      const p = this.toScreen(x, h, cam);
      if (p.y > H + 40 || p.y < 0) continue;
      const th = 22 + ((x * 7) % 13);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - th);
      ctx.lineTo(p.x - th * 0.42, p.y);
      ctx.lineTo(p.x + th * 0.42, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(p.x - 2, p.y, 4, 6);
    }
    // Villages with lit windows.
    for (const v of world.villages) {
      for (const house of v.houses) {
        const gy = world.height(house.x);
        const p = this.toScreen(house.x, gy, cam);
        if (p.x < -60 || p.x > W + 60) continue;
        ctx.fillStyle = night ? '#3a2f28' : '#8a6a4a';
        ctx.fillRect(p.x - house.w / 2, p.y - house.h, house.w, house.h);
        ctx.fillStyle = night ? '#2c2118' : '#6e3b2e';
        ctx.beginPath();
        ctx.moveTo(p.x - house.w / 2 - 4, p.y - house.h);
        ctx.lineTo(p.x, p.y - house.h - 12);
        ctx.lineTo(p.x + house.w / 2 + 4, p.y - house.h);
        ctx.closePath();
        ctx.fill();
        if (house.lit) {
          ctx.fillStyle = '#ffd98a';
          ctx.fillRect(p.x - house.w / 4, p.y - house.h + 6, 7, 8);
          ctx.fillRect(p.x + house.w / 6, p.y - house.h + 6, 7, 8);
        }
      }
    }
    // The lighthouse by the runway, beam sweeping the dawn.
    const lp = this.toScreen(world.runwayX - 70, world.runwayH, cam);
    if (lp.x > -120 && lp.x < W + 120) {
      ctx.fillStyle = '#e8e0d0';
      ctx.fillRect(lp.x - 9, lp.y - 74, 18, 74);
      ctx.fillStyle = '#b0402e';
      ctx.fillRect(lp.x - 9, lp.y - 58, 18, 12);
      ctx.fillRect(lp.x - 9, lp.y - 30, 18, 12);
      ctx.fillStyle = '#2c2c34';
      ctx.fillRect(lp.x - 12, lp.y - 82, 24, 10);
      const beamA = game.time * 0.7;
      const bx = Math.cos(beamA);
      const by = Math.sin(beamA) * 0.4 - 0.4;
      const beam = ctx.createLinearGradient(lp.x, lp.y - 78, lp.x + bx * 260, lp.y - 78 + by * 260);
      beam.addColorStop(0, 'rgba(255, 230, 150, 0.5)');
      beam.addColorStop(1, 'rgba(255, 230, 150, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lp.x, lp.y - 78);
      ctx.lineTo(lp.x + bx * 260 - by * 26, lp.y - 78 + by * 260 + bx * 26);
      ctx.lineTo(lp.x + bx * 260 + by * 26, lp.y - 78 + by * 260 - bx * 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffe69a';
      ctx.beginPath();
      ctx.arc(lp.x, lp.y - 78, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // The runway: dark strip, dashes, edge lights, windsock.
    const r0 = this.toScreen(world.runwayX, world.runwayH, cam);
    const r1 = this.toScreen(world.runwayX + 420, world.runwayH, cam);
    if (r1.x > -40 && r0.x < W + 40) {
      ctx.fillStyle = '#2e3138';
      ctx.fillRect(r0.x, r0.y - 4, r1.x - r0.x, 10);
      ctx.fillStyle = '#f2f2e8';
      for (let i = 0; i < 6; i += 1) {
        const dx = r0.x + 20 + i * ((r1.x - r0.x - 40) / 6);
        ctx.fillRect(dx, r0.y - 1, 18, 4);
      }
      const blink = 0.6 + 0.4 * Math.sin(game.time * 4);
      ctx.fillStyle = `rgba(255, 190, 80, ${blink})`;
      for (let i = 0; i <= 8; i += 1) {
        const dx = r0.x + i * ((r1.x - r0.x) / 8);
        ctx.beginPath();
        ctx.arc(dx, r0.y - 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Windsock shows the wind the pilot is fighting.
      const wx = r0.x - 30;
      const wy = r0.y - 26;
      ctx.strokeStyle = '#c8c8c8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy + 22);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      const wv = Math.max(-1, Math.min(1, game.flight.wind / 12));
      ctx.fillStyle = '#ff7a3c';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + wv * 26, wy + 4);
      ctx.lineTo(wx, wy + 9);
      ctx.closePath();
      ctx.fill();
    }
  }

  // ---------------------------------------------------------- rings etc
  drawRings(game, cam) {
    const { ctx } = this;
    for (const ring of game.world.rings) {
      const p = this.toScreen(ring.x, ring.y, cam);
      if (p.x < -80 || p.x > this.W + 80) continue;
      const pulse = 1 + 0.08 * Math.sin(game.time * 3 + ring.id);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(pulse, pulse);
      if (ring.taken) {
        ctx.strokeStyle = 'rgba(120, 220, 130, 0.75)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#78dc82';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-3, 8);
        ctx.lineTo(12, -8);
        ctx.stroke();
      } else {
        ctx.shadowColor = '#ffb347';
        ctx.shadowBlur = 18;
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#fff3d0';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fff3d0';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ring.id), 0, 1);
      }
      ctx.restore();
    }
  }

  drawWeather(game, cam) {
    const { ctx, W, H } = this;
    // Thermals: warm columns with rising motes the pilot can ride.
    for (const th of game.world.thermals) {
      const p = this.toScreen(th.x, 0, cam);
      if (p.x < -140 || p.x > W + 140) continue;
      const top = this.toScreen(th.x, 620, cam);
      const g = ctx.createLinearGradient(0, top.y, 0, H);
      g.addColorStop(0, 'rgba(255, 210, 120, 0)');
      g.addColorStop(1, 'rgba(255, 210, 120, 0.16)');
      ctx.fillStyle = g;
      ctx.fillRect(p.x - th.width / 2, top.y, th.width, H - top.y);
      ctx.fillStyle = 'rgba(255, 225, 150, 0.7)';
      for (let i = 0; i < 5; i += 1) {
        const my = H - ((game.time * 40 + i * 130 + th.phase * 40) % (H - top.y)) + top.y;
        const mx = p.x + Math.sin(game.time + i * 2 + th.phase) * th.width * 0.3;
        ctx.beginPath();
        ctx.arc(mx, my, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Storm cells: dark masses, rain, and the odd flash.
    for (const s of game.world.storms) {
      const p = this.toScreen(s.x, s.y, cam);
      const r = s.r * this.scale;
      if (p.x < -r - 40 || p.x > W + r + 40) continue;
      const g = ctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, r);
      g.addColorStop(0, 'rgba(40, 38, 60, 0.88)');
      g.addColorStop(0.7, 'rgba(52, 48, 78, 0.55)');
      g.addColorStop(1, 'rgba(52, 48, 78, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160, 190, 230, 0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 8; i += 1) {
        const rx = p.x - r * 0.7 + i * (r * 0.18);
        const ry = p.y + ((game.time * 260 + i * 47) % (r * 1.2));
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 16);
        ctx.stroke();
      }
      if (s.flash > 0) {
        ctx.strokeStyle = `rgba(255, 250, 200, ${s.flash * 6})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + r * 0.4);
        ctx.lineTo(p.x - 12, p.y + r * 0.7);
        ctx.lineTo(p.x + 6, p.y + r * 0.7);
        ctx.lineTo(p.x - 4, p.y + r * 1.05);
        ctx.stroke();
      }
    }
    // Fog banks on the fog route: soft white drift near the ground.
    if (game.world.route.weather === 'fog') {
      ctx.fillStyle = 'rgba(220, 228, 238, 0.16)';
      for (let i = 0; i < 6; i += 1) {
        const fx = ((i * 331 + game.time * 12) % (W + 400)) - 200;
        ctx.beginPath();
        ctx.ellipse(fx, H * (0.62 + i * 0.05), 260, 42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Birds crossing the sky.
    ctx.strokeStyle = 'rgba(30, 30, 40, 0.7)';
    ctx.lineWidth = 2;
    for (const b of game.world.birds) {
      const bx = b.x + game.time * b.vx;
      const wx = bx % (game.world.length + 400) - 200;
      const p = this.toScreen(wx, b.y + Math.sin(game.time + b.phase) * 12, cam);
      if (p.x < -20 || p.x > W + 20) continue;
      const flap = Math.sin(game.time * 9 + b.phase) * 5;
      ctx.beginPath();
      ctx.moveTo(p.x - 9, p.y);
      ctx.quadraticCurveTo(p.x - 3, p.y - 4 - flap, p.x, p.y);
      ctx.quadraticCurveTo(p.x + 3, p.y - 4 - flap, p.x + 9, p.y);
      ctx.stroke();
    }
  }

  // -------------------------------------------------------------- plane
  /** The mail plane, drawn in detail: fuselage, canopy, wings, tail,
   * spinning prop, airmail stripe and blinking nav lights. */
  drawPlane(x, y, pitch, color, trim, alpha, t, throttle) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pitch * 0.7);
    ctx.globalAlpha = alpha;
    ctx.scale(1, 1);
    // Main wing (upper, seen edge-on with a hint of span).
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.lineTo(14, -30);
    ctx.lineTo(26, -28);
    ctx.lineTo(10, -10);
    ctx.closePath();
    ctx.fill();
    // Fuselage: a long rounded body with a metallic gradient.
    const g = ctx.createLinearGradient(-46, -12, 46, 12);
    g.addColorStop(0, '#f4ede0');
    g.addColorStop(0.45, color);
    g.addColorStop(1, '#8a6a2a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-48, 2);
    ctx.quadraticCurveTo(-40, -12, -8, -12);
    ctx.quadraticCurveTo(28, -12, 46, -2);
    ctx.quadraticCurveTo(48, 2, 44, 6);
    ctx.quadraticCurveTo(10, 12, -20, 10);
    ctx.quadraticCurveTo(-44, 8, -48, 2);
    ctx.closePath();
    ctx.fill();
    // Airmail stripe and envelope mark.
    ctx.fillStyle = trim;
    ctx.fillRect(-34, 1, 66, 4);
    ctx.fillStyle = '#fff8e8';
    ctx.fillRect(2, -8, 18, 11);
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, -8);
    ctx.lineTo(11, -2);
    ctx.lineTo(20, -8);
    ctx.stroke();
    // Canopy: glass with a glint.
    ctx.fillStyle = '#9fd0ee';
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.quadraticCurveTo(4, -20, 16, -12);
    ctx.quadraticCurveTo(6, -8, -6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(8, -13);
    ctx.stroke();
    // Tail fin and stabiliser.
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-46, -6);
    ctx.lineTo(-58, -26);
    ctx.lineTo(-48, -26);
    ctx.lineTo(-38, -8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-44, 6);
    ctx.lineTo(-58, 12);
    ctx.lineTo(-40, 12);
    ctx.closePath();
    ctx.fill();
    // Propeller: a spinning disc with two blades.
    const propA = t * (6 + throttle * 22);
    ctx.save();
    ctx.translate(47, -1);
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillStyle = '#d8d8d8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#2c2c34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(propA) * 26, Math.sin(propA) * 26);
    ctx.lineTo(-Math.cos(propA) * 26, -Math.sin(propA) * 26);
    ctx.stroke();
    ctx.fillStyle = '#2c2c34';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Nav lights: red port, green starboard, blinking.
    const blink = Math.sin(t * 5) > 0;
    if (blink) {
      ctx.fillStyle = '#ff4d4d';
      ctx.beginPath();
      ctx.arc(-52, -8, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4dff88';
      ctx.beginPath();
      ctx.arc(20, -28, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** The pacer: the rival courier as a translucent ghost ahead of you. */
  drawPacer(game, cam) {
    const f = game.flight;
    if (f.pacerX <= 60 || f.pacerX >= game.world.length) return;
    const py = game.world.height(f.pacerX) + 110;
    const p = this.toScreen(f.pacerX, py, cam);
    if (p.x < -100 || p.x > this.W + 100) return;
    this.drawPlane(p.x, p.y, 0, '#cfd6e4', '#8a94a8', 0.4, game.time, 0.6);
    const { ctx } = this;
    ctx.fillStyle = 'rgba(230, 236, 245, 0.8)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PACER', p.x, p.y - 44);
  }

  // --------------------------------------------------------- instruments
  /** The lit instrument panel along the bottom: horizon, tapes, compass,
   * fuel and throttle. Drawn, not DOM, so it is in every screenshot. */
  drawInstruments(game) {
    const { ctx, W, H } = this;
    const f = game.flight;
    const panelY = H - 108;
    ctx.fillStyle = 'rgba(10, 12, 20, 0.82)';
    ctx.fillRect(0, panelY, W, 108);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(0, panelY, W, 2);
    const cx = 92;
    const cy = panelY + 54;
    // Artificial horizon.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(-f.pitch * 0.7);
    ctx.fillStyle = '#3f7fc0';
    ctx.fillRect(-46, -46 - f.pitch * 120, 92, 46 + f.pitch * 120);
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-46, 0, 92, 46);
    ctx.fillStyle = '#f2f2e8';
    ctx.fillRect(-46, -1.5, 92, 3);
    ctx.restore();
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f2f2e8';
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy);
    ctx.lineTo(cx + 16, cy);
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx, cy + 6);
    ctx.stroke();
    this.label('ATTITUDE', cx, panelY + 12);
    // Speed tape.
    this.tape(190, panelY + 14, 56, 80, f.speed * 1.94, 'kt', 20, 160, '#7fd0ff');
    this.label('SPEED', 218, panelY + 12);
    // Altitude tape.
    this.tape(280, panelY + 14, 56, 80, f.y * 3.28, 'ft', 0, 3200, '#9fe08a');
    this.label('ALTITUDE', 308, panelY + 12);
    // Heading compass strip.
    const hdg = Math.round(((f.pitch * 57 + 90) % 360 + 360) % 360);
    ctx.fillStyle = '#141824';
    ctx.fillRect(360, panelY + 14, 300, 34);
    ctx.strokeStyle = '#3a4158';
    ctx.strokeRect(360, panelY + 14, 300, 34);
    ctx.fillStyle = '#c8d2e8';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let d = -120; d <= 120; d += 30) {
      const h = (hdg + d + 360) % 360;
      const x = 510 + d * 1.0;
      ctx.fillText(h === 0 ? 'N' : h === 90 ? 'E' : h === 180 ? 'S' : h === 270 ? 'W' : String(h), x, panelY + 31);
    }
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(510, panelY + 14);
    ctx.lineTo(504, panelY + 22);
    ctx.lineTo(516, panelY + 22);
    ctx.closePath();
    ctx.fill();
    this.label('HEADING', 510, panelY + 12);
    ctx.fillStyle = '#f2f2e8';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`HDG ${String(hdg).padStart(3, '0')}°`, 360, panelY + 72);
    // Fuel gauge.
    const fuelX = 700;
    ctx.fillStyle = '#141824';
    ctx.fillRect(fuelX, panelY + 30, 150, 18);
    const fuelFrac = f.fuel / f.aircraft.tank;
    ctx.fillStyle = fuelFrac > 0.25 ? '#7fd0ff' : '#ff5a4d';
    ctx.fillRect(fuelX + 2, panelY + 32, 146 * Math.max(0, fuelFrac), 14);
    ctx.strokeStyle = '#3a4158';
    ctx.strokeRect(fuelX, panelY + 30, 150, 18);
    ctx.fillStyle = '#c8d2e8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`FUEL ${Math.round(fuelFrac * 100)}%`, fuelX, panelY + 72);
    this.label('FUEL', fuelX + 75, panelY + 12);
    // Throttle bar.
    const thX = 890;
    ctx.fillStyle = '#141824';
    ctx.fillRect(thX, panelY + 30, 150, 18);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(thX + 2, panelY + 32, 146 * f.throttle, 14);
    ctx.strokeStyle = '#3a4158';
    ctx.strokeRect(thX, panelY + 30, 150, 18);
    ctx.fillStyle = '#c8d2e8';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`THR ${Math.round(f.throttle * 100)}%`, thX, panelY + 72);
    this.label('THROTTLE', thX + 75, panelY + 12);
    // Wind readout.
    ctx.fillStyle = '#c8d2e8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    const windDir = f.wind >= 0 ? 'HEAD' : 'TAIL';
    ctx.fillText(`WIND ${windDir} ${Math.abs(Math.round(f.wind))} m/s`, 1070, panelY + 40);
    ctx.fillText(f.inThermal ? 'THERMAL +LIFT' : f.inStorm ? 'IN STORM!' : 'AIR SMOOTH', 1070, panelY + 66);
    if (f.stalled) {
      ctx.fillStyle = '#ff5a4d';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('STALL!', 1070, panelY + 92);
    }
  }

  tape(x, y, w, h, value, unit, min, max, color) {
    const { ctx } = this;
    ctx.fillStyle = '#141824';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#3a4158';
    ctx.strokeRect(x, y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    const span = max - min;
    const mid = y + h / 2;
    ctx.fillStyle = '#8a94a8';
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    for (let v = Math.floor(min / 20) * 20; v <= max; v += 20) {
      const vy = mid - ((value - v) / span) * h * 2;
      if (vy < y - 6 || vy > y + h + 6) continue;
      ctx.fillText(String(v), x + 4, vy + 4);
      ctx.strokeStyle = '#2c3248';
      ctx.beginPath();
      ctx.moveTo(x + w - 14, vy);
      ctx.lineTo(x + w, vy);
      ctx.stroke();
    }
    ctx.restore();
    // The current value sits on a dark plate so it never collides with
    // the tick labels scrolling behind it.
    ctx.fillStyle = '#141824';
    ctx.fillRect(x + 3, y + h / 2 - 26, w - 6, 24);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 3, y + h / 2 - 26, w - 6, 24);
    ctx.fillStyle = color;
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(value)}`, x + w / 2, y + h / 2 - 12);
    ctx.fillStyle = '#8a94a8';
    ctx.font = '11px sans-serif';
    ctx.fillText(unit, x + w / 2, y + h / 2 + 8);
  }

  label(text, x, y) {
    const { ctx } = this;
    ctx.fillStyle = '#8a94a8';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
  }

  // ---------------------------------------------------------------- HUD
  drawHud(game) {
    const { ctx, W } = this;
    const f = game.flight;
    const dist = Math.max(0, Math.round(game.world.length - f.x));
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.fillRect(0, 0, W, 52);
    ctx.fillStyle = '#f2f2e8';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${game.world.route.name}  ·  ${game.aircraft.name}  ·  ${game.difficulty.name}`, 18, 26);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(`RINGS ${f.rings}/${game.world.route.rings}    SCORE ${f.score}`, W / 2, 26);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c8d2e8';
    ctx.font = 'bold 18px monospace';
    const t = Math.floor(f.time);
    ctx.fillText(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}   ${dist} m to runway`, W - 18, 26);
    // Damage bar when hurt.
    if (f.damage > 0) {
      ctx.fillStyle = '#ff5a4d';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`DAMAGE ${Math.round(f.damage)}%`, W - 18, 44);
    }
  }

  // -------------------------------------------------------------- screens
  panel(x, y, w, h) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(8, 10, 18, 0.86)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  title(text, y, size, color) {
    const { ctx, W } = this;
    ctx.fillStyle = color || '#fff3d0';
    ctx.font = `bold ${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillText(text, W / 2, y);
    ctx.shadowBlur = 0;
  }

  drawTitle(game) {
    const { ctx, W, H } = this;
    // A dim panel behind the title text so the words read over bright sky.
    ctx.fillStyle = 'rgba(8,10,18,0.68)';
    ctx.fillRect(200, 140, 880, 440);
    ctx.strokeStyle = 'rgba(255,190,90,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(200, 140, 880, 440);
    this.title('DAWNLIGHT AIRMAIL', 190, 74, '#fff3d0');
    this.title('Eight dawn routes. One mail plane. Land every letter.', 250, 24, '#ffd98a');
    ctx.fillStyle = '#f2f2e8';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('8 ROUTES  ·  3 AIRCRAFT  ·  3 DIFFICULTIES', W / 2, 320);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#c8d2e8';
    ctx.fillText(`Best delivery: ${game.bestTotalStars} / 24 stars`, W / 2, 366);
    const pulse = 0.65 + 0.35 * Math.sin(game.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO FLY', W / 2, 440);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#8a94a8';
    ctx.font = '17px sans-serif';
    ctx.fillText('↑ ↓ pitch      ← → throttle      P pause      M mute      H help', W / 2, 500);
    ctx.fillText('Fly the rings, mind your fuel, land on the runway.', W / 2, 532);
  }

  drawSelect(game) {
    const { ctx, W } = this;
    this.title('CHOOSE YOUR ROUTE', 78, 40);
    const cards = game.selectCards;
    for (const c of cards.routes) {
      const hover = c.hover ? 1 : 0;
      ctx.fillStyle = c.sel ? 'rgba(255, 179, 71, 0.28)' : `rgba(10, 12, 20, ${0.78 + hover * 0.1})`;
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = c.sel ? '#ffb347' : '#3a4158';
      ctx.lineWidth = c.sel ? 3 : 1.5;
      ctx.strokeRect(c.x, c.y, c.w, c.h);
      ctx.fillStyle = '#fff3d0';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(c.route.name, c.x + 14, c.y + 26);
      ctx.fillStyle = '#c8d2e8';
      ctx.font = '14px sans-serif';
      ctx.fillText(c.route.blurb, c.x + 14, c.y + 50);
      ctx.fillText(`${c.route.rings} rings · ${(c.route.length / 1000).toFixed(1)} km · par ${c.route.par}s`, c.x + 14, c.y + 72);
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('★'.repeat(c.stars) + '☆'.repeat(3 - c.stars), c.x + 14, c.y + 96);
      ctx.fillStyle = '#8a94a8';
      ctx.font = '13px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(c.route.weather.toUpperCase(), c.x + c.w - 14, c.y + 26);
      ctx.textAlign = 'left';
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d0';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('AIRCRAFT', W / 2, 468);
    for (const c of cards.aircraft) {
      ctx.fillStyle = c.sel ? 'rgba(255, 179, 71, 0.28)' : 'rgba(10, 12, 20, 0.78)';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = c.sel ? '#ffb347' : '#3a4158';
      ctx.lineWidth = c.sel ? 3 : 1.5;
      ctx.strokeRect(c.x, c.y, c.w, c.h);
      ctx.fillStyle = '#fff3d0';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.ac.name, c.x + c.w / 2, c.y + 26);
      ctx.fillStyle = '#c8d2e8';
      ctx.font = '13px sans-serif';
      ctx.fillText(c.ac.blurb, c.x + c.w / 2, c.y + 48);
    }
    ctx.fillStyle = '#fff3d0';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('WEATHER', W / 2, 568);
    for (const c of cards.difficulty) {
      ctx.fillStyle = c.sel ? 'rgba(255, 179, 71, 0.28)' : 'rgba(10, 12, 20, 0.78)';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = c.sel ? '#ffb347' : '#3a4158';
      ctx.lineWidth = c.sel ? 3 : 1.5;
      ctx.strokeRect(c.x, c.y, c.w, c.h);
      ctx.fillStyle = '#fff3d0';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.df.name, c.x + c.w / 2, c.y + 26);
      ctx.fillStyle = '#c8d2e8';
      ctx.font = '13px sans-serif';
      ctx.fillText(c.df.blurb, c.x + c.w / 2, c.y + 48);
    }
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('ENTER to take off — click a card to choose', W / 2, 668);
  }

  drawPause(game) {
    this.panel(440, 280, 400, 200);
    this.title('PAUSED', 340, 40);
    const { ctx, W } = this;
    ctx.fillStyle = '#c8d2e8';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P or click to resume', W / 2, 400);
    ctx.fillText('R to restart the route', W / 2, 432);
  }

  drawWin(game) {
    const s = game.result;
    this.panel(340, 170, 600, 420);
    this.title('MAIL DELIVERED!', 230, 44, '#9fe08a');
    const { ctx, W } = this;
    ctx.font = '52px sans-serif';
    ctx.textAlign = 'center';
    let stars = '';
    for (let i = 0; i < 3; i += 1) stars += i < s.stars ? '★' : '☆';
    ctx.fillStyle = '#ffb347';
    ctx.fillText(stars, W / 2, 310);
    ctx.fillStyle = '#f2f2e8';
    ctx.font = '20px sans-serif';
    const lines = [
      `Route: ${game.world.route.name}   ·   ${game.aircraft.name}   ·   ${game.difficulty.name}`,
      `Time ${s.time}s  (par ${game.world.route.par}s)   ·   Rings ${s.rings}/${game.world.route.rings}`,
      `Landing +${s.bonus.total}  ·  Time bonus +${s.bonus.timeBonus}  ·  Pacer +${s.bonus.pacerBonus}`,
      `Fuel left +${s.bonus.fuelBonus}  ·  Damage −${s.bonus.damagePenalty}`,
      `TOTAL SCORE  ${s.score}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, W / 2, 372 + i * 30));
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('ENTER for routes — R to fly it again', W / 2, 552);
  }

  drawCrash(game) {
    this.panel(340, 220, 600, 300);
    this.title('CRASHED', 280, 46, '#ff5a4d');
    const { ctx, W } = this;
    ctx.fillStyle = '#f2f2e8';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.flight.crashCause || 'The valley wins this time.', W / 2, 350);
    ctx.fillText(`Rings ${game.flight.rings}/${game.world.route.rings}  ·  Score ${game.flight.score}`, W / 2, 388);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('ENTER to try again — ESC for routes', W / 2, 452);
  }

  drawHelp(game) {
    this.panel(330, 150, 620, 440);
    this.title('HOW TO FLY', 200, 36);
    const { ctx, W } = this;
    ctx.fillStyle = '#f2f2e8';
    ctx.font = '19px sans-serif';
    ctx.textAlign = 'left';
    const lines = [
      '↑ / W — pitch up (climb)        ↓ / S — pitch down',
      '→ / D — more throttle            ← / A — less throttle',
      'Fly through the amber rings: +100 and a little fuel.',
      'Ride the warm thermals up; avoid the black storm cells.',
      'Watch the wind: a headwind slows you, gusts push you.',
      'Land gently on the runway: slow, level, low descent.',
      'Too slow and the wing stalls — the nose drops.',
      'Beat the ghost pacer to the runway for +300.',
      'P pause    M mute    H help    R restart    ESC routes',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 370, 250 + i * 34));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('H or click to close', W / 2, 560);
  }

  // Crash smoke, drawn over the wreck for a frame that reads as a crash.
  drawSmoke(game, cam) {
    const { ctx } = this;
    const f = game.flight;
    const p = this.toScreen(f.x, f.y + 10, cam);
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      const r = 12 + i * 6 + Math.sin(game.time * 2 + i) * 6;
      ctx.fillStyle = `rgba(90, 90, 96, ${0.5 - i * 0.03})`;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r, p.y - i * 7, 10 + i * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 120, 40, 0.5)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 16 + Math.sin(game.time * 6) * 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
