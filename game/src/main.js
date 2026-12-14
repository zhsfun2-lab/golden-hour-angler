// Boot + main loop. URL modes:
//   ?shot=start|cover|bite|log&seed=N   deterministic screenshot scene (frozen)
//   ?playtest=1&seed=N                  auto-play the game, report to window
//   (no params)                         normal play

import { makeRng, seedFromString } from './random.js';
import { World } from './world.js';
import { Input } from './input.js';
import { render } from './render.js';
import { applyShot, createPlaytest } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function reportError(msg) {
  document.title = 'BOOT_ERROR';
  const el = document.getElementById('error');
  if (el) el.textContent = String(msg);
  console.error(msg);
}
window.addEventListener('error', (e) => reportError(e.message || e.error));

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const seed = seedParam ? seedFromString(seedParam) : (Date.now() % 2147483647);
const rng = makeRng(seed);
const shotName = params.get('shot');
const playtestMode = params.get('playtest') === '1';

let world;
let input;
let playtest = null;
try {
  world = new World(rng);
  input = new Input(canvas, () => {});
  if (shotName) {
    applyShot(world, shotName);
  }
  if (playtestMode) {
    playtest = createPlaytest(world, input);
  }
} catch (err) {
  reportError(err);
  throw err;
}

let last = performance.now();
let playtestReported = false;
let playtestResult = null;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // Scripted input FIRST: the playtest sets edges here, and the world must
  // read them in this same frame — setting them after world.update would
  // lose the edge to input.clear() before the world ever saw it.
  if (playtest && !playtestResult) {
    playtestResult = playtest.step(dt);
  }

  const edges = input.frame();
  if (shotName) {
    // frozen scene: render the exact moment, no clock, no timers
    render(ctx, world);
  } else {
    world.update(dt, edges);
    render(ctx, world);
    if (playtestResult && !playtestReported) {
      playtestReported = true;
      window.__playtest = playtestResult;
      const el = document.getElementById('playtest');
      if (el) el.textContent = JSON.stringify(playtestResult, null, 2);
      document.title = 'PLAYTEST_DONE';
      console.log('PLAYTEST', JSON.stringify(playtestResult));
    }
  }
  input.clear();
}

requestAnimationFrame(frame);
