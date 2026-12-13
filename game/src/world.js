// The game itself: one state machine for casting, waiting, biting, fighting
// and catching, plus the day clock, the creel, the log and the shop.
// Rendering lives in render.js; this file only decides what happens.
import {
  VIEW, WATER_TOP, DOCK_X, DAY_START_MINUTES, DAY_END_MINUTES,
  MINUTES_PER_SECOND, GEAR, BITE_WINDOW, TENSION_GREEN_LOW, TENSION_GREEN_HIGH,
  TENSION_ESCAPE_LOW, CAST_CHARGE_SECONDS,
} from './config.js';
import { rollFish, zoneAt } from './fish.js';
import { clamp, range } from './random.js';

export const PHASE_IDLE = 'idle';
export const PHASE_TITLE = 'title';
export const PHASE_CHARGING = 'charging';
export const PHASE_CASTING = 'casting';
export const PHASE_WAITING = 'waiting';
export const PHASE_BITE = 'bite';
export const PHASE_FIGHT = 'fight';
export const PHASE_CAUGHT = 'caught';
export const PHASE_DAYOVER = 'dayover';

// HUD buttons, in canvas pixels. render.js draws them; handleClick reads them.
export const HUD_BUTTONS = {
  log: { x: 980, y: 10, w: 88, h: 34, label: '日志 L' },
  shop: { x: 1076, y: 10, w: 88, h: 34, label: '商店 B' },
  help: { x: 1172, y: 10, w: 88, h: 34, label: '帮助 H' },
};

function gearById(id) {
  return GEAR.find((g) => g.id === id);
}

export class World {
  constructor(rng, sfx) {
    this.rng = rng;
    this.sfx = sfx;
    this.reset();
  }

  reset() {
    this.phase = PHASE_TITLE;
    this.panel = null; // null | 'log' | 'shop' | 'help'
    this.day = 1;
    this.minutes = DAY_START_MINUTES;
    this.coins = 0;
    this.catches = 0;
    this.totalEarned = 0;
    this.biggest = null;
    this.creel = []; // caught but unsold fish
    this.log = []; // today's entries: {fish, sold}
    this.owned = { rod: ['rod-bamboo'], reel: ['reel-hand'], line: ['line-nylon'], bait: ['bait-bread'] };
    this.equipped = { rod: 'rod-bamboo', reel: 'reel-hand', line: 'line-nylon', bait: 'bait-bread' };
    this.power = 0;
    this.castDistance = 0;
    this.bobber = { x: 0, y: 0 };
    this.castAnim = 0;
    this.waitTimer = 0;
    this.approach = 0; // 0..1, how close the fish shadows are to the bobber
    this.biteTimer = 0;
    this.fish = null;
    this.tension = 0;
    this.fishDistance = 0;
    this.runTimer = 2.5;
    this.running = 0;
    this.overTimer = 0;
    this.escapeTimer = 0;
    this.caughtTimer = 0;
    this.lastCatch = null;
    this.toast = null;
    this.toastUntil = 0;
    this.clock = 0; // render clock, seconds since start
    this.ambient = [];
    for (let i = 0; i < 7; i += 1) {
      this.ambient.push({
        x: range(this.rng, 380, 1240), y: range(this.rng, WATER_TOP + 40, 690),
        speed: range(this.rng, 8, 26) * (this.rng() < 0.5 ? 1 : -1),
        size: range(this.rng, 14, 34), wobble: range(this.rng, 0, 6.28),
      });
    }
  }

  rod() { return gearById(this.equipped.rod); }
  reel() { return gearById(this.equipped.reel); }
  line() { return gearById(this.equipped.line); }
  bait() { return gearById(this.equipped.bait); }

  say(text, seconds) {
    this.toast = text;
    this.toastUntil = this.clock + (seconds || 3);
  }

  /** Where a cast of `distance` metres lands, in canvas pixels. */
  bobberPoint(distance) {
    const t = clamp(distance / 70, 0, 1);
    return {
      x: 400 + t * 780,
      y: WATER_TOP + 150 - t * 95,
    };
  }

  startDay() {
    this.day += 1;
    this.minutes = DAY_START_MINUTES;
    this.log = [];
    this.phase = PHASE_IDLE;
    this.say(`第 ${this.day} 天，清晨 6 点，湖面如镜`, 3);
  }

  // ---- the main update -------------------------------------------------

