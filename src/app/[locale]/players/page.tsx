import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound, redirect } from "next/navigation";
import type { DataStatus, EventDiscipline, Prisma } from "@prisma/client";
import { Search, X } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { PaginationBar } from "@/components/pagination-bar";
import { CascadingOrganizationFilters } from "@/components/cascading-organization-filters";
import { prisma } from "@/lib/prisma";
import { formatDiscipline, formatOrganizationType, formatPersonType } from "@/lib/format";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import { JAPAN_PREFECTURES, isJapanPrefecture, localizeJapanPrefecture } from "@/lib/japan-prefectures";
import { publicOrganizationTypes } from "@/lib/public-organizations";
import {
  getOrganizationFilterOptions,
  isAllowedPlayerOrganizationType,
} from "@/lib/organization-options";
import { buildLocalizedUrl } from "@/lib/site";
import { buildDirectoryMetadata, getDirectoryPage } from "@/lib/directory-metadata";
import { buildPersonSearchWhere } from "@/lib/multilingual-search";
import {
  comparePlayerDirectoryCandidates,
  findPlayerIdsSortedByPersonalBest,
  getPersonalBestSortDiscipline,
  isNonDefaultPlayerSort,
  parsePlayerDirectorySort,
} from "@/lib/player-directory-ranking";
import { getScopeVersion } from "@/lib/cache-invalidation";
import { getCachedValue } from "@/lib/server-cache";
import { getTasukiTheme } from "@/lib/tasuki-colors";
import {
  getCurrentMembership,
  getHighSchoolMembership,
  getJuniorHighSchoolMembership,
  getLatestRaceResultOrganization,
  getUniversityMembership,
} from "@/lib/membership";

type PlayersPageProps = {
  params: Promise<{
    locale: string;
  }>;
  searchParams: Promise<{
    q?: string;
    organizationType?: string;
    organization?: string;
    status?: string;
    hometown?: string;
    sort?: string;
    page?: string;
  }>;
};

const PLAYERS_DIR_METADATA: Record<
  import("@/lib/i18n").Locale,
  { title: string; description: string; keywords: string[] }
> = {
  ja: {
    title: "駅伝選手・人物一覧 | 所属・大学・高校・PB検索",
    description: "人物名から駅伝選手・関係人物を探せる一覧ページです。現在の所属、大学、高校、出身地、PB、大会成績の確認入口として使えます。",
    keywords: ["駅伝人物一覧", "駅伝選手一覧", "人物名検索", "駅伝人物検索", "所属検索", "大学検索", "高校検索", "PB検索"],
  },
  zh: {
    title: "日本驿传选手名录 | 按所属大学・出身高中・PB检索",
    description: "检索日本箱根驿传、大学驿传、高中驿传与实业团长跑选手，查看当前所属队伍、出身高中、个人最好成绩(PB)与历届大赛战绩。",
    keywords: ["箱根驿传选手", "日本长跑选手", "驿传选手名录", "5000米PB", "10000米PB"],
  },
  "zh-Hant": {
    title: "日本驛傳選手名錄 | 依所屬大學・出身高中・PB檢索",
    description: "檢索日本箱根驛傳、大學驛傳、高中驛傳與實業團長跑選手，查看目前所屬隊伍、出身高中、個人最佳成績(PB)與歷屆大賽戰績。",
    keywords: ["箱根驛傳選手", "日本長跑選手", "驛傳選手名錄", "5000公尺PB", "10000公尺PB"],
  },
  ko: {
    title: "일본 역전 마라톤 선수 목록 | 소속 대학・출신 고교・PB 검색",
    description: "하코네 역전, 대학 역전, 고교 역전 및 실업단 장거리 육상 선수의 소속, 출신 고교, 개인 최고 기록(PB)과 대회 성적을 검색할 수 있습니다.",
    keywords: ["하코네 역전 선수", "일본 육상 선수", "역전 선수 목록", "10000m PB"],
  },
  en: {
    title: "Japanese Ekiden Runners Directory | Search by Team, School & PB",
    description: "Browse Japanese Ekiden and distance runners by name, university, high school, corporate team, personal bests, and official race results.",
    keywords: ["Hakone Ekiden runners", "Japanese distance runners", "Ekiden athletes directory"],
  },
};

export async function generateMetadata({ params, searchParams }: Pick<PlayersPageProps, "params" | "searchParams">): Promise<Metadata> {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const copy = PLAYERS_DIR_METADATA[localeParam];
  const queryParams = await searchParams;
  const sort = parsePlayerDirectorySort(queryParams.sort);
  return buildDirectoryMetadata({
    title: copy.title,
    description: copy.description,
    path: "/players",
    locale: localeParam,
    keywords: copy.keywords,
    page: queryParams.page,
    hasFilters: Boolean(
      queryParams.q ||
        queryParams.organizationType ||
        queryParams.organization ||
        queryParams.status ||
        queryParams.hometown ||
        isNonDefaultPlayerSort(sort),
    ),
  });
}

