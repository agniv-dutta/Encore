import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="mx-auto max-w-xl border-2 border-ink bg-paper-deep p-8"
    >
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-vermilion-deep">
        404 — Blank Wall
      </p>
      <h2 id="not-found-heading" className="mt-2 font-display text-5xl uppercase tracking-tight">
        Nothing pasted here
      </h2>
      <p className="mt-3 text-sm">
        That bill&apos;s either torn down or never printed. Check the street wall instead.
      </p>
      <div className="mt-6">
        <Link
          to="/"
          className="focus-ring inline-flex min-h-[44px] items-center border-2 border-ink bg-ink px-5 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-paper"
        >
          Back to box office
        </Link>
      </div>
    </section>
  );
}
