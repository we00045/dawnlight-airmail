// Dawnlight Airmail — bootstrap: fixed-timestep loop, canvas setup, and
// the ?shot= staging path the screenshots are taken from.

import { Game } from './game.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { stageShot } from './shots.js';
import { stepFlight } from './physics.js';
import { STEP, VIEW } from './config.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = new Input(canvas);
const sound = new SoundEngine();
const game = new Game(canvas, input, sound);
window.__game = game;
window.__stepFlight = stepFlight;
input.onFirstGesture = () => sound.ensure();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  // Staged screenshots render one frozen frame and stop updating.
  stageShot(game, shot);
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      game.update(STEP);
      acc -= STEP;
      n += 1;
    }
    game.render();
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
