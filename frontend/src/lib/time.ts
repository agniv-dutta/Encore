import { format, isSameDay } from "date-fns";

export function formatCountdown(toIso: string, nowDate: Date = new Date()): string {
  const target = new Date(toIso);
  const diffMs = target.getTime() - nowDate.getTime();

  if (Number.isNaN(target.getTime())) {
    return "";
  }

  if (diffMs <= 0) {
    const absMinutes = Math.floor(Math.abs(diffMs) / 60_000);
    if (absMinutes < 60) {
      return `started ${Math.max(1, absMinutes)}m ago`;
    }
    const absHours = Math.floor(absMinutes / 60);
    if (absHours < 24) {
      return `started ${absHours}h ago`;
    }
    const absDays = Math.floor(absHours / 24);
    return `started ${absDays}d ago`;
  }

  const totalMinutes = Math.floor(diffMs / 60_000);
  const totalHours = Math.floor(totalMinutes / 60);

  if (totalHours >= 24) {
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    return `in ${days}d ${hours}h`;
  }

  if (isSameDay(target, nowDate) && totalHours >= 6) {
    return `today ${format(target, "HH:mm")}`;
  }

  const minutes = totalMinutes % 60;
  return `in ${totalHours}h ${minutes}m`;
}
