import { localizeJapanPrefecture } from "@/lib/japan-prefectures";
import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, GitBranch, Medal } from "lucide-react";
import { OrganizationMembersPanel } from "@/components/organization-members-panel";
import { RankBadge } from "@/components/rank-badge";
import { SiteHeader } from "@/components/site-header";
import { ShareBar } from "@/components/share-bar";
import { resolveFormerOrganizationSlug } from "@/lib/person-slug";
import { prisma } from "@/lib/prisma";
import { getTasukiTheme, localizeTasukiMotif } from "@/lib/tasuki-colors";
import { formatDate, formatMembershipRole, formatOrganizationType, formatRaceMark, formatRankWithNotes } from "@/lib/format";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import { isCurrentMembership, isMembershipPeriodUnknown, isSchoolOrganizationType } from "@/lib/membership";
import {
  buildCurrentMemberGroups,
  buildFormerMemberGroups,
  getRosterCopy,
  type RosterMemberEntry,
} from "@/lib/organization-roster";
import { shouldIndexOrganizationPage } from "@/lib/seo";
import {
  localizeCompetitionEditionName,
  localizeCompetitionName,
  localizeOrganizationName,
  localizePersonName,
} from "@/lib/entity-localization";
import { buildLocalizedOrganizationSeo } from "@/lib/seo-copy";
import { buildLocalizedUrl, buildPageMetadata, getSiteEntityIds, htmlLangMap } from "@/lib/site";

export const revalidate = 1800;

type OrganizationDetailPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

function formatOrganizationLabel(nameJa: string, shortName: string | null) {
  return shortName ? `${nameJa}（${shortName}）` : nameJa;
}

export async function generateMetadata({ params }: OrganizationDetailPageProps): Promise<Metadata> {
  const { locale: localeParam, slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);

  if (!isLocale(localeParam)) {
    return {};
  }

  const locale = localeParam;
  const organization = await prisma.organization.findUnique({
    where: { slug },
    include: {
      _count: {
        select: {
          memberships: true,
          raceResults: true,
          teamCompetitionResults: true,
        },
      },
    },
  });

  if (!organization) {
    return {};
  }

  const organizationLabels = [organization.nameJa, organization.shortName ?? ""].filter(Boolean);
  const primaryLabel = formatOrganizationLabel(organization.nameJa, organization.shortName);
  const dictionary = getDictionary(locale);
  const typeLabel = formatOrganizationType(organization.type, locale);

  let title: string;
  let description: string;
  let keywords: string[];

  if (locale === "ja") {
    title = `${primaryLabel} | 所属選手・陸上長距離・駅伝成績`;
    description = [
      interpolate(dictionary.organizations.detailSeoIntro, {
        name: primaryLabel,
        type: typeLabel,
      }),
      organization.shortName ? `${organization.shortName}名義で探されることがある組織です。` : null,
      organization._count.memberships > 0
        ? interpolate(dictionary.organizations.detailSeoMemberships, {
            count: organization._count.memberships,
          })
        : null,
      organization._count.teamCompetitionResults > 0
        ? `駅伝のチーム成績を${organization._count.teamCompetitionResults}件収録しています。`
        : null,
      organization.prefecture
        ? interpolate(dictionary.organizations.detailSeoLocation, {
            location: organization.prefecture ?? "",
          })
        : null,
    ]
      .filter(Boolean)
      .join(" ");
    keywords = [
      ...organizationLabels,
      ...organizationLabels.map((name) => `${name} 駅伝`),
      ...organizationLabels.map((name) => `${name} 長距離`),
      ...organizationLabels.map((name) => `${name} 陸上部`),
      ...organizationLabels.map((name) => `${name} 所属選手`),
      typeLabel,
      "所属人物",
      "駅伝チーム",
    ];
  } else {
    const localizedSeo = buildLocalizedOrganizationSeo({
      organization,
      locale,
      typeLabel,
      memberCount: organization._count.memberships,
      teamResultCount: organization._count.teamCompetitionResults,
    });
    title = localizedSeo.title;
    description = localizedSeo.description;
    keywords = localizedSeo.keywords;
  }

  const metadata = buildPageMetadata({
    title,
    description,
    path: `/organizations/${slug}`,
    locale,
    keywords,
    useDynamicOgImage: true,
  });

  if (!shouldIndexOrganizationPage({
    slug,
    type: organization.type,
    memberships: organization._count.memberships,
    raceResults: organization._count.raceResults,
    teamResults: organization._count.teamCompetitionResults,
  })) {
    metadata.robots = {
      index: false,
      follow: true,
      googleBot: {
        index: false,
        follow: true,
      },
    };
  }

  return metadata;
}

