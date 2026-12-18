import type { Locale } from "@/lib/i18n";
import {
  localizeCompetitionEditionName,
  localizeCompetitionName,
  localizeOrganizationName,
  localizePersonName,
  localizeRaceName,
} from "@/lib/entity-localization";
import { buildCompetitionSeoTitle } from "@/lib/competition-seo";

type OrgLike = {
  nameJa: string;
  nameKana?: string | null;
  nameRoman?: string | null;
  nameZh?: string | null;
  nameEn?: string | null;
  shortName?: string | null;
};

type PersonLike = {
  displayNameJa: string;
  displayNameKana?: string | null;
  displayNameRoman?: string | null;
  displayNameZh?: string | null;
  displayNameEn?: string | null;
};

export function buildLocalizedPlayerSeo({
  player,
  locale,
  currentOrg,
  universityOrg,
  highSchoolOrg,
  pbCount,
  resultCount,
}: {
  player: PersonLike;
  locale: Locale;
  currentOrg?: OrgLike | null;
  universityOrg?: OrgLike | null;
  highSchoolOrg?: OrgLike | null;
  pbCount: number;
  resultCount: number;
}) {
  const name = localizePersonName(player, locale);
  const currentName = currentOrg ? localizeOrganizationName(currentOrg, locale) : null;
  const univName = universityOrg ? localizeOrganizationName(universityOrg, locale) : null;
  const hsName = highSchoolOrg ? localizeOrganizationName(highSchoolOrg, locale) : null;

  const nameWithJa = (open: string, close: string) =>
    name === player.displayNameJa ? name : `${name}${open}${player.displayNameJa}${close}`;

  if (locale === "ja") {
    const facts = [
      currentName ? `所属 ${currentName}` : null,
      univName && univName !== currentName ? `大学 ${univName}` : null,
      hsName ? `出身高校 ${hsName}` : null,
    ].filter(Boolean);
    const title = facts.length > 0 ? `${name} | ${facts.join("・")} | PB・駅伝成績` : `${name} | 所属・PB・駅伝成績`;
    const description = [
      `${name}の人物データページ。`,
      currentName ? `現在の所属：${currentName}。` : null,
      univName ? `大学：${univName}。` : null,
      hsName ? `高校：${hsName}。` : null,
      pbCount > 0 ? `主要PBを${pbCount}件掲載。` : null,
      resultCount > 0 ? `大会成績を${resultCount}件掲載。` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [name, currentName, univName, hsName, `${name} PB`, `${name} 箱根駅伝`].filter(Boolean) as string[];
    return { title, description, keywords };
  }

  if (locale === "zh") {
    const facts = [
      currentName ? `现属 ${currentName}` : null,
      univName && univName !== currentName ? `大学 ${univName}` : null,
      hsName ? `出身高中 ${hsName}` : null,
    ].filter(Boolean);
    const title = facts.length > 0 ? `${name} | ${facts.join("・")} | PB与箱根驿传战绩` : `${name} | 所属队伍・PB・驿传战绩`;
    const description = [
      `${nameWithJa("（", "）")}的日本驿传与长跑选手档案。`,
      currentName ? `现所属：${currentName}。` : null,
      univName ? `大学：${univName}。` : null,
      hsName ? `出身高中：${hsName}。` : null,
      pbCount > 0 ? `收录 ${pbCount} 项个人最好成绩(PB)。` : null,
      resultCount > 0 ? `收录 ${resultCount} 条官方赛事战绩。` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [name, player.displayNameJa, currentName, univName, hsName, `${name} PB`, `${name} 箱根驿传`].filter(Boolean) as string[];
    return { title, description, keywords };
  }

  if (locale === "zh-Hant") {
    const facts = [
      currentName ? `現屬 ${currentName}` : null,
      univName && univName !== currentName ? `大學 ${univName}` : null,
      hsName ? `出身高中 ${hsName}` : null,
    ].filter(Boolean);
    const title = facts.length > 0 ? `${name} | ${facts.join("・")} | PB與箱根驛傳戰績` : `${name} | 所屬隊伍・PB・驛傳戰績`;
    const description = [
      `${nameWithJa("（", "）")}的日本驛傳與長跑選手檔案。`,
      currentName ? `現所屬：${currentName}。` : null,
      univName ? `大學：${univName}。` : null,
      hsName ? `出身高中：${hsName}。` : null,
      pbCount > 0 ? `收錄 ${pbCount} 項個人最佳成績(PB)。` : null,
      resultCount > 0 ? `收錄 ${resultCount} 筆官方賽事戰績。` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [name, player.displayNameJa, currentName, univName, hsName, `${name} PB`, `${name} 箱根驛傳`].filter(Boolean) as string[];
    return { title, description, keywords };
  }

  if (locale === "ko") {
    const facts = [
      currentName ? `소속 ${currentName}` : null,
      univName && univName !== currentName ? `대학 ${univName}` : null,
      hsName ? `출신 ${hsName}` : null,
    ].filter(Boolean);
    const title = facts.length > 0 ? `${name} | ${facts.join("・")} | PB・하코네 역전 성적` : `${name} | 소속・PB・역전 성적`;
    const description = [
      `${nameWithJa("(", ")")} 일본 역전・장거리 육상 선수 프로필.`,
      currentName ? `현재 소속: ${currentName}.` : null,
      univName ? `대학: ${univName}.` : null,
      hsName ? `출신 고교: ${hsName}.` : null,
      pbCount > 0 ? `개인 최고 기록(PB) ${pbCount}건 수록.` : null,
      resultCount > 0 ? `공식 대회 성적 ${resultCount}건 수록.` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [name, player.displayNameJa, currentName, univName, hsName, `${name} 하코네 역전`, `${name} 기록`].filter(Boolean) as string[];
    return { title, description, keywords };
  }

  // en
  const facts = [currentName, univName && univName !== currentName ? univName : null, hsName].filter(Boolean);
  const title = facts.length > 0 ? `${name} (${facts.join(" / ")}) | Ekiden Results & PBs` : `${name} | Japanese Ekiden Runner Profile & Results`;
  const description = [
    `${nameWithJa(" (", ")")} Japanese distance running and Ekiden profile.`,
    currentName ? `Current team: ${currentName}.` : null,
    univName ? `University: ${univName}.` : null,
    hsName ? `High school: ${hsName}.` : null,
    pbCount > 0 ? `${pbCount} personal bests recorded.` : null,
    resultCount > 0 ? `${resultCount} official race results.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const keywords = [name, player.displayNameJa, currentName, univName, hsName, `${name} Hakone Ekiden`].filter(Boolean) as string[];
  return { title, description, keywords };
}

export function buildLocalizedOrganizationSeo({
  organization,
  locale,
  typeLabel,
  memberCount,
  teamResultCount,
}: {
  organization: OrgLike & { prefecture?: string | null };
  locale: Locale;
  typeLabel: string;
  memberCount: number;
  teamResultCount: number;
}) {
  const name = localizeOrganizationName(organization, locale);
  const orgHeading = (sep: string, open: string, close: string) =>
    name === organization.nameJa ? `${name}${open}${typeLabel}${close}` : `${name}${open}${organization.nameJa}${sep}${typeLabel}${close}`;

  if (locale === "ja") {
    const title = `${name} | 所属選手・出身校・駅伝成績`;
    const description = [
      `${name}（${typeLabel}）の駅伝・陸上長距離アーカイブページ。`,
      memberCount > 0 ? `所属・出身選手${memberCount}名を収録。` : null,
      teamResultCount > 0 ? `駅伝チーム成績${teamResultCount}件を収録。` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [name, `${name} 駅伝`, `${name} 箱根駅伝`, `${name} 選手`];
    return { title, description, keywords };
  }

  if (locale === "zh") {
    const title = `${name} | 所属选手・长跑田径・箱根驿传历届战绩`;
    const description = [
      `${orgHeading("，", "（", "）")}的驿传与长跑档案页。`,
      memberCount > 0 ? `收录 ${memberCount} 名所属及毕业选手。` : null,
      teamResultCount > 0 ? `收录 ${teamResultCount} 条驿传团体战绩。` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [name, organization.nameJa, `${name} 驿传`, `${name} 箱根驿传`, `${name} 选手`];
    return { title, description, keywords };
  }

  if (locale === "zh-Hant") {
    const title = `${name} | 所屬選手・長跑田徑・箱根驛傳歷屆戰績`;
    const description = [
      `${orgHeading("，", "（", "）")}的驛傳與長跑檔案頁。`,
      memberCount > 0 ? `收錄 ${memberCount} 名所屬及畢業選手。` : null,
      teamResultCount > 0 ? `收錄 ${teamResultCount} 筆驛傳團體戰績。` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [name, organization.nameJa, `${name} 驛傳`, `${name} 箱根驛傳`, `${name} 選手`];
    return { title, description, keywords };
  }

  if (locale === "ko") {
    const title = `${name} | 소속 선수・장거리 육상・하코네 역전 성적`;
    const description = [
      `${orgHeading(", ", "(", ")")} 역전 마라톤 및 장거리 육상 팀 프로필.`,
      memberCount > 0 ? `소속 및 출신 선수 ${memberCount}명 수록.` : null,
      teamResultCount > 0 ? `역전 팀 성적 ${teamResultCount}건 수록.` : null,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [name, organization.nameJa, `${name} 역전`, `${name} 하코네 역전`, `${name} 육상부`];
    return { title, description, keywords };
  }

  // en
  const title = `${name} | Ekiden Roster, Alumni & Team Results`;
  const description = [
    `${orgHeading(", ", " (", ")")} Japanese Ekiden and distance running team profile.`,
    memberCount > 0 ? `${memberCount} athletes & alumni recorded.` : null,
    teamResultCount > 0 ? `${teamResultCount} official Ekiden team results.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const keywords = [name, organization.nameJa, `${name} Ekiden`, `${name} Hakone Ekiden`, `${name} roster`];
  return { title, description, keywords };
}

export function buildLocalizedCompetitionSeo({
  edition,
  locale,
  dateLabel,
  raceCount,
  resultCount,
  teamResultCount,
}: {
  edition: {
    officialName: string;
    shortName?: string | null;
    editionNumber?: number | null;
    year: number;
    competition: {
      nameJa: string;
      nameKana?: string | null;
      nameRoman?: string | null;
      nameZh?: string | null;
      nameEn?: string | null;
    };
  };
  locale: Locale;
  dateLabel: string;
  raceCount: number;
  resultCount: number;
  teamResultCount: number;
}) {
  const displayName = localizeCompetitionEditionName(edition, locale);
  const compName = localizeCompetitionName(edition.competition, locale);
  const { title } = buildCompetitionSeoTitle(displayName, edition.year, locale);

  if (locale === "ja") {
    const description = [
      `${edition.year}年開催の${displayName}の大会成績・出場選手データページ。`,
      dateLabel ? `開催日：${dateLabel}。` : null,
      `${raceCount}件の競技単位、${resultCount}件の個人成績、${teamResultCount}チームの成績を収録しています。`,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [displayName, compName, `${compName} ${edition.year}`, `${compName} 結果`];
    return { title, description, keywords };
  }

  if (locale === "zh") {
    const description = [
      `${edition.year}年举办的${displayName}完整成绩与参赛选手记录页。`,
      dateLabel ? `比赛日期：${dateLabel}。` : null,
      `收录 ${raceCount} 个区间/项目、${resultCount} 条个人成绩与 ${teamResultCount} 条团体排名。`,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [displayName, compName, `${compName} ${edition.year}`, `${compName} 成绩`, edition.competition.nameJa];
    return { title, description, keywords };
  }

  if (locale === "zh-Hant") {
    const description = [
      `${edition.year}年舉辦的${displayName}完整成績與參賽選手記錄頁。`,
      dateLabel ? `比賽日期：${dateLabel}。` : null,
      `收錄 ${raceCount} 個區間/項目、${resultCount} 筆個人成績與 ${teamResultCount} 筆團體排名。`,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [displayName, compName, `${compName} ${edition.year}`, `${compName} 成績`, edition.competition.nameJa];
    return { title, description, keywords };
  }

  if (locale === "ko") {
    const description = [
      `${edition.year}년 ${displayName} 공식 대회 결과 및 출전 선수 기록.`,
      dateLabel ? `개최일: ${dateLabel}.` : null,
      `${raceCount}개 구간/종목, 개인 기록 ${resultCount}건, 팀 순위 ${teamResultCount}건 수록.`,
    ]
      .filter(Boolean)
      .join(" ");
    const keywords = [displayName, compName, `${compName} ${edition.year}`, `${compName} 결과`, edition.competition.nameJa];
    return { title, description, keywords };
  }

  // en
  const description = [
    `Official results and runners for the ${displayName} (${edition.year}).`,
    dateLabel ? `Date: ${dateLabel}.` : null,
    `Includes ${raceCount} legs/events, ${resultCount} individual performances, and ${teamResultCount} team standings.`,
  ]
    .filter(Boolean)
    .join(" ");
  const keywords = [displayName, compName, `${compName} ${edition.year}`, `${compName} results`, edition.competition.nameJa];
  return { title, description, keywords };
}

export function buildLocalizedRaceSeo({
  edition,
  raceName,
  locale,
  resultCount,
}: {
  edition: {
    officialName: string;
    shortName?: string | null;
    editionNumber?: number | null;
    year: number;
    competition: {
      nameJa: string;
      nameKana?: string | null;
      nameRoman?: string | null;
      nameZh?: string | null;
      nameEn?: string | null;
    };
  };
  raceName: string;
  locale: Locale;
  resultCount: number;
}) {
  const editionName = localizeCompetitionEditionName(edition, locale);
  const localizedRace = localizeRaceName(raceName, locale);

  if (locale === "ja") {
    return {
      title: `${editionName} ${localizedRace} | 結果・順位・区間記録`,
      description: `${editionName} ${localizedRace}の結果一覧。出場選手${resultCount}名の順位・タイム・所属を確認できます。`,
      keywords: [editionName, `${editionName} ${localizedRace}`, `${localizedRace} 結果`],
    };
  }
  if (locale === "zh") {
    return {
      title: `${editionName} ${localizedRace} | 成绩・排名・区间记录`,
      description: `${editionName}${localizedRace}完整成绩表，收录 ${resultCount} 名参赛选手排名、用时与所属队伍，可进一步查看选手 PB 与历届战绩。`,
      keywords: [editionName, `${editionName} ${localizedRace}`, `${localizedRace} 成绩`],
    };
  }
  if (locale === "zh-Hant") {
    return {
      title: `${editionName} ${localizedRace} | 成績・排名・區間記錄`,
      description: `${editionName}${localizedRace}完整成績表，收錄 ${resultCount} 名參賽選手排名、用時與所屬隊伍，可進一步查看選手 PB 與歷屆戰績。`,
      keywords: [editionName, `${editionName} ${localizedRace}`, `${localizedRace} 成績`],
    };
  }
  if (locale === "ko") {
    return {
      title: `${editionName} ${localizedRace} | 결과・순위・구간 기록`,
      description: `${editionName} ${localizedRace} 공식 결과. 출전 선수 ${resultCount}명의 순위, 기록, 소속 팀 및 개인 PB 정보를 확인할 수 있습니다.`,
      keywords: [editionName, `${editionName} ${localizedRace}`, `${localizedRace} 기록`],
    };
  }
  return {
    title: `${editionName} ${localizedRace} | Results, Standings & Splits`,
    description: `Official ${localizedRace} results for the ${editionName} with ${resultCount} runners, times, and team affiliations.`,
    keywords: [editionName, `${editionName} ${localizedRace}`, `${editionName} results`],
  };
}
