// A small seeded RNG (mulberry32) so a match, a crowd and a screenshot scene
// are the same every time they run with the same seed. Nothing here reads
// Math.random, so staged screenshots are byte-stable across runs.

export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of an array. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
