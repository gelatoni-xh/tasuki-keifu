import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, Search, X } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { PaginationBar } from "@/components/pagination-bar";
import { CompetitionCascadingSelector } from "@/components/competition-cascading-selector";
import { CompetitionYearSelect } from "@/components/competition-year-select";
import { prisma } from "@/lib/prisma";
import { formatCompetitionDate } from "@/lib/competition-display";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import {
  COMPETITION_CATEGORY_KEYS,
  getCompetitionCategory,
  isCompetitionCategoryKey,
  matchesCompetitionCategory,
  publicCompetitionTypes,
  type CompetitionCategoryKey,
} from "@/lib/public-competitions";
import { buildLocalizedUrl } from "@/lib/site";
import { buildDirectoryMetadata, getDirectoryPage } from "@/lib/directory-metadata";
import { localizeCompetitionEditionName, localizeCompetitionName } from "@/lib/entity-localization";
import { matchesMultilingualQuery } from "@/lib/multilingual-search";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { NON_ENTRY_RACE_WHERE } from "@/lib/entry-races";
import { getCachedValue } from "@/lib/server-cache";

type CompetitionsPageProps = {
  params: Promise<{
    locale: string;
  }>;
  searchParams: Promise<{
    q?: string;
    category?: string;
    competition?: string;
    year?: string;
    page?: string;
  }>;
};

const COMPS_DIR_METADATA: Record<
  import("@/lib/i18n").Locale,
  { title: string; description: string; keywords: string[] }
> = {
  ja: {
    title: "駅伝大会一覧 | 年度・結果・出場選手検索",
    description: "大会名、年度、開催回から駅伝大会を探せる一覧ページです。各大会の結果、出場選手、区間情報、開催日の確認入口として使えます。",
    keywords: ["駅伝大会一覧", "駅伝結果", "大会検索", "大会名検索", "年度別大会", "出場選手", "大会記録"],
  },
  zh: {
    title: "日本驿传赛事一览 | 箱根・出云・全日本大学・全国高中驿传成绩",
    description: "按赛事名称、年份与届次查询箱根驿传、出云驿传、全日本大学驿传、全国高中驿传与新年实业团驿传历届成绩与区间记录。",
    keywords: ["箱根驿传成绩", "出云驿传", "全日本大学驿传", "全国高中驿传", "新年驿传"],
  },
  "zh-Hant": {
    title: "日本驛傳賽事一覽 | 箱根・出雲・全日本大學・全國高中驛傳成績",
    description: "依賽事名稱、年份與屆次查詢箱根驛傳、出雲驛傳、全日本大學驛傳、全國高中驛傳與新年實業團驛傳歷屆成績與區間記錄。",
    keywords: ["箱根驛傳成績", "出雲驛傳", "全日本大學驛傳", "全國高中驛傳", "新年驛傳"],
  },
  ko: {
    title: "일본 역전 대회 목록 | 하코네・이즈모・전일본 대학・전국 고교 역전 결과",
    description: "하코네 역전, 이즈모 역전, 전일본 대학 역전, 전국 고교 역전, 뉴이어 역전의 연도별 대회 결과와 구간 기록을 확인하세요.",
    keywords: ["하코네 역전 결과", "이즈모 역전", "전일본 대학 역전", "전국 고교 역전", "뉴이어 역전"],
  },
  en: {
    title: "Japanese Ekiden Competitions | Hakone, Izumo & All-Japan Results",
    description: "Browse official results, team standings, and leg-by-leg splits for the Hakone Ekiden, Izumo Ekiden, All-Japan University Ekiden, National High School Ekiden, and New Year Ekiden.",
    keywords: ["Hakone Ekiden results", "Izumo Ekiden results", "All-Japan University Ekiden", "New Year Ekiden"],
  },
};

const CATEGORY_BADGE_STYLES: Record<CompetitionCategoryKey, string> = {
  university_ekiden: "border-emerald-200/80 bg-emerald-50 text-emerald-800",
  corporate_ekiden: "border-rose-200/80 bg-rose-50 text-rose-800",
  school_mixed_ekiden: "border-amber-200/80 bg-amber-50 text-amber-800",
  international: "border-indigo-200/80 bg-indigo-50 text-indigo-800",
  track_championship: "border-violet-200/80 bg-violet-50 text-violet-800",
  track_invitational: "border-teal-200/80 bg-teal-50 text-teal-800",
  track_time_trial: "border-slate-200/90 bg-slate-100/90 text-slate-600",
  marathon: "border-sky-200/80 bg-sky-50 text-sky-800",
  road_race: "border-cyan-200/80 bg-cyan-50 text-cyan-800",
};

