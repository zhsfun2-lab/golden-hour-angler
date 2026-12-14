// Hand-in program (Node 22, standard library only): copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: every refusal buildDossier would make of `dir`
// under `caps`, one line each. buildDossier stops at its first refusal;
// this reports them all. `root` is the directory the kit hands in.
// It reads only directory listings and each screenshot's first 8 bytes.
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        entries++;
        under.set(rel, (under.get(rel) ?? 0) + 1);
        if (pathBytes > maxPathBytes) longPaths.push(`${root}/${path} (${n(pathBytes)} bytes)`);
        if (e.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (e.isFile()) {
          files.push({ path, bytes: lstatSync(join(treeDir, path)).size });
        }
      }
    }
    const totalBytes = files.reduce((s, f) => s + f.bytes, 0);
    if (entries > maxEntries) found.push(`dossier cap: ${root}/ has ${n(entries)} entries, cap ${n(maxEntries)}`);
    if (totalBytes > maxTreeBytes) found.push(`dossier cap: ${root}/ totals ${n(totalBytes)} bytes, cap ${n(maxTreeBytes)}`);
    for (const p of longPaths) found.push(`dossier cap: path over ${n(maxPathBytes)} bytes: ${p}`);
    const index = files.find((f) => f.path === 'index.html');
    if (!index) found.push(`dossier: ${root}/index.html is missing`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes, cap ${n(INDEX_HTML_MAX_BYTES)}`);
    for (const f of files) {
      if (f.path.endsWith('.js') || f.path.endsWith('.ts') || f.path.endsWith('.html') || f.path.endsWith('.css') || f.path.endsWith('.json')) {
        if (f.bytes > caps.text_max_bytes) found.push(`dossier cap: ${root}/${f.path} is ${n(f.bytes)} bytes, cap ${n(caps.text_max_bytes)}`);
      }
    }
  }

  // screenshots: at most 4, each at most 256 KiB, PNG or JPEG by magic bytes.
  const shotsDir = join(dir, 'screenshots');
  if (isDirectory(shotsDir)) {
    const shots = listing(shotsDir, 'screenshots/').filter((e) => e.isFile()).map((e) => e.name).sort();
    const maxShots = caps.screenshots?.max ?? DOSSIER_MAX_IMAGES;
    const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
    if (shots.length > maxShots) found.push(`dossier cap: ${shots.length} screenshots, cap ${maxShots}`);
    for (const name of shots) {
      const p = join(shotsDir, name);
      const size = lstatSync(p).size;
      if (size > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes, cap ${n(maxShotBytes)}`);
      const fd = openSync(p, 'r');
      const buf = Buffer.alloc(8);
      readSync(fd, buf, 0, 8, 0);
      closeSync(fd);
      const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
      const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`dossier: screenshots/${name} is not a PNG or JPEG`);
    }
  } else {
    found.push('dossier: screenshots/ is missing or not a directory');
  }
  return found;
}

function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: DossierError): string {
  const lines = dossierRefusals(dir, root, caps);
  if (lines.length === 0) lines.push(`dossier: ${err.message}`);
  return lines.join('\n');
}
