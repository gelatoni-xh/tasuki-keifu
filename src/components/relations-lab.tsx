"use client";

import dynamic from "next/dynamic";
import Link from "@/components/app-link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  GitMerge,
  Maximize,
  Network,
  Route,
  Search,
  Waves,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ResponsiveContainer, Sankey, Tooltip } from "recharts";
import { getDictionary, interpolate, type Locale } from "@/lib/i18n";
import {
  buildFlowData,
  buildOrgPairs,
  formatMembershipPeriod,
  getGraphLinkEndpointId,
  getPriorityLabelNodeIds,
  getValidCohortYears,
  inflateRelationsLabData,
  pickDefaultIntersectionPair,
  pickDefaultPathPair,
  type CompactRelationsLabData,
  type GraphLinkEndpoint,
  type RelationsLabOrganization,
  type RelationsLabOrgType,
  type RelationsLabPerson,
} from "@/lib/relations-lab";
import type { ForceGraphMethods } from "react-force-graph-2d";

const ForceGraph = dynamic(() => import("react-force-graph-2d"), { ssr: false });

type Props = {
  locale: Locale;
  data: CompactRelationsLabData;
};

const colors: Record<RelationsLabOrgType, string> = {
  high_school: "#167c80",
  university: "#cf4863",
  corporate_team: "#6562b7",
};

const tabs = [
  { id: "network", name: "network", icon: Network },
  { id: "intersection", name: "intersection", icon: GitMerge },
  { id: "flow", name: "flow", icon: Waves },
  { id: "path", name: "path", icon: Route },
] as const;

