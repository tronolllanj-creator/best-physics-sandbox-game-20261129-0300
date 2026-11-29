import { createBody, addPin, explodeAt, BODY_KIND } from './physics.js';
import { CONFIG } from './config.js';

export const PARTS = [
  {
    id: 1,
    key: 'plank',
    name: 'Plank',
    cost: 1,
    shape: 'box',
    color: '#c98a4b',
    dark: '#7a4d24',
    desc: 'A long timber beam. Great for beams, ramps and bridges.'
  },
  {
    id: 2,
    key: 'crate',
    name: 'Crate',
    cost: 2,
    shape: 'box',
    color: '#a9744a',
    dark: '#5c3d24',
    desc: 'A stout box. Stacks nicely, topples even better.'
  },
  {
    id: 3,
    key: 'ball',
    name: 'Ball',
    cost: 2,
    shape: 'circle',
    color: '#e8564b',
    dark: '#8f2f2a',
    desc: 'A rubber ball. Bounces and rolls with abandon.'
  },
  {
    id: 4,
    key: 'wheel',
    name: 'Wheel',
    cost: 3,
    shape: 'circle',
    color: '#4fb0ea',
    dark: '#22608a',
    desc: 'A chunky wheel. Spins freely; pairs great with planks.'
  },
  {
    id: 5,
    key: 'rope',
    name: 'Rope',
    cost: 2,
    shape: 'rope',
    color: '#d8c07f',
    dark: '#8a7440',
    desc: 'A flexible line swaying from a fixed anchor.'
  },
  {
    id: 6,
    key: 'bomb',
    name: 'Bomb',
    cost: 4,
    shape: 'circle',
    color: '#3a3a44',
    dark: '#17171d',
    desc: 'Fuses 2.5s after placed. Touches off near things it misses.'
  },
  {
    id: 7,
    key: 'balloon',
    name: 'Balloon',
    cost: 3,
    shape: 'circle',
    color: '#ff7ab6',
    dark: '#b0407a',
    desc: 'Lifts whatever it is pinned to. Pops after 12 seconds.'
  },
  {
    id: 8,
    key: 'spring',
    name: 'Spring',
    cost: 3,
    shape: 'box',
    color: '#7ad07c',
    dark: '#3c7c3d',
    desc: 'A coiled launcher. Kicks anything that lands on it.'
  }
];

const partById = new Map();
for (const p of PARTS) partById.set(p.id, p);

function setCommon(body, partId) {
  body.part = partId;
  body.age = 0;
  body.muted = false;
  return body;
}

function makeCircle(rng, partId, x, y, r, opts) {
  const o = Object.assign({ x, y, r }, opts || {});
  const b = createBody(BODY_KIND.CIRCLE, o);
  setCommon(b, partId);
  return b;
}

function makeBox(rng, partId, x, y, w, h, angle, opts) {
  const o = Object.assign({ x, y, w, h, angle: angle || 0 }, opts || {});
  const b = createBody(BODY_KIND.BOX, o);
  setCommon(b, partId);
  return b;
}

function spawnPlank(rng, partId, x, y, angle) {
  const cfg = CONFIG.parts[1];
  if (rng) {
    const jitter = (rng.next() - 0.5) * (CONFIG.snap.rotateDeg * Math.PI / 180); // rng is the rng object
    angle = (angle || 0) + jitter;
  }
  return makeBox(rng, partId, x, y, cfg.w, cfg.h, angle);
}

function spawnCrate(rng, partId, x, y, angle) {
  const cfg = CONFIG.parts[2];
  return makeBox(rng, partId, x, y, cfg.w, cfg.h, angle || 0);
}

function spawnBall(rng, partId, x, y, angle) {
  const cfg = CONFIG.parts[3];
  return makeCircle(rng, partId, x, y, cfg.r);
}

function spawnWheel(rng, partId, x, y, angle) {
  const cfg = CONFIG.parts[4];
  const b = makeCircle(rng, partId, x, y, cfg.r);
  b.restitution = 0.15;
  b.friction = 0.9;
  if (angle) b.angle = angle;
  return b;
}