  step(dt, input) {
    this.clock += dt;
    if (this.panel) {
      this.handlePanelKeys(input);
      return;
    }
    // The clock always runs while the player is out fishing.
    if (this.phase !== PHASE_TITLE && this.phase !== PHASE_DAYOVER) {
      this.minutes += dt * MINUTES_PER_SECOND;
      if (this.minutes >= DAY_END_MINUTES) {
        this.minutes = DAY_END_MINUTES;
        this.phase = PHASE_DAYOVER;
        this.panel = null;
        this.sfx.catch();
      }
    }
    for (const f of this.ambient) {
      f.x += f.speed * dt;
      f.wobble += dt * 2;
      if (f.x < 360) { f.x = 360; f.speed = Math.abs(f.speed); }
      if (f.x > 1260) { f.x = 1260; f.speed = -Math.abs(f.speed); }
    }

    if (input.keyPressed('KeyL')) { this.panel = 'log'; return; }
    if (input.keyPressed('KeyB')) { this.panel = 'shop'; return; }
    if (input.keyPressed('KeyH')) { this.panel = 'help'; return; }
    if (input.keyPressed('KeyM')) { this.sfx.muted = !this.sfx.muted; this.say(this.sfx.muted ? '已静音 (M 恢复)' : '声音已开启', 2); }

    switch (this.phase) {
      case PHASE_TITLE:
        if (input.actionPressed) { this.phase = PHASE_IDLE; this.sfx.unlock(); this.say('按住 空格 蓄力，松开抛竿', 4); }
        break;
      case PHASE_IDLE:
        if (input.actionHeld && this.creel.length >= 0) {
          this.phase = PHASE_CHARGING;
          this.power = 0;
        }
        break;
      case PHASE_CHARGING: {
        if (input.actionHeld) {
          this.power = Math.min(1, this.power + dt / CAST_CHARGE_SECONDS);
        } else {
          this.cast();
        }
        break;
      }
      case PHASE_CASTING:
        this.castAnim += dt;
        if (this.castAnim >= 0.55) {
          this.phase = PHASE_WAITING;
          this.waitTimer = range(this.rng, 2.5, 7) / this.bait().bite;
          this.approach = 0;
          this.sfx.splash();
        }
        break;
      case PHASE_WAITING: {
        this.waitTimer -= dt;
        this.approach = clamp(1 - this.waitTimer / 7, 0, 1);
        if (input.actionPressed) {
          // Yanking the line early: half the time the fish spooks.
          if (this.rng() < 0.4) {
            this.say('太早了！鱼被吓跑了…', 2.5);
            this.phase = PHASE_IDLE;
          } else {
            this.say('还没咬钩… 耐心点', 1.5);
          }
          break;
        }
        if (this.waitTimer <= 0) {
          this.phase = PHASE_BITE;
          this.biteTimer = BITE_WINDOW;
          this.sfx.bite();
        }
        break;
      }
      case PHASE_BITE: {
        this.biteTimer -= dt;
        if (input.actionPressed) {
          this.hookFish();
        } else if (this.biteTimer <= 0) {
          this.say('咬钩超时，鱼跑了…', 2.5);
          this.sfx.escape();
          this.phase = PHASE_IDLE;
        }
        break;
      }
      case PHASE_FIGHT:
        this.stepFight(dt, input);
        break;
      case PHASE_CAUGHT:
        this.caughtTimer -= dt;
        if (this.caughtTimer <= 0 || input.actionPressed) this.phase = PHASE_IDLE;
        break;
      case PHASE_DAYOVER:
        if (input.actionPressed) this.startDay();
        break;
      default:
        break;
    }
  }

  cast() {
    const rod = this.rod();
    this.castDistance = 8 + this.power * rod.range;
    this.bobber = this.bobberPoint(this.castDistance);
    this.castAnim = 0;
    this.phase = PHASE_CASTING;
    this.fish = rollFish(this.rng, this.castDistance, this.minutes, this.bait().rare);
    this.sfx.cast();
  }

  hookFish() {
    this.phase = PHASE_FIGHT;
    this.tension = 32;
    this.fishDistance = this.castDistance;
    this.runTimer = range(this.rng, 1.5, 3);
    this.running = 0;
    this.overTimer = 0;
    this.escapeTimer = 0;
    this.sfx.hook();
    this.say(`${this.fish.species.name}上钩了！按住收线，别让线断了`, 2.5);
  }

