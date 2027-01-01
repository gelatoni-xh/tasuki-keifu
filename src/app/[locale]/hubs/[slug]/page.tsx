import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronDown, Trophy } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { ShareBar } from "@/components/share-bar";
import { RaceDayChangeJumpPill } from "@/components/ekiden-leg-lineup-panel";
import { Hakone103RosterSection } from "@/components/hakone-103-roster-section";
import { HubLiveResultsSection } from "@/components/hub-live-results-section";
import { NewYear71RosterSection } from "@/components/new-year-71-roster-section";
import { isLocale, type Locale } from "@/lib/i18n";
import { localizeCompetitionEditionName, localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import { buildHubMeta, formatLiveProgressNote } from "@/lib/hub-live-status";
import {
  ENABLE_HAKONE_LEG_RANKINGS,
  FEATURED_COMPARE_PAIRS,
  getHakone103EntryData,
  getHakone103LegLineupData,
  getHakone2027HubData,
  getHakone2027LiveData,
  getNewYear71EntryData,
  getNewYear71LegLineupData,
  getNewYearEkiden2027HubData,
  getNewYearEkiden2027LiveData,
  HAKONE_LEG_RANKING_SLUGS,
  isSeoHubSlug,
  parseComparePair,
} from "@/lib/seo-hubs";
import { buildLocalizedUrl, buildPageMetadata, getSiteEntityIds, htmlLangMap } from "@/lib/site";

export const revalidate = 60;

type Props = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isSeoHubSlug(slug)) return {};
  const live =
    slug === "hakone-2027"
      ? await getHakone2027LiveData()
      : await getNewYearEkiden2027LiveData();
  const meta = buildHubMeta(slug, locale, live);
  return buildPageMetadata({
    locale,
    path: `/hubs/${slug}`,
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
    useDynamicOgImage: true,
  });
}

