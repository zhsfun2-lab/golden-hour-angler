// Game state: the day clock, the creel, the shop, and the fishing
// state machine (idle -> charging -> flying -> waiting -> bite -> fight
// -> caught). Panels (log / shop / help / day-end) pause the fishing.

import {
  ANGLER, BITE_WAIT, BITE_WINDOW_SECONDS, CAST, DAY, FIGHT,
  FISH, PALETTES, SHOP, SPOTS, START_GEAR, paletteForHour,
} from './config.js';
import { availableSpecies, rollFish, totalValue } from './fish.js';
import { isMuted, setMuted, sfx } from './audio.js';

// HUD button hit-boxes (canvas coords). render.js draws them here;
// world.js hit-tests them here, so the two never drift apart.
export const HUD_BUTTONS = {
  log: { x: 985, y: 10, w: 88, h: 34, label: '日志 L' },
  shop: { x: 1085, y: 10, w: 88, h: 34, label: '商店 B' },
  help: { x: 1185, y: 10, w: 88, h: 34, label: '帮助 H' },
};

// Panel frames (canvas coords).
export const PANEL = { x: 170, y: 60, w: 940, h: 600 };
export const LOG_ROW_H = 44;
export const DAYEND = { x: 360, y: 170, w: 560, h: 380 };

