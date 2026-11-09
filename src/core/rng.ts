/**
 * Seedable random number generator for src/core.
 *
 * Randomness in core must be deterministic and reproducible: the same seed
 * always yields the same sequence. This powers property-test determinism
 * (P11) and keeps the core pure. Do NOT use Math.random() or any real entropy
 * here, even though rng.ts is exempt from the core-purity lint rule.
 */
export interface Rng {
  /** Returns a float in [0, 1). */
  next(): number;
}

/**
 * Deterministic generator based on mulberry32: a small, dependency-free,
 * well-distributed 32-bit PRNG. Construct with a numeric seed; the same seed
 * reproduces the same sequence.
 */
export class SeededRng implements Rng {
  private state: number;

  constructor(seed: number) {
    // Coerce to a 32-bit unsigned integer so any numeric seed is usable.
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}
