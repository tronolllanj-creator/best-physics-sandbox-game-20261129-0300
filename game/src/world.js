import { CONFIG } from './config.js';
import { createPhysicsWorld, createBody, BODY_KIND } from './physics.js'; // createBody used by level builders
import { spawnPart, eraseBody, clearParts, PARTS as PARTS_TABLE } from './parts.js';

export const MODES = {
  TITLE: 'title',
  SANDBOX: 'sandbox',
  CHALLENGE: 'challenge',
  COMPLETE: 'complete',
  PAUSED: 'paused'
};

export const EVENT_THUD = 'thud';
export const EVENT_BOOM = 'boom';
export const EVENT_POP = 'pop';
export const EVENT_WIN = 'win';
export const EVENT_STAR = 'star';
export const EVENT_PLACE = 'place';
export const EVENT_ERASE = 'erase';

export function createGame(rngFn) {
  const rng = rngFn();
  const g = {
    rng,
    mode: MODES.TITLE,
    time: 0,
    score: 0,
    stars: 0,
    fps: 60,
    paused: false,
    bodies: [],
    pins: [],
    springs: [],
    particles: [],
    popups: [],
    events: [],
    gravityDir: 1,
    windOn: false,
    wind: 0,
    snap: false,
    selected: 0,
    drag: null,
    challenge: null,
    challengeIndex: -1,
    partsUsed: 0,
    budget: -1,
    target: null,
    gap: null,
    nextLabel: '',
    scoreTime: 0,
    scoreParts: 0,
    goalText: '',
    shake: 0,
    startTick: 0,
    rot: 0,
    muted: false,
    overBudget: false,
    winTime: 0,
    partsLeft: 0,
    timeBonus: 0,
    steelBall: null,
    towerCrates: null,
    world: null
  };
  g.world = g;
  return g;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function burst(g, x, y, count, color, spread, speedMax, life) {
  const r = g.rng;
  for (let i = 0; i < count; i++) {
    const ang = r.range(0, Math.PI * 2);
    const sp = r.range(speedMax * 0.3, speedMax);
    g.particles.push({
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      life: r.range(life * 0.5, life),
      maxLife: life,
      size: r.range(2, 6),
      color,
      kind: r.next() < 0.7 ? 'spark' : 'smoke'
    });
  }
}

function dustBurst(g, x, y) {
  const r = g.rng;
  for (let i = 0; i < 14; i++) {
    const ang = r.range(-Math.PI, 0);
    const sp = r.range(40, 160);
    g.particles.push({
      x: x + r.range(-10, 10),
      y: y + r.range(-6, 6),
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 40,
      life: r.range(0.5, 1.1),
      maxLife: 1.1,
      size: r.range(4, 9),
      color: 'rgba(180,170,150,0.5)',
      kind: 'smoke'
    });
  }
}

function popup(g, x, y, text, color) {
  g.popups.push({ x, y, text, color: color || '#fff', life: 1.4, maxLife: 1.4 });
}

function bodyCenterDistance(b, x, y) {
  const dx = b.x - x;
  const dy = b.y - y;
  return Math.sqrt(dx * dx + dy * dy);
}

function radToAngleStep(g) {
  return (CONFIG.snap.rotateDeg * Math.PI) / 180;
}

function applyGravityFlip(g) {
  g.gravityDir = -g.gravityDir;
  g.windOn = false;
  g.wind = 0;
  g.shake = Math.min(g.shake + 10, 26);
  burst(g, 640, 360, 18, 'rgba(140,200,255,0.8)', 0, 180, 0.8);
  popup(g, 640, 300, g.gravityDir === 1 ? 'GRAVITY DOWN' : 'GRAVITY UP', '#8fd0ff');
}

function applyWindToggle(g) {
  g.windOn = !g.windOn;
  if (!g.windOn) {
    g.wind = 0;
  } else if (g.wind === 0) {
    g.wind = (g.rng.next() < 0.5 ? -1 : 1) * CONFIG.wind.max * 0.5;
  }
  popup(g, 640, 120, g.windOn ? 'WIND ON' : 'WIND OFF', '#bfe9ff');
}

function addParticlesFromEvent(g, ev) {
  if (ev.type === EVENT_THUD) {
    const m = ev.mass || 1;
    const n = clamp(Math.floor(4 + m * 2), 4, 16);
    burst(g, ev.x, ev.y, n, 'rgba(200,190,160,0.55)', 0, 90 + m * 20, 0.6);
    g.shake = Math.min(g.shake + clamp(m * 0.4, 0, 6), 26);
  } else if (ev.type === EVENT_BOOM) {
    burst(g, ev.x, ev.y, 34, 'rgba(255,150,60,0.9)', 0, 320, 1.0);
    burst(g, ev.x, ev.y, 16, 'rgba(120,120,120,0.6)', 0, 160, 1.3);
    g.shake = Math.min(g.shake + 18, 30);
  } else if (ev.type === EVENT_POP) {
    burst(g, ev.x, ev.y, 16, 'rgba(255,120,150,0.9)', 0, 200, 0.7);
    g.shake = Math.min(g.shake + 5, 26);
  }
}

function stepParticles(g, dt) {
  const grav = 520 * g.gravityDir;
  for (let i = g.particles.length - 1; i >= 0; i--) {
    const p = g.particles[i];
    if (!p) continue;
    p.life -= dt;
    if (p.life <= 0) {
      g.particles.splice(i, 1);
      continue;
    }
    const drag = p.kind === 'smoke' ? 0.9 : 0.99;
    p.vx = p.vx * drag + g.wind * dt * 0.5;
    p.vy = p.vy * drag + (p.kind === 'smoke' ? -20 * dt : grav * dt * 0.5);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (g.particles.length > 400) {
    g.particles.splice(0, g.particles.length - 400);
  }
}

function stepPopups(g, dt) {
  for (let i = g.popups.length - 1; i >= 0; i--) {
    const p = g.popups[i];
    if (!p) continue;
    p.life -= dt;
    p.y -= 18 * dt;
    if (p.life <= 0) g.popups.splice(i, 1);
  }
}

function bodyUnderCursor(g, x, y) {
  const bodies = g.bodies;
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i];
    if (!b || b.dead) continue;
    if (b.part === -1) continue; // skip static platforms / anchors
    const d = bodyCenterDistance(b, x, y);
    const radius = (b.w || b.r || 20) * 0.75 + 12;
    if (d <= radius) return b;
  }
  return null;
}

