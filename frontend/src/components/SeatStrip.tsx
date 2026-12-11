export interface SeatStripProps {
  total: number;
  available: number;
  className?: string;
}

const MAX_SQUARES = 40;

export function SeatStrip({ total, available, className = "" }: SeatStripProps) {
  const safeTotal = Math.max(0, total);
  const safeAvailable = Math.max(0, Math.min(available, safeTotal));
  const squareCount = Math.min(safeTotal, MAX_SQUARES);
  const filledCount =
    safeTotal === 0 || safeAvailable === 0
      ? 0
      : Math.max(1, Math.round((safeAvailable / safeTotal) * squareCount));

  const label = safeAvailable === 0 ? "Sold out" : `${safeAvailable} of ${safeTotal} seats left`;

  return (
    <div
      role="img"
      aria-label={label}
      className={`inline-flex flex-wrap gap-1 items-center ${className}`.trim()}
    >
      {Array.from({ length: squareCount }, (_, index) => {
        const filled = index < filledCount;
        return (
          <span
            key={index}
            aria-hidden="true"
            data-filled={filled ? "true" : "false"}
            className={
              filled
                ? "inline-block h-2.5 w-2.5 border border-ink bg-ink"
                : "inline-block h-2.5 w-2.5 border border-ink/50 bg-transparent"
            }
          />
        );
      })}
    </div>
  );
}
