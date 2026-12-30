"use client";

import Link from "@/components/app-link";
import { HorizontalScrollRegion } from "@/components/horizontal-scroll-region";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronDown,
  ExternalLink,
  GitMerge,
  Link2,
  Loader2,
  Network,
  Route,
  Search,
  Waves,
  X,
} from "lucide-react";
import { ResponsiveContainer, Sankey, Tooltip } from "recharts";
import { getDictionary, interpolate, type Locale } from "@/lib/i18n";
import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";
import {
  buildEgoPipeline,
  buildFlowData,
  buildOrgPairs,
  formatMembershipPeriod,
  getValidCohortYears,
  inflateRelationsLabData,
  pickDefaultEgoOrganization,
  pickDefaultIntersectionPair,
  type CompactRelationsLabData,
  type EgoConnectionItem,
  type MembershipOverlapResult,
  type PathPersonPreview,
  type RelationsLabOrganization,
  type RelationsLabOrgType,
  type RelationsLabPerson,
  type WeightedPathResult,
} from "@/lib/relations-lab";

export type RelationsLabInitialQuery = {
  tab?: string;
  view?: string;
  minOrg?: string;
  org?: string;
  minShared?: string;
  sameStage?: string;
  left?: string;
  right?: string;
  cohort?: string;
  flowOrg?: string;
  flowLimit?: string;
  from?: string;
  to?: string;
};

type Props = {
  locale: Locale;
  data: CompactRelationsLabData;
  initialQuery?: RelationsLabInitialQuery;
  initialPath?: WeightedPathResult | null;
};

type TabId = "pipelines" | "intersection" | "path";
type PipelineSubView = "ego" | "flow";

const colors: Record<RelationsLabOrgType, string> = {
  high_school: "#167c80",
  university: "#cf4863",
  corporate_team: "#6562b7",
};

const badgeTone: Record<RelationsLabOrgType, string> = {
  high_school: "border-teal-200 bg-teal-50 text-teal-800",
  university: "border-rose-200 bg-rose-50 text-rose-800",
  corporate_team: "border-violet-200 bg-violet-50 text-violet-800",
};

const VALID_MIN_ORGS = [3, 5, 10, 20] as const;
const VALID_FLOW_LIMITS = [36, 72, 120] as const;

function parseInitialTab(q?: RelationsLabInitialQuery): { tab: TabId; view: PipelineSubView } {
  const rawTab = q?.tab;
  const rawView = q?.view;
  if (rawTab === "intersection") return { tab: "intersection", view: "ego" };
  if (rawTab === "path") return { tab: "path", view: "ego" };
  if (rawTab === "flow") return { tab: "pipelines", view: "flow" };
  if (rawTab === "network" || rawTab === "pipelines") {
    return { tab: "pipelines", view: rawView === "flow" ? "flow" : "ego" };
  }
  return { tab: "pipelines", view: rawView === "flow" ? "flow" : "ego" };
}

