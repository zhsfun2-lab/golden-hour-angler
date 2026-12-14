// Deterministic screenshot scenes (?shot=) and the auto-playtest driver
// (?playtest=1). Shot scenes set the world to an exact state so a
// screenshot always shows the same moment; the playtest drives the real
// input path (charge -> cast -> bite -> hook -> fight -> catch) and
// reports what happened, so it proves the loop works end to end.

import { ANGLER, FISH } from './config.js';

function fishById(id) {
  return FISH.find((f) => f.id === id);
}

function caught(id, weight, value, stars) {
  return { species: fishById(id), weight, value, stars, sold: false };
}

// The five fish the cover/log shots show in the creel (total value 173).
function standardCreel() {
  return [
    caught('bluegill', 0.10, 3, 1),
    caught('perch', 0.36, 7, 1),
    caught('carp', 2.79, 29, 3),
    caught('koi', 1.38, 121, 3),
    caught('carp', 0.97, 13, 2),
  ];
}

// Set the world to a named shot. Called once at boot when ?shot= is set.
export function applyShot(world, name) {
  world.panel = null;
  world.notice = null;
  world.caughtFish = null;
  world.fight = null;
  world.shadow.visible = false;
  world.day = 1;
  world.phase = 'idle';
  world.power = 0;
  world.bobber = { x: 0, y: 0, targetX: 0, flyT: 0 };
  world.spot = null;

  if (name === 'start') {
    // Opening water: dusk, 40 coins, one small fish in the creel.
    world.clockMin = 17 * 60 + 20;
    world.coins = 40;
    world.creel = [caught('bluegill', 0.10, 6, 1)];
  } else if (name === 'cover') {
    // The catch card: a golden koi just landed, 5 fish in the creel.
    world.clockMin = 18 * 60 + 10;
    world.coins = 120;
    world.creel = standardCreel();
    const koi = world.creel[3];
    world.caughtFish = koi;
    world.phase = 'caught';
  } else if (name === 'bite') {
    // The bite moment: line taut, bobber down, "!" up, fish visible.
    world.clockMin = 17 * 60 + 40;
    world.coins = 86;
    world.creel = [
      caught('bluegill', 0.10, 3, 1),
      caught('perch', 0.36, 7, 1),
      caught('carp', 2.79, 29, 3),
    ];
    world.spot = { id: 'deep', name: '深水', min: 700, max: 980, depth: 55 };
    world.bobber = { x: ANGLER.x + 60 + 760, y: 340, targetX: ANGLER.x + 60 + 760, flyT: 1 };
    world.biteFish = { species: fishById('carp'), weight: 1.20, value: 18, stars: 2 };
    world.biteTimer = 0.9;
    world.shadow.visible = true;
    world.shadow.x = world.bobber.x - 70;
    world.shadow.y = 392;
    world.phase = 'bite';
  } else if (name === 'log') {
    // The daily catch log, open over the dusk water.
    world.clockMin = 18 * 60 + 30;
    world.coins = 150;
    world.creel = standardCreel();
    world.panel = 'log';
  }
}

// ---- auto-playtest ----
// Drives the game through the real input path and records the outcome.
// Returns { done, catches, coins, log, seconds } when finished, or null.
export function createPlaytest(world, input) {
  const state = {
    done: false,
    catches: [],
    log: [],
    seconds: 0,
    holdT: 0,
    target: 3,
    timeout: 150,
    lastDom: -10,
  };

  function note(msg) {
    state.log.push(`${state.seconds.toFixed(1)}s ${msg}`);
  }

  function reportProgress() {
    if (state.seconds - state.lastDom < 1) return;
    state.lastDom = state.seconds;
    const el = document.getElementById('playtest');
    if (el) {
      el.textContent = JSON.stringify({
        progress: true,
        phase: world.phase,
        seconds: Math.round(state.seconds * 10) / 10,
        catches: state.catches.length,
        coins: world.coins,
        clockMin: Math.round(world.clockMin),
        log: state.log.slice(-6),
      });
    }
  }

  function step(dt) {
    if (state.done) return state;
    state.seconds += dt;
    reportProgress();

    if (state.seconds > state.timeout) {
      state.done = true;
      note('TIMEOUT');
      return state;
    }
    if (world.panel === 'dayend') {
      state.done = true;
      note('DAY ENDED before target');
      return state;
    }

    switch (world.phase) {
      case 'idle': {
        // charge for ~0.9s (about 75% power), then release to cast
        if (state.holdT === 0) {
          input.scriptPress();
          state.holdT = dt;
        } else {
          state.holdT += dt;
          if (state.holdT >= 0.9) {
            input.scriptRelease();
            state.holdT = 0;
            note(`cast (power ${Math.round(world.power * 100)}%)`);
          }
        }
        break;
      }
      case 'charging':
        // keep holding until the release above fires
        state.holdT += dt;
        if (state.holdT >= 0.9) {
          input.scriptRelease();
          state.holdT = 0;
          note(`cast (power ${Math.round(world.power * 100)}%)`);
        }
        break;
      case 'flying':
      case 'waiting':
        // wait for the bite; do nothing
        break;
      case 'bite': {
        input.scriptPress();
        input.scriptRelease();
        note(`bite: ${world.biteFish.species.name} ${world.biteFish.weight}kg`);
        break;
      }
      case 'fight': {
        // simple controller: reel while tension is low, slack while high
        const t = world.fight ? world.fight.tension : 50;
        if (t < 62) {
          if (!input.held) input.scriptPress();
        } else if (t > 68) {
          if (input.held) input.scriptRelease();
        }
        break;
      }
      case 'caught': {
        const f = world.caughtFish;
        // Count each distinct caught fish once: the dismiss press lands in
        // the world's update after this step, so the next frame may still
        // show the same card — do not count it twice.
        if (f && state.lastCaught !== f) {
          state.lastCaught = f;
          state.catches.push({ name: f.species.name, weight: f.weight, value: f.value });
          note(`caught ${f.species.name} ${f.weight}kg +${f.value}`);
        }
        input.scriptPress();
        input.scriptRelease();
        if (state.catches.length >= state.target) {
          state.done = true;
          note(`TARGET REACHED: ${state.catches.length} fish, coins ${world.coins}`);
        }
        break;
      }
      case 'notice': {
        note(`notice: ${world.notice ? world.notice.text : ''}`);
        input.scriptPress();
        input.scriptRelease();
        break;
      }
      default:
        break;
    }
    return state.done ? state : null;
  }

  return { state, step };
}