function beginDrag(g, x, y) {
  const part = PARTS[g.selected];
  if (!part) return;
  g.drag = { active: true, x, y, angle: g.rot, type: 'place', partId: g.selected + 1 };
}

function endDrag(g, x, y) {
  const d = g.drag;
  if (!d || !d.active) {
    g.drag = null;
    return;
  }
  g.drag = null;
  if (g.mode === MODES.TITLE) {
    startSandbox(g);
  }
  if (g.mode !== MODES.SANDBOX && g.mode !== MODES.CHALLENGE) return;
  if (g.paused) return;
  let px = x;
  let py = y;
  if (g.snap) {
    const gs = CONFIG.snap.grid;
    px = Math.round(x / gs) * gs;
    py = Math.round(y / gs) * gs;
  }
  const part = d.type === 'place' ? PARTS[d.partId - 1] : null;
  if (!part) return;
  let angle = g.rot;
  const dx = x - d.x;
  const dy = y - d.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (part.shape === 'box' && part.id === 1 && len > 28) {
    angle = Math.atan2(dy, dx);
  }
  const cost = part.cost;
  if (g.mode === MODES.CHALLENGE && g.budget >= 0 && g.partsUsed + cost > g.budget) {
    g.overBudget = true;
    popup(g, px, py, 'INSUFFICIENT PARTS', '#ff8080');
    return;
  }
  g.overBudget = false;
  spawnPart(g, g.rng, part.id, px, py, angle);
  g.partsUsed += cost;
  if (g.mode === MODES.CHALLENGE && g.budget >= 0) {
    g.overBudget = g.partsUsed > g.budget;
  }
  g.events.push({ type: EVENT_PLACE, x: px, y: py });
  burst(g, px, py, 8, 'rgba(255,255,255,0.7)', 0, 120, 0.5);
}

