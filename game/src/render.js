// All drawing: sky, water, dock, angler, rod, line, fish, HUD and panels.
// Layout constants that the world hit-tests (HUD buttons, panel frames)
// live in world.js and are imported here, so drawing and hit-testing
// can never drift apart.

import { ANGLER, DOCK, HORIZON_Y, PALETTES, SHOP, VIEW } from './config.js';
import { DAYEND, HUD_BUTTONS, LOG_ROW_H, PANEL, fmtTime, shopBuyRect, shopRows } from './world.js';

const CREAM = '#fdf6e3';
const INK = '#2e2a26';

// ---------- small helpers ----------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
}

function text(ctx, str, x, y, { size = 20, color = '#fff', bold = false, align = 'left', font = 'sans-serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function stars(ctx, n, x, y, size = 18) {
  for (let i = 0; i < 4; i++) {
    text(ctx, i < n ? '★' : '☆', x + i * (size + 2), y, { size, color: i < n ? '#c96a1e' : '#c9b896', align: 'left' });
  }
}

// ---------- fish ----------

// A fish drawn facing right, centred at (x, y), body length `len`.
// `species` supplies colours and pattern; `flip` mirrors it.
export function drawFish(ctx, x, y, len, species, flip = false) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  const h = len * 0.42;
  // tail
  ctx.fillStyle = species.color;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.lineTo(-len * 0.62, -h * 0.55);
  ctx.lineTo(-len * 0.62, h * 0.55);
  ctx.closePath();
  ctx.fill();
  // body
  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // belly
  ctx.fillStyle = species.belly;
  ctx.beginPath();
  ctx.ellipse(len * 0.05, h * 0.18, len * 0.38, h * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  // pattern
  ctx.fillStyle = 'rgba(90, 50, 10, 0.55)';
  if (species.pattern === 'bars') {
    for (let i = -1; i <= 1; i++) {
      ctx.fillRect(len * 0.14 * i - 3, -h * 0.32, 6, h * 0.64);
    }
  } else if (species.pattern === 'spots') {
    ctx.beginPath();
    ctx.arc(-len * 0.12, -h * 0.12, len * 0.05, 0, Math.PI * 2);
    ctx.arc(len * 0.08, h * 0.1, len * 0.045, 0, Math.PI * 2);
    ctx.arc(len * 0.2, -h * 0.05, len * 0.04, 0, Math.PI * 2);
    ctx.fill();
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(90, 50, 10, 0.4)';
    ctx.lineWidth = 1.5;
    for (let r = -1; r <= 1; r++) {
      for (let c = -2; c <= 2; c++) {
        ctx.beginPath();
        ctx.arc(c * len * 0.13, r * h * 0.28, len * 0.07, 0, Math.PI);
        ctx.stroke();
      }
    }
  } else if (species.pattern === 'whiskers') {
    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(len * 0.42, -h * 0.1);
    ctx.quadraticCurveTo(len * 0.62, -h * 0.3, len * 0.7, -h * 0.15);
    ctx.moveTo(len * 0.42, h * 0.12);
    ctx.quadraticCurveTo(len * 0.62, h * 0.32, len * 0.7, h * 0.18);
    ctx.stroke();
  } else if (species.pattern === 'gill') {
    ctx.beginPath();
    ctx.arc(len * 0.18, 0, len * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  // eye
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(len * 0.32, -h * 0.14, len * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(len * 0.33, -h * 0.14, len * 0.028, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- scenery ----------

function drawSky(ctx, world) {
  const p = world.palette();
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(1, p.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.W, HORIZON_Y);

  // sun (or moon at night) with a soft glow
  const sx = p.sunX * VIEW.W;
  const sy = p.sunY * HORIZON_Y;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 150);
  glow.addColorStop(0, p.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 160, sy - 160, 320, 320);
  ctx.fillStyle = p.sun;
  ctx.beginPath();
  ctx.arc(sx, sy, 46, 0, Math.PI * 2);
  ctx.fill();

  // drifting clouds
  ctx.fillStyle = 'rgba(255, 235, 220, 0.75)';
  const t = world.elapsed * 6;
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + t * (0.5 + i * 0.2)) % 1500) - 120;
    const cy = 62 + i * 48;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 78, 17, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 56, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // night stars
  if (world.paletteName() === '夜里') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 60; i++) {
      const x = (i * 211) % VIEW.W;
      const y = (i * 137) % 240;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // dark hills along the horizon
  ctx.fillStyle = p.hills;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.bezierCurveTo(220, HORIZON_Y - 62, 420, HORIZON_Y - 30, 640, HORIZON_Y - 48);
  ctx.bezierCurveTo(880, HORIZON_Y - 66, 1080, HORIZON_Y - 26, VIEW.W, HORIZON_Y - 44);
  ctx.lineTo(VIEW.W, HORIZON_Y);
  ctx.closePath();
  ctx.fill();
  // two pine silhouettes
  ctx.beginPath();
  ctx.moveTo(196, HORIZON_Y - 34);
  ctx.lineTo(212, HORIZON_Y - 84);
  ctx.lineTo(228, HORIZON_Y - 34);
  ctx.closePath();
  ctx.moveTo(1120, HORIZON_Y - 30);
  ctx.lineTo(1134, HORIZON_Y - 72);
  ctx.lineTo(1148, HORIZON_Y - 30);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, world) {
  const p = world.palette();
  const g = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW.H);
  g.addColorStop(0, p.waterTop);
  g.addColorStop(1, p.waterBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON_Y, VIEW.W, VIEW.H - HORIZON_Y);

  // sun glitter: a column of short gold strokes under the sun
  const sx = p.sunX * VIEW.W;
  ctx.strokeStyle = 'rgba(255, 200, 110, 0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const y = HORIZON_Y + 14 + i * 14;
    const wob = Math.sin(world.elapsed * 2 + i * 1.7) * 14;
    const len = 26 + ((i * 37) % 60);
    ctx.beginPath();
    ctx.moveTo(sx - len / 2 + wob, y);
    ctx.lineTo(sx + len / 2 + wob, y);
    ctx.stroke();
  }

  // wave lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 7; r++) {
    const y = HORIZON_Y + 34 + r * 52;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.W; x += 16) {
      const yy = y + Math.sin(x * 0.02 + world.elapsed * 1.4 + r * 1.3) * 4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // lily pads
  ctx.fillStyle = 'rgba(46, 110, 60, 0.9)';
  const pads = [[610, 640], [905, 668], [1090, 660], [760, 690], [420, 690]];
  for (const [x, y] of pads) {
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // reeds on the right edge
  ctx.strokeStyle = '#2e6b34';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const x = 1212 + i * 9;
    const h = 90 + ((i * 53) % 60);
    ctx.beginPath();
    ctx.moveTo(x, HORIZON_Y + 70);
    ctx.quadraticCurveTo(x + 8, HORIZON_Y + 70 - h * 0.6, x + 2, HORIZON_Y + 70 - h);
    ctx.stroke();
  }
}

function drawDock(ctx) {
  // planks
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(DOCK.x, DOCK.y, DOCK.w, DOCK.h);
  ctx.fillStyle = '#7d5a35';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(DOCK.x + 8 + i * 54, DOCK.y + 3, 46, DOCK.h - 6);
  }
  ctx.strokeStyle = '#4a2f18';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(DOCK.x + i * 55, DOCK.y);
    ctx.lineTo(DOCK.x + i * 55, DOCK.y + DOCK.h);
    ctx.stroke();
  }
  // posts
  ctx.fillStyle = '#4a2f18';
  ctx.fillRect(18, DOCK.y, 14, 62);
  ctx.fillRect(300, DOCK.y, 14, 62);
}

