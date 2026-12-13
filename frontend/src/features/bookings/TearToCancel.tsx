import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";

const HOLD_DURATION_MS = 700;
const TICK_MS = 50;

export interface TearToCancelProps {
  eventName: string;
  tickets: number;
  isPending: boolean;
  onConfirm: () => Promise<void>;
}

export function TearToCancel({
  eventName,
  tickets,
  isPending,
  onConfirm,
}: TearToCancelProps) {
  const [progress, setProgress] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);

  function stopHold() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    elapsedRef.current = 0;
    setProgress(0);
  }

  useEffect(() => () => stopHold(), []);

  function startHold() {
    if (isPending || timerRef.current !== null) {
      return;
    }
    elapsedRef.current = 0;
    timerRef.current = window.setInterval(() => {
      elapsedRef.current += TICK_MS;
      const pct = Math.min(100, Math.round((elapsedRef.current / HOLD_DURATION_MS) * 100));
      setProgress(pct);
      if (elapsedRef.current >= HOLD_DURATION_MS) {
        stopHold();
        void onConfirm();
      }
    }, TICK_MS);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isPending}
          data-hold-progress={progress}
          onPointerDown={startHold}
          onPointerUp={stopHold}
          onPointerLeave={stopHold}
          onPointerCancel={stopHold}
          className="focus-ring relative min-h-[44px] flex-1 overflow-hidden border-2 border-ink bg-paper px-3 py-2 font-mono text-xs font-semibold uppercase tracking-wider hover:bg-vermilion/20 disabled:opacity-50"
        >
          <span
            aria-hidden="true"
            style={{ width: `${progress}%` }}
            className="absolute inset-y-0 left-0 bg-vermilion/40 transition-none"
          />
          <span className="relative z-10">Tear up (hold)</span>
        </button>

        <Button
          variant="ghost"
          disabled={isPending}
          onClick={() => setConfirmOpen(true)}
        >
          Cancel booking
        </Button>
      </div>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Cancel booking"
      >
        <div className="space-y-4">
          <p className="text-sm">
            Tear up {tickets} {tickets === 1 ? "ticket" : "tickets"} for{" "}
            <strong className="font-semibold">{eventName}</strong>? Seats will return to the box
            office.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Keep stub
            </Button>
            <Button
              variant="vermilion"
              loading={isPending}
              loadingLabel="Tearing…"
              onClick={() => {
                setConfirmOpen(false);
                void onConfirm();
              }}
            >
              Confirm cancel
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
