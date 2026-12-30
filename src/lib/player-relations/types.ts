import type { localizeCompetitionEditionName } from "@/lib/entity-localization";
import type { CompetitionType, EventDiscipline, OrganizationType } from "@prisma/client";

export type RelationStageKey = "junior_high_school" | "high_school" | "university" | "corporate_team";

export type PlayerRelationContext = {
  sameHometown: boolean;
  sharedOrigins: {
    juniorHighSchool: boolean;
    highSchool: boolean;
    university: boolean;
    corporateTeam: boolean;
  };
  teamOverlapYears: {
    juniorHighSchool?: number;
    highSchool?: number;
    university?: number;
  };
  sharedTeamStages: RelationStageKey[];
  sharedHometown: boolean;
  sharedHighSchool: boolean;
  sharedUniversity: boolean;
};

export type PlayerRelationSignals = {
  matchupCount: number;
  matchupYearCount: number;
  stageCount: number;
  ekidenCount: number;
  latestMatchAt: string | null;
};

export type PlayerRelationLabelItem = {
  label: string;
  contribution: number;
};

export type PlayerRelationLabels = {
  info: PlayerRelationLabelItem[];
  matchup: PlayerRelationLabelItem[];
};

export type PlayerRelationEntry = {
  relatedPersonId: string;
  matchupCount: number;
  matchupSignals: PlayerRelationSignals;
  labels: PlayerRelationLabels;
  rawScore: number;
  displayScore: number;
  latestMatchAt: string | null;
  latestCompetitionEditionId: string | null;
  latestCompetitionName: string | null;
  stageCount: number;
  hasHeadToHeadDetail: boolean;
  context: PlayerRelationContext;
};

export type PlayerRelationCachePayload = {
  personId: string;
  generatedAt: string;
  topRelations: PlayerRelationEntry[];
};

export type DirectMatchupSourceItem = {
  raceId: string;
  raceName: string;
  leg: number | null;
  startsAt: Date | null;
  competitionEditionId: string | null;
  competitionEditionStartsOn: Date | null;
  competitionType: CompetitionType | null;
  competitionName: string;
  discipline: EventDiscipline;
};

export type DirectMatchupAggregate = {
  relatedPersonId: string;
  count: number;
  ekidenCount: number;
  stages: Set<RelationStageKey>;
  races: DirectMatchupSourceItem[];
};

export type PlayerRelationContextAggregate = {
  relatedPersonId: string;
  sameHometown: boolean;
  sharedOrigins: {
    juniorHighSchool: boolean;
    highSchool: boolean;
    university: boolean;
    corporateTeam: boolean;
  };
  teamOverlapYears: {
    juniorHighSchool?: number;
    highSchool?: number;
    university?: number;
  };
  sharedTeamStages: Set<RelationStageKey>;
  sharedHometown: boolean;
  sharedHighSchool: boolean;
  sharedUniversity: boolean;
};

export type MembershipWindow = {
  organizationId: string;
  organizationType: OrganizationType;
  startDate: Date | null;
  endDate: Date | null;
  startYear: number | null;
  endYear: number | null;
  endState?: string | null;
};

export type HeadToHeadComparisonStatus = "left_ahead" | "right_ahead" | "tie" | "not_comparable";

export type HeadToHeadCategory = "ekiden" | "track" | "road";

export type HeadToHeadOrganizationSnapshot = {
  id: string;
  slug: string;
  nameJa: string;
  nameKana: string | null;
  nameRoman: string | null;
  nameZh: string | null;
  nameEn: string | null;
  shortName: string | null;
  type: OrganizationType;
};

export type HeadToHeadSharedOrganization = {
  organization: HeadToHeadOrganizationSnapshot;
  stage: RelationStageKey | null;
  overlapYears: number;
  isTeammate: boolean;
};

export type HeadToHeadBreakdownRow = {
  key: string;
  total: number;
  comparable: number;
  leftAhead: number;
  rightAhead: number;
  tie: number;
};

export type HeadToHeadRecentFormItem = {
  raceId: string;
  raceDate: string | null;
  competitionName: string;
  raceName: string;
  status: Exclude<HeadToHeadComparisonStatus, "not_comparable">;
};

export type HeadToHeadSummary = {
  matchupCount: number;
  startedMatchupCount: number;
  dnsMatchupCount: number;
  leftAheadCount: number;
  rightAheadCount: number;
  tieCount: number;
  comparableCount: number;
  ekidenMatchupCount: number;
  ekidenStartedMatchupCount: number;
  firstMatchAt: string | null;
  latestMatchAt: string | null;
  stageCounts: {
    juniorHigh: number;
    highSchool: number;
    university: number;
    corporateTeam: number;
  };
  recentForm: HeadToHeadRecentFormItem[];
  breakdowns: {
    byCategory: HeadToHeadBreakdownRow[];
    byDiscipline: HeadToHeadBreakdownRow[];
    byStage: HeadToHeadBreakdownRow[];
  };
};

export type HeadToHeadMatch = {
  raceId: string;
  raceSlug: string;
  raceResultLeftId: string;
  raceResultRightId: string;
  raceDate: string | null;
  competitionEditionId: string | null;
  competitionEditionSlug: string | null;
  competitionEditionIsListed: boolean;
  competitionType: CompetitionType | null;
  competitionName: string;
  competitionEdition?: Parameters<typeof localizeCompetitionEditionName>[0];
  raceName: string;
  stage: RelationStageKey | null;
  discipline: EventDiscipline | null;
  category: HeadToHeadCategory;
  isEkiden: boolean;
  hasDns: boolean;
  left: {
    personId: string;
    rank: number | null;
    mark: string | null;
    markMillis: number | null;
    notes: string | null;
    isDns: boolean;
    organization: HeadToHeadOrganizationSnapshot | null;
    organizationNameSnapshot: string | null;
  };
  right: {
    personId: string;
    rank: number | null;
    mark: string | null;
    markMillis: number | null;
    notes: string | null;
    isDns: boolean;
    organization: HeadToHeadOrganizationSnapshot | null;
    organizationNameSnapshot: string | null;
  };
  comparison: {
    status: HeadToHeadComparisonStatus;
    rankDiff: number | null;
    markDiffMillis: number | null;
  };
};

export type PlayerHeadToHeadContext = PlayerRelationContext & {
  sharedHometownName: string | null;
  sharedOrganizations: HeadToHeadSharedOrganization[];
};

export type PlayerHeadToHeadPayload = {
  pairKey: string;
  leftPersonId: string;
  rightPersonId: string;
  generatedAt: string;
  summary: HeadToHeadSummary;
  context: PlayerHeadToHeadContext;
  matches: HeadToHeadMatch[];
};