export function RelationsLab({ locale, data }: Props) {
  const t = getDictionary(locale).relationsLab;
  const { organizations: allOrganizations, people: allPeople } = useMemo(
    () => inflateRelationsLabData(data),
    [data],
  );

  const [organizationMinimum, setOrganizationMinimum] = useState(3);
  const [mode, setMode] = useState<(typeof tabs)[number]["id"]>("network");
  const [selected, setSelected] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const [minimum, setMinimum] = useState(3);
  const [query, setQuery] = useState("");
  const [includeSameStage, setIncludeSameStage] = useState(false);
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [cohort, setCohort] = useState("all");
  const [flowOrganization, setFlowOrganization] = useState("");
  const [flowLimit, setFlowLimit] = useState(36);
  const [personA, setPersonA] = useState("");
  const [personB, setPersonB] = useState("");

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const organizations = useMemo(
    () => allOrganizations.filter((org) => org.count >= organizationMinimum),
    [allOrganizations, organizationMinimum],
  );

  const orgMap = useMemo(
    () => new Map(organizations.map((org) => [org.id, org])),
    [organizations],
  );

  const people = useMemo(() => {
    if (organizationMinimum <= 3) return allPeople;
    return allPeople
      .map((person) => ({
        ...person,
        memberships: person.memberships.filter((m) => orgMap.has(m.org)),
      }))
      .filter((person) => person.memberships.length >= 2);
  }, [allPeople, orgMap, organizationMinimum]);

  const personMap = useMemo(
    () => new Map(people.map((person) => [person.id, person])),
    [people],
  );

  const pairs = useMemo(
    () => buildOrgPairs(people, orgMap, includeSameStage),
    [people, orgMap, includeSameStage],
  );

  const maxPairCount = useMemo(
    () => pairs.reduce((max, pair) => Math.max(max, pair.people.length), 3),
    [pairs],
  );

  const sliderMax = Math.max(5, maxPairCount);
  const effectiveMinimum = Math.min(Math.max(3, minimum), sliderMax);

  const defaultPair = useMemo(
    () => pickDefaultIntersectionPair(organizations, pairs, people),
    [organizations, pairs, people],
  );

  const activeLeft = left && orgMap.has(left) ? left : defaultPair[0];
  const activeRight = right && orgMap.has(right) ? right : defaultPair[1];
  const activeSelected = selected && orgMap.has(selected) ? selected : null;
  const activeFlowOrganization = flowOrganization && orgMap.has(flowOrganization) ? flowOrganization : "";

  const defaultPeoplePair = useMemo(() => pickDefaultPathPair(people), [people]);
  const activePersonA = personA && personMap.has(personA) ? personA : defaultPeoplePair[0];
  const activePersonB = personB && personMap.has(personB) ? personB : defaultPeoplePair[1];

  const trimmedQuery = query.trim().toLocaleLowerCase();
  const matchesOrgQuery = (orgId: string) => {
    if (!trimmedQuery) return true;
    const org = orgMap.get(orgId);
    if (!org) return false;
    return (
      org.name.toLocaleLowerCase().includes(trimmedQuery) ||
      org.nameJa.toLocaleLowerCase().includes(trimmedQuery)
    );
  };

  const filteredPairs = useMemo(
    () =>
      pairs.filter(
        (pair) =>
          pair.people.length >= effectiveMinimum &&
          (matchesOrgQuery(pair.source) || matchesOrgQuery(pair.target)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pairs, effectiveMinimum, trimmedQuery, orgMap],
  );

  const graph = useMemo(() => {
    const ids = new Set(filteredPairs.flatMap((link) => [link.source, link.target]));
    return {
      nodes: organizations
        .filter((o) => ids.has(o.id))
        .map((o) => ({ ...o, val: 4 + Math.sqrt(o.count), color: colors[o.type] })),
      links: filteredPairs.map((pair) => ({
        source: pair.source,
        target: pair.target,
        count: pair.people.length,
      })),
    };
  }, [filteredPairs, organizations]);

  const shared = useMemo(() => {
    if (!activeLeft || !activeRight || activeLeft === activeRight) return [];
    return people.filter(
      (p) =>
        p.memberships.length >= 2 &&
        p.memberships.some((m) => m.org === activeLeft) &&
        p.memberships.some((m) => m.org === activeRight),
    );
  }, [people, activeLeft, activeRight]);

  const cohortYears = useMemo(() => getValidCohortYears(people, orgMap), [people, orgMap]);
  const activeCohort =
    cohort === "all" || cohortYears.includes(Number(cohort)) ? cohort : "all";

  const flowPeople = useMemo(
    () =>
      people.filter(
        (p) =>
          p.memberships.length >= 2 &&
          (activeCohort === "all" ||
            p.memberships.some(
              (m) => orgMap.get(m.org)?.type === "university" && m.start === Number(activeCohort),
            )) &&
          (!activeFlowOrganization ||
            p.memberships.some((m) => m.org === activeFlowOrganization)),
      ),
    [people, activeCohort, activeFlowOrganization, orgMap],
  );

  const flowData = useMemo(
    () =>
      buildFlowData({
        people: flowPeople,
        orgMap,
        cohort: activeCohort,
        flowOrganization: activeFlowOrganization,
        flowLimit,
      }),
    [flowPeople, orgMap, activeCohort, activeFlowOrganization, flowLimit],
  );

  const path = useMemo(() => {
    if (!personMap.has(activePersonA) || !personMap.has(activePersonB)) return [];
    const neighbors = new Map<string, Set<string>>();
    for (const p of people) {
      for (const m of p.memberships) {
        if (!neighbors.has(p.id)) neighbors.set(p.id, new Set());
        if (!neighbors.has(m.org)) neighbors.set(m.org, new Set());
        neighbors.get(p.id)!.add(m.org);
        neighbors.get(m.org)!.add(p.id);
      }
    }
    const previous = new Map<string, string | null>([[activePersonA, null]]);
    const queue = [activePersonA];
    for (let i = 0; i < queue.length && !previous.has(activePersonB); i += 1) {
      for (const next of neighbors.get(queue[i]) ?? []) {
        if (previous.has(next)) continue;
        previous.set(next, queue[i]);
        queue.push(next);
      }
    }
    if (!previous.has(activePersonB)) return [];
    const result: string[] = [];
    let id: string | null = activePersonB;
    while (id !== null) {
      result.unshift(id);
      id = previous.get(id) ?? null;
    }
    return result;
  }, [people, personMap, activePersonA, activePersonB]);

  if (!allOrganizations.length) {
    return (
      <main className="px-5 py-10">
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <p className="mt-4 text-sm text-slate-500">{t.empty}</p>
      </main>
    );
  }

  const types: Record<RelationsLabOrgType, string> = t.types;

  const renderPeople = (list: RelationsLabPerson[], orgIds?: string[]) => (
    <div className="divide-y divide-slate-200">
      {list.map((p) => (
        <div key={p.id} className="py-3">
          <Link
            className="font-medium text-[#0c1117] hover:text-[#0c1117] hover:underline"
            href={`/${locale}/players/${p.slug}`}
          >
            {p.name}
            <ArrowRight className="ml-2 inline h-3 w-3" />
          </Link>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            {p.memberships
              .filter((m) => !orgIds || orgIds.includes(m.org))
              .map((m, index) => {
                const orgName = orgMap.get(m.org)?.name;
                const formatted = formatMembershipPeriod(m, t.present);
                return (
                  <span key={`${m.org}-${index}`}>
                    {orgName}
                    {formatted ? ` · ${formatted}` : ""}
                  </span>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );

  const orgSelect = (value: string, onChange: (value: string) => void) => (
    <select
      aria-label={t.selectOrganization}
      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white p-2 text-sm"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {(Object.keys(types) as RelationsLabOrgType[]).map((type) => (
        <optgroup key={type} label={types[type]}>
          {organizations
            .filter((o) => o.type === type)
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.count})
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );

  const kicker =
    locale === "ja"
      ? "つながりラボ"
      : locale === "zh"
        ? "关系实验室"
        : locale === "zh-Hant"
          ? "關係實驗室"
          : locale === "ko"
            ? "관계 실험실"
            : "RELATIONS LAB";

  const sidebarPairs = activeSelected
    ? pairs
        .filter(
          (p) =>
            p.people.length >= effectiveMinimum &&
            (p.source === activeSelected || p.target === activeSelected),
        )
        .sort((a, b) => b.people.length - a.people.length)
        .slice(0, 16)
    : [...filteredPairs]
        .sort((a, b) => b.people.length - a.people.length)
        .slice(0, 14);

  return (
    <main className="min-h-screen bg-[#f7f8fa] pb-24 text-[#0c1117]">
      <header className="border-b border-slate-200 bg-white px-5 py-6">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-4">
          <div>
            <p className="page-kicker">{kicker}</p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0c1117] sm:text-3xl">
              {t.title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">{t.description}</p>
          </div>
          <div className="stat-num text-xs leading-6 text-slate-500 sm:text-right">
            {interpolate(t.summary, {
              people: people.length.toLocaleString(locale),
              organizations: organizations.length.toLocaleString(locale),
            })}
            <br />
            {t.relationshipNote}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1480px] px-4 py-6 sm:px-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <label className="flex items-center gap-2">
            {t.organizationMinimum}
            <select
              aria-label={t.organizationMinimum}
              value={organizationMinimum}
              onChange={(e) => setOrganizationMinimum(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-[#0c1117]"
            >
              {[3, 5, 10, 20].map((n) => (
                <option key={n} value={n}>
                  {interpolate(t.atLeastPeople, { count: n })}
                </option>
              ))}
            </select>
          </label>
          <span>
            {(Object.entries(types) as [RelationsLabOrgType, string][])
              .map(([type, name]) => `${name} ${organizations.filter((org) => org.type === type).length}`)
              .join(" · ")}
          </span>
        </div>

        <nav className="no-scrollbar mb-6 flex overflow-x-auto border-b border-slate-200" aria-label={t.views}>
          {tabs.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => {
                setMode(id);
                setSelected(null);
              }}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs transition sm:gap-2 sm:px-5 sm:py-3 sm:text-sm ${
                mode === id
                  ? "border-[#0c1117] font-bold text-[#0c1117]"
                  : "border-transparent text-slate-500 hover:text-[#0c1117]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              {t.tabs[name]}
            </button>
          ))}
        </nav>

        {mode === "network" && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
                <label className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:w-auto">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input
                    className="w-full bg-transparent py-2 text-sm outline-none sm:w-48"
                    aria-label={t.searchOrganizations}
                    placeholder={t.searchOrganizations}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query ? (
                    <button
                      type="button"
                      aria-label={t.clearSelection}
                      onClick={() => setQuery("")}
                      className="cursor-pointer text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </label>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={includeSameStage}
                    onChange={(e) => setIncludeSameStage(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0c1117]"
                  />
                  {t.includeSameStage}
                </label>
              </div>

              <label className="flex items-center gap-3 text-xs text-slate-600">
                {interpolate(t.minimumShared, { count: effectiveMinimum })}
                <input
                  aria-label={interpolate(t.minimumShared, { count: effectiveMinimum })}
                  type="range"
                  min="3"
                  max={sliderMax}
                  value={effectiveMinimum}
                  onChange={(e) => setMinimum(Math.max(3, Number(e.target.value)))}
                />
              </label>

              <div className="hidden gap-4 text-xs md:flex">
                {(Object.entries(types) as [RelationsLabOrgType, string][]).map(([key, name]) => (
                  <span key={key}>
                    <i
                      className="mr-1.5 inline-block h-2 w-2 rounded-full"
                      style={{ background: colors[key] }}
                    />
                    {name}
                  </span>
                ))}
              </div>
            </div>

            {!isDesktop ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-slate-100/80 px-3.5 py-2.5 text-xs text-slate-600">
                  {locale === "ja"
                    ? "※ ネットワーク図はPC画面で操作できます。モバイルではつながりの強い組み合わせを一覧で表示しています。"
                    : locale === "zh"
                      ? "※ 交互式关系图谱适合在桌面端浏览，移动端自动切换为强关联组合榜单，点击可直达共同选手。"
                      : locale === "zh-Hant"
                        ? "※ 互動式關係圖譜適合在桌面端瀏覽，行動端自動切換為強關聯組合榜單，點擊可直達共同選手。"
                        : locale === "ko"
                          ? "※ 인터랙티브 네트워크 그래프는 데스크톱에서 이용할 수 있습니다. 모바일에서는 연결이 강한 조합 목록을 표시하며, 탭하면 공통 선수를 확인할 수 있습니다."
                          : "Interactive network graph is available on desktop. Showing strongest connections below — tap any pair to inspect shared athletes."}
                </div>
                <div className="panel p-0">
                  <div className="border-b border-slate-100 px-4 py-3">
                    <h2 className="text-sm font-bold text-[#0c1117]">{t.closestCircles}</h2>
                  </div>
                  {filteredPairs.length ? (
                    <div className="divide-y divide-slate-100">
                      {[...filteredPairs]
                        .sort((a, b) => b.people.length - a.people.length)
                        .slice(0, 24)
                        .map((p) => (
                          <button
                            key={`${p.source}:${p.target}`}
                            type="button"
                            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50"
                            onClick={() => {
                              setLeft(p.source);
                              setRight(p.target);
                              setMode("intersection");
                            }}
                          >
                            <div className="min-w-0">
                              <span className="block truncate text-sm font-bold text-[#0c1117]">
                                {orgMap.get(p.source)?.name} ↔ {orgMap.get(p.target)?.name}
                              </span>
                              <span className="mt-0.5 block text-xs text-slate-500">
                                {interpolate(t.sharedPeople, { count: p.people.length })}
                              </span>
                            </div>
                            <span className="stat-num shrink-0 rounded-full bg-[#0c1117] px-2.5 py-1 font-mono text-xs font-bold text-white">
                              {interpolate(t.peopleCount, { count: p.people.length })}
                            </span>
                          </button>
                        ))}
                    </div>
                  ) : (
                    <p className="p-5 text-sm text-slate-500">{t.noConnections}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-[1fr_320px]">
                <div className="relative min-w-0 overflow-hidden bg-white">
                  {graph.nodes.length ? (
                    <NetworkCanvas
                      locale={locale}
                      graph={graph}
                      selected={activeSelected}
                      select={setSelected}
                    />
                  ) : (
                    <p className="flex h-[580px] items-center justify-center p-5 text-sm text-slate-500">
                      {t.noConnections}
                    </p>
                  )}
                  <div className="pointer-events-none absolute bottom-3 left-4 text-xs text-slate-400">
                    {interpolate(t.graphSummary, {
                      organizations: graph.nodes.length,
                      links: graph.links.length,
                    })}
                  </div>
                </div>
                <aside className="max-h-[580px] overflow-y-auto border-t border-slate-200 bg-[#f8fafc] p-5 lg:border-l lg:border-t-0">
                  {activeSelected ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-bold text-[#0c1117]">
                          {orgMap.get(activeSelected)?.name}
                        </h2>
                        <button
                          type="button"
                          className="cursor-pointer rounded-md p-1 hover:bg-slate-200/70"
                          title={t.clearSelection}
                          aria-label={t.clearSelection}
                          onClick={() => setSelected(null)}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-4 space-y-1">
                        {sidebarPairs.length ? (
                          sidebarPairs.map((p) => {
                            const other = p.source === activeSelected ? p.target : p.source;
                            return (
                              <button
                                key={other}
                                type="button"
                                className="flex w-full cursor-pointer items-center justify-between border-b border-slate-200 py-3 text-left text-sm transition hover:text-[#0c1117]"
                                onClick={() => {
                                  setLeft(activeSelected);
                                  setRight(other);
                                  setMode("intersection");
                                }}
                              >
                                <span>{orgMap.get(other)?.name}</span>
                                <span className="stat-num font-mono font-bold">
                                  {interpolate(t.peopleCount, { count: p.people.length })}
                                </span>
                              </button>
                            );
                          })
                        ) : (
                          <p className="py-4 text-xs text-slate-500">{t.noConnections}</p>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className="font-bold text-[#0c1117]">{t.closestCircles}</h2>
                      <div className="mt-3">
                        {sidebarPairs.length ? (
                          sidebarPairs.map((p) => (
                            <button
                              key={`${p.source}:${p.target}`}
                              type="button"
                              className="w-full cursor-pointer border-b border-slate-200 py-3 text-left text-sm transition hover:text-[#0c1117]"
                              onClick={() => {
                                setLeft(p.source);
                                setRight(p.target);
                                setMode("intersection");
                              }}
                            >
                              <span className="block font-semibold">
                                {orgMap.get(p.source)?.name} ↔ {orgMap.get(p.target)?.name}
                              </span>
                              <span className="text-xs text-slate-500">
                                {interpolate(t.sharedPeople, { count: p.people.length })}
                              </span>
                            </button>
                          ))
                        ) : (
                          <p className="py-4 text-xs text-slate-500">{t.noConnections}</p>
                        )}
                      </div>
                    </>
                  )}
                </aside>
              </div>
            )}
          </>
        )}

        {mode === "intersection" && (
          <>
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              {orgSelect(activeLeft, setLeft)}
              <button
                type="button"
                title={t.swapOrganizations}
                aria-label={t.swapOrganizations}
                onClick={() => {
                  const prevLeft = activeLeft;
                  setLeft(activeRight);
                  setRight(prevLeft);
                }}
                className="mx-auto flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-[#0c1117]"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              {orgSelect(activeRight, setRight)}
            </div>
            <div className="my-6 grid grid-cols-3 rounded-2xl border border-slate-200 bg-white py-5 text-center shadow-2xs">
              <div className="px-2 text-xs sm:text-sm">
                <span className="line-clamp-2 font-medium text-slate-600">
                  {orgMap.get(activeLeft)?.name}
                </span>
                <div className="stat-num mt-2 font-mono text-2xl font-extrabold text-teal-700 sm:text-3xl">
                  {orgMap.get(activeLeft)?.count ?? 0}
                </div>
              </div>
              <div className="border-x border-slate-200 px-2 text-xs text-slate-500 sm:text-sm">
                {t.shared}
                <div className="stat-num mt-2 font-mono text-2xl font-extrabold text-[#0c1117] sm:text-3xl">
                  {activeLeft === activeRight ? "—" : shared.length}
                </div>
              </div>
              <div className="px-2 text-xs sm:text-sm">
                <span className="line-clamp-2 font-medium text-slate-600">
                  {orgMap.get(activeRight)?.name}
                </span>
                <div className="stat-num mt-2 font-mono text-2xl font-extrabold text-violet-700 sm:text-3xl">
                  {orgMap.get(activeRight)?.count ?? 0}
                </div>
              </div>
            </div>
            {activeLeft === activeRight ? (
              <p className="py-8 text-slate-500">{t.differentOrganizations}</p>
            ) : shared.length ? (
              renderPeople(shared, [activeLeft, activeRight])
            ) : (
              <p className="py-8 text-slate-500">{t.noShared}</p>
            )}
          </>
        )}

        {mode === "flow" && (
          <>
            <div className="mb-4 flex flex-wrap gap-3">
              <select
                aria-label={t.flowOrganization}
                value={activeFlowOrganization}
                onChange={(e) => {
                  setFlowOrganization(e.target.value);
                  setSelected(null);
                }}
                className="min-w-0 rounded-lg border border-slate-300 bg-white p-2 text-sm"
              >
                <option value="">{t.allOrganizations}</option>
                {(Object.keys(types) as RelationsLabOrgType[]).map((type) => (
                  <optgroup key={type} label={types[type]}>
                    {organizations
                      .filter((org) => org.type === type)
                      .map((org) => (
                        <option key={org.id} value={org.id}>
                          {org.name} ({org.count})
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <select
                aria-label={t.flowLimit}
                value={flowLimit}
                onChange={(e) => setFlowLimit(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white p-2 text-sm"
              >
                {[36, 72, 120].map((n) => (
                  <option key={n} value={n}>
                    {interpolate(t.topLinks, { count: n })}
                  </option>
                ))}
              </select>
            </div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <span className="text-teal-700">{types.high_school}</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
                <span className="text-rose-700">{types.university}</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
                <span className="text-violet-700">{types.corporate_team}</span>
                {flowData.links.length ? (
                  <span className="text-xs text-slate-400">
                    ({interpolate(t.flowThresholdNote, { count: flowData.minEdgeValue })})
                  </span>
                ) : null}
              </div>
              <select
                aria-label={t.cohortYear}
                value={activeCohort}
                onChange={(e) => {
                  setCohort(e.target.value);
                  setSelected(null);
                }}
                className="rounded-lg border border-slate-300 bg-white p-2 text-sm"
              >
                <option value="all">{t.allCohorts}</option>
                {cohortYears.map((year) => (
                  <option key={year} value={year}>
                    {interpolate(t.cohort, { year })}
                  </option>
                ))}
              </select>
            </div>
            <div className="max-h-[850px] overflow-auto rounded-2xl border border-slate-200 bg-white">
              {flowData.links.length ? (
                <div style={{ height: flowData.safeHeight }} className="min-w-[800px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <Sankey
                      data={{ nodes: flowData.nodes, links: flowData.links }}
                      align="left"
                      nodePadding={flowData.nodePadding}
                      nodeWidth={12}
                      iterations={48}
                      margin={{ top: 28, left: 170, right: 190, bottom: 28 }}
                      link={{ stroke: "#849eaf", strokeOpacity: 0.28 }}
                      node={({ x, y, width, height, payload }) => {
                        const nodePayload = payload as { id?: string; name?: string; type?: RelationsLabOrgType };
                        const org =
                          (nodePayload.id ? flowData.nodes.find((n) => n.id === nodePayload.id) : undefined) ??
                          flowData.nodes.find((n) => n.name === nodePayload.name);
                        const safeRectHeight = Math.max(2, Number.isFinite(height) ? height : 2);
                        const safeRectWidth = Math.max(2, Number.isFinite(width) ? width : 12);
                        const fillColor = colors[org?.type ?? "university"];
                        return (
                          <g
                            onClick={() => setSelected(org?.id ?? null)}
                            style={{ cursor: "pointer" }}
                          >
                            <rect
                              x={x}
                              y={y}
                              width={safeRectWidth}
                              height={safeRectHeight}
                              fill={fillColor}
                            />
                            <text
                              x={x < 250 ? x - 8 : x + safeRectWidth + 8}
                              y={y + safeRectHeight / 2}
                              textAnchor={x < 250 ? "end" : "start"}
                              dominantBaseline="middle"
                              fontSize={11}
                              fill="#3f3f46"
                            >
                              {nodePayload.name}
                            </text>
                          </g>
                        );
                      }}
                    >
                      <Tooltip />
                    </Sankey>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="p-8 text-slate-500">{t.noFlow}</p>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">{t.flowNote}</p>
            {activeSelected && (
              <section className="mt-6">
                <h2 className="font-semibold">
                  {orgMap.get(activeSelected)?.name} ·{" "}
                  {activeCohort === "all"
                    ? t.allCohorts
                    : interpolate(t.cohort, { year: activeCohort })}
                </h2>
                {renderPeople(
                  flowPeople.filter((p) => p.memberships.some((m) => m.org === activeSelected)),
                )}
              </section>
            )}
          </>
        )}

        {mode === "path" && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <PersonSelect
                label={t.startPerson}
                searchLabel={t.searchPeople}
                people={people}
                value={activePersonA}
                onChange={setPersonA}
              />
              <PersonSelect
                label={t.endPerson}
                searchLabel={t.searchPeople}
                people={people}
                value={activePersonB}
                onChange={setPersonB}
              />
            </div>
            <div className="my-6 flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-5 sm:my-8 sm:gap-3 sm:p-8">
              {path.length ? (
                path.map((id, index) => (
                  <div key={id} className="flex max-w-full items-center gap-2 sm:gap-3">
                    <div
                      className={`min-w-0 rounded-xl border px-3.5 py-2.5 ${
                        orgMap.has(id)
                          ? "border-teal-200 bg-teal-50/70"
                          : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div className="text-[0.68rem] font-bold uppercase tracking-[0.06em] text-slate-500">
                        {orgMap.has(id) ? types[orgMap.get(id)!.type] : t.athlete}
                      </div>
                      <div className="mt-0.5 truncate text-sm font-bold text-[#0c1117]">
                        {orgMap.get(id)?.name ?? personMap.get(id)?.name}
                      </div>
                    </div>
                    {index < path.length - 1 ? (
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                    ) : null}
                  </div>
                ))
              ) : (
                <p className="text-slate-500">{t.noPath}</p>
              )}
            </div>
            <h2 className="font-semibold">{t.pathMemberships}</h2>
            {renderPeople(
              path.flatMap((id) => (personMap.has(id) ? [personMap.get(id)!] : [])),
              path.filter((id) => orgMap.has(id)),
            )}
            <p className="mt-5 text-xs text-slate-500">{t.pathNote}</p>
          </>
        )}

        <footer className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-400">
          {interpolate(t.scope, { count: organizationMinimum })}
        </footer>
      </div>
    </main>
  );
}

function PersonSelect({
  label,
  searchLabel,
  people,
  value,
  onChange,
}: {
  label: string;
  searchLabel: string;
  people: RelationsLabPerson[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = people.find((person) => person.id === value);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const options = useMemo(() => {
    if (!normalizedQuery) return people.slice(0, 100);
    return people
      .filter(
        (person) =>
          person.name.toLocaleLowerCase().includes(normalizedQuery) ||
          person.nameJa.toLocaleLowerCase().includes(normalizedQuery),
      )
      .slice(0, 100);
  }, [people, normalizedQuery]);

  return (
    <div
      className="relative min-w-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          setOpen(!open);
          setQuery("");
        }}
        className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-sm text-[#0c1117]"
      >
        <span className="truncate">{selected?.name}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          <label className="flex items-center gap-2 border-b border-slate-100 px-3">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              autoFocus
              aria-label={`${label}: ${searchLabel}`}
              placeholder={searchLabel}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setOpen(false);
                if (event.key === "Enter" && options.length) {
                  onChange(options[0].id);
                  setOpen(false);
                }
              }}
              className="w-full py-2 text-sm outline-none"
            />
          </label>
          <div role="listbox" aria-label={label} className="max-h-60 overflow-y-auto">
            {options.map((person) => (
              <button
                type="button"
                role="option"
                aria-selected={person.id === value}
                key={person.id}
                onClick={() => {
                  onChange(person.id);
                  setOpen(false);
                }}
                className="block w-full cursor-pointer px-3 py-2 text-left text-sm hover:bg-slate-100 focus:bg-slate-100"
              >
                {person.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function NetworkCanvas({
  locale,
  graph,
  selected,
  select,
}: {
  locale: Locale;
  graph: {
    nodes: Array<RelationsLabOrganization & { val: number; color: string }>;
    links: Array<{ source: string; target: string; count: number }>;
  };
  selected: string | null;
  select: (id: string | null) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const graphRef = useRef<ForceGraphMethods | undefined>(undefined);
  const configuredGraph = useRef<typeof graph | null>(null);
  const [width, setWidth] = useState(800);
  const t = getDictionary(locale).relationsLab;
  const canvasHeight = width < 640 ? 380 : width < 1024 ? 480 : 580;

  const priorityLabelIds = useMemo(
    () => getPriorityLabelNodeIds(graph.nodes, graph.links, selected, 6),
    [graph.nodes, graph.links, selected],
  );

  const selectedNeighbors = useMemo(() => {
    if (!selected) return null;
    const set = new Set<string>([selected]);
    for (const link of graph.links) {
      const sourceId = getGraphLinkEndpointId(link.source as GraphLinkEndpoint);
      const targetId = getGraphLinkEndpointId(link.target as GraphLinkEndpoint);
      if (sourceId === selected) set.add(targetId);
      if (targetId === selected) set.add(sourceId);
    }
    return set;
  }, [graph.links, selected]);

  useEffect(() => {
    if (!container.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => graphRef.current?.zoomToFit(300, 40), 320);
    return () => clearTimeout(timer);
  }, [width]);

  const zoom = (factor: number) => {
    const current = graphRef.current;
    if (!current) return;
    const nextZoom = Math.min(3.5, Math.max(0.5, current.zoom() * factor));
    current.zoom(nextZoom, 220);
  };

  return (
    <div ref={container} className="relative" style={{ height: canvasHeight }}>
      <div className="absolute right-3 top-3 z-10 flex gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-sm backdrop-blur-xs">
        <button
          type="button"
          title={t.zoomIn}
          aria-label={t.zoomIn}
          onClick={() => zoom(1.2)}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          title={t.zoomOut}
          aria-label={t.zoomOut}
          onClick={() => zoom(1 / 1.2)}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          title={t.fitGraph}
          aria-label={t.fitGraph}
          onClick={() => graphRef.current?.zoomToFit(320, 45)}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100"
        >
          <Maximize className="h-4 w-4" />
        </button>
      </div>
      <ForceGraph
        ref={graphRef}
        onEngineTick={() => {
          if (!graphRef.current || configuredGraph.current === graph) return;
          configuredGraph.current = graph;
          const sparse = graph.nodes.length <= 24;
          graphRef.current
            .d3Force("charge")
            ?.strength(sparse ? -180 : -95)
            .distanceMax(sparse ? 320 : 220);
          graphRef.current.d3Force("link")?.distance(sparse ? 115 : 85);
        }}
        onEngineStop={() => graphRef.current?.zoomToFit(360, 50)}
        graphData={graph}
        height={canvasHeight}
        width={width}
        backgroundColor="#ffffff"
        nodeLabel={(node) =>
          `${node.name} · ${interpolate(t.peopleCount, { count: Number(node.count) })}`
        }
        nodeRelSize={3}
        linkWidth={(link) => Math.max(0.6, Math.sqrt(Number(link.count)) / 2.2)}
        linkColor={(link) => {
          if (!selected) return "#cbd5e1";
          const sourceId = getGraphLinkEndpointId(link.source as GraphLinkEndpoint);
          const targetId = getGraphLinkEndpointId(link.target as GraphLinkEndpoint);
          return sourceId === selected || targetId === selected ? "#475569" : "#e2e8f0";
        }}
        cooldownTicks={100}
        d3VelocityDecay={0.72}
        d3AlphaDecay={0.06}
        minZoom={0.5}
        maxZoom={3.5}
        enableNodeDrag={true}
        onNodeDragEnd={(node) => {
          node.fx = node.x;
          node.fy = node.y;
        }}
        onNodeClick={(node) => {
          select(String(node.id));
          if (node.x !== undefined && node.y !== undefined) {
            graphRef.current?.centerAt(node.x, node.y, 350);
          }
        }}
        onBackgroundClick={() => select(null)}
        nodeCanvasObject={(node, ctx, scale) => {
          if (node.x === undefined || node.y === undefined) return;
          const nodeId = String(node.id);
          const isSelected = selected === nodeId;
          const isNeighbor = selectedNeighbors !== null && selectedNeighbors.has(nodeId) && !isSelected;
          const dimmed = selectedNeighbors !== null && !selectedNeighbors.has(nodeId);
          const baseRadius = 3 + Math.sqrt(Number(node.count)) * 0.32;
          const radius = baseRadius / Math.pow(Math.max(scale, 0.85), 0.65);

          ctx.save();
          if (dimmed) ctx.globalAlpha = 0.22;
          ctx.beginPath();
          ctx.arc(node.x, node.y, radius, 0, Math.PI * 2);
          ctx.fillStyle = String(node.color);
          ctx.fill();
          ctx.strokeStyle = isSelected ? "#0c1117" : isNeighbor ? "#475569" : "#ffffff";
          ctx.lineWidth = (isSelected ? 2.5 : isNeighbor ? 1.6 : 1) / scale;
          ctx.stroke();

          const showLabel = selected
            ? selectedNeighbors?.has(nodeId) ?? false
            : graph.nodes.length <= 45 || scale >= 1.35 || priorityLabelIds.has(nodeId);

          if (showLabel && !dimmed) {
            const label = String(node.name);
            const size = (isSelected ? 11.5 : 10.5) / scale;
            ctx.font = `${isSelected ? "700" : "600"} ${size}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            const labelWidth = ctx.measureText(label).width;
            ctx.fillStyle = "rgba(255,255,255,0.94)";
            ctx.fillRect(
              node.x - labelWidth / 2 - 2.5 / scale,
              node.y + radius + 2 / scale,
              labelWidth + 5 / scale,
              size + 3 / scale,
            );
            ctx.fillStyle = isSelected ? "#0c1117" : "#334155";
            ctx.fillText(label, node.x, node.y + radius + 3 / scale);
          }
          ctx.restore();
        }}
      />
    </div>
  );
}
