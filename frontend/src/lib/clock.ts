export function getNow(): Date {
  return new Date();
}

export function hasStarted(startsAtIso: string, now: Date = getNow()): boolean {
  const target = new Date(startsAtIso);
  if (Number.isNaN(target.getTime())) {
    return false;
  }
  return target.getTime() <= now.getTime();
}
