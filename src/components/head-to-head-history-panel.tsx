"use client";

import Link from "@/components/app-link";
import { useMemo, useState } from "react";
import { ArrowDownUp, Calendar, Filter, Swords } from "lucide-react";
import { RankBadge } from "@/components/rank-badge";
import type { Locale } from "@/lib/i18n";
import { headToHeadCopy } from "@/lib/player-relations/head-to-head-copy";
import type { HeadToHeadCategory, HeadToHeadComparisonStatus, RelationStageKey } from "@/lib/player-relations/types";

export type HeadToHeadHistorySideView = {
  rank: number | null;
  rankLabel: string;
  markLabel: string;
  notesLabel: string | null;
  isDns: boolean;
  orgName: string | null;
  orgSlug: string | null;
  orgColor: string | null;
};

export type HeadToHeadHistoryItemView = {
  raceId: string;
  raceDate: string | null;
  competitionLabel: string;
  competitionHref: string | null;
  raceLabel: string;
  category: HeadToHeadCategory;
  stage: RelationStageKey | null;
  stageLabel: string | null;
  hasDns: boolean;
  status: HeadToHeadComparisonStatus;
  outcomeLabel: string;
  left: HeadToHeadHistorySideView;
  right: HeadToHeadHistorySideView;
};

type HeadToHeadHistoryPanelProps = {
  locale: Locale;
  title: string;
  emptyLabel: string;
  leftName: string;
  rightName: string;
  leftAccentColor: string;
  leftAccentTint: string;
  rightAccentColor: string;
  rightAccentTint: string;
  items: HeadToHeadHistoryItemView[];
};

const CATEGORY_ORDER: readonly HeadToHeadCategory[] = ["ekiden", "track", "road"];
const STAGE_ORDER: readonly RelationStageKey[] = [
  "junior_high_school",
  "high_school",
  "university",
  "corporate_team",
];

