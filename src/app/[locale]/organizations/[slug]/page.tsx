import { localizeJapanPrefecture } from "@/lib/japan-prefectures";
import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound, permanentRedirect } from "next/navigation";
import type { OrganizationType } from "@prisma/client";
import { Archive, ArrowLeft, ExternalLink } from "lucide-react";
import {
  OrganizationEkidenHistoryPanel,
  type EkidenHistoryRow,
} from "@/components/organization-ekiden-history-panel";
import { OrganizationEkiden2027SpotlightCard } from "@/components/organization-ekiden-2027-spotlight";
import { OrganizationLineagePanel } from "@/components/organization-lineage-panel";
import { OrganizationMembersPanel } from "@/components/organization-members-panel";
import { getOrganizationEkiden2027Spotlight } from "@/lib/ekiden-2027-spotlight";
import { SiteHeader } from "@/components/site-header";
import { ShareBar } from "@/components/share-bar";
import { resolveFormerOrganizationSlug } from "@/lib/person-slug";
import { NON_ENTRY_RACE_WHERE } from "@/lib/entry-races";
import { prisma } from "@/lib/prisma";
import { getTasukiTheme, localizeTasukiMotif } from "@/lib/tasuki-colors";
import {
  formatCorporateJoinYearTooltip,
  formatCorporateTenureLabel,
  formatDate,
  formatMembershipRole,
  formatOrganizationType,
  formatRaceMark,
  formatRankWithNotes,
} from "@/lib/format";
import { getDictionary, interpolate, isLocale, type Locale } from "@/lib/i18n";
import {
  formatMembershipPeriod,
  getDisplayMembership,
  inferCorporateTeamJoinYear,
  inferCorporateTeamTenureYear,
  isCurrentMembership,
  isMembershipPeriodUnknown,
  isSchoolOrganizationType,
} from "@/lib/membership";
import {
  buildOrganizationEkidenTrends,
  buildPersonPbSummary,
  classifyLegAward,
  pickPrimaryPbDisplay,
  type AnalyticsLegResult,
  type AnalyticsTeamResult,
  type PipelineAthleteItem,
  type PipelineGroupData,
  type PipelineTargetItem,
} from "@/lib/organization-analytics";
import {
  buildCurrentMemberGroups,
  buildFormerMemberGroups,
  getRosterCopy,
  type OrganizationMemberGroup,
  type OrganizationMemberItem,
  type OrganizationMemberRelatedOrg,
  type RosterMemberEntry,
} from "@/lib/organization-roster";
import { shouldIndexOrganizationPage } from "@/lib/seo";
import { isInactiveCorporateTeam } from "@/lib/public-organizations";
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

function getPrefectureRosterTabLabel(locale: Locale): string {
  switch (locale) {
    case "zh":
      return "收录代表选手";
    case "zh-Hant":
      return "收錄代表選手";
    case "en":
      return "Recorded Runners";
    case "ko":
      return "수록 대표 선수";
    case "ja":
    default:
      return "代表出走選手（収録）";
  }
}

