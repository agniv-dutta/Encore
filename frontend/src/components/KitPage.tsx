import { Button } from "./Button";
import { CategoryTag } from "./CategoryTag";
import { Countdown } from "./Countdown";
import { Field } from "./Field";
import { SeatStrip } from "./SeatStrip";
import { Stamp } from "./Stamp";

export function KitPage() {
  const now = new Date("2026-12-11T12:00:00Z");
  const inThreeDays = new Date("2026-12-14T16:00:00Z").toISOString();
  const inFiveHours = new Date("2026-12-11T17:10:00Z").toISOString();
  const pastTwoHours = new Date("2026-12-11T10:00:00Z").toISOString();

  return (
    <main className="paper-grain min-h-screen bg-paper px-6 py-10 text-ink">
      <div className="mx-auto max-w-4xl space-y-10">
        <header className="border-b-2 border-ink pb-4">
          <h1 className="overprint-title font-display text-6xl font-extrabold uppercase tracking-tight">
            Encore — Billposter Kit
          </h1>
          <p className="font-serif text-xl italic">Printed ephemera primitives &amp; ink tokens</p>
        </header>

        <section className="space-y-3">
          <h2 className="font-display text-3xl uppercase">Category Tags</h2>
          <div className="flex flex-wrap gap-3">
            <CategoryTag category="concert" />
            <CategoryTag category="conference" />
            <CategoryTag category="sports" />
            <CategoryTag category="theatre" />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-3xl uppercase">Buttons</h2>
          <div className="flex flex-wrap gap-3">
            <Button variant="ink">Ink Action</Button>
            <Button variant="vermilion">Vermilion Book</Button>
            <Button variant="ghost">Ghost Cancel</Button>
            <Button variant="ink" loading loadingLabel="Printing…">
              Submit
            </Button>
            <Button variant="vermilion" disabled>
              Sold Out
            </Button>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-3xl uppercase">Seat Strips</h2>
          <div className="space-y-2">
            <SeatStrip total={20} available={14} />
            <SeatStrip total={200} available={50} />
            <SeatStrip total={40} available={0} />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-3xl uppercase">Stamps</h2>
          <div className="flex flex-wrap gap-6 py-2">
            <Stamp text="SOLD OUT" />
            <Stamp text="DOORS CLOSED" tone="ink" tilt={6} />
            <Stamp text="VOID" tone="vermilion" tilt={-14} />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-3xl uppercase">Countdowns</h2>
          <div className="flex flex-wrap gap-4">
            <Countdown to={inThreeDays} now={now} prefix="Doors" />
            <Countdown to={inFiveHours} now={now} prefix="Doors" />
            <Countdown to={pastTwoHours} now={now} />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-3xl uppercase">Fields</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Event Code" hint="Uppercase alphanumeric">
              <input
                type="text"
                defaultValue="JAZZ-26"
                className="border-2 border-ink bg-paper px-3 py-2 font-mono text-sm"
              />
            </Field>
            <Field label="Email" hint="Where we send the stub" error="Already on the list">
              <input
                type="email"
                defaultValue="patron@example.com"
                className="border-2 border-vermilion bg-paper px-3 py-2 font-mono text-sm"
              />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-3xl uppercase">Textures</h2>
          <div className="deckle-edge halftone-band border-2 border-ink bg-paper-deep p-6">
            <p className="font-mono text-sm uppercase">Deckle edge + halftone band</p>
            <div className="perforation-line mt-4" />
          </div>
        </section>
      </div>
    </main>
  );
}
