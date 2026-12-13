import type { CSSProperties } from "react";

export interface StampProps {
  text: string;
  tilt?: number;
  tone?: "vermilion" | "ink" | "pine";
  size?: "sm" | "md" | "lg";
  slam?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<StampProps["tone"]>, string> = {
  vermilion: "border-vermilion text-ink bg-paper/90",
  ink: "border-ink text-ink bg-paper/90",
  pine: "border-pine text-pine bg-paper/90",
};

const SIZE_CLASSES: Record<NonNullable<StampProps["size"]>, string> = {
  sm: "border-2 px-2 py-0.5 text-xs",
  md: "border-4 px-3 py-1 text-sm",
  lg: "border-8 px-6 py-2 text-2xl",
};

export function Stamp({
  text,
  tilt = -10,
  tone = "vermilion",
  size = "md",
  slam = false,
  className = "",
}: StampProps) {
  const style = {
    "--stamp-tilt": `${tilt}deg`,
  } as CSSProperties;

  return (
    <span
      data-tilt={String(tilt)}
      style={style}
      className={`tilt-stamp inline-block border-double font-mono font-bold uppercase tracking-[0.18em] select-none ${TONE_CLASSES[tone]} ${SIZE_CLASSES[size]} ${slam ? "animate-stamp-slam" : ""} ${className}`.trim()}
    >
      {text}
    </span>
  );
}
