"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Medal } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import {
  buildPaginationItems,
  countRaceResultsByCategory,
  DESKTOP_RACE_RESULTS_PAGE_SIZE,
  getPaginationSliceBounds,
  MOBILE_RACE_RESULTS_PAGE_SIZE,
  shouldShowCategoryFilter,
  type RaceResultCategory,
  type RaceResultFilter,
} from "@/lib/player-race-results";

export type PlayerRaceResultSlot = {
  id: string;
  category: RaceResultCategory;
  desktopRow: ReactNode;
  mobileCard: ReactNode;
};

type PlayerRaceResultsPanelProps = {
  locale: Locale;
  title: string;
  previousLabel: string;
  nextLabel: string;
  emptyLabel: string;
  desktopHeader: ReactNode;
  items: PlayerRaceResultSlot[];
};

const CATEGORY_ORDER: readonly RaceResultFilter[] = ["all", "ekiden", "track", "road"];

function getCategoryLabel(filter: RaceResultFilter, locale: Locale): string {
  switch (filter) {
    case "all":
      switch (locale) {
        case "ja":
          return "すべて";
        case "zh":
          return "全部";
        case "zh-Hant":
          return "全部";
        case "ko":
          return "전체";
        default:
          return "All";
      }
    case "ekiden":
      switch (locale) {
        case "ja":
          return "駅伝";
        case "zh":
          return "驿传";
        case "zh-Hant":
          return "驛傳";
        case "ko":
          return "역전";
        default:
          return "Ekiden";
      }
    case "track":
      switch (locale) {
        case "ja":
          return "トラック";
        case "zh":
          return "场地赛";
        case "zh-Hant":
          return "場地賽";
        case "ko":
          return "트랙";
        default:
          return "Track";
      }
    case "road":
      switch (locale) {
        case "ja":
          return "ロード・マラソン";
        case "zh":
          return "路跑·马拉松";
        case "zh-Hant":
          return "路跑・馬拉松";
        case "ko":
          return "로드·마라톤";
        default:
          return "Road & Marathon";
      }
  }
}

function formatRangeSummary(
  start: number,
  end: number,
  total: number,
  totalPages: number,
  locale: Locale,
): string {
  if (totalPages <= 1) {
    switch (locale) {
      case "ja":
        return `全${total}件`;
      case "zh":
        return `共 ${total} 条`;
      case "zh-Hant":
        return `共 ${total} 筆`;
      case "ko":
        return `전체 ${total}건`;
      default:
        return total === 1 ? "1 result" : `${total} results`;
    }
  }

  switch (locale) {
    case "ja":
      return `${start}–${end} / 全${total}件`;
    case "zh":
      return `${start}–${end} / 共 ${total} 条`;
    case "zh-Hant":
      return `${start}–${end} / 共 ${total} 筆`;
    case "ko":
      return `${start}–${end} / 전체 ${total}건`;
    default:
      return `${start}–${end} of ${total}`;
  }
}