function getSectionLabels(locale: Locale) {
  switch (locale) {
    case "zh":
      return {
        summaryTitle: "核心数据速览",
        seededTitle: "第103届箱根驿传 种子校（上届前10名）",
        qualifierTitle: "第103届箱根驿传 预选赛晋级校",
        historyTitle: "历届箱根驿传前三名走势",
        latestBig3Title: "2026 赛季出云 & 全日本大学驿传最新前十",
        legsTitle: "箱根驿传 1区–10区 历代区间纪录榜",
        compareTitle: "热门强校 1v1 实力对比",
        hsHistoryTitle: "2019–2025 全国高中驿传历届前三",
        hsPowerTitle: "近年全国高中驿传强校综合榜（冠军・领奖台・前八次数）",
        rank: "名次",
        team: "学校 / 队伍",
        time: "成绩",
        edition: "届次",
        winner: "冠军",
        runnerUp: "亚军",
        third: "季军",
        titles: "冠军",
        podiums: "前三",
        top8: "前八",
        legLabel: (n: number) => `第${n}区历代榜`,
        hakoneArchiveTitle: "展开赛前数据与历代档案（焦点一年级・种子校・预选赛・历届成绩・强校对比）",
        newYearArchiveTitle: "展开赛前数据与历代档案（上届前8名・历届前三走势）",
      };
    case "zh-Hant":
      return {
        summaryTitle: "核心資料速覽",
        seededTitle: "第103屆箱根驛傳 種子校（上屆前10名）",
        qualifierTitle: "第103屆箱根驛傳 預選賽晉級校",
        historyTitle: "歷屆箱根驛傳前三名走勢",
        latestBig3Title: "2026 賽季出雲 & 全日本大學驛傳最新前十",
        legsTitle: "箱根驛傳 1區–10區 歷代區間紀錄榜",
        compareTitle: "熱門強校 1v1 實力對比",
        hsHistoryTitle: "2019–2025 全國高中驛傳歷屆前三",
        hsPowerTitle: "近年全國高中驛傳強校綜合榜（冠軍・頒獎台・前八次數）",
        rank: "名次",
        team: "學校 / 隊伍",
        time: "成績",
        edition: "屆次",
        winner: "冠軍",
        runnerUp: "亞軍",
        third: "季軍",
        titles: "冠軍",
        podiums: "前三",
        top8: "前八",
        legLabel: (n: number) => `第${n}區歷代榜`,
        hakoneArchiveTitle: "展開賽前資料與歷代檔案（焦點一年級・種子校・預選賽・歷屆成績・強校對比）",
        newYearArchiveTitle: "展開賽前資料與歷代檔案（上屆前8名・歷屆前三走勢）",
      };
    case "ko":
      return {
        summaryTitle: "핵심 요약",
        seededTitle: "제103회 하코네 역전 시드교 (전회 톱10)",
        qualifierTitle: "제103회 하코네 역전 예선전 통과 대학",
        historyTitle: "역대 하코네 역전 톱3 추이",
        latestBig3Title: "2026 시즌 이즈모・전일본 대학 역전 최신 톱10",
        legsTitle: "하코네 역전 1구–10구 역대 구간 기록 랭킹",
        compareTitle: "주요 대학 라이벌 1:1 비교",
        hsHistoryTitle: "2019–2025 전국 고교 역전 역대 톱3",
        hsPowerTitle: "최근 전국 고교 역전 강호교 종합 랭킹",
        rank: "순위",
        team: "대학 / 고교",
        time: "기록",
        edition: "대회",
        winner: "우승",
        runnerUp: "준우승",
        third: "3위",
        titles: "우승",
        podiums: "톱3",
        top8: "톱8",
        legLabel: (n: number) => `${n}구 랭킹`,
        hakoneArchiveTitle: "대회 전 데이터・역대 아카이브 열기 (주목 1학년・시드교・예선전・역대 기록・비교)",
        newYearArchiveTitle: "대회 전 데이터・역대 아카이브 열기 (직전 상위 8팀・역대 우승 추이)",
      };
    case "en":
      return {
        summaryTitle: "Key Takeaways",
        seededTitle: "103rd Hakone Ekiden Seeded Universities (Top 10)",
        qualifierTitle: "103rd Hakone Ekiden Qualifier Advancers",
        historyTitle: "Recent Hakone Ekiden Podium History",
        latestBig3Title: "Latest Izumo & All-Japan University Ekiden Top 10",
        legsTitle: "Hakone Ekiden All-Time Leg 1–10 Rankings",
        compareTitle: "Head-to-Head University Comparisons",
        hsHistoryTitle: "2019–2025 National High School Ekiden Podiums",
        hsPowerTitle: "Recent High School Ekiden Powerhouse Rankings",
        rank: "Rank",
        team: "Team / School",
        time: "Time",
        edition: "Edition",
        winner: "1st",
        runnerUp: "2nd",
        third: "3rd",
        titles: "Titles",
        podiums: "Top 3",
        top8: "Top 8",
        legLabel: (n: number) => `Leg ${n} Top 30`,
        hakoneArchiveTitle: "Open Pre-Race Data & Historical Archive (Freshmen, Seeds, Qualifiers, History & Comparisons)",
        newYearArchiveTitle: "Open Pre-Race Data & Historical Archive (Previous Top 8 & Recent Champions)",
      };
    default:
      return {
        summaryTitle: "要点サマリー",
        seededTitle: "第103回箱根駅伝 シード校（第102回 上位10校）",
        qualifierTitle: "第103回箱根駅伝予選会 通過校",
        historyTitle: "箱根駅伝 歴代上位3校の推移",
        latestBig3Title: "最新 出雲駅伝・全日本大学駅伝 上位10校",
        legsTitle: "箱根駅伝 1区〜10区 歴代区間記録ランキング",
        compareTitle: "注目校 1対1 直接対決・比較",
        hsHistoryTitle: "2019〜2025年 全国高校駅伝 歴代上位3校",
        hsPowerTitle: "全国高校駅伝 強豪校 総合ランキング（優勝・3位以内・入賞回数）",
        rank: "順位",
        team: "学校・チーム",
        time: "記録",
        edition: "大会",
        winner: "優勝",
        runnerUp: "2位",
        third: "3位",
        titles: "優勝",
        podiums: "3位内",
        top8: "入賞",
        legLabel: (n: number) => `${n}区 歴代記録`,
        hakoneArchiveTitle: "大会前データ・歴代アーカイブを開く（注目1年生・シード校・予選会・歴代成績・比較）",
        newYearArchiveTitle: "大会前データ・歴代アーカイブを開く（前回上位8チーム・歴代優勝推移）",
      };
  }
}

