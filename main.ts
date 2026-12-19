// Dawnlight Airmail — a dawn mail-run flight game for make.fun's
// "Make the best flight game" bounty (best-flight-game-20261219-1200).
// You are a mail pilot for the valley airmail: 8 dawn routes over mountains,
// rivers and lighthouses, 3 aircraft, 3 difficulties, wind gusts, rising
// thermals and moving storm fronts. Fly through the mail rings, mind your
// fuel, and put her down on the runway at the end of each route.
// This program hands the entry in: it copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json with the
// vendored make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

/** The game's own name, shown on the title screen and in the run log. */
const GAME_TITLE = 'Dawnlight Airmail';
/** The entry's version; bump it when the game changes. */
const GAME_VERSION = '1.0.0';
/** How many dawn routes the game ships. */
const ROUTE_COUNT = 8;
/** How many aircraft the pilot can choose from. */
const AIRCRAFT_COUNT = 3;

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), {
    recursive: true,
  });
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log(
    `${GAME_TITLE} v${GAME_VERSION}: ${ROUTE_COUNT} routes, ${AIRCRAFT_COUNT} aircraft — dossier written to ${outputDir}/dossier.json`,
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`${GAME_TITLE}: dossier refused: ${err.message}`);
  process.exitCode = 1;
}