function startSandbox(g) {
  g.mode = MODES.SANDBOX;
  g.challenge = null;
  g.challengeIndex = -1;
  g.budget = -1;
  g.partsUsed = 0;
  g.overBudget = false;
  g.target = null;
  g.gap = null;
  g.steelBall = null;
  g.towerCrates = null;
  g.goalText = 'Free build. Make it tumble.';
  g.nextLabel = '';
  clearParts(g);
  g.time = 0;
  g.startTick = g.time;
  g.winTime = 0;
}

function computeTimeBonus(g) {
  const elapsed = g.time - g.startTick;
  const base = 8;
  const bonus = Math.max(0, Math.round(400 - elapsed * 8));
  g.timeBonus = bonus;
  return bonus;
}

function computeStars(g) {
  const ladder = g.challenge ? g.challenge.starLadder : null;
  if (!ladder) return 3;
  const used = g.partsUsed;
  if (used <= ladder[0]) return 3;
  if (used <= ladder[1] && (g.budget < 0 || used <= g.budget)) return 2;
  return 1;
}

function topplingCheck(g) {
  const crates = g.towerCrates;
  if (!crates || crates.length === 0) return false;
  // Win only when EVERY crate is off the platform.
  for (let i = 0; i < crates.length; i++) {
    const c = crates[i];
    if (!c || c.dead) continue;
    if (c.y <= 645 && c.x >= 780 && c.x <= 1030) return false;
  }
  return true;
}


function ballReachedTarget(g) {
  const b = g.steelBall;
  const t = g.target;
  if (!b || !t || b.dead) return false;
  const dx = b.x - t.x;
  const dy = b.y - t.y;
  return (dx * dx + dy * dy) <= (t.r * t.r);
}

function completeChallenge(g, stars) {
  g.stars = stars;
  g.partsLeft = g.budget >= 0 ? Math.max(0, g.budget - g.partsUsed) : 0;
  const timeBonus = computeTimeBonus(g);
  g.timeBonus = timeBonus;
  g.scoreParts = g.partsLeft * CONFIG.score.perPartLeft;
  g.scoreTime = timeBonus;
  g.score = stars * CONFIG.score.perStar + g.scoreParts + timeBonus;
  g.winTime = g.time;
  g.mode = MODES.COMPLETE;
  g.nextLabel = g.challengeIndex < CONFIG.challenges.length - 1 ? 'NEXT LEVEL' : 'SANDBOX';
  g.events.push({ type: EVENT_WIN, stars, score: g.score });
  g.events.push({ type: EVENT_STAR, stars });
  burst(g, g.target ? g.target.x : 640, g.target ? g.target.y : 360, 40, 'rgba(255,220,120,0.9)', 0, 260, 1.2);
  g.shake = Math.min(g.shake + 8, 26);
}

