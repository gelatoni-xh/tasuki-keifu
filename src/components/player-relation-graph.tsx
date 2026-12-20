"use client";

import Link from "@/components/app-link";
import { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { matrixCopy } from "@/lib/player-relations/matrix-copy";
import {
  filterAndSortRelationNodes,
  matchesRelationFilter,
  summarizeRelationNodes,
  type RelationMatrixFilter,
  type RelationMatrixNode,
  type RelationMatrixSort,
} from "@/lib/player-relations/relation-matrix-helpers";
import type { Locale } from "@/lib/i18n";

function heatColor(count: number, maximum: number) {
  const strength = maximum <= 1 ? 0 : Math.max(0, Math.min(1, (count - 1) / (maximum - 1)));
  const stops = [
    [191, 219, 254],
    [247, 232, 226],
    [185, 28, 28],
  ];
  const segment = strength <= 0.5 ? 0 : 1;
  const weight = strength <= 0.5 ? strength * 2 : (strength - 0.5) * 2;
  return `rgb(${stops[segment]
    .map((value, index) => Math.round(value + (stops[segment + 1][index] - value) * weight))
    .join(", ")})`;
}

function formatLatestYear(iso: string | null) {
  if (!iso) return "";
  const year = iso.slice(0, 4);
  return /^\d{4}$/.test(year) ? year : "";
}

export function PlayerRelationGraph({
  locale,
  playerSlug,
  nodes,
}: {
  locale: Locale;
  playerSlug: string;
  nodes: RelationMatrixNode[];
}) {
  const t = matrixCopy[locale];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RelationMatrixFilter>("all");
  const [sort, setSort] = useState<RelationMatrixSort>("relevance");
  const [limit, setLimit] = useState(20);

  const summary = useMemo(() => summarizeRelationNodes(nodes), [nodes]);
  const maximum = useMemo(() => Math.max(1, ...nodes.map((node) => node.matchupCount)), [nodes]);

  const filterOptions = useMemo(() => {
    const candidates: Array<{ key: RelationMatrixFilter; label: string }> = [
      { key: "all", label: t.filterAll },
      { key: "rivals", label: t.filterRivals },
      { key: "shared", label: t.filterShared },
      { key: "highSchool", label: t.school },
      { key: "university", label: t.university },
      { key: "corporateTeam", label: t.team },
      { key: "hometown", label: t.hometown },
    ];
    return candidates
      .map((item) => ({
        ...item,
        count:
          item.key === "all"
            ? nodes.length
            : nodes.filter((node) => matchesRelationFilter(node, item.key)).length,
      }))
      .filter((item) => item.key === "all" || item.count > 0);
  }, [nodes, t]);

  const filteredNodes = useMemo(
    () => filterAndSortRelationNodes(nodes, { query, filter, sort }),
    [nodes, query, filter, sort],
  );

  const rows = query.trim() ? filteredNodes : filteredNodes.slice(0, limit);

  return (
    <div className="space-y-5">
      {/* Summary KPI Strip */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs">
          <dt className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-500">
            {t.summaryTotal}
          </dt>
          <dd className="stat-num mt-1 text-2xl font-extrabold text-[#0c1117]">
            {summary.totalCount}
          </dd>
        </div>

        <button
          type="button"
          onClick={() => {
            setFilter((current) => (current === "shared" ? "all" : "shared"));
            setLimit(20);
          }}
          className={`cursor-pointer rounded-xl border px-4 py-3 text-left shadow-2xs transition ${
            filter === "shared"
              ? "border-[#0c1117] bg-[#0c1117] text-white"
              : "border-slate-200/80 bg-white text-[#0c1117] hover:border-slate-400"
          }`}
        >
          <dt
            className={`font-mono text-[0.68rem] font-bold uppercase tracking-[0.12em] ${
              filter === "shared" ? "text-slate-300" : "text-slate-500"
            }`}
          >
            {t.summaryShared}
          </dt>
          <dd className="stat-num mt-1 text-2xl font-extrabold">{summary.sharedCount}</dd>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter((current) => (current === "rivals" ? "all" : "rivals"));
            setLimit(20);
          }}
          className={`cursor-pointer rounded-xl border px-4 py-3 text-left shadow-2xs transition ${
            filter === "rivals"
              ? "border-[#0c1117] bg-[#0c1117] text-white"
              : "border-slate-200/80 bg-white text-[#0c1117] hover:border-slate-400"
          }`}
        >
          <dt
            className={`font-mono text-[0.68rem] font-bold uppercase tracking-[0.12em] ${
              filter === "rivals" ? "text-slate-300" : "text-slate-500"
            }`}
          >
            {t.summaryRivals}
          </dt>
          <dd className="stat-num mt-1 text-2xl font-extrabold">{summary.rivalCount}</dd>
        </button>

        {summary.topRival ? (
          <Link
            href={
              summary.topRival.hasHeadToHeadDetail
                ? `/${locale}/players/${playerSlug}/head-to-head/${summary.topRival.slug}`
                : `/${locale}/players/${summary.topRival.slug}`
            }
            className="group rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs transition hover:border-[#0c1117]"
          >
            <dt className="flex items-center justify-between gap-1 font-mono text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-500">
              <span>{t.summaryTopRival}</span>
              <ArrowRight
                className="h-3 w-3 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117]"
                aria-hidden="true"
              />
            </dt>
            <dd className="mt-1 truncate text-base font-extrabold text-[#0c1117]">
              {summary.topRival.name}
            </dd>
            <p className="stat-num font-mono text-xs font-semibold text-slate-500">
              {summary.topRival.matchupCount} {t.count}
            </p>
          </Link>
        ) : (
          <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs">
            <dt className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.12em] text-slate-500">
              {t.summaryTopRival}
            </dt>
            <dd className="mt-1 text-2xl font-extrabold text-slate-400">—</dd>
          </div>
        )}
      </dl>

      {/* Main Filterable Matrix Panel */}
      <section className="panel">
        <div className="flex flex-col gap-3 border-b border-black/8 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 rounded-[0.65rem] border border-[#dbe2ea] bg-[#f8fafc] px-3 py-1.5 focus-within:border-[#0c1117] focus-within:bg-white sm:w-72">
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full bg-transparent text-xs text-[#0c1117] outline-none placeholder:text-slate-400"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold">{t.sortLabel}</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as RelationMatrixSort)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0c1117] outline-none focus:border-[#0c1117]"
                >
                  <option value="relevance">{t.sortRelevance}</option>
                  <option value="matchups">{t.sortMatchups}</option>
                  <option value="recent">{t.sortRecent}</option>
                  <option value="overlap">{t.sortOverlap}</option>
                </select>
              </label>

              <div
                className="hidden items-center gap-2 text-xs text-slate-500 lg:flex"
                aria-label={t.legend}
              >
                <span>1 {t.count}</span>
                <div className="flex h-2.5 w-28 overflow-hidden rounded-full">
                  {Array.from({ length: maximum }, (_, i) => (
                    <i
                      key={i}
                      className="h-full min-w-0 flex-1"
                      title={`${i + 1} ${t.count}`}
                      style={{ backgroundColor: heatColor(i + 1, maximum) }}
                    />
                  ))}
                </div>
                <span>
                  {maximum} {t.count}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {filterOptions.map((option) => {
              const isActive = filter === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => {
                    setFilter(option.key);
                    setLimit(20);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    isActive
                      ? "bg-[#0c1117] text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                  }`}
                >
                  <span>{option.label}</span>
                  <span
                    className={`stat-num font-mono text-[0.68rem] ${
                      isActive ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    {option.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {rows.length > 0 ? (
          <>
            {/* Desktop Table */}
            <div className="mt-2 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] border-collapse text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    {[
                      t.player,
                      t.hometown,
                      t.school,
                      t.university,
                      t.team,
                      t.latestMatch,
                      t.matches,
                      t.details,
                    ].map((label, index) => (
                      <th
                        key={label}
                        scope="col"
                        className={`px-2 py-3 font-bold ${
                          index === 0 || index === 5 ? "text-left" : "text-center"
                        }`}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((node) => {
                    const latestYear = formatLatestYear(node.latestMatchAt);
                    return (
                      <tr key={node.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <th scope="row" className="py-3 pr-3 text-left font-bold">
                          <Link
                            href={`/${locale}/players/${node.slug}`}
                            className="text-[#0c1117] hover:underline"
                          >
                            {node.name}
                          </Link>
                        </th>
                        <td className="px-2 text-center text-xs text-slate-500">
                          {node.sameHometown ? t.hometown : "—"}
                        </td>
                        {(["highSchool", "university", "corporateTeam"] as const).map((stage) => (
                          <td key={stage} className="px-2 text-center text-xs text-slate-500">
                            {node.overlapYears[stage] ? (
                              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                                <span
                                  aria-hidden="true"
                                  className="h-2 w-2 rounded-full bg-teal-600"
                                />
                                {node.overlapYears[stage]} {t.years}
                              </span>
                            ) : node.origins[stage] ? (
                              <span title={t.originHint}>{t.origin}</span>
                            ) : (
                              "—"
                            )}
                          </td>
                        ))}
                        <td className="max-w-[200px] px-2 text-left text-xs text-slate-500">
                          {node.latestCompetitionName ? (
                            <span
                              className="block truncate"
                              title={node.latestCompetitionName}
                            >
                              {node.latestCompetitionName}
                              {latestYear && !node.latestCompetitionName.includes(latestYear)
                                ? ` (${latestYear})`
                                : ""}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-2 text-center">
                          <span
                            className="inline-flex min-w-12 justify-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums"
                            style={{
                              backgroundColor: node.matchupCount
                                ? heatColor(node.matchupCount, maximum)
                                : undefined,
                              color:
                                maximum > 1 && (node.matchupCount - 1) / (maximum - 1) > 0.7
                                  ? "white"
                                  : "#0c1117",
                            }}
                          >
                            {node.matchupCount} {t.count}
                          </span>
                        </td>
                        <td className="px-2 text-center">
                          {node.hasHeadToHeadDetail ? (
                            <Link
                              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                              href={`/${locale}/players/${playerSlug}/head-to-head/${node.slug}`}
                            >
                              <span>{t.details}</span>
                              <ArrowRight className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          ) : (
                            <span className="text-xs text-slate-300">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="mt-4 space-y-2.5 md:hidden">
              {rows.map((node) => {
                const stageTags: string[] = [];
                if (node.overlapYears.highSchool) {
                  stageTags.push(`${t.school} ${node.overlapYears.highSchool}${t.years}`);
                } else if (node.origins.highSchool) {
                  stageTags.push(`${t.school} ${t.origin}`);
                }
                if (node.overlapYears.university) {
                  stageTags.push(`${t.university} ${node.overlapYears.university}${t.years}`);
                } else if (node.origins.university) {
                  stageTags.push(`${t.university} ${t.origin}`);
                }
                if (node.overlapYears.corporateTeam) {
                  stageTags.push(`${t.team} ${node.overlapYears.corporateTeam}${t.years}`);
                } else if (node.origins.corporateTeam) {
                  stageTags.push(`${t.team} ${t.origin}`);
                }
                if (node.sameHometown) {
                  stageTags.push(t.hometown);
                }

                return (
                  <div
                    key={node.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={`/${locale}/players/${node.slug}`}
                        className="truncate text-sm font-bold text-[#0c1117] hover:underline"
                      >
                        {node.name}
                      </Link>
                      <span
                        className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums"
                        style={{
                          backgroundColor: node.matchupCount
                            ? heatColor(node.matchupCount, maximum)
                            : undefined,
                          color:
                            maximum > 1 && (node.matchupCount - 1) / (maximum - 1) > 0.7
                              ? "white"
                              : "#0c1117",
                        }}
                      >
                        {node.matchupCount} {t.count}
                      </span>
                    </div>

                    {stageTags.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {stageTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-white px-2 py-0.5 text-[0.7rem] font-medium text-slate-600 ring-1 ring-slate-200/80"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-slate-500">
                        {node.latestCompetitionName ?? ""}
                      </span>
                      {node.hasHeadToHeadDetail ? (
                        <Link
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                          href={`/${locale}/players/${playerSlug}/head-to-head/${node.slug}`}
                        >
                          <span>{t.details}</span>
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 text-xs text-slate-500">
              <span className="stat-num">
                {rows.length} / {filteredNodes.length} {t.people}
              </span>
              {!query.trim() && limit < filteredNodes.length ? (
                <button
                  type="button"
                  className="cursor-pointer rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-bold text-[#0c1117] transition hover:bg-[#0c1117] hover:text-white"
                  onClick={() => setLimit((value) => value + 20)}
                >
                  {t.more}
                </button>
              ) : null}
            </div>
          </>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">{t.noMatch}</p>
        )}
      </section>
    </div>
  );
}
