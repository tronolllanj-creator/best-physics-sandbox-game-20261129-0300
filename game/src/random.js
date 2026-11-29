// game/src/random.js
// Single seeded PRNG. All simulation randomness flows through this so runs are
// deterministic for a given seed. Do not call Math.random anywhere in the sim.

// mulberry32: small fast 32-bit seeded generator, returns floats in [0, 1).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Factory: hand out an object with the handful of helpers the sim uses.
export function createRng(seed) {
  const next = mulberry32(seed);
  return {
    // raw float in [0, 1)
    next,
    // float in [min, max)
    range: (min, max) => min + next() * (max - min),
    // integer in [min, max] inclusive
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    // random element of a non-empty array
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  };
}
