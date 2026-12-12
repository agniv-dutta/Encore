import type { ReactNode } from "react";

export interface ClipboardShellProps {
  kicker: string;
  title: string;
  subtitle: string;
  formError?: string | null;
  notice?: string | null;
  children: ReactNode;
  footer?: ReactNode;
}

export function ClipboardShell({
  kicker,
  title,
  subtitle,
  formError,
  notice,
  children,
  footer,
}: ClipboardShellProps) {
  return (
    <section className="mx-auto max-w-lg py-4">
      <div className="relative border-4 border-ink bg-paper-deep p-6 pt-10 shadow-[6px_6px_0_var(--ink)] sm:p-8 sm:pt-12">
        <div
          aria-hidden="true"
          className="absolute -top-4 left-1/2 flex h-7 w-32 -translate-x-1/2 items-center justify-center border-2 border-ink bg-ink"
        >
          <span className="h-1.5 w-14 bg-paper-deep" />
        </div>

        <header className="border-b-2 border-dashed border-ink pb-4">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-vermilion-deep">
            {kicker}
          </p>
          <h2 className="mt-1 font-display text-5xl uppercase tracking-tight">{title}</h2>
          <p className="mt-1 font-serif text-lg italic">{subtitle}</p>
        </header>

        {formError ? (
          <div
            role="alert"
            className="mt-4 border-2 border-ink bg-vermilion/20 px-4 py-3 font-mono text-xs font-semibold text-ink"
          >
            {formError}
          </div>
        ) : null}

        {notice ? (
          <div
            role="status"
            className="mt-4 border-2 border-ink bg-mustard px-4 py-3 font-mono text-xs font-semibold text-ink"
          >
            {notice}
          </div>
        ) : null}

        <div className="mt-5">{children}</div>

        {footer ? <div className="mt-6 border-t border-ink/30 pt-4 text-sm">{footer}</div> : null}
      </div>
    </section>
  );
}