const allowedStatuses: DataStatus[] = ["verified", "pending", "conflicting", "missing"];
const pageSize = 10;
const PLAYERS_LIST_CACHE_TTL_MS = 1000 * 60 * 3;
const MAX_IN_MEMORY_SEARCH_CANDIDATES = 2500;
const DISPLAYED_PB_DISCIPLINES: EventDiscipline[] = ["m5000", "m10000", "half_marathon"];

function buildPlayersPath(locale: string, params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value) {
      searchParams.set(key, String(value));
    }
  });

  const queryString = searchParams.toString();

  return `/${locale}/players${queryString ? `?${queryString}` : ""}`;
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

const playerListInclude = {
  memberships: {
    include: {
      organization: true,
    },
    orderBy: [{ endDate: "desc" as const }, { startDate: "desc" as const }, { createdAt: "desc" as const }],
  },
  raceResults: {
    where: { organizationId: { not: null }, race: { startsAt: { not: null } } },
    include: {
      organization: true,
      race: { select: { startsAt: true } },
    },
    orderBy: [{ race: { startsAt: "desc" as const } }, { createdAt: "desc" as const }],
    take: 1,
  },
  personalBests: {
    where: {
      discipline: {
        in: DISPLAYED_PB_DISCIPLINES,
      },
    },
    orderBy: [{ discipline: "asc" as const }],
  },
} satisfies Prisma.PersonInclude;