const CATEGORY_DOT_STYLES: Record<CompetitionCategoryKey, string> = {
  university_ekiden: "bg-emerald-500",
  corporate_ekiden: "bg-rose-500",
  school_mixed_ekiden: "bg-amber-500",
  international: "bg-indigo-500",
  track_championship: "bg-violet-500",
  track_invitational: "bg-teal-500",
  track_time_trial: "bg-slate-400",
  marathon: "bg-sky-500",
  road_race: "bg-cyan-500",
};

export async function generateMetadata({
  params,
  searchParams,
}: Pick<CompetitionsPageProps, "params" | "searchParams">): Promise<Metadata> {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const copy = COMPS_DIR_METADATA[localeParam];
  const queryParams = await searchParams;
  return buildDirectoryMetadata({
    title: copy.title,
    description: copy.description,
    path: "/competitions",
    locale: localeParam,
    keywords: copy.keywords,
    page: queryParams.page,
    hasFilters: Boolean(queryParams.q || queryParams.category || queryParams.competition || queryParams.year),
  });
}

const pageSize = 20;
const COMPETITIONS_LIST_CACHE_TTL_MS = 1000 * 60 * 5;

function parseYearParam(value: string | undefined): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\d{4}$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return parsed >= 1900 && parsed <= 2100 ? parsed : null;
}

function buildCompetitionsPath(locale: string, params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      searchParams.set(key, String(value));
    }
  });

  const queryString = searchParams.toString();

  return `/${locale}/competitions${queryString ? `?${queryString}` : ""}`;
}

function getPaginationItems(currentPage: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([1, totalPages, currentPage, currentPage - 1, currentPage + 1]);
  const validPages = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
  const items: Array<number | "ellipsis"> = [];

  validPages.forEach((page, index) => {
    const previous = validPages[index - 1];

    if (previous && page - previous > 1) {
      items.push("ellipsis");
    }

    items.push(page);
  });

  return items;
}

function normalizeComparisonText(value: string) {
  return value.replace(/[\s・･()（）\-]/g, "").toLocaleLowerCase();
}

