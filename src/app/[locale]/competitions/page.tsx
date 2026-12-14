import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { prisma } from "@/lib/prisma";
import { formatCompetitionDate } from "@/lib/competition-display";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import { publicCompetitionTypes } from "@/lib/public-competitions";
import { buildLocalizedUrl } from "@/lib/site";
import { buildDirectoryMetadata, getDirectoryPage } from "@/lib/directory-metadata";

type CompetitionsPageProps = {
  params: Promise<{
    locale: string;
  }>;
  searchParams: Promise<{
    q?: string;
    competition?: string;
    page?: string;
  }>;
};

const COMPS_DIR_METADATA: Record<
  import("@/lib/i18n").Locale,
  { title: string; description: string; keywords: string[] }
> = {
  ja: {
    title: "駅伝大会一覧 | 年度・結果・出場選手検索",
    description: "大会名、年度、届次から駅伝大会を探せる一覧ページです。各大会の結果、出場選手、区間情報、開催日の確認入口として使えます。",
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

export async function generateMetadata({ params, searchParams }: Pick<CompetitionsPageProps, "params" | "searchParams">): Promise<Metadata> {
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
    hasFilters: Boolean(queryParams.q || queryParams.competition),
  });
}

const pageSize = 10;

function formatCompetitionEditionDisplayName(edition: {
  competition: { nameJa: string };
  officialName: string;
  shortName: string | null;
  editionNumber: number | null;
}) {
  if (edition.editionNumber !== null) {
    return `第${edition.editionNumber}回 ${edition.competition.nameJa}`;
  }

  return edition.shortName ?? edition.officialName;
}

function normalizeSearchText(value: string | null | undefined) {
  return (value ?? "").replace(/\s+/g, "").toLocaleLowerCase();
}

function includesNormalized(value: string | null | undefined, query: string) {
  return normalizeSearchText(value).includes(query);
}