function formatEditionYearGroupLabel(year: number, locale: Locale): string {
  switch (locale) {
    case "zh":
      return `${year}年大会`;
    case "zh-Hant":
      return `${year}年大會`;
    case "en":
      return `${year} Edition`;
    case "ko":
      return `${year}년 대회`;
    case "ja":
    default:
      return `${year}年大会`;
  }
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

  if (
    !shouldIndexOrganizationPage({
      slug,
      type: organization.type,
      memberships: organization._count.memberships,
      raceResults: organization._count.raceResults,
      teamResults: organization._count.teamCompetitionResults,
    })
  ) {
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
          person: {
            include: {
              personalBests: {
                where: {
                  discipline: { in: ["m3000", "m5000", "m10000", "half_marathon", "marathon"] },
                  markMillis: { gt: 0 },
                },
                select: {
                  discipline: true,
                  mark: true,
                  markMillis: true,
                },
              },
            },
          },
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
          legSnapshots: {
            select: {
              leg: true,
              cumulativeRank: true,
              cumulativeMark: true,
            },
            orderBy: { leg: "asc" },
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
  const isPrefectureRep = organization.type === "prefecture_representative";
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
  const personIds = Array.from(new Set(organization.memberships.map((m) => m.personId)));

  // Batch fetch cross-stage memberships & ekiden leg race results in parallel
  const [relatedMemberships, orgLegRaceResults] = await Promise.all([
    personIds.length > 0
      ? prisma.membership.findMany({
          where: {
            personId: { in: personIds },
            organizationId: { not: organization.id },
            organization: {
              type: { in: ["junior_high_school", "high_school", "university", "corporate_team"] },
            },
          },
          select: {
            personId: true,
            startDate: true,
            endDate: true,
            startYear: true,
            endYear: true,
            endState: true,
            role: true,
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
      : Promise.resolve([]),
    prisma.raceResult.findMany({
      where: {
        organizationId: organization.id,
        isStarter: true,
        race: {
          ...NON_ENTRY_RACE_WHERE,
          leg: { not: null },
        },
      },
      select: {
        id: true,
        personId: true,
        rank: true,
        mark: true,
        markMillis: true,
        gradeAtRace: true,
        notes: true,
        isStarter: true,
        race: {
          select: {
            leg: true,
            name: true,
            competitionEditionId: true,
            competitionEdition: {
              select: {
                year: true,
                isListed: true,
              },
            },
          },
        },
        person: {
          select: {
            id: true,
            slug: true,
            displayNameJa: true,
            displayNameKana: true,
            displayNameRoman: true,
            displayNameZh: true,
            displayNameEn: true,
            directoryScore: true,
          },
        },
      },
      orderBy: [{ race: { leg: "asc" } }, { rank: "asc" }, { markMillis: "asc" }],
    }),
  ]);

  // Index leg awards & expandable legs by editionId
  const snapshotLookupByEdition = new Map<string, Map<number, { rank: number | null; mark: string | null }>>();
  for (const res of ekidenResults) {
    if (res.legSnapshots.length === 0) continue;
    const existing = snapshotLookupByEdition.get(res.competitionEditionId);
    if (!existing) {
      const map = new Map<number, { rank: number | null; mark: string | null }>();
      for (const snap of res.legSnapshots) {
        map.set(snap.leg, { rank: snap.cumulativeRank, mark: snap.cumulativeMark });
      }
      snapshotLookupByEdition.set(res.competitionEditionId, map);
    }
  }

  const legAwardPersonIds = new Set<string>();
  const legsByEditionId: Record<string, AnalyticsLegResult[]> = {};

  for (const rr of orgLegRaceResults) {
    if (rr.race.leg == null) continue;
    const { isLegWinner, isLegRecord } = classifyLegAward({
      leg: rr.race.leg,
      rank: rr.rank,
      notes: rr.notes,
      isStarter: rr.isStarter,
    });
    if (isLegWinner) {
      legAwardPersonIds.add(rr.personId);
    }

    if (rr.race.competitionEdition.isListed) {
      const editionId = rr.race.competitionEditionId;
      const snap = snapshotLookupByEdition.get(editionId)?.get(rr.race.leg);
      const list = legsByEditionId[editionId] ?? [];
      list.push({
        id: rr.id,
        competitionEditionId: editionId,
        leg: rr.race.leg,
        raceName: rr.race.name,
        personId: rr.person.id,
        personSlug: rr.person.slug,
        personName: localizePersonName(rr.person, locale),
        gradeAtRace: rr.gradeAtRace,
        rank: rr.rank,
        mark: rr.mark ? formatRaceMark(rr.mark, locale) : null,
        markMillis: rr.markMillis,
        notes: rr.notes,
        isStarter: rr.isStarter,
        isLegWinner,
        isLegRecord,
        cumulativeRank: snap?.rank ?? null,
        cumulativeMark: snap?.mark ?? null,
      });
      legsByEditionId[editionId] = list;
    }
  }

  // Build PB summaries and person lookup
  const pbSummaryByPersonId = new Map<string, ReturnType<typeof buildPersonPbSummary>>();
  const personById = new Map<string, (typeof organization.memberships)[number]["person"]>();
  for (const m of organization.memberships) {
    if (!personById.has(m.personId)) {
      personById.set(m.personId, m.person);
      pbSummaryByPersonId.set(m.personId, buildPersonPbSummary(m.person.personalBests));
    }
  }

  // Group related memberships by personId for card badges & lineage pipeline
  const relatedByPersonId = new Map<string, typeof relatedMemberships>();
  for (const rm of relatedMemberships) {
    const list = relatedByPersonId.get(rm.personId) ?? [];
    list.push(rm);
    relatedByPersonId.set(rm.personId, list);
  }

  const orgType = organization.type;

  function pickRelatedOrgForCard(
    personId: string,
    isFormer: boolean,
  ): OrganizationMemberRelatedOrg | undefined {
    const rels = relatedByPersonId.get(personId);
    if (!rels || rels.length === 0) return undefined;

    const pickByTypes = (
      types: OrganizationType[],
      direction: "from" | "to",
    ): OrganizationMemberRelatedOrg | undefined => {
      for (const targetType of types) {
        const candidates = rels.filter((r) => r.organization.type === targetType);
        if (candidates.length === 0) continue;
        // Prefer active / latest membership
        const sorted = [...candidates].sort((a, b) => {
          const aCur = Number(isCurrentMembership(a, now));
          const bCur = Number(isCurrentMembership(b, now));
          if (aCur !== bCur) return bCur - aCur;
          const aYr = a.endYear ?? a.startYear ?? 0;
          const bYr = b.endYear ?? b.startYear ?? 0;
          return bYr - aYr;
        });
        const chosen = sorted[0];
        const theme = getTasukiTheme(chosen.organization.nameJa, chosen.organization.type);
        return {
          slug: chosen.organization.slug,
          name: localizeOrganizationName(chosen.organization, locale),
          color: theme.primary,
          direction,
        };
      }
      return undefined;
    };

    if (!isFormer) {
      if (orgType === "university") {
        return pickByTypes(["high_school", "junior_high_school"], "from");
      }
      if (orgType === "corporate_team") {
        return pickByTypes(["university", "high_school"], "from");
      }
      if (orgType === "high_school") {
        return pickByTypes(["junior_high_school"], "from");
      }
      return undefined;
    }

    // Former member (OB): show where they went next if available, else origin
    if (orgType === "university") {
      return pickByTypes(["corporate_team"], "to") ?? pickByTypes(["high_school"], "from");
    }
    if (orgType === "high_school") {
      return pickByTypes(["corporate_team", "university"], "to");
    }
    if (orgType === "junior_high_school") {
      return pickByTypes(["university", "high_school"], "to");
    }
    if (orgType === "corporate_team") {
      return pickByTypes(["university", "high_school"], "from");
    }
    return undefined;
  }

  // Build Drill-Down Lineage Pipeline Groups
  const pipelineTargetDefs: Array<{
    type: "high_school" | "university" | "corporate_team";
    direction: "upstream" | "downstream";
    title: Record<Locale, string>;
  }> =
    organization.type === "junior_high_school"
      ? [
          {
            type: "high_school",
            direction: "downstream",
            title: { ja: "主な進学先高校", zh: "主要升学高中", "zh-Hant": "主要升學高中", en: "Top High School Destinations", ko: "주요 진학 고교" },
          },
          {
            type: "university",
            direction: "downstream",
            title: { ja: "主な進学先大学", zh: "主要升学大学", "zh-Hant": "主要升學大學", en: "Top University Destinations", ko: "주요 진학 대학" },
          },
        ]
      : organization.type === "high_school"
        ? [
            {
              type: "university",
              direction: "downstream",
              title: { ja: "主な進学先大学", zh: "主要升学大学", "zh-Hant": "主要升學大學", en: "Top University Destinations", ko: "주요 진학 대학" },
            },
            {
              type: "corporate_team",
              direction: "downstream",
              title: { ja: "主な実業団進路", zh: "主要实业团去向", "zh-Hant": "主要實業團去向", en: "Top Corporate Teams", ko: "주요 실업팀 진로" },
            },
          ]
        : organization.type === "university"
          ? [
              {
                type: "high_school",
                direction: "upstream",
                title: { ja: "主な出身高校", zh: "主要出身高中", "zh-Hant": "主要出身高中", en: "Top Feeder High Schools", ko: "주요 출신 고교" },
              },
              {
                type: "corporate_team",
                direction: "downstream",
                title: { ja: "主な実業団進路", zh: "主要实业团去向", "zh-Hant": "主要實業團去向", en: "Top Corporate Destinations", ko: "주요 실업팀 진로" },
              },
            ]
          : organization.type === "corporate_team"
            ? [
                {
                  type: "university",
                  direction: "upstream",
                  title: { ja: "主な出身大学", zh: "主要出身大学", "zh-Hant": "主要出身大學", en: "Top Feeder Universities", ko: "주요 출신 대학" },
                },
                {
                  type: "high_school",
                  direction: "upstream",
                  title: { ja: "主な出身高校", zh: "主要出身高中", "zh-Hant": "主要出身高中", en: "Top Feeder High Schools", ko: "주요 출신 고교" },
                },
              ]
            : [];

  const pipelineGroups: PipelineGroupData[] = pipelineTargetDefs
    .map((groupDef) => {
      const byTargetOrg = new Map<
        string,
        {
          org: (typeof relatedMemberships)[number]["organization"];
          athletesByPerson: Map<string, PipelineAthleteItem>;
        }
      >();

      for (const row of relatedMemberships) {
        if (row.organization.type !== groupDef.type) continue;
        const person = personById.get(row.personId);
        if (!person) continue;

        const isActiveAtTarget = isCurrentMembership(row, now);

        const bucket = byTargetOrg.get(row.organization.id) ?? {
          org: row.organization,
          athletesByPerson: new Map<string, PipelineAthleteItem>(),
        };

        const existingAthlete = bucket.athletesByPerson.get(row.personId);
        if (!existingAthlete || (isActiveAtTarget && !existingAthlete.isActiveAtTarget)) {
          const pbs = pbSummaryByPersonId.get(row.personId) ?? {};
          const primaryPb = pickPrimaryPbDisplay(pbs, row.organization.type);
          bucket.athletesByPerson.set(row.personId, {
            id: person.id,
            slug: person.slug,
            name: localizePersonName(person, locale),
            isActiveAtTarget,
            periodAtTarget: formatMembershipPeriod(row, locale),
            pbLabel: primaryPb?.fullText,
            directoryScore: person.directoryScore,
          });
        }
        byTargetOrg.set(row.organization.id, bucket);
      }

      const items: PipelineTargetItem[] = [...byTargetOrg.values()]
        .map((entry) => {
          const athletes = [...entry.athletesByPerson.values()].sort(
            (a, b) =>
              Number(b.isActiveAtTarget) - Number(a.isActiveAtTarget) ||
              b.directoryScore - a.directoryScore ||
              a.name.localeCompare(b.name, "ja"),
          );
          const activeAtTargetCount = athletes.filter((a) => a.isActiveAtTarget).length;
          const theme = getTasukiTheme(entry.org.nameJa, entry.org.type);
          const [leftSlug, rightSlug] =
            groupDef.direction === "upstream"
              ? [entry.org.slug, organization.slug]
              : [organization.slug, entry.org.slug];

          return {
            orgId: entry.org.id,
            slug: entry.org.slug,
            name: localizeOrganizationName(entry.org, locale),
            type: entry.org.type,
            color: theme.primary,
            count: athletes.length,
            activeAtTargetCount,
            relationsLabHref: `/${locale}/relations-lab?tab=intersection&left=${encodeURIComponent(leftSlug)}&right=${encodeURIComponent(rightSlug)}`,
            athletes,
          };
        })
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "ja"))
        .slice(0, 6);

      return {
        type: groupDef.type,
        direction: groupDef.direction,
        title: groupDef.title[locale] ?? groupDef.title.ja,
        items,
      };
    })
    .filter((group) => group.items.length > 0);

  // Build Ekiden Trends
  const analyticsTeamResults: AnalyticsTeamResult[] = ekidenResults.map((result) => ({
    id: result.id,
    competitionEditionId: result.competitionEditionId,
    competitionSlug: result.competitionEdition.competition.slug,
    competitionName: localizeCompetitionName(result.competitionEdition.competition, locale),
    editionYear: result.competitionEdition.year,
    editionNumber: result.competitionEdition.editionNumber,
    finalRank: result.finalRank,
    finalMark: result.finalMark ? formatRaceMark(result.finalMark, locale) : null,
    notes: result.notes,
    squadLabel: result.squadLabel,
  }));

  const ekidenTrendData = buildOrganizationEkidenTrends(analyticsTeamResults);

  // Highlighted people sorted by directoryScore (not arbitrary startDate!)
  const highlightedPeople = (() => {
    if (organization.memberships.length > 0) {
      const uniquePeople = new Map<string, (typeof organization.memberships)[number]["person"]>();
      for (const m of organization.memberships) {
        if (!uniquePeople.has(m.person.id)) {
          uniquePeople.set(m.person.id, m.person);
        }
      }
      return [...uniquePeople.values()]
        .sort((a, b) => b.directoryScore - a.directoryScore || a.displayNameJa.localeCompare(b.displayNameJa, "ja"))
        .slice(0, 8);
    }
    if (isPrefectureRep) {
      const uniquePeople = new Map<string, (typeof orgLegRaceResults)[number]["person"]>();
      for (const rr of orgLegRaceResults) {
        if (!uniquePeople.has(rr.person.id)) {
          uniquePeople.set(rr.person.id, rr.person);
        }
      }
      return [...uniquePeople.values()]
        .sort((a, b) => b.directoryScore - a.directoryScore || a.displayNameJa.localeCompare(b.displayNameJa, "ja"))
        .slice(0, 8);
    }
    return [];
  })();

  const highlightedEditions = Array.from(
    new Map(
      ekidenResults.map((result) => [
        result.competitionEditionId,
        localizeCompetitionEditionName(result.competitionEdition, locale),
      ]),
    ).values(),
  ).slice(0, 5);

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
    dissolutionDate:
      isInactiveCorporateTeam(organization) && organization.dissolvedAt
        ? formatDate(organization.dissolvedAt)
        : undefined,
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

  // Build Enriched Roster Panel Tabs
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

  const isSchoolOrg = isSchoolOrganizationType(organization.type);
  const toRosterEntry = (
    membership: (typeof organization.memberships)[number],
    linkType: string,
    isFormer: boolean,
    customPeriod?: string,
  ): RosterMemberEntry => {
    const name = localizePersonName(membership.person, locale);
    const pbs = pbSummaryByPersonId.get(membership.personId) ?? {};
    const primaryPb = pickPrimaryPbDisplay(pbs, organization.type);
    const relatedOrg = pickRelatedOrgForCard(membership.personId, isFormer);
    const corporateTenureYear =
      !isFormer &&
      !customPeriod &&
      organization.type === "corporate_team" &&
      isCurrentMembership(membership, now)
        ? inferCorporateTeamTenureYear(membership, now)
        : null;
    const corporateJoinYear =
      corporateTenureYear != null ? inferCorporateTeamJoinYear(membership) : null;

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
          relatedOrg?.name,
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
        directoryScore: membership.person.directoryScore,
        gradeOrCohortLabel:
          corporateTenureYear != null
            ? formatCorporateTenureLabel(corporateTenureYear, locale)
            : undefined,
        gradeOrCohortTitle:
          corporateJoinYear != null
            ? formatCorporateJoinYearTooltip(corporateJoinYear, locale)
            : undefined,
        primaryPbLabel: primaryPb?.fullText,
        pbs: {
          m5000: pbs.m5000 ? { mark: pbs.m5000.mark, ms: pbs.m5000.markMillis } : null,
          m10000: pbs.m10000 ? { mark: pbs.m10000.mark, ms: pbs.m10000.markMillis } : null,
          half_marathon: pbs.half_marathon
            ? { mark: pbs.half_marathon.mark, ms: pbs.half_marathon.markMillis }
            : null,
          marathon: pbs.marathon ? { mark: pbs.marathon.mark, ms: pbs.marathon.markMillis } : null,
        },
        relatedOrg,
        hasLegAward: legAwardPersonIds.has(membership.personId),
      },
    };
  };

  let memberPanelTabs: Array<{
    key: "current" | "former" | "unknown";
    label: string;
    items: OrganizationMemberItem[];
    groups?: OrganizationMemberGroup[];
    showGroupFilter?: boolean;
    initialVisibleGroupCount?: number;
  }>;

  if (isPrefectureRep && organization.memberships.length === 0 && orgLegRaceResults.length > 0) {
    // Fallback roster for the 47 prefecture_representative pages powered by RaceResult!
    const latestAppearanceByPerson = new Map<
      string,
      {
        year: number;
        leg: number;
        person: (typeof orgLegRaceResults)[number]["person"];
        years: Set<number>;
      }
    >();

    for (const rr of orgLegRaceResults) {
      const year = rr.race.competitionEdition.year;
      const existing = latestAppearanceByPerson.get(rr.personId);
      if (!existing) {
        latestAppearanceByPerson.set(rr.personId, {
          year,
          leg: rr.race.leg ?? 0,
          person: rr.person,
          years: new Set([year]),
        });
      } else {
        existing.years.add(year);
        if (year > existing.year) {
          existing.year = year;
          existing.leg = rr.race.leg ?? existing.leg;
        }
      }
    }

    const prefPersonIds = Array.from(latestAppearanceByPerson.keys());
    const prefPeopleDetails = await prisma.person.findMany({
      where: { id: { in: prefPersonIds } },
      select: {
        id: true,
        personalBests: {
          where: {
            discipline: { in: ["m3000", "m5000", "m10000", "half_marathon", "marathon"] },
            markMillis: { gt: 0 },
          },
          select: {
            discipline: true,
            mark: true,
            markMillis: true,
          },
        },
        memberships: {
          include: {
            organization: true,
          },
        },
      },
    });
    const prefDetailById = new Map(prefPeopleDetails.map((p) => [p.id, p]));

    const byYear = new Map<number, OrganizationMemberItem[]>();
    const allPrefItems: OrganizationMemberItem[] = [];

    for (const entry of latestAppearanceByPerson.values()) {
      const name = localizePersonName(entry.person, locale);
      const detail = prefDetailById.get(entry.person.id);
      const pbs = buildPersonPbSummary(detail?.personalBests ?? []);
      const primaryPb = pickPrimaryPbDisplay(pbs, "university");
      const displayMem = getDisplayMembership(detail?.memberships ?? [], now);
      const relatedOrg: OrganizationMemberRelatedOrg | undefined = displayMem
        ? {
            slug: displayMem.organization.slug,
            name: localizeOrganizationName(displayMem.organization, locale),
            color: getTasukiTheme(displayMem.organization.nameJa, displayMem.organization.type).primary,
            direction: "from",
          }
        : undefined;

      const sortedYears = [...entry.years].sort((a, b) => b - a);
      const item: OrganizationMemberItem = {
        id: `pref-${entry.person.id}`,
        slug: entry.person.slug,
        name,
        searchText: [
          name,
          entry.person.displayNameJa,
          entry.person.displayNameKana,
          entry.person.displayNameRoman,
          entry.person.displayNameZh,
          entry.person.displayNameEn,
          relatedOrg?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        roleLabel: "",
        period: sortedYears.length > 1 ? `${sortedYears[sortedYears.length - 1]}-${sortedYears[0]}` : String(entry.year),
        linkType: "organization_prefecture_player",
        directoryScore: entry.person.directoryScore,
        gradeOrCohortLabel: `${entry.year}`,
        primaryPbLabel: primaryPb?.fullText,
        pbs: {
          m5000: pbs.m5000 ? { mark: pbs.m5000.mark, ms: pbs.m5000.markMillis } : null,
          m10000: pbs.m10000 ? { mark: pbs.m10000.mark, ms: pbs.m10000.markMillis } : null,
          half_marathon: pbs.half_marathon
            ? { mark: pbs.half_marathon.mark, ms: pbs.half_marathon.markMillis }
            : null,
          marathon: pbs.marathon ? { mark: pbs.marathon.mark, ms: pbs.marathon.markMillis } : null,
        },
        relatedOrg,
        hasLegAward: legAwardPersonIds.has(entry.person.id),
      };

      allPrefItems.push(item);
      const bucket = byYear.get(entry.year) ?? [];
      bucket.push(item);
      byYear.set(entry.year, bucket);
    }

    const prefGroups: OrganizationMemberGroup[] = [...byYear.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([year, items]) => ({
        key: `pref-year-${year}`,
        label: formatEditionYearGroupLabel(year, locale),
        kind: "cohort",
        items: items.sort((a, b) => (b.directoryScore ?? 0) - (a.directoryScore ?? 0)),
      }));

    memberPanelTabs = [
      {
        key: "current",
        label: getPrefectureRosterTabLabel(locale),
        items: allPrefItems.sort((a, b) => (b.directoryScore ?? 0) - (a.directoryScore ?? 0)),
        groups: prefGroups,
        initialVisibleGroupCount: 5,
      },
    ];
  } else {
    const currentRosterEntries = currentMemberships.map((membership) =>
      toRosterEntry(membership, "organization_current_player", false),
    );
    const formerRosterEntries = formerMemberships.map((membership) =>
      toRosterEntry(membership, "organization_former_player", true),
    );
    const unknownRosterItems = unknownMemberships
      .map(
        (membership) =>
          toRosterEntry(
            membership,
            "organization_unknown_period_player",
            false,
            membership.startYear != null
              ? `${membership.startYear} - ?`
              : dictionary.organizations.unknownPeriodLabel,
          ).item,
      )
      .sort((a, b) => (b.directoryScore ?? 0) - (a.directoryScore ?? 0));

    const hideEmptyCurrentTab =
      isInactiveCorporateTeam(organization) && currentRosterEntries.length === 0;

    memberPanelTabs = [
      ...(hideEmptyCurrentTab
        ? []
        : [
            {
              key: "current" as const,
              label: dictionary.organizations.currentPeople,
              items: currentRosterEntries
                .map((entry) => entry.item)
                .sort((a, b) => (b.directoryScore ?? 0) - (a.directoryScore ?? 0)),
              groups: buildCurrentMemberGroups(currentRosterEntries, organization.type, locale, now),
              showGroupFilter: isSchoolOrg,
            },
          ]),
      {
        key: "former",
        label: dictionary.organizations.formerPeople,
        items: formerRosterEntries
          .map((entry) => entry.item)
          .sort((a, b) => (b.directoryScore ?? 0) - (a.directoryScore ?? 0)),
        groups: buildFormerMemberGroups(formerRosterEntries, organization.type, locale, now),
        initialVisibleGroupCount: isSchoolOrg ? 5 : undefined,
      },
      {
        key: "unknown",
        label: dictionary.organizations.unknownPeriodPeople,
        items: unknownRosterItems,
      },
    ];
  }

  const ekidenHistoryRows: EkidenHistoryRow[] = ekidenResults.map((result) => {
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

    return {
      id: result.id,
      competitionEditionId: result.competitionEditionId,
      editionSlug: ed.slug,
      competitionName: localizeCompetitionName(ed.competition, locale),
      squadLabel: result.squadLabel,
      editionLabel,
      finalRank: result.finalRank,
      rankLabel:
        formatRankWithNotes(result.finalRank, result.notes, locale) || dictionary.common.emptyDash,
      finalMark: result.finalMark
        ? formatRaceMark(result.finalMark, locale)
        : dictionary.common.emptyDash,
    };
  });

  const rosterCopy = getRosterCopy(locale);
  const tasukiTheme = getTasukiTheme(organization.nameJa, organization.type);
  const ekiden2027Spotlight = await getOrganizationEkiden2027Spotlight(organization.slug);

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

          {/* 1. Team Tasuki Light Editorial Hero + Processed Squad KPIs */}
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
                    {isInactiveCorporateTeam(organization) ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-100 px-3.5 py-1 text-xs font-bold text-amber-950">
                        <Archive className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {organization.dissolvedAt
                          ? interpolate(dictionary.organizations.inactiveWithDate, {
                              date: formatDate(organization.dissolvedAt),
                            })
                          : dictionary.organizations.inactiveBadge}
                      </span>
                    ) : null}
                  </div>
                  <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0c1117] sm:text-5xl">
                    {localizedOrgName}
                  </h1>
                  {isInactiveCorporateTeam(organization) ? (
                    <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-amber-300/90 bg-amber-50/95 px-4 py-3 text-sm font-semibold text-amber-950">
                      <Archive className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                      <span>
                        {organization.dissolvedAt
                          ? interpolate(dictionary.organizations.inactiveNoticeWithDate, {
                              date: formatDate(organization.dissolvedAt),
                            })
                          : dictionary.organizations.inactiveNotice}
                      </span>
                    </div>
                  ) : null}
                  <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600">
                    {organizationSummary}
                  </p>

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
            </div>
          </header>

          {/* 1.5. 2027 New Year & Hakone Ekiden Entry/Lineup Spotlight */}
          {ekiden2027Spotlight ? (
            <OrganizationEkiden2027SpotlightCard
              locale={locale}
              spotlight={ekiden2027Spotlight}
              accentColor={tasukiTheme.primary}
            />
          ) : null}

          {/* 2. Drill-down Lineage & Talent Pipeline */}
          <OrganizationLineagePanel
            locale={locale}
            organizationSlug={organization.slug}
            groups={pipelineGroups}
            relationsLabTitle={dictionary.relationsLab.title}
          />

          {/* 3. High-Density Roster + PB Leaderboard */}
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

          {/* 4. Ekiden Trend Chart + Expandable Leg Lineups */}
          <OrganizationEkidenHistoryPanel
            locale={locale}
            title={dictionary.organizations.ekidenResults}
            emptyText={dictionary.organizations.emptyEkidenResults}
            headers={{
              competition: dictionary.organizations.competition,
              edition: dictionary.organizations.edition,
              finalRank: dictionary.organizations.finalRank,
              finalMark: dictionary.organizations.finalMark,
            }}
            rows={ekidenHistoryRows}
            legsByEditionId={legsByEditionId}
            trendData={ekidenTrendData}
          />
        </div>
      </main>
    </div>
  );
}
