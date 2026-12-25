import { prisma } from "@/lib/prisma";
import { type Locale } from "@/lib/i18n";
import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import { kanaToRomaji, matchesMultilingualQuery } from "@/lib/multilingual-search";
import {
  computePersonPickerScore,
  dedupeAndSortMemberships,
  findWeightedAthletePath,
  pickDefaultPathPair,
  type CompactMembershipTuple,
  type CompactRelationsLabData,
  type CompactRelationsLabOrganization,
  type PathGraphOrg,
  type PathGraphPerson,
  type PathPersonPreview,
  type RelationsLabMembership,
  type RelationsLabOrganization,
  type RelationsLabOrgType,
  type WeightedPathPersonDetail,
  type WeightedPathResult,
} from "@/lib/relations-lab";
import { getCachedValue } from "@/lib/server-cache";

// Independent 30-minute TTL so governance worker writes don't thrash lab queries.
const RELATIONS_LAB_RAW_TTL_MS = 1000 * 60 * 30;
const RELATIONS_LAB_LOCALE_TTL_MS = 1000 * 60 * 30;

type RawOrganizationRow = {
  id: string;
  slug: string;
  nameJa: string;
  nameKana: string | null;
  nameRoman: string | null;
  nameZh: string | null;
  nameEn: string | null;
  shortName: string | null;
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
  resultCount: number;
  organizationId: string;
  startYear: number | null;
  endYear: number | null;
  endState: string | null;
};

type RawPersonRecord = {
  id: string;
  slug: string;
  displayNameJa: string;
  displayNameKana: string | null;
  displayNameRoman: string | null;
  displayNameZh: string | null;
  displayNameEn: string | null;
  resultCount: number;
  memberships: RelationsLabMembership[];
};

type RawFullSnapshot = {
  organizations: RawOrganizationRow[];
  people: RawPersonRecord[];
};

type IndexedPerson = {
  id: string;
  slug: string;
  name: string;
  nameJa: string;
  score: number;
  resultCount: number;
  primaryOrgName: string | null;
  searchValues: string[];
  memberships: RelationsLabMembership[];
};

type LocaleRelationsLabIndex = {
  organizations: RelationsLabOrganization[];
  orgMap: Map<string, RelationsLabOrganization>;
  people: IndexedPerson[];
  peopleById: Map<string, IndexedPerson>;
  peopleBySlug: Map<string, IndexedPerson>;
  pageData: CompactRelationsLabData;
};

function buildOrgMultilingualSearchText(org: RawOrganizationRow, localizedName: string): string {
  const values = new Set<string>([
    localizedName,
    org.nameJa,
    org.shortName ?? "",
    org.nameKana ?? "",
    org.nameRoman ?? "",
    org.nameZh ?? "",
    org.nameEn ?? "",
    org.slug.replace(/-/g, " "),
    localizeOrganizationName(org, "zh"),
    localizeOrganizationName(org, "zh-Hant"),
    localizeOrganizationName(org, "en"),
    localizeOrganizationName(org, "ko"),
  ]);
  return [...values].filter(Boolean).join(" ");
}

function buildPersonMultilingualSearchValues(person: RawPersonRecord, localizedName: string): string[] {
  const romajiFromKana = person.displayNameKana ? kanaToRomaji(person.displayNameKana) : "";
  const values = new Set<string>([
    localizedName,
    person.displayNameJa,
    person.displayNameKana ?? "",
    person.displayNameRoman ?? "",
    romajiFromKana,
    person.displayNameZh ?? "",
    person.displayNameEn ?? "",
    person.slug.replace(/-/g, " "),
    localizePersonName(person, "zh"),
    localizePersonName(person, "en"),
    localizePersonName(person, "ko"),
  ]);
  return [...values].filter(Boolean);
}

