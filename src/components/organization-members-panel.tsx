"use client";

import { useState } from "react";
import Link from "@/components/app-link";
import { Award, Search, Trophy, Users } from "lucide-react";
import { RankBadge } from "@/components/rank-badge";
import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";
import type { Locale } from "@/lib/i18n";
import type {
  OrganizationMemberGroup,
  OrganizationMemberItem,
  RosterCopy,
} from "@/lib/organization-roster";

export type { OrganizationMemberGroup, OrganizationMemberItem };

type MemberTabKey = "current" | "former" | "unknown";
type SortMode = "grouped" | "featured" | "m10000" | "m5000" | "half_marathon" | "marathon";

type OrganizationMemberTab = {
  key: MemberTabKey;
  label: string;
  items: OrganizationMemberItem[];
  groups?: OrganizationMemberGroup[];
  showGroupFilter?: boolean;
  initialVisibleGroupCount?: number;
};

type OrganizationMembersPanelProps = {
  locale: Locale;
  tabs: OrganizationMemberTab[];
  accentColor?: string;
  accentTint?: string;
  searchPlaceholder: string;
  emptyText: string;
  noMatchText: string;
  showAllLabelTemplate: string;
  showLessLabel: string;
  rosterCopy: RosterCopy;
};

const INITIAL_VISIBLE_COUNT = 36;
const INITIAL_RANKED_VISIBLE_COUNT = 25;

type PanelExtraCopy = {
  sortGrouped: string;
  sortFeatured: string;
  sort10k: string;
  sort5k: string;
  sortHalf: string;
  sortMarathon: string;
  pbFootnote: string;
  legWinnerBadge: string;
  fromPrefix: string;
};

function getPanelExtraCopy(locale: Locale): PanelExtraCopy {
  switch (locale) {
    case "zh":
      return {
        sortGrouped: "学年 / 届次",
        sortFeatured: "注目度",
        sort10k: "10000m",
        sort5k: "5000m",
        sortHalf: "半马",
        sortMarathon: "全马",
        pbFootnote: "※ 按选手个人最好成绩（生涯 PB）排序",
        legWinnerBadge: "区间赏",
        fromPrefix: "出身",
      };
    case "zh-Hant":
      return {
        sortGrouped: "學年 / 屆次",
        sortFeatured: "注目度",
        sort10k: "10000m",
        sort5k: "5000m",
        sortHalf: "半馬",
        sortMarathon: "全馬",
        pbFootnote: "※ 按選手個人最佳成績（生涯 PB）排序",
        legWinnerBadge: "區間賞",
        fromPrefix: "出身",
      };
    case "en":
      return {
        sortGrouped: "Roster",
        sortFeatured: "Notable",
        sort10k: "10000m",
        sort5k: "5000m",
        sortHalf: "Half",
        sortMarathon: "Marathon",
        pbFootnote: "* Sorted by each athlete's career personal best (PB)",
        legWinnerBadge: "Stage Win",
        fromPrefix: "From",
      };
    case "ko":
      return {
        sortGrouped: "학년・기수",
        sortFeatured: "주목순",
        sort10k: "10000m",
        sort5k: "5000m",
        sortHalf: "하프",
        sortMarathon: "마라톤",
        pbFootnote: "※ 각 선수의 개인 최고 기록(생애 PB) 기준 정렬",
        legWinnerBadge: "구간상",
        fromPrefix: "출신",
      };
    case "ja":
    default:
      return {
        sortGrouped: "学年・世代",
        sortFeatured: "注目順",
        sort10k: "10000m",
        sort5k: "5000m",
        sortHalf: "ハーフ",
        sortMarathon: "マラソン",
        pbFootnote: "※ 各選手の自己ベスト（生涯PB）基準の並び替えです",
        legWinnerBadge: "区間賞",
        fromPrefix: "出身",
      };
  }
}

