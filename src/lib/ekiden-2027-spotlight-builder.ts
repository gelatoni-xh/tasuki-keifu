import type { EkidenLegLineupData, HubLocalizedOrg } from "@/lib/hub-live-status";
import type { NewYear71TeamEntry } from "@/lib/new-year-71-diagnostics";
import type { Hakone103TeamEntry } from "@/lib/seo-hubs";

export type Ekiden2027EditionKey = "hakone-2027" | "new-year-ekiden-2027";

export type Ekiden2027RunnerRole = "starter" | "reserve" | "entry";

export type Ekiden2027SpotlightRunner = {
  personId: string;
  slug: string;
  nameJa: string;
  nameZh: string | null;
  nameEn: string | null;
  displayNameKana: string | null;
  team: HubLocalizedOrg;
  role: Ekiden2027RunnerRole;
  leg: number | null;
  isRaceDayChange: boolean;
  isReplacedOut: boolean;
  replacedFromLeg: number | null;
  isActualLiveRun: boolean;
  liveMark: string | null;
  liveRank: number | null;
  grade: number | null;
  teamTenureYear?: number | null;
  teamJoinedYear?: number | null;
  isCaptain: boolean;
  isRookie: boolean;
  pb10000: string | null;
  pbHalf: string | null;
  secondarySchool?: HubLocalizedOrg | null;
};

export type OrganizationEkiden2027Section = {
  edition: Ekiden2027EditionKey;
  relation: "own-team" | "alumni";
  totalCount: number;
  starterCount: number;
  reserveCount: number;
  teamCount: number;
  hubDeepLinkQuery: string;
  runners: Ekiden2027SpotlightRunner[];
};

export type OrganizationEkiden2027Spotlight = {
  sections: OrganizationEkiden2027Section[];
};

export type PlayerEkiden2027EntryBadge = {
  edition: Ekiden2027EditionKey;
  team: HubLocalizedOrg;
  role: Ekiden2027RunnerRole;
  leg: number | null;
  isRaceDayChange: boolean;
  isReplacedOut: boolean;
  replacedFromLeg: number | null;
  isActualLiveRun: boolean;
  liveMark: string | null;
  liveRank: number | null;
  hubDeepLinkQuery: string;
};

export type Ekiden2027SpotlightIndex = {
  byOrgSlug: Map<string, OrganizationEkiden2027Spotlight>;
  byPersonId: Map<string, PlayerEkiden2027EntryBadge[]>;
};

type RunnerStatusInfo = {
  role: Ekiden2027RunnerRole;
  leg: number | null;
  isRaceDayChange: boolean;
  isReplacedOut: boolean;
  replacedFromLeg: number | null;
  isActualLiveRun: boolean;
  liveMark: string | null;
  liveRank: number | null;
};

function buildLineupStatusMap(lineup: EkidenLegLineupData | null | undefined): Map<string, RunnerStatusInfo> {
  const map = new Map<string, RunnerStatusInfo>();
  if (!lineup?.hasData) return map;

  for (const team of lineup.teams) {
    for (const slot of team.legs) {
      if (!slot.runner) continue;
      map.set(`${team.team.slug}:${slot.runner.personId}`, {
        role: "starter",
        leg: slot.leg,
        isRaceDayChange: slot.isRaceDayChange,
        isReplacedOut: false,
        replacedFromLeg: null,
        isActualLiveRun: slot.isActualLiveRun,
        liveMark: slot.liveMark,
        liveRank: slot.liveRank,
      });
    }
    for (const reserve of team.reserves) {
      const key = `${team.team.slug}:${reserve.personId}`;
      if (map.has(key)) continue;
      map.set(key, {
        role: "reserve",
        leg: null,
        isRaceDayChange: false,
        isReplacedOut: reserve.isReplacedOut,
        replacedFromLeg: reserve.replacedFromLeg,
        isActualLiveRun: false,
        liveMark: null,
        liveRank: null,
      });
    }
  }
  return map;
}

function sortSpotlightRunners(runners: Ekiden2027SpotlightRunner[]): Ekiden2027SpotlightRunner[] {
  const roleOrder: Record<Ekiden2027RunnerRole, number> = { starter: 0, reserve: 1, entry: 2 };
  return [...runners].sort((a, b) => {
    const rd = roleOrder[a.role] - roleOrder[b.role];
    if (rd !== 0) return rd;
    if (a.role === "starter" && b.role === "starter") {
      const ld = (a.leg ?? 99) - (b.leg ?? 99);
      if (ld !== 0) return ld;
    }
    if (a.pb10000 && b.pb10000 && a.pb10000 !== b.pb10000) {
      return a.pb10000.localeCompare(b.pb10000);
    }
    if (a.pb10000 && !b.pb10000) return -1;
    if (!a.pb10000 && b.pb10000) return 1;
    return a.nameJa.localeCompare(b.nameJa, "ja");
  });
}

