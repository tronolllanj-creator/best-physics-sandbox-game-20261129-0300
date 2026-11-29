// shots.js — deterministic screenshot rig for TUMBLEYARD
import { mulberry32 } from './random.js';

function setV(b, o) { Object.assign(b, o); }
function groundAt(w, x) { if (typeof x !== 'number') return 660; const g = w.gap || null; if (!g) return 660; if (x >= g.l && x <= g.r) return 752; return 660; }
function woodBox(w, x, y, ww, hh, a = 0) { w.bodies.push({ kind: 'box', x, y, vx: 0, vy: 0, angle: a, angVel: 0, w: ww, h: hh, invMass: 0, restitution: 0.2, friction: 0.7, static: true, dead: false, color: 'wood' }); }
function crate(w, x, y, v = {}) { w.bodies.push({ kind: 'box', x, y, vx: v.vx || 0, vy: v.vy || 0, angle: v.a || 0, angVel: v.w || 0, w: 46, h: 46, invMass: 1 / 1.0, restitution: 0.15, friction: 0.5, static: false, dead: false, color: 'crate', crate: true, sleeping: false }); }
function ball(w, x, y, v = {}) { w.bodies.push({ kind: 'circle', x, y, vx: v.vx || 0, vy: v.vy || 0, angle: 0, angVel: v.w || 0, r: 18, invMass: 1 / 1.0, restitution: 0.5, friction: 0.4, static: false, dead: false, color: v.steel ? 'metal' : 'ball', steel: !!v.steel, sleeping: false }); }
function wheel(w, x, y) { w.bodies.push({ kind: 'circle', x, y, vx: 0, vy: 0, angle: 0, angVel: 0, r: 24, invMass: 1 / 1.4, restitution: 0.15, friction: 0.1, static: false, dead: false, color: 'wheel', sleeping: false }); }
function rope(w, ax, ay, n = 5, spread = 18) { for (let i = 0; i < n; i++) { w.bodies.push({ kind: 'circle', x: ax, y: ay + i * 20, vx: 0, vy: 0, angle: 0, angVel: 0, r: 6, invMass: 1 / 0.3, restitution: 0, friction: 0.5, static: false, dead: false, color: 'rope', rope: true, anchor: (i === 0) ? { x: ax, y: ay, keep: i === 0 } : null, sleeping: true }); } }
function bomb(w, x, y, detonated) { w.bodies.push({ kind: 'circle', x, y, vx: 0, vy: 0, angle: 0, angVel: 0, r: 16, invMass: 1 / 0.9, restitution: 0, friction: 0.6, static: false, dead: false, color: 'bomb', bomb: true, detonated: !!detonated, deadTimer: 0, sleeping: false }); }
function balloon(w, x, y, tether) { w.bodies.push({ kind: 'circle', x, y, vx: 0, vy: 0, angle: 0, angVel: 0, r: 20, invMass: 1 / 0.4, restitution: 0.1, friction: 0.3, static: false, dead: false, color: 'balloon', balloon: true, tether: tether || null, life: 8, sleeping: false }); }
function target(w, x, y) { w.target = { x, y, r: 34, idx: (w.startTick || 0) / (1000 / 60) }; }
function dustAt(w, x, y, o = {}) { const spd = o.spd || 1; for (let i = 0; i < (o.n || 7); i++) { w.particles.push({ x: x + (Math.sin(i * 1.7 + (o.seed || 0)) * 14), y: y + Math.cos(i * 2.3) * 10, vx: Math.sin(i * 1.3 + (o.seed || 0)) * 45 * spd, vy: -Math.abs(Math.cos(i * 0.9)) * 80 * spd - 20, life: 0.5 + (i % 4) * 0.12, r: 5 + (i % 3) * 4, color: 'dust' }); } }
function debrisAt(w, x, y, o = {}) { for (let i = 0; i < (o.n || 5); i++) { w.particles.push({ x, y, vx: (Math.sin(i * 2.1 + (o.seed || 0)) * (60 + i * 12)) * (o.dir || 1), vy: -(40 + i * 18), life: 0.8 + (i % 3) * 0.2, r: 3 + (i % 3) * 2, color: (i % 2 ? 'woodLight' : 'wood') }); } }
function sparkle(w, x, y, n = 10) { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; w.particles.push({ x, y, vx: Math.cos(a) * 55, vy: Math.sin(a) * 55, life: 0.5 + (i % 3) * 0.1, r: 3, color: 'target' }); } }
function confetti(w, x, y, n = 14) { const cols = ['balloon', 'accent', 'spring', 'target', 'star']; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; w.particles.push({ x, y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130 - 40, life: 1.0 + (i % 3) * 0.2, r: 3 + (i % 2) * 2, color: cols[i % cols.length] }); } }

