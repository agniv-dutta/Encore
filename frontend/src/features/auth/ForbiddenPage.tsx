import { Link } from "react-router-dom";

export function ForbiddenPage() {
  return (
    <section
      aria-labelledby="forbidden-heading"
      className="mx-auto max-w-xl border-2 border-ink bg-paper-deep p-8"
    >
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-vermilion-deep">
        403 — Backstage
      </p>
      <h2 id="forbidden-heading" className="mt-2 font-display text-5xl uppercase tracking-tight">
        Stage door is staff only
      </h2>
      <p className="mt-3 text-sm">
        Your pass only covers front-of-house. Head back out to the street wall or check your stubs.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          to="/wall"
          className="focus-ring inline-flex min-h-[44px] items-center border-2 border-ink bg-ink px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-paper"
        >
          Back to The Wall
        </Link>
        <Link
          to="/stubs"
          className="focus-ring inline-flex min-h-[44px] items-center border-2 border-ink px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-ink"
        >
          Stub Drawer
        </Link>
      </div>
    </section>
  );
}