export default async function CompetitionsPage({ params, searchParams }: CompetitionsPageProps) {
  const { locale: localeParam } = await params;
  const queryParams = await searchParams;

  if (!isLocale(localeParam)) {
    notFound();
  }

  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const query = queryParams.q?.trim() ?? "";
  const requestedCategory = queryParams.category?.trim() ?? "";
  const competitionSlug = queryParams.competition?.trim() ?? "";
  const selectedYear = parseYearParam(queryParams.year);
  const requestedPage = getDirectoryPage(queryParams.page);
  const competitionsListScopeVersion = await getScopeVersion("competitions-list");
  const rawEditions = await getCachedValue(
    `competitions:list:v2:${competitionsListScopeVersion}`,
    COMPETITIONS_LIST_CACHE_TTL_MS,
    () =>
      prisma.competitionEdition.findMany({
        where: {
          isListed: true,
          competition: {
            type: {
              in: publicCompetitionTypes,
            },
          },
        },
        include: {
          competition: true,
          _count: {
            select: { teamCompetitionResults: true },
          },
          races: {
            where: NON_ENTRY_RACE_WHERE,
            select: {
              discipline: true,
              _count: {
                select: { raceResults: true },
              },
            },
          },
        },
        orderBy: [{ year: "desc" }, { startsOn: "desc" }, { officialName: "asc" }],
      }),
  );

  const enrichedEditions = rawEditions.map((edition) => {
    const resultCount = edition.races.reduce((sum, race) => sum + race._count.raceResults, 0);
    const raceUnitCount = edition.races.length;
    const ekidenLegCount = edition.races.filter((race) => race.discipline === "ekiden_leg").length;
    const teamCount = edition._count.teamCompetitionResults;
    const hasRecordedData = resultCount > 0 || teamCount > 0;
    const categoryKey = getCompetitionCategory(edition.competition) ?? "track_championship";

    return {
      ...edition,
      resultCount,
      raceUnitCount,
      ekidenLegCount,
      teamCount,
      hasRecordedData,
      categoryKey,
    };
  });

  // Hide empty/unrecorded placeholder editions from default browsing; still searchable via `q`.
  const visiblePool = query ? enrichedEditions : enrichedEditions.filter((edition) => edition.hasRecordedData);

  const allCompetitionOptions = Array.from(
    new Map(
      visiblePool
        .map((edition) => edition.competition)
        .sort((left, right) => left.nameJa.localeCompare(right.nameJa, "ja"))
        .map((competition) => [competition.slug, competition]),
    ).values(),
  );

  const selectedCompetition = competitionSlug
    ? allCompetitionOptions.find((competition) => competition.slug === competitionSlug) ?? null
    : null;
  const activeCategory: CompetitionCategoryKey | "" = isCompetitionCategoryKey(requestedCategory)
    ? requestedCategory
    : (getCompetitionCategory(selectedCompetition) ?? "");
  const effectiveCompetitionSlug =
    selectedCompetition && (!activeCategory || matchesCompetitionCategory(selectedCompetition, activeCategory))
      ? selectedCompetition.slug
      : "";

  const editionsMatchingQuery = visiblePool.filter((edition) => {
    if (!query) return true;
    return matchesMultilingualQuery(
      [
        edition.officialName,
        edition.shortName,
        edition.slug,
        edition.competition.nameJa,
        edition.competition.nameZh,
        edition.competition.nameEn,
        localizeCompetitionEditionName(edition, "zh"),
        localizeCompetitionEditionName(edition, "zh-Hant"),
        localizeCompetitionEditionName(edition, "en"),
        localizeCompetitionEditionName(edition, "ko"),
      ],
      query,
    );
  });

  // Year counts reflect current query + category + series selection
  const yearCountMap = new Map<number, number>();
  for (const edition of editionsMatchingQuery) {
    if (activeCategory && !matchesCompetitionCategory(edition.competition, activeCategory)) continue;
    if (effectiveCompetitionSlug && edition.competition.slug !== effectiveCompetitionSlug) continue;
    yearCountMap.set(edition.year, (yearCountMap.get(edition.year) ?? 0) + 1);
  }
  if (selectedYear !== null && !yearCountMap.has(selectedYear)) {
    yearCountMap.set(selectedYear, 0);
  }
  const yearOptions = Array.from(yearCountMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, count]) => ({ year, count }));

  // Category & series edition counts reflect current query + year selection
  const editionsMatchingQueryAndYear = selectedYear
    ? editionsMatchingQuery.filter((edition) => edition.year === selectedYear)
    : editionsMatchingQuery;

  const categoryEditionCounts = new Map<CompetitionCategoryKey, number>();
  const seriesEditionCounts = new Map<string, number>();
  for (const edition of editionsMatchingQueryAndYear) {
    categoryEditionCounts.set(edition.categoryKey, (categoryEditionCounts.get(edition.categoryKey) ?? 0) + 1);
    seriesEditionCounts.set(edition.competition.slug, (seriesEditionCounts.get(edition.competition.slug) ?? 0) + 1);
  }

  const groupedCompetitionOptions = COMPETITION_CATEGORY_KEYS.map((categoryKey) => {
    const items = allCompetitionOptions.filter((competition) =>
      matchesCompetitionCategory(competition, categoryKey),
    );
    return {
      key: categoryKey,
      label: dictionary.competitions.categories[categoryKey],
      editionCount: categoryEditionCounts.get(categoryKey) ?? 0,
      items,
    };
  }).filter((group) => group.items.length > 0);

  const activeCategoryGroup = activeCategory
    ? groupedCompetitionOptions.find((group) => group.key === activeCategory) ?? null
    : null;
  const showInlineSeriesChips = Boolean(activeCategoryGroup && activeCategoryGroup.items.length <= 6);

  const selectorGroups = groupedCompetitionOptions.map((group) => ({
    key: group.key,
    label: group.label,
    items: group.items.map((competition) => ({
      id: competition.id,
      slug: competition.slug,
      label: localizeCompetitionName(competition, locale),
      editionCount: seriesEditionCounts.get(competition.slug) ?? 0,
      searchText: [
        competition.nameJa,
        competition.nameZh,
        competition.nameEn,
        competition.slug.replace(/-/g, " "),
        localizeCompetitionName(competition, locale),
        localizeCompetitionName(competition, "zh"),
        localizeCompetitionName(competition, "zh-Hant"),
        localizeCompetitionName(competition, "en"),
        localizeCompetitionName(competition, "ko"),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase(),
    })),
  }));

  const filteredEditions = editionsMatchingQueryAndYear.filter((edition) => {
    const matchesCategory = !activeCategory || matchesCompetitionCategory(edition.competition, activeCategory);
    const matchesCompetition = !effectiveCompetitionSlug || edition.competition.slug === effectiveCompetitionSlug;
    return matchesCategory && matchesCompetition;
  });

  // Total matching editions per year (for year section badges)
  const filteredYearTotals = new Map<number, number>();
  for (const edition of filteredEditions) {
    filteredYearTotals.set(edition.year, (filteredYearTotals.get(edition.year) ?? 0) + 1);
  }

  const totalPages = Math.max(1, Math.ceil(filteredEditions.length / pageSize));
  const currentPage = Number.isFinite(requestedPage) ? Math.min(Math.max(requestedPage, 1), totalPages) : 1;
  if (queryParams.page !== undefined && (queryParams.page !== String(currentPage) || currentPage === 1)) {
    redirect(
      buildCompetitionsPath(locale, {
        q: queryParams.q,
        category: activeCategory || undefined,
        competition: effectiveCompetitionSlug || undefined,
        year: selectedYear ?? undefined,
        page: currentPage > 1 ? currentPage : undefined,
      }),
    );
  }

  const paginatedEditions = filteredEditions.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const paginationItems = getPaginationItems(currentPage, totalPages);

  // Group current page editions by year, preserving chronological order
  const yearGroups: Array<{ year: number; editions: typeof paginatedEditions }> = [];
  for (const edition of paginatedEditions) {
    const lastGroup = yearGroups[yearGroups.length - 1];
    if (lastGroup && lastGroup.year === edition.year) {
      lastGroup.editions.push(edition);
    } else {
      yearGroups.push({ year: edition.year, editions: [edition] });
    }
  }

  const hasActiveFilters = Boolean(query || activeCategory || effectiveCompetitionSlug || selectedYear);
  const currentPathParams = {
    q: query || undefined,
    category: activeCategory || undefined,
    competition: effectiveCompetitionSlug || undefined,
    year: selectedYear ?? undefined,
  };

  const competitionsListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: dictionary.competitions.listTitle,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: paginatedEditions.length,
    itemListElement: paginatedEditions.map((edition, index) => ({
      "@type": "ListItem",
      position: (currentPage - 1) * pageSize + index + 1,
      url: buildLocalizedUrl(locale, `/competitions/${edition.slug}`),
      name: localizeCompetitionEditionName(edition, locale),
    })),
  };

  return (
    <PageShell
      locale={locale}
      path={buildCompetitionsPath(locale, currentPathParams)}
      jsonLd={competitionsListJsonLd}
      mainClassName="mx-auto max-w-6xl space-y-6 px-4 pt-6 pb-24 sm:px-6 lg:pt-9 lg:pb-24"
    >
      <header className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="page-kicker">
            {locale === "ja"
              ? "大会アーカイブ"
              : locale === "zh"
                ? "赛事档案库"
                : locale === "zh-Hant"
                  ? "賽事檔案庫"
                  : locale === "ko"
                    ? "대회 아카이브"
                    : "COMPETITIONS ARCHIVE"}
          </p>
          <h1 className="page-title">{dictionary.competitions.listTitle}</h1>
          <p className="page-description">{dictionary.competitions.listDescription}</p>
        </div>
        <p className="stat-num inline-flex w-fit items-center rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#0c1117] shadow-2xs">
          {interpolate(dictionary.competitions.resultCount, { count: filteredEditions.length })}
        </p>
      </header>

      <form
        key={`${query}|${activeCategory}|${effectiveCompetitionSlug}|${selectedYear ?? ""}`}
        action={`/${locale}/competitions`}
        className="panel space-y-3.5"
      >
        {/* Level 1: Category Pills (single horizontal scroll row on mobile, wrap on sm+) */}
        <div className="space-y-2">
          <span className="filter-label">{dictionary.competitions.categoryFilter}</span>
          <nav
            aria-label={dictionary.competitions.categoryFilter}
            className="no-scrollbar -mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
          >
            <Link
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                !activeCategory
                  ? "border-[#0c1117] bg-[#0c1117] text-white shadow-2xs"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-[#0c1117]"
              }`}
              href={buildCompetitionsPath(locale, { q: query || undefined, year: selectedYear ?? undefined })}
            >
              <span>{dictionary.common.all}</span>
              <span
                className={`stat-num font-mono text-[0.7rem] ${!activeCategory ? "text-slate-300" : "text-slate-400"}`}
              >
                {editionsMatchingQueryAndYear.length}
              </span>
            </Link>
            {groupedCompetitionOptions.map((group) => {
              const isActive = activeCategory === group.key;

              return (
                <Link
                  key={group.key}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? "border-[#0c1117] bg-[#0c1117] text-white shadow-2xs"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-[#0c1117]"
                  }`}
                  href={buildCompetitionsPath(locale, {
                    q: query || undefined,
                    category: group.key,
                    year: selectedYear ?? undefined,
                  })}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      isActive ? "bg-white/80" : CATEGORY_DOT_STYLES[group.key]
                    }`}
                    aria-hidden="true"
                  />
                  <span>{group.label}</span>
                  <span
                    className={`stat-num font-mono text-[0.7rem] ${isActive ? "text-slate-300" : "text-slate-400"}`}
                  >
                    {group.editionCount}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Level 2 (Contextual): Inline Series Quick-Chips for focused categories */}
        {showInlineSeriesChips && activeCategoryGroup ? (
          <div className="space-y-1.5 border-t border-slate-100 pt-3">
            <span className="filter-label">{dictionary.competitions.competitionFilter}</span>
            <nav
              aria-label={dictionary.competitions.competitionFilter}
              className="no-scrollbar -mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
            >
              <Link
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  !effectiveCompetitionSlug
                    ? "border-slate-800 bg-slate-800 text-white"
                    : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                }`}
                href={buildCompetitionsPath(locale, {
                  q: query || undefined,
                  category: activeCategory,
                  year: selectedYear ?? undefined,
                })}
              >
                <span>{dictionary.common.all}</span>
                <span
                  className={`stat-num font-mono text-[0.68rem] ${
                    !effectiveCompetitionSlug ? "text-slate-300" : "text-slate-400"
                  }`}
                >
                  {activeCategoryGroup.editionCount}
                </span>
              </Link>
              {activeCategoryGroup.items.map((competition) => {
                const isSelected = effectiveCompetitionSlug === competition.slug;
                const count = seriesEditionCounts.get(competition.slug) ?? 0;

                return (
                  <Link
                    key={competition.id}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      isSelected
                        ? "border-slate-800 bg-slate-800 text-white"
                        : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                    }`}
                    href={buildCompetitionsPath(locale, {
                      q: query || undefined,
                      category: activeCategory,
                      competition: competition.slug,
                      year: selectedYear ?? undefined,
                    })}
                  >
                    <span>{localizeCompetitionName(competition, locale)}</span>
                    <span
                      className={`stat-num font-mono text-[0.68rem] ${
                        isSelected ? "text-slate-300" : "text-slate-400"
                      }`}
                    >
                      {count}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </div>
        ) : null}

        {/* Hidden inputs preserve category/competition when inline chips replace the cascading selector */}
        {showInlineSeriesChips ? (
          <>
            <input name="category" type="hidden" value={activeCategory} />
            <input name="competition" type="hidden" value={effectiveCompetitionSlug} />
          </>
        ) : null}

        {/* Search, Series (when not shown inline), Year, and Actions */}
        <div
          className={`grid gap-2.5 pt-1 ${
            showInlineSeriesChips
              ? "grid-cols-2 lg:grid-cols-[1fr_160px_auto_auto]"
              : "grid-cols-2 lg:grid-cols-[1fr_0.9fr_150px_auto_auto]"
          }`}
        >
          <label className="filter-field col-span-2 lg:col-span-1">
            <span className="filter-label">{dictionary.common.search}</span>
            <div className="flex items-center gap-2 rounded-[0.65rem] border border-[#dbe2ea] bg-[#f8fafc] px-3 py-2 focus-within:border-[#0c1117] focus-within:bg-white">
              <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                className="w-full bg-transparent text-sm text-[#0c1117] outline-none placeholder:text-slate-400"
                defaultValue={query}
                name="q"
                placeholder={dictionary.competitions.searchPlaceholder}
                type="search"
              />
            </div>
          </label>

          {!showInlineSeriesChips ? (
            <div className="col-span-1">
              <CompetitionCascadingSelector
                allLabel={dictionary.common.all}
                categoryLabel={dictionary.competitions.categoryFilter}
                groups={selectorGroups}
                searchPlaceholder={dictionary.competitions.seriesSearchPlaceholder}
                selectedCategory={activeCategory}
                selectedCompetition={effectiveCompetitionSlug}
                seriesLabel={dictionary.competitions.competitionFilter}
              />
            </div>
          ) : null}

          <div className={showInlineSeriesChips ? "col-span-2 sm:col-span-1" : "col-span-1"}>
            <CompetitionYearSelect
              allLabel={dictionary.common.all}
              label={dictionary.competitions.yearFilter}
              options={yearOptions.map((option) => ({
                year: option.year,
                label: `${interpolate(dictionary.competitions.yearHeading, { year: option.year })} (${option.count})`,
              }))}
              selectedYear={selectedYear}
            />
          </div>

          <button
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 self-end rounded-[0.65rem] bg-[#0c1117] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
            type="submit"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
            {dictionary.common.filter}
          </button>

          <Link
            className={`inline-flex items-center justify-center gap-1.5 self-end rounded-[0.65rem] border px-3.5 py-2.5 text-sm font-semibold transition ${
              hasActiveFilters
                ? "border-slate-300 bg-white text-slate-700 hover:border-[#0c1117] hover:text-[#0c1117]"
                : "border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-slate-600"
            }`}
            href={`/${locale}/competitions`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            {dictionary.common.reset}
          </Link>
        </div>

        {/* Active filter removable chips */}
        {hasActiveFilters ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 text-xs">
            <span className="font-semibold text-slate-400">{dictionary.common.currentFilters}:</span>
            {activeCategory ? (
              <Link
                className="filter-pill transition hover:border-slate-400"
                href={buildCompetitionsPath(locale, { q: query || undefined, year: selectedYear ?? undefined })}
              >
                <span>{dictionary.competitions.categories[activeCategory]}</span>
                <X className="h-3 w-3 text-slate-400" aria-hidden="true" />
              </Link>
            ) : null}
            {effectiveCompetitionSlug && selectedCompetition ? (
              <Link
                className="filter-pill transition hover:border-slate-400"
                href={buildCompetitionsPath(locale, {
                  q: query || undefined,
                  category: activeCategory || undefined,
                  year: selectedYear ?? undefined,
                })}
              >
                <span>{localizeCompetitionName(selectedCompetition, locale)}</span>
                <X className="h-3 w-3 text-slate-400" aria-hidden="true" />
              </Link>
            ) : null}
            {selectedYear ? (
              <Link
                className="filter-pill transition hover:border-slate-400"
                href={buildCompetitionsPath(locale, {
                  q: query || undefined,
                  category: activeCategory || undefined,
                  competition: effectiveCompetitionSlug || undefined,
                })}
              >
                <span>{interpolate(dictionary.competitions.yearHeading, { year: selectedYear })}</span>
                <X className="h-3 w-3 text-slate-400" aria-hidden="true" />
              </Link>
            ) : null}
            {query ? (
              <Link
                className="filter-pill transition hover:border-slate-400"
                href={buildCompetitionsPath(locale, {
                  category: activeCategory || undefined,
                  competition: effectiveCompetitionSlug || undefined,
                  year: selectedYear ?? undefined,
                })}
              >
                <span>&ldquo;{query}&rdquo;</span>
                <X className="h-3 w-3 text-slate-400" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ) : null}
      </form>

      {/* Year-grouped structured competition rows */}
      {yearGroups.length > 0 ? (
        <div className="space-y-6">
          {yearGroups.map((group) => {
            const yearTotal = filteredYearTotals.get(group.year) ?? group.editions.length;

            return (
              <section key={group.year} className="space-y-2.5">
                <div className="flex items-center gap-3 px-1">
                  <h2 className="stat-num text-base font-extrabold tracking-tight text-[#0c1117]">
                    {interpolate(dictionary.competitions.yearHeading, { year: group.year })}
                  </h2>
                  <span className="stat-num rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[0.7rem] font-semibold text-slate-500">
                    {interpolate(dictionary.competitions.resultCount, { count: yearTotal })}
                  </span>
                  <div className="h-px flex-1 bg-slate-200/80" aria-hidden="true" />
                </div>

                <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
                  {group.editions.map((edition) => {
                    const displayName = localizeCompetitionEditionName(edition, locale);
                    const localizedSeriesName = localizeCompetitionName(edition.competition, locale);
                    const showSubSeriesLabel =
                      !normalizeComparisonText(displayName).includes(normalizeComparisonText(localizedSeriesName));
                    const categoryLabel = dictionary.competitions.categories[edition.categoryKey];
                    const dateStr = formatCompetitionDate(edition.startsOn) || dictionary.common.emptyDash;

                    const scaleParts: string[] = [];
                    if (edition.teamCount > 0) {
                      scaleParts.push(interpolate(dictionary.competitions.teamCount, { count: edition.teamCount }));
                    }
                    if (edition.ekidenLegCount > 0) {
                      scaleParts.push(interpolate(dictionary.competitions.legCount, { count: edition.ekidenLegCount }));
                    } else if (edition.raceUnitCount > 0) {
                      scaleParts.push(
                        locale === "en" && edition.raceUnitCount === 1
                          ? "1 race"
                          : interpolate(dictionary.competitions.raceUnitCount, { count: edition.raceUnitCount }),
                      );
                    }

                    return (
                      <Link
                        key={edition.id}
                        className="group flex flex-col gap-2 px-4 py-3.5 transition hover:bg-slate-50/90 md:grid md:grid-cols-[100px_minmax(0,1fr)_auto_20px] md:items-center md:gap-4 md:px-5"
                        href={`/${locale}/competitions/${edition.slug}`}
                      >
                        {/* Desktop aligned Date column */}
                        <span className="stat-num hidden font-mono text-xs font-semibold text-slate-500 md:block">
                          {dateStr}
                        </span>

                        {/* Identity column: Category badge + Title (+ optional non-redundant series note) */}
                        <div className="min-w-0">
                          <div className="flex items-center justify-between gap-2 md:justify-start">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[0.68rem] font-bold leading-tight ${CATEGORY_BADGE_STYLES[edition.categoryKey]}`}
                            >
                              {categoryLabel}
                            </span>
                            {showSubSeriesLabel ? (
                              <span className="hidden truncate text-xs text-slate-400 md:inline">
                                {localizedSeriesName}
                              </span>
                            ) : null}
                            <span className="stat-num font-mono text-xs text-slate-400 md:hidden">{dateStr}</span>
                          </div>
                          <h3 className="mt-1.5 truncate text-[0.98rem] font-bold tracking-tight text-[#0c1117] group-hover:text-slate-600 sm:text-base">
                            {displayName}
                          </h3>
                        </div>

                        {/* Metadata / Scale & Record count column */}
                        <div className="flex items-center justify-between gap-3 text-xs md:justify-end">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            {scaleParts.length > 0 ? (
                              <span className="stat-num text-slate-500">{scaleParts.join(" · ")}</span>
                            ) : null}
                            {edition.resultCount > 0 ? (
                              <span className="stat-num rounded-md bg-slate-100/90 px-2 py-0.5 font-mono text-[0.75rem] font-bold text-[#0c1117]">
                                {interpolate(dictionary.competitions.recordCount, {
                                  count: edition.resultCount.toLocaleString("en-US"),
                                })}
                              </span>
                            ) : (
                              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[0.7rem] font-semibold text-slate-400">
                                {dictionary.competitions.unrecorded}
                              </span>
                            )}
                          </div>
                          <ArrowRight
                            className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117] md:hidden"
                            aria-hidden="true"
                          />
                        </div>

                        {/* Desktop action arrow */}
                        <ArrowRight
                          className="hidden h-4 w-4 justify-self-end text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117] md:block"
                          aria-hidden="true"
                        />
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="panel py-12 text-center">
          <h2 className="text-lg font-bold text-[#0c1117]">{dictionary.competitions.emptyTitle}</h2>
          <p className="mt-2 text-sm text-slate-500">{dictionary.competitions.emptyDescription}</p>
        </div>
      )}

      {filteredEditions.length > pageSize ? (
        <PaginationBar
          currentPage={currentPage}
          totalPages={totalPages}
          items={paginationItems}
          summary={interpolate(dictionary.competitions.pageSummary, { current: currentPage, total: totalPages })}
          previousLabel={dictionary.competitions.previousPage}
          nextLabel={dictionary.competitions.nextPage}
          buildHref={(page) =>
            buildCompetitionsPath(locale, {
              ...currentPathParams,
              page,
            })
          }
        />
      ) : null}
    </PageShell>
  );
}
