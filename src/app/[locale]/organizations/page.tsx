import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound, redirect } from "next/navigation";
import type { DataStatus, OrganizationType } from "@prisma/client";
import { ArrowRight, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { prisma } from "@/lib/prisma";
import { formatOrganizationType } from "@/lib/format";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import { JAPAN_PREFECTURES, isJapanPrefecture } from "@/lib/japan-prefectures";
import { publicOrganizationTypes } from "@/lib/public-organizations";
import { buildLocalizedUrl } from "@/lib/site";
import { buildDirectoryMetadata, getDirectoryPage } from "@/lib/directory-metadata";
import { getTasukiTheme } from "@/lib/tasuki-colors";

type OrganizationsPageProps = {
  params: Promise<{
    locale: string;
  }>;
  searchParams: Promise<{
    q?: string;
    type?: string;
    status?: string;
    prefecture?: string;
    page?: string;
  }>;
};

const ORGS_DIR_METADATA: Record<
  import("@/lib/i18n").Locale,
  { title: string; description: string; keywords: string[] }
> = {
  ja: {
    title: "学校・大学・実業団一覧 | 所属選手・駅伝成績検索",
    description: "学校、大学、実業団、代表・選抜などの確認済み組織を探せる一覧ページです。所属選手、関連人物、駅伝成績、地域情報の確認入口として使えます。",
    keywords: ["大学駅伝学校一覧", "実業団一覧", "連盟一覧", "組織名検索", "所属選手", "陸上部", "駅伝成績"],
  },
  zh: {
    title: "日本驿传大学・高中・实业团名录 | 所属选手与历届战绩",
    description: "查看青山学院大学、驹泽大学、国学院大学、佐久长圣高中等日本驿传强校与实业团的所属选手名单与历届驿传成绩。",
    keywords: ["箱根驿传大学", "青山学院大学", "驹泽大学", "日本高中田径名校", "日本实业团"],
  },
  "zh-Hant": {
    title: "日本驛傳大學・高中・實業團名錄 | 所屬選手與歷屆戰績",
    description: "查看青山學院大學、駒澤大學、國學院大學、佐久長聖高中等日本驛傳強校與實業團的所屬選手名單與歷屆驛傳成績。",
    keywords: ["箱根驛傳大學", "青山學院大學", "駒澤大學", "日本高中田徑名校", "日本實業團"],
  },
  ko: {
    title: "일본 역전 대학・고등학교・실업단 목록 | 소속 선수 및 성적",
    description: "아오야마 가쿠인 대학, 고마자와 대학, 사쿠초세이 고교 등 일본 역전 마라톤 대학・고교・실업단 팀의 소속 선수와 대회 성적을 확인하세요.",
    keywords: ["하코네 역전 대학", "아오야마 가쿠인 대학", "고마자와 대학", "일본 실업단 육상"],
  },
  en: {
    title: "Japanese Ekiden Universities, High Schools & Corporate Teams",
    description: "Explore Japanese Ekiden teams across universities, high schools, and corporate squads, including athlete rosters and historical Ekiden standings.",
    keywords: ["Hakone Ekiden universities", "Aoyama Gakuin University", "Komazawa University", "Japanese corporate running teams"],
  },
};

export async function generateMetadata({ params, searchParams }: Pick<OrganizationsPageProps, "params" | "searchParams">): Promise<Metadata> {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const copy = ORGS_DIR_METADATA[localeParam];
  const queryParams = await searchParams;
  return buildDirectoryMetadata({
    title: copy.title,
    description: copy.description,
    path: "/organizations",
    locale: localeParam,
    keywords: copy.keywords,
    page: queryParams.page,
    hasFilters: Boolean(queryParams.q || queryParams.type || queryParams.status || queryParams.prefecture),
  });
}

const allowedStatuses: DataStatus[] = ["verified", "pending", "conflicting", "missing"];
const pageSize = 10;

function normalizeSearchText(value: string | null | undefined) {
  return (value ?? "").replace(/\s+/g, "").toLocaleLowerCase();
}

function includesNormalized(value: string | null | undefined, query: string) {
  return normalizeSearchText(value).includes(query);
}

function getStatusPriority(status: DataStatus) {
  switch (status) {
    case "verified":
      return 0;
    case "pending":
      return 1;
    case "conflicting":
      return 2;
    case "missing":
    default:
      return 3;
  }
}

function buildOrganizationsPath(locale: string, params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      searchParams.set(key, String(value));
    }
  });

  const queryString = searchParams.toString();

  return `/${locale}/organizations${queryString ? `?${queryString}` : ""}`;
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

