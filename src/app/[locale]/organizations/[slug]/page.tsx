import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Medal, Users } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { ShareBar } from "@/components/share-bar";
import { prisma } from "@/lib/prisma";
import { getTasukiTheme } from "@/lib/tasuki-colors";
import { formatDate, formatMembershipRole, formatOrganizationType, formatRaceMark, formatRankWithNotes } from "@/lib/format";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import { groupMembershipsByRole, isCurrentMembership, isMembershipPeriodUnknown } from "@/lib/membership";
import { getOrganizationSeoTier, shouldIndexOrganizationPage } from "@/lib/seo";
import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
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
  const currentByRole = groupMembershipsByRole(currentMemberships);
  const formerByRole = groupMembershipsByRole(formerMemberships);
  const unknownByRole = groupMembershipsByRole(unknownMemberships);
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

  const membershipSections = [
    { key: "athlete", label: formatMembershipRole("athlete", locale), current: currentByRole.athlete, former: formerByRole.athlete },
    { key: "coach", label: formatMembershipRole("coach", locale), current: currentByRole.coach, former: formerByRole.coach },
    { key: "staff", label: formatMembershipRole("staff", locale), current: currentByRole.staff, former: formerByRole.staff },
  ];
  const unknownMembershipSections = [
    { key: "athlete", label: formatMembershipRole("athlete", locale), items: unknownByRole.athlete },
    { key: "coach", label: formatMembershipRole("coach", locale), items: unknownByRole.coach },
    { key: "staff", label: formatMembershipRole("staff", locale), items: unknownByRole.staff },
  ];
  const highlightedEditions = ekidenResults.slice(0, 5).map((result) => result.competitionEdition.shortName ?? result.competitionEdition.officialName);
  const highlightedPeople = organization.memberships
    .slice(0, 8)
    .map((membership) => membership.person)
    .filter((person, index, list) => list.findIndex((entry) => entry.id === person.id) === index);
  const organizationSummary = [
    interpolate(dictionary.organizations.detailSummaryIntro, {
      name: organization.nameJa,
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
          competitions: highlightedEditions.join("、"),
        })
      : null,
  ]
    .filter(Boolean)
    .join(" ");
  const organizationStatItems = [
    { label: "在籍人物", value: organization.memberships.length },
    { label: "現役在籍", value: currentMemberships.length },
    { label: "駅伝成績", value: ekidenResults.length },
    { label: "注目大会", value: highlightedEditions.length },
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
          name: organization.prefecture,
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
        name: organization.nameJa,
        item: buildLocalizedUrl(locale, `/organizations/${organization.slug}`),
      },
    ],
  };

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
            className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-3.5 py-1.5 text-xs font-bold text-[#141917] shadow-xs transition hover:border-[#9f1d2e] hover:text-[#9f1d2e]"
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
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[0.7rem] font-bold uppercase tracking-[0.14em]"
                      style={{ backgroundColor: tasukiTheme.primary, color: tasukiTheme.onPrimary }}
                    >
                      {formatOrganizationType(organization.type, locale)}
                    </span>
                    {tasukiTheme.motif ? (
                      <span
                        className="rounded-full px-3 py-1 text-xs font-semibold"
                        style={{ backgroundColor: tasukiTheme.tint, color: tasukiTheme.primary }}
                      >
                        {tasukiTheme.motif}
                      </span>
                    ) : null}
                    {organization.prefecture ? (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
                        {organization.prefecture}
                      </span>
                    ) : null}
                  </div>
                  <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0c1117] sm:text-5xl">
                    {organization.nameJa}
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
                        {person.displayNameJa}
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
                        {result.competitionEdition.shortName ?? result.competitionEdition.officialName}
                      </Link>
                    ))}
                  </div>
                  <div className="mt-5">
                    <ShareBar
                      locale={locale}
                      url={buildLocalizedUrl(locale, `/organizations/${organization.slug}`)}
                      title={organization.nameJa}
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
                    <dt className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-slate-500">
                      {item.label}
                    </dt>
                    <dd className="stat-num mt-1 text-2xl font-extrabold text-[#0c1117]">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </header>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="panel">
              <div className="flex items-center gap-2 border-b border-black/8 pb-3">
                <Users className="h-4 w-4 text-[#9f1d2e]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0f1412]">{dictionary.organizations.currentPeople}</h2>
              </div>
              {currentMemberships.length > 0 ? (
                <div className="mt-4 space-y-5">
                  {membershipSections.map((section) =>
                    section.current.length > 0 ? (
                      <div key={section.key}>
                        <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#9f1d2e]">
                          {section.label}
                        </h3>
                        <div className="mt-2 divide-y divide-black/6">
                          {section.current.map((membership) => (
                            <Link
                              className="grid gap-2 rounded-lg px-2 py-3 text-sm transition hover:bg-[#f5f4ef] hover:text-[#9f1d2e] sm:grid-cols-[1fr_auto]"
                              data-analytics-event="player_profile_view"
                              data-analytics-link-type="organization_current_player"
                              href={`/${locale}/players/${membership.person.slug}`}
                              key={membership.id}
                            >
                              <span className="font-bold text-[#0f1412]">{membership.person.displayNameJa}</span>
                              <span className="stat-num font-mono text-xs text-[#646e69]">
                                {formatMembershipSummary(membership.startDate, membership.startYear, membership.endDate, membership.endYear, membership.endState, false)}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    ) : null,
                  )}
                </div>
              ) : (
                <p className="mt-4 text-sm text-[#59615c]">{dictionary.organizations.emptyPeople}</p>
              )}
            </div>

            <div className="panel">
              <div className="flex items-center gap-2 border-b border-black/8 pb-3">
                <Users className="h-4 w-4 text-[#173b32]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[#0f1412]">{dictionary.organizations.formerPeople}</h2>
              </div>
              {formerMemberships.length > 0 ? (
                <div className="mt-4 space-y-5">
                  {membershipSections.map((section) =>
                    section.former.length > 0 ? (
                      <div key={section.key}>
                        <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#173b32]">
                          {section.label}
                        </h3>
                        <div className="mt-2 divide-y divide-black/6">
                          {section.former.map((membership) => (
                            <Link
                              className="grid gap-2 rounded-lg px-2 py-3 text-sm transition hover:bg-[#f5f4ef] hover:text-[#9f1d2e] sm:grid-cols-[1fr_auto]"
                              data-analytics-event="player_profile_view"
                              data-analytics-link-type="organization_former_player"
                              href={`/${locale}/players/${membership.person.slug}`}
                              key={membership.id}
                            >
                              <span className="font-bold text-[#0f1412]">{membership.person.displayNameJa}</span>
                              <span className="stat-num font-mono text-xs text-[#646e69]">
                                {formatMembershipSummary(membership.startDate, membership.startYear, membership.endDate, membership.endYear, membership.endState, true)}
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    ) : null,
                  )}
                </div>
              ) : (
                <p className="mt-4 text-sm text-[#59615c]">{dictionary.organizations.emptyPeople}</p>
              )}
            </div>
          </section>

          {unknownMemberships.length > 0 ? (
            <section className="panel">
              <h2 className="text-lg font-bold text-[#0f1412]">{dictionary.organizations.unknownPeriodPeople}</h2>
              <div className="mt-4 space-y-5">
                {unknownMembershipSections.map((section) =>
                  section.items.length > 0 ? (
                    <div key={section.key}>
                      <h3 className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#9f1d2e]">
                        {section.label}
                      </h3>
                      <div className="mt-2 divide-y divide-black/6">
                        {section.items.map((membership) => (
                          <Link
                            className="grid gap-2 rounded-lg px-2 py-3 text-sm transition hover:bg-[#f5f4ef] hover:text-[#9f1d2e] sm:grid-cols-[1fr_auto]"
                            data-analytics-event="player_profile_view"
                            data-analytics-link-type="organization_unknown_period_player"
                            href={`/${locale}/players/${membership.person.slug}`}
                            key={membership.id}
                          >
                            <span className="font-bold text-[#0f1412]">{membership.person.displayNameJa}</span>
                            <span className="stat-num font-mono text-xs text-[#646e69]">
                              {membership.startYear != null
                                ? `${membership.startYear} - ?`
                                : dictionary.organizations.unknownPeriodLabel}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null,
                )}
              </div>
            </section>
          ) : null}

          <section className="panel">
            <div className="flex items-center gap-2 border-b border-black/8 pb-3">
              <Medal className="h-4 w-4 text-[#9f1d2e]" aria-hidden="true" />
              <h2 className="text-lg font-bold text-[#0f1412]">{dictionary.organizations.ekidenResults}</h2>
            </div>
            {ekidenResults.length > 0 ? (
              <div className="mt-4 overflow-x-auto">
                <div className="min-w-[640px]">
                  <div className="grid grid-cols-[1.2fr_1.3fr_120px_140px] rounded-lg bg-[#f0eee8] px-3.5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-[#555e59]">
                    <span>{dictionary.organizations.competition}</span>
                    <span>{dictionary.organizations.edition}</span>
                    <span>{dictionary.organizations.finalRank}</span>
                    <span>{dictionary.organizations.finalMark}</span>
                  </div>
                  <div className="divide-y divide-black/6">
                    {ekidenResults.map((result) => {
                      const rankBadge =
                        result.finalRank === 1
                          ? "bg-amber-400/20 text-amber-900 ring-1 ring-amber-500/40"
                          : result.finalRank === 2
                            ? "bg-slate-200 text-slate-800 ring-1 ring-slate-400/40"
                            : result.finalRank === 3
                              ? "bg-orange-200/70 text-orange-900 ring-1 ring-orange-400/40"
                              : "bg-[#f5f4ef] text-[#36403b]";

                      return (
                        <Link
                          className="grid grid-cols-[1.2fr_1.3fr_120px_140px] items-center px-3.5 py-3 text-sm transition hover:bg-[#faf9f5]"
                          href={`/${locale}/competitions/${result.competitionEdition.slug}`}
                          key={result.id}
                        >
                          <span className="text-[#36403b]">{result.competitionEdition.competition.nameJa}</span>
                          <span className="font-bold text-[#9f1d2e]">
                            {result.competitionEdition.shortName ?? result.competitionEdition.officialName}
                          </span>
                          <span>
                            <span className={`stat-num inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${rankBadge}`}>
                              {formatRankWithNotes(result.finalRank, result.notes, locale) || dictionary.common.emptyDash}
                            </span>
                          </span>
                          <span className="stat-num font-mono text-xs font-semibold text-[#141917]">
                            {result.finalMark ? formatRaceMark(result.finalMark, locale) : dictionary.common.emptyDash}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-[#59615c]">{dictionary.organizations.emptyEkidenResults}</p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