async function getRawFullSnapshot(): Promise<RawFullSnapshot> {
  return getCachedValue("relations-lab:v4:full-raw", RELATIONS_LAB_RAW_TTL_MS, async () => {
    const [organizations, membershipRows] = await Promise.all([
      prisma.$queryRaw<RawOrganizationRow[]>`
        SELECT
          o.id,
          o.slug,
          o."nameJa",
          o."nameKana",
          o."nameRoman",
          o."nameZh",
          o."nameEn",
          o."shortName",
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
        eligible_people AS (
          SELECT DISTINCT m."personId"
          FROM public."Membership" m
          JOIN eligible_orgs eo ON eo.id = m."organizationId"
          JOIN public."Person" p
            ON p.id = m."personId"
           AND p.type = 'athlete'
          WHERE m.role = 'athlete'
        ),
        result_counts AS (
          SELECT rr."personId", COUNT(*)::int AS cnt
          FROM public."RaceResult" rr
          JOIN eligible_people ep ON ep."personId" = rr."personId"
          GROUP BY rr."personId"
        )
        SELECT
          p.id AS "personId",
          p.slug,
          p."displayNameJa",
          p."displayNameKana",
          p."displayNameRoman",
          p."displayNameZh",
          p."displayNameEn",
          COALESCE(rc.cnt, 0)::int AS "resultCount",
          m."organizationId",
          COALESCE(EXTRACT(YEAR FROM m."startDate")::int, m."startYear") AS "startYear",
          COALESCE(EXTRACT(YEAR FROM m."endDate")::int, m."endYear") AS "endYear",
          m."endState"::text AS "endState"
        FROM public."Membership" m
        JOIN eligible_orgs eo ON eo.id = m."organizationId"
        JOIN public."Person" p ON p.id = m."personId"
        LEFT JOIN result_counts rc ON rc."personId" = p.id
        WHERE m.role = 'athlete'
          AND p.type = 'athlete'
      `,
    ]);

    const peopleMap = new Map<string, RawPersonRecord>();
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
          resultCount: Number(row.resultCount),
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

function toPersonPreview(person: IndexedPerson): PathPersonPreview {
  return {
    id: person.id,
    slug: person.slug,
    name: person.name,
    primaryOrgName: person.primaryOrgName,
    orgCount: person.memberships.length,
    resultCount: person.resultCount,
  };
}

async function getLocaleRelationsLabIndex(locale: Locale): Promise<LocaleRelationsLabIndex> {
  return getCachedValue(`relations-lab:v4:index:${locale}`, RELATIONS_LAB_LOCALE_TTL_MS, async () => {
    const raw = await getRawFullSnapshot();

    const organizations: RelationsLabOrganization[] = raw.organizations.map((org) => {
      const name = localizeOrganizationName(org, locale);
      return {
        id: org.id,
        slug: org.slug,
        name,
        nameJa: org.nameJa,
        searchText: buildOrgMultilingualSearchText(org, name),
        type: org.type,
        count: org.count,
      };
    });

    const orgIndexById = new Map(organizations.map((org, index) => [org.id, index]));
    const orgMap = new Map(organizations.map((org) => [org.id, org]));

    const indexedPeople: IndexedPerson[] = raw.people
      .map((person) => {
        const cleanedMemberships = dedupeAndSortMemberships(person.memberships, orgMap);
        const name = localizePersonName(person, locale);
        const score = computePersonPickerScore(
          {
            nameJa: person.displayNameJa,
            memberships: cleanedMemberships,
            resultCount: person.resultCount,
          },
          orgMap,
        );
        const latestMembership = cleanedMemberships.at(-1);
        const primaryOrgName = latestMembership ? (orgMap.get(latestMembership.org)?.name ?? null) : null;

        return {
          id: person.id,
          slug: person.slug,
          name,
          nameJa: person.displayNameJa,
          score,
          resultCount: person.resultCount,
          primaryOrgName,
          searchValues: buildPersonMultilingualSearchValues(person, name),
          memberships: cleanedMemberships,
        };
      })
      .filter((person) => person.memberships.length > 0)
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, locale === "ja" ? "ja" : "en"));

    const peopleById = new Map(indexedPeople.map((p) => [p.id, p]));
    const peopleBySlug = new Map(indexedPeople.map((p) => [p.slug, p]));

    // Wire payload for Tab 1 (Ego + Sankey) & Tab 2 (Intersection):
    // send organizations + ONLY multi-org athletes (>= 2 orgs) to keep RSC payload compact.
    const compactOrganizations: CompactRelationsLabOrganization[] = organizations.map((org) => ({
      id: org.id,
      slug: org.slug,
      name: org.name,
      ...(org.name !== org.nameJa ? { nameJa: org.nameJa } : {}),
      searchText: org.searchText,
      type: org.type,
      count: org.count,
    }));

    const multiOrgPeople = indexedPeople.filter((person) => person.memberships.length >= 2);
    const compactPeople = multiOrgPeople.map((person) => {
      const compactMemberships: CompactMembershipTuple[] = [];
      for (const m of person.memberships) {
        const orgIndex = orgIndexById.get(m.org);
        if (orgIndex === undefined) continue;
        compactMemberships.push([orgIndex, m.start, m.end, m.ongoing ? 1 : 0]);
      }
      return {
        id: person.id,
        slug: person.slug,
        name: person.name,
        ...(person.name !== person.nameJa ? { nameJa: person.nameJa } : {}),
        m: compactMemberships,
      };
    });

    const [defaultAId, defaultBId] = pickDefaultPathPair(
      multiOrgPeople.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        nameJa: p.nameJa,
        score: p.score,
        memberships: p.memberships,
      })),
    );
    const defaultA = defaultAId ? peopleById.get(defaultAId) ?? null : null;
    const defaultB = defaultBId ? peopleById.get(defaultBId) ?? null : null;

    return {
      organizations,
      orgMap,
      people: indexedPeople,
      peopleById,
      peopleBySlug,
      pageData: {
        organizations: compactOrganizations,
        people: compactPeople,
        totalAthleteCount: indexedPeople.length,
        defaultPathPeople: [
          defaultA ? toPersonPreview(defaultA) : null,
          defaultB ? toPersonPreview(defaultB) : null,
        ],
      },
    };
  });
}

export async function getRelationsLabPageData(locale: Locale): Promise<CompactRelationsLabData> {
  const index = await getLocaleRelationsLabIndex(locale);
  return index.pageData;
}