export default async function OrganizationDetailPage({ params }: OrganizationDetailPageProps) {
  const { locale: localeParam, slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug);

  if (!isLocale(localeParam)) {
    notFound();
  }

  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const organization = await prisma.organization.findUnique({
    where: { slug },
    include: {
      memberships: {
        include: {
          person: true,
        },
        orderBy: [{ startDate: "desc" }, { startYear: "desc" }],
      },
      teamCompetitionResults: {
        where: {
          competitionEdition: {
            isListed: true,
          },
        },
        include: {
          competitionEdition: {
            include: {
              competition: true,
            },
          },
        },
        orderBy: [
          { competitionEdition: { startsOn: "desc" } },
          { competitionEdition: { year: "desc" } },
          { competitionEdition: { editionNumber: "desc" } },
          { finalRank: "asc" },
        ],
      },
    },
  });

  if (!organization) {
    const redirectSlug = await resolveFormerOrganizationSlug(slug);
    if (redirectSlug && redirectSlug !== slug) {
      permanentRedirect(`/${locale}/organizations/${redirectSlug}`);
    }
    notFound();
  }

  const now = new Date();
  const isYearOnlyUnknown = (m: (typeof organization.memberships)[number]) =>
    !m.startDate && !m.endDate && m.startYear != null && m.endYear == null && m.endState === "unknown";
  const unknownMemberships = organization.memberships.filter(
    (membership) => isMembershipPeriodUnknown(membership) || isYearOnlyUnknown(membership),
  );
  const unknownIds = new Set(unknownMemberships.map((m) => m.id));
  const currentMemberships = organization.memberships.filter(
    (membership) => !unknownIds.has(membership.id) && isCurrentMembership(membership, now),
  );
  const currentIds = new Set(currentMemberships.map((m) => m.id));
  const formerMemberships = organization.memberships.filter(
    (membership) => !unknownIds.has(membership.id) && !currentIds.has(membership.id),
  );
  const ekidenResults = organization.teamCompetitionResults.filter((result) =>
    result.competitionEdition.competition.type?.includes("ekiden"),
  );
  const formatMembershipSummary = (
    startDate: Date | null,
    startYear: number | null,
    endDate: Date | null,
    endYear: number | null,
    endState?: string | null,
    isFormer = false,
  ) => {
    const start = formatDate(startDate) || startYear?.toString() || dictionary.common.emptyDash;
    const end =
      formatDate(endDate) ||
      endYear?.toString() ||
      (isFormer || endState === "ended" ? "?" : dictionary.common.present);

    return `${start} - ${end}`;
  };
  const highlightedEditions = Array.from(
    new Map(
      ekidenResults.map((result) => [
        result.competitionEditionId,
        localizeCompetitionEditionName(result.competitionEdition, locale),
      ]),
    ).values(),
  ).slice(0, 5);
  const distinctEkidenEditionCount = new Set(ekidenResults.map((result) => result.competitionEditionId)).size;
  const highlightedPeople = organization.memberships
    .slice(0, 8)
    .map((membership) => membership.person)
    .filter((person, index, list) => list.findIndex((entry) => entry.id === person.id) === index);
  const organizationSummary = [
    interpolate(dictionary.organizations.detailSummaryIntro, {
      name: localizeOrganizationName(organization, locale),
      type: formatOrganizationType(organization.type, locale),
    }),
    organization.memberships.length > 0
      ? interpolate(dictionary.organizations.detailSummaryMemberships, {
          count: organization.memberships.length,
        })
      : null,
    ekidenResults.length > 0
      ? interpolate(dictionary.organizations.detailSummaryTeamResults, {
          count: ekidenResults.length,
        })
      : null,
    highlightedEditions.length > 0
      ? interpolate(dictionary.organizations.detailSummaryCompetitions, {
          competitions: new Intl.ListFormat(locale).format(highlightedEditions),
        })
      : null,
  ]
    .filter(Boolean)
    .join(" ");
  const organizationStatItems = [
    { label: dictionary.organizations.affiliatedPlayers, value: organization.memberships.length },
    { label: dictionary.organizations.currentPeople, value: currentMemberships.length },
    { label: dictionary.organizations.ekidenResults, value: distinctEkidenEditionCount },
    { label: dictionary.organizations.featuredCompetitions, value: highlightedEditions.length },
  ];
  const siteEntityIds = getSiteEntityIds();
  const orgCanonicalUrl = buildLocalizedUrl(locale, `/organizations/${organization.slug}`);
  const localizedOrgName = localizeOrganizationName(organization, locale);
  const orgAlternateNames = Array.from(
    new Set(
      [organization.nameJa, organization.shortName, organization.nameEn, organization.nameZh].filter(
        (value): value is string => Boolean(value) && value !== localizedOrgName,
      ),
    ),
  );
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsOrganization",
    "@id": `${orgCanonicalUrl}#organization`,
    name: localizedOrgName,
    alternateName: orgAlternateNames.length > 0 ? orgAlternateNames : undefined,
    description: organizationSummary,
    inLanguage: htmlLangMap[locale],
    sport: "Ekiden",
    url: orgCanonicalUrl,
    location: organization.prefecture
      ? {
          "@type": "Place",
          name: localizeJapanPrefecture(organization.prefecture, locale),
        }
      : undefined,
    sameAs: organization.websiteUrl ?? undefined,
    member: highlightedPeople.map((person) => {
      const personUrl = buildLocalizedUrl(locale, `/players/${person.slug}`);
      return {
        "@type": "Person",
        "@id": `${personUrl}#person`,
        name: localizePersonName(person, locale),
        url: personUrl,
      };
    }),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": orgCanonicalUrl,
      dateModified: organization.updatedAt.toISOString(),
      isPartOf: { "@id": siteEntityIds.dataset },
    },
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "襷の系譜",
        item: buildLocalizedUrl(locale),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: dictionary.organizations.listTitle,
        item: buildLocalizedUrl(locale, "/organizations"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: localizeOrganizationName(organization, locale),
        item: buildLocalizedUrl(locale, `/organizations/${organization.slug}`),
      },
    ],
  };

  const personIds = Array.from(new Set(organization.memberships.map((m) => m.personId)));
  const pipelineTargetTypes: Array<{
    type: "high_school" | "university" | "corporate_team";
    title: Record<string, string>;
  }> =
    organization.type === "high_school"
      ? [
          {
            type: "university",
            title: { ja: "主な進学先大学", zh: "主要升学大学", "zh-Hant": "主要升學大學", en: "Top University Destinations", ko: "주요 진학 대학" },
          },
          {
            type: "corporate_team",
            title: { ja: "主な実業団進路", zh: "主要实业团去向", "zh-Hant": "主要實業團去向", en: "Top Corporate Teams", ko: "주요 실업팀 진로" },
          },
        ]
      : organization.type === "university"
        ? [
            {
              type: "high_school",
              title: { ja: "主な出身高校", zh: "主要出身高中", "zh-Hant": "主要出身高中", en: "Top Feeder High Schools", ko: "주요 출신 고교" },
            },
            {
              type: "corporate_team",
              title: { ja: "主な実業団進路", zh: "主要实业团去向", "zh-Hant": "主要實業團去向", en: "Top Corporate Destinations", ko: "주요 실업팀 진로" },
            },
          ]
        : organization.type === "corporate_team"
          ? [
              {
                type: "university",
                title: { ja: "主な出身大学", zh: "主要出身大学", "zh-Hant": "主要出身大學", en: "Top Feeder Universities", ko: "주요 출신 대학" },
              },
              {
                type: "high_school",
                title: { ja: "主な出身高校", zh: "主要出身高中", "zh-Hant": "主要出身高中", en: "Top Feeder High Schools", ko: "주요 출신 고교" },
              },
            ]
          : [];

  const relatedMemberships =
    personIds.length > 0 && pipelineTargetTypes.length > 0
      ? await prisma.membership.findMany({
          where: {
            personId: { in: personIds },
            organizationId: { not: organization.id },
            organization: { type: { in: pipelineTargetTypes.map((item) => item.type) } },
          },
          select: {
            personId: true,
            organization: {
              select: {
                id: true,
                slug: true,
                nameJa: true,
                nameKana: true,
                nameRoman: true,
                nameZh: true,
                nameEn: true,
                shortName: true,
                type: true,
              },
            },
          },
        })
      : [];

  const pipelineGroups = pipelineTargetTypes
    .map((group) => {
      const countsByOrg = new Map<
        string,
        { org: (typeof relatedMemberships)[number]["organization"]; people: Set<string> }
      >();
      for (const row of relatedMemberships) {
        if (row.organization.type !== group.type) continue;
        const entry = countsByOrg.get(row.organization.id) ?? {
          org: row.organization,
          people: new Set<string>(),
        };
        entry.people.add(row.personId);
        countsByOrg.set(row.organization.id, entry);
      }
      const items = [...countsByOrg.values()]
        .map((entry) => ({
          org: entry.org,
          count: entry.people.size,
        }))
        .sort((a, b) => b.count - a.count || a.org.nameJa.localeCompare(b.org.nameJa, "ja"))
        .slice(0, 5);
      return {
        type: group.type,
        title: group.title[locale] ?? group.title.ja,
        items,
      };
    })
    .filter((group) => group.items.length > 0);

  const isSchoolOrg = isSchoolOrganizationType(organization.type);
  const toRosterEntry = (
    membership: (typeof organization.memberships)[number],
    linkType: string,
    isFormer: boolean,
    customPeriod?: string,
  ): RosterMemberEntry => {
    const name = localizePersonName(membership.person, locale);
    return {
      membership,
      item: {
        id: membership.id,
        slug: membership.person.slug,
        name,
        searchText: [
          name,
          membership.person.displayNameJa,
          membership.person.displayNameKana,
          membership.person.displayNameRoman,
          membership.person.displayNameZh,
          membership.person.displayNameEn,
          membership.person.slug.replace(/-/g, " "),
          localizePersonName(membership.person, "zh"),
          localizePersonName(membership.person, "en"),
          localizePersonName(membership.person, "ko"),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        roleLabel: formatMembershipRole(membership.role, locale),
        period:
          customPeriod ??
          formatMembershipSummary(
            membership.startDate,
            membership.startYear,
            membership.endDate,
            membership.endYear,
            membership.endState,
            isFormer,
          ),
        linkType,
      },
    };
  };

  const currentRosterEntries = currentMemberships.map((membership) =>
    toRosterEntry(membership, "organization_current_player", false),
  );
  const formerRosterEntries = formerMemberships.map((membership) =>
    toRosterEntry(membership, "organization_former_player", true),
  );
  const unknownRosterItems = unknownMemberships.map(
    (membership) =>
      toRosterEntry(
        membership,
        "organization_unknown_period_player",
        false,
        membership.startYear != null
          ? `${membership.startYear} - ?`
          : dictionary.organizations.unknownPeriodLabel,
      ).item,
  );

  const memberPanelTabs = [
    {
      key: "current" as const,
      label: dictionary.organizations.currentPeople,
      items: currentRosterEntries.map((entry) => entry.item),
      groups: buildCurrentMemberGroups(currentRosterEntries, organization.type, locale, now),
      showGroupFilter: isSchoolOrg,
    },
    {
      key: "former" as const,
      label: dictionary.organizations.formerPeople,
      items: formerRosterEntries.map((entry) => entry.item),
      groups: buildFormerMemberGroups(formerRosterEntries, organization.type, locale, now),
      initialVisibleGroupCount: isSchoolOrg ? 5 : undefined,
    },
    {
      key: "unknown" as const,
      label: dictionary.organizations.unknownPeriodPeople,
      items: unknownRosterItems,
    },
  ];

  const rosterCopy = getRosterCopy(locale);

  const tasukiTheme = getTasukiTheme(organization.nameJa, organization.type);

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <SiteHeader locale={locale} path={`/organizations/${organization.slug}`} />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="space-y-8">
          <Link
            className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-bold text-[#0c1117] shadow-xs transition hover:border-[#0c1117] hover:text-[#0c1117]"
            href={`/${locale}/organizations`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {dictionary.organizations.backToList}
          </Link>

          {/* Team Tasuki Light Editorial Hero */}
          <header
            className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-[#0c1117] shadow-xs"
            style={
              {
                "--tasuki-primary": tasukiTheme.primary,
                "--tasuki-secondary": tasukiTheme.secondary,
              } as React.CSSProperties
            }
          >
            <div className="tasuki-ribbon h-2.5 w-full" />
            <div
              className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-14 blur-3xl"
              style={{ backgroundColor: tasukiTheme.primary }}
              aria-hidden="true"
            />
            <div className="relative p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.7rem] font-bold uppercase tracking-[0.14em]"
                      style={{ backgroundColor: tasukiTheme.primary, color: tasukiTheme.onPrimary }}
                    >
                      {formatOrganizationType(organization.type, locale)}
                    </span>
                    {tasukiTheme.motif ? (
                      <span
                        className="rounded-full px-3 py-1 text-xs font-semibold"
                        style={{ backgroundColor: tasukiTheme.tint, color: tasukiTheme.primary }}
                      >
                        {localizeTasukiMotif(tasukiTheme.motif, locale)}
                      </span>
                    ) : null}
                    {organization.prefecture ? (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                        {localizeJapanPrefecture(organization.prefecture, locale)}
                      </span>
                    ) : null}
                  </div>
                  <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0c1117] sm:text-5xl">
                    {localizedOrgName}
                  </h1>
                  <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">{organizationSummary}</p>

                  <div className="mt-5 flex flex-wrap gap-2 text-xs">
                    {highlightedPeople.slice(0, 4).map((person) => (
                      <Link
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
                        data-analytics-event="player_profile_view"
                        data-analytics-link-type="organization_header_player"
                        href={`/${locale}/players/${person.slug}`}
                        key={person.id}
                      >
                        {localizePersonName(person, locale)}
                      </Link>
                    ))}
                    {ekidenResults.slice(0, 3).map((result) => (
                      <Link
                        className="rounded-full border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:border-slate-400 hover:text-[#0c1117]"
                        data-analytics-event="organization_to_competition_click"
                        data-analytics-link-type="organization_header_competition"
                        href={`/${locale}/competitions/${result.competitionEdition.slug}`}
                        key={result.id}
                      >
                        {localizeCompetitionEditionName(result.competitionEdition, locale)}
                      </Link>
                    ))}
                  </div>
                  <div className="mt-5">
                    <ShareBar
                      locale={locale}
                      url={buildLocalizedUrl(locale, `/organizations/${organization.slug}`)}
                      title={localizedOrgName}
                    />
                  </div>
                </div>

                {organization.websiteUrl ? (
                  <div className="flex shrink-0 flex-col items-start gap-3">
                    <a
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0c1117] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800"
                      data-analytics-event="source_outbound_click"
                      data-analytics-link-type="organization_website"
                      href={organization.websiteUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {dictionary.organizations.website}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                ) : null}
              </div>

              <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-4">
                {organizationStatItems.map((item) => (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3" key={item.label}>
                    <dt className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-slate-500">
                      {item.label}
                    </dt>
                    <dd className="stat-num mt-1 text-2xl font-extrabold text-[#0c1117]">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </header>

          {pipelineGroups.length > 0 ? (
            <section className="panel">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/8 pb-3">
                <div className="flex items-center gap-2">
                  <GitBranch className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-[#0c1117]">
                    {locale === "en"
                      ? "Lineage & Talent Pipeline"
                      : locale === "zh"
                        ? "系谱流向（升学 / 来源）"
                        : locale === "zh-Hant"
                          ? "系譜流向（升學 / 來源）"
                          : locale === "ko"
                            ? "계보 및 진로 파이프라인"
                            : "進路マップ・出身系譜"}
                  </h2>
                </div>
                <Link
                  href={`/${locale}/relations-lab`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-[#0c1117]"
                >
                  {dictionary.relationsLab.title}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className={`mt-4 grid gap-6 ${pipelineGroups.length > 1 ? "md:grid-cols-2" : ""}`}>
                {pipelineGroups.map((group) => {
                  const maxCount = Math.max(1, ...group.items.map((item) => item.count));
                  return (
                    <div key={group.type} className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                        {group.title}
                      </h3>
                      <div className="space-y-2.5">
                        {group.items.map((item) => {
                          const itemTheme = getTasukiTheme(item.org.nameJa, item.org.type);
                          const widthPct = Math.max(10, Math.round((item.count / maxCount) * 100));
                          return (
                            <Link
                              key={item.org.id}
                              href={`/${locale}/organizations/${item.org.slug}`}
                              className="group block rounded-xl border border-slate-200/70 bg-slate-50/50 px-3.5 py-2.5 transition hover:border-[#0c1117] hover:bg-white"
                            >
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="flex items-center gap-2 font-bold text-[#0c1117] group-hover:underline">
                                  <span
                                    className="inline-block h-2.5 w-2.5 shrink-0 -skew-x-12 rounded-[1px]"
                                    style={{ backgroundColor: itemTheme.primary }}
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{localizeOrganizationName(item.org, locale)}</span>
                                </span>
                                <span className="stat-num shrink-0 font-mono text-xs font-bold text-slate-600">
                                  {interpolate(dictionary.relationsLab.peopleCount, { count: item.count })}
                                </span>
                              </div>
                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{ width: `${widthPct}%`, backgroundColor: itemTheme.primary }}
                                />
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <OrganizationMembersPanel
            locale={locale}
            tabs={memberPanelTabs}
            accentColor={tasukiTheme.primary}
            accentTint={tasukiTheme.tint}
            searchPlaceholder={dictionary.common.searchPlaceholder}
            emptyText={dictionary.organizations.emptyPeople}
            noMatchText={dictionary.common.noResultsHint}
            rosterCopy={rosterCopy}
            showAllLabelTemplate={
              locale === "en"
                ? "Show all ({count})"
                : locale === "zh"
                  ? "展开全部 ({count} 人)"
                  : locale === "zh-Hant"
                    ? "展開全部 ({count} 人)"
                    : locale === "ko"
                      ? "전체 보기 ({count}명)"
                      : "すべて表示（全{count}人）"
            }
            showLessLabel={
              locale === "en"
                ? "Show fewer"
                : locale === "zh"
                  ? "收起列表"
                  : locale === "zh-Hant"
                    ? "收合列表"
                    : locale === "ko"
                      ? "접기"
                      : "一部のみ表示"
            }
          />

          <section className="panel">
            <div className="flex items-center gap-2 border-b border-black/8 pb-3">
              <Medal className="h-4 w-4 text-[#0c1117]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#0c1117]">{dictionary.organizations.ekidenResults}</h2>
            </div>
            {ekidenResults.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
                <div className="min-w-[640px]">
                  <div className="grid grid-cols-[1.6fr_0.9fr_120px_140px] rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-slate-500">
                    <span>{dictionary.organizations.competition}</span>
                    <span>{dictionary.organizations.edition}</span>
                    <span>{dictionary.organizations.finalRank}</span>
                    <span>{dictionary.organizations.finalMark}</span>
                  </div>
                  <div className="divide-y divide-black/6">
                    {ekidenResults.map((result) => {
                      const ed = result.competitionEdition;
                      const editionLabel =
                        locale === "en"
                          ? ed.editionNumber
                            ? `${ed.year} · #${ed.editionNumber}`
                            : `${ed.year}`
                          : locale === "ko"
                            ? ed.editionNumber
                              ? `${ed.year}년・제${ed.editionNumber}회`
                              : `${ed.year}년`
                            : ed.editionNumber
                              ? `${ed.year}年・第${ed.editionNumber}回`
                              : `${ed.year}年`;
                      return (
                        <Link
                          className="grid grid-cols-[1.6fr_0.9fr_120px_140px] items-center px-3.5 py-3 text-sm transition hover:bg-slate-50/70"
                          href={`/${locale}/competitions/${ed.slug}`}
                          key={result.id}
                        >
                          <span className="font-bold text-[#0c1117]">
                            {localizeCompetitionName(ed.competition, locale)}
                            {result.squadLabel ? (
                              <span className="ml-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.7rem] font-bold text-slate-600">
                                {result.squadLabel}
                              </span>
                            ) : null}
                          </span>
                          <span className="stat-num font-mono text-xs font-semibold text-slate-600">
                            {editionLabel}
                          </span>
                          <span>
                            <RankBadge
                              rank={result.finalRank}
                              label={formatRankWithNotes(result.finalRank, result.notes, locale) || dictionary.common.emptyDash}
                            />
                          </span>
                          <span className="stat-num font-mono text-xs font-semibold text-[#0c1117]">
                            {result.finalMark ? formatRaceMark(result.finalMark, locale) : dictionary.common.emptyDash}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-600">{dictionary.organizations.emptyEkidenResults}</p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