function buildCompetitionsPath(locale: string, params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value) {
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

export default async function CompetitionsPage({ params, searchParams }: CompetitionsPageProps) {
  const { locale: localeParam } = await params;
  const queryParams = await searchParams;

  if (!isLocale(localeParam)) {
    notFound();
  }

  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const query = queryParams.q?.trim() ?? "";
  const competitionSlug = queryParams.competition?.trim() ?? "";
  const normalizedQuery = normalizeSearchText(query);
  const requestedPage = getDirectoryPage(queryParams.page);
  const editions = await prisma.competitionEdition.findMany({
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
      races: {
        include: {
          _count: {
            select: { raceResults: true },
          },
        },
      },
    },
    orderBy: [{ year: "desc" }, { startsOn: "desc" }, { officialName: "asc" }],
  });
  const competitionOptions = Array.from(
    new Map(
      editions
        .map((edition) => edition.competition)
        .sort((left, right) => left.nameJa.localeCompare(right.nameJa, "ja"))
        .map((competition) => [competition.slug, competition]),
    ).values(),
  );
  const filteredEditions = editions.filter((edition) => {
    const matchesCompetition = !competitionSlug || edition.competition.slug === competitionSlug;
    const matchesQuery = !normalizedQuery || [
      edition.officialName,
      edition.shortName,
      edition.competition.nameJa,
      edition.competition.nameZh,
      edition.competition.nameEn,
    ].some((value) => includesNormalized(value, normalizedQuery));

    return matchesCompetition && matchesQuery;
  });
  const totalPages = Math.max(1, Math.ceil(filteredEditions.length / pageSize));
  const currentPage = Number.isFinite(requestedPage) ? Math.min(Math.max(requestedPage, 1), totalPages) : 1;
  if (queryParams.page !== undefined && (queryParams.page !== String(currentPage) || currentPage === 1)) {
    redirect(buildCompetitionsPath(locale, { q: queryParams.q, competition: queryParams.competition, page: currentPage > 1 ? currentPage : undefined }));
  }
  const paginatedEditions = filteredEditions.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const paginationItems = getPaginationItems(currentPage, totalPages);
  const competitionsListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "駅伝大会一覧",
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: paginatedEditions.length,
    itemListElement: paginatedEditions.map((edition, index) => ({
      "@type": "ListItem",
      position: (currentPage - 1) * pageSize + index + 1,
      url: buildLocalizedUrl(locale, `/competitions/${edition.slug}`),
      name: formatCompetitionEditionDisplayName(edition),
    })),
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(competitionsListJsonLd) }}
      />
      <SiteHeader locale={locale} path={buildCompetitionsPath(locale, { q: query, competition: competitionSlug })} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="space-y-8">
          <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="page-kicker">COMPETITIONS ARCHIVE</p>
              <h1 className="page-title">{dictionary.competitions.listTitle}</h1>
              <p className="page-description">{dictionary.competitions.listDescription}</p>
            </div>
            <p className="stat-num inline-flex items-center rounded-full border border-slate-200 bg-white px-4 py-1.5 font-mono text-xs font-bold text-[#0c1117] shadow-2xs">
              {interpolate(dictionary.competitions.resultCount, { count: filteredEditions.length })}
            </p>
          </header>

          <form action={`/${locale}/competitions`} className="panel">
            <div className="grid gap-3 lg:grid-cols-[1fr_0.85fr_auto_auto]">
              <label className="filter-field">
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

              <label className="filter-field">
                <span className="filter-label">{dictionary.competitions.competitionFilter}</span>
                <select className="filter-input" defaultValue={competitionSlug} name="competition">
                  <option value="">{dictionary.common.all}</option>
                  {competitionOptions.map((competition) => (
                    <option key={competition.id} value={competition.slug}>
                      {competition.nameJa}
                    </option>
                  ))}
                </select>
              </label>

              <button
                className="inline-flex cursor-pointer items-center justify-center gap-2 self-end rounded-[0.65rem] bg-[#0c1117] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
                type="submit"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                {dictionary.common.filter}
              </button>

              <Link
                className="inline-flex items-center justify-center gap-2 self-end rounded-[0.65rem] border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0c1117]"
                href={`/${locale}/competitions`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                {dictionary.common.reset}
              </Link>
            </div>
          </form>

          {paginatedEditions.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {paginatedEditions.map((edition) => {
                const resultCount = edition.races.reduce((sum, race) => sum + race._count.raceResults, 0);
                const displayName = formatCompetitionEditionDisplayName(edition);

                return (
                  <Link
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                    href={`/${locale}/competitions/${edition.slug}`}
                    key={edition.id}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[0.68rem] font-bold text-slate-700">
                          {edition.competition.nameJa}
                        </span>
                        <span className="stat-num font-mono text-xs text-slate-500">
                          {formatCompetitionDate(edition.startsOn) || dictionary.common.emptyDash}
                        </span>
                      </div>
                      <h2 className="mt-3 text-xl font-extrabold tracking-tight text-[#0c1117] group-hover:text-slate-700">
                        {displayName}
                      </h2>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                      <span className="text-slate-500">
                        {dictionary.competitions.resultCountLabel}:{" "}
                        <strong className="stat-num font-mono text-sm font-bold text-[#0c1117]">{resultCount}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-[#0c1117]">
                        {dictionary.competitions.results}
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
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
            <nav className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-5 sm:flex-row">
              <p className="stat-num text-sm text-slate-500">
                {interpolate(dictionary.competitions.pageSummary, {
                  current: currentPage,
                  total: totalPages,
                })}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Link
                  aria-disabled={currentPage <= 1}
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold ${
                    currentPage <= 1
                      ? "pointer-events-none border-slate-200 text-slate-300"
                      : "border-slate-200 bg-white text-[#0c1117] hover:border-[#0c1117]"
                  }`}
                  href={buildCompetitionsPath(locale, { q: query, competition: competitionSlug, page: currentPage - 1 })}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  {dictionary.competitions.previousPage}
                </Link>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {paginationItems.map((item, index) =>
                    item === "ellipsis" ? (
                      <span className="px-2 py-2 text-sm text-slate-400" key={`ellipsis-${index}`}>
                        ...
                      </span>
                    ) : (
                      <Link
                        aria-current={item === currentPage ? "page" : undefined}
                        className={`stat-num inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm font-semibold ${
                          item === currentPage
                            ? "border-[#0c1117] bg-[#0c1117] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-[#0c1117] hover:text-[#0c1117]"
                        }`}
                        href={buildCompetitionsPath(locale, { q: query, competition: competitionSlug, page: item })}
                        key={item}
                      >
                        {item}
                      </Link>
                    ),
                  )}
                </div>
                <Link
                  aria-disabled={currentPage >= totalPages}
                  className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-semibold ${
                    currentPage >= totalPages
                      ? "pointer-events-none border-slate-200 text-slate-300"
                      : "border-slate-200 bg-white text-[#0c1117] hover:border-[#0c1117]"
                  }`}
                  href={buildCompetitionsPath(locale, { q: query, competition: competitionSlug, page: currentPage + 1 })}
                >
                  {dictionary.competitions.nextPage}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </nav>
          ) : null}
        </div>
      </main>
    </div>
  );
}