export async function searchRelationsLabPeople({
  locale,
  query,
  minOrg = 3,
  limit = 30,
}: {
  locale: Locale;
  query: string;
  minOrg?: number;
  limit?: number;
}): Promise<PathPersonPreview[]> {
  const index = await getLocaleRelationsLabIndex(locale);
  const eligibleOrgIds = new Set(
    index.organizations.filter((o) => o.count >= minOrg).map((o) => o.id),
  );
  const trimmed = query.trim();
  const cappedLimit = Math.min(Math.max(1, limit), 60);

  if (!trimmed) {
    const out: PathPersonPreview[] = [];
    for (const person of index.people) {
      if (!person.memberships.some((m) => eligibleOrgIds.has(m.org))) continue;
      out.push(toPersonPreview(person));
      if (out.length >= cappedLimit) break;
    }
    return out;
  }

  const lowerTrimmed = trimmed.toLowerCase();
  const matches: Array<{ person: IndexedPerson; rank: number }> = [];

  for (const person of index.people) {
    if (!person.memberships.some((m) => eligibleOrgIds.has(m.org))) continue;
    if (!matchesMultilingualQuery(person.searchValues, trimmed)) continue;

    let bonus = 0;
    const lowerName = person.name.toLowerCase();
    const lowerJa = person.nameJa.toLowerCase();
    if (lowerName === lowerTrimmed || lowerJa === lowerTrimmed) {
      bonus += 500;
    } else if (lowerName.startsWith(lowerTrimmed) || lowerJa.startsWith(lowerTrimmed)) {
      bonus += 200;
    }

    matches.push({ person, rank: person.score + bonus });
  }

  matches.sort((a, b) => b.rank - a.rank || a.person.name.localeCompare(b.person.name, locale === "ja" ? "ja" : "en"));
  return matches.slice(0, cappedLimit).map((entry) => toPersonPreview(entry.person));
}

export async function computeRelationsLabPath({
  locale,
  from,
  to,
  minOrg = 3,
}: {
  locale: Locale;
  from: string;
  to: string;
  minOrg?: number;
}): Promise<WeightedPathResult> {
  const index = await getLocaleRelationsLabIndex(locale);
  const fromPerson = index.peopleBySlug.get(from) ?? index.peopleById.get(from) ?? null;
  const toPerson = index.peopleBySlug.get(to) ?? index.peopleById.get(to) ?? null;

  if (!fromPerson || !toPerson) {
    return {
      found: false,
      samePerson: false,
      from: fromPerson ? toPersonPreview(fromPerson) : null,
      to: toPerson ? toPersonPreview(toPerson) : null,
      hops: [],
      people: [],
    };
  }

  const eligibleOrgs = new Map<string, PathGraphOrg>();
  for (const org of index.organizations) {
    if (org.count >= minOrg) {
      eligibleOrgs.set(org.id, {
        id: org.id,
        slug: org.slug,
        name: org.name,
        nameJa: org.nameJa,
        type: org.type,
      });
    }
  }

  const peopleById = new Map<string, PathGraphPerson>();
  const orgMembers = new Map<string, Array<{ personId: string; membership: RelationsLabMembership }>>();

  for (const person of index.people) {
    const filteredMems = person.memberships.filter((m) => eligibleOrgs.has(m.org));
    if (filteredMems.length === 0) continue;
    // Include all bridge athletes (>= 2 orgs) plus the requested start/end athletes (even if 1 org).
    if (filteredMems.length < 2 && person.id !== fromPerson.id && person.id !== toPerson.id) {
      continue;
    }
    peopleById.set(person.id, {
      id: person.id,
      slug: person.slug,
      name: person.name,
      memberships: filteredMems,
    });
    for (const m of filteredMems) {
      let list = orgMembers.get(m.org);
      if (!list) {
        list = [];
        orgMembers.set(m.org, list);
      }
      list.push({ personId: person.id, membership: m });
    }
  }

  const result = findWeightedAthletePath({
    fromId: fromPerson.id,
    toId: toPerson.id,
    peopleById,
    orgMap: eligibleOrgs,
    orgMembers,
  });

  const pathOrgIds = new Set(result.hops.map((h) => h.orgId));
  const peopleDetails: WeightedPathPersonDetail[] = result.personIds
    .map((pid) => index.peopleById.get(pid))
    .filter((p): p is IndexedPerson => Boolean(p))
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      memberships: p.memberships
        .filter((m) => (pathOrgIds.size === 0 ? eligibleOrgs.has(m.org) : pathOrgIds.has(m.org)))
        .map((m) => {
          const org = index.orgMap.get(m.org)!;
          return {
            orgId: org.id,
            orgSlug: org.slug,
            orgName: org.name,
            orgType: org.type,
            start: m.start,
            end: m.end,
            ongoing: m.ongoing,
          };
        }),
    }));

  return {
    found: result.found,
    samePerson: result.samePerson,
    from: toPersonPreview(fromPerson),
    to: toPersonPreview(toPerson),
    hops: result.hops,
    people: peopleDetails,
  };
}
