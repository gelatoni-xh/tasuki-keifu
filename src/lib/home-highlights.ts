export function getEkidenAwards(notes: string | null) {
  const tokens = (notes ?? "").split("/").map((token) => token.trim());
  if (tokens.includes("OP")) return [];
  const awards: Array<"sectionWinner" | "sectionRecord" | "sectionRecordTie"> = [];
  if (tokens.includes("区間賞")) awards.push("sectionWinner");
  if (tokens.some((token) => token === "区間新" || token === "区間新記録")) awards.push("sectionRecord");
  if (awards.length && tokens.includes("区間タイ")) awards.push("sectionRecordTie");
  return awards;
}

type RankedEdition<Organization extends { slug: string; nameJa: string }> = {
  teamCompetitionResults: Array<{
    finalRank: number | null;
    notes: string | null;
    organization: Organization | null;
  }>;
};

export function rankFeaturedTeams<Organization extends { slug: string; nameJa: string }>(editions: RankedEdition<Organization>[]) {
  const teams = new Map<string, { organization: Organization; points: number; ranks: number[] }>();
  editions.forEach((edition, index) => {
    edition.teamCompetitionResults.forEach(({ finalRank, notes, organization }) => {
      if (!organization || !finalRank || finalRank < 1 || finalRank > 5 || notes?.split("/").some((token) => token.trim() === "OP")) return;
      const team = teams.get(organization.slug) ?? {
        organization,
        points: 0,
        ranks: Array<number>(editions.length).fill(Infinity),
      };
      team.points += (5 - index) * (6 - finalRank);
      team.ranks[index] = finalRank;
      teams.set(organization.slug, team);
    });
  });
  return [...teams.values()].sort((left, right) => {
    if (left.points !== right.points) return right.points - left.points;
    for (let index = 0; index < editions.length; index++) {
      if (left.ranks[index] !== right.ranks[index]) return left.ranks[index] - right.ranks[index];
    }
    return left.organization.slug.localeCompare(right.organization.slug);
  }).slice(0, 5).map(({ organization, points }) => ({ ...organization, points }));
}

export type FeaturedEkidenType = "high_school_ekiden" | "university_ekiden" | "corporate_ekiden";

export function sortFeaturedTeamGroups<T extends { type: FeaturedEkidenType; latestStartsOn: string | null }>(
  groups: T[],
) {
  return [...groups].sort((left, right) => {
    const rightTime = right.latestStartsOn ? Date.parse(right.latestStartsOn) : 0;
    const leftTime = left.latestStartsOn ? Date.parse(left.latestStartsOn) : 0;
    if (rightTime !== leftTime) return rightTime - leftTime;
    return left.type.localeCompare(right.type);
  });
}
