// Castaway Isle — the make.fun entry program (Node 22, standard library only).
// It hands in the game: it copies this directory's game/ and screenshots/
// beside it into the output directory and writes /output/dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Run it locally before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and serve the game itself with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer's gate uses: only text_max_bytes shapes the dossier's
// bytes; the others refuse an entry the scorer would refuse, so this program
// fails locally where the scorer would fail on the entry.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Castaway Isle handed in: ${out}/dossier.json written.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of listProblems(out, caps)) console.error(`  ${line}`);
  process.exitCode = 1;
}

/**
 * Every problem buildDossier could refuse this output for, one line each:
 * a missing game/ or index.html, too many files or bytes under game/, a
 * screenshots/ folder with no image, too many images, or one over the byte
 * cap or neither PNG nor JPEG. buildDossier stops at its first refusal; this
 * lists them all so one run shows everything to fix.
 */
function listProblems(dir: string, caps: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  let gameEntries = 0;
  let gameBytes = 0;
  let indexBytes = -1;
  const walk = (path: string): void => {
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push(`dossier: ${path} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const child = join(path, entry.name);
      gameEntries += 1;
      if (entry.isDirectory()) {
        walk(child);
      } else if (entry.isFile()) {
        const size = lstatSync(child).size;
        gameBytes += size;
        if (child === join(gameDir, 'index.html')) indexBytes = size;
      } else {
        problems.push(`dossier: game/${entry.name} is a link or special file, not a plain file`);
      }
    }
  };
  if (!existsSync(gameDir)) {
    problems.push('dossier: game/ is missing (the playable game, its index.html at its root)');
  } else {
    walk(gameDir);
    if (indexBytes < 0) problems.push('dossier: game/index.html is missing');
    else if (indexBytes > 1024 * 1024) problems.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max 1,048,576)`);
    if (gameEntries > (caps.game_max_files ?? Infinity)) {
      problems.push(`dossier cap: game/ has ${fmt(gameEntries)} files and directories (max ${fmt(caps.game_max_files!)})`);
    }
    if (gameBytes > (caps.game_max_bytes ?? Infinity)) {
      problems.push(`dossier cap: game/'s files come to ${fmt(gameBytes)} bytes (max ${fmt(caps.game_max_bytes!)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('dossier: screenshots/ is missing (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
    if (shots.length > (caps.screenshots?.max ?? 4)) {
      problems.push(`dossier cap: screenshots/ has ${shots.length} files (max ${caps.screenshots?.max ?? 4})`);
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) {
        problems.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(caps.screenshots?.max_bytes ?? 262144)})`);
      }
      const head = readFileSync(path).subarray(0, 8);
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}
