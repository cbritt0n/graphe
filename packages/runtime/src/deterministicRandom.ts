const UINT32_SCALE = 0x1_0000_0000;

function normalizeSeed(seed: number | string): number {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    return seed >>> 0;
  }

  if (typeof seed === "string") {
    return hashString(seed);
  }

  return 0;
}

function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash >>> 0;
}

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

  constructor(seed: number | string = 1) {
    this.seed = normalizeSeed(seed);
  }

  value(frameIndex: number, streamId: string, sampleIndex = 0): number {
    const streamHash = hashString(streamId);
    const frameHash = mix32(frameIndex >>> 0);
    const sampleHash = mix32(sampleIndex >>> 0);
    const combined = this.seed ^ streamHash ^ frameHash ^ sampleHash;
    return mix32(combined) / UINT32_SCALE;
  }

  stream(frameIndex: number, streamId: string): DeterministicRandomStream {
    return new DeterministicRandomStream(this, frameIndex, streamId);
  }
}

export class DeterministicRandomStream {
  private cursor = 0;

  constructor(
    private readonly random: DeterministicRandom,
    private readonly frameIndex: number,
    private readonly streamId: string
  ) {}

  nextFloat(): number {
    const result = this.random.value(this.frameIndex, this.streamId, this.cursor);
    this.cursor += 1;
    return result;
  }

  nextRange(min: number, max: number): number {
    if (max < min) {
      throw new Error(`Invalid range: min=${min} max=${max}`);
    }

    if (max === min) {
      return min;
    }

    return min + (max - min) * this.nextFloat();
  }

  nextInt(minInclusive: number, maxExclusive: number): number {
    if (maxExclusive <= minInclusive) {
      throw new Error(`Invalid int range: [${minInclusive}, ${maxExclusive})`);
    }

    const width = maxExclusive - minInclusive;
    return minInclusive + Math.floor(this.nextFloat() * width);
  }

  nextBoolean(chance = 0.5): boolean {
    if (chance <= 0) {
      return false;
    }

    if (chance >= 1) {
      return true;
    }

    return this.nextFloat() < chance;
  }

  reset(): void {
    this.cursor = 0;
  }
}