export function stepGame(g, input, dt) {
  // Drain & handle input actions
  const actions = input.drainActions();
  for (let i = 0; i < actions.length; i++) {
    const a = actions[i];
    switch (a.type) {
      case 'select':
        g.selected = clamp(a.part, 0, 7);
        break;
      case 'rotateStart':
        g.rotHeld = true;
        break;
      case 'rotateStop':
        g.rotHeld = false;
        break;
      case 'toggleGrid':
        g.snap = !g.snap;
        break;
      case 'clear':
        g.clearExecuted = false;
        if (g.mode === MODES.SANDBOX || g.mode === MODES.CHALLENGE) {
          clearParts(g);
          if (g.mode === MODES.CHALLENGE) {
            const c = g.challenge;
            g.partsUsed = 0;
            g.overBudget = false;
            buildLevelStatic(g, g.challengeIndex, c);
          }
        }
        break;
      case 'flipGravity':
        applyGravityFlip(g);
        break;
      case 'toggleWind':
        applyWindToggle(g);
        break;
      case 'windDelta':
        if (g.windOn) {
          g.wind = clamp(g.wind + (a.value || 0), -CONFIG.wind.max, CONFIG.wind.max);
        }
        break;
      case 'playPause':
        if (g.mode === MODES.COMPLETE) {
          if (g.nextLabel === 'SANDBOX') startSandbox(g);
          else if (g.challengeIndex >= 0) startChallenge(g, g.challengeIndex + 1);
          else startSandbox(g);
        } else if (g.mode !== MODES.TITLE) {
          togglePause(g);
        } else {
          startSandbox(g);
        }
        break;
      case 'confirm':
        if (g.mode === MODES.TITLE) {
          startSandbox(g);
        } else if (g.mode === MODES.COMPLETE) {
          if (g.nextLabel === 'SANDBOX') startSandbox(g);
          else if (g.challengeIndex >= 0) startChallenge(g, g.challengeIndex + 1);
          else startSandbox(g);
        } else {
          togglePause(g);
        }
        break;
      case 'pause':
        if (g.mode !== MODES.TITLE && g.mode !== MODES.COMPLETE) togglePause(g);
        break;
      case 'mute':
        g.muted = !g.muted;
        break;
      case 'placeStart':
        if (g.mode === MODES.TITLE) {
          startSandbox(g);
        }
        if (g.paused) break;
        beginDrag(g, a.x, a.y);
        break;
      case 'placeEnd':
        endDrag(g, a.x, a.y);
        break;
      case 'rightClick':
        if (g.mode !== MODES.SANDBOX && g.mode !== MODES.CHALLENGE) break;
        const hit = bodyUnderCursor(g, a.x, a.y);
        if (hit) {
          eraseBody(g, hit);
          if (hit.part) g.partsUsed = Math.max(0, g.partsUsed - 1);
          g.events.push({ type: EVENT_ERASE, x: a.x, y: a.y });
          dustBurst(g, a.x, a.y);
        }
        break;
      default:
        break;
    }
  }

  // Continuous: held rotation
  if (g.rotHeld) {
    g.rot += radToAngleStep(g) * dt * 6;
  }

  // Wind behaviour
  if (g.windOn) {
    const prev = g.wind;
    g.wind += (g.windDirBase > 0 ? 1 : -1) * 30 * dt;
    if (g.wind > CONFIG.wind.max) { g.wind = CONFIG.wind.max; g.windDirBase = -1; }
    if (g.wind < -CONFIG.wind.max) { g.wind = -CONFIG.wind.max; g.windDirBase = 1; }
  } else {
    g.wind = lerp(g.wind, 0, clamp(dt * 4, 0, 1));
  }

  // Physics step
  const phys = g;
  phys.gravityDir = g.gravityDir;
  phys.wind = g.wind;
  const events = g.events;
  const beforeCount = events.length;
  stepPhysics(phys, dt, events);
  for (let i = beforeCount; i < events.length; i++) {
    addParticlesFromEvent(g, events[i]);
  }

  // Animate / age bodies
  for (let i = g.bodies.length - 1; i >= 0; i--) {
    const b = g.bodies[i];
    if (!b) continue;
    b.age += dt;
    if (b.dead) {
      g.bodies.splice(i, 1);
      continue;
    }
  }

  // Particles / popups / shake
  stepParticles(g, dt);
  stepPopups(g, dt);
  g.shake = Math.max(0, g.shake - dt * 30);

  // Time
  if (!g.paused && g.mode !== MODES.TITLE && g.mode !== MODES.COMPLETE) {
    g.time += dt;
  }

  // Challenge win checks
  if (g.mode === MODES.CHALLENGE && !g.paused) {
    const c = g.challenge;
    if (c) {
      if (c.win === 'topple' && topplingCheck(g)) {
        completeChallenge(g, computeStars(g));
      } else if (c.win === 'ballToTarget' && ballReachedTarget(g)) {
        completeChallenge(g, computeStars(g));
      } else if (c.win === 'ballToRing' && ballReachedTarget(g)) {
        completeChallenge(g, computeStars(g));
      }
    }
  }
}