// ---------- angler, rod, line ----------

function rodTip(world) {
  const hx = ANGLER.x + 34; // hand
  const hy = ANGLER.y - 88;
  switch (world.phase) {
    case 'charging':
      return { x: hx + 150 - world.power * 30, y: hy - 60 - world.power * 30, hx, hy };
    case 'flying':
    case 'waiting':
    case 'bite':
    case 'fight': {
      const bx = world.bobber.x;
      const by = world.bobber.y;
      const dx = bx - hx;
      const dy = by - hy;
      const len = Math.hypot(dx, dy);
      const k = Math.min(1, 190 / Math.max(1, len));
      return { x: hx + dx * k, y: hy + dy * k, hx, hy };
    }
    default:
      return { x: hx + 160, y: hy - 18, hx, hy };
  }
}

function drawAngler(ctx, world) {
  const x = ANGLER.x;
  const y = ANGLER.y;
  // legs
  ctx.strokeStyle = '#2e3440';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x - 4, y - 48);
  ctx.lineTo(x - 10, y);
  ctx.moveTo(x + 6, y - 48);
  ctx.lineTo(x + 12, y);
  ctx.stroke();
  // shirt
  ctx.fillStyle = '#3f7d5a';
  rr(ctx, x - 16, y - 96, 36, 52, 8);
  ctx.fill();
  // arm toward the rod
  ctx.strokeStyle = '#3f7d5a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 84);
  ctx.lineTo(x + 34, y - 88);
  ctx.stroke();
  // head + hat
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(x + 2, y - 108, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5230';
  ctx.beginPath();
  ctx.ellipse(x + 2, y - 116, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 10, y - 132, 24, 12);
}

