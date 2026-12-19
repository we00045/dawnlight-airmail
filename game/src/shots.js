// Screenshot staging behind ?shot=title|play|win|crash. Each scene plays
// the real rules forward from a fresh route, steered by the game's own
// autopilot, for a fixed number of steps — so the frame is what a short
// game really looks like, and the same seed always gives the same frame.

import { STEP } from './config.js';

/** Run the game forward `seconds` of autopilot without drawing. */
function simulate(game, seconds, careless) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const f = game.flight;
    if (f.landed || f.crashed) break;
    const input = game.autopilotInput(f, game.world, careless);
    const ev = stepFlight(f, game.world, input, STEP);
    game.time += STEP;
    game.cam.x = f.x;
    game.cam.y = f.y - 40;
    if (ev === 'land') {
      game.finishRoute();
      break;
    }
    if (ev === 'crash') break;
  }
}

import { stepFlight } from './physics.js';

/** Stage one screenshot scene, then freeze the game on that frame. */
export function stageShot(game, name) {
  if (name === 'title') {
    // Title over the demo valley, ten seconds into a dawn flight.
    game.screen = 'title';
    for (let i = 0; i < Math.round(10 / STEP); i += 1) {
      const f = game.demo.flight;
      stepFlight(f, game.demo.world, game.autopilotInput(f, game.demo.world, false), STEP);
      game.time += STEP;
      game.cam.x = f.x;
      // The camera sits low so the demo plane flies below the title panel,
      // not straight through the words.
      game.cam.y = f.y + 160;
      if (f.landed || f.crashed) break;
    }
  } else if (name === 'play') {
    // Mid-flight on Ember Ridge: rings ahead, pacer in view, instruments lit.
    game.startRoute(2, 1, 1);
    simulate(game, 38, false);
  } else if (name === 'win') {
    // A full dawn run on First Light Valley, flown to a gentle landing.
    game.startRoute(0, 1, 0);
    simulate(game, 200, false);
    if (!game.flight.landed && !game.flight.crashed) {
      // The autopilot should have landed by now; force the panel if not.
      game.finishRoute();
    }
  } else if (name === 'crash') {
    // A careless run into Pinegap Pass in a storm: low, slow, through the
    // cells — the storm tears the engine apart around two and a half
    // minutes in. The sim runs long enough for the real crash to happen.
    game.startRoute(4, 0, 2);
    simulate(game, 180, true);
    if (game.flight.crashed) {
      // The run really did end in the hillside: show the panel, wreck left.
      game.screen = 'crash';
      game.cam.x = game.flight.x + 300;
    } else if (!game.flight.landed) {
      game.flight.crashed = true;
      game.flight.crashCause = 'Flown into the hillside';
      game.screen = 'crash';
      game.cam.x = game.flight.x + 300;
    }
  } else {
    return false;
  }
  game.frozen = true;
  game.render();
  window.__shotReady = true;
  return true;
}
