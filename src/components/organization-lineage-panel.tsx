"use client";

import { useState } from "react";
import Link from "@/components/app-link";
import { ArrowRight, ChevronDown, ExternalLink, GitBranch, Network } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import type { PipelineGroupData } from "@/lib/organization-analytics";

type OrganizationLineagePanelProps = {
  locale: Locale;
  organizationSlug: string;
  groups: PipelineGroupData[];
  relationsLabTitle: string;
};

type LineageCopy = {
  sectionTitle: string;
  expandHint: string;
  peopleCount: (n: number) => string;
  activeCount: (n: number) => string;
  activeBadge: string;
  viewOrgPage: string;
  viewIntersection: string;
  showMorePeople: (n: number) => string;
  showFewerPeople: string;
};

function getLineageCopy(locale: Locale): LineageCopy {
  switch (locale) {
    case "zh":
      return {
        sectionTitle: "系谱流向（来源 / 去向）",
        expandHint: "点击任意流向展开具体选手名单",
        peopleCount: (n) => `${n}人`,
        activeCount: (n) => `现役 ${n}人`,
        activeBadge: "现役",
        viewOrgPage: "查看组织主页",
        viewIntersection: "在关系实验室查看交集",
        showMorePeople: (n) => `展开其余 ${n} 人`,
        showFewerPeople: "收起名单",
      };
    case "zh-Hant":
      return {
        sectionTitle: "系譜流向（來源 / 去向）",
        expandHint: "點擊任意流向展開具體選手名單",
        peopleCount: (n) => `${n}人`,
        activeCount: (n) => `現役 ${n}人`,
        activeBadge: "現役",
        viewOrgPage: "查看組織主頁",
        viewIntersection: "在關係實驗室查看交集",
        showMorePeople: (n) => `展開其餘 ${n} 人`,
        showFewerPeople: "收合名單",
      };
    case "en":
      return {
        sectionTitle: "Lineage & Talent Pipeline",
        expandHint: "Click any bar to inspect shared athletes",
        peopleCount: (n) => `${n}`,
        activeCount: (n) => `${n} active`,
        activeBadge: "Active",
        viewOrgPage: "View team page",
        viewIntersection: "Open in Relations Lab",
        showMorePeople: (n) => `Show ${n} more`,
        showFewerPeople: "Show fewer",
      };
    case "ko":
      return {
        sectionTitle: "계보 및 진로 파이프라인",
        expandHint: "항목을 클릭하면 해당 선수 명단을 바로 확인할 수 있습니다",
        peopleCount: (n) => `${n}명`,
        activeCount: (n) => `현역 ${n}명`,
        activeBadge: "현역",
        viewOrgPage: "조직 페이지 보기",
        viewIntersection: "관계 연구소에서 교집합 보기",
        showMorePeople: (n) => `나머지 ${n}명 더 보기`,
        showFewerPeople: "접기",
      };
    case "ja":
    default:
      return {
        sectionTitle: "進路マップ・出身系譜",
        expandHint: "項目をクリックすると該当選手をその場で展開できます",
        peopleCount: (n) => `${n}人`,
        activeCount: (n) => `うち現役 ${n}人`,
        activeBadge: "現役",
        viewOrgPage: "組織ページを見る",
        viewIntersection: "関係ラボで詳しく見る",
        showMorePeople: (n) => `残り ${n}人を表示`,
        showFewerPeople: "折りたたむ",
      };
  }
}

const INITIAL_ATHLETES_PER_DRAWER = 12;

