import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "ink" | "vermilion" | "ghost";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  ink: "bg-ink text-paper border-2 border-ink hover:bg-ink/90",
  vermilion: "bg-vermilion text-ink border-2 border-ink hover:brightness-95",
  ghost: "bg-transparent text-ink border-2 border-ink hover:bg-paper-deep",
};

export function Button({
  variant = "ink",
  loading = false,
  loadingLabel = "Working…",
  disabled = false,
  type = "button",
  className = "",
  children,
  onClick,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      onClick={isDisabled ? undefined : onClick}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-paper disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${className}`.trim()}
      {...rest}
    >
      {loading ? loadingLabel : children}
    </button>
  );
}
