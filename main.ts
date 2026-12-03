// Ember Ridge Grand Prix — the hand-in program (Node 22, standard library
// only). It copies this repository's game/ and screenshots/ into the output
// directory and writes dossier.json there with the kit's vendored library,
// the summary the judge reads. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader, MAKEFUN_OUTPUT_DIR is unset and /output is used instead.
// The program must write the same bytes on every run: it copies files and
// builds the dossier from them, and nothing in here reads the clock, the
// network or any random source.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The dossier caps are the gate's own: text at most 160 KiB, at most four
// screenshots of 256 KiB each, game/ at most 993 entries and 48 MiB, and no
// path under game/ longer than 1,000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// A cheap sanity check before the dossier is built: the page the grader
// will open has to be there, and so does at least one screenshot.
if (!existsSync(join(outDir, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing from the copied game/');
  process.exitCode = 1;
} else if (!existsSync(join(outDir, 'screenshots')) || readdirSync(join(outDir, 'screenshots')).length === 0) {
  console.error('main.ts: screenshots/ holds no image');
  process.exitCode = 1;
} else {
  buildAndWrite();
}

function buildAndWrite() {
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
