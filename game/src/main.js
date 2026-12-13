// Golden Hour Angler: bootstrap, game loop, screenshot and playtest modes.
//
//   ?shot=start|bite|catch|log   stage one frozen scene for a screenshot
//   ?playtest=1                  play the real rules with an autopilot and
//                                write the result into #test-output
// No query: the game itself, keyboard and mouse, offline.
import { VIEW } from './config.js';
import { makeRng } from './random.js';
import { SoundFX } from './audio.js';
import { Input } from './input.js';
import { World } from './world.js';
import { drawWorld } from './render.js';
import { stageShot, playtest } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const sfx = new SoundFX();
const seed = Number(params.get('seed') || '20261213');
const world = new World(makeRng(seed), sfx);
const input = new Input(canvas);
input.onFirstGesture = () => sfx.unlock();

function render() {
  drawWorld(ctx, world);
}

// ---- playtest mode: play for real, report, stop ---------------------------
if (params.get('playtest') === '1') {
  sfx.muted = true;
  world.phase = 'title';
  const summary = playtest(world, 4, 300);
  render();
  const out = document.getElementById('test-output');
  out.textContent = JSON.stringify(summary, null, 2);
  document.title = `playtest done: ${summary.catches} catches`;
} else if (params.get('shot')) {
  // ---- screenshot mode: one frozen, deterministic scene ------------------
  stageShot(params.get('shot'), world);
  sfx.muted = true;
  const loop = () => {
    // The water keeps moving; the rules do not advance.
    world.clock += 1 / 60;
    render();
    requestAnimationFrame(loop);
  };
  render();
  requestAnimationFrame(loop);
} else {
  // ---- the game ----------------------------------------------------------
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.mouse.clicked) {
      if (world.handleClick(input.mouse.clickX, input.mouse.clickY)) {
        input.mouse.clicked = false;
      }
    }
    world.step(dt, input);
    render();
    input.endFrame();
    requestAnimationFrame(loop);
  };
  render();
  requestAnimationFrame(loop);
}