function drawRodAndLine(ctx, world) {
  const tip = rodTip(world);
  // rod
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(tip.hx, tip.hy);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tip.hx, tip.hy);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();

  // line: from tip to bobber (or to the fish while fighting)
  const showLine = ['flying', 'waiting', 'bite', 'fight'].includes(world.phase);
  if (!showLine) return;
  const bx = world.bobber.x;
  const by = world.bobber.y;
  const fighting = world.phase === 'fight';
  const sag = fighting ? 6 : 26;
  const vib = fighting ? Math.sin(world.elapsed * 30) * 3 : 0;
  ctx.strokeStyle = fighting ? '#fff8e0' : 'rgba(255, 248, 224, 0.85)';
  ctx.lineWidth = fighting ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + bx) / 2 + vib, Math.max(tip.y, by) + sag, bx, by);
  ctx.stroke();

  // bobber
  const sink = world.phase === 'bite' ? 7 : 0;
  ctx.fillStyle = '#e33f2e';
  ctx.beginPath();
  ctx.ellipse(bx, by + sink, 9, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.ellipse(bx, by + sink + 5, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // bobber ring
  ctx.strokeStyle = '#e8b93c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(bx, by + sink, 16, 0, Math.PI * 2);
  ctx.stroke();

  if (world.phase === 'bite') {
    // the "!" badge above the bobber
    ctx.fillStyle = '#f2b01e';
    ctx.beginPath();
    ctx.arc(bx, by - 46, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a5a10';
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, '!', bx, by - 44, { size: 30, color: '#7a3a00', bold: true, align: 'center' });
  }

  // the fish on the line, visible under the water while fighting
  if (fighting && world.fight) {
    const f = world.fight.fish;
    const fy = by + 26 + Math.sin(world.elapsed * 6) * 6;
    drawFish(ctx, bx, fy, 92, f.species, false);
    // splash rings
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(bx, by + 8, 30 + Math.sin(world.elapsed * 8) * 8, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ---------- HUD ----------

function drawHud(ctx, world) {
  // top bar
  ctx.fillStyle = 'rgba(16, 14, 40, 0.82)';
  ctx.fillRect(0, 0, VIEW.W, 48);
  const p = world.palette();
  text(ctx, `第${world.day}天`, 20, 25, { size: 21, bold: true });
  text(ctx, `${fmtTime(world.clockMin)} · ${p.label}`, 96, 25, { size: 21, color: '#f2c14e', bold: true });
  // coin
  ctx.fillStyle = '#f2b01e';
  ctx.beginPath();
  ctx.arc(268, 24, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a10';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('金', 268, 25);
  text(ctx, `${world.coins} 金币`, 286, 25, { size: 20, color: '#f2c14e', bold: true });
  text(ctx, `钓获 ${world.creelCount()} 条`, 430, 25, { size: 20, bold: true });
  text(ctx, `鱼篓价值 ${world.creelValue()} 金币`, 560, 25, { size: 20, color: '#8ec8e8', bold: true });
  // buttons
  for (const b of Object.values(HUD_BUTTONS)) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    rr(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, { size: 17, align: 'center' });
  }
}

function hintText(world) {
  switch (world.phase) {
    case 'idle':
      return '按住空格（或鼠标）蓄力，松开抛竿 · L 日志 · B 商店 · H 帮助';
    case 'charging':
      return `蓄力中 ${Math.round(world.power * 100)}% … 松开抛竿`;
    case 'flying':
      return '抛竿中…';
    case 'waiting':
      return `等鱼上钩…（${world.spot ? world.spot.name : ''} · ${world.spot ? world.spot.depth : ''} 米）`;
    case 'bite':
      return '咬钩了！按空格 / 点击 提竿';
    case 'fight': {
      const fg = world.fight;
      if (!fg) return '';
      const d = Math.round(fg.distance);
      return `搏鱼中 · 距离 ${d} 米 · 按住收线，松开泄力，把张力留在绿区`;
    }
    case 'caught':
      return '按空格继续钓鱼';
    case 'notice':
      return world.notice ? world.notice.text : '';
    default:
      return '';
  }
}

function drawHint(ctx, world) {
  const str = hintText(world);
  if (!str) return;
  ctx.font = 'bold 19px sans-serif';
  const w = ctx.measureText(str).width + 44;
  const x = (VIEW.W - w) / 2;
  const y = VIEW.H - 44;
  ctx.fillStyle = 'rgba(16, 14, 40, 0.78)';
  rr(ctx, x, y, w, 34, 17);
  ctx.fill();
  text(ctx, str, VIEW.W / 2, y + 18, { size: 19, bold: true, align: 'center' });
}

function drawChargeBar(ctx, world) {
  if (world.phase !== 'charging') return;
  const w = 260;
  const x = (VIEW.W - w) / 2;
  const y = 66;
  ctx.fillStyle = 'rgba(16, 14, 40, 0.7)';
  rr(ctx, x - 6, y - 6, w + 12, 24, 10);
  ctx.fill();
  ctx.fillStyle = '#2e4a2e';
  rr(ctx, x, y, w, 12, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#f2b01e');
  grad.addColorStop(1, '#e86a3c');
  ctx.fillStyle = grad;
  rr(ctx, x, y, Math.max(12, w * world.power), 12, 6);
  ctx.fill();
}

function drawTension(ctx, world) {
  if (world.phase !== 'fight' || !world.fight) return;
  const fg = world.fight;
  const w = 420;
  const x = (VIEW.W - w) / 2;
  const y = VIEW.H - 92;
  text(ctx, '线张力', x - 14, y + 10, { size: 17, bold: true, align: 'right' });
  // track with green zone
  ctx.fillStyle = 'rgba(16, 14, 40, 0.7)';
  rr(ctx, x - 4, y - 4, w + 8, 28, 10);
  ctx.fill();
  ctx.fillStyle = '#3a2a2a';
  rr(ctx, x, y, w, 20, 8);
  ctx.fill();
  const gx0 = (30 / 100) * w;
  const gx1 = (70 / 100) * w;
  ctx.fillStyle = '#3f9e4d';
  ctx.fillRect(x + gx0, y, gx1 - gx0, 20);
  const t = fg.tension / 100;
  const col = fg.tension >= 90 ? '#e33f2e' : fg.tension >= 70 ? '#f2b01e' : '#fdf6e3';
  ctx.fillStyle = col;
  rr(ctx, x + t * w - 5, y - 4, 10, 28, 4);
  ctx.fill();
  const label = fg.tension >= 90 ? '要断了！松开！' : fg.tension <= 6 ? '太松了！快收线！' : '';
  if (label) text(ctx, label, VIEW.W / 2, y - 22, { size: 18, color: '#ffb0a0', bold: true, align: 'center' });
  // depth + spot label near the bobber
  if (world.spot) {
    text(ctx, `${world.spot.name} · ${world.spot.depth} 米`, world.bobber.x, world.bobber.y + 34, {
      size: 17, color: '#fff', bold: true, align: 'center',
    });
  }
}

// ---------- panels ----------

function panelFrame(ctx, frame, title, subtitle) {
  ctx.fillStyle = 'rgba(10, 8, 24, 0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.fillStyle = CREAM;
  rr(ctx, frame.x, frame.y, frame.w, frame.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, title, frame.x + frame.w / 2, frame.y + 44, { size: 30, color: INK, bold: true, align: 'center' });
  if (subtitle) {
    text(ctx, subtitle, frame.x + frame.w / 2, frame.y + 78, { size: 17, color: '#8a7a5a', align: 'center' });
  }
  // close X
  ctx.fillStyle = '#4a3a28';
  rr(ctx, frame.x + frame.w - 52, frame.y + 8, 40, 32, 8);
  ctx.fill();
  text(ctx, '✕', frame.x + frame.w - 32, frame.y + 25, { size: 18, color: '#fff', bold: true, align: 'center' });
}

function drawLogPanel(ctx, world) {
  const unsold = world.creel.filter((f) => !f.sold);
  panelFrame(ctx, PANEL, '当日收获日志', `第${world.day}天 · 点击一行可单独卖出`);
  const rowsY = PANEL.y + 132;
  unsold.forEach((f, i) => {
    const y = rowsY + i * LOG_ROW_H;
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(180, 140, 60, 0.10)';
      ctx.fillRect(PANEL.x + 24, y, PANEL.w - 48, LOG_ROW_H);
    }
    drawFish(ctx, PANEL.x + 74, y + LOG_ROW_H / 2, 56, f.species, false);
    text(ctx, f.species.name, PANEL.x + 116, y + LOG_ROW_H / 2, { size: 20, color: INK, bold: true });
    text(ctx, `${f.weight.toFixed(2)} kg`, PANEL.x + 300, y + LOG_ROW_H / 2, { size: 19, color: INK, align: 'center' });
    text(ctx, `${f.value} 金币`, PANEL.x + 430, y + LOG_ROW_H / 2, { size: 19, color: INK, align: 'center' });
    stars(ctx, f.stars, PANEL.x + 500, y + LOG_ROW_H / 2 - 9, 17);
    text(ctx, '在鱼篓中', PANEL.x + 660, y + LOG_ROW_H / 2, { size: 18, color: '#2e7d32', bold: true, align: 'center' });
    ctx.fillStyle = '#c96a1e';
    rr(ctx, PANEL.x + PANEL.w - 170, y + 4, 84, 32, 8);
    ctx.fill();
    text(ctx, '卖出 ›', PANEL.x + PANEL.w - 128, y + 21, { size: 17, color: '#fff', bold: true, align: 'center' });
  });
  if (unsold.length === 0) {
    text(ctx, '鱼篓是空的 — 去钓几条回来吧', PANEL.x + PANEL.w / 2, rowsY + 40, {
      size: 19, color: '#8a7a5a', align: 'center',
    });
  }
  const total = world.creelValue();
  text(ctx, `今日共 ${world.creelCount()} 条 · 总价值 ${total} 金币 · 鱼篓中 ${unsold.length} 条`, PANEL.x + PANEL.w / 2, PANEL.y + PANEL.h - 84, {
    size: 19, color: INK, bold: true, align: 'center',
  });
  if (unsold.length > 0) {
    ctx.fillStyle = '#2e7d32';
    rr(ctx, PANEL.x + PANEL.w - 250, PANEL.y + PANEL.h - 64, 210, 44, 10);
    ctx.fill();
    text(ctx, `卖出全部 +${total} 金币`, PANEL.x + PANEL.w - 145, PANEL.y + PANEL.h - 41, {
      size: 19, color: '#fff', bold: true, align: 'center',
    });
  }
}

function drawShopPanel(ctx, world) {
  panelFrame(ctx, PANEL, '渔具商店', `金币 ${world.coins} · 买下即装备`);
  const groupNames = { rod: '鱼竿', reel: '渔轮', line: '钓线', bait: '鱼饵' };
  for (const row of shopRows()) {
    if (row.kind === 'header') {
      text(ctx, groupNames[row.group], row.x, row.y + 16, { size: 19, color: '#8a6a1e', bold: true });
      continue;
    }
    const item = row.item;
    const g = row.group;
    const owned = world.owned[g] === item.id;
    const equipped = world.equipped[g].name === item.name;
    const buy = shopBuyRect(row);
    text(ctx, item.name, row.x, row.y + 16, { size: 20, color: INK, bold: true });
    text(ctx, item.desc, row.x + 130, row.y + 16, { size: 16, color: '#8a7a5a' });
    if (owned) {
      ctx.fillStyle = equipped ? '#2e7d32' : '#8a8a8a';
      rr(ctx, buy.x, buy.y, buy.w, buy.h, 8);
      ctx.fill();
      text(ctx, equipped ? '已装备' : '已拥有', buy.x + buy.w / 2, buy.y + 17, { size: 16, color: '#fff', bold: true, align: 'center' });
    } else {
      const afford = world.coins >= item.price;
      ctx.fillStyle = afford ? '#c96a1e' : '#a89878';
      rr(ctx, buy.x, buy.y, buy.w, buy.h, 8);
      ctx.fill();
      text(ctx, `${item.price} 金币`, buy.x + buy.w / 2, buy.y + 17, { size: 16, color: '#fff', bold: true, align: 'center' });
    }
  }
}

function drawHelpPanel(ctx) {
  panelFrame(ctx, PANEL, '怎么玩', '金色时刻 · 垂钓');
  const lines = [
    ['抛竿', '按住 空格 或鼠标蓄力，松开抛竿；力度越大抛得越远'],
    ['钓点', '浅滩 / 中层 / 深水住着不同的鱼，深水才有稀有鱼'],
    ['咬钩', '浮漂下沉、出现 ! 时立刻按 空格 或点击提竿（1.15 秒）'],
    ['搏鱼', '按住收线、松开泄力，把张力保持在绿色区；太紧断线，太松脱钩'],
    ['收获', '钓到的鱼进鱼篓，按 L 看日志卖鱼换金币，按 B 去商店买装备'],
    ['昼夜', '一天 06:00–20:00，清晨 / 白天 / 黄昏 / 夜里鱼种不同'],
    ['按键', '空格 抛竿·提竿·收线 · L 日志 · B 商店 · H 帮助 · M 静音 · Esc 关闭'],
  ];
  lines.forEach(([k, v], i) => {
    const y = PANEL.y + 130 + i * 52;
    text(ctx, k, PANEL.x + 60, y, { size: 21, color: '#8a6a1e', bold: true });
    text(ctx, v, PANEL.x + 150, y, { size: 19, color: INK });
  });
}

function drawDayEndPanel(ctx, world) {
  const s = world.dayStats || { day: world.day, caught: 0, earned: 0, coins: world.coins };
  panelFrame(ctx, DAYEND, `第 ${s.day} 天结束了`, '未卖出的鱼已自动结算');
  text(ctx, `今日钓获 ${s.caught} 条`, DAYEND.x + DAYEND.w / 2, DAYEND.y + 140, { size: 22, color: INK, bold: true, align: 'center' });
  text(ctx, `自动卖出 +${s.earned} 金币`, DAYEND.x + DAYEND.w / 2, DAYEND.y + 180, { size: 22, color: INK, bold: true, align: 'center' });
  text(ctx, `现在共有 ${s.coins} 金币`, DAYEND.x + DAYEND.w / 2, DAYEND.y + 220, { size: 22, color: '#8a6a1e', bold: true, align: 'center' });
  ctx.fillStyle = '#2e7d32';
  rr(ctx, DAYEND.x + DAYEND.w / 2 - 110, DAYEND.y + DAYEND.h - 76, 220, 44, 10);
  ctx.fill();
  text(ctx, '开始第 ' + (s.day + 1) + ' 天 ›', DAYEND.x + DAYEND.w / 2, DAYEND.y + DAYEND.h - 53, {
    size: 20, color: '#fff', bold: true, align: 'center',
  });
}

function drawCatchCard(ctx, world) {
  const f = world.caughtFish;
  if (!f) return;
  const x = 350;
  const y = 170;
  const w = 580;
  const h = 300;
  ctx.fillStyle = 'rgba(10, 8, 24, 0.35)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.fillStyle = CREAM;
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#d8a93c';
  ctx.lineWidth = 4;
  ctx.stroke();
  text(ctx, '钓到了！', x + w / 2, y + 40, { size: 34, color: '#c65a1e', bold: true, align: 'center' });
  drawFish(ctx, x + w / 2, y + 128, 190, f.species, false);
  text(ctx, f.species.name, x + w / 2, y + 196, { size: 30, color: INK, bold: true, align: 'center' });
  stars(ctx, f.stars, x + w / 2 - 38, y + 226, 19);
  text(ctx, f.species.rarity, x + w / 2 + 52, y + 236, { size: 19, color: '#c65a1e', bold: true });
  text(ctx, `${f.weight.toFixed(2)} kg · 价值 ${f.value} 金币`, x + w / 2, y + 262, { size: 21, color: INK, bold: true, align: 'center' });
  text(ctx, `今日钓获 ${world.creelCount()} 条 · 按空格继续`, x + w / 2, y + 290, { size: 17, color: '#8a7a5a', align: 'center' });
}

// ---------- main entry ----------

export function render(ctx, world) {
  drawSky(ctx, world);
  drawWater(ctx, world);
  // fish shadow swimming in while waiting — and the fish itself,
  // visible under the water at the moment of the bite
  if (world.shadow.visible && (world.phase === 'waiting' || world.phase === 'bite')) {
    ctx.fillStyle = 'rgba(20, 16, 40, 0.45)';
    ctx.beginPath();
    ctx.ellipse(world.shadow.x, world.shadow.y, 42, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    if (world.phase === 'bite' && world.biteFish) {
      drawFish(ctx, world.bobber.x - 46, world.bobber.y + 42, 84, world.biteFish.species, false);
    }
  }
  drawDock(ctx);
  drawAngler(ctx, world);
  drawRodAndLine(ctx, world);
  // depth label while the bobber is in the water; during the bite the fish
  // swims right under the bobber, so the label drops below it
  if (['waiting', 'bite'].includes(world.phase) && world.spot) {
    const ly = world.phase === 'bite' ? world.bobber.y + 70 : world.bobber.y + 34;
    text(ctx, `${world.spot.name} · ${world.spot.depth} 米`, world.bobber.x, ly, {
      size: 17, color: '#fff', bold: true, align: 'center',
    });
  }
  drawHud(ctx, world);
  drawChargeBar(ctx, world);
  drawTension(ctx, world);
  if (world.phase !== 'caught' || world.panel) drawHint(ctx, world);
  if (world.panel === 'log') drawLogPanel(ctx, world);
  else if (world.panel === 'shop') drawShopPanel(ctx, world);
  else if (world.panel === 'help') drawHelpPanel(ctx);
  else if (world.panel === 'dayend') drawDayEndPanel(ctx, world);
  if (world.phase === 'caught' && !world.panel) drawCatchCard(ctx, world);
  if (world.phase === 'notice' && world.notice) {
    ctx.font = 'bold 30px sans-serif';
    const w = ctx.measureText(world.notice.text).width + 56;
    ctx.fillStyle = 'rgba(16, 14, 40, 0.8)';
    rr(ctx, (VIEW.W - w) / 2, 300, w, 56, 12);
    ctx.fill();
    text(ctx, world.notice.text, VIEW.W / 2, 329, { size: 30, bold: true, align: 'center' });
  }
}
