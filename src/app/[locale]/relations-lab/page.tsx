import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import {
  computePersonPickerScore,
  dedupeAndSortMemberships,
  type CompactMembershipTuple,
  type CompactRelationsLabData,
  type CompactRelationsLabOrganization,
  type RelationsLabMembership,
  type RelationsLabOrganization,
  type RelationsLabOrgType,
} from "@/lib/relations-lab";
import { RelationsLab } from "@/components/relations-lab";
import { SiteHeader } from "@/components/site-header";
import { getCachedValue } from "@/lib/server-cache";
import { buildPageMetadata } from "@/lib/site";

// Keep Relations Lab on its own long TTL cache rather than tying to `player-detail`
// scope invalidations, which churn every few minutes during governance imports.
const RELATIONS_LAB_RAW_TTL_MS = 1000 * 60 * 30;
const RELATIONS_LAB_LOCALE_TTL_MS = 1000 * 60 * 30;

type RawOrganizationRow = {
  id: string;
  nameJa: string;
  nameKana: string | null;
  nameRoman: string | null;
  nameZh: string | null;
  nameEn: string | null;
  type: RelationsLabOrgType;
  count: number;
};

type RawMembershipRow = {
  personId: string;
  slug: string;
  displayNameJa: string;
  displayNameKana: string | null;
  displayNameRoman: string | null;
  displayNameZh: string | null;
  displayNameEn: string | null;
  organizationId: string;
  startYear: number | null;
  endYear: number | null;
  endState: string | null;
};

type RawRelationsLabSnapshot = {
  organizations: RawOrganizationRow[];
  people: Array<{
    id: string;
    slug: string;
    displayNameJa: string;
    displayNameKana: string | null;
    displayNameRoman: string | null;
    displayNameZh: string | null;
    displayNameEn: string | null;
    memberships: RelationsLabMembership[];
  }>;
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDictionary(locale).relationsLab;
  return buildPageMetadata({ title: copy.title, description: copy.description, path: "/relations-lab", locale });
}

async function getRawRelationsLabSnapshot(): Promise<RawRelationsLabSnapshot> {
  return getCachedValue("relations-lab:v3:raw", RELATIONS_LAB_RAW_TTL_MS, async () => {
    const [organizations, membershipRows] = await Promise.all([
      prisma.$queryRaw<RawOrganizationRow[]>`
        SELECT
          o.id,
          o."nameJa",
          o."nameKana",
          o."nameRoman",
          o."nameZh",
          o."nameEn",
          o.type::text AS type,
          COUNT(DISTINCT m."personId")::int AS count
        FROM public."Organization" o
        JOIN public."Membership" m
          ON m."organizationId" = o.id
         AND m.role = 'athlete'
        JOIN public."Person" p
          ON p.id = m."personId"
         AND p.type = 'athlete'
        WHERE o.type IN ('high_school', 'university', 'corporate_team')
        GROUP BY o.id
        HAVING COUNT(DISTINCT m."personId") >= 3
        ORDER BY count DESC, o."nameJa" ASC
      `,
      // Only transfer memberships for athletes belonging to >= 2 eligible organizations,
      // eliminating ~67% single-organization deadweight from both SQL transfer and RSC payload.
      prisma.$queryRaw<RawMembershipRow[]>`
        WITH eligible_orgs AS (
          SELECT o.id
          FROM public."Organization" o
          JOIN public."Membership" m
            ON m."organizationId" = o.id
           AND m.role = 'athlete'
          JOIN public."Person" p
            ON p.id = m."personId"
           AND p.type = 'athlete'
          WHERE o.type IN ('high_school', 'university', 'corporate_team')
          GROUP BY o.id
          HAVING COUNT(DISTINCT m."personId") >= 3
        ),
        multi_org_people AS (
          SELECT m."personId"
          FROM public."Membership" m
          JOIN eligible_orgs eo ON eo.id = m."organizationId"
          JOIN public."Person" p
            ON p.id = m."personId"
           AND p.type = 'athlete'
          WHERE m.role = 'athlete'
          GROUP BY m."personId"
          HAVING COUNT(DISTINCT m."organizationId") >= 2
        )
        SELECT
          p.id AS "personId",
          p.slug,
          p."displayNameJa",
          p."displayNameKana",
          p."displayNameRoman",
          p."displayNameZh",
          p."displayNameEn",
          m."organizationId",
          COALESCE(EXTRACT(YEAR FROM m."startDate")::int, m."startYear") AS "startYear",
          COALESCE(EXTRACT(YEAR FROM m."endDate")::int, m."endYear") AS "endYear",
          m."endState"::text AS "endState"
        FROM public."Membership" m
        JOIN eligible_orgs eo ON eo.id = m."organizationId"
        JOIN multi_org_people mp ON mp."personId" = m."personId"
        JOIN public."Person" p ON p.id = m."personId"
        WHERE m.role = 'athlete'
      `,
    ]);

    const peopleMap = new Map<string, RawRelationsLabSnapshot["people"][number]>();
    for (const row of membershipRows) {
      let person = peopleMap.get(row.personId);
      if (!person) {
        person = {
          id: row.personId,
          slug: row.slug,
          displayNameJa: row.displayNameJa,
          displayNameKana: row.displayNameKana,
          displayNameRoman: row.displayNameRoman,
          displayNameZh: row.displayNameZh,
          displayNameEn: row.displayNameEn,
          memberships: [],
        };
        peopleMap.set(row.personId, person);
      }
      person.memberships.push({
        org: row.organizationId,
        start: row.startYear === null ? null : Number(row.startYear),
        end: row.endYear === null ? null : Number(row.endYear),
        ongoing: row.endState === "ongoing",
      });
    }

    return {
      organizations: organizations.map((org) => ({
        ...org,
        count: Number(org.count),
      })),
      people: [...peopleMap.values()],
    };
  });
}

