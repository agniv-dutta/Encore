import { Link } from "react-router-dom";
import { CategoryTag } from "@/components/CategoryTag";

const TEASER_BILLS = [
  { day: "14", month: "DEC", category: "concert" as const, venue: "THE FOUNDRY", tilt: "-1.2deg" },
  { day: "19", month: "DEC", category: "theatre" as const, venue: "ROYAL LYCEUM", tilt: "1.1deg" },
  { day: "22", month: "DEC", category: "sports" as const, venue: "NORTH OVAL", tilt: "-0.8deg" },
  { day: "28", month: "DEC", category: "conference" as const, venue: "EXCHANGE HALL", tilt: "1.4deg" },
];

export function LockedLandingPage() {
  return (
    <div className="relative overflow-hidden py-4">
      <div
        aria-hidden="true"
        className="grid grid-cols-1 gap-6 opacity-35 blur-[1px] select-none sm:grid-cols-2 lg:grid-cols-4"
      >
        {TEASER_BILLS.map((bill, idx) => (
          <div
            key={idx}
            style={{ transform: `rotate(${bill.tilt})` }}
            className="deckle-edge border-2 border-ink bg-paper-deep p-5"
          >
            <div className="flex items-baseline justify-between border-b-2 border-ink pb-2">
              <span className="font-display text-6xl font-extrabold leading-none">{bill.day}</span>
              <span className="font-mono text-xs font-semibold uppercase">{bill.month}</span>
            </div>
            <div className="mt-3 space-y-2">
              <CategoryTag category={bill.category} />
              <div className="h-6 w-4/5 bg-ink/20" />
              <div className="h-4 w-3/5 bg-ink/15" />
              <p className="font-mono text-xs uppercase">{bill.venue}</p>
            </div>
          </div>
        ))}
      </div>

      <section
        aria-labelledby="locked-wall-heading"
        className="relative z-10 mx-auto -mt-28 max-w-xl border-4 border-ink bg-paper-deep p-6 shadow-[6px_6px_0_var(--ink)] sm:-mt-32 sm:p-8"
      >
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-vermilion-deep">
          Box Office — Papered Over
        </p>
        <h2 id="locked-wall-heading" className="mt-2 font-display text-5xl uppercase tracking-tight">
          Show your ID to see what&apos;s on
        </h2>
        <p className="mt-3 text-sm leading-relaxed">
          Tonight&apos;s bills are behind brown paper until you step up to the window. Sign in or get
          your name on the list to browse shows and tear a stub.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/login"
            className="focus-ring inline-flex min-h-[44px] items-center border-2 border-ink bg-ink px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wider text-paper"
          >
            Log in
          </Link>
          <Link
            to="/register"
            className="focus-ring inline-flex min-h-[44px] items-center border-2 border-ink bg-vermilion px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wider text-ink"
          >
            Get on the list
          </Link>
        </div>
      </section>
    </div>
  );
}
