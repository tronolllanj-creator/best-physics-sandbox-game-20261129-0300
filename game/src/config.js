/* TUMBLEYARD — shared configuration.
 * Single source of truth for palette, field geometry, physics constants,
 * part costs, challenge budgets, star thresholds and score values.
 * Plain ES module, no imports, no side effects. */

export const CONFIG = {
  // ---- Palette (hexes mirrored in render.js) ----
  palette: {
    skyTop: '#8fc3e8',
    skyHorizon: '#d9ecf7',
    ground: '#7a5c3e',
    groundTop: '#9c7b52',
    wood: '#b07a3f',
    woodDark: '#7d5527',
    woodLight: '#d9a55e',
    crate: '#c98f4a',
    crateDark: '#8f6230',
    metal: '#7d8a99',
    metalDark: '#525d6b',
    ball: '#e05a4e',
    ballDark: '#a83a32',
    wheel: '#3f3a35',
    balloon: '#e86a9d',
    balloonDark: '#b84a78',
    spring: '#37c8d9',
    bomb: '#2b2b2b',
    bombFuse: '#f0c040',
    rope: '#8a6b45',
    target: '#59d867',
    targetDark: '#2f8f46',
    dust: '#d8c9a8',
    text: '#22303c',
    muted: '#5d6f7d',
    panel: '#ffffff',
    panelEdge: '#b8c4cc',
    toolbar: '#2b3440',
    toolbarText: '#eef2f5',
    accent: '#f0a832',
    danger: '#e05a4e',
    star: '#f0c040',
    sky: '#8fc3e8',
    skyBottom: '#d9ecf7',
    bottom: '#7a5c3e'
  },

  // ---- Field & sim ----
  field: { w: 1280, h: 720 },
  dt: 1 / 60,
  floorY: 660,
  walls: { left: 20, right: 1260 },
  wallsCeilY: 0,
  gravity: 900, // px/s^2
  wind: { base: 0, max: 360, accelPerStep: 22 },

  // ---- Solvers ----
  solver: { iterations: 3, pinIterations: 2 },
  correction: { percent: 0.8, slop: 0.5 },
  sleep: { time: 0.5, vel: 8, angVel: 0.4 },
  windAccelScale: 1,
  bomb: { radius: 180, impulse: 900, fuse: 2.5 },
  balloon: { life: 12, buoyancy: 520 },
  spring: { k: 220, damp: 8, bounce: 1.25 },
  snap: { grid: 20, rotateDeg: 15 },

  // ---- Part catalogue (id -> meta) ----
  parts: {
    1: { id: 1, name: 'Plank', key: '1', cost: 1, color: 'wood', shape: 'box', w: 120, h: 14 },
    2: { id: 2, name: 'Crate', key: '2', cost: 2, color: 'crate', shape: 'box', w: 46, h: 46 },
    3: { id: 3, name: 'Ball', key: '3', cost: 2, color: 'ball', shape: 'circle', r: 18 },
    4: { id: 4, name: 'Wheel', key: '4', cost: 3, color: 'wheel', shape: 'circle', r: 24 },
    5: { id: 5, name: 'Rope', key: '5', cost: 2, color: 'rope', shape: 'rope', segments: 5, segR: 6 },
    6: { id: 6, name: 'Bomb', key: '6', cost: 4, color: 'bomb', shape: 'circle', r: 16 },
    7: { id: 7, name: 'Balloon', key: '7', cost: 3, color: 'balloon', shape: 'circle', r: 20 },
    8: { id: 8, name: 'Spring', key: '8', cost: 3, color: 'spring', shape: 'box', w: 60, h: 12 }
  },
  partOrder: [1, 2, 3, 4, 5, 6, 7, 8],

  // ---- Challenge budgets and star thresholds ----
  challenges: [
    {
      id: 1,
      name: 'TOPPLE THE TOWER',
      goal: 'Knock every crate off the platform using at most 8 parts.',
      budget: 8,
      starLadder: [6, 8, 9999],
      win: 'topple'
    },
    {
      id: 2,
      name: 'BRIDGE THE GAP',
      goal: 'Get the steel ball from the left ledge into the green target on the right.',
      budget: 10,
      starLadder: [6, 10, 9999],
      win: 'ballToTarget'
    },
    {
      id: 3,
      name: 'SKY HOOK',
      goal: 'Land the ball in the high ring at right. Balloons and ropes encouraged.',
      budget: 10,
      starLadder: [6, 10, 9999],
      win: 'ballToRing'
    }
  ],

  // ---- Score values ----
  score: {
    perStar: 1000,
    perPartLeft: 50,
    timeBonusPerSecond: 12,
    timeBonusCap: 600,
    goalBonus: 250
  },

  // ---- Star thresholds (as ratio of budget) ----
  stars: { three: 2, two: 1, one: 9999 },

  audio: { master: 0.35, mutedStart: false }
};
