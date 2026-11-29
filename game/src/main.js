import { createRng } from './random.js';
import { CONFIG } from './config.js';
import {
  createGame,
  stepGame,
  MODES,
  EVENT_THUD,
  EVENT_BOOM,
  EVENT_POP,
  EVENT_WIN,
  EVENT_STAR,
  EVENT_PLACE,
} from './world.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js'; // the file is render.js, not renderer.js
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/* ------------------------------------------------------------------ *
 * TUMBLEYARD · main boot & the one loop
 * A fixed 1/60 step simulation with a render pass over canvas #cvs.
 * Supports ?seed=N and ?shot=start|play|collapse|end staging snapshots.
 * ------------------------------------------------------------------ */

const DT = CONFIG.dt;
const MAX_STEPS = 5;
const LS_KEY = 'tumbleyard.best.v1';
const SHOTS = ['start', 'play', 'collapse', 'end'];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function params() {
  const q = new URLSearchParams(window.location.search);
  let seed = parseInt(q.get('seed'), 10);
  if (!Number.isFinite(seed) || seed < 0) seed = 1;
  const shot = q.get('shot');
  return { seed, shot: SHOTS.indexOf(shot) >= 0 ? shot : null };
}

function readBest() {
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch (e) {
    return 0;
  }
}

function writeBest(val) {
  try {
    window.localStorage.setItem(LS_KEY, String(val));
  } catch (e) {
    /* localStorage blocked — best score is best-effort only */
  }
}

function playEvent(au, ev) {
  if (!au || !ev || !ev.type) return;
  switch (ev.type) {
    case EVENT_THUD: au.thud(ev.mass || 1); break;
    case EVENT_BOOM: au.boom(); break;
    case EVENT_POP: au.pop(); break;
    case EVENT_WIN: au.chime(); break;
    case EVENT_STAR: au.chime(); break;
    case EVENT_PLACE: au.click(); break;
    default: break;
  }
}

function bestLine(best) {
  return 'best ' + (best > 0 ? best : '—');
}

function writeTitleStatus(bestTick, g) {
  return 'TUMBLEYARD · ' + bestLine(bestTick);
}

function writePlayStatus(bestTick, g) {
  const parts = g.budget > 0 ? g.partsUsed + '/' + g.budget : '∞';
  const score = g.mode === MODES.COMPLETE ? 'score ' + g.score + ' · ' : '';
  return g.goalText + ' · ' + parts + ' parts · score ' + g.score + ' · ' + bestLine(bestTick);
}

function writeStatus(status, bestTick, g) {
  if (!status) return;
  const text = writeTitleStatus(bestTick, g);
  if (status.textContent !== text) status.textContent = text;
}

function setSize(cvs, cfg) {
  cvs.width = cfg.w;
  cvs.height = cfg.h;
  cvs.style.width = cfg.w + 'px';
  cvs.style.height = cfg.h + 'px';
}

function main() {
  const params1 = params();
  const rng = createRng(params1.seed);
  const cvs = document.getElementById('cvs');
  const status = document.getElementById('status');

  if (!cvs) {
    window.__shotError = 'canvas #cvs not found';
    return;
  }

  setSize(cvs, CONFIG.field);
  const game = createGame(() => rng); // createGame calls the factory and stores the rng object // pass the rng object, world.js uses .range/.next
  const input = createInput(cvs);
  const renderer = createRenderer(cvs);
  const audio = createAudio();

  const bestTick = readBest();
  let best = bestTick;
  let acc = 0;
  let last = 0;
  let raf = 0;
  let statusDirty = true;

  if (status) status.textContent = bestLine(bestTick);

  if (params1.shot) {
    stageShot(game, params1.shot, rng.next); // stageShot takes the rng function
    renderer.draw(game);
    renderer.draw(game);
    if (status) status.textContent = 'snapshot ' + params1.shot + ' · ' + bestLine(bestTick);
    window.__shotReady = true;
    return;
  }

  function saveBest() {
    if (game.score > best) {
      best = game.score;
      writeBest(best);
      statusDirty = true;
    }
  }

  function simulate(dt) {
    stepGame(game, input, dt);
    const evs = game.events;
    const n = evs.length;
    for (let i = 0; i < n; i++) playEvent(audio, evs[i]);
    evs.length = 0;
    if (game.muted !== audio.muted) audio.setMuted(game.muted);
    if (game.windOn !== audio._windOn) audio.setWind(game.windOn);
    if (game.mode === MODES.COMPLETE) saveBest();
    statusDirty = true;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!last) last = now;
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    if (dt < 0) dt = 0;
    acc += dt;
    if (acc > 3) acc = 3;
    let s = 0;
    while (acc >= DT && s < MAX_STEPS) {
      simulate(DT);
      acc -= DT;
      s++;
    }
    if (s === MAX_STEPS) acc = 0;
    renderer.draw(game);
    if (statusDirty && status) {
      const text = game.mode === MODES.TITLE
        ? writeTitleStatus(best, game)
        : writePlayStatus(best, game);
      if (status.textContent !== text) status.textContent = text;
      statusDirty = false;
    }
  }

  let t0 = 0;
  function fps(t) {
    game.fps = clamp(t - t0 > 0 ? 1 / (t - t0) : 60, 1, 240);
    t0 = t;
  }

  window.addEventListener('resize', () => setSize(cvs, CONFIG.field));
  window.addEventListener('error', (e) => { window.__shotError = e && e.message ? e.message : 'error'; });
  window.__tumbleyard = game;

  raf = requestAnimationFrame((now) => {
    last = now;
    t0 = now;
    fps(now);
    frame(now);
  });
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', main);
  } else {
    main();
  }
}
