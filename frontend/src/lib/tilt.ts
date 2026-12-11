export function seededRandom(seed: number): number {
  const hash = Math.sin(seed * 12.9898) * 43758.5453;
  return hash - Math.floor(hash);
}

export function deterministicTilt(seed: number, maxDegrees = 1.5): number {
  const value = (seededRandom(seed) * 2 - 1) * maxDegrees;
  return Number(value.toFixed(2));
}