// Deterministic autopilot: pick a stack of parts by budget and geometry and lay it down.
export function autopilotBuild(game, rng) { const w = game.world; const parts = game.parts || []; const out = []; const used = parts.length; for (let i = 0; i < 4; i++) { const p = Math.floor(rng() * 8); const cand = (w.autoplan && w.autoplan[i]) || null; out.push({ kind: p, x: cand ? cand.x : 100 + rng() * 400, y: cand ? cand.y : 300 + rng() * 200, a: cand ? cand.a : 0 }); } game.partsPlaced = used + out.length; return out; }

export function stageShot(game, shot, rng) { game.autoplan = undefined; const w = game.world; w.bodies = []; w.particles = []; w.target = null; w.popups = []; w.shake = { x: 0, y: 0, t: 0 }; w.gap = null; w.startTick = 0; w.mode = w.mode || 'SANDBOX'; w.selected = 1; w.grid = true;
 if (shot === 'start') { w.mode = 'TITLE'; w.fps = 60; w.score = 0; w.partsUsed = 0; w.budget = -1;
  woodBox(w, 905, 632, 220, 24, 0); for (let i = 0; i < 5; i++) crate(w, 905, 598 - i * 48); const px = 520, gy = 470; crate(w, 430, gy - 23, { a: 0 }); crate(w, 610, gy - 23, { a: 0 }); woodBox(w, px, gy - 14, 300, 12, 0);
  wheel(w, 770, 634); crate(w, 770, 598, { a: 0 }); wheel(w, 838, 634); crate(w, 838, 598, { a: 0 });
  rope(w, 150, 90, 5); balloon(w, 180, 470, { x: 430, y: grayTop(w, 430) }); balloon(w, 250, 430); balloon(w, 1120, 500, { x: 1120, y: 300 }); confetti(w, 905, 380, 8);
  return;
 }
 if (shot === 'play') { w.mode = 'CHALLENGE'; w.challenge = { name: 'BRIDGE THE GAP', goal: 'Get the steel ball into the green zone on the right.' }; w.partsUsed = 6; w.budget = 10; w.fps = 60; gravityStable(w); w.gap = { l: 510, r: 770 }; w.goalText = 'Get the steel ball into the green zone on the right.';
  woodBox(w, 470, 632, 200, 24, 0); woodBox(w, 900, 632, 260, 24, 0);
  woodBox(w, 210, 598, 140, 14, 0); ball(w, 250, 566, { steel: true, vx: 120, w: 3 });
  woodBox(w, 560, 560, 120, 14, -0.35); woodBox(w, 640, 520, 120, 14, -0.28); crate(w, 540, 600); crate(w, 700, 600);
  wheel(w, 820, 634); crate(w, 820, 598); rope(w, 980, 360, 5, 0); target(w, 940, 600); sparkle(w, 940, 600, 8);
  return;
 }
 if (shot === 'collapse') { w.mode = 'CHALLENGE'; w.challenge = { name: 'TOPPLE THE TOWER', goal: 'Knock every crate off the platform!' }; w.partsUsed = 4; w.budget = 8; w.fps = 60; w.fall = true; w.goalText = 'Knock every crate off the platform!'; w.autoplan = null;
  woodBox(w, 905, 652, 240, 20, 0); bomb(w, 905, 470, true);
  crate(w, 760, 300, { vx: -180, vy: -60, a: 0.9, w: -6 }); crate(w, 1020, 260, { vx: 160, vy: -120, a: -0.7, w: 7 }); crate(w, 850, 520, { vx: -60, vy: 40, a: 0.3, w: 4 }); crate(w, 980, 560, { vx: 90, vy: 30, a: 1.2, w: -5 }); crate(w, 905, 660, { vx: 18, vy: 160, a: -1.1, w: 6 }); ball(w, 640, 420, { vx: -220, vy: -80, w: 9 });
  dustAt(w, 905, 560, { n: 9, spd: 2, seed: 3 }); dustAt(w, 760, 460, { n: 6, spd: 1.5, seed: 7 }); dustAt(w, 1030, 520, { n: 6, spd: 1.4, seed: 11 }); debrisAt(w, 905, 520, { n: 6, dir: 1, seed: 5 }); debrisAt(w, 820, 480, { n: 4, dir: -1, seed: 9 });
  w.popups.push({ x: 880, y: 300, text: '+120', life: 1, color: 'accent' }); w.popups.push({ x: 980, y: 330, text: 'THUD', life: 0.8, color: 'danger' }); w.shake = { x: 0, y: 0, t: 0.5 }; return;
 }
 if (shot === 'end') { w.mode = 'COMPLETE'; w.challenge = { name: 'BRIDGE THE GAP', goal: 'Get the steel ball into the green zone on the right.' }; w.fps = 60; w.stars = 3; w.partsUsed = 6; w.budget = 10; w.score = 3000 + 200 + 150; w.scoreParts = 200; w.scoreTime = 150; w.goalText = 'BRIDGE THE GAP'; confetti(w, 640, 300, 16); sparkle(w, 640, 380, 10); woodBox(w, 640, 652, 600, 20, 0); return;
 }
 }

function grayTop(w, x) { return 652; }
function gravityStable(w) { w.gravity = 900; w.gravityFlip = false; }