export function RelationsLab({ locale, data, initialQuery, initialPath }: Props) {
  const t = getDictionary(locale).relationsLab;
  const { organizations: allOrganizations, people: allPeople } = useMemo(
    () => inflateRelationsLabData(data),
    [data],
  );

  const initialNav = parseInitialTab(initialQuery);
  const initialMinOrgNum = Number(initialQuery?.minOrg ?? "3");
  const initialMinOrg = VALID_MIN_ORGS.includes(initialMinOrgNum as (typeof VALID_MIN_ORGS)[number])
    ? initialMinOrgNum
    : 3;

  const findOrgIdBySlugOrId = (key: string | undefined) => {
    if (!key) return "";
    return allOrganizations.find((o) => o.slug === key || o.id === key)?.id ?? "";
  };

  const [organizationMinimum, setOrganizationMinimum] = useState<number>(initialMinOrg);
  const [mode, setMode] = useState<TabId>(initialNav.tab);
  const [pipelineView, setPipelineView] = useState<PipelineSubView>(initialNav.view);
  const [egoOrgId, setEgoOrgId] = useState<string>(() => findOrgIdBySlugOrId(initialQuery?.org));
  const [minimumShared, setMinimumShared] = useState<number>(() => {
    const n = Number(initialQuery?.minShared ?? "3");
    return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 3;
  });
  const [includeSameStage, setIncludeSameStage] = useState<boolean>(
    initialQuery?.sameStage === "1" || initialQuery?.sameStage === "true",
  );
  const [left, setLeft] = useState<string>(() => findOrgIdBySlugOrId(initialQuery?.left));
  const [right, setRight] = useState<string>(() => findOrgIdBySlugOrId(initialQuery?.right));
  const [cohort, setCohort] = useState<string>(initialQuery?.cohort || "all");
  const [flowOrganization, setFlowOrganization] = useState<string>(() =>
    findOrgIdBySlugOrId(initialQuery?.flowOrg),
  );
  const [flowLimit, setFlowLimit] = useState<number>(() => {
    const n = Number(initialQuery?.flowLimit ?? "36");
    return VALID_FLOW_LIMITS.includes(n as (typeof VALID_FLOW_LIMITS)[number]) ? n : 36;
  });
  const [selectedFlowNodeId, setSelectedFlowNodeId] = useState<string | null>(null);

  // Tab 3 (Path) state — backed by server API over ALL ~14k athletes
  const [fromPerson, setFromPerson] = useState<PathPersonPreview | null>(
    () => initialPath?.from ?? data.defaultPathPeople[0],
  );
  const [toPerson, setToPerson] = useState<PathPersonPreview | null>(
    () => initialPath?.to ?? data.defaultPathPeople[1],
  );
  const [pathResult, setPathResult] = useState<WeightedPathResult | null>(initialPath ?? null);
  const [pathLoading, setPathLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const initialPathSignature = useRef<string>(
    initialPath?.from && initialPath?.to
      ? `${initialPath.from.slug}|${initialPath.to.slug}|${initialMinOrg}`
      : "",
  );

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

  const pairs = useMemo(
    () => buildOrgPairs(people, orgMap, includeSameStage),
    [people, orgMap, includeSameStage],
  );

  const maxPairCount = useMemo(
    () => pairs.reduce((max, pair) => Math.max(max, pair.people.length), 3),
    [pairs],
  );

  const sliderMax = Math.max(5, maxPairCount);
  const effectiveMinimum = Math.min(Math.max(1, minimumShared), sliderMax);

  const defaultEgoId = useMemo(
    () => pickDefaultEgoOrganization(organizations, pairs),
    [organizations, pairs],
  );
  const activeEgoId = egoOrgId && orgMap.has(egoOrgId) ? egoOrgId : defaultEgoId;

  const egoPipeline = useMemo(
    () =>
      buildEgoPipeline({
        centerOrgId: activeEgoId,
        pairs,
        orgMap,
        minimumShared: effectiveMinimum,
        includeSameStage,
      }),
    [activeEgoId, pairs, orgMap, effectiveMinimum, includeSameStage],
  );

  const topPairs = useMemo(
    () =>
      pairs
        .filter((pair) => pair.people.length >= Math.max(2, effectiveMinimum))
        .sort((a, b) => b.people.length - a.people.length)
        .slice(0, 14),
    [pairs, effectiveMinimum],
  );

  const defaultPair = useMemo(
    () => pickDefaultIntersectionPair(organizations, pairs, people),
    [organizations, pairs, people],
  );
  const activeLeft = left && orgMap.has(left) ? left : defaultPair[0];
  const activeRight = right && orgMap.has(right) ? right : defaultPair[1];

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
  const activeFlowOrganization = flowOrganization && orgMap.has(flowOrganization) ? flowOrganization : "";
  const activeSelectedFlowNode =
    selectedFlowNodeId && orgMap.has(selectedFlowNodeId) ? selectedFlowNodeId : null;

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

  // Fetch weighted path from server API when Path tab parameters change
  useEffect(() => {
    if (!fromPerson || !toPerson) return;
    const signature = `${fromPerson.slug}|${toPerson.slug}|${organizationMinimum}`;
    if (signature === initialPathSignature.current && pathResult) {
      return;
    }

    const controller = new AbortController();
    setPathLoading(true);

    const params = new URLSearchParams({
      locale,
      from: fromPerson.slug,
      to: toPerson.slug,
      minOrg: String(organizationMinimum),
    });

    fetch(`/api/relations-lab/path?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<WeightedPathResult>) : null))
      .then((json) => {
        if (!json) return;
        initialPathSignature.current = signature;
        setPathResult(json);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPathLoading(false);
        }
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, fromPerson?.slug, toPerson?.slug, organizationMinimum]);

  // Synchronize active explorer state into URL search params for direct sharing
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    params.set("tab", mode);
    if (organizationMinimum !== 3) params.set("minOrg", String(organizationMinimum));

    if (mode === "pipelines") {
      params.set("view", pipelineView);
      if (pipelineView === "ego") {
        const egoSlug = orgMap.get(activeEgoId)?.slug;
        if (egoSlug) params.set("org", egoSlug);
        if (effectiveMinimum !== 3) params.set("minShared", String(effectiveMinimum));
        if (includeSameStage) params.set("sameStage", "1");
      } else {
        const flowSlug = orgMap.get(activeFlowOrganization)?.slug;
        if (flowSlug) params.set("flowOrg", flowSlug);
        if (activeCohort !== "all") params.set("cohort", activeCohort);
        if (flowLimit !== 36) params.set("flowLimit", String(flowLimit));
      }
    } else if (mode === "intersection") {
      const leftSlug = orgMap.get(activeLeft)?.slug;
      const rightSlug = orgMap.get(activeRight)?.slug;
      if (leftSlug) params.set("left", leftSlug);
      if (rightSlug) params.set("right", rightSlug);
    } else if (mode === "path") {
      if (fromPerson?.slug) params.set("from", fromPerson.slug);
      if (toPerson?.slug) params.set("to", toPerson.slug);
    }

    const nextUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [
    mode,
    pipelineView,
    organizationMinimum,
    activeEgoId,
    effectiveMinimum,
    includeSameStage,
    activeFlowOrganization,
    activeCohort,
    flowLimit,
    activeLeft,
    activeRight,
    fromPerson?.slug,
    toPerson?.slug,
    orgMap,
  ]);

  if (!allOrganizations.length) {
    return (
      <main className="px-5 py-10">
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <p className="mt-4 text-sm text-slate-500">{t.empty}</p>
      </main>
    );
  }

  const types: Record<RelationsLabOrgType, string> = t.types;

  const tabs: Array<{ id: TabId; label: string; icon: typeof Network }> = [
    { id: "pipelines", label: t.tabPipelines, icon: Network },
    { id: "intersection", label: t.tabs.intersection, icon: GitMerge },
    { id: "path", label: t.tabs.path, icon: Route },
  ];

  const handleCopyShareLink = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const jumpToIntersection = (orgAId: string, orgBId: string) => {
    setLeft(orgAId);
    setRight(orgBId);
    setMode("intersection");
  };

  const renderRelationBadge = (relation: MembershipOverlapResult) => {
    if (relation.kind === "teammate") {
      const yearsText = interpolate(t.relationTeammate, { years: Math.max(1, relation.overlapYears) });
      const rangeText =
        relation.overlapStart !== null && relation.overlapEnd !== null
          ? ` (${relation.overlapStart}–${relation.overlapEnd})`
          : "";
      return (
        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[0.68rem] font-bold text-emerald-800">
          {yearsText}
          {rangeText}
        </span>
      );
    }
    if (relation.kind === "different_era") {
      return (
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[0.68rem] font-medium text-slate-600">
          {t.relationDifferentEra}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[0.68rem] font-medium text-amber-800">
        {t.relationUnknownPeriod}
      </span>
    );
  };

  const renderPeople = (list: RelationsLabPerson[], orgIds?: string[]) => (
    <div className="divide-y divide-slate-200">
      {list.map((p) => (
        <div key={p.id} className="py-3">
          <Link
            className="font-medium text-[#0c1117] hover:underline"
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

  const renderEgoColumn = (title: string, items: EgoConnectionItem[], accentClass: string) => (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h3 className={`text-xs font-bold uppercase tracking-[0.08em] ${accentClass}`}>{title}</h3>
        <span className="stat-num font-mono text-xs font-semibold text-slate-400">{items.length}</span>
      </div>
      {items.length ? (
        <div className="divide-y divide-slate-100">
          {items.slice(0, 18).map((item) => (
            <div
              key={item.org.id}
              className="flex items-start justify-between gap-2 px-4 py-3 transition hover:bg-slate-50/90"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEgoOrgId(item.org.id)}
                    className="cursor-pointer truncate text-left text-sm font-bold text-[#0c1117] hover:underline"
                  >
                    {item.org.name}
                  </button>
                  <span
                    className={`shrink-0 rounded border px-1.5 py-0.5 text-[0.64rem] font-semibold ${badgeTone[item.org.type]}`}
                  >
                    {types[item.org.type]}
                  </span>
                </div>
                {item.samplePeople.length ? (
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {item.samplePeople.map((p) => p.name).join("・")}
                    {item.count > item.samplePeople.length ? " …" : ""}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => jumpToIntersection(activeEgoId, item.org.id)}
                className="stat-num inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-[#0c1117] transition hover:bg-[#0c1117] hover:text-white"
                title={t.tabs.intersection}
              >
                {interpolate(t.peopleCount, { count: item.count })}
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="px-4 py-8 text-center text-xs text-slate-400">{t.egoEmptyColumn}</p>
      )}
    </div>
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
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <div className="stat-num text-xs leading-6 text-slate-500 sm:text-right">
              {interpolate(t.summary, {
                people: (organizationMinimum <= 3 ? data.totalAthleteCount : people.length).toLocaleString(locale),
                organizations: organizations.length.toLocaleString(locale),
              })}
              <br />
              {t.relationshipNote}
            </div>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  {t.linkCopied}
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5 text-slate-400" />
                  {t.copyLink}
                </>
              )}
            </button>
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
              {VALID_MIN_ORGS.map((n) => (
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

        {/* 3 Clean, Non-Overlapping Primary Tabs */}
        <nav className="no-scrollbar mb-6 flex overflow-x-auto border-b border-slate-200" aria-label={t.views}>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mode === id}
              onClick={() => setMode(id)}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs transition sm:gap-2 sm:px-5 sm:py-3 sm:text-sm ${
                mode === id
                  ? "border-[#0c1117] font-bold text-[#0c1117]"
                  : "border-transparent text-slate-500 hover:text-[#0c1117]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              {label}
            </button>
          ))}
        </nav>

        {/* TAB 1: ORGANIZATION PIPELINES (EGO VIEW + COHORT SANKEY SUB-VIEW) */}
        {mode === "pipelines" && (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
                <button
                  type="button"
                  aria-pressed={pipelineView === "ego"}
                  onClick={() => setPipelineView("ego")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    pipelineView === "ego"
                      ? "bg-[#0c1117] text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-[#0c1117]"
                  }`}
                >
                  <Network className="h-3.5 w-3.5" />
                  {t.subViewEgo}
                </button>
                <button
                  type="button"
                  aria-pressed={pipelineView === "flow"}
                  onClick={() => setPipelineView("flow")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    pipelineView === "flow"
                      ? "bg-[#0c1117] text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-[#0c1117]"
                  }`}
                >
                  <Waves className="h-3.5 w-3.5" />
                  {t.subViewFlow}
                </button>
              </div>

              {pipelineView === "ego" ? (
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={includeSameStage}
                      onChange={(e) => setIncludeSameStage(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0c1117]"
                    />
                    {t.includeSameStage}
                  </label>
                  <label className="flex items-center gap-3 text-xs text-slate-600">
                    {interpolate(t.minimumShared, { count: effectiveMinimum })}
                    <input
                      aria-label={interpolate(t.minimumShared, { count: effectiveMinimum })}
                      type="range"
                      min="1"
                      max={sliderMax}
                      value={effectiveMinimum}
                      onChange={(e) => setMinimumShared(Math.max(1, Number(e.target.value)))}
                    />
                  </label>
                </div>
              ) : null}
            </div>

            {pipelineView === "ego" ? (
              <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
                <div className="min-w-0 space-y-5">
                  <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1 sm:max-w-md">
                      <OrganizationCombobox
                        label={t.selectOrganization}
                        searchPlaceholder={t.searchOrganizations}
                        noMatchesText={t.noMatches}
                        organizations={organizations}
                        types={types}
                        value={activeEgoId}
                        onChange={setEgoOrgId}
                      />
                    </div>
                    {egoPipeline ? (
                      <div className="flex flex-wrap items-center gap-3">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeTone[egoPipeline.center.type]}`}
                        >
                          {types[egoPipeline.center.type]}
                        </span>
                        <span className="stat-num font-mono text-xs font-semibold text-slate-500">
                          {interpolate(t.peopleCount, { count: egoPipeline.center.count })}
                        </span>
                        <Link
                          href={`/${locale}/organizations/${egoPipeline.center.slug}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                        >
                          {t.viewOrganization}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    ) : null}
                  </div>

                  {egoPipeline ? (
                    <>
                      <div className="grid gap-4 lg:grid-cols-[1fr_220px_1fr] lg:items-start">
                        {renderEgoColumn(t.egoUpstream, egoPipeline.upstream, "text-teal-700")}

                        {/* Center Focal Organization Card */}
                        <div className="order-first flex flex-col items-center justify-center rounded-2xl border-2 border-[#0c1117] bg-white px-4 py-6 text-center shadow-xs lg:order-none">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[0.68rem] font-bold ${badgeTone[egoPipeline.center.type]}`}
                          >
                            {types[egoPipeline.center.type]}
                          </span>
                          <h2 className="mt-2.5 text-lg font-extrabold tracking-tight text-[#0c1117]">
                            {egoPipeline.center.name}
                          </h2>
                          <p className="stat-num mt-1 font-mono text-xs text-slate-500">
                            {interpolate(t.peopleCount, { count: egoPipeline.center.count })}
                          </p>
                          <div className="mt-4 flex w-full items-center justify-around border-t border-slate-100 pt-3 text-xs">
                            <div>
                              <div className="text-[0.68rem] text-slate-400">{t.egoUpstream}</div>
                              <div className="stat-num mt-0.5 font-mono text-sm font-extrabold text-teal-700">
                                {egoPipeline.upstream.length}
                              </div>
                            </div>
                            <div className="h-6 w-px bg-slate-200" />
                            <div>
                              <div className="text-[0.68rem] text-slate-400">{t.egoDownstream}</div>
                              <div className="stat-num mt-0.5 font-mono text-sm font-extrabold text-violet-700">
                                {egoPipeline.downstream.length}
                              </div>
                            </div>
                          </div>
                        </div>

                        {renderEgoColumn(t.egoDownstream, egoPipeline.downstream, "text-violet-700")}
                      </div>

                      {includeSameStage && egoPipeline.sameStage.length > 0 ? (
                        <div>{renderEgoColumn(t.egoSameStage, egoPipeline.sameStage, "text-slate-600")}</div>
                      ) : null}
                    </>
                  ) : null}
                </div>

                {/* Right Leaderboard: Strongest Pipelines */}
                <aside className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h2 className="text-sm font-bold text-[#0c1117]">{t.closestCircles}</h2>
                  <div className="mt-3 divide-y divide-slate-100">
                    {topPairs.length ? (
                      topPairs.map((pair) => {
                        const orgA = orgMap.get(pair.source);
                        const orgB = orgMap.get(pair.target);
                        if (!orgA || !orgB) return null;
                        return (
                          <div key={`${pair.source}:${pair.target}`} className="py-3">
                            <button
                              type="button"
                              onClick={() => jumpToIntersection(pair.source, pair.target)}
                              className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-sm transition hover:text-rose-700"
                            >
                              <span className="min-w-0 font-semibold text-[#0c1117]">
                                {orgA.name} ↔ {orgB.name}
                              </span>
                              <span className="stat-num shrink-0 font-mono text-xs font-bold text-slate-700">
                                {interpolate(t.peopleCount, { count: pair.people.length })}
                              </span>
                            </button>
                          </div>
                        );
                      })
                    ) : (
                      <p className="py-4 text-xs text-slate-500">{t.noConnections}</p>
                    )}
                  </div>
                </aside>
              </div>
            ) : (
              /* COHORT FLOW (SANKEY) SUB-VIEW */
              <>
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <div className="w-full sm:w-72">
                    <OrganizationCombobox
                      label={t.flowOrganization}
                      searchPlaceholder={t.searchOrganizations}
                      noMatchesText={t.noMatches}
                      allLabel={t.allOrganizations}
                      organizations={organizations}
                      types={types}
                      value={activeFlowOrganization}
                      onChange={(val) => {
                        setFlowOrganization(val);
                        setSelectedFlowNodeId(null);
                      }}
                    />
                  </div>
                  <select
                    aria-label={t.flowLimit}
                    value={flowLimit}
                    onChange={(e) => setFlowLimit(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {VALID_FLOW_LIMITS.map((n) => (
                      <option key={n} value={n}>
                        {interpolate(t.topLinks, { count: n })}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={t.cohortYear}
                    value={activeCohort}
                    onChange={(e) => {
                      setCohort(e.target.value);
                      setSelectedFlowNodeId(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:ml-auto"
                  >
                    <option value="all">{t.allCohorts}</option>
                    {cohortYears.map((year) => (
                      <option key={year} value={year}>
                        {interpolate(t.cohort, { year })}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mb-4 flex flex-wrap items-center gap-4 text-sm">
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

                <HorizontalScrollRegion
                  locale={locale}
                  frameClassName="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                >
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
                            const nodePayload = payload as {
                              id?: string;
                              name?: string;
                              type?: RelationsLabOrgType;
                            };
                            const org =
                              (nodePayload.id
                                ? flowData.nodes.find((n) => n.id === nodePayload.id)
                                : undefined) ??
                              flowData.nodes.find((n) => n.name === nodePayload.name);
                            const safeRectHeight = Math.max(2, Number.isFinite(height) ? height : 2);
                            const safeRectWidth = Math.max(2, Number.isFinite(width) ? width : 12);
                            const fillColor = colors[org?.type ?? "university"];
                            return (
                              <g
                                onClick={() => setSelectedFlowNodeId(org?.id ?? null)}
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
                </HorizontalScrollRegion>
                <p className="mt-3 text-xs text-slate-500">{t.flowNote}</p>

                {activeSelectedFlowNode && (
                  <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-bold text-[#0c1117]">
                        {orgMap.get(activeSelectedFlowNode)?.name} ·{" "}
                        {activeCohort === "all"
                          ? t.allCohorts
                          : interpolate(t.cohort, { year: activeCohort })}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          setEgoOrgId(activeSelectedFlowNode);
                          setPipelineView("ego");
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                      >
                        {t.inspectInEgo}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                    {renderPeople(
                      flowPeople.filter((p) =>
                        p.memberships.some((m) => m.org === activeSelectedFlowNode),
                      ),
                    )}
                  </section>
                )}
              </>
            )}
          </>
        )}

        {/* TAB 2: INTERSECTION (SHARED ATHLETES WITH MULTILINGUAL SEARCHABLE COMBOBOXES) */}
        {mode === "intersection" && (
          <>
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <OrganizationCombobox
                  label={t.selectOrganization}
                  searchPlaceholder={t.searchOrganizations}
                  noMatchesText={t.noMatches}
                  organizations={organizations}
                  types={types}
                  value={activeLeft}
                  onChange={setLeft}
                />
              </div>
              <button
                type="button"
                title={t.swapOrganizations}
                aria-label={t.swapOrganizations}
                onClick={() => {
                  const prevLeft = activeLeft;
                  setLeft(activeRight);
                  setRight(prevLeft);
                }}
                className="mx-auto flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-[#0c1117]"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <div className="min-w-0 flex-1">
                <OrganizationCombobox
                  label={t.selectOrganization}
                  searchPlaceholder={t.searchOrganizations}
                  noMatchesText={t.noMatches}
                  organizations={organizations}
                  types={types}
                  value={activeRight}
                  onChange={setRight}
                />
              </div>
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

        {/* TAB 3: WEIGHTED ATHLETE PATH (SERVER API OVER ALL ~14K ATHLETES) */}
        {mode === "path" && (
          <>
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <AsyncPersonCombobox
                  locale={locale}
                  minOrg={organizationMinimum}
                  label={t.startPerson}
                  searchLabel={t.searchPeople}
                  noMatchesText={t.noMatches}
                  value={fromPerson}
                  onChange={setFromPerson}
                />
              </div>
              <button
                type="button"
                title={t.swapOrganizations}
                aria-label={t.swapOrganizations}
                onClick={() => {
                  const prev = fromPerson;
                  setFromPerson(toPerson);
                  setToPerson(prev);
                }}
                className="mx-auto flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-[#0c1117]"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <div className="min-w-0 flex-1">
                <AsyncPersonCombobox
                  locale={locale}
                  minOrg={organizationMinimum}
                  label={t.endPerson}
                  searchLabel={t.searchPeople}
                  noMatchesText={t.noMatches}
                  value={toPerson}
                  onChange={setToPerson}
                />
              </div>
            </div>

            <div className="my-6 rounded-2xl border border-slate-200 bg-white p-5 sm:my-8 sm:p-7">
              {pathLoading ? (
                <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.pathLoading}
                </div>
              ) : pathResult?.samePerson ? (
                <p className="py-4 text-sm text-slate-500">{t.pathSamePerson}</p>
              ) : pathResult?.found && pathResult.hops.length > 0 ? (
                <div className="flex flex-wrap items-center gap-3">
                  {pathResult.people.map((person, index) => {
                    const hop = pathResult.hops[index];
                    return (
                      <div key={person.id} className="flex flex-wrap items-center gap-3">
                        <Link
                          href={`/${locale}/players/${person.slug}`}
                          className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 transition hover:border-[#0c1117] hover:bg-white"
                        >
                          <div className="text-[0.65rem] font-bold uppercase tracking-[0.06em] text-slate-500">
                            {t.athlete}
                          </div>
                          <div className="mt-0.5 text-sm font-bold text-[#0c1117]">{person.name}</div>
                        </Link>
                        {hop ? (
                          <div className="flex items-center gap-2">
                            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                            <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-2xs">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[0.62rem] font-bold ${badgeTone[hop.orgType]}`}
                                >
                                  {types[hop.orgType]}
                                </span>
                                <Link
                                  href={`/${locale}/organizations/${hop.orgSlug}`}
                                  className="text-xs font-bold text-[#0c1117] hover:underline"
                                >
                                  {hop.orgName}
                                </Link>
                              </div>
                              <div className="mt-1.5">{renderRelationBadge(hop.relation)}</div>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-4 text-sm text-slate-500">{t.noPath}</p>
              )}
            </div>

            {pathResult?.found && pathResult.people.length > 0 && !pathResult.samePerson ? (
              <>
                <h2 className="font-semibold">{t.pathMemberships}</h2>
                <div className="divide-y divide-slate-200">
                  {pathResult.people.map((person) => (
                    <div key={person.id} className="py-3">
                      <Link
                        className="font-medium text-[#0c1117] hover:underline"
                        href={`/${locale}/players/${person.slug}`}
                      >
                        {person.name}
                        <ArrowRight className="ml-2 inline h-3 w-3" />
                      </Link>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        {person.memberships.map((m, idx) => {
                          const formatted = formatMembershipPeriod(m, t.present);
                          return (
                            <span key={`${m.orgId}-${idx}`}>
                              {m.orgName}
                              {formatted ? ` · ${formatted}` : ""}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : null}

            <p className="mt-5 text-xs text-slate-500">
              {t.pathWeightedNote} {t.pathNote}
            </p>
          </>
        )}

        <footer className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-400">
          {interpolate(t.scope, { count: organizationMinimum })}
        </footer>
      </div>
    </main>
  );
}

function OrganizationCombobox({
  label,
  searchPlaceholder,
  noMatchesText,
  allLabel,
  organizations,
  types,
  value,
  onChange,
}: {
  label: string;
  searchPlaceholder: string;
  noMatchesText: string;
  allLabel?: string;
  organizations: RelationsLabOrganization[];
  types: Record<RelationsLabOrgType, string>;
  value: string;
  onChange: (orgId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = organizations.find((org) => org.id === value) ?? null;

  const filtered = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return organizations.slice(0, 120);
    return organizations
      .filter((org) => matchesMultilingualQueryClient([org.searchText, org.name, org.nameJa], trimmed))
      .slice(0, 120);
  }, [organizations, query]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative min-w-0">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-sm text-[#0c1117] transition hover:border-slate-400"
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {selected ? (
            <>
              <span
                className={`shrink-0 rounded border px-1.5 py-0.5 text-[0.62rem] font-bold ${badgeTone[selected.type]}`}
              >
                {types[selected.type]}
              </span>
              <span className="truncate font-semibold">{selected.name}</span>
              <span className="stat-num shrink-0 font-mono text-xs text-slate-400">
                ({selected.count})
              </span>
            </>
          ) : (
            <span className="truncate text-slate-600">{allLabel ?? label}</span>
          )}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      </button>

      {open ? (
        <div className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <label className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-3">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              autoFocus
              aria-label={`${label}: ${searchPlaceholder}`}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setOpen(false);
                if (e.key === "Enter" && filtered.length > 0) {
                  e.preventDefault();
                  onChange(filtered[0].id);
                  setOpen(false);
                }
              }}
              className="w-full bg-transparent py-2.5 text-sm outline-none"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="cursor-pointer text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </label>

          <div role="listbox" aria-label={label} className="max-h-72 overflow-y-auto py-1">
            {allLabel && !query.trim() ? (
              <button
                type="button"
                role="option"
                aria-selected={!value}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className={`block w-full cursor-pointer px-3 py-2 text-left text-sm transition hover:bg-slate-100 ${
                  !value ? "bg-slate-100 font-bold text-[#0c1117]" : "text-slate-600"
                }`}
              >
                {allLabel}
              </button>
            ) : null}

            {filtered.length ? (
              filtered.map((org) => (
                <button
                  key={org.id}
                  type="button"
                  role="option"
                  aria-selected={org.id === value}
                  onClick={() => {
                    onChange(org.id);
                    setOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition hover:bg-slate-100 ${
                    org.id === value ? "bg-slate-100 font-bold text-[#0c1117]" : "text-slate-700"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[0.6rem] font-bold ${badgeTone[org.type]}`}
                    >
                      {types[org.type]}
                    </span>
                    <span className="truncate">{org.name}</span>
                  </span>
                  <span className="stat-num shrink-0 font-mono text-xs text-slate-400">
                    {org.count}
                  </span>
                </button>
              ))
            ) : (
              <p className="px-3 py-4 text-center text-xs text-slate-400">{noMatchesText}</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AsyncPersonCombobox({
  locale,
  minOrg,
  label,
  searchLabel,
  noMatchesText,
  value,
  onChange,
}: {
  locale: Locale;
  minOrg: number;
  label: string;
  searchLabel: string;
  noMatchesText: string;
  value: PathPersonPreview | null;
  onChange: (person: PathPersonPreview) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<PathPersonPreview[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams({
        locale,
        q: query.trim(),
        minOrg: String(minOrg),
        limit: "30",
      });
      fetch(`/api/relations-lab/people?${params.toString()}`, { signal: controller.signal })
        .then((res) => (res.ok ? (res.json() as Promise<{ people: PathPersonPreview[] }>) : null))
        .then((json) => {
          if (json?.people) setOptions(json.people);
        })
        .catch((error) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, query.trim() ? 140 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query, locale, minOrg]);

  return (
    <div ref={containerRef} className="relative min-w-0">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left text-sm text-[#0c1117] transition hover:border-slate-400"
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className="truncate font-semibold">{value?.name ?? label}</span>
          {value?.primaryOrgName ? (
            <span className="truncate text-xs text-slate-400">{value.primaryOrgName}</span>
          ) : null}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
      </button>

      {open ? (
        <div className="absolute z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <label className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-3">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              autoFocus
              aria-label={`${label}: ${searchLabel}`}
              placeholder={searchLabel}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setOpen(false);
                if (event.key === "Enter" && options.length > 0) {
                  event.preventDefault();
                  onChange(options[0]);
                  setOpen(false);
                }
              }}
              className="w-full bg-transparent py-2.5 text-sm outline-none"
            />
            {loading ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-slate-400" /> : null}
          </label>
          <div role="listbox" aria-label={label} className="max-h-72 overflow-y-auto py-1">
            {options.length ? (
              options.map((person) => (
                <button
                  type="button"
                  role="option"
                  aria-selected={person.id === value?.id}
                  key={person.id}
                  onClick={() => {
                    onChange(person);
                    setOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition hover:bg-slate-100 ${
                    person.id === value?.id ? "bg-slate-100 font-bold text-[#0c1117]" : "text-slate-700"
                  }`}
                >
                  <span className="truncate">{person.name}</span>
                  {person.primaryOrgName ? (
                    <span className="shrink-0 truncate text-xs text-slate-400">
                      {person.primaryOrgName}
                    </span>
                  ) : null}
                </button>
              ))
            ) : !loading ? (
              <p className="px-3 py-4 text-center text-xs text-slate-400">{noMatchesText}</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