function togglePause(g) {
  if (g.mode === MODES.PAUSED) {
    g.paused = false;
    g.mode = g.resumeMode || MODES.SANDBOX;
  } else if (g.mode !== MODES.TITLE && g.mode !== MODES.COMPLETE) {
    g.paused = true;
    g.resumeMode = g.mode;
    g.mode = MODES.PAUSED;
  }
}

function createStaticBox(g, x, y, w, h) {
  const b = createBody(BODY_KIND.BOX, { x, y, w, h, static: true });
  b.part = -1;
  b.age = 0;
  g.bodies.push(b);
  return b;
}

function createSteelBall(g, x, y) {
  const b = createBody(BODY_KIND.CIRCLE, { x, y, r: 18 });
  b.part = 0; // not a build part
  b.age = 0;
  b.vy = 0;
  g.bodies.push(b);
  g.steelBall = b;
  return b;
}

function buildLevelTower(g) {
  // platform
  createStaticBox(g, 905, 632, 220, 24);
  const crates = [];
  for (let i = 0; i < 6; i++) {
    const body = createBody(BODY_KIND.BOX, { x: 905, y: 597 - i * 46, w: 46, h: 46 }); // rest on platform top (620 - 23)
    body.part = 2;
    body.age = 0;
    g.bodies.push(body);
    crates.push(body);
  }
  g.towerCrates = crates;
  g.target = null;
  g.gap = null;
  g.goalText = 'Topple every crate off the platform.';
}

function buildLevelGap(g) {
  createStaticBox(g, 470, 632, 200, 24);
  createStaticBox(g, 900, 632, 260, 24);
  g.gap = { l: 510, r: 770 };
  createSteelBall(g, 250, 600);
  g.target = { x: 940, y: 600, r: 34 };
  g.towerCrates = null;
  g.goalText = 'Bridge the gap so the steel ball rolls to the target.';
}

function buildLevelSky(g) {
  createStaticBox(g, 250, 632, 160, 24);
  createSteelBall(g, 250, 600);
  g.target = { x: 900, y: 150, r: 34 };
  g.gap = null;
  g.towerCrates = null;
  g.goalText = 'Hook the sky: sling the ball up into the ring.';
}

export function startChallenge(g, index) {
  const c = CONFIG.challenges[index];
  if (!c) {
    startSandbox(g);
    return;
  }
  // reset
  g.bodies = [];
  g.pins = [];
  g.springs = [];
  g.particles = [];
  g.popups = [];
  g.events = [];
  g.challenge = c;
  g.challengeIndex = index;
  g.budget = c.budget;
  g.partsUsed = 0;
  g.overBudget = false;
  g.stars = 0;
  g.score = 0;
  g.scoreParts = 0;
  g.scoreTime = 0;
  g.timeBonus = 0;
  g.winTime = 0;
  g.partsLeft = 0;
  g.target = null;
  g.gap = null;
  g.steelBall = null;
  g.towerCrates = null;
  g.rot = 0;
  g.paused = false;
  g.mode = MODES.CHALLENGE;
  g.gravityDir = 1;
  g.windOn = false;
  g.wind = 0;
  g.shake = 0;
  g.time = 0;
  g.startTick = 0;
  g.goalText = c.goal || '';
  g.nextLabel = '';
  buildLevelStatic(g, index, c);
  g.events.push({ type: EVENT_PLACE, x: 0, y: 0 });
}

function buildLevelStatic(g, index, c) {
  if (index === 1) buildLevelGap(g);
  else if (index === 2) buildLevelSky(g);
  else buildLevelTower(g);
  const cur = g.challenge;
  if (cur) g.goalText = cur.goal || g.goalText;
}

// Ensure inputs
import { stepPhysics as _stepPhysics } from './physics.js';
function stepPhysics(ref, dt, events) {
  _stepPhysics(ref, dt, events);
}