export function OrganizationLineagePanel({
  locale,
  organizationSlug,
  groups,
  relationsLabTitle,
}: OrganizationLineagePanelProps) {
  const copy = getLineageCopy(locale);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [showAllByKey, setShowAllByKey] = useState<Record<string, boolean>>({});

  if (groups.length === 0) {
    return null;
  }

  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0c1117]">{copy.sectionTitle}</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{copy.expandHint}</p>
        </div>
        <Link
          href={`/${locale}/relations-lab?tab=pipelines&view=ego&org=${encodeURIComponent(organizationSlug)}`}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
        >
          <Network className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{relationsLabTitle}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className={`mt-4 grid gap-6 ${groups.length > 1 ? "md:grid-cols-2" : ""}`}>
        {groups.map((group) => {
          const maxCount = Math.max(1, ...group.items.map((item) => item.count));
          return (
            <div key={`${group.direction}:${group.type}`} className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                {group.title}
              </h3>
              <div className="space-y-2.5">
                {group.items.map((item) => {
                  const rowKey = `${group.direction}:${group.type}:${item.orgId}`;
                  const isOpen = expandedKey === rowKey;
                  const widthPct = Math.max(10, Math.round((item.count / maxCount) * 100));
                  const showAll = Boolean(showAllByKey[rowKey]);
                  const visibleAthletes = showAll
                    ? item.athletes
                    : item.athletes.slice(0, INITIAL_ATHLETES_PER_DRAWER);
                  const hiddenCount = Math.max(0, item.athletes.length - visibleAthletes.length);

                  return (
                    <div
                      key={rowKey}
                      className={`overflow-hidden rounded-xl border transition ${
                        isOpen
                          ? "border-slate-300 bg-white shadow-2xs"
                          : "border-slate-200/75 bg-slate-50/50 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setExpandedKey(isOpen ? null : rowKey)}
                        className="group block w-full cursor-pointer px-3.5 py-2.5 text-left"
                      >
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="flex min-w-0 items-center gap-2 font-bold text-[#0c1117]">
                            <span
                              className="inline-block h-2.5 w-2.5 shrink-0 -skew-x-12 rounded-[1px]"
                              style={{ backgroundColor: item.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{item.name}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-2">
                            {group.direction === "downstream" && item.activeAtTargetCount > 0 ? (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[0.66rem] font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                                {copy.activeCount(item.activeAtTargetCount)}
                              </span>
                            ) : null}
                            <span className="stat-num font-mono text-xs font-bold text-slate-700">
                              {copy.peopleCount(item.count)}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                                isOpen ? "rotate-180 text-[#0c1117]" : "group-hover:text-slate-600"
                              }`}
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${widthPct}%`, backgroundColor: item.color }}
                          />
                        </div>
                      </button>

                      {isOpen ? (
                        <div className="border-t border-slate-100 bg-slate-50/45 px-3.5 py-3">
                          <div className="grid gap-1.5 sm:grid-cols-2">
                            {visibleAthletes.map((athlete) => (
                              <Link
                                key={athlete.id}
                                href={`/${locale}/players/${athlete.slug}`}
                                data-analytics-event="player_profile_view"
                                data-analytics-link-type="organization_pipeline_player"
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5 text-xs transition hover:border-[#0c1117]"
                              >
                                <span className="flex min-w-0 items-center gap-1.5">
                                  <span className="truncate font-bold text-[#0c1117]">{athlete.name}</span>
                                  {athlete.isActiveAtTarget ? (
                                    <span className="shrink-0 rounded bg-emerald-50 px-1 py-0.2 text-[0.62rem] font-bold text-emerald-700">
                                      {copy.activeBadge}
                                    </span>
                                  ) : null}
                                </span>
                                <span className="stat-num shrink-0 font-mono text-[0.68rem] text-slate-500">
                                  {athlete.pbLabel ?? athlete.periodAtTarget}
                                </span>
                              </Link>
                            ))}
                          </div>

                          {hiddenCount > 0 || showAll ? (
                            <div className="mt-2.5 flex justify-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setShowAllByKey((prev) => ({ ...prev, [rowKey]: !showAll }))
                                }
                                className="cursor-pointer text-[0.7rem] font-semibold text-slate-600 underline-offset-4 hover:text-[#0c1117] hover:underline"
                              >
                                {showAll ? copy.showFewerPeople : copy.showMorePeople(hiddenCount)}
                              </button>
                            </div>
                          ) : null}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-xs">
                            <Link
                              href={`/${locale}/organizations/${item.slug}`}
                              className="inline-flex items-center gap-1 font-bold text-[#0c1117] hover:underline"
                            >
                              <span>{copy.viewOrgPage}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </Link>
                            <Link
                              href={item.relationsLabHref}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#0c1117] hover:underline"
                            >
                              <Network className="h-3 w-3" aria-hidden="true" />
                              <span>{copy.viewIntersection}</span>
                            </Link>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
