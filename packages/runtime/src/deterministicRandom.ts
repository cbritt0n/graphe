/**
 * Module overview: packages\runtime\src\deterministicRandom.ts implements graphe source behavior for this module.
 */
const UINT32_SCALE = 0x1_0000_0000;

/**
 * Functionality: Executes the function `normalizeSeed` for this module.
 * Parameters:
 * - seed (number | string): input used by this function.
 * Output: number.
 */
function normalizeSeed(seed: number | string): number {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    return seed >>> 0;
  }

  if (typeof seed === "string") {
    return hashString(seed);
  }

  return 0;
}

/**
 * Functionality: Executes the function `hashString` for this module.
 * Parameters:
 * - input (string): input used by this function.
 * Output: number.
 */
function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash >>> 0;
}

/**
 * Functionality: Executes the function `mix32` for this module.
 * Parameters:
 * - value (number): input used by this function.
 * Output: number.
 */
function mix32(value: number): number {
  let mixed = value >>> 0;
  mixed ^= mixed >>> 16;
  mixed = Math.imul(mixed, 0x7feb352d);
  mixed ^= mixed >>> 15;
  mixed = Math.imul(mixed, 0x846ca68b);
  mixed ^= mixed >>> 16;
  return mixed >>> 0;
}

export class DeterministicRandom {
  private readonly seed: number;

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - seed (number | string): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(seed: number | string = 1) {
    this.seed = normalizeSeed(seed);
  }

    /**
   * Functionality: Executes the method `value` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * - streamId (string): input used by this method.
   * - sampleIndex (unknown): input used by this method.
   * Output: number.
   */
value(frameIndex: number, streamId: string, sampleIndex = 0): number {
    const streamHash = hashString(streamId);
    const frameHash = mix32(frameIndex >>> 0);
    const sampleHash = mix32(sampleIndex >>> 0);
    const combined = this.seed ^ streamHash ^ frameHash ^ sampleHash;
    return mix32(combined) / UINT32_SCALE;
  }

    /**
   * Functionality: Executes the method `stream` for this module.
   * Parameters:
   * - frameIndex (number): input used by this method.
   * - streamId (string): input used by this method.
   * Output: DeterministicRandomStream.
   */
stream(frameIndex: number, streamId: string): DeterministicRandomStream {
    return new DeterministicRandomStream(this, frameIndex, streamId);
  }
}

export class DeterministicRandomStream {
  private cursor = 0;

    /**
   * Functionality: Executes the constructor `constructor` for this module.
   * Parameters:
   * - random (DeterministicRandom): input used by this constructor.
   * - frameIndex (number): input used by this constructor.
   * - streamId (string): input used by this constructor.
   * Output: a configured instance of the enclosing class.
   */
constructor(
    private readonly random: DeterministicRandom,
    private readonly frameIndex: number,
    private readonly streamId: string
  ) {}

    /**
   * Functionality: Executes the method `nextFloat` for this module.
   * Parameters: none.
   * Output: number.
   */
nextFloat(): number {
    const result = this.random.value(this.frameIndex, this.streamId, this.cursor);
    this.cursor += 1;
    return result;
  }

    /**
   * Functionality: Executes the method `nextRange` for this module.
   * Parameters:
   * - min (number): input used by this method.
   * - max (number): input used by this method.
   * Output: number.
   */
nextRange(min: number, max: number): number {
    if (max < min) {
      throw new Error(`Invalid range: min=${min} max=${max}`);
    }

    if (max === min) {
      return min;
    }

    return min + (max - min) * this.nextFloat();
  }

    /**
   * Functionality: Executes the method `nextInt` for this module.
   * Parameters:
   * - minInclusive (number): input used by this method.
   * - maxExclusive (number): input used by this method.
   * Output: number.
   */
nextInt(minInclusive: number, maxExclusive: number): number {
    if (maxExclusive <= minInclusive) {
      throw new Error(`Invalid int range: [${minInclusive}, ${maxExclusive})`);
    }

    const width = maxExclusive - minInclusive;
    return minInclusive + Math.floor(this.nextFloat() * width);
  }

    /**
   * Functionality: Executes the method `nextBoolean` for this module.
   * Parameters:
   * - chance (unknown): input used by this method.
   * Output: boolean.
   */
nextBoolean(chance = 0.5): boolean {
    if (chance <= 0) {
      return false;
    }

    if (chance >= 1) {
      return true;
    }

    return this.nextFloat() < chance;
  }

    /**
   * Functionality: Executes the method `reset` for this module.
   * Parameters: none.
   * Output: no value (void).
   */
reset(): void {
    this.cursor = 0;
  }
}

