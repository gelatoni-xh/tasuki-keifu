"use client";

import { useState } from "react";
import Link from "@/components/app-link";
import { Search, Users } from "lucide-react";

export type OrganizationMemberItem = {
  id: string;
  slug: string;
  name: string;
  searchText: string;
  roleLabel: string;
  period: string;
  linkType: string;
};

type MemberTabKey = "current" | "former" | "unknown";

type OrganizationMembersPanelProps = {
  locale: string;
  tabs: Array<{
    key: MemberTabKey;
    label: string;
    items: OrganizationMemberItem[];
  }>;
  searchPlaceholder: string;
  emptyText: string;
  noMatchText: string;
  showAllLabelTemplate: string;
  showLessLabel: string;
};

const INITIAL_VISIBLE_COUNT = 36;

export function OrganizationMembersPanel({
  locale,
  tabs,
  searchPlaceholder,
  emptyText,
  noMatchText,
  showAllLabelTemplate,
  showLessLabel,
}: OrganizationMembersPanelProps) {
  const defaultTab = tabs.find((tab) => tab.items.length > 0)?.key ?? tabs[0]?.key ?? "current";
  const [activeTab, setActiveTab] = useState<MemberTabKey>(defaultTab);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleTabs = tabs.filter((tab) => tab.key !== "unknown" || tab.items.length > 0);
  const activeTabData = visibleTabs.find((tab) => tab.key === activeTab) ?? visibleTabs[0];

  const sourceItems = activeTabData?.items ?? [];
  const filteredItems = normalizedQuery
    ? sourceItems.filter((item) => item.searchText.includes(normalizedQuery))
    : sourceItems;

  const displayedItems =
    expanded || normalizedQuery ? filteredItems : filteredItems.slice(0, INITIAL_VISIBLE_COUNT);
  const totalMembers = tabs.reduce((sum, tab) => sum + tab.items.length, 0);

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
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? "bg-[#0c1117] text-white shadow-2xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                }`}
              >
                <span>{tab.label}</span>
                <span className={`stat-num font-mono text-[0.7rem] ${isActive ? "text-slate-300" : "text-slate-400"}`}>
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

      {filteredItems.length > 0 ? (
        <>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {displayedItems.map((member) => (
              <Link
                key={member.id}
                href={`/${locale}/players/${member.slug}`}
                data-analytics-event="player_profile_view"
                data-analytics-link-type={member.linkType}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/50 px-3.5 py-2.5 text-sm transition hover:border-[#0c1117] hover:bg-white"
              >
                <span className="truncate font-bold text-[#0c1117]">{member.name}</span>
                <span className="stat-num shrink-0 font-mono text-[0.7rem] text-slate-500">{member.period}</span>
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
                {expanded ? showLessLabel : showAllLabelTemplate.replace("{count}", String(filteredItems.length))}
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