function makeSection(
  edition: Ekiden2027EditionKey,
  relation: "own-team" | "alumni",
  runners: Ekiden2027SpotlightRunner[],
  hubDeepLinkQuery: string,
): OrganizationEkiden2027Section {
  const sorted = sortSpotlightRunners(runners);
  const starterCount = sorted.filter((r) => r.role === "starter").length;
  const reserveCount = sorted.filter((r) => r.role === "reserve").length;
  const teamCount = new Set(sorted.map((r) => r.team.slug)).size;
  return {
    edition,
    relation,
    totalCount: sorted.length,
    starterCount,
    reserveCount,
    teamCount,
    hubDeepLinkQuery,
    runners: sorted,
  };
}

export function buildEkiden2027SpotlightIndex(input: {
  hakoneTeams: Hakone103TeamEntry[];
  hakoneLineup: EkidenLegLineupData;
  newYearTeams: NewYear71TeamEntry[];
  newYearLineup: EkidenLegLineupData;
}): Ekiden2027SpotlightIndex {
  const byOrgSlug = new Map<string, OrganizationEkiden2027Spotlight>();
  const byPersonId = new Map<string, PlayerEkiden2027EntryBadge[]>();

  const pushOrgSection = (slug: string, section: OrganizationEkiden2027Section) => {
    const existing = byOrgSlug.get(slug);
    if (existing) {
      existing.sections.push(section);
    } else {
      byOrgSlug.set(slug, { sections: [section] });
    }
  };

  const pushPersonBadge = (personId: string, badge: PlayerEkiden2027EntryBadge) => {
    const list = byPersonId.get(personId) ?? [];
    if (!list.some((b) => b.edition === badge.edition && b.team.slug === badge.team.slug)) {
      list.push(badge);
      byPersonId.set(personId, list);
    }
  };

  const hakoneStatus = buildLineupStatusMap(input.hakoneLineup);
  const hakoneByHighSchool = new Map<string, Ekiden2027SpotlightRunner[]>();

  for (const team of input.hakoneTeams) {
    const teamOrg: HubLocalizedOrg = {
      slug: team.slug,
      nameJa: team.nameJa,
      nameKana: team.nameKana,
      nameRoman: team.nameRoman,
      nameZh: team.nameZh,
      nameEn: team.nameEn,
      type: team.type,
      hasOrgPage: team.hasOrgPage ?? true,
    };

    const ownRunners: Ekiden2027SpotlightRunner[] = [];
    for (const r of team.runners) {
      const st = hakoneStatus.get(`${team.slug}:${r.personId}`) ?? {
        role: "entry" as const,
        leg: null,
        isRaceDayChange: false,
        isReplacedOut: false,
        replacedFromLeg: null,
        isActualLiveRun: false,
        liveMark: null,
        liveRank: null,
      };
      const runner: Ekiden2027SpotlightRunner = {
        personId: r.personId,
        slug: r.slug,
        nameJa: r.nameJa,
        nameZh: r.nameZh,
        nameEn: r.nameEn,
        displayNameKana: r.displayNameKana,
        team: teamOrg,
        ...st,
        grade: r.grade,
        isCaptain: r.isCaptain,
        isRookie: false,
        pb10000: r.pb10000,
        pbHalf: r.pbHalf,
        secondarySchool: r.highSchool
          ? {
              slug: r.highSchool.slug,
              nameJa: r.highSchool.nameJa,
              nameKana: r.highSchool.nameKana,
              nameRoman: r.highSchool.nameRoman,
              nameZh: r.highSchool.nameZh,
              nameEn: r.highSchool.nameEn,
              type: "high_school",
              hasOrgPage: true,
            }
          : null,
      };

      ownRunners.push(runner);
      pushPersonBadge(r.personId, {
        edition: "hakone-2027",
        team: teamOrg,
        ...st,
        hubDeepLinkQuery: `tab=${input.hakoneLineup.hasData ? "lineup" : "roster"}&team=${encodeURIComponent(team.slug)}`,
      });

      if (r.highSchool?.slug) {
        const list = hakoneByHighSchool.get(r.highSchool.slug) ?? [];
        list.push(runner);
        hakoneByHighSchool.set(r.highSchool.slug, list);
      }
    }

    if (ownRunners.length > 0 && team.hasOrgPage !== false) {
      pushOrgSection(
        team.slug,
        makeSection(
          "hakone-2027",
          "own-team",
          ownRunners,
          `tab=${input.hakoneLineup.hasData ? "lineup" : "roster"}&team=${encodeURIComponent(team.slug)}`,
        ),
      );
    }
  }

  for (const [hsSlug, runners] of hakoneByHighSchool.entries()) {
    pushOrgSection(
      hsSlug,
      makeSection("hakone-2027", "alumni", runners, `tab=pipeline&school=${encodeURIComponent(hsSlug)}`),
    );
  }

  const nyStatus = buildLineupStatusMap(input.newYearLineup);
  const nyByUniversity = new Map<string, Ekiden2027SpotlightRunner[]>();
  const nyByHighSchool = new Map<string, Ekiden2027SpotlightRunner[]>();

  for (const team of input.newYearTeams) {
    const teamOrg: HubLocalizedOrg = {
      slug: team.slug,
      nameJa: team.nameJa,
      nameKana: team.nameKana,
      nameRoman: team.nameRoman,
      nameZh: team.nameZh,
      nameEn: team.nameEn,
      type: team.type,
      hasOrgPage: true,
    };

    const ownRunners: Ekiden2027SpotlightRunner[] = [];
    for (const r of team.runners) {
      const st = nyStatus.get(`${team.slug}:${r.personId}`) ?? {
        role: "entry" as const,
        leg: null,
        isRaceDayChange: false,
        isReplacedOut: false,
        replacedFromLeg: null,
        isActualLiveRun: false,
        liveMark: null,
        liveRank: null,
      };
      const runner: Ekiden2027SpotlightRunner = {
        personId: r.personId,
        slug: r.slug,
        nameJa: r.nameJa,
        nameZh: r.nameZh,
        nameEn: r.nameEn,
        displayNameKana: r.displayNameKana,
        team: teamOrg,
        ...st,
        grade: null,
        teamTenureYear: r.teamTenureYear ?? null,
        teamJoinedYear: r.teamJoinedYear ?? null,
        isCaptain: r.isCaptain,
        isRookie: r.isRookie,
        pb10000: r.pb10000,
        pbHalf: r.pbHalf,
        secondarySchool: r.university
          ? {
              slug: r.university.slug,
              nameJa: r.university.nameJa,
              nameKana: r.university.nameKana,
              nameRoman: r.university.nameRoman,
              nameZh: r.university.nameZh,
              nameEn: r.university.nameEn,
              type: "university",
              hasOrgPage: true,
            }
          : null,
      };

      ownRunners.push(runner);
      pushPersonBadge(r.personId, {
        edition: "new-year-ekiden-2027",
        team: teamOrg,
        ...st,
        hubDeepLinkQuery: `tab=${input.newYearLineup.hasData ? "lineup" : "roster"}&team=${encodeURIComponent(team.slug)}`,
      });

      if (r.university?.slug) {
        const list = nyByUniversity.get(r.university.slug) ?? [];
        list.push(runner);
        nyByUniversity.set(r.university.slug, list);
      }
      if (r.highSchool?.slug) {
        const list = nyByHighSchool.get(r.highSchool.slug) ?? [];
        list.push(runner);
        nyByHighSchool.set(r.highSchool.slug, list);
      }
    }

    if (ownRunners.length > 0) {
      pushOrgSection(
        team.slug,
        makeSection(
          "new-year-ekiden-2027",
          "own-team",
          ownRunners,
          `tab=${input.newYearLineup.hasData ? "lineup" : "roster"}&team=${encodeURIComponent(team.slug)}`,
        ),
      );
    }
  }

  for (const [univSlug, runners] of nyByUniversity.entries()) {
    pushOrgSection(
      univSlug,
      makeSection("new-year-ekiden-2027", "alumni", runners, `tab=pipeline&school=${encodeURIComponent(univSlug)}`),
    );
  }

  for (const [hsSlug, runners] of nyByHighSchool.entries()) {
    if (!byOrgSlug.get(hsSlug)?.sections.some((s) => s.edition === "new-year-ekiden-2027")) {
      pushOrgSection(hsSlug, makeSection("new-year-ekiden-2027", "alumni", runners, `tab=lineup`));
    }
  }

  return { byOrgSlug, byPersonId };
}
