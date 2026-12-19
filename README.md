# Dawnlight Airmail

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/we00045/dawnlight-airmail/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/we00045/dawnlight-airmail/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

**8 routes · 3 aircraft · 3 difficulties · wind, thermals and storm fronts.**

An original flight game for make.fun's *Make the best flight game* bounty ($100, 50 places).
You are a mail pilot for the valley airmail. Before the sun is up, fly the dawn
routes over mountains, rivers and lighthouses, thread the amber mail rings,
mind your fuel, and put her down on the runway at the end of each route.

## How it plays

- Chase view over a living valley: parallax ridges, drifting cloud, lit
  villages, a lighthouse sweeping its beam, and the sun rising as you fly.
- Fly with throttle and pitch discipline: speed bleeds off in a climb, the
  wing stalls when it gets slow, and a headwind costs you time.
- **The valley is alive**: gusts roll down the hills, warm thermals lift you,
  storm cells drift across the route and damage the plane inside them.
- **Mail rings**: fly through each amber ring for +100 and a little fuel.
- **The pacer**: a rival courier's ghost flies the par pace — beat it to the
  runway for +300.
- **Land it**: the runway forgives a gentle touchdown only — slow, level,
  low descent. Anything else is a crash.
- Score for rings, time against par, the pacer and fuel left; stars for all
  rings, a par-or-better time and no damage. Best stars are saved locally.

## Controls

- ↑ / W pitch up · ↓ / S pitch down · → / D more throttle · ← / A less throttle
- P pause · M mute · H help · R restart route · ESC back to routes
- Mouse: click cards on the route screen, click to start

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # serves game/ at http://localhost:8080
```

No network, no build step, no audio files — all sound is synthesised WebAudio.

## Files

- `game/src/config.js` — routes, aircraft, difficulties, tuning
- `game/src/world.js` — seeded terrain, rings, runway, villages, weather
- `game/src/physics.js` — the flight model: throttle, pitch, stall, wind
- `game/src/render.js` — sky, terrain, plane, lit instruments, HUD, screens
- `game/src/game.js` — screens, camera, pacer, autopilot, best results
- `game/src/audio.js` — synthesised engine, wind and chimes
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — `?shot=title|play|win|crash` staging for screenshots
- `game/src/rng.js` — seeded random numbers for deterministic valleys