export default async function OrganizationsPage({ params, searchParams }: OrganizationsPageProps) {
  const { locale: localeParam } = await params;
  const queryParams = await searchParams;

  if (!isLocale(localeParam)) {
    notFound();
  }

  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const query = queryParams.q?.trim() ?? "";
  const normalizedQuery = normalizeSearchText(query);
  const organizationType = publicOrganizationTypes.includes(queryParams.type as OrganizationType)
    ? (queryParams.type as OrganizationType)
    : "";
  const status = allowedStatuses.includes(queryParams.status as DataStatus)
    ? (queryParams.status as DataStatus)
    : "";
  const prefecture = isJapanPrefecture(queryParams.prefecture) ? queryParams.prefecture : "";
  const requestedPage = getDirectoryPage(queryParams.page);
  const organizations = await prisma.organization.findMany({
    where: {
      type: organizationType || { in: publicOrganizationTypes },
      ...(status ? { status } : {}),
      ...(prefecture ? { prefecture } : {}),
    },
    include: {
      nameVariants: {
        select: { value: true },
      },
      _count: {
        select: { memberships: true, raceResults: true, teamCompetitionResults: true },
      },
    },
  });
  const filteredOrganizations = normalizedQuery
    ? organizations.filter((organization) =>
        [
          organization.nameJa,
          organization.nameKana,
          organization.nameRoman,
          organization.nameZh,
          organization.nameEn,
          organization.shortName,
          ...organization.nameVariants.map((variant) => variant.value),
        ].some((value) => includesNormalized(value, normalizedQuery)),
      )
    : organizations;
  filteredOrganizations.sort((left, right) => {
    const statusDelta = getStatusPriority(left.status) - getStatusPriority(right.status);
    if (statusDelta !== 0) {
      return statusDelta;
    }

    const membershipDelta = right._count.memberships - left._count.memberships;
    if (membershipDelta !== 0) {
      return membershipDelta;
    }

    const teamResultDelta = right._count.teamCompetitionResults - left._count.teamCompetitionResults;
    if (teamResultDelta !== 0) {
      return teamResultDelta;
    }

    const raceResultDelta = right._count.raceResults - left._count.raceResults;
    if (raceResultDelta !== 0) {
      return raceResultDelta;
    }

    const updatedAtDelta = right.updatedAt.getTime() - left.updatedAt.getTime();
    if (updatedAtDelta !== 0) {
      return updatedAtDelta;
    }

    return left.nameJa.localeCompare(right.nameJa, "ja");
  });
  const totalPages = Math.max(1, Math.ceil(filteredOrganizations.length / pageSize));
  const currentPage = Number.isFinite(requestedPage) ? Math.min(Math.max(requestedPage, 1), totalPages) : 1;
  if (queryParams.page !== undefined && (queryParams.page !== String(currentPage) || currentPage === 1)) {
    redirect(buildOrganizationsPath(locale, { q: queryParams.q, type: queryParams.type, status: queryParams.status, prefecture: queryParams.prefecture, page: currentPage > 1 ? currentPage : undefined }));
  }
  const paginatedOrganizations = filteredOrganizations.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const paginationItems = getPaginationItems(currentPage, totalPages);
  const organizationsListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "組織一覧",
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: paginatedOrganizations.length,
    itemListElement: paginatedOrganizations.map((organization, index) => ({
      "@type": "ListItem",
      position: (currentPage - 1) * pageSize + index + 1,
      url: buildLocalizedUrl(locale, `/organizations/${organization.slug}`),
      name: organization.nameJa,
    })),
  };

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationsListJsonLd) }}
      />
      <SiteHeader
        locale={locale}
        path={buildOrganizationsPath(locale, { q: query, type: organizationType, status, prefecture })}
      />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="space-y-8">
          <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="page-kicker">ORGANIZATIONS &amp; TEAMS</p>
              <h1 className="page-title">{dictionary.organizations.listTitle}</h1>
              <p className="page-description">{dictionary.organizations.listDescription}</p>
            </div>
            <p className="stat-num inline-flex items-center rounded-full border border-slate-200 bg-white px-4 py-1.5 font-mono text-xs font-bold text-[#0c1117] shadow-2xs">
              {interpolate(dictionary.organizations.resultCount, { count: filteredOrganizations.length })}
            </p>
          </header>

          <form action={`/${locale}/organizations`} className="panel">
            <div className="grid gap-3 lg:grid-cols-[1.2fr_0.8fr_0.75fr_auto_auto]">
              <label className="filter-field">
                <span className="filter-label">{dictionary.common.search}</span>
                <div className="flex items-center gap-2 rounded-[0.65rem] border border-[#dbe2ea] bg-[#f8fafc] px-3 py-2 focus-within:border-[#0c1117] focus-within:bg-white">
                  <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <input
                    className="w-full bg-transparent text-sm text-[#0c1117] outline-none placeholder:text-slate-400"
                    defaultValue={query}
                    name="q"
                    placeholder={dictionary.organizations.searchPlaceholder}
                    type="search"
                  />
                </div>
              </label>

              <label className="filter-field">
                <span className="filter-label">{dictionary.organizations.type}</span>
                <select className="filter-input" defaultValue={organizationType} name="type">
                  <option value="">{dictionary.common.all}</option>
                  {publicOrganizationTypes.map((type) => (
                    <option key={type} value={type}>
                      {formatOrganizationType(type, locale)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="filter-field">
                <span className="filter-label">{dictionary.organizations.prefectureFilter}</span>
                <select className="filter-input" defaultValue={prefecture} name="prefecture">
                  <option value="">{dictionary.common.all}</option>
                  {JAPAN_PREFECTURES.map((prefectureOption) => (
                    <option key={prefectureOption} value={prefectureOption}>
                      {prefectureOption}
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
                href={`/${locale}/organizations`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                {dictionary.common.reset}
              </Link>
            </div>
          </form>

          {paginatedOrganizations.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {paginatedOrganizations.map((organization) => {
                const theme = getTasukiTheme(organization.nameJa, organization.type);

                return (
                  <Link
                    className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 pt-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                    href={`/${locale}/organizations/${organization.slug}`}
                    key={organization.id}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-1.5"
                      style={{
                        backgroundImage: `linear-gradient(115deg, ${theme.primary} 0%, ${theme.primary} 74%, ${theme.secondary} 74%, ${theme.secondary} 100%)`,
                      }}
                    />

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.68rem] font-bold"
                          style={{ backgroundColor: theme.tint, color: theme.primary }}
                        >
                          <span
                            className="inline-block h-1.5 w-1.5 -skew-x-12 rounded-[1px]"
                            style={{ backgroundColor: theme.primary }}
                            aria-hidden="true"
                          />
                          {formatOrganizationType(organization.type, locale)}
                        </span>
                        <span className="text-xs font-medium text-slate-400">
                          {organization.prefecture ?? dictionary.common.emptyDash}
                        </span>
                      </div>

                      <h2 className="mt-3 text-xl font-extrabold tracking-tight text-[#0c1117]">
                        {organization.nameJa}
                      </h2>
                      {theme.motif ? (
                        <p className="mt-1 text-xs text-slate-500">{theme.motif}</p>
                      ) : null}
                    </div>

                    <div className="mt-6 flex items-end justify-between border-t border-slate-100 pt-3.5">
                      <div>
                        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-slate-400">
                          {dictionary.organizations.affiliatedPlayers}
                        </p>
                        <p className="stat-num mt-0.5 font-mono text-2xl font-extrabold text-[#0c1117]">
                          {organization._count.memberships}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-[#0c1117] transition group-hover:bg-[#0c1117] group-hover:text-white">
                        {dictionary.organizations.affiliatedPlayers}
                        <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="panel py-12 text-center">
              <h2 className="text-lg font-bold text-[#0c1117]">{dictionary.organizations.emptyTitle}</h2>
              <p className="mt-2 text-sm text-slate-500">{dictionary.organizations.emptyDescription}</p>
              <p className="mt-2 text-sm text-slate-500">{dictionary.common.noResultsHint}</p>
              <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0c1117] px-5 py-2.5 text-sm font-bold text-white"
                  href={`/${locale}/organizations`}
                >
                  {dictionary.common.reset}
                </Link>
              </div>
            </div>
          )}

          {filteredOrganizations.length > pageSize ? (
            <nav className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-5 sm:flex-row">
              <p className="stat-num text-sm text-slate-500">
                {interpolate(dictionary.organizations.pageSummary, {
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
                  href={buildOrganizationsPath(locale, {
                    q: query,
                    type: organizationType,
                    status,
                    prefecture,
                    page: currentPage - 1,
                  })}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  {dictionary.organizations.previousPage}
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
                        href={buildOrganizationsPath(locale, {
                          q: query,
                          type: organizationType,
                          status,
                          prefecture,
                          page: item,
                        })}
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
                  href={buildOrganizationsPath(locale, {
                    q: query,
                    type: organizationType,
                    status,
                    prefecture,
                    page: currentPage + 1,
                  })}
                >
                  {dictionary.organizations.nextPage}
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