function MemberCard({
  member,
  locale,
  isCompactSchoolGroup,
  extraCopy,
}: {
  member: OrganizationMemberItem;
  locale: string;
  isCompactSchoolGroup: boolean;
  extraCopy: PanelExtraCopy;
}) {
  const secondaryMeta = !isCompactSchoolGroup
    ? member.badge
      ? member.period
        ? `${member.badge} · ${member.period}`
        : member.badge
      : member.period
    : undefined;

  return (
    <div className="flex flex-col justify-between gap-1.5 rounded-xl border border-slate-200/75 bg-slate-50/55 px-3.5 py-2.5 text-sm transition hover:border-[#0c1117] hover:bg-white">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/${locale}/players/${member.slug}`}
          data-analytics-event="player_profile_view"
          data-analytics-link-type={member.linkType}
          className="flex min-w-0 items-center gap-1.5 font-bold text-[#0c1117] hover:underline"
        >
          <span className="truncate">{member.name}</span>
          {!isCompactSchoolGroup && member.gradeOrCohortLabel ? (
            <span
              title={member.gradeOrCohortTitle}
              className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[0.65rem] font-semibold text-slate-600"
            >
              {member.gradeOrCohortLabel}
            </span>
          ) : null}
          {member.hasLegAward ? (
            <span
              title={extraCopy.legWinnerBadge}
              className="inline-flex shrink-0 items-center rounded bg-amber-100/90 px-1 py-0.5 text-[0.6rem] font-bold text-amber-800"
            >
              <Award className="h-2.5 w-2.5" aria-hidden="true" />
            </span>
          ) : null}
        </Link>
        {member.primaryPbLabel ? (
          <span className="stat-num shrink-0 font-mono text-[0.69rem] font-semibold text-slate-600">
            {member.primaryPbLabel}
          </span>
        ) : secondaryMeta ? (
          <span className="stat-num shrink-0 font-mono text-[0.69rem] text-slate-500">
            {secondaryMeta}
          </span>
        ) : null}
      </div>

      {member.relatedOrg || (member.primaryPbLabel && secondaryMeta) ? (
        <div className="flex items-center justify-between gap-2 text-[0.7rem] text-slate-500">
          {member.relatedOrg ? (
            <Link
              href={`/${locale}/organizations/${member.relatedOrg.slug}`}
              className="inline-flex min-w-0 items-center gap-1 truncate font-medium text-slate-600 transition hover:text-[#0c1117] hover:underline"
            >
              <span
                className="inline-block h-1.5 w-1.5 shrink-0 -skew-x-12 rounded-[1px]"
                style={{ backgroundColor: member.relatedOrg.color }}
                aria-hidden="true"
              />
              <span className="truncate">
                {member.relatedOrg.direction === "to"
                  ? `→ ${member.relatedOrg.name}`
                  : member.relatedOrg.name}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {member.primaryPbLabel && secondaryMeta ? (
            <span className="stat-num shrink-0 font-mono text-[0.66rem] text-slate-400">
              {secondaryMeta}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function OrganizationMembersPanel({
  locale,
  tabs,
  accentColor = "#0c1117",
  accentTint = "#f1f5f9",
  searchPlaceholder,
  emptyText,
  noMatchText,
  showAllLabelTemplate,
  showLessLabel,
  rosterCopy,
}: OrganizationMembersPanelProps) {
  const extraCopy = getPanelExtraCopy(locale);
  const defaultTab = tabs.find((tab) => tab.items.length > 0)?.key ?? tabs[0]?.key ?? "current";
  const [activeTab, setActiveTab] = useState<MemberTabKey>(defaultTab);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [selectedGroupKey, setSelectedGroupKey] = useState<string>("all");
  const [sortMode, setSortMode] = useState<SortMode>("grouped");

  const normalizedQuery = query.trim().toLowerCase();
  const visibleTabs = tabs.filter((tab) => tab.key !== "unknown" || tab.items.length > 0);
  const activeTabData = visibleTabs.find((tab) => tab.key === activeTab) ?? visibleTabs[0];

  const sourceItems = activeTabData?.items ?? [];
  const sourceGroups = activeTabData?.groups;
  const isGrouped = Boolean(sourceGroups && sourceGroups.length > 0);
  const totalMembers = tabs.reduce((sum, tab) => sum + tab.items.length, 0);

  // Determine which PB sort options have enough athletes (>= 3) in the active tab
  const pbCounts = { m10000: 0, m5000: 0, half_marathon: 0, marathon: 0 };
  for (const item of sourceItems) {
    if (item.pbs?.m10000) pbCounts.m10000 += 1;
    if (item.pbs?.m5000) pbCounts.m5000 += 1;
    if (item.pbs?.half_marathon) pbCounts.half_marathon += 1;
    if (item.pbs?.marathon) pbCounts.marathon += 1;
  }

  const availableSortModes: Array<{ key: SortMode; label: string }> = [];
  if (isGrouped) {
    availableSortModes.push({ key: "grouped", label: extraCopy.sortGrouped });
  }
  if (sourceItems.length >= 6) {
    availableSortModes.push({ key: "featured", label: extraCopy.sortFeatured });
  }
  if (pbCounts.m10000 >= 3) availableSortModes.push({ key: "m10000", label: extraCopy.sort10k });
  if (pbCounts.m5000 >= 3) availableSortModes.push({ key: "m5000", label: extraCopy.sort5k });
  if (pbCounts.half_marathon >= 3) availableSortModes.push({ key: "half_marathon", label: extraCopy.sortHalf });
  if (pbCounts.marathon >= 3) availableSortModes.push({ key: "marathon", label: extraCopy.sortMarathon });

  const effectiveSortMode: SortMode =
    availableSortModes.some((m) => m.key === sortMode)
      ? sortMode
      : isGrouped
        ? "grouped"
        : "featured";

  const filteredItems = normalizedQuery
    ? sourceItems.filter((item) => matchesMultilingualQueryClient([item.searchText, item.name], query))
    : sourceItems;

  // Build ranked list when in PB / featured flat mode
  const rankedItems: OrganizationMemberItem[] =
    effectiveSortMode === "grouped"
      ? []
      : effectiveSortMode === "featured"
        ? [...filteredItems].sort(
            (a, b) => (b.directoryScore ?? 0) - (a.directoryScore ?? 0) || a.name.localeCompare(b.name, "ja"),
          )
        : filteredItems
            .filter((item) => item.pbs?.[effectiveSortMode]?.ms != null)
            .sort((a, b) => a.pbs![effectiveSortMode]!.ms - b.pbs![effectiveSortMode]!.ms);

  const filteredGroups = sourceGroups
    ? sourceGroups
        .map((group) => ({
          ...group,
          items: normalizedQuery
            ? group.items.filter((item) => matchesMultilingualQueryClient([item.searchText, item.name], query))
            : group.items,
        }))
        .filter((group) => group.items.length > 0)
    : [];

  const activeGroupKey =
    selectedGroupKey !== "all" && filteredGroups.some((g) => g.key === selectedGroupKey)
      ? selectedGroupKey
      : "all";

  const scopedGroups =
    !normalizedQuery && activeGroupKey !== "all"
      ? filteredGroups.filter((group) => group.key === activeGroupKey)
      : filteredGroups;

  const groupLimit = activeTabData?.initialVisibleGroupCount;
  const shouldFoldGroups =
    Boolean(groupLimit) &&
    !expanded &&
    !normalizedQuery &&
    activeGroupKey === "all" &&
    scopedGroups.length > (groupLimit ?? 0);

  const displayedGroups = shouldFoldGroups ? scopedGroups.slice(0, groupLimit) : scopedGroups;
  const hiddenGroups = shouldFoldGroups ? scopedGroups.slice(groupLimit) : [];
  const hiddenGroupPeopleCount = hiddenGroups.reduce((sum, g) => sum + g.items.length, 0);

  const displayedFlatItems =
    expanded || normalizedQuery ? filteredItems : filteredItems.slice(0, INITIAL_VISIBLE_COUNT);

  const displayedRankedItems =
    expanded || normalizedQuery ? rankedItems : rankedItems.slice(0, INITIAL_RANKED_VISIBLE_COUNT);

  const showFilterStrip =
    effectiveSortMode === "grouped" &&
    isGrouped &&
    Boolean(activeTabData?.showGroupFilter) &&
    (sourceGroups?.length ?? 0) >= 2 &&
    !normalizedQuery;

  const showSortBar = availableSortModes.length >= 2;
  const isPbSort =
    effectiveSortMode === "m10000" ||
    effectiveSortMode === "m5000" ||
    effectiveSortMode === "half_marathon" ||
    effectiveSortMode === "marathon";

  return (
    <section className="panel">
      <div className="flex flex-col gap-4 border-b border-black/8 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Users className="mr-1 h-4 w-4 text-slate-600" aria-hidden="true" />
          {visibleTabs.map((tab) => {
            const isActive = tab.key === activeTabData?.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setExpanded(false);
                  setSelectedGroupKey("all");
                  setSortMode("grouped");
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? "bg-[#0c1117] text-white shadow-2xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`stat-num font-mono text-[0.7rem] ${isActive ? "text-slate-300" : "text-slate-400"}`}
                >
                  {tab.items.length}
                </span>
              </button>
            );
          })}
        </div>

        {totalMembers > 0 ? (
          <div className="flex items-center gap-2 rounded-[0.65rem] border border-[#dbe2ea] bg-[#f8fafc] px-3 py-1.5 focus-within:border-[#0c1117] focus-within:bg-white lg:w-64">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-xs text-[#0c1117] outline-none placeholder:text-slate-400"
            />
          </div>
        ) : null}
      </div>

      {/* Sort & View Strip (Roster vs Notable vs PB Leaderboard) */}
      {showSortBar ? (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {availableSortModes.map((mode) => {
              const isSelected = effectiveSortMode === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  onClick={() => {
                    setSortMode(mode.key);
                    setExpanded(false);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    isSelected
                      ? "border-[#0c1117] bg-[#0c1117] text-white"
                      : "border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:text-[#0c1117]"
                  }`}
                >
                  {mode.key !== "grouped" && mode.key !== "featured" ? (
                    <Trophy className="h-3 w-3 opacity-75" aria-hidden="true" />
                  ) : null}
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
          {isPbSort ? (
            <span className="text-[0.7rem] text-slate-400">{extraCopy.pbFootnote}</span>
          ) : null}
        </div>
      ) : null}

      {showFilterStrip && sourceGroups ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedGroupKey("all")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              activeGroupKey === "all"
                ? "bg-slate-900 text-white"
                : "border border-slate-200/90 bg-white text-slate-600 hover:border-slate-300 hover:text-[#0c1117]"
            }`}
          >
            <span>{rosterCopy.allGradesLabel}</span>
            <span
              className={`stat-num font-mono text-[0.68rem] ${
                activeGroupKey === "all" ? "text-slate-300" : "text-slate-400"
              }`}
            >
              {sourceItems.length}
            </span>
          </button>
          {sourceGroups.map((group) => {
            const isSelected = activeGroupKey === group.key;
            return (
              <button
                key={group.key}
                type="button"
                onClick={() => setSelectedGroupKey(isSelected ? "all" : group.key)}
                style={
                  isSelected && group.kind === "grade"
                    ? { backgroundColor: accentTint, borderColor: accentColor, color: accentColor }
                    : undefined
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  isSelected
                    ? group.kind === "grade"
                      ? ""
                      : "border-[#0c1117] bg-[#0c1117] text-white"
                    : "border-slate-200/90 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                }`}
              >
                <span>{group.shortLabel ?? group.label}</span>
                <span
                  className={`stat-num font-mono text-[0.68rem] ${
                    isSelected
                      ? group.kind === "grade"
                        ? "opacity-80"
                        : "text-slate-300"
                      : "text-slate-400"
                  }`}
                >
                  {group.items.length}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Ranked Mode (PB Leaderboard / Featured) */}
      {effectiveSortMode !== "grouped" && (isPbSort || isGrouped) ? (
        displayedRankedItems.length > 0 ? (
          <>
            <div className="mt-4 divide-y divide-black/6 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
              {displayedRankedItems.map((member, index) => {
                const rank = index + 1;
                const displayMark = isPbSort
                  ? member.pbs?.[effectiveSortMode]?.mark
                  : member.primaryPbLabel;

                return (
                  <div
                    key={member.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-sm transition hover:bg-slate-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <RankBadge rank={rank} variant="circle" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/${locale}/players/${member.slug}`}
                            data-analytics-event="player_profile_view"
                            data-analytics-link-type={member.linkType}
                            className="truncate font-bold text-[#0c1117] hover:underline"
                          >
                            {member.name}
                          </Link>
                          {member.gradeOrCohortLabel ? (
                            <span
                              title={member.gradeOrCohortTitle}
                              className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[0.66rem] font-semibold text-slate-600"
                            >
                              {member.gradeOrCohortLabel}
                            </span>
                          ) : null}
                          {member.hasLegAward ? (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-100/90 px-1.5 py-0.5 text-[0.62rem] font-bold text-amber-800">
                              <Award className="h-2.5 w-2.5" aria-hidden="true" />
                              {extraCopy.legWinnerBadge}
                            </span>
                          ) : null}
                        </div>
                        {member.relatedOrg ? (
                          <Link
                            href={`/${locale}/organizations/${member.relatedOrg.slug}`}
                            className="mt-0.5 inline-flex items-center gap-1 text-[0.7rem] font-medium text-slate-500 hover:text-[#0c1117] hover:underline"
                          >
                            <span
                              className="inline-block h-1.5 w-1.5 shrink-0 -skew-x-12 rounded-[1px]"
                              style={{ backgroundColor: member.relatedOrg.color }}
                              aria-hidden="true"
                            />
                            <span>
                              {member.relatedOrg.direction === "to"
                                ? `→ ${member.relatedOrg.name}`
                                : member.relatedOrg.name}
                            </span>
                          </Link>
                        ) : null}
                      </div>
                    </div>

                    <span className="stat-num shrink-0 font-mono text-sm font-extrabold text-[#0c1117]">
                      {displayMark ?? member.period}
                    </span>
                  </div>
                );
              })}
            </div>

            {!normalizedQuery && rankedItems.length > INITIAL_RANKED_VISIBLE_COUNT ? (
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={() => setExpanded((value) => !value)}
                  className="inline-flex cursor-pointer items-center rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                >
                  {expanded
                    ? showLessLabel
                    : showAllLabelTemplate.replace("{count}", String(rankedItems.length))}
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <p className="mt-4 text-sm text-slate-600">{normalizedQuery ? noMatchText : emptyText}</p>
        )
      ) : isGrouped ? (
        displayedGroups.length > 0 ? (
          <>
            <div className="mt-5 space-y-6">
              {displayedGroups.map((group) => {
                const isCompactSchoolGroup = group.kind === "grade" || group.kind === "cohort";
                const barColor =
                  group.kind === "grade"
                    ? accentColor
                    : group.kind === "cohort"
                      ? "#475569"
                      : "#94a3b8";

                return (
                  <div key={group.key}>
                    <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-block h-4 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: barColor }}
                          aria-hidden="true"
                        />
                        <h3 className="text-sm font-extrabold tracking-tight text-[#0c1117]">
                          {group.label}
                        </h3>
                        {group.sublabel ? (
                          <span className="font-mono text-[0.7rem] text-slate-400">
                            {group.sublabel}
                          </span>
                        ) : null}
                        {group.statsSummary ? (
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.68rem] font-semibold text-slate-600">
                            {group.statsSummary}
                          </span>
                        ) : null}
                      </div>
                      <span className="stat-num shrink-0 font-mono text-xs font-semibold text-slate-500">
                        {rosterCopy.peopleCountTemplate.replace("{count}", String(group.items.length))}
                      </span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {group.items.map((member) => (
                        <MemberCard
                          key={member.id}
                          member={member}
                          locale={locale}
                          isCompactSchoolGroup={isCompactSchoolGroup}
                          extraCopy={extraCopy}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {groupLimit && !normalizedQuery && activeGroupKey === "all" && scopedGroups.length > groupLimit ? (
              <div className="mt-5 flex justify-center">
                <button
                  type="button"
                  onClick={() => setExpanded((value) => !value)}
                  className="inline-flex cursor-pointer items-center rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                >
                  {expanded
                    ? rosterCopy.showFewerCohortsLabel
                    : rosterCopy.showMoreCohortsTemplate
                        .replace("{groups}", String(hiddenGroups.length))
                        .replace("{people}", String(hiddenGroupPeopleCount))}
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <p className="mt-4 text-sm text-slate-600">{normalizedQuery ? noMatchText : emptyText}</p>
        )
      ) : filteredItems.length > 0 ? (
        <>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {displayedFlatItems.map((member) => (
              <MemberCard
                key={member.id}
                member={member}
                locale={locale}
                isCompactSchoolGroup={false}
                extraCopy={extraCopy}
              />
            ))}
          </div>

          {!normalizedQuery && filteredItems.length > INITIAL_VISIBLE_COUNT ? (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className="inline-flex cursor-pointer items-center rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
              >
                {expanded
                  ? showLessLabel
                  : showAllLabelTemplate.replace("{count}", String(filteredItems.length))}
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <p className="mt-4 text-sm text-slate-600">{normalizedQuery ? noMatchText : emptyText}</p>
      )}
    </section>
  );
}
