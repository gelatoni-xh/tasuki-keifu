"use client";

import { useState, type ReactNode } from "react";
import Link from "@/components/app-link";
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import type { Locale } from "@/lib/i18n";

type CollapsibleFilterPanelProps = {
  locale: Locale;
  action: string;
  analyticsEvent: string;
  analyticsForm: string;
  searchLabel: string;
  searchPlaceholder: string;
  defaultQuery: string;
  submitLabel: string;
  resetLabel: string;
  resetHref: string;
  activeAdvancedCount: number;
  hasAnyActiveFilter: boolean;
  children: ReactNode;
};

const TOGGLE_LABELS: Record<Locale, string> = {
  ja: "絞り込み条件",
  zh: "筛选条件",
  "zh-Hant": "篩選條件",
  ko: "상세 필터",
  en: "Filters",
};

export function CollapsibleFilterPanel({
  locale,
  action,
  analyticsEvent,
  analyticsForm,
  searchLabel,
  searchPlaceholder,
  defaultQuery,
  submitLabel,
  resetLabel,
  resetHref,
  activeAdvancedCount,
  hasAnyActiveFilter,
  children,
}: CollapsibleFilterPanelProps) {
  const [expanded, setExpanded] = useState(activeAdvancedCount > 0);

  return (
    <form
      className="panel"
      action={action}
      data-analytics-event={analyticsEvent}
      data-analytics-form={analyticsForm}
    >
      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-[1.3fr_0.85fr_1.05fr_0.8fr_0.95fr_auto_auto]">
        {/* Primary search input (always visible); paired with compact submit on mobile */}
        <div className="flex items-end gap-2 md:contents">
          <label className="filter-field min-w-0 flex-1">
            <span className="filter-label">{searchLabel}</span>
            <div className="flex items-center gap-2 rounded-[0.65rem] border border-[#dbe2ea] bg-[#f8fafc] px-3 py-2 focus-within:border-[#0c1117] focus-within:bg-white">
              <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                className="min-w-0 w-full bg-transparent text-sm text-[#0c1117] outline-none placeholder:text-slate-400"
                defaultValue={defaultQuery}
                name="q"
                placeholder={searchPlaceholder}
                type="search"
              />
            </div>
          </label>

          <button
            className="inline-flex h-[42px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[0.65rem] bg-[#0c1117] px-4 text-sm font-bold text-white transition hover:bg-slate-800 md:hidden"
            type="submit"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            <span>{submitLabel}</span>
          </button>
        </div>

        {/* Mobile advanced filter toggle bar */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>{TOGGLE_LABELS[locale]}</span>
            {activeAdvancedCount > 0 ? (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0c1117] px-1 font-mono text-[10px] font-bold text-white">
                {activeAdvancedCount}
              </span>
            ) : null}
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>

          {hasAnyActiveFilter ? (
            <Link
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-[#0c1117]"
              href={resetHref}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{resetLabel}</span>
            </Link>
          ) : null}
        </div>

        {/* Advanced filter fields (collapsed by default on mobile unless active, always visible on md+) */}
        <div className={expanded ? "grid gap-3 sm:grid-cols-2 md:contents" : "hidden md:contents"}>
          {children}

          <button
            className="inline-flex cursor-pointer items-center justify-center gap-2 self-end rounded-[0.65rem] bg-[#0c1117] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
            type="submit"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {submitLabel}
          </button>

          <Link
            className="inline-flex items-center justify-center gap-2 self-end rounded-[0.65rem] border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0c1117]"
            href={resetHref}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            {resetLabel}
          </Link>
        </div>
      </div>
    </form>
  );
}
