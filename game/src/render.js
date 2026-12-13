// Every pixel of Golden Hour Angler: sky, water, dock, angler, line, fish,
// HUD, panels and cards. All art is drawn in code, so the game needs no
// image files and works fully offline.
import {
  VIEW, WATER_TOP, DOCK_X, PHASES, phaseAt, clockText, GEAR,
  TENSION_GREEN_LOW, TENSION_GREEN_HIGH,
} from './config.js';
import { zoneAt, fishLabel, rarityStars } from './fish.js';
import { clamp, smooth } from './random.js';
import {
  PHASE_TITLE, PHASE_CHARGING, PHASE_CASTING, PHASE_WAITING, PHASE_BITE,
  PHASE_FIGHT, PHASE_CAUGHT, PHASE_DAYOVER, HUD_BUTTONS,
} from './world.js';

const FONT = '"Noto Sans CJK SC", "Noto Sans", sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = `${weight || 'bold'} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function lerpColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

// ---- fish ---------------------------------------------------------------

/** Draw one fish of `species`, centred at (x, y), `size` long, nose pointing right. */
export function drawFish(ctx, species, x, y, size, angle, flip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle || 0);
  ctx.scale(flip ? -1 : 1, flip ? -1 : 1);
  const len = size;
  const h = len * species.body;
  // Tail.
  ctx.fillStyle = species.color;
  ctx.beginPath();
  if (species.tail === 'fancy') {
    ctx.moveTo(-len * 0.42, 0);
    ctx.quadraticCurveTo(-len * 0.75, -h * 0.9, -len * 0.72, 0);
    ctx.quadraticCurveTo(-len * 0.75, h * 0.9, -len * 0.42, 0);
  } else if (species.tail === 'fork') {
    ctx.moveTo(-len * 0.42, 0);
    ctx.lineTo(-len * 0.68, -h * 0.75);
    ctx.lineTo(-len * 0.58, 0);
    ctx.lineTo(-len * 0.68, h * 0.75);
    ctx.closePath();
  } else {
    ctx.moveTo(-len * 0.42, 0);
    ctx.quadraticCurveTo(-len * 0.66, -h * 0.7, -len * 0.62, 0);
    ctx.quadraticCurveTo(-len * 0.66, h * 0.7, -len * 0.42, 0);
  }
  ctx.fill();
  // Body.
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, species.color);
  grad.addColorStop(1, species.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pattern.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.clip();
  if (species.pattern === 'bars') {
    ctx.fillStyle = 'rgba(60,40,10,0.55)';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(-len * 0.28 + i * len * 0.14, -h * 0.6, len * 0.05, h * 1.2);
  } else if (species.pattern === 'spots') {
    ctx.fillStyle = 'rgba(220,235,200,0.8)';
    for (let i = 0; i < 9; i += 1) {
      ctx.beginPath();
      ctx.arc(-len * 0.32 + (i % 3) * len * 0.3, (i < 3 ? -h * 0.22 : i < 6 ? h * 0.05 : h * 0.28), len * 0.035, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'patches') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [px, py, pr] of [[-0.2, -0.12, 0.11], [0.08, 0.14, 0.09], [0.24, -0.08, 0.07]]) {
      ctx.beginPath();
      ctx.arc(px * len, py * h, pr * len, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(200,60,20,0.7)';
    ctx.beginPath();
    ctx.arc(-len * 0.05, -h * 0.05, len * 0.07, 0, Math.PI * 2);
    ctx.fill();
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(90,50,10,0.35)';
    ctx.lineWidth = 1.5;
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        ctx.beginPath();
        ctx.arc(-len * 0.34 + col * len * 0.15, -h * 0.28 + row * h * 0.28, len * 0.07, 0, Math.PI);
        ctx.stroke();
      }
    }
  } else if (species.pattern === 'gill') {
    ctx.fillStyle = 'rgba(40,30,60,0.6)';
    ctx.beginPath();
    ctx.ellipse(-len * 0.18, 0, len * 0.05, h * 0.32, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,120,40,0.85)';
    ctx.beginPath();
    ctx.arc(-len * 0.3, 0, len * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dorsal fin.
  ctx.fillStyle = species.color;
  ctx.beginPath();
  ctx.moveTo(-len * 0.08, -h * 0.42);
  ctx.quadraticCurveTo(len * 0.05, -h * 0.95, len * 0.18, -h * 0.4);
  ctx.closePath();
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(len * 0.32, -h * 0.12, len * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(len * 0.33, -h * 0.12, len * 0.022, 0, Math.PI * 2);
  ctx.fill();
  // Whiskers for the catfish.
  if (species.pattern === 'whiskers') {
    ctx.strokeStyle = '#dfe8ea';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(len * 0.48, h * 0.08);
    ctx.quadraticCurveTo(len * 0.62, h * 0.3, len * 0.7, h * 0.42);
    ctx.moveTo(len * 0.48, h * 0.02);
    ctx.quadraticCurveTo(len * 0.6, -h * 0.18, len * 0.68, -h * 0.32);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ---- scene ----------------------------------------------------------------

function drawSky(ctx, world) {
  const phase = PHASES[phaseAt(world.minutes)];
  const g = ctx.createLinearGradient(0, 0, 0, WATER_TOP);
  g.addColorStop(0, phase.skyTop);
  g.addColorStop(0.55, phase.skyMid);
  g.addColorStop(1, phase.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, WATER_TOP + 1);
  // Sun or moon.
  const sunX = 980;
  const sunY = phase.sunY;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 110);
  glow.addColorStop(0, phase.sun);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 110, sunY - 110, 220, 220);
  ctx.fillStyle = phase.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, phaseAt(world.minutes) === 'night' ? 30 : 42, 0, Math.PI * 2);
  ctx.fill();
  if (phaseAt(world.minutes) === 'night') {
    ctx.fillStyle = '#8a94b8';
    ctx.beginPath();
    ctx.arc(sunX - 12, sunY - 8, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stars at night.
  if (phaseAt(world.minutes) === 'night') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 70; i += 1) {
      const sx = (i * 173 + 41) % VIEW.width;
      const sy = (i * 97 + 13) % 240;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(world.clock * 0.8 + i));
      ctx.globalAlpha = tw;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Clouds drift slowly.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + world.clock * (6 + i * 2)) % (VIEW.width + 360)) - 180;
    const cy = 52 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 86, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 52, cy + 8, 60, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 56, cy + 8, 54, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = phase.hills;
  ctx.beginPath();
  ctx.moveTo(0, WATER_TOP);
  ctx.quadraticCurveTo(180, WATER_TOP - 92, 420, WATER_TOP - 38);
  ctx.quadraticCurveTo(640, WATER_TOP - 96, 880, WATER_TOP - 30);
  ctx.quadraticCurveTo(1100, WATER_TOP - 70, VIEW.width, WATER_TOP - 40);
  ctx.lineTo(VIEW.width, WATER_TOP);
  ctx.closePath();
  ctx.fill();
  // A few pine silhouettes on the hills.
  ctx.fillStyle = phase.hills;
  for (const [tx, ts] of [[150, 26], [210, 34], [980, 30], [1050, 22], [1150, 28]]) {
    ctx.beginPath();
    ctx.moveTo(tx, WATER_TOP - 52 - ts);
    ctx.lineTo(tx - ts * 0.42, WATER_TOP - 40);
    ctx.lineTo(tx + ts * 0.42, WATER_TOP - 40);
    ctx.closePath();
    ctx.fill();
  }
  // Morning / dusk mist over the waterline.
  if (phase.mist > 0) {
    ctx.fillStyle = `rgba(255,240,220,${phase.mist * 0.28})`;
    ctx.fillRect(0, WATER_TOP - 26, VIEW.width, 30);
  }
}

function drawWater(ctx, world) {
  const phase = PHASES[phaseAt(world.minutes)];
  const g = ctx.createLinearGradient(0, WATER_TOP, 0, VIEW.height);
  g.addColorStop(0, phase.waterTop);
  g.addColorStop(1, phase.waterDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_TOP, VIEW.width, VIEW.height - WATER_TOP);
  // Sun glitter on the water.
  const sunX = 980;
  ctx.fillStyle = 'rgba(255,220,140,0.35)';
  for (let i = 0; i < 26; i += 1) {
    const wy = WATER_TOP + 14 + i * 14;
    const wob = Math.sin(world.clock * 1.4 + i * 1.7) * 26;
    const ww = 60 + (i * 7) % 90;
    ctx.fillRect(sunX - ww / 2 + wob, wy, ww, 3);
  }
  // Wave lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row += 1) {
    const wy = WATER_TOP + 34 + row * 52;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 16) {
      const yy = wy + Math.sin(x * 0.02 + world.clock * 1.1 + row * 2.1) * 4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Lily pads.
  ctx.fillStyle = '#2e7a3e';
  for (const [lx, ly, ls] of [[1180, 640, 34], [1120, 690, 26], [700, 660, 30], [520, 690, 24]]) {
    ctx.beginPath();
    ctx.ellipse(lx, ly, ls, ls * 0.36, 0, 0.3, Math.PI * 2 - 0.6);
    ctx.fill();
  }
  // Reeds at the right edge.
  ctx.strokeStyle = '#2a5a34';
  ctx.lineWidth = 5;
  for (let i = 0; i < 7; i += 1) {
    const rx = 1210 + i * 10;
    const sway = Math.sin(world.clock * 0.9 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(rx, WATER_TOP + 130);
    ctx.quadraticCurveTo(rx + sway, WATER_TOP + 40, rx + sway * 1.6, WATER_TOP - 30 - (i % 3) * 18);
    ctx.stroke();
  }
  // Ambient fish shadows under the surface.
  for (const f of world.ambient) {
    ctx.fillStyle = 'rgba(10,30,50,0.28)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + Math.sin(f.wobble) * 3, f.size, f.size * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDockAndAngler(ctx, world) {
  // Dock planks.
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(0, 330, 330, 14);
  ctx.fillStyle = '#7d5a36';
  for (let i = 0; i < 6; i += 1) ctx.fillRect(8 + i * 54, 330, 46, 14);
  ctx.fillStyle = '#54371d';
  ctx.fillRect(20, 344, 12, 60);
  ctx.fillRect(300, 344, 12, 60);
  // The angler: hat, head, body, legs, arms to the rod.
  const ax = DOCK_X;
  const ay = 330;
  ctx.fillStyle = '#3a3f4a'; // legs
  ctx.fillRect(ax - 12, ay - 62, 10, 62);
  ctx.fillRect(ax + 2, ay - 62, 10, 62);
  ctx.fillStyle = '#c96a3a'; // boots
  ctx.fillRect(ax - 14, ay - 6, 14, 6);
  ctx.fillRect(ax + 2, ay - 6, 14, 6);
  ctx.fillStyle = '#4a7a5a'; // jacket
  rr(ctx, ax - 20, ay - 118, 40, 58, 8);
  ctx.fill();
  ctx.fillStyle = '#e8b98a'; // head
  ctx.beginPath();
  ctx.arc(ax, ay - 132, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a2a'; // hat
  ctx.beginPath();
  ctx.ellipse(ax, ay - 142, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(ax - 12, ay - 156, 24, 14);
  // Arm + rod. The rod tip moves with the phase.
  let tipX = 452;
  let tipY = 208;
  if (world.phase === PHASE_CHARGING) {
    const pull = world.power * 60;
    tipX = 452 - pull;
    tipY = 208 - pull * 0.5;
  } else if (world.phase === PHASE_CASTING) {
    const t = smooth(world.castAnim / 0.55);
    tipX = 452 + t * 120;
    tipY = 208 - t * 60;
  } else if (world.phase === PHASE_WAITING || world.phase === PHASE_BITE || world.phase === PHASE_FIGHT) {
    tipX = world.bobber.x - 260;
    tipY = 236;
  }
  const handX = ax + 22;
  const handY = ay - 100;
  ctx.strokeStyle = '#e8b98a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(ax + 8, ay - 108);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  // Rod.
  ctx.strokeStyle = '#5a3a1a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(handX - 26, handY + 16);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(handX - 26, handY + 16);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  return { tipX, tipY };
}

function drawLineAndBobber(ctx, world, tip) {
  const showLine = [PHASE_CASTING, PHASE_WAITING, PHASE_BITE, PHASE_FIGHT].includes(world.phase);
  if (!showLine) return;
  let endX = world.bobber.x;
  let endY = world.bobber.y;
  let sag = 26;
  if (world.phase === PHASE_CASTING) {
    const t = smooth(world.castAnim / 0.55);
    endX = tip.tipX + (world.bobber.x - tip.tipX) * t;
    endY = tip.tipY + (world.bobber.y - tip.tipY) * t - Math.sin(t * Math.PI) * 90;
    sag = 0;
  }
  if (world.phase === PHASE_BITE || world.phase === PHASE_FIGHT) sag = 2;
  ctx.strokeStyle = world.phase === PHASE_FIGHT ? '#ffe9a8' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = world.phase === PHASE_FIGHT ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY);
  ctx.quadraticCurveTo((tip.tipX + endX) / 2, Math.max(tip.tipY, endY) + sag, endX, endY);
  ctx.stroke();
  // Ripples around the bobber.
  const rippleR = ((world.clock * 22) % 34) + 8;
  ctx.strokeStyle = `rgba(255,255,255,${0.5 - rippleR / 90})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(endX, endY + 4, rippleR, rippleR * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  // The bobber: red and white, dipped when a fish bites.
  const dip = world.phase === PHASE_BITE ? 7 + Math.sin(world.clock * 14) * 3 : 0;
  ctx.save();
  ctx.translate(endX, endY + dip);
  if (world.phase === PHASE_BITE) ctx.rotate(0.5);
  ctx.fillStyle = '#e33';
  ctx.beginPath();
  ctx.arc(0, -6, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, 2, 8, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#222';
  ctx.fillRect(-1, -16, 2, 8);
  ctx.restore();
  // Bite alert.
  if (world.phase === PHASE_BITE) {
    const pulse = 1 + Math.sin(world.clock * 12) * 0.12;
    ctx.save();
    ctx.translate(endX, endY - 66);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b3541e';
    ctx.lineWidth = 4;
    ctx.stroke();
    text(ctx, '!', 0, 2, 34, '#a33d00', 'center');
    ctx.restore();
    text(ctx, '咬钩了！按 空格 / 点击 提竿', endX, endY - 108, 22, '#fff', 'center');
    ctx.strokeStyle = 'rgba(255,210,62,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(endX, endY, 30 + Math.sin(world.clock * 10) * 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The hooked fish thrashing at the surface during the fight.
  if (world.phase === PHASE_FIGHT && world.fish) {
    const thrash = Math.sin(world.clock * 16) * 6;
    const fx = endX + thrash;
    const fy = endY - 6 + Math.abs(Math.sin(world.clock * 9)) * -8;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(fx, endY + 4, 26 + Math.sin(world.clock * 8) * 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    drawFish(ctx, world.fish.species, fx, fy, 74, Math.sin(world.clock * 10) * 0.35, false);
  }
  // Approaching fish shadows while waiting.
  if (world.phase === PHASE_WAITING) {
    for (let i = 0; i < 3; i += 1) {
      const d = 1 - world.approach;
      const sx = endX + (i - 1) * 90 + d * 160 * (i % 2 === 0 ? 1 : -1);
      const sy = endY + 26 + i * 18;
      ctx.fillStyle = 'rgba(10,30,50,0.35)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 26, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- HUD ------------------------------------------------------------------

function drawHud(ctx, world) {
  ctx.fillStyle = 'rgba(10,20,36,0.72)';
  rr(ctx, 0, 0, VIEW.width, 52, 0);
  ctx.fill();
  text(ctx, `第 ${world.day} 天`, 18, 27, 20, '#fff');
  text(ctx, `${clockText(world.minutes)} · ${PHASES[phaseAt(world.minutes)].label}`, 96, 27, 20, '#ffd98a');
  // Coins.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(268, 26, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6d00';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('¥', 268, 27);
  text(ctx, `${world.coins} 金币`, 286, 27, 20, '#ffd23e');
  // Catches.
  text(ctx, `钓获 ${world.catches} 条`, 430, 27, 20, '#fff');
  text(ctx, `鱼篓价值 ${world.dayValue()} 金币`, 560, 27, 20, '#9fe8ff');
  if (world.biggest) {
    text(ctx, `最大 ${fishLabel(world.biggest)}`, 740, 27, 18, '#c9d4d6');
  }
  // Buttons.
  for (const key of Object.keys(HUD_BUTTONS)) {
    const b = HUD_BUTTONS[key];
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 17, '#fff', 'center');
  }
  // Context hint along the bottom.
  const hints = {
    [PHASE_TITLE]: '按 空格 或点击 开始钓鱼',
    idle: '按住 空格（或鼠标）蓄力，松开抛竿 · L 日志 · B 商店 · H 帮助',
    [PHASE_CHARGING]: '松开抛竿！抛得越远，水越深，鱼越大',
    [PHASE_CASTING]: '…',
    [PHASE_WAITING]: '等鱼咬钩… 看到浮漂下沉、出现 ! 就立刻提竿',
    [PHASE_BITE]: '咬钩了！按 空格 / 点击 提竿！',
    [PHASE_FIGHT]: '按住收线，松开泄力：保持张力在绿色区！',
    [PHASE_CAUGHT]: '按 空格 继续钓鱼',
    [PHASE_DAYOVER]: '按 空格 开始新的一天',
  };
  const hint = hints[world.phase] || '';
  if (hint) {
    ctx.font = `bold 18px ${FONT}`;
    const tw = ctx.measureText(hint).width;
    ctx.fillStyle = 'rgba(10,20,36,0.6)';
    rr(ctx, (VIEW.width - tw) / 2 - 16, VIEW.height - 40, tw + 32, 30, 15);
    ctx.fill();
    text(ctx, hint, VIEW.width / 2, VIEW.height - 24, 18, '#fff', 'center');
  }
  // Cast power bar.
  if (world.phase === PHASE_CHARGING) {
    const bx = 330;
    const by = 560;
    const bw = 300;
    ctx.fillStyle = 'rgba(10,20,36,0.7)';
    rr(ctx, bx - 10, by - 34, bw + 20, 66, 10);
    ctx.fill();
    text(ctx, '抛投力度', bx, by - 18, 16, '#fff');
    ctx.fillStyle = '#223';
    rr(ctx, bx, by, bw, 16, 8);
    ctx.fill();
    const pw = bw * world.power;
    const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    pg.addColorStop(0, '#7ec850');
    pg.addColorStop(0.7, '#ffd23e');
    pg.addColorStop(1, '#e33');
    ctx.fillStyle = pg;
    rr(ctx, bx, by, Math.max(8, pw), 16, 8);
    ctx.fill();
    const dist = Math.round(8 + world.power * world.rod().range);
    text(ctx, `约 ${dist} 米 · ${zoneAt(dist).name}`, bx + bw + 12, by + 8, 18, '#fff');
  }
  // Tension gauge during the fight.
  if (world.phase === PHASE_FIGHT && world.fish) {
    const gx = 1210;
    const gy = 120;
    const gh = 300;
    ctx.fillStyle = 'rgba(10,20,36,0.7)';
    rr(ctx, gx - 34, gy - 34, 96, gh + 76, 12);
    ctx.fill();
    text(ctx, '线张力', gx + 14, gy - 14, 17, '#fff', 'center');
    ctx.fillStyle = '#223';
    rr(ctx, gx, gy, 28, gh, 8);
    ctx.fill();
    const greenTop = gy + gh * (1 - TENSION_GREEN_HIGH / 100);
    const greenH = gh * ((TENSION_GREEN_HIGH - TENSION_GREEN_LOW) / 100);
    ctx.fillStyle = 'rgba(80,200,90,0.75)';
    rr(ctx, gx, greenTop, 28, greenH, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,60,60,0.8)';
    rr(ctx, gx, gy, 28, gh * 0.08, 6);
    ctx.fill();
    const ty = gy + gh * (1 - world.tension / 100);
    ctx.fillStyle = world.tension >= world.line().snap ? '#ff4040' : '#fff';
    ctx.beginPath();
    ctx.moveTo(gx - 8, ty);
    ctx.lineTo(gx + 36, ty);
    ctx.lineTo(gx + 14, ty - 8);
    ctx.lineTo(gx + 14, ty + 8);
    ctx.closePath();
    ctx.fill();
    text(ctx, `${Math.round(world.tension)}`, gx + 14, gy + gh + 18, 18, '#fff', 'center');
    const remain = Math.max(0, world.fishDistance);
    text(ctx, `距离 ${remain.toFixed(0)} 米`, gx + 14, gy + gh + 44, 16, '#9fe8ff', 'center');
    text(ctx, world.fish.species.name, gx + 14, gy + gh + 66, 16, '#ffd98a', 'center');
  }
  // Toast.
  if (world.toast && world.clock < world.toastUntil) {
    ctx.font = `bold 20px ${FONT}`;
    const tw = ctx.measureText(world.toast).width;
    ctx.fillStyle = 'rgba(10,20,36,0.75)';
    rr(ctx, (VIEW.width - tw) / 2 - 18, 66, tw + 36, 38, 10);
    ctx.fill();
    text(ctx, world.toast, VIEW.width / 2, 86, 20, '#fff', 'center');
  }
}

// ---- cards and panels -----------------------------------------------------

function panelFrame(ctx, title, sub) {
  ctx.fillStyle = 'rgba(8,16,30,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#f4ead2';
  rr(ctx, 170, 54, 940, 612, 16);
  ctx.fill();
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 3;
  rr(ctx, 170, 54, 940, 612, 16);
  ctx.stroke();
  text(ctx, title, 640, 92, 30, '#3a2a12', 'center');
  if (sub) text(ctx, sub, 640, 122, 17, '#7a5a2a', 'center');
  ctx.fillStyle = '#3a2a12';
  rr(ctx, 1080, 66, 30, 30, 6);
  ctx.fill();
  text(ctx, '×', 1095, 82, 22, '#fff', 'center');
}

function drawCatchCard(ctx, world) {
  const fish = world.lastCatch;
  if (!fish) return;
  ctx.fillStyle = 'rgba(8,16,30,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = 640;
  const cy = 330;
  ctx.fillStyle = '#fff8e6';
  rr(ctx, cx - 260, cy - 150, 520, 300, 18);
  ctx.fill();
  ctx.strokeStyle = '#c98a2a';
  ctx.lineWidth = 4;
  rr(ctx, cx - 260, cy - 150, 520, 300, 18);
  ctx.stroke();
  text(ctx, '钓到了！', cx, cy - 116, 30, '#b3541e', 'center');
  drawFish(ctx, fish.species, cx, cy - 40, 210, -0.06, false);
  text(ctx, fish.species.name, cx, cy + 28, 30, '#223', 'center');
  text(ctx, rarityStars(fish.species) + '  ' + fish.species.rarityName, cx, cy + 62, 20, '#b3541e', 'center');
  text(ctx, `${fish.weightKg.toFixed(2)} kg · 价值 ${fish.value} 金币`, cx, cy + 94, 22, '#223', 'center');
  text(ctx, `今日钓获 ${world.catches} 条 · 按 空格 继续`, cx, cy + 128, 17, '#7a5a2a', 'center');
}

function drawLogPanel(ctx, world) {
  panelFrame(ctx, '当日收获日志', `第 ${world.day} 天 · 点击一行可单独卖出`);
  const rows = world.log;
  if (rows.length === 0) {
    text(ctx, '今天还没钓到鱼，快去抛竿吧！', 640, 300, 22, '#7a5a2a', 'center');
  }
  const startY = 150;
  for (let i = 0; i < rows.length && i < 12; i += 1) {
    const entry = rows[i];
    const y = startY + i * 34;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(120,90,40,0.08)';
      ctx.fillRect(190, y, 900, 30);
    }
    drawFish(ctx, entry.fish.species, 230, y + 15, 56, 0, false);
    text(ctx, entry.fish.species.name, 270, y + 16, 19, '#223');
    text(ctx, `${entry.fish.weightKg.toFixed(2)} kg`, 470, y + 16, 19, '#223');
    text(ctx, `${entry.fish.value} 金币`, 620, y + 16, 19, '#223');
    text(ctx, rarityStars(entry.fish.species), 760, y + 16, 19, '#b3541e');
    text(ctx, entry.sold ? '已卖出' : '在鱼篓中', 920, y + 16, 19, entry.sold ? '#7a7a7a' : '#2a7a3a');
    text(ctx, '卖出 ›', 1072, y + 16, 18, '#b3541e', 'right');
  }
  if (rows.length > 12) text(ctx, `… 还有 ${rows.length - 12} 条`, 640, startY + 12 * 34 + 10, 17, '#7a5a2a', 'center');
  const total = rows.length;
  const value = rows.reduce((s, e) => s + e.fish.value, 0);
  text(ctx, `今日共 ${total} 条 · 总价值 ${value} 金币 · 鱼篓中 ${world.creel.length} 条`, 640, 592, 20, '#223', 'center');
  ctx.fillStyle = world.creel.length > 0 ? '#2a7a3a' : '#999';
  rr(ctx, 830, 622, 200, 38, 10);
  ctx.fill();
  text(ctx, `卖出全部 +${world.dayValue()} 金币`, 930, 642, 19, '#fff', 'center');
}

function drawShopPanel(ctx, world) {
  panelFrame(ctx, '渔具商店', `金币 ${world.coins} · 点击购买或装备`);
  const kinds = { rod: '鱼竿', reel: '渔轮', line: '钓线', bait: '鱼饵' };
  let lastKind = '';
  for (let i = 0; i < GEAR.length; i += 1) {
    const item = GEAR[i];
    const y = 130 + i * 52;
    if (item.kind !== lastKind) {
      lastKind = item.kind;
      text(ctx, kinds[item.kind], 200, y + 8, 17, '#b3541e');
    }
    const owned = world.owned[item.kind].includes(item.id);
    const equipped = world.equipped[item.kind] === item.id;
    ctx.fillStyle = equipped ? 'rgba(42,122,58,0.14)' : 'rgba(120,90,40,0.06)';
    rr(ctx, 190, y, 900, 46, 8);
    ctx.fill();
    text(ctx, item.name, 270, y + 24, 20, '#223');
    text(ctx, item.desc, 430, y + 24, 17, '#5a4a2a');
    if (equipped) {
      text(ctx, '✓ 已装备', 980, y + 24, 18, '#2a7a3a');
    } else if (owned) {
      text(ctx, '已拥有 · 点击装备', 980, y + 24, 18, '#2a7a3a');
    } else {
      ctx.fillStyle = world.coins >= item.price ? '#b3541e' : '#999';
      rr(ctx, 950, y + 8, 120, 30, 8);
      ctx.fill();
      text(ctx, `${item.price} 金币`, 1010, y + 24, 18, '#fff', 'center');
    }
  }
}

function drawHelpPanel(ctx) {
  panelFrame(ctx, '怎么玩', 'Golden Hour Angler · 金色时刻垂钓');
  const lines = [
    ['抛竿', '按住 空格 或鼠标蓄力，松开抛竿。力度越大抛得越远；深水区有大鱼。'],
    ['等鱼', '浮漂落水后耐心等。鱼影会游向浮漂；不同时间、不同钓点，鱼不一样。'],
    ['咬钩', '浮漂下沉、出现 ! 时，立刻按 空格 或点击提竿。太早会吓跑鱼，太晚鱼就跑了。'],
    ['收线', '按住收线、松开泄力，把张力保持在绿色区：太高会断线，太松会脱钩。'],
    ['收获', '钓到的鱼进鱼篓。按 L 看当日日志、卖鱼换金币；按 B 去商店买更好的竿、轮、线和饵。'],
    ['时间', '一天从早上 6 点到晚上 8 点。清晨和黄昏有金锦鲤，夜里深水有午夜梭子鱼。'],
    ['按键', '空格/点击：抛竿 · 提竿 · 收线　L 日志　B 商店　H 帮助　M 静音'],
  ];
  let y = 170;
  for (const [head, body] of lines) {
    text(ctx, head, 240, y, 20, '#b3541e');
    text(ctx, body, 330, y, 18, '#223');
    y += 56;
  }
  text(ctx, '点击任意处关闭', 640, 620, 17, '#7a5a2a', 'center');
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(8,16,30,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, '金色时刻 · 垂钓', 640, 250, 64, '#fff', 'center');
  text(ctx, 'GOLDEN HOUR ANGLER', 640, 306, 22, '#ffd98a', 'center');
  text(ctx, '抛竿 · 等鱼 · 搏鱼 · 卖鱼 —— 在湖边度过完整的一天', 640, 356, 22, '#fff', 'center');
  const pulse = 0.75 + Math.sin(world.clock * 3) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, '按 空格 或点击 开始', 640, 430, 26, '#ffd23e', 'center');
  ctx.globalAlpha = 1;
  text(ctx, '空格/鼠标抛竿提竿收线 · L 日志 · B 商店 · H 帮助', 640, 480, 18, '#e8ecff', 'center');
}

function drawDayOver(ctx, world) {
  ctx.fillStyle = 'rgba(8,16,30,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, `第 ${world.day} 天结束了`, 640, 230, 44, '#fff', 'center');
  const earned = world.totalEarned;
  text(ctx, `今日钓获 ${world.log.length} 条 · 累计赚到 ${earned} 金币`, 640, 300, 24, '#ffd98a', 'center');
  if (world.biggest) text(ctx, `今天最大的鱼：${fishLabel(world.biggest)}`, 640, 344, 22, '#fff', 'center');
  if (world.creel.length > 0) text(ctx, `鱼篓里还有 ${world.creel.length} 条鱼没卖，明天继续`, 640, 384, 20, '#9fe8ff', 'center');
  text(ctx, '按 空格 开始新的一天', 640, 460, 26, '#ffd23e', 'center');
}

// ---- entry point ----------------------------------------------------------

export function drawWorld(ctx, world) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, world);
  drawWater(ctx, world);
  const tip = drawDockAndAngler(ctx, world);
  drawLineAndBobber(ctx, world, tip);
  // Zone label where the bobber sits.
  if ([PHASE_WAITING, PHASE_BITE, PHASE_FIGHT].includes(world.phase)) {
    const zone = zoneAt(world.castDistance);
    text(ctx, `${zone.name} · ${Math.round(world.castDistance)} 米`, world.bobber.x, world.bobber.y + 34, 16, 'rgba(255,255,255,0.9)', 'center');
  }
  drawHud(ctx, world);
  if (world.phase === PHASE_CAUGHT) drawCatchCard(ctx, world);
  if (world.phase === PHASE_TITLE) drawTitle(ctx, world);
  if (world.phase === PHASE_DAYOVER) drawDayOver(ctx, world);
  if (world.panel === 'log') drawLogPanel(ctx, world);
  if (world.panel === 'shop') drawShopPanel(ctx, world);
  if (world.panel === 'help') drawHelpPanel(ctx);
}