// Shop layout: two columns (rod+reel | line+bait), one source of truth
// for drawing (render.js) and hit-testing (handleShopClick below).
export const SHOP_ROW_H = 46;
export const SHOP_ROWS_Y = PANEL.y + 108;
export const SHOP_BUY_W = 100;
export function shopRows() {
  const rows = [];
  const cols = [
    { x: PANEL.x + 40, groups: ['rod', 'reel'] },
    { x: PANEL.x + 490, groups: ['line', 'bait'] },
  ];
  for (const col of cols) {
    let row = 0;
    for (const g of col.groups) {
      rows.push({ kind: 'header', group: g, x: col.x, y: SHOP_ROWS_Y + row * SHOP_ROW_H });
      row++;
      for (const item of SHOP.filter((s) => s.group === g)) {
        rows.push({ kind: 'item', group: g, item, x: col.x, y: SHOP_ROWS_Y + row * SHOP_ROW_H });
        row++;
      }
    }
  }
  return rows;
}
export function shopBuyRect(row) {
  return { x: row.x + 310, y: row.y + 4, w: SHOP_BUY_W, h: 32 };
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function fmtTime(clockMin) {
  const h = Math.floor(clockMin / 60);
  const m = Math.floor(clockMin % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export class World {
  constructor(rng) {
    this.rng = rng;
    this.day = 1;
    this.clockMin = DAY.START_MIN;
    this.coins = 40;
    this.creel = []; // caught fish not yet sold: {species, weight, value, stars, sold}
    this.owned = { rod: null, reel: null, line: null, bait: null };
    this.equipped = {
      rod: START_GEAR.rod,
      reel: START_GEAR.reel,
      line: START_GEAR.line,
      bait: START_GEAR.bait,
    };
    this.phase = 'idle'; // idle|charging|flying|waiting|bite|fight|caught|notice
    this.power = 0;
    this.bobber = { x: 0, y: 0, targetX: 0, flyT: 0 };
    this.spot = null;
    this.waitUntil = 0;
    this.shadow = { x: 0, y: 0, visible: false };
    this.biteTimer = 0;
    this.biteFish = null;
    this.fight = null;
    this.caughtFish = null;
    this.notice = null; // {text, t}
    this.panel = null; // null|log|shop|help|dayend
    this.dayStats = null;
    this.elapsed = 0; // seconds since boot (drives water animation)
    this.reelTickAcc = 0;
    this.stats = { casts: 0, hooks: 0, caught: 0, lost: 0, snapped: 0 };
  }

  // ---- derived gear effects ----
  castBonus() {
    return this.equipped.rod.effect.cast ?? 1;
  }
  reelBonus() {
    return this.equipped.reel.effect.reel ?? 1;
  }
  snapThreshold() {
    const line = this.equipped.line.effect.snap ?? 90;
    const rod = this.equipped.rod.effect.snap ?? 0;
    return Math.min(99, line + rod);
  }
  biteFactor() {
    return this.equipped.bait.effect.bite ?? 1;
  }
  baitEffect() {
    return this.equipped.bait.effect;
  }

  creelValue() {
    return totalValue(this.creel.filter((f) => !f.sold));
  }
  creelCount() {
    return this.creel.filter((f) => !f.sold).length;
  }

  palette() {
    const hour = Math.floor(this.clockMin / 60);
    return PALETTES[paletteForHour(hour)];
  }
  paletteName() {
    const hour = Math.floor(this.clockMin / 60);
    return PALETTES[paletteForHour(hour)].label;
  }

  // ---- main update: dt seconds, input edges from input.js ----
  update(dt, input) {
    this.elapsed += dt;
    if (this.notice) {
      this.notice.t -= dt;
      if (this.notice.t <= 0) this.notice = null;
    }
    // The clock runs while fishing; panels pause it.
    // MIN_PER_SEC is game-minutes per real second, so no /60 here.
    if (!this.panel) {
      this.clockMin += dt * DAY.MIN_PER_SEC;
    }

    if (this.panel) {
      if (input.click) this.handlePanelClick(input.click);
      for (const k of input.keys) this.handlePanelKey(k);
      return;
    }

    for (const k of input.keys) this.handleKey(k);
    if (input.click) this.handleHudClick(input.click);

    switch (this.phase) {
      case 'idle':
        if (input.pressed) this.startCharge();
        break;
      case 'charging':
        if (input.held) {
          this.power = Math.min(1, this.power + dt / CAST.CHARGE_SECONDS);
        } else if (input.released) {
          this.doCast();
        }
        break;
      case 'flying': {
        this.bobber.flyT += dt / 0.55;
        const t = Math.min(1, this.bobber.flyT);
        const sx = ANGLER.x + 60;
        const sy = ANGLER.y - 95;
        this.bobber.x = sx + (this.bobber.targetX - sx) * t;
        // arc: rise then fall into the water
        this.bobber.y = sy + (340 - sy) * t - Math.sin(t * Math.PI) * 90;
        if (t >= 1) {
          this.bobber.y = 340;
          sfx.splash();
          this.phase = 'waiting';
          this.waitUntil = this.elapsed + this.rng.range(BITE_WAIT.MIN, BITE_WAIT.MAX) * this.biteFactor();
          this.shadow.visible = true;
          this.shadow.x = this.bobber.x + this.rng.range(140, 320) * (this.rng.next() < 0.5 ? -1 : 1);
          this.shadow.y = 360 + this.rng.range(0, 120);
        }
        break;
      }
      case 'waiting': {
        // a fish shadow swims in toward the bobber
        const dx = this.bobber.x - this.shadow.x;
        this.shadow.x += Math.sign(dx) * Math.min(Math.abs(dx), 55 * dt);
        this.shadow.y += Math.sin(this.elapsed * 2) * 8 * dt;
        if (input.pressed) {
          this.notice = { text: '太早了，鱼吓跑了', t: 1.6 };
          this.phase = 'notice';
          this.shadow.visible = false;
          sfx.escape();
          break;
        }
        if (this.elapsed >= this.waitUntil) {
          const hour = Math.floor(this.clockMin / 60);
          const sp = availableSpecies(this.spot.id, hour, this.baitEffect(), this.rng);
          if (!sp) {
            // nothing in season here right now: wait a little longer
            this.waitUntil = this.elapsed + this.rng.range(2, 4);
            break;
          }
          this.biteFish = rollFish(sp, this.rng);
          this.biteTimer = BITE_WINDOW_SECONDS;
          this.phase = 'bite';
          sfx.bite();
        }
        break;
      }
      case 'bite': {
        this.biteTimer -= dt;
        if (input.pressed) {
          this.startFight();
          break;
        }
        if (this.biteTimer <= 0) {
          this.notice = { text: '跑了…', t: 1.6 };
          this.phase = 'notice';
          this.shadow.visible = false;
          this.stats.lost++;
          sfx.escape();
        }
        break;
      }
      case 'fight':
        this.updateFight(dt, input);
        break;
      case 'caught':
        if (input.pressed) {
          this.caughtFish = null;
          this.phase = 'idle';
        }
        break;
      case 'notice':
        if (input.pressed) this.phase = 'idle';
        else if (!this.notice) this.phase = 'idle';
        break;
      default:
        break;
    }

    // Day end: only once the player is free (never mid-fight).
    if (this.clockMin >= DAY.END_MIN && (this.phase === 'idle' || this.phase === 'notice')) {
      this.endDay();
    }
  }

  startCharge() {
    this.phase = 'charging';
    this.power = 0;
  }

  doCast() {
    const dist = CAST.MIN_DIST + (CAST.MAX_DIST - CAST.MIN_DIST) * this.power * this.castBonus();
    const clamped = Math.min(CAST.MAX_DIST, dist);
    this.spot = SPOTS.find((s) => clamped >= s.min && clamped < s.max) || SPOTS[SPOTS.length - 1];
    this.bobber.targetX = ANGLER.x + 60 + clamped;
    this.bobber.x = ANGLER.x + 60;
    this.bobber.y = ANGLER.y - 95;
    this.bobber.flyT = 0;
    this.phase = 'flying';
    this.stats.casts++;
    sfx.cast();
  }

  startFight() {
    const f = this.biteFish;
    this.fight = {
      fish: f,
      distance: this.bobber.targetX - (ANGLER.x + 60),
      tension: 45,
      stamina: 1,
      snapHold: 0,
      slackHold: 0,
      surge: 0,
      surgeTimer: this.rng.range(1.2, 2.5),
      reeling: false,
    };
    this.phase = 'fight';
    this.stats.hooks++;
  }

  updateFight(dt, input) {
    const fg = this.fight;
    const f = fg.fish;
    const mult = f.species.fight;
    fg.reeling = input.held;

    // Surges: big fish suddenly pull hard for a moment.
    fg.surgeTimer -= dt;
    if (fg.surgeTimer <= 0) {
      fg.surge = this.rng.range(0.7, 1.4);
      fg.surgeTimer = this.rng.range(1.5, 3.0);
    } else {
      fg.surge = Math.max(0, fg.surge - dt * 1.4);
    }

    if (fg.reeling) {
      fg.tension += (26 + 14 * mult + fg.surge * 22) * dt;
      const reel = FIGHT.BASE_REEL_SPEED * this.reelBonus();
      fg.distance -= reel * dt;
      if (fg.tension >= FIGHT.GREEN_LOW && fg.tension <= FIGHT.GREEN_HIGH) {
        fg.stamina -= FIGHT.STAMINA_DRAIN * dt;
      }
      this.reelTickAcc += dt;
      if (this.reelTickAcc > 0.12) {
        this.reelTickAcc = 0;
        sfx.reelTick();
      }
    } else {
      fg.tension -= 34 * dt;
      fg.distance += (FIGHT.FISH_PULL * mult + fg.surge * 90) * dt;
      fg.distance = Math.min(fg.distance, CAST.MAX_DIST + 120);
    }
    fg.tension = Math.max(0, Math.min(100, fg.tension));

    // Snap: tension held at/above the line's threshold.
    if (fg.tension >= this.snapThreshold()) {
      fg.snapHold += dt;
      if (fg.snapHold >= FIGHT.SNAP_HOLD_SECONDS) {
        this.notice = { text: '断线了！', t: 1.8 };
        this.phase = 'notice';
        this.fight = null;
        this.shadow.visible = false;
        this.stats.snapped++;
        sfx.snap();
        return;
      }
    } else {
      fg.snapHold = 0;
    }
    // Slack: tension held near zero, the hook slips out.
    if (fg.tension <= FIGHT.SLACK_TENSION) {
      fg.slackHold += dt;
      if (fg.slackHold >= FIGHT.SLACK_HOLD_SECONDS) {
        this.notice = { text: '脱钩了！', t: 1.8 };
        this.phase = 'notice';
        this.fight = null;
        this.shadow.visible = false;
        this.stats.lost++;
        sfx.escape();
        return;
      }
    } else {
      fg.slackHold = 0;
    }

    // Caught: reeled all the way in, or fought to exhaustion.
    if (fg.distance <= 0 || fg.stamina <= 0) {
      this.creel.push({ ...f, sold: false });
      this.caughtFish = f;
      this.phase = 'caught';
      this.fight = null;
      this.shadow.visible = false;
      this.stats.caught++;
      sfx.catch();
    }
  }

  // ---- keyboard ----
  handleKey(k) {
    if (k === 'l' || k === 'L') this.panel = 'log';
    else if (k === 'b' || k === 'B') this.panel = 'shop';
    else if (k === 'h' || k === 'H') this.panel = 'help';
    else if (k === 'm' || k === 'M') {
      setMuted(!isMuted());
    }
  }

  handlePanelKey(k) {
    if (k === 'Escape' || k === 'l' || k === 'L' || k === 'b' || k === 'B' || k === 'h' || k === 'H') {
      this.panel = null;
    }
  }

  // ---- mouse: HUD buttons (no panel open) ----
  handleHudClick(pt) {
    if (inRect(pt.x, pt.y, HUD_BUTTONS.log)) {
      this.panel = 'log';
      sfx.click();
    } else if (inRect(pt.x, pt.y, HUD_BUTTONS.shop)) {
      this.panel = 'shop';
      sfx.click();
    } else if (inRect(pt.x, pt.y, HUD_BUTTONS.help)) {
      this.panel = 'help';
      sfx.click();
    }
  }

  // ---- mouse: inside an open panel ----
  handlePanelClick(pt) {
    // close X, top right of the open panel (day-end uses its own frame)
    const frame = this.panel === 'dayend' ? DAYEND : PANEL;
    const close = { x: frame.x + frame.w - 52, y: frame.y + 8, w: 40, h: 32 };
    if (inRect(pt.x, pt.y, close)) {
      if (this.panel === 'dayend') this.nextDay();
      else this.panel = null;
      sfx.click();
      return;
    }
    if (this.panel === 'log') this.handleLogClick(pt);
    else if (this.panel === 'shop') this.handleShopClick(pt);
    else if (this.panel === 'dayend') {
      const btn = { x: DAYEND.x + DAYEND.w / 2 - 110, y: DAYEND.y + DAYEND.h - 76, w: 220, h: 44 };
      if (inRect(pt.x, pt.y, btn)) this.nextDay();
    }
  }

  handleLogClick(pt) {
    const unsold = this.creel.filter((f) => !f.sold);
    // sell-all button, bottom right of the panel
    const sellAll = { x: PANEL.x + PANEL.w - 250, y: PANEL.y + PANEL.h - 64, w: 210, h: 44 };
    if (inRect(pt.x, pt.y, sellAll) && unsold.length > 0) {
      const sum = totalValue(unsold);
      unsold.forEach((f) => { f.sold = true; });
      this.coins += sum;
      sfx.coin();
      return;
    }
    // per-row sell buttons
    const rowsY = PANEL.y + 132;
    unsold.forEach((f, i) => {
      const row = { x: PANEL.x + PANEL.w - 170, y: rowsY + i * LOG_ROW_H + 4, w: 84, h: 32 };
      if (inRect(pt.x, pt.y, row)) {
        f.sold = true;
        this.coins += f.value;
        sfx.coin();
      }
    });
  }

  handleShopClick(pt) {
    for (const row of shopRows()) {
      if (row.kind !== 'item') continue;
      const buy = shopBuyRect(row);
      if (!inRect(pt.x, pt.y, buy)) continue;
      const item = row.item;
      const g = row.group;
      if (this.owned[g] === item.id) return; // already owned
      if (this.coins < item.price) {
        sfx.denied();
        return;
      }
      this.coins -= item.price;
      this.owned[g] = item.id;
      this.equipped[g] = { name: item.name, effect: item.effect };
      sfx.buy();
      return;
    }
  }

  // ---- day end ----
  endDay() {
    const unsold = this.creel.filter((f) => !f.sold);
    const autoSold = totalValue(unsold);
    unsold.forEach((f) => { f.sold = true; });
    this.coins += autoSold;
    this.dayStats = {
      day: this.day,
      caught: this.stats.caught,
      earned: autoSold,
      coins: this.coins,
    };
    this.panel = 'dayend';
    this.phase = 'idle';
  }

  nextDay() {
    this.day++;
    this.clockMin = DAY.START_MIN;
    this.creel = [];
    this.stats.caught = 0;
    this.stats.lost = 0;
    this.stats.snapped = 0;
    this.dayStats = null;
    this.panel = null;
    this.phase = 'idle';
  }
}