async function hydrateOrderedPlayers(orderedIds: string[]) {
  if (orderedIds.length === 0) {
    return [];
  }

  const rows = await prisma.person.findMany({
    where: { id: { in: orderedIds } },
    include: playerListInclude,
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return orderedIds.map((id) => byId.get(id)).filter((row): row is NonNullable<typeof row> => Boolean(row));
}

export default async function PlayersPage({ params, searchParams }: PlayersPageProps) {
  const { locale: localeParam } = await params;
  const queryParams = await searchParams;

  if (!isLocale(localeParam)) {
    notFound();
  }

  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const query = queryParams.q?.trim() ?? "";
  const requestedOrganizationType = isAllowedPlayerOrganizationType(queryParams.organizationType)
    ? queryParams.organizationType
    : "";
  const organizationSlug = queryParams.organization?.trim() ?? "";
  const selectedOrganization = organizationSlug
    ? await prisma.organization.findFirst({
        where: {
          slug: organizationSlug,
          type: { in: publicOrganizationTypes },
          OR: [{ memberships: { some: {} } }, { raceResults: { some: { organizationId: { not: null } } } }],
        },
      })
    : null;
  const organizationType = selectedOrganization?.type ?? requestedOrganizationType;
  const status = allowedStatuses.includes(queryParams.status as DataStatus)
    ? (queryParams.status as DataStatus)
    : "";
  const hometown = isJapanPrefecture(queryParams.hometown) ? queryParams.hometown : "";
  const sort = parsePlayerDirectorySort(queryParams.sort);
  const sortParam = isNonDefaultPlayerSort(sort) ? sort : undefined;
  const pbSortDiscipline = getPersonalBestSortDiscipline(sort);
  const requestedPage = getDirectoryPage(queryParams.page);
  const hasWhereFilters = Boolean(query || organizationType || organizationSlug || status || hometown);
  const hasActiveFilters = Boolean(hasWhereFilters || sortParam);
  const pagePathWithQuery = `/players${hasActiveFilters ? `?${new URLSearchParams(
    Object.entries({
      q: query,
      organizationType,
      organization: organizationSlug,
      status,
      hometown,
      sort: sortParam ?? "",
    }).filter(([, value]) => value),
  ).toString()}` : ""}`;

  const playerWhereFilters: Prisma.PersonWhereInput[] = [];
  const searchWhere = buildPersonSearchWhere(query);
  if (searchWhere) {
    playerWhereFilters.push(searchWhere);
  }
  if (organizationSlug || organizationType) {
    playerWhereFilters.push({
      OR: [
        {
          memberships: {
            some: {
              organization: {
                ...(organizationSlug ? { slug: organizationSlug } : {}),
                ...(organizationType ? { type: organizationType } : {}),
              },
            },
          },
        },
        {
          raceResults: {
            some: {
              organizationId: { not: null },
              organization: {
                ...(organizationSlug ? { slug: organizationSlug } : {}),
                ...(organizationType ? { type: organizationType } : {}),
              },
            },
          },
        },
      ],
    });
  }

  const playerWhere: Prisma.PersonWhereInput = {
    ...(status ? { status } : {}),
    ...(hometown ? { hometown } : {}),
    ...(playerWhereFilters.length > 0 ? { AND: playerWhereFilters } : {}),
  };

  const playersListScopeVersion = !hasWhereFilters ? await getScopeVersion("players-list") : null;

  const [organizationOptions, totalPlayers] = await Promise.all([
    organizationType ? getOrganizationFilterOptions(organizationType, locale) : Promise.resolve([]),
    !hasWhereFilters && playersListScopeVersion
      ? getCachedValue(
          `players:list:default-count:${playersListScopeVersion}`,
          PLAYERS_LIST_CACHE_TTL_MS,
          () => prisma.person.count({ where: playerWhere }),
        )
      : prisma.person.count({
          where: playerWhere,
        }),
  ]);
  const totalPages = Math.max(1, Math.ceil(totalPlayers / pageSize));
  const currentPage = Number.isFinite(requestedPage) ? Math.min(Math.max(requestedPage, 1), totalPages) : 1;
  if (queryParams.page !== undefined && (queryParams.page !== String(currentPage) || currentPage === 1)) {
    redirect(
      buildPlayersPath(locale, {
        q: queryParams.q,
        organizationType: queryParams.organizationType,
        organization: queryParams.organization,
        status: queryParams.status,
        hometown: queryParams.hometown,
        sort: sortParam,
        page: currentPage > 1 ? currentPage : undefined,
      }),
    );
  }

  const skip = (currentPage - 1) * pageSize;
  const defaultOrderBy: Prisma.PersonOrderByWithRelationInput[] =
    sort === "recent"
      ? [
          { latestRaceAt: { sort: "desc", nulls: "last" } },
          { directoryScore: "desc" },
          { displayNameJa: "asc" },
        ]
      : [
          { directoryScore: "desc" },
          { latestRaceAt: { sort: "desc", nulls: "last" } },
          { displayNameJa: "asc" },
        ];

  const loadPaginatedPlayers = async () => {
    if (totalPlayers === 0) {
      return [];
    }

    if (query && totalPlayers <= MAX_IN_MEMORY_SEARCH_CANDIDATES) {
      const candidates = await prisma.person.findMany({
        where: playerWhere,
        select: {
          id: true,
          slug: true,
          displayNameJa: true,
          displayNameJaSearch: true,
          displayNameKana: true,
          displayNameRoman: true,
          displayNameZh: true,
          displayNameEn: true,
          directoryScore: true,
          latestRaceAt: true,
          nameVariants: {
            select: { value: true },
          },
          ...(pbSortDiscipline
            ? {
                personalBests: {
                  where: {
                    discipline: pbSortDiscipline,
                    markMillis: { not: null },
                  },
                  select: { markMillis: true },
                  orderBy: { markMillis: "asc" as const },
                  take: 1,
                },
              }
            : {}),
        },
      });

      const sortableCandidates = candidates.map((candidate) => ({
        ...candidate,
        bestSortPbMillis:
          "personalBests" in candidate && Array.isArray(candidate.personalBests)
            ? (candidate.personalBests[0]?.markMillis ?? null)
            : null,
      }));

      sortableCandidates.sort((left, right) => comparePlayerDirectoryCandidates(left, right, sort, query));
      const pageIds = sortableCandidates.slice(skip, skip + pageSize).map((candidate) => candidate.id);
      return hydrateOrderedPlayers(pageIds);
    }

    if (!query && pbSortDiscipline) {
      const pageIds = await findPlayerIdsSortedByPersonalBest(prisma, {
        discipline: pbSortDiscipline,
        status,
        hometown,
        organizationSlug,
        organizationType,
        skip,
        take: pageSize,
      });
      return hydrateOrderedPlayers(pageIds);
    }

    return prisma.person.findMany({
      where: playerWhere,
      orderBy: defaultOrderBy,
      skip,
      take: pageSize,
      include: playerListInclude,
    });
  };

  const paginatedPlayers =
    !hasWhereFilters && playersListScopeVersion
      ? await getCachedValue(
          `players:list:default-page:${sort}:${currentPage}:${playersListScopeVersion}`,
          PLAYERS_LIST_CACHE_TTL_MS,
          loadPaginatedPlayers,
        )
      : await loadPaginatedPlayers();

  const paginationParams = {
    q: query,
    organizationType,
    organization: organizationSlug,
    status,
    hometown,
    sort: sortParam,
  };
  const paginationItems = getPaginationItems(currentPage, totalPages);
  const playersListJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "駅伝人物一覧",
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: paginatedPlayers.length,
    itemListElement: paginatedPlayers.map((player, index) => ({
      "@type": "ListItem",
      position: skip + index + 1,
      url: buildLocalizedUrl(locale, `/players/${player.slug}`),
      name: localizePersonName(player, locale),
    })),
  };

  return (
    <PageShell locale={locale} path={pagePathWithQuery} jsonLd={playersListJsonLd} mainClassName="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
          <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
            <div>
              <p className="page-kicker">{dictionary.players.archiveKicker}</p>
              <h1 className="page-title">{dictionary.players.listTitle}</h1>
            </div>
            <p className="stat-num inline-flex items-center rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#0c1117] shadow-2xs">
              {interpolate(dictionary.players.resultCount, { count: totalPlayers })}
            </p>
          </header>

          <form
            key={`${query}|${organizationType}|${organizationSlug}|${hometown}|${sort}`}
            className="panel"
            action={`/${locale}/players`}
            data-analytics-event={hasActiveFilters ? "players_filter_apply" : "players_search_submit"}
            data-analytics-form="players_search"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[1.3fr_0.85fr_1.05fr_0.8fr_0.95fr_auto_auto]">
              <label className="filter-field">
                <span className="filter-label">{dictionary.common.search}</span>
                <div className="flex items-center gap-2 rounded-[0.65rem] border border-[#dbe2ea] bg-[#f8fafc] px-3 py-2 focus-within:border-[#0c1117] focus-within:bg-white">
                  <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <input
                    className="w-full bg-transparent text-sm text-[#0c1117] outline-none placeholder:text-slate-400"
                    defaultValue={query}
                    name="q"
                    placeholder={dictionary.common.searchPlaceholder}
                    type="search"
                  />
                </div>
              </label>

              <CascadingOrganizationFilters
                locale={locale}
                allLabel={dictionary.common.all}
                organizationLabel={dictionary.players.organizationFilter}
                organizationOptions={organizationOptions}
                organizationSearchPlaceholder={dictionary.common.organizationFilterPlaceholder}
                organizationTypeLabel={dictionary.players.organizationTypeFilter}
                organizationTypes={publicOrganizationTypes.map((type) => ({
                  label: formatOrganizationType(type, locale),
                  value: type,
                }))}
                selectedOrganization={organizationSlug}
                selectedOrganizationType={organizationType}
              />

              <label className="filter-field">
                <span className="filter-label">{dictionary.players.hometownFilter}</span>
                <select className="filter-input" defaultValue={hometown} name="hometown">
                  <option value="">{dictionary.common.all}</option>
                  {JAPAN_PREFECTURES.map((hometownOption) => (
                    <option key={hometownOption} value={hometownOption}>
                      {localizeJapanPrefecture(hometownOption, locale)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="filter-field">
                <span className="filter-label">{dictionary.players.sortLabel}</span>
                <select className="filter-input" defaultValue={sortParam ?? ""} name="sort">
                  <option value="">{dictionary.players.sortOptions.featured}</option>
                  <option value="recent">{dictionary.players.sortOptions.recent}</option>
                  <option value="pb_10000m">{dictionary.players.sortOptions.pb_10000m}</option>
                  <option value="pb_5000m">{dictionary.players.sortOptions.pb_5000m}</option>
                  <option value="pb_half">{dictionary.players.sortOptions.pb_half}</option>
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
                href={`/${locale}/players`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                {dictionary.common.reset}
              </Link>
            </div>
          </form>

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
            <div className="hidden grid-cols-[1.15fr_1fr_1fr_1.2fr] border-b border-slate-200 bg-slate-50/90 px-5 py-3 text-xs font-bold uppercase tracking-[0.06em] text-slate-500 md:grid">
              <span>{dictionary.players.name}</span>
              <span>{dictionary.players.currentAffiliation}</span>
              <span>{dictionary.players.schoolHistory}</span>
              <span>{dictionary.players.personalBest}</span>
            </div>
            {totalPlayers > 0 ? (
              <div className="divide-y divide-slate-100">
                {paginatedPlayers.map((player) => {
                  const currentMembership = getCurrentMembership(player.memberships);
                  const displayedOrganization = currentMembership?.organization ?? getLatestRaceResultOrganization(player.raceResults);
                  const university = getUniversityMembership(player.memberships);
                  const highSchool = getHighSchoolMembership(player.memberships);
                  const juniorHighSchool = getJuniorHighSchoolMembership(player.memberships);
                  const schoolHistorySummary = [university, highSchool, juniorHighSchool]
                    .filter((membership): membership is NonNullable<typeof membership> => Boolean(membership))
                    .map((membership) => localizeOrganizationName(membership.organization, locale))
                    .join(" / ");
                  const themeOrg =
                    displayedOrganization ??
                    university?.organization ??
                    highSchool?.organization ??
                    juniorHighSchool?.organization;
                  const tasukiTheme = getTasukiTheme(themeOrg?.nameJa, themeOrg?.type);
                  const displayedPbs = player.personalBests.filter((pb) =>
                    DISPLAYED_PB_DISCIPLINES.includes(pb.discipline),
                  );

                  return (
                    <Link
                      className="group relative grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-3.5 pl-5 text-[0.84rem] leading-snug transition hover:bg-slate-50/80 md:grid-cols-[1.15fr_1fr_1fr_1.2fr] md:items-center md:gap-4 md:px-5 md:py-4 md:pl-6 md:text-sm"
                      href={`/${locale}/players/${player.slug}`}
                      key={player.id}
                      data-analytics-event="player_profile_view"
                      data-analytics-link-type="players_list"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-2.5 left-1.5 w-1 rounded-full transition-all group-hover:inset-y-1.5"
                        style={{ backgroundColor: tasukiTheme.primary }}
                      />
                      <span className="col-span-2 md:col-span-1">
                        <strong className="mr-2 inline text-base font-extrabold text-[#0c1117] md:mr-0 md:block">
                          {localizePersonName(player, locale)}
                        </strong>
                        {player.displayNameRoman ? (
                          <span className="hidden font-mono text-xs text-slate-400 md:inline">
                            {player.displayNameRoman}
                          </span>
                        ) : null}
                        <span className="ml-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[0.65rem] font-semibold text-slate-600 md:ml-0 md:mt-1 md:w-fit">
                          {formatPersonType(player.type, locale)}
                        </span>
                      </span>
                      <span className="min-w-0 font-semibold text-[#0c1117]">
                        <span className="mr-1 text-[0.68rem] font-medium text-slate-400 md:mb-0.5 md:mr-0 md:block md:text-[0.7rem]">
                          {dictionary.players.currentAffiliation}
                        </span>
                        {displayedOrganization ? localizeOrganizationName(displayedOrganization, locale) : dictionary.common.emptyDash}
                      </span>
                      <span className="col-span-2 min-w-0 text-xs text-slate-600 md:col-span-1">
                        <span className="mr-1 text-[0.68rem] font-medium text-slate-400 md:mb-0.5 md:mr-0 md:block md:text-[0.7rem]">
                          {dictionary.players.schoolHistory}
                        </span>
                        {schoolHistorySummary || dictionary.common.emptyDash}
                      </span>
                      <span className="stat-num min-w-0 font-mono text-xs font-medium text-slate-700">
                        <span className="mr-1 font-sans text-[0.68rem] font-medium text-slate-400 md:mb-0.5 md:mr-0 md:block md:text-[0.7rem]">
                          {dictionary.players.personalBest}
                        </span>
                        {displayedPbs.length > 0
                          ? displayedPbs.map((pb, index) => (
                              <span key={pb.id}>
                                {index > 0 ? " / " : ""}
                                <span
                                  className={
                                    pbSortDiscipline === pb.discipline
                                      ? "font-bold text-[#0c1117]"
                                      : undefined
                                  }
                                >
                                  {formatDiscipline(pb.discipline, locale)} {pb.mark}
                                </span>
                              </span>
                            ))
                          : dictionary.common.emptyDash}
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="px-4 py-12 text-center">
                <h2 className="text-lg font-bold text-[#0c1117]">{dictionary.players.emptyTitle}</h2>
                <p className="mt-2 text-sm text-slate-500">{dictionary.players.emptyDescription}</p>
                <p className="mt-2 text-sm text-slate-500">{dictionary.common.noResultsHint}</p>
                <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0c1117] px-5 py-2.5 text-sm font-bold text-white"
                    href={`/${locale}/players`}
                  >
                    {dictionary.common.reset}
                  </Link>
                </div>
              </div>
            )}
          </section>

          {totalPlayers > pageSize ? (
            <PaginationBar
              currentPage={currentPage}
              totalPages={totalPages}
              items={paginationItems}
              summary={interpolate(dictionary.players.pageSummary, { current: currentPage, total: totalPages })}
              previousLabel={dictionary.players.previousPage}
              nextLabel={dictionary.players.nextPage}
              buildHref={(page) => buildPlayersPath(locale, { ...paginationParams, page })}
            />
          ) : null}
    </PageShell>
  );
}
