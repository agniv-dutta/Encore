import type { CSSProperties } from "react";

export interface StampProps {
  text: string;
  tilt?: number;
  tone?: "vermilion" | "ink" | "pine";
  slam?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<StampProps["tone"]>, string> = {
  vermilion: "border-vermilion text-ink bg-paper/90",
  ink: "border-ink text-ink bg-paper/90",
  pine: "border-pine text-pine bg-paper/90",
};

export function Stamp({
  text,
  tilt = -10,
  tone = "vermilion",
  slam = false,
  className = "",
}: StampProps) {
  const style = {
    "--stamp-tilt": `${tilt}deg`,
    transform: `rotate(${tilt}deg)`,
  } as CSSProperties;

  return (
    <span
      data-tilt={String(tilt)}
      style={style}
      className={`inline-block border-4 border-double px-3 py-1 font-mono text-sm font-bold uppercase tracking-[0.18em] select-none ${TONE_CLASSES[tone]} ${slam ? "animate-stamp-slam" : ""} ${className}`.trim()}
    >
      {text}
    </span>
  );
}
