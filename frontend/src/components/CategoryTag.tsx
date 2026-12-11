export type EventCategory = "concert" | "conference" | "sports" | "theatre";

interface CategoryMeta {
  label: string;
  glyph: string;
  token: "vermilion" | "pine" | "mustard" | "pink";
  classes: string;
}

const CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  concert: {
    label: "Concert",
    glyph: "▲",
    token: "vermilion",
    classes: "bg-vermilion text-ink border-ink",
  },
  conference: {
    label: "Conference",
    glyph: "■",
    token: "pine",
    classes: "bg-pine text-paper border-ink",
  },
  sports: {
    label: "Sports",
    glyph: "◆",
    token: "mustard",
    classes: "bg-mustard text-ink border-ink",
  },
  theatre: {
    label: "Theatre",
    glyph: "●",
    token: "pink",
    classes: "bg-pink text-ink border-ink",
  },
};

export interface CategoryTagProps {
  category: EventCategory;
  className?: string;
}

export function CategoryTag({ category, className = "" }: CategoryTagProps) {
  const meta = CATEGORY_META[category];

  return (
    <span
      data-token={meta.token}
      data-category={category}
      className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-xs font-semibold uppercase tracking-wider ${meta.classes} ${className}`.trim()}
    >
      <span aria-hidden="true">{meta.glyph}</span>
      <span>{meta.label}</span>
    </span>
  );
}
