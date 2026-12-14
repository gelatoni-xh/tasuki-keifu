type RankBadgeProps = {
  rank: number | null | undefined;
  label?: string;
  variant?: "pill" | "circle";
};

export function RankBadge({ rank, label, variant = "pill" }: RankBadgeProps) {
  const tone =
    rank === 1
      ? "bg-amber-400/20 text-amber-900 ring-1 ring-amber-500/40"
      : rank === 2
        ? "bg-slate-200 text-slate-800 ring-1 ring-slate-400/40"
        : rank === 3
          ? "bg-orange-200/70 text-orange-900 ring-1 ring-orange-400/40"
          : "bg-slate-100 text-slate-700";

  if (variant === "circle") {
    return (
      <span className={`stat-num inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${tone}`}>
        {label ?? rank ?? "-"}
      </span>
    );
  }

  return (
    <span className={`stat-num inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>
      {label ?? rank ?? "-"}
    </span>
  );
}
