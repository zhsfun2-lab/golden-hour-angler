// Screenshot scenes and the playtest autopilot.
//
// A screenshot scene is the real game, staged to one exact moment with a
// fixed seed: the same seed always gives the same frame. The playtest plays
// the real rules forward with a simple autopilot (charge, strike on the
// bite, keep the tension in the green zone) and reports what it caught.
import { makeRng, range } from './random.js';
import { rollFish } from './fish.js';
import { PHASE_BITE, PHASE_CAUGHT, PHASE_IDLE, PHASE_WAITING } from './world.js';

/** A virtual input the autopilot drives, shaped like the real Input class. */
export class VirtualInput {
  constructor() {
    this.held = false;
    this.pressedOnce = false;
  }

  get actionHeld() { return this.held; }
  get actionPressed() { return this.pressedOnce; }
  keyPressed() { return false; }
  keyHeld() { return false; }
  endFrame() { this.pressedOnce = false; }
}

function seedWorld(world, seed) {
  world.rng = makeRng(seed);
  world.reset();
  world.rng = makeRng(seed);
}

/** A creel full of example fish, for the log and shop scenes. */
function exampleCreel(world) {
  const rng = makeRng(77);
  const spots = [
    { distance: 12, minutes: 7 * 60 + 20 },
    { distance: 26, minutes: 9 * 60 + 40 },
    { distance: 48, minutes: 12 * 60 + 5 },
    { distance: 55, minutes: 17 * 60 + 30 },
    { distance: 60, minutes: 18 * 60 + 10 },
  ];
  const caught = [];
  for (const spot of spots) {
    const fish = rollFish(rng, spot.distance, spot.minutes, 1.0);
    caught.push(fish);
  }
  return caught;
}

/**
 * Stage `world` into the named screenshot scene and return the phase to draw.
 * The world is frozen afterwards: the renderer keeps animating the water, but
 * no rule advances, so the frame stays exactly this moment.
 */
export function stageShot(name, world) {
  seedWorld(world, 20261213);
  if (name === 'bite') {
    world.phase = PHASE_BITE;
    world.minutes = 17 * 60 + 40; // golden hour
    world.castDistance = 55;
    world.bobber = world.bobberPoint(55);
    world.fish = rollFish(world.rng, 55, world.minutes, 1.0);
    world.biteTimer = 0.8;
    world.catches = 3;
    world.coins = 86;
    world.creel = exampleCreel(world).slice(0, 3);
    return;
  }
  if (name === 'catch') {
    world.phase = PHASE_CAUGHT;
    world.minutes = 18 * 60 + 10; // dusk, the day's best light
    const rng = makeRng(99);
    world.lastCatch = rollFish(rng, 58, world.minutes, 2.2);
    // The catch card shows a golden koi: force the species for the cover.
    const koi = world.lastCatch;
    koi.species = {
      id: 'koi', name: '金锦鲤', en: 'Golden Koi', rarity: 3, rarityName: '稀有',
      stars: 3, weightKg: [0.5, 1.8], value: [60, 150], color: '#f2b01e',
      belly: '#fff3c4', pattern: 'patches', body: 0.58, tail: 'fancy',
    };
    koi.weightKg = 1.42;
    koi.value = 118;
    world.catches = 5;
    world.coins = 120;
    world.creel = exampleCreel(world);
    world.log = world.creel.map((fish) => ({ fish, sold: false }));
    world.caughtTimer = 3.2;
    return;
  }
  if (name === 'log') {
    world.phase = PHASE_IDLE;
    world.minutes = 18 * 60 + 30;
    world.coins = 150;
    world.catches = 5;
    world.creel = exampleCreel(world);
    world.log = world.creel.map((fish) => ({ fish, sold: false }));
    world.panel = 'log';
    return;
  }
  if (name === 'shop') {
    // Verification-only scene: the shop panel over the lake.
    world.phase = PHASE_IDLE;
    world.minutes = 12 * 60 + 40;
    world.coins = 260;
    world.catches = 4;
    world.creel = exampleCreel(world).slice(0, 4);
    world.log = world.creel.map((fish) => ({ fish, sold: false }));
    world.panel = 'shop';
    return;
  }
  if (name === 'fight') {
    // Verification-only scene: mid-fight with the tension gauge.
    world.phase = 'fight';
    world.minutes = 17 * 60 + 50;
    world.castDistance = 48;
    world.bobber = world.bobberPoint(48);
    world.fish = rollFish(world.rng, 48, world.minutes, 1.0);
    world.tension = 58;
    world.fishDistance = 24;
    world.catches = 3;
    world.coins = 86;
    world.creel = exampleCreel(world).slice(0, 3);
    return;
  }
  // Default: the start scene — a quiet lake at golden hour, rod ready.
  world.phase = PHASE_IDLE;
  world.minutes = 17 * 60 + 20;
  world.coins = 40;
  world.catches = 1;
  const first = rollFish(world.rng, 20, world.minutes, 1.0);
  world.creel = [first];
  world.log = [{ fish: first, sold: false }];
  world.say('按住 空格 蓄力，松开抛竿', 30);
}

