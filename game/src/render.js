import { CONFIG } from './config.js';
import { PARTS } from './parts.js';
const PAL = CONFIG.palette;
const W = CONFIG.field.w;
const H = CONFIG.field.h;
const FLOOR = CONFIG.floorY;
const WALL_L = CONFIG.walls.left;
const WALL_R = CONFIG.walls.right;
const GRID = CONFIG.snap.grid;

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function starPath(ctx, cx, cy, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawStarsRow(ctx, cx, y, count, earned, r) {
  const gap = r * 2.5;
  for (let i = 0; i < count; i++) {
    const x = cx + (i - (count - 1) / 2) * gap;
    const f = i < earned;
    ctx.beginPath();
    starPath(ctx, x, y, r, -0.2);
    ctx.fillStyle = f ? PAL.star : PAL.panelEdge;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = f ? PAL.star : PAL.muted;
    ctx.stroke();
  }
}

function starSparkle(ctx, x, y, t) {
  const s = 3 + Math.sin(t * 4) * 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
  ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
  ctx.stroke();
}

function drawCloud(ctx, x, y, s, a) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x, y, 22 * s, 0, TAU);
  ctx.arc(x + 24 * s, y - 8 * s, 26 * s, 0, TAU);
  ctx.arc(x + 50 * s, y, 22 * s, 0, TAU);
  ctx.arc(x + 26 * s, y + 8 * s, 24 * s, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view = { scale: 1, offX: 0, offY: 0 };
  const clouds = [];
  for (let i = 0; i < 7; i++) clouds.push({ x: Math.random() * 1280, y: 40 + Math.random() * 150, s: 0.7 + Math.random() * 0.9, a: 0.45 + Math.random() * 0.35, sp: 6 + Math.random() * 10 });

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const scale = Math.min(w / W, h / H);
    view = { scale, offX: (w - W * scale) / 2, offY: (h - H * scale) / 2 };
  }
  window.addEventListener('resize', resize);
  resize();

  function getView() { return { scale: view.scale, x: view.offX, y: view.offY, dpr: Math.min(window.devicePixelRatio || 1, 2) }; }

  function toScreen(wx, wy) { return { x: view.offX + wx * view.scale, y: view.offY + wy * view.scale }; }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, PAL.sky);
    g.addColorStop(1, PAL.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawClouds(t, wind) {
    for (const c of clouds) {
      c.x += (c.sp + wind * 0.6) * 0.016;
      if (c.x > W + 80) c.x = -80;
      if (c.x < -80) c.x = W + 80;
      drawCloud(ctx, c.x, c.y, c.s, c.a);
    }
  }

  function drawGround() {
    ctx.fillStyle = PAL.ground;
    ctx.fillRect(0, FLOOR, W, H - FLOOR);
    ctx.fillStyle = PAL.groundTop;
    ctx.fillRect(0, FLOOR, W, 14);
    ctx.strokeStyle = PAL.groundTop;
    ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, FLOOR + 14); ctx.lineTo(x - 10, H); ctx.stroke(); }
    ctx.fillStyle = PAL.ground;
    ctx.fillRect(0, 0, WALL_L, FLOOR);
    ctx.fillRect(W - WALL_R, 0, WALL_R, FLOOR);
    ctx.fillStyle = PAL.groundTop;
    ctx.fillRect(WALL_L - 6, 0, 6, FLOOR);
    ctx.fillRect(W - WALL_R, 0, 6, FLOOR);
  }

  function drawTarget(game) {
    const t = game.target; if (!t) return;
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 3);
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.globalAlpha = 0.25 + pulse * 0.15;
    ctx.fillStyle = PAL.target;
    ctx.beginPath();
    ctx.arc(0, 0, t.r + 10, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = PAL.target;
    ctx.beginPath(); ctx.arc(0, 0, t.r, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.targetDark;
    ctx.beginPath(); ctx.arc(0, 0, t.r * 0.55, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.target;
    ctx.beginPath(); ctx.arc(0, 0, t.r * 0.28, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3;
    ctx.strokeStyle = PAL.targetDark;
    ctx.beginPath(); ctx.arc(0, 0, t.r + 6 + pulse * 4, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawPlank(b) {
    const w = b.w, h = b.h;
    ctx.fillStyle = PAL.wood;
    rr(ctx, -w / 2, -h / 2, w, h, 4); ctx.fill();
    ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = PAL.woodLight; ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) { const gx = -w / 2 + (w / 4) * i; ctx.beginPath(); ctx.moveTo(gx, -h / 2 + 2); ctx.lineTo(gx, h / 2 - 2); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(125,85,39,0.5)';
    ctx.beginPath(); ctx.moveTo(-w / 2 + 6, 0); ctx.lineTo(w / 2 - 6, 0); ctx.stroke();
  }

  function drawCrate(b) {
    const s = b.w / 2;
    ctx.fillStyle = PAL.crate;
    rr(ctx, -s, -s, b.w, b.h, 3); ctx.fill();
    ctx.strokeStyle = PAL.crateDark; ctx.lineWidth = 3; ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-s, -s); ctx.lineTo(s, s); ctx.moveTo(s, -s); ctx.lineTo(-s, s); ctx.stroke();
    ctx.strokeStyle = PAL.crateDark; ctx.lineWidth = 1.5;
    ctx.strokeRect(-s + 5, -s + 5, b.w - 10, b.h - 10);
  }

  function drawBall(b) {
    const r = b.r;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    g.addColorStop(0, '#f58a7e'); g.addColorStop(0.6, PAL.ball); g.addColorStop(1, PAL.ballDark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.4, r * 0.22, 0, TAU); ctx.fill();
  }

  function drawWheel(b) {
    const r = b.r;
    ctx.fillStyle = PAL.wheel;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = PAL.metalDark; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = PAL.metal; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4)); ctx.stroke(); }
    ctx.fillStyle = PAL.metal;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, TAU); ctx.fill();
    ctx.strokeStyle = PAL.metalDark; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = PAL.metalDark;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, TAU); ctx.fill();
  }

  function drawRope(b) {
    const r = b.r;
    ctx.fillStyle = PAL.rope;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = PAL.crateDark; ctx.lineWidth = 1.5; ctx.stroke();
  }

  function drawBalloon(b, t) {
    const r = b.r;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    g.addColorStop(0, '#f7a8c8'); g.addColorStop(0.6, PAL.balloon); g.addColorStop(1, PAL.balloonDark);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 1.1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.4, r * 0.22, r * 0.3, -0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.balloonDark;
    ctx.beginPath(); ctx.moveTo(-4, r * 1.05); ctx.lineTo(4, r * 1.05); ctx.lineTo(0, r * 1.25); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.rope; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, r * 1.2); ctx.lineTo(0, r * 1.2 + 14); ctx.stroke();
  }

  function drawSpring(b) {
    const w = b.w, h = b.h;
    ctx.fillStyle = PAL.metalDark;
    rr(ctx, -w / 2, -h / 2, w, h, 3); ctx.fill();
    ctx.strokeStyle = PAL.spring; ctx.lineWidth = 3;
    ctx.beginPath();
    const coils = 6; let x;
    for (let i = 0; i <= coils; i++) { x = -w / 2 + 8 + (w - 16) * (i / coils); const yy = (i % 2 === 0 ? -h / 2 + 3 : h / 2 - 3) * 0.7; ctx.lineTo(x, yy); }
    ctx.stroke();
    ctx.strokeStyle = PAL.spring; ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(b.age * 5);
    ctx.beginPath(); ctx.moveTo(-w / 2 - 3, 0); ctx.lineTo(-w / 2 - 8, 0); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawBomb(b, t) {
    const r = b.r;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    g.addColorStop(0, '#555'); g.addColorStop(1, PAL.bomb);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = PAL.rope; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(2, -r - 6); ctx.stroke();
    const spark = 0.5 + 0.5 * Math.sin(t * 30);
    ctx.fillStyle = PAL.bombFuse;
    ctx.beginPath(); ctx.arc(2, -r - 7, 3 + spark * 2, 0, TAU); ctx.fill();
  }

  function drawBody(b, game) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle || 0);
    // b.part is the numeric part id (1-8) for live bodies; staged bodies
    // carry no .part, so resolve them from their color/flags instead.
    const pid = (typeof b.part === 'number' && b.part > 0) ? b.part : (b.part === 0 && b.kind === 'circle' ? 3 : (b.crate ? 2 : b.rope ? 5 : b.bomb ? 6 : b.balloon ? 7 : b.color === 'wood' ? 1 : b.color === 'crate' ? 2 : b.color === 'ball' ? 3 : b.color === 'metal' ? 3 : b.color === 'wheel' ? 4 : b.color === 'balloon' ? 7 : b.color === 'bomb' ? 6 : 0)); // steel ball (part 0) draws as a ball
    switch (pid) {
      case 1: drawPlank(b); break;
      case 2: drawCrate(b); break;
      case 3: drawBall(b); break;
      case 4: drawWheel(b); break;
      case 5: drawRope(b); break;
      case 6: drawBomb(b, game.time); break;
      case 7: drawBalloon(b, game.time); break;
      case 8: drawSpring(b); break;
      default: ctx.fillStyle = PAL.metalDark; ctx.fillRect(-(b.w || 16) / 2, -(b.h || 16) / 2, b.w || 16, b.h || 16); break; // static platforms draw at real size
    }
    ctx.restore();
  }

  function drawParticles(game) {
    for (const p of game.particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(game) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px system-ui, sans-serif';
    for (const p of game.popups) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawGhost(game) {
    const d = game.drag; if (!d || !d.active) return;
    const part = PARTS[(d.partId || 1) - 1]; const t = part ? part.key : ''; // drag type from partId const a = game.snap ? GRID : 1;
    const gx = Math.round(d.x / a) * a, gy = Math.round(d.y / a) * a;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.translate(gx, gy);
    ctx.rotate(d.angle || 0);
    if (t === 'plank') { ctx.fillStyle = PAL.wood; rr(ctx, -60, -7, 120, 14, 4); ctx.fill(); ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 2; ctx.stroke(); }
    else if (t === 'crate') { ctx.fillStyle = PAL.crate; rr(ctx, -23, -23, 46, 46, 3); ctx.fill(); ctx.strokeStyle = PAL.crateDark; ctx.lineWidth = 2; ctx.stroke(); }
    else if (t === 'ball') { ctx.fillStyle = PAL.ball; ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.fill(); }
    else if (t === 'wheel') { ctx.fillStyle = PAL.wheel; ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill(); }
    else if (t === 'rope') { ctx.fillStyle = PAL.rope; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); }
    else if (t === 'balloon') { ctx.fillStyle = PAL.balloon; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill(); }
    else if (t === 'spring') { ctx.fillStyle = PAL.metalDark; rr(ctx, -30, -6, 60, 12, 3); ctx.fill(); }
    else if (t === 'bomb') { ctx.fillStyle = PAL.bomb; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill(); }
    ctx.restore();
    if (game.snap) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = PAL.accent;
      for (let x = 0; x <= W; x += GRID) for (let y = 0; y <= H; y += GRID) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }

  function drawToolbar(game) {
    const th = 74, ty = H - th;
    ctx.fillStyle = PAL.toolbar; // toolbar background
    ctx.fillRect(0, ty, W, th);
    ctx.fillStyle = PAL.toolbarText;
    ctx.fillRect(0, ty, W, 2);
    const n = PARTS.length, slotW = W / n;
    for (let i = 0; i < n; i++) {
      const p = PARTS[i], x = i * slotW, cx = x + slotW / 2, cy = ty + 30;
      const sel = game.selected === i;
      if (sel) { ctx.fillStyle = PAL.accent; rr(ctx, x + 6, ty + 8, slotW - 12, th - 16, 8); ctx.fill(); }
      ctx.save();
      ctx.translate(cx, cy);
      const s = 0.7;
      if (p.name === 'Plank') { ctx.fillStyle = PAL.wood; ctx.rotate(-0.2); rr(ctx, -26 * s, -5 * s, 52 * s, 10 * s, 3); ctx.fill(); }
      else if (p.name === 'Crate') { ctx.fillStyle = PAL.crate; rr(ctx, -16, -16, 32, 32, 3); ctx.fill(); }
      else if (p.name === 'Ball') { ctx.fillStyle = PAL.ball; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); }
      else if (p.name === 'Wheel') { ctx.fillStyle = PAL.wheel; ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill(); ctx.fillStyle = PAL.metal; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill(); }
      else if (p.name === 'Rope') { ctx.fillStyle = PAL.rope; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill(); }
      else if (p.name === 'Balloon') { ctx.fillStyle = PAL.balloon; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); }
      else if (p.name === 'Spring') { ctx.strokeStyle = PAL.spring; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= 4; k++) ctx.lineTo(-14 + k * 7, (k % 2 ? -6 : 6)); ctx.stroke(); }
      else { ctx.fillStyle = PAL.bomb; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = sel ? PAL.toolbar : PAL.toolbarText;
      ctx.textAlign = 'center';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText((i + 1) + ' · ' + p.name, cx, ty + th - 16);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = sel ? PAL.toolbar : PAL.accent;
      ctx.fillText(p.cost + (p.cost > 1 ? 'pt' : 'pt'), x + slotW - 12, ty + 18);
    }
  }

  function indicator(x, y, label, value, on) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = on ? PAL.accent : PAL.muted;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = PAL.text;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(value, x, y + 15);
    ctx.restore();
  }

  function drawHUD(game) {
    if (game.paused || game.mode === 'TITLE' || game.mode === 'COMPLETE') return;
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    rr(ctx, 12, 12, 320, 62, 8); ctx.fill();
    ctx.fillStyle = PAL.text; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(game.mode === 'SANDBOX' ? 'SANDBOX' : game.challenge.name, 24, 34);
    ctx.fillStyle = PAL.muted; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(game.challenge ? game.challenge.goal : 'Free build — build, play, demolish.', 24, 54);
    ctx.restore();

    ctx.save();
    const px = W - 240, py = 12, pw = 228, ph = 62;
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; rr(ctx, px, py, pw, ph, 8); ctx.fill();
    const budget = game.budget, used = game.partsUsed;
    ctx.fillStyle = PAL.text; ctx.textAlign = 'left'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('Score ' + game.score, px + 12, py + 22);
    ctx.fillStyle = PAL.accent; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(budget === Infinity ? 'parts ' + used : 'parts ' + used + ' / ' + budget, px + 130, py + 22);
    ctx.fillStyle = PAL.muted; ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('FPS ' + game.fps, px + 12, py + 44);
    ctx.fillText('time ' + game.time.toFixed(1) + 's', px + 130, py + 44);
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    rr(ctx, W / 2 - 90, 12, 180, 34, 8); ctx.fill();
    const grav = game.gravityDir > 0 ? 'DOWN' : 'UP';
    ctx.fillStyle = PAL.text; ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('G ' + grav + '  ·  WIND ' + (game.windOn ? Math.round(game.wind) : '0'), W / 2, 34);
    ctx.restore();
  }

  function panel(x, y, w, h) { ctx.fillStyle = PAL.panel; rr(ctx, x, y, w, h, 14); ctx.fill(); ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2; ctx.stroke(); }

  function button(x, y, w, h, label, fill, text) {
    ctx.fillStyle = fill; rr(ctx, x, y, w, h, 8); ctx.fill();
    ctx.fillStyle = text || PAL.text; ctx.textAlign = 'center'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(label, x + w / 2, y + h / 2 + 5);
  }

  function drawTitle(game) {
    drawSky(); drawClouds(game.time, 6); drawGround();
    ctx.fillStyle = 'rgba(43,52,64,0.35)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff'; ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('TUMBLEYARD', W / 2, 110);
    ctx.fillStyle = PAL.accent; ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('a 2D physics sandbox — build, balance, blow it up', W / 2, 140);
    const cards = [
      { name: '1 · TOPPLE THE TOWER', goal: 'Knock every crate off its platform.', budget: 8 },
      { name: '2 · BRIDGE THE GAP', goal: 'Roll the steel ball across the gap.', budget: 10 },
      { name: '3 · SKY HOOK', goal: 'Launch the ball into the high ring.', budget: 10 }
    ];
    const cw = 320, gap = 30, x0 = W / 2 - (cw * 3 + gap * 2) / 2, y0 = 180;
    cards.forEach((c, i) => {
      const x = x0 + i * (cw + gap);
      panel(x, y0, cw, 200);
      ctx.fillStyle = PAL.text; ctx.textAlign = 'left'; ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.fillText(c.name, x + 20, y0 + 40);
      ctx.fillStyle = PAL.muted; ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(c.goal, x + 20, y0 + 72);
      ctx.fillStyle = PAL.accent; ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.fillText('budget ' + c.budget, x + 20, y0 + 120);
      button(x + 20, y0 + 150, cw - 40, 34, 'PLAY', PAL.target, '#fff');
    });
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    rr(ctx, W / 2 - 260, 420, 520, 150, 12); ctx.fill();
    ctx.fillStyle = PAL.text; ctx.textAlign = 'left'; ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('CONTROLS', W / 2 - 240, 450);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = PAL.muted;
    const lines = ['1-8 · choose part      click · place      R · rotate', 'G · snap grid       E / right-click · erase', 'Space · play/pause   F · flip gravity   W · wind  [ ] strength', 'C · clear parts   Esc · pause   M · mute'];
    lines.forEach((l, i) => ctx.fillText(l, W / 2 - 240, 478 + i * 26));
    button(W / 2 - 110, 590, 220, 44, 'SANDBOX', PAL.accent, '#fff');
  }

  function drawPaused(game) {
    ctx.fillStyle = 'rgba(43,52,64,0.6)'; ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 220, H / 2 - 160, 440, 320);
    ctx.fillStyle = PAL.text; ctx.textAlign = 'center'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2 - 100);
    button(W / 2 - 100, H / 2 - 40, 200, 44, 'Resume (Space)', PAL.accent, '#fff');
    button(W / 2 - 100, H / 2 + 20, 200, 44, 'Restart', PAL.target, '#fff');
    button(W / 2 - 100, H / 2 + 80, 200, 44, 'Title', PAL.panelEdge, PAL.text);
  }

  function drawComplete(game) {
    ctx.fillStyle = 'rgba(43,52,64,0.7)'; ctx.fillRect(0, 0, W, H);
    panel(W / 2 - 260, H / 2 - 200, 520, 400);
    ctx.fillStyle = PAL.text; ctx.textAlign = 'center'; ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.fillText(goalCompleteLabel(game), W / 2, H / 2 - 140);
    drawStarsRow(ctx, W / 2, H / 2 - 90, 3, game.stars, 34);
    for (let i = 0; i < game.stars; i++) starSparkle(ctx, W / 2 + (i - 1) * 85, H / 2 - 90, game.time);
    ctx.font = '16px system-ui, sans-serif';
    const rows = [['Stars', game.stars * 1000], ['Parts left bonus', game.scoreParts], ['Time bonus', game.scoreTime], ['TOTAL SCORE', game.score]];
    rows.forEach((r, i) => {
      const y = H / 2 - 20 + i * 30; const bold = i === rows.length - 1;
      ctx.fillStyle = bold ? PAL.accent : PAL.text; ctx.textAlign = 'left';
      ctx.font = (bold ? 'bold ' : '') + '16px system-ui, sans-serif';
      ctx.fillText(r[0], W / 2 - 180, y); ctx.textAlign = 'right'; ctx.fillText(r[1], W / 2 + 180, y);
    });
    button(W / 2 - 200, H / 2 + 120, 180, 44, 'Retry', PAL.panelEdge, PAL.text);
    button(W / 2 + 20, H / 2 + 120, 180, 44, game.nextLabel || 'Sandbox', PAL.accent, '#fff');
  }

  function goalCompleteLabel(game) { return game.challenge ? game.challenge.name : 'COMPLETE'; }

  function draw(game) {
    const dpr = view.dpr || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0d1420'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (game.mode === 'TITLE') { drawTitle(game); return; }
    ctx.save();
    ctx.translate(view.offX, view.offY);
    ctx.scale(view.scale, view.scale);
    const sh = game.shake || 0;
    if (sh > 0.2) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    drawSky(); drawClouds(game.time, game.windOn ? game.wind : 0); drawGround();
    drawTarget(game);
    for (const b of game.bodies) if (!b.dead) drawBody(b, game);
    drawParticles(game);
    drawPopups(game);
    drawGhost(game);
    drawHUD(game);
    drawToolbar(game);
    ctx.restore();
    if (game.paused) drawPaused(game);
    if (game.mode === 'COMPLETE') drawComplete(game);
  }

  return { draw, view: getView };
}