export function PlayerRaceResultsPanel({
  locale,
  title,
  previousLabel,
  nextLabel,
  emptyLabel,
  desktopHeader,
  items,
}: PlayerRaceResultsPanelProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeFilter, setActiveFilter] = useState<RaceResultFilter>("all");
  const [desktopPage, setDesktopPage] = useState(1);
  const [mobilePage, setMobilePage] = useState(1);

  const categories = useMemo(() => items.map((item) => item.category), [items]);
  const counts = useMemo(() => countRaceResultsByCategory(categories), [categories]);
  const showFilters = useMemo(() => shouldShowCategoryFilter(categories), [categories]);

  const effectiveFilter: RaceResultFilter = showFilters ? activeFilter : "all";

  // Map each item ID to its index within the active filtered list (or -1 if filtered out)
  const { filteredCount, filteredIndexById } = useMemo(() => {
    const map = new Map<string, number>();
    let index = 0;
    for (const item of items) {
      if (effectiveFilter === "all" || item.category === effectiveFilter) {
        map.set(item.id, index);
        index += 1;
      }
    }
    return { filteredCount: index, filteredIndexById: map };
  }, [items, effectiveFilter]);

  const desktopBounds = getPaginationSliceBounds(filteredCount, desktopPage, DESKTOP_RACE_RESULTS_PAGE_SIZE);
  const mobileBounds = getPaginationSliceBounds(filteredCount, mobilePage, MOBILE_RACE_RESULTS_PAGE_SIZE);
  const desktopPageItems = buildPaginationItems(desktopBounds.currentPage, desktopBounds.totalPages);

  function scrollSectionIntoViewIfNeeded() {
    const el = sectionRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < 80) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function handleSelectFilter(filter: RaceResultFilter) {
    setActiveFilter(filter);
    setDesktopPage(1);
    setMobilePage(1);
  }

  function handleDesktopPageChange(nextPage: number) {
    setDesktopPage(nextPage);
    scrollSectionIntoViewIfNeeded();
  }

  function handleMobilePageChange(nextPage: number) {
    setMobilePage(nextPage);
    scrollSectionIntoViewIfNeeded();
  }

  const desktopSummary = formatRangeSummary(
    desktopBounds.displayStart,
    desktopBounds.displayEnd,
    filteredCount,
    desktopBounds.totalPages,
    locale,
  );
  const mobileSummary = formatRangeSummary(
    mobileBounds.displayStart,
    mobileBounds.displayEnd,
    filteredCount,
    mobileBounds.totalPages,
    locale,
  );

  return (
    <section ref={sectionRef} className="panel scroll-mt-24">
      <div className="flex items-center justify-between gap-3 border-b border-black/8 pb-3">
        <div className="flex items-center gap-2">
          <Medal className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[#0c1117]">{title}</h2>
        </div>
        {items.length > 0 ? (
          <>
            <span className="stat-num hidden font-mono text-xs text-slate-500 md:inline">
              {desktopSummary}
            </span>
            <span className="stat-num font-mono text-xs text-slate-500 md:hidden">
              {mobileSummary}
            </span>
          </>
        ) : null}
      </div>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">{emptyLabel}</p>
      ) : (
        <>
          {showFilters ? (
            <div
              className="mt-3.5 overflow-x-auto pb-0.5"
              role="tablist"
              aria-label={title}
            >
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                {CATEGORY_ORDER.filter((key) => key === "all" || counts[key] > 0).map((filterKey) => {
                  const isActive = effectiveFilter === filterKey;
                  return (
                    <button
                      key={filterKey}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectFilter(filterKey)}
                      className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        isActive
                          ? "bg-[#0c1117] text-white"
                          : "border border-slate-200 bg-slate-50/80 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                      }`}
                    >
                      <span>{getCategoryLabel(filterKey, locale)}</span>
                      <span className={`stat-num font-mono text-[0.7rem] ${isActive ? "text-white/75" : "text-slate-400"}`}>
                        {counts[filterKey]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Desktop table: 20 rows per page + full numbered pagination */}
          <div className="mt-4 hidden md:block">
            {desktopHeader}
            <div className="flex flex-col">
              {items.map((item) => {
                const filteredIndex = filteredIndexById.get(item.id);
                const isVisible =
                  filteredIndex !== undefined &&
                  filteredIndex >= desktopBounds.startIndex &&
                  filteredIndex < desktopBounds.endIndex;
                const isLastVisible =
                  isVisible && filteredIndex === desktopBounds.endIndex - 1;

                return (
                  <div
                    key={item.id}
                    className={
                      isVisible
                        ? isLastVisible
                          ? undefined
                          : "border-b border-black/6"
                        : "hidden"
                    }
                  >
                    {item.desktopRow}
                  </div>
                );
              })}
            </div>

            {desktopBounds.totalPages > 1 ? (
              <nav
                aria-label={title}
                className="mt-4 flex items-center justify-between gap-3 border-t border-slate-200 pt-4"
              >
                <p className="stat-num font-mono text-xs text-slate-500">{desktopSummary}</p>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={desktopBounds.currentPage <= 1}
                    onClick={() => handleDesktopPageChange(desktopBounds.currentPage - 1)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                      desktopBounds.currentPage <= 1
                        ? "cursor-not-allowed border-slate-200 text-slate-300"
                        : "cursor-pointer border-slate-200 bg-white text-[#0c1117] hover:border-[#0c1117]"
                    }`}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    {previousLabel}
                  </button>

                  <div className="flex items-center gap-1">
                    {desktopPageItems.map((pageItem, index) =>
                      pageItem === "ellipsis" ? (
                        <span
                          key={`ellipsis-${index}`}
                          className="px-2 py-1.5 text-sm text-slate-400"
                        >
                          ...
                        </span>
                      ) : (
                        <button
                          key={pageItem}
                          type="button"
                          aria-current={pageItem === desktopBounds.currentPage ? "page" : undefined}
                          onClick={() => handleDesktopPageChange(pageItem)}
                          className={`stat-num inline-flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-lg border px-3 text-sm font-semibold transition ${
                            pageItem === desktopBounds.currentPage
                              ? "border-[#0c1117] bg-[#0c1117] text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-[#0c1117] hover:text-[#0c1117]"
                          }`}
                        >
                          {pageItem}
                        </button>
                      ),
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={desktopBounds.currentPage >= desktopBounds.totalPages}
                    onClick={() => handleDesktopPageChange(desktopBounds.currentPage + 1)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                      desktopBounds.currentPage >= desktopBounds.totalPages
                        ? "cursor-not-allowed border-slate-200 text-slate-300"
                        : "cursor-pointer border-slate-200 bg-white text-[#0c1117] hover:border-[#0c1117]"
                    }`}
                  >
                    {nextLabel}
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            ) : null}
          </div>

          {/* Mobile list: 10 compact cards per page + 3-part large touch-target pager */}
          <div className="mt-3.5 md:hidden">
            <div className="flex flex-col gap-2.5">
              {items.map((item) => {
                const filteredIndex = filteredIndexById.get(item.id);
                const isVisible =
                  filteredIndex !== undefined &&
                  filteredIndex >= mobileBounds.startIndex &&
                  filteredIndex < mobileBounds.endIndex;

                return (
                  <div key={item.id} className={isVisible ? undefined : "hidden"}>
                    {item.mobileCard}
                  </div>
                );
              })}
            </div>

            {mobileBounds.totalPages > 1 ? (
              <nav
                aria-label={title}
                className="mt-4 grid grid-cols-3 items-center gap-2 border-t border-slate-200 pt-4"
              >
                <button
                  type="button"
                  disabled={mobileBounds.currentPage <= 1}
                  onClick={() => handleMobilePageChange(mobileBounds.currentPage - 1)}
                  className={`inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border px-3 text-sm font-semibold transition ${
                    mobileBounds.currentPage <= 1
                      ? "cursor-not-allowed border-slate-200 text-slate-300"
                      : "cursor-pointer border-slate-200 bg-white text-[#0c1117] active:border-[#0c1117]"
                  }`}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  {previousLabel}
                </button>
                <span className="stat-num text-center font-mono text-xs font-semibold text-slate-500">
                  {mobileBounds.currentPage} / {mobileBounds.totalPages}
                </span>
                <button
                  type="button"
                  disabled={mobileBounds.currentPage >= mobileBounds.totalPages}
                  onClick={() => handleMobilePageChange(mobileBounds.currentPage + 1)}
                  className={`inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border px-3 text-sm font-semibold transition ${
                    mobileBounds.currentPage >= mobileBounds.totalPages
                      ? "cursor-not-allowed border-slate-200 text-slate-300"
                      : "cursor-pointer border-slate-200 bg-white text-[#0c1117] active:border-[#0c1117]"
                  }`}
                >
                  {nextLabel}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