async function getRelationsLabData(locale: Locale): Promise<CompactRelationsLabData> {
  return getCachedValue(`relations-lab:v3:${locale}`, RELATIONS_LAB_LOCALE_TTL_MS, async () => {
    const raw = await getRawRelationsLabSnapshot();

    const organizationsFull: RelationsLabOrganization[] = raw.organizations.map((org) => ({
      id: org.id,
      name: localizeOrganizationName(org, locale),
      nameJa: org.nameJa,
      type: org.type,
      count: org.count,
    }));

    const organizations: CompactRelationsLabOrganization[] = organizationsFull.map((org) => ({
      id: org.id,
      name: org.name,
      ...(org.name !== org.nameJa ? { nameJa: org.nameJa } : {}),
      type: org.type,
      count: org.count,
    }));

    const orgIndexById = new Map(organizationsFull.map((org, index) => [org.id, index]));
    const orgMap = new Map(organizationsFull.map((org) => [org.id, org]));

    const rankedPeople = raw.people
      .map((person) => {
        const cleanedMemberships = dedupeAndSortMemberships(person.memberships, orgMap);
        const name = localizePersonName(person, locale);
        const score = computePersonPickerScore(
          { nameJa: person.displayNameJa, memberships: cleanedMemberships },
          orgMap,
        );
        const compactMemberships: CompactMembershipTuple[] = [];
        for (const m of cleanedMemberships) {
          const orgIndex = orgIndexById.get(m.org);
          if (orgIndex === undefined) continue;
          compactMemberships.push([orgIndex, m.start, m.end, m.ongoing ? 1 : 0]);
        }

        return {
          score,
          wire: {
            id: person.id,
            slug: person.slug,
            name,
            ...(name !== person.displayNameJa ? { nameJa: person.displayNameJa } : {}),
            m: compactMemberships,
          },
        };
      })
      .filter((entry) => entry.wire.m.length >= 2)
      .sort((a, b) => b.score - a.score || a.wire.name.localeCompare(b.wire.name, locale === "ja" ? "ja" : "en"));

    return {
      organizations,
      people: rankedPeople.map((entry) => entry.wire),
    };
  });
}

export default async function RelationsLabPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await connection();
  const data = await getRelationsLabData(locale);
  return (
    <>
      <SiteHeader locale={locale} path="/relations-lab" />
      <RelationsLab locale={locale} data={data} />
    </>
  );
}