function spawnRope(rng, partId, x, y, angle) {
  const cfg = CONFIG.parts[5];
  const a = angle || 0;
  const dirX = Math.sin(a);
  const dirY = Math.cos(a);
  const seg = cfg.segR * 2;
  const anchor = makeCircle(rng, partId, x - (dirX * seg * (cfg.segments - 1)) / 2, y - (dirY * seg * (cfg.segments - 1)) / 2, cfg.segR);
  anchor.static = true;
  anchor.invMass = 0;
  anchor.invI = 0;
  anchor.isAnchor = true;
  anchor.part = partId;
  anchor.age = 0;
  const bodies = [anchor];
  let last = anchor;
  for (let i = 0; i < cfg.segments; i++) {
    const px = x - (dirX * seg * (cfg.segments - 1)) / 2 + dirX * seg * (i + 0.5);
    const py = y - (dirY * seg * (cfg.segments - 1)) / 2 + dirY * seg * (i + 0.5);
    const link = makeCircle(rng, partId, px, py, cfg.segR);
    link.part = partId;
    link.age = 0;
    const rest = seg * 0.92;
    addPin(worldRef, last, link, rest);
    bodies.push(link);
    last = link;
  }
  for (let k = 0; k < bodies.length - 1; k++) worldRef.bodies.push(bodies[k]); // avoid double-push of last link
  return last;
}

function spawnBomb(rng, partId, x, y, angle) {
  const cfg = CONFIG.parts[6];
  const b = makeCircle(rng, partId, x, y, cfg.r);
  b.fuse = CONFIG.bomb.fuse;
  b.restitution = 0.3;
  b.friction = 0.6;
  return b;
}

function spawnBalloon(rng, partId, x, y, angle) {
  const cfg = CONFIG.parts[7];
  const anchor = makeCircle(rng, partId, x, y + 34, 4);
  anchor.static = true;
  anchor.invMass = 0;
  anchor.invI = 0;
  anchor.isAnchor = true;
  anchor.part = partId;
  anchor.age = 0;
  const b = makeCircle(rng, partId, x, y, cfg.r);
  b.lift = 1;
  b.popTimer = CONFIG.balloon.life;
  b.restitution = 0.2;
  b.friction = 0.3;
  worldRef.bodies.push(anchor); // balloon anchor must simulate
  addPin(worldRef, anchor, b, 34);
  return b;
}

function spawnSpring(rng, partId, x, y, angle) {
  const cfg = CONFIG.parts[8];
  const b = makeBox(rng, partId, x, y, cfg.w, cfg.h, angle || 0);
  b.spring = true;
  b.springBoost = 460;
  b.k = CONFIG.spring.k;
  b.damp = CONFIG.spring.damp;
  return b;
}

let worldRef = null;

export function spawnPart(world, rng, partId, x, y, angle) {
  worldRef = world;
  const p = partById.get(partId);
  if (!p) return null;
  let body = null;
  switch (partId) {
    case 1: body = spawnPlank(rng, partId, x, y, angle); break;
    case 2: body = spawnCrate(rng, partId, x, y, angle); break;
    case 3: body = spawnBall(rng, partId, x, y, angle); break;
    case 4: body = spawnWheel(rng, partId, x, y, angle); break;
    case 5: body = spawnRope(rng, partId, x, y, angle); break;
    case 6: body = spawnBomb(rng, partId, x, y, angle); break;
    case 7: body = spawnBalloon(rng, partId, x, y, angle); break;
    case 8: body = spawnSpring(rng, partId, x, y, angle); break;
    default: return null;
  }
  if (body && !body.dead) world.bodies.push(body);
  return body;
}

export function eraseBody(world, body) {
  if (!body) return;
  body.dead = true;
  let i = world.pins.findIndex((pin) => pin.a === body || pin.b === body); // reassigned below
  while (i >= 0) {
    world.pins.splice(i, 1);
    body.part = -1;
    body.age = 0;
    const j = world.pins.findIndex((pin) => pin.a === body || pin.b === body);
    if (j === i) break;
    i = j;
  }
  let s = world.springs.findIndex((spring) => spring.a === body || spring.b === body); // reassigned below
  while (s >= 0) {
    world.springs.splice(s, 1);
    const k = world.springs.findIndex((spring) => spring.a === body || spring.b === body);
    if (k === s) break;
    s = k;
  }
  const bi = world.bodies.indexOf(body);
  if (bi >= 0) world.bodies.splice(bi, 1);
}

export function clearParts(world) {
  const toErase = world.bodies.filter((b) => b.part > 0 && !b.isAnchor);
  for (const b of toErase) eraseBody(world, b);
  for (let i = world.pins.length - 1; i >= 0; i--) {
    const pin = world.pins[i];
    const keepA = world.bodies.indexOf(pin.a) >= 0;
    const keepB = world.bodies.indexOf(pin.b) >= 0;
    if (!keepA || !keepB) world.pins.splice(i, 1);
  }
  for (let i = world.springs.length - 1; i >= 0; i--) {
    const spring = world.springs[i];
    const keepA = world.bodies.indexOf(spring.a) >= 0;
    const keepB = world.bodies.indexOf(spring.b) >= 0;
    if (!keepA || !keepB) world.springs.splice(i, 1);
  }
}
