"use client";

import { useState } from "react";
import Link from "@/components/app-link";
import { Search, Users } from "lucide-react";
import { matchesMultilingualQueryClient } from "@/lib/multilingual-search-client";
import type {
  OrganizationMemberGroup,
  OrganizationMemberItem,
  RosterCopy,
} from "@/lib/organization-roster";

export type { OrganizationMemberGroup, OrganizationMemberItem };

type MemberTabKey = "current" | "former" | "unknown";

type OrganizationMemberTab = {
  key: MemberTabKey;
  label: string;
  items: OrganizationMemberItem[];
  groups?: OrganizationMemberGroup[];
  showGroupFilter?: boolean;
  initialVisibleGroupCount?: number;
};

type OrganizationMembersPanelProps = {
  locale: string;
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
  const defaultTab = tabs.find((tab) => tab.items.length > 0)?.key ?? tabs[0]?.key ?? "current";
  const [activeTab, setActiveTab] = useState<MemberTabKey>(defaultTab);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [selectedGroupKey, setSelectedGroupKey] = useState<string>("all");

  const normalizedQuery = query.trim().toLowerCase();
  const visibleTabs = tabs.filter((tab) => tab.key !== "unknown" || tab.items.length > 0);
  const activeTabData = visibleTabs.find((tab) => tab.key === activeTab) ?? visibleTabs[0];

  const sourceItems = activeTabData?.items ?? [];
  const sourceGroups = activeTabData?.groups;
  const isGrouped = Boolean(sourceGroups && sourceGroups.length > 0);
  const totalMembers = tabs.reduce((sum, tab) => sum + tab.items.length, 0);

  const filteredItems = normalizedQuery
    ? sourceItems.filter((item) => matchesMultilingualQueryClient([item.searchText, item.name], query))
    : sourceItems;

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

  const displayedGroups = shouldFoldGroups
    ? scopedGroups.slice(0, groupLimit)
    : scopedGroups;

  const hiddenGroups = shouldFoldGroups ? scopedGroups.slice(groupLimit) : [];
  const hiddenGroupPeopleCount = hiddenGroups.reduce((sum, g) => sum + g.items.length, 0);

  const displayedFlatItems =
    expanded || normalizedQuery ? filteredItems : filteredItems.slice(0, INITIAL_VISIBLE_COUNT);

  const showFilterStrip =
    isGrouped &&
    Boolean(activeTabData?.showGroupFilter) &&
    (sourceGroups?.length ?? 0) >= 2 &&
    !normalizedQuery;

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

      {showFilterStrip && sourceGroups ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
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

      {isGrouped ? (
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
                    <div className="mb-2.5 flex items-baseline justify-between gap-2">
                      <div className="flex items-center gap-2">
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
                      </div>
                      <span className="stat-num shrink-0 font-mono text-xs font-semibold text-slate-500">
                        {rosterCopy.peopleCountTemplate.replace("{count}", String(group.items.length))}
                      </span>
                    </div>

                    <div
                      className={
                        isCompactSchoolGroup
                          ? "grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
                          : "grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
                      }
                    >
                      {group.items.map((member) => (
                        <Link
                          key={member.id}
                          href={`/${locale}/players/${member.slug}`}
                          data-analytics-event="player_profile_view"
                          data-analytics-link-type={member.linkType}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/75 bg-slate-50/55 px-3.5 py-2.5 text-sm transition hover:border-[#0c1117] hover:bg-white"
                        >
                          <span className="truncate font-bold text-[#0c1117]">{member.name}</span>
                          {!isCompactSchoolGroup ? (
                            <span className="stat-num shrink-0 font-mono text-[0.7rem] text-slate-500">
                              {member.badge
                                ? member.period
                                  ? `${member.badge} · ${member.period}`
                                  : member.badge
                                : member.period}
                            </span>
                          ) : null}
                        </Link>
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
              <Link
                key={member.id}
                href={`/${locale}/players/${member.slug}`}
                data-analytics-event="player_profile_view"
                data-analytics-link-type={member.linkType}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/50 px-3.5 py-2.5 text-sm transition hover:border-[#0c1117] hover:bg-white"
              >
                <span className="truncate font-bold text-[#0c1117]">{member.name}</span>
                <span className="stat-num shrink-0 font-mono text-[0.7rem] text-slate-500">
                  {member.period}
                </span>
              </Link>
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
