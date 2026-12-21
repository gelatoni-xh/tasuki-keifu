import type { Locale } from "@/lib/i18n";

const COMPETITION_TITLE_SUFFIX: Record<Locale, string> = {
  ja: "結果・出場選手・大会記録",
  zh: "成绩・参赛选手・赛事记录",
  "zh-Hant": "成績・參賽選手・賽事記錄",
  ko: "결과・출전 선수・대회 기록",
  en: "Results, Runners & Records",
};

export function buildCompetitionSeoTitle(name: string, year: number, locale: Locale = "ja") {
  const normalizedName = name.normalize("NFKC");
  const hasYear = new RegExp(`(^|\\D)${year}(?!\\d)`).test(normalizedName);
  const otherYears = Array.from(
    normalizedName.matchAll(/(?:^|[^0-9])((?:19|20)[0-9]{2})(?![0-9])/g),
    (match) => Number(match[1]),
  ).filter((value) => value !== year);
  const titleName =
    hasYear || otherYears.length > 0 ? name : locale === "ja" ? `${name}${year}` : `${name} ${year}`;

  return {
    title: `${titleName} | ${COMPETITION_TITLE_SUFFIX[locale]}`,
    conflictingYears: Array.from(new Set(otherYears)),
  };
}