function SideResultCard({
  athleteName,
  side,
  isWinner,
  accentColor,
  accentTint,
  dnsBadge,
  align = "left",
}: {
  athleteName: string;
  side: HeadToHeadHistorySideView;
  isWinner: boolean;
  accentColor: string;
  accentTint: string;
  dnsBadge: string;
  align?: "left" | "right";
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border p-3.5 transition ${
        side.isDns
          ? "border-dashed border-slate-200 bg-slate-50/70 opacity-75"
          : isWinner
            ? "border-slate-300/90 shadow-2xs"
            : "border-slate-200/80 bg-white"
      }`}
      style={
        !side.isDns && isWinner
          ? { backgroundColor: accentTint }
          : undefined
      }
    >
      {!side.isDns && isWinner ? (
        <span
          aria-hidden="true"
          className={`absolute inset-y-0 w-1 ${align === "left" ? "left-0" : "right-0"}`}
          style={{ backgroundColor: accentColor }}
        />
      ) : null}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-[#0c1117]">{athleteName}</p>
          {side.orgName ? (
            <div className="mt-0.5 flex items-center gap-1.5 text-[0.72rem] text-slate-500">
              {side.orgColor ? (
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: side.orgColor }}
                />
              ) : null}
              {side.orgSlug ? (
                <Link
                  href={side.orgSlug}
                  className="truncate underline-offset-2 hover:text-[#0c1117] hover:underline"
                >
                  {side.orgName}
                </Link>
              ) : (
                <span className="truncate">{side.orgName}</span>
              )}
            </div>
          ) : null}
        </div>

        {side.isDns ? (
          <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[0.7rem] font-bold text-slate-400">
            {dnsBadge}
          </span>
        ) : (
          <RankBadge rank={side.rank} label={side.rankLabel} />
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <p
          className={`stat-num font-mono text-base font-extrabold ${
            side.isDns
              ? "text-slate-400"
              : isWinner
                ? "text-[#0c1117]"
                : "text-slate-600"
          }`}
        >
          {side.markLabel}
        </p>
        {side.notesLabel ? (
          <span className="rounded-md border border-slate-200/80 bg-white/85 px-2 py-0.5 text-[0.68rem] font-semibold text-slate-600">
            {side.notesLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function HeadToHeadHistoryPanel({
  locale,
  title,
  emptyLabel,
  leftName,
  rightName,
  leftAccentColor,
  leftAccentTint,
  rightAccentColor,
  rightAccentTint,
  items,
}: HeadToHeadHistoryPanelProps) {
  const t = headToHeadCopy[locale];
  const dnsCount = useMemo(() => items.filter((item) => item.hasDns).length, [items]);
  const startedCount = items.length - dnsCount;

  const [categoryFilter, setCategoryFilter] = useState<"all" | HeadToHeadCategory>("all");
  const [stageFilter, setStageFilter] = useState<"all" | RelationStageKey>("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [includeDns, setIncludeDns] = useState(startedCount === 0);

  const visiblePool = useMemo(
    () => (includeDns ? items : items.filter((item) => !item.hasDns)),
    [items, includeDns],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<HeadToHeadCategory, number> = { ekiden: 0, track: 0, road: 0 };
    for (const item of visiblePool) {
      counts[item.category] += 1;
    }
    return counts;
  }, [visiblePool]);

  const stageCounts = useMemo(() => {
    const counts: Record<RelationStageKey, number> = {
      junior_high_school: 0,
      high_school: 0,
      university: 0,
      corporate_team: 0,
    };
    for (const item of visiblePool) {
      if (item.stage) {
        counts[item.stage] += 1;
      }
    }
    return counts;
  }, [visiblePool]);

  const availableCategories = CATEGORY_ORDER.filter((key) => categoryCounts[key] > 0);
  const availableStages = STAGE_ORDER.filter((key) => stageCounts[key] > 0);
  const showCategoryTabs = availableCategories.length >= 2;
  const showStageTabs = availableStages.length >= 2;

  const filteredItems = useMemo(() => {
    const list = visiblePool.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (stageFilter !== "all" && item.stage !== stageFilter) {
        return false;
      }
      return true;
    });

    if (sortOrder === "oldest") {
      return [...list].reverse();
    }
    return list;
  }, [visiblePool, categoryFilter, stageFilter, sortOrder]);

  const hasActiveFilter = categoryFilter !== "all" || stageFilter !== "all";

  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-3.5">
        <div className="flex items-center gap-2">
          <Swords className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
          <h2 className="text-lg font-extrabold tracking-tight text-[#0c1117]">{title}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="stat-num font-mono text-xs text-slate-500">
            {t.shownCount(filteredItems.length, visiblePool.length)}
          </span>
          {items.length > 1 ? (
            <button
              type="button"
              onClick={() => setSortOrder((current) => (current === "newest" ? "oldest" : "newest"))}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:bg-white hover:text-[#0c1117]"
            >
              <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
              <span>{sortOrder === "newest" ? t.sortNewest : t.sortOldest}</span>
            </button>
          ) : null}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">{emptyLabel}</p>
      ) : (
        <>
          {showCategoryTabs || showStageTabs || dnsCount > 0 ? (
            <div className="mt-3.5 flex flex-col gap-2.5 border-b border-slate-100 pb-3.5">
              {showCategoryTabs ? (
                <div className="pill-rail" role="tablist" aria-label={t.breakdownByCategory}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === "all"}
                    onClick={() => setCategoryFilter("all")}
                    className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                      categoryFilter === "all"
                        ? "bg-[#0c1117] text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                    }`}
                  >
                    <span>{t.filterAll}</span>
                    <span className={`stat-num font-mono text-[0.68rem] ${categoryFilter === "all" ? "text-slate-300" : "text-slate-400"}`}>
                      {visiblePool.length}
                    </span>
                  </button>
                  {availableCategories.map((cat) => {
                    const active = categoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setCategoryFilter(cat)}
                        className={`inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                          active
                            ? "bg-[#0c1117] text-white"
                            : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                        }`}
                      >
                        <span>{t.categoryLabels[cat]}</span>
                        <span className={`stat-num font-mono text-[0.68rem] ${active ? "text-slate-300" : "text-slate-400"}`}>
                          {categoryCounts[cat]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                {showStageTabs ? (
                  <div className="pill-rail" role="group" aria-label={t.breakdownByStage}>
                    <span className="mr-1 inline-flex items-center gap-1 text-[0.7rem] font-semibold text-slate-400">
                      <Filter className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <button
                      type="button"
                      onClick={() => setStageFilter("all")}
                      className={`inline-flex min-h-7 cursor-pointer items-center rounded-full px-2.5 py-0.5 text-[0.72rem] font-semibold transition ${
                        stageFilter === "all"
                          ? "bg-slate-800 text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#0c1117]"
                      }`}
                    >
                      {t.filterAll}
                    </button>
                    {availableStages.map((stage) => {
                      const active = stageFilter === stage;
                      return (
                        <button
                          key={stage}
                          type="button"
                          onClick={() => setStageFilter(stage)}
                          className={`inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.72rem] font-semibold transition ${
                            active
                              ? "bg-slate-800 text-white"
                              : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#0c1117]"
                          }`}
                        >
                          <span>{t.stageLabels[stage]}</span>
                          <span className={`stat-num font-mono text-[0.65rem] ${active ? "text-slate-300" : "text-slate-400"}`}>
                            {stageCounts[stage]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div />
                )}

                {dnsCount > 0 && startedCount > 0 ? (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200 bg-slate-50/80 px-3 py-1 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-white">
                    <input
                      type="checkbox"
                      checked={includeDns}
                      onChange={(event) => setIncludeDns(event.target.checked)}
                      className="h-3.5 w-3.5 cursor-pointer accent-[#0c1117]"
                    />
                    <span>{t.showDnsToggle(dnsCount)}</span>
                  </label>
                ) : null}
              </div>
            </div>
          ) : null}

          {filteredItems.length === 0 ? (
            <div className="mt-5 flex flex-col items-start gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-5 text-sm text-slate-500">
              <p>{t.noFilteredMatches}</p>
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter("all");
                    setStageFilter("all");
                  }}
                  className="cursor-pointer rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-[#0c1117] transition hover:border-[#0c1117]"
                >
                  {t.resetFilters}
                </button>
              ) : null}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {filteredItems.map((match) => {
                const leftWon = !match.hasDns && match.status === "left_ahead";
                const rightWon = !match.hasDns && match.status === "right_ahead";

                return (
                  <article
                    key={match.raceId}
                    className={`rounded-xl border p-4 transition ${
                      match.hasDns
                        ? "border-dashed border-slate-200/90 bg-slate-50/50"
                        : "border-slate-200/80 bg-slate-50/40 hover:border-slate-300/80"
                    }`}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <span className="stat-num inline-flex items-center gap-1 font-mono font-medium text-slate-400">
                            <Calendar className="h-3 w-3" aria-hidden="true" />
                            {match.raceDate ?? "—"}
                          </span>
                          <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 text-[0.68rem] font-bold text-slate-700">
                            {t.categoryLabels[match.category]}
                          </span>
                          {match.stageLabel ? (
                            <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[0.68rem] font-semibold text-slate-600">
                              {match.stageLabel}
                            </span>
                          ) : null}
                        </div>

                        <h3 className="mt-1.5 text-sm font-extrabold leading-snug text-[#0c1117] sm:text-base">
                          {match.competitionHref ? (
                            <Link
                              href={match.competitionHref}
                              className="underline-offset-4 hover:underline"
                            >
                              {match.competitionLabel}
                            </Link>
                          ) : (
                            match.competitionLabel
                          )}
                          <span className="ml-2 font-semibold text-slate-600">{match.raceLabel}</span>
                        </h3>
                      </div>

                      <span
                        className="stat-num inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
                        style={
                          leftWon
                            ? { backgroundColor: leftAccentTint, color: "#0c1117", border: `1px solid ${leftAccentColor}40` }
                            : rightWon
                              ? { backgroundColor: rightAccentTint, color: "#0c1117", border: `1px solid ${rightAccentColor}40` }
                              : { backgroundColor: "#f1f5f9", color: "#475569" }
                        }
                      >
                        {leftWon || rightWon ? (
                          <span
                            aria-hidden="true"
                            className="inline-block h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: leftWon ? leftAccentColor : rightAccentColor }}
                          />
                        ) : null}
                        <span>{match.outcomeLabel}</span>
                      </span>
                    </div>

                    <div className="mt-3 grid gap-2.5 md:grid-cols-2">
                      <SideResultCard
                        athleteName={leftName}
                        side={match.left}
                        isWinner={leftWon}
                        accentColor={leftAccentColor}
                        accentTint={leftAccentTint}
                        dnsBadge={t.dnsBadge}
                        align="left"
                      />
                      <SideResultCard
                        athleteName={rightName}
                        side={match.right}
                        isWinner={rightWon}
                        accentColor={rightAccentColor}
                        accentTint={rightAccentTint}
                        dnsBadge={t.dnsBadge}
                        align="right"
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
