// Dawnlight Airmail — tuning, routes, aircraft and difficulties.
// Every number the game plays with lives here so a route or a plane can
// be retuned without touching the physics or the renderer.

export const VIEW = { width: 1280, height: 800 };
export const STEP = 1 / 60;

/** The pilot's mail plane: position, motion and condition, all in metres. */
export const PLANE = {
  stallSpeed: 24, // m/s: below this the wing stops flying and the nose drops
  maxPitch: 0.55, // rad up or down
  pitchRate: 1.15, // rad/s at full stick
  drag: 0.14, // 1/s: speed lost to the air — high enough that throttle matters
  climbCost: 9.5, // m/s^2 bled off while climbing
  sinkRate: 26, // m/s^2 pulled down in a stall
  ringRadius: 42, // m: how close a ring counts as flown (matches the ring drawn)
  ringFuel: 0.04, // fuel (0..1) a ring gives back
  ringScore: 100,
  landingBonus: 500,
  pacerBonus: 300,
};

/** Fuel burn per second at full throttle; gliding at idle sips almost none. */
export const FUEL_BURN = 0.011;
/** Damage per second spent inside a storm cell. */
export const STORM_DAMAGE = 9;
/** How far ahead the camera looks, in metres of world. */
export const CAMERA_LEAD = 420;

/** The three aircraft the pilot can pick. Handling is the whole choice:
 * a light plane turns fast and sips fuel, a heavy one carries a big tank
 * but lumbers, and the fast one is thirsty. */
export const AIRCRAFT = [
  {
    id: 'sparrow',
    name: 'Sparrow',
    blurb: 'Light and quick to turn',
    maxSpeed: 62,
    thrust: 16,
    turn: 1.35,
    tank: 0.85,
    color: '#e8b13c',
    trim: '#7a2e2e',
  },
  {
    id: 'kestrel',
    name: 'Kestrel',
    blurb: 'Steady all-rounder',
    maxSpeed: 70,
    thrust: 18,
    turn: 1.15,
    tank: 1.0,
    color: '#3f8f5f',
    trim: '#f2e6c9',
  },
  {
    id: 'albatross',
    name: 'Albatross',
    blurb: 'Big tank, slow to turn',
    maxSpeed: 78,
    thrust: 20,
    turn: 0.9,
    tank: 1.35,
    color: '#4a6fa5',
    trim: '#ffd166',
  },
];

/** The three difficulties. Wind is the difference: a calm dawn, a breezy
 * morning, and a storm front that pushes the plane around and hurts it. */
export const DIFFICULTIES = [
  {
    id: 'calm',
    name: 'Calm Dawn',
    blurb: 'Light airs, full tank',
    wind: 3,
    gust: 2,
    stormCells: 0,
    fuel: 1.0,
    par: 1.0,
  },
  {
    id: 'breezy',
    name: 'Breezy Morning',
    blurb: 'Gusts and thermals',
    wind: 7,
    gust: 6,
    stormCells: 1,
    fuel: 0.9,
    par: 1.06,
  },
  {
    id: 'storm',
    name: 'Storm Front',
    blurb: 'Hard gusts, storm cells',
    wind: 11,
    gust: 11,
    stormCells: 3,
    fuel: 0.78,
    par: 1.14,
  },
];

/** The eight dawn routes. Each is a different valley: its own terrain seed,
 * length, ring count, weather, time of day and par time. */
export const ROUTES = [
  {
    id: 'r1',
    name: 'First Light Valley',
    blurb: 'Gentle hills, river bends, an easy dawn',
    seed: 101,
    length: 5200,
    rings: 6,
    weather: 'clear',
    dawn: 0.12,
    par: 92,
    terrain: { base: 90, hills: 130, rough: 0.4 },
  },
  {
    id: 'r2',
    name: 'Millbrook Run',
    blurb: 'Low cloud over the watermills',
    seed: 207,
    length: 5800,
    rings: 7,
    weather: 'cloudy',
    dawn: 0.22,
    par: 100,
    terrain: { base: 110, hills: 170, rough: 0.55 },
  },
  {
    id: 'r3',
    name: 'Ember Ridge',
    blurb: 'Red cliffs and a long climb',
    seed: 313,
    length: 6400,
    rings: 8,
    weather: 'clear',
    dawn: 0.3,
    par: 112,
    terrain: { base: 150, hills: 260, rough: 0.7 },
  },
  {
    id: 'r4',
    name: 'Fogwater Crossing',
    blurb: 'Thick fog on the lake, rings to guide you',
    seed: 421,
    length: 6100,
    rings: 8,
    weather: 'fog',
    dawn: 0.38,
    par: 108,
    terrain: { base: 80, hills: 150, rough: 0.5 },
  },
  {
    id: 'r5',
    name: 'Pinegap Pass',
    blurb: 'A narrow pass between pine ridges',
    seed: 529,
    length: 6800,
    rings: 9,
    weather: 'cloudy',
    dawn: 0.5,
    par: 118,
    terrain: { base: 180, hills: 300, rough: 0.8 },
  },
  {
    id: 'r6',
    name: 'Rain over Harrowfield',
    blurb: 'Rain bands and a low ceiling',
    seed: 631,
    length: 6600,
    rings: 9,
    weather: 'rain',
    dawn: 0.58,
    par: 116,
    terrain: { base: 120, hills: 200, rough: 0.6 },
  },
  {
    id: 'r7',
    name: 'Stormwall Approach',
    blurb: 'The front is coming in off the sea',
    seed: 743,
    length: 7400,
    rings: 10,
    weather: 'storm',
    dawn: 0.66,
    par: 128,
    terrain: { base: 160, hills: 280, rough: 0.75 },
  },
  {
    id: 'r8',
    name: 'Night Mail to the Light',
    blurb: 'A night run: stars, moon, runway lights',
    seed: 857,
    length: 8000,
    rings: 11,
    weather: 'night',
    dawn: 0.95,
    par: 140,
    terrain: { base: 140, hills: 240, rough: 0.65 },
  },
];

/** Star thresholds for a finished route: rings flown, seconds under par,
 * and damage taken. Three stars needs all three. */
export const STARS = {
  allRings: true,
  fastSeconds: 0, // land at or under par
  noDamage: true,
};