  stepFight(dt, input) {
    const fish = this.fish;
    const tired = fish.stamina <= 0.25;
    const pull = tired ? fish.pull * 0.45 : fish.pull;
    // Runs: the fish suddenly bolts, spiking tension and distance.
    this.runTimer -= dt;
    if (this.runTimer <= 0 && !tired) {
      this.running = range(this.rng, 0.7, 1.4);
      this.runTimer = range(this.rng, 2, 4.5);
      this.sfx.splash();
    }
    if (this.running > 0) {
      this.running -= dt;
      this.tension += (26 + pull * 8) * dt;
      this.fishDistance += (2.5 + pull * 2.2) * dt;
    }
    if (input.actionHeld) {
      const reelRate = 7.5 * this.reel().reel * (1 - pull * 0.12);
      this.fishDistance -= reelRate * dt;
      this.tension += (24 + pull * 9) * dt / this.reel().reel;
      fish.stamina -= dt * 0.34;
      if (Math.random() < dt * 6) this.sfx.reelTick();
    } else {
      this.tension -= 34 * dt;
      this.fishDistance += pull * 1.1 * dt;
      fish.stamina -= dt * 0.1;
    }
    this.tension = clamp(this.tension, 0, 100);
    // Line snap: too much tension for too long.
    if (this.tension >= this.line().snap) {
      this.overTimer += dt;
      if (this.overTimer > 0.35) {
        this.say('线断了！大鱼跑了…', 3);
        this.sfx.snap();
        this.phase = PHASE_IDLE;
        this.fish = null;
        return;
      }
    } else {
      this.overTimer = 0;
    }
    // Slack line: the fish shakes free.
    if (this.tension <= TENSION_ESCAPE_LOW) {
      this.escapeTimer += dt;
      if (this.escapeTimer > 1.2) {
        this.say('线太松，鱼脱钩了…', 3);
        this.sfx.escape();
        this.phase = PHASE_IDLE;
        this.fish = null;
        return;
      }
    } else {
      this.escapeTimer = 0;
    }
    // Landed.
    if (this.fishDistance <= 2) {
      this.landFish();
    }
  }

  landFish() {
    const fish = this.fish;
    this.catches += 1;
    this.creel.push(fish);
    this.log.push({ fish, sold: false });
    this.lastCatch = fish;
    if (!this.biggest || fish.weightKg > this.biggest.weightKg) this.biggest = fish;
    this.minutes += 10; // landing a fish takes a little of the day
    this.caughtTimer = 3.2;
    this.phase = PHASE_CAUGHT;
    this.sfx.catch();
    this.fish = null;
  }

  // ---- panels, shop and selling ----------------------------------------

  handlePanelKeys(input) {
    if (input.keyPressed('Escape') || input.keyPressed('KeyL') || input.keyPressed('KeyB') || input.keyPressed('KeyH')) {
      this.panel = null;
    }
  }

  buy(itemId) {
    const item = gearById(itemId);
    if (!item) return false;
    const kind = item.kind;
    if (this.owned[kind].includes(item.id)) {
      this.equipped[kind] = item.id;
      this.sfx.coin();
      return true;
    }
    if (this.coins < item.price) {
      this.say(`金币不够：${item.name} 要 ${item.price} 金币`, 2.5);
      return false;
    }
    this.coins -= item.price;
    this.owned[kind].push(item.id);
    this.equipped[kind] = item.id;
    this.sfx.coin();
    this.say(`已购买并装备：${item.name}`, 2.5);
    return true;
  }

  sellAll() {
    if (this.creel.length === 0) return 0;
    let total = 0;
    for (const f of this.creel) total += f.value;
    for (const entry of this.log) entry.sold = true;
    this.creel = [];
    this.coins += total;
    this.totalEarned += total;
    this.sfx.coin();
    this.say(`卖出当日收获，+${total} 金币`, 3);
    return total;
  }

  sellOne(index) {
    if (index < 0 || index >= this.creel.length) return 0;
    const fish = this.creel.splice(index, 1)[0];
    this.coins += fish.value;
    this.totalEarned += fish.value;
    const entry = this.log.find((e) => e.fish === fish && !e.sold);
    if (entry) entry.sold = true;
    this.sfx.coin();
    return fish.value;
  }

  dayValue() {
    return this.creel.reduce((sum, f) => sum + f.value, 0);
  }

  /** Mouse clicks on HUD buttons and panel buttons. Returns true if handled. */
  handleClick(x, y) {
    const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    if (this.panel === 'shop') {
      if (inside({ x: 1080, y: 66, w: 30, h: 30 })) { this.panel = null; return true; }
      const items = GEAR;
      for (let i = 0; i < items.length; i += 1) {
        const rowY = 130 + i * 52;
        if (x >= 190 && x <= 1090 && y >= rowY && y <= rowY + 46) {
          this.buy(items[i].id);
          return true;
        }
      }
      return true;
    }
    if (this.panel === 'log') {
      if (inside({ x: 1080, y: 66, w: 30, h: 30 })) { this.panel = null; return true; }
      if (inside({ x: 830, y: 622, w: 200, h: 38 })) { this.sellAll(); return true; }
      for (let i = 0; i < this.creel.length; i += 1) {
        const rowY = 150 + i * 34;
        if (x >= 190 && x <= 1090 && y >= rowY && y <= rowY + 30) {
          this.sellOne(i);
          return true;
        }
      }
      return true;
    }
    if (this.panel === 'help') {
      this.panel = null;
      return true;
    }
    if (this.phase === PHASE_TITLE) return false;
    if (inside(HUD_BUTTONS.log)) { this.panel = 'log'; return true; }
    if (inside(HUD_BUTTONS.shop)) { this.panel = 'shop'; return true; }
    if (inside(HUD_BUTTONS.help)) { this.panel = 'help'; return true; }
    return false;
  }
}