/**
 * One autopilot decision for the current world state. It only sets held /
 * pressed on the virtual input; the world's own step() does the rest.
 */
export function autopilot(world, input) {
  input.held = false;
  input.pressedOnce = false;
  switch (world.phase) {
    case 'title':
      input.pressedOnce = true;
      break;
    case 'idle':
      input.held = true; // start charging
      break;
    case 'charging':
      input.held = world.power < 0.85; // release near full power
      break;
    case 'casting':
    case 'waiting':
      break; // patience: never yank the line early
    case 'bite':
      input.pressedOnce = true; // strike at once
      break;
    case 'fight': {
      // Reel while the line is slack, ease off before it gets too tight.
      const t = world.tension;
      input.held = t < 55;
      break;
    }
    case 'caught':
      input.pressedOnce = true;
      break;
    case 'dayover':
      input.pressedOnce = true;
      break;
    default:
      break;
  }
}

/**
 * Play the real game forward with the autopilot until `targetCatches` fish
 * are landed or `maxSeconds` of simulated time pass. Returns a summary.
 */
export function playtest(world, targetCatches, maxSeconds) {
  const input = new VirtualInput();
  const step = 1 / 60;
  const maxSteps = Math.floor(maxSeconds / step);
  let steps = 0;
  let snaps = 0;
  let escapes = 0;
  const caught = [];
  let lastPhase = world.phase;
  while (world.catches < targetCatches && steps < maxSteps) {
    autopilot(world, input);
    world.step(step, input);
    input.endFrame();
    steps += 1;
    if (world.phase === 'idle' && lastPhase === 'fight') {
      // Left the fight without landing: a snap or an escape.
      if (world.toast && world.toast.includes('断线')) snaps += 1;
      else escapes += 1;
    }
    if (world.phase === 'caught' && lastPhase !== 'caught') {
      caught.push(world.lastCatch);
    }
    lastPhase = world.phase;
  }
  // Exercise the shop and the sell flow with what the day earned.
  const coinsBeforeSell = world.coins;
  const soldValue = world.sellAll();
  const bought = world.coins >= 40 ? world.buy('bait-worm') : false;
  return {
    secondsSimulated: Math.round(steps * step * 10) / 10,
    catches: world.catches,
    caught: caught.map((f) => `${f.species.name} ${f.weightKg.toFixed(2)}kg ${f.value}金币`),
    snaps,
    escapes,
    coinsBeforeSell,
    soldValue,
    coinsAfterSell: world.coins,
    boughtWormBait: bought,
    equippedBait: world.equipped.bait,
    logEntries: world.log.length,
    creelAfterSell: world.creel.length,
  };
}

// Keep the unused import honest for linters that read this file.
export const _PHASES = [PHASE_BITE, PHASE_CAUGHT, PHASE_IDLE, PHASE_WAITING];
export const _RANGE = range;
