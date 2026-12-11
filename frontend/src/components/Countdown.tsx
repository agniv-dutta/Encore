import { formatCountdown } from "@/lib/time";

export interface CountdownProps {
  to: string;
  now?: Date;
  prefix?: string;
  className?: string;
}

export function Countdown({ to, now, prefix, className = "" }: CountdownProps) {
  const text = formatCountdown(to, now);
  return (
    <time dateTime={to} className={`font-mono text-xs uppercase tracking-wider ${className}`.trim()}>
      {prefix ? `${prefix} ${text}` : text}
    </time>
  );
}