export default async function SeoHubPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isSeoHubSlug(slug)) notFound();

  const labels = getSectionLabels(locale);
  const siteEntityIds = getSiteEntityIds();
  const hubCanonicalUrl = buildLocalizedUrl(locale, `/hubs/${slug}`);

  const parseMarkSeconds = (mark: string | null): number => {
    if (!mark) return Number.POSITIVE_INFINITY;
    const parts = mark.trim().split(":").map(Number);
    if (parts.some((n) => Number.isNaN(n))) return Number.POSITIVE_INFINITY;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return Number.POSITIVE_INFINITY;
  };

  if (slug === "hakone-2027") {
    const [data, entry103, live] = await Promise.all([
      getHakone2027HubData(),
      getHakone103EntryData(),
      getHakone2027LiveData(),
    ]);
    const legLineup = await getHakone103LegLineupData(entry103.teams);
    const meta = buildHubMeta(slug, locale, live);
    const breadcrumbJsonLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: locale === "ja" ? "ホーム" : locale === "zh" ? "首页" : locale === "zh-Hant" ? "首頁" : locale === "ko" ? "홈" : "Home",
          item: buildLocalizedUrl(locale),
        },
        { "@type": "ListItem", position: 2, name: meta.h1, item: buildLocalizedUrl(locale, `/hubs/${slug}`) },
      ],
    };
    const lastChampion = data.seededTeams[0]?.organization;
    const lastChampName = lastChampion ? localizeOrganizationName(lastChampion, locale) : "";
    const answerSummary = live.hasLiveResults
      ? meta.description
      : locale === "zh"
        ? `第103届箱根驿传将于 2027年1月2日–3日 举行。上届（第102届）冠军为 ${lastChampName}，前10名自动获得种子席位，其余正赛席位由第103届箱根预选赛决出。本页实时汇总种子校、预选赛晋级校、出云与全日本大学驿传最新排名及历届1–10区纪录。`
        : locale === "zh-Hant"
          ? `第103屆箱根驛傳將於 2027年1月2日–3日 舉行。上屆（第102屆）冠軍為 ${lastChampName}，前10名自動獲得種子席位。本頁即時彙整種子校、預選賽晉級校、出雲與全日本大學驛傳最新排名及歷屆1–10區紀錄。`
          : locale === "ko"
            ? `제103회 하코네 역전은 2027년 1월 2~3일 개최됩니다. 직전 대회 우승교는 ${lastChampName}이며, 상위 10개 대학이 시드를 확보했습니다. 시드교, 예선전 통과교, 이즈모·전일본 대학 역전 최신 성적을 한곳에서 확인할 수 있습니다.`
            : locale === "en"
              ? `The 103rd Hakone Ekiden takes place on January 2–3, 2027. Defending champion ${lastChampName} leads the 10 seeded universities alongside the 103rd Qualifier advancers. Compare recent Izumo, All-Japan University, and historical Hakone leg records below.`
              : `第103回箱根駅伝は2027年1月2日・3日に開催されます。前回（第102回）優勝の${lastChampName}を含む上位10校がシード権を獲得し、第103回予選会通過校とともに本戦へ挑みます。最新の出雲・全日本成績と歴代区間記録をあわせて確認できます。`;

    const compareOrgMap = new Map(data.compareOrgs.map((org) => [org.slug, org]));
    const seasonContext: Record<
      string,
      { izumoRank?: number | null; allJapanRank?: number | null; lastHakoneRank?: number | null; qualifierRank?: number | null }
    > = {};
    const mergeRank = (
      orgSlug: string,
      field: "izumoRank" | "allJapanRank" | "lastHakoneRank" | "qualifierRank",
      rank: number | null,
    ) => {
      if (!seasonContext[orgSlug]) seasonContext[orgSlug] = {};
      seasonContext[orgSlug][field] = rank;
    };
    for (const r of data.izumo38?.teamCompetitionResults ?? []) if (r.organization) mergeRank(r.organization.slug, "izumoRank", r.finalRank);
    for (const r of data.allJapan58?.teamCompetitionResults ?? []) if (r.organization) mergeRank(r.organization.slug, "allJapanRank", r.finalRank);
    for (const r of data.latestHakone?.teamCompetitionResults ?? []) if (r.organization) mergeRank(r.organization.slug, "lastHakoneRank", r.finalRank);
    for (const r of data.qualifier103?.teamCompetitionResults ?? []) if (r.organization) mergeRank(r.organization.slug, "qualifierRank", r.finalRank);

    const featuredFreshmen = (() => {
      const perTeamCount = new Map<string, number>();
      const allFirstYears = entry103.teams.flatMap((team) =>
        team.runners
          .filter((runner) => runner.grade === 1 && !runner.slug.startsWith("person-"))
          .map((runner) => ({
            runner,
            team,
            score: Math.min(parseMarkSeconds(runner.pb10000), parseMarkSeconds(runner.pb5000) * 2.12),
          })),
      );
      allFirstYears.sort((a, b) => a.score - b.score);
      const picked: typeof allFirstYears = [];
      for (const item of allFirstYears) {
        const count = perTeamCount.get(item.team.slug) ?? 0;
        if (count >= 2) continue;
        perTeamCount.set(item.team.slug, count + 1);
        picked.push(item);
        if (picked.length >= 24) break;
      }
      return picked;
    })();

    const hakoneDateModified = [
      data.latestHakone,
      data.qualifier103,
      data.izumo38,
      data.allJapan58,
    ]
      .filter((ed): ed is NonNullable<typeof ed> => Boolean(ed && "updatedAt" in ed && ed.updatedAt))
      .map((ed) => (ed as { updatedAt: Date }).updatedAt.getTime())
      .concat(live.latestUpdatedAt ? [new Date(live.latestUpdatedAt).getTime()] : [])
      .reduce((max, t) => Math.max(max, t), 0);

    const hakoneEventJsonLd = {
      "@context": "https://schema.org",
      "@type": "SportsEvent",
      "@id": `${hubCanonicalUrl}#event`,
      name: meta.h1,
      description: answerSummary,
      inLanguage: htmlLangMap[locale],
      sport: "Ekiden",
      startDate: "2027-01-02T08:00:00+09:00",
      endDate: "2027-01-03T14:00:00+09:00",
      eventStatus:
        live.phase === "final"
          ? "https://schema.org/EventCompleted"
          : "https://schema.org/EventScheduled",
      location: {
        "@type": "Place",
        name: locale === "ja" ? "東京・大手町〜箱根・芦ノ湖" : "Otemachi, Tokyo – Lake Ashi, Hakone",
        address: { "@type": "PostalAddress", addressCountry: "JP" },
      },
      url: hubCanonicalUrl,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": hubCanonicalUrl,
        dateModified: hakoneDateModified > 0 ? new Date(hakoneDateModified).toISOString() : undefined,
        isPartOf: { "@id": siteEntityIds.dataset },
      },
    };

    const freshmenHeading =
      locale === "zh"
        ? "第103届箱根驿传 焦点一年级选手（官方名单精选）"
        : locale === "zh-Hant"
          ? "第103屆箱根驛傳 焦點一年級選手（官方名單精選）"
          : locale === "ko"
            ? "제103회 하코네 역전 주목 1학년 선수"
            : locale === "en"
              ? "103rd Hakone Ekiden First-Year Runners to Watch"
              : "第103回箱根駅伝 注目1年生エントリー選手";

    const isLiveOrFinal = live.phase !== "pre";
    const raceDayChangeCount = Math.max(live.raceDayChangeCount, legLineup.raceDayChangeCount);
    const liveLeaderName = live.standings[0]?.organization
      ? localizeOrganizationName(live.standings[0].organization, locale)
      : live.standings[0]?.teamNameSnapshot
        ? localizeOrganizationName({ nameJa: live.standings[0].teamNameSnapshot }, locale)
        : null;
    const compactLiveLine = isLiveOrFinal
      ? formatLiveProgressNote(
          "hakone-2027",
          locale,
          live.phase,
          live.latestLeg,
          live.hasOuroComplete,
          liveLeaderName,
        )
      : null;

    const hakoneArchiveContent = (
      <div className="space-y-6">
        {featuredFreshmen.length > 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold text-[#0c1117]">{freshmenHeading}</h2>
              <span className="font-mono text-xs text-slate-400">TOP {featuredFreshmen.length}</span>
            </div>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredFreshmen.map(({ runner, team }) => {
                const runnerName = localizePersonName(
                  {
                    displayNameJa: runner.nameJa,
                    displayNameKana: runner.displayNameKana,
                    displayNameZh: runner.nameZh,
                    displayNameEn: runner.nameEn,
                  },
                  locale,
                );
                const teamName = localizeOrganizationName(team, locale);
                const hsName = runner.highSchool ? localizeOrganizationName(runner.highSchool, locale) : null;
                const pbLabel = runner.pb10000
                  ? `10000m ${runner.pb10000}`
                  : runner.pb5000
                    ? `5000m ${runner.pb5000}`
                    : null;
                return (
                  <Link
                    key={runner.personId}
                    href={`/${locale}/players/${runner.slug}`}
                    className="flex flex-col justify-between gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/60 px-3.5 py-2.5 transition hover:border-[#0c1117] hover:bg-white"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-[#0c1117] truncate">{runnerName}</span>
                      {pbLabel ? (
                        <span className="shrink-0 font-mono text-[0.7rem] font-semibold text-slate-600 tabular-nums">
                          {pbLabel}
                        </span>
                      ) : null}
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {teamName}
                      {hsName ? ` · ${hsName}` : ""}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold">{labels.seededTitle}</h2>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3">{labels.rank}</th>
                  <th className="py-2 pr-3">{labels.team}</th>
                  <th className="py-2 text-right">{labels.time}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.seededTeams.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 font-semibold tabular-nums">{row.finalRank}</td>
                    <td className="py-2.5 pr-3">
                      {row.organization ? (
                        <Link className="font-semibold text-[#0c1117] hover:underline" href={`/${locale}/organizations/${row.organization.slug}`}>
                          {localizeOrganizationName(row.organization, locale)}
                        </Link>
                      ) : (
                        <span className="font-semibold text-[#0c1117]">{row.teamNameSnapshot ?? "-"}</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs tabular-nums text-slate-600">{row.finalMark ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold">{labels.qualifierTitle}</h2>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3">{labels.rank}</th>
                  <th className="py-2 pr-3">{labels.team}</th>
                  <th className="py-2 text-right">{labels.time}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.qualifiedTeams.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 font-semibold tabular-nums">{row.finalRank}</td>
                    <td className="py-2.5 pr-3">
                      {row.organization ? (
                        <Link className="font-semibold text-[#0c1117] hover:underline" href={`/${locale}/organizations/${row.organization.slug}`}>
                          {localizeOrganizationName(row.organization, locale)}
                        </Link>
                      ) : (
                        <span className="font-semibold text-[#0c1117]">{row.teamNameSnapshot ?? "-"}</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs tabular-nums text-slate-600">{row.finalMark ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Trophy className="h-5 w-5 text-[#0c1117]" />
            {labels.historyTitle}
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-4">{labels.edition}</th>
                  <th className="py-2 pr-4">{labels.winner}</th>
                  <th className="py-2 pr-4">{labels.runnerUp}</th>
                  <th className="py-2">{labels.third}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.hakoneEditions.map((ed) => {
                  const top3 = ed.teamCompetitionResults.slice(0, 3);
                  return (
                    <tr key={ed.id}>
                      <td className="py-2.5 pr-4">
                        <Link className="font-semibold text-[#0c1117] hover:underline" href={`/${locale}/competitions/${ed.slug}`}>
                          {localizeCompetitionEditionName(ed, locale)} ({ed.year})
                        </Link>
                      </td>
                      {[0, 1, 2].map((idx) => (
                        <td key={idx} className="py-2.5 pr-4">
                          {top3[idx]?.organization ? (
                            <Link className="hover:underline" href={`/${locale}/organizations/${top3[idx].organization.slug}`}>
                              {localizeOrganizationName(top3[idx].organization, locale)}
                            </Link>
                          ) : (
                            top3[idx]?.teamNameSnapshot ?? "-"
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {ENABLE_HAKONE_LEG_RANKINGS ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-lg font-bold text-[#0c1117]">{labels.legsTitle}</h2>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {HAKONE_LEG_RANKING_SLUGS.map((legSlug, idx) => (
                <Link
                  key={legSlug}
                  href={`/${locale}/rankings/${legSlug}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition hover:border-[#0c1117] hover:bg-white hover:text-[#0c1117]"
                >
                  <span>{labels.legLabel(idx + 1)}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold text-[#0c1117]">{labels.compareTitle}</h2>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED_COMPARE_PAIRS.slice(0, 9).map((pair) => {
              const parsed = parseComparePair(pair);
              if (!parsed) return null;
              const leftOrg = compareOrgMap.get(parsed.leftSlug);
              const rightOrg = compareOrgMap.get(parsed.rightSlug);
              const leftLabel = leftOrg
                ? localizeOrganizationName(leftOrg, locale)
                : parsed.leftSlug.replace(/-university|-high-school/g, "");
              const rightLabel = rightOrg
                ? localizeOrganizationName(rightOrg, locale)
                : parsed.rightSlug.replace(/-university|-high-school/g, "");
              return (
                <Link
                  key={pair}
                  href={`/${locale}/compare/${pair}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition hover:border-[#0c1117] hover:text-[#0c1117]"
                >
                  <span className="truncate">{leftLabel} vs {rightLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    );

    return (
      <PageShell locale={locale} path={`/hubs/${slug}`} jsonLd={[breadcrumbJsonLd, hakoneEventJsonLd]}>
          <section className={isLiveOrFinal ? "panel !py-4 sm:!py-5" : "panel"}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">{meta.badge}</p>
              {!isLiveOrFinal && raceDayChangeCount > 0 ? (
                <RaceDayChangeJumpPill
                  locale={locale}
                  slug="hakone-2027"
                  targetId="hakone-103-roster"
                  count={raceDayChangeCount}
                />
              ) : null}
            </div>
            <h1 className={isLiveOrFinal ? "mt-1.5 text-2xl font-bold tracking-tight text-[#0c1117] sm:text-3xl" : "mt-2 text-3xl font-bold tracking-tight text-[#0c1117] sm:text-4xl"}>
              {meta.h1}
            </h1>
            {isLiveOrFinal ? (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600">
                <span className="font-medium">{compactLiveLine}</span>
                {raceDayChangeCount > 0 ? (
                  <RaceDayChangeJumpPill
                    locale={locale}
                    slug="hakone-2027"
                    targetId="hakone-103-roster"
                    count={raceDayChangeCount}
                  />
                ) : null}
              </div>
            ) : (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{labels.summaryTitle}</p>
                <p className="mt-1.5 text-sm leading-7 text-slate-700">{answerSummary}</p>
              </div>
            )}
            <div className={isLiveOrFinal ? "mt-3 flex flex-wrap items-center justify-between gap-2.5" : "mt-4 flex flex-wrap items-center justify-between gap-3"}>
              <ShareBar locale={locale} url={buildLocalizedUrl(locale, `/hubs/${slug}`)} title={meta.title} />
              <Link
                href={`/${locale}/play/grid`}
                className="inline-flex items-center gap-2 rounded-full bg-[#0c1117] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>
                  {locale === "zh"
                    ? `挑战襷九宫格 · 第103届箱根篇（${entry103.totalRunners}名限定）`
                    : locale === "zh-Hant"
                      ? `挑戰襷九宮格 · 第103屆箱根篇（${entry103.totalRunners}名限定）`
                      : locale === "ko"
                        ? "타스키 그리드 · 제103회 하코네"
                        : locale === "en"
                          ? "Play Tasuki Grid · 103rd Hakone"
                          : `第103回箱根 襷グリッドに挑戦（${entry103.totalRunners}名限定）`}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              </Link>
            </div>
          </section>

          {live.hasLiveResults ? (
            <HubLiveResultsSection locale={locale} slug="hakone-2027" live={live} />
          ) : null}

          <Hakone103RosterSection
            locale={locale}
            totalRunners={entry103.totalRunners}
            totalTeams={entry103.totalTeams}
            totalHighSchools={entry103.totalHighSchools}
            teams={entry103.teams}
            highSchoolPipelines={entry103.highSchoolPipelines}
            seasonContext={seasonContext}
            legLineup={legLineup}
            hasLiveResults={live.hasLiveResults}
          />

          {isLiveOrFinal ? (
            <details className="group rounded-2xl border border-slate-200 bg-white shadow-xs">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-bold text-[#0c1117] transition hover:bg-slate-50/70 [&::-webkit-details-marker]:hidden">
                <span>{labels.hakoneArchiveTitle}</span>
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="border-t border-slate-100 p-4 sm:p-6">
                {hakoneArchiveContent}
              </div>
            </details>
          ) : (
            hakoneArchiveContent
          )}
      </PageShell>
    );
  }

  if (slug === "new-year-ekiden-2027") {
    const [nyData, live] = await Promise.all([
      getNewYearEkiden2027HubData(),
      getNewYearEkiden2027LiveData(),
    ]);
    const meta = buildHubMeta(slug, locale, live);
    const breadcrumbJsonLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: locale === "ja" ? "ホーム" : locale === "zh" ? "首页" : locale === "zh-Hant" ? "首頁" : locale === "ko" ? "홈" : "Home",
          item: buildLocalizedUrl(locale),
        },
        { "@type": "ListItem", position: 2, name: meta.h1, item: buildLocalizedUrl(locale, `/hubs/${slug}`) },
      ],
    };
    const lastYearRankBySlug: Record<string, number> = {};
    for (const row of nyData.latestEdition?.teamCompetitionResults ?? []) {
      if (row.finalRank && row.organization) lastYearRankBySlug[row.organization.slug] = row.finalRank;
    }
    const entry71 = await getNewYear71EntryData(lastYearRankBySlug);
    const legLineup = await getNewYear71LegLineupData(entry71.teams);
    const defendingChamp = nyData.top8Teams[0]?.organization;
    const champName = defendingChamp ? localizeOrganizationName(defendingChamp, locale) : "";

    const nySummary = live.hasLiveResults
      ? meta.description
      : locale === "zh"
        ? `第71届全日本实业团对抗驿传（新年驿传2027）将于 2027年1月1日（元旦）9:15 在群马县发枪（全7区 100.0km），全国6大地区预选突围的37支实业团・440名选手出战。上届（第70届）冠军为 ${champName}。本届起首次引入前10名「种子权」新规，外援国际区间改为4区或6区二选一。`
        : locale === "zh-Hant"
          ? `第71屆全日本實業團對抗驛傳（新年驛傳2027）將於 2027年1月1日（元旦）9:15 在群馬縣開跑（全7區 100.0km），全國6大地區37支實業團出戰。上屆冠軍為 ${champName}，本屆起首次導入前10名「種子權」與4/6區外援區間選擇制。`
          : locale === "ko"
            ? `제71회 전일본 실업단 대항 역전(뉴이어 역전 2027)은 2027년 1월 1일 9:15 군마현에서 열립니다(7구간 100.0km, 37개 팀 440명). 직전 우승팀은 ${champName}이며, 이번 대회부터 상위 10개 팀 시드권과 인터내셔널 구간(4구/6구 선택) 규정이 새로 도입됩니다.`
            : locale === "en"
              ? `The 71st New Year Ekiden (All-Japan Corporate Ekiden) starts on January 1, 2027 at 9:15 JST in Gunma (7 legs, 100.0 km) with 37 regional qualifiers and 440 entered athletes. Defending champion is ${champName}. New for 2027: Top-10 seeding for next year and flexible International Leg placement (Leg 4 or Leg 6).`
              : `第71回全日本実業団対抗駅伝（ニューイヤー駅伝2027）は2027年1月1日（元日）9:15に群馬県庁前をスタート（全7区間・100.0km）。全国6地区の予選を突破した37チーム・440名が挑みます。前回覇者は${champName}。今大会から上位10チームへの「シード権」導入およびインターナショナル区間（4区・6区選択制）の新ルールが採用されます。`;

    const top8Title =
      locale === "zh"
        ? "上届（第70届）前8名入赏实业团"
        : locale === "zh-Hant"
          ? "上屆（第70屆）前8名入賞實業團"
          : locale === "ko"
            ? "직전(제70회) 상위 8개 입상 팀"
            : locale === "en"
              ? "Previous Edition (70th) Top 8 Teams"
              : "前回（第70回）上位8チーム入賞結果";

    const nyMinYear = nyData.editions.length > 0 ? Math.min(...nyData.editions.map((e) => e.year)) : 2017;
    const nyMaxYear = nyData.editions.length > 0 ? Math.max(...nyData.editions.map((e) => e.year)) : 2026;
    const nyHistoryTitle =
      locale === "zh"
        ? `新年驿传 历届前三名（${nyMinYear}–${nyMaxYear}）`
        : locale === "zh-Hant"
          ? `新年驛傳 歷屆前三名（${nyMinYear}–${nyMaxYear}）`
          : locale === "ko"
            ? `뉴이어 역전 역대 톱3 (${nyMinYear}–${nyMaxYear})`
            : locale === "en"
              ? `New Year Ekiden Recent Champions (${nyMinYear}–${nyMaxYear})`
              : `ニューイヤー駅伝 歴代上位3チーム（${nyMinYear}〜${nyMaxYear}）`;

    const nyDateModifiedMs = Math.max(
      nyData.latestEdition && "updatedAt" in nyData.latestEdition && nyData.latestEdition.updatedAt
        ? (nyData.latestEdition as { updatedAt: Date }).updatedAt.getTime()
        : 0,
      live.latestUpdatedAt ? new Date(live.latestUpdatedAt).getTime() : 0,
    );
    const nyDateModified = nyDateModifiedMs > 0 ? new Date(nyDateModifiedMs).toISOString() : undefined;

    const nyEventJsonLd = {
      "@context": "https://schema.org",
      "@type": "SportsEvent",
      "@id": `${hubCanonicalUrl}#event`,
      name: meta.h1,
      description: nySummary,
      inLanguage: htmlLangMap[locale],
      sport: "Ekiden",
      startDate: "2027-01-01T09:15:00+09:00",
      endDate: "2027-01-01T14:30:00+09:00",
      eventStatus:
        live.phase === "final"
          ? "https://schema.org/EventCompleted"
          : "https://schema.org/EventScheduled",
      location: {
        "@type": "Place",
        name: locale === "ja" ? "群馬県庁前発着（全7区間・100.0km）" : "Gunma Prefectural Office, Maebashi, Japan (7 legs, 100.0 km)",
        address: { "@type": "PostalAddress", addressRegion: "Gunma", addressCountry: "JP" },
      },
      url: hubCanonicalUrl,
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": hubCanonicalUrl,
        dateModified: nyDateModified,
        isPartOf: { "@id": siteEntityIds.dataset },
      },
    };

    const isNyLiveOrFinal = live.phase !== "pre";
    const nyRaceDayChangeCount = Math.max(live.raceDayChangeCount, legLineup.raceDayChangeCount);
    const nyLiveLeaderName = live.standings[0]?.organization
      ? localizeOrganizationName(live.standings[0].organization, locale)
      : live.standings[0]?.teamNameSnapshot
        ? localizeOrganizationName({ nameJa: live.standings[0].teamNameSnapshot }, locale)
        : null;
    const nyCompactLiveLine = isNyLiveOrFinal
      ? formatLiveProgressNote(
          "new-year-ekiden-2027",
          locale,
          live.phase,
          live.latestLeg,
          false,
          nyLiveLeaderName,
        )
      : null;

    const nyArchiveContent = (
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="panel">
          <h2 className="text-lg font-bold">{top8Title}</h2>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">{labels.rank}</th>
                <th className="py-2 pr-3">{labels.team}</th>
                <th className="py-2 text-right">{labels.time}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {nyData.top8Teams.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pr-3 font-semibold tabular-nums">{row.finalRank}</td>
                  <td className="py-2.5 pr-3">
                    {row.organization ? (
                      <Link className="font-semibold text-[#0c1117] hover:underline" href={`/${locale}/organizations/${row.organization.slug}`}>
                        {localizeOrganizationName(row.organization, locale)}
                      </Link>
                    ) : (
                      <span className="font-semibold text-[#0c1117]">{row.teamNameSnapshot ?? "-"}</span>
                    )}
                  </td>
                  <td className="py-2.5 text-right font-mono text-xs tabular-nums text-slate-600">{row.finalMark ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Trophy className="h-5 w-5 text-[#0c1117]" />
            {nyHistoryTitle}
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-4">{labels.edition}</th>
                  <th className="py-2 pr-4">{labels.winner}</th>
                  <th className="py-2 pr-4">{labels.runnerUp}</th>
                  <th className="py-2">{labels.third}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {nyData.editions.map((ed) => {
                  const top3 = ed.teamCompetitionResults.slice(0, 3);
                  return (
                    <tr key={ed.id}>
                      <td className="py-2.5 pr-4">
                        <Link className="font-semibold text-[#0c1117] hover:underline" href={`/${locale}/competitions/${ed.slug}`}>
                          {localizeCompetitionEditionName(ed, locale)} ({ed.year})
                        </Link>
                      </td>
                      {[0, 1, 2].map((idx) => (
                        <td key={idx} className="py-2.5 pr-4">
                          {top3[idx]?.organization ? (
                            <Link className="hover:underline" href={`/${locale}/organizations/${top3[idx].organization.slug}`}>
                              {localizeOrganizationName(top3[idx].organization, locale)}
                            </Link>
                          ) : (
                            top3[idx]?.teamNameSnapshot ?? "-"
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );

    return (
      <PageShell locale={locale} path={`/hubs/${slug}`} jsonLd={[breadcrumbJsonLd, nyEventJsonLd]}>
        <section className={isNyLiveOrFinal ? "panel !py-4 sm:!py-5" : "panel"}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">{meta.badge}</p>
            {!isNyLiveOrFinal && nyRaceDayChangeCount > 0 ? (
              <RaceDayChangeJumpPill
                locale={locale}
                slug="new-year-ekiden-2027"
                targetId="new-year-71-roster"
                count={nyRaceDayChangeCount}
              />
            ) : null}
          </div>
          <h1 className={isNyLiveOrFinal ? "mt-1.5 text-2xl font-bold tracking-tight text-[#0c1117] sm:text-3xl" : "mt-2 text-3xl font-bold tracking-tight text-[#0c1117] sm:text-4xl"}>
            {meta.h1}
          </h1>
          {isNyLiveOrFinal ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600">
              <span className="font-medium">{nyCompactLiveLine}</span>
              {nyRaceDayChangeCount > 0 ? (
                <RaceDayChangeJumpPill
                  locale={locale}
                  slug="new-year-ekiden-2027"
                  targetId="new-year-71-roster"
                  count={nyRaceDayChangeCount}
                />
              ) : null}
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{labels.summaryTitle}</p>
              <p className="mt-1.5 text-sm leading-7 text-slate-700">{nySummary}</p>
            </div>
          )}
          <div className={isNyLiveOrFinal ? "mt-3 flex flex-wrap items-center justify-between gap-2.5" : "mt-4 flex flex-wrap items-center justify-between gap-3"}>
            <ShareBar locale={locale} url={buildLocalizedUrl(locale, `/hubs/${slug}`)} title={meta.title} />
            <Link
              href={`/${locale}/hubs/hakone-2027`}
              className="inline-flex items-center gap-2 rounded-full bg-[#0c1117] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
            >
              <span>
                {locale === "zh"
                  ? "查看第103届箱根驿传 2027 专题"
                  : locale === "zh-Hant"
                    ? "查看第103屆箱根驛傳 2027 專題"
                    : locale === "ko"
                      ? "제103회 하코네 역전 2027 특집 보기"
                      : locale === "en"
                        ? "103rd Hakone Ekiden 2027 Hub"
                        : "第103回箱根駅伝 2027 特集へ"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>

        {live.hasLiveResults ? (
          <HubLiveResultsSection locale={locale} slug="new-year-ekiden-2027" live={live} />
        ) : null}

        <NewYear71RosterSection
          locale={locale}
          totalRunners={entry71.totalRunners}
          totalTeams={entry71.totalTeams}
          totalUniversities={entry71.totalUniversities}
          teams={entry71.teams}
          universityPipelines={entry71.universityPipelines}
          legLineup={legLineup}
          hasLiveResults={live.hasLiveResults}
        />

        {isNyLiveOrFinal ? (
          <details className="group rounded-2xl border border-slate-200 bg-white shadow-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-bold text-[#0c1117] transition hover:bg-slate-50/70 [&::-webkit-details-marker]:hidden">
              <span>{labels.newYearArchiveTitle}</span>
              <ChevronDown
                className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="border-t border-slate-100 p-4 sm:p-6">
              {nyArchiveContent}
            </div>
          </details>
        ) : (
          nyArchiveContent
        )}
      </PageShell>
    );
  }

  notFound();
}
