"use client";

import { useState, type ReactNode } from "react";

type PlayerRaceResultsExpanderProps = {
  total: number;
  initialCount: number;
  summaryText: string;
  showAllLabel: string;
  showLessLabel: string;
  children: ReactNode;
};

export function PlayerRaceResultsExpander({
  total,
  initialCount,
  summaryText,
  showAllLabel,
  showLessLabel,
  children,
}: PlayerRaceResultsExpanderProps) {
  const [expanded, setExpanded] = useState(false);
  const hasMore = total > initialCount;

  return (
    <div className={expanded ? undefined : "[&_[data-extra-result='true']]:hidden"}>
      {hasMore ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
          <p>{expanded ? `${total} / ${total}` : summaryText}</p>
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="inline-flex cursor-pointer items-center rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
          >
            {expanded ? showLessLabel : showAllLabel}
          </button>
        </div>
      ) : null}
      {children}
    </div>
  );
}
