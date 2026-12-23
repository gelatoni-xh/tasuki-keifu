import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/page-shell";
import { RankBadge } from "@/components/rank-badge";
import { ShareBar } from "@/components/share-bar";
import { isLocale, type Locale } from "@/lib/i18n";
import { getDisplayMembership } from "@/lib/membership";
import {
  localizeCompetitionEditionName,
  localizeOrganizationName,
  localizePersonName,
} from "@/lib/entity-localization";
import {
  getHakoneLegRankingData,
  getPersonalBestRankingData,
  getSeasonBestRankingData,
  HAKONE_LEG_RANKING_SLUGS,
  isForeignNationality,
  isRankingSlugEnabled,
  isSeoRankingSlug,
  parseHakoneLegSlug,
  parsePbRankingSlug,
  parseRankingScope,
  parseSeasonRankingSlug,
  PB_RANKING_SLUGS,
  SEASON_2026_RANKING_SLUGS,
  type RankingScope,
} from "@/lib/seo-hubs";
import { getTasukiTheme } from "@/lib/tasuki-colors";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";

export const revalidate = 1800;

type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ scope?: string | string[] }>;
};

function getScopeCopy(locale: Locale) {
  switch (locale) {
    case "zh":
      return {
        jpPb: "日本选手历代",
        allPb: "综合（含外籍）",
        allHakone: "综合（公式纪录）",
        jpHakone: "日本选手历代",
        dateCol: "达成日期",
      };
    case "zh-Hant":
      return {
        jpPb: "日本選手歷代",
        allPb: "綜合（含外籍）",
        allHakone: "綜合（公式紀錄）",
        jpHakone: "日本選手歷代",
        dateCol: "達成日期",
      };
    case "ko":
      return {
        jpPb: "일본 선수 역대",
        allPb: "종합(외국인 포함)",
        allHakone: "종합(공식 기록)",
        jpHakone: "일본 선수 역대",
        dateCol: "달성일",
      };
    case "en":
      return {
        jpPb: "Japanese All-Time",
        allPb: "Overall (incl. Intl.)",
        allHakone: "Overall (Official)",
        jpHakone: "Japanese All-Time",
        dateCol: "Date",
      };
    default:
      return {
        jpPb: "日本人歴代",
        allPb: "総合（外国人含む）",
        allHakone: "総合（公式記録）",
        jpHakone: "日本人歴代",
        dateCol: "達成日",
      };
  }
}

function buildScopeHref(locale: Locale, slug: string, scope: RankingScope, defaultScope: RankingScope) {
  return scope === defaultScope ? `/${locale}/rankings/${slug}` : `/${locale}/rankings/${slug}?scope=${scope}`;
}

function formatAchievedDate(value: Date | null | undefined): string {
  if (!value) return "-";
  return value.toISOString().slice(0, 10);
}

function buildRankingMeta(slug: string, locale: Locale) {
  const leg = parseHakoneLegSlug(slug);
  if (leg !== null) {
    switch (locale) {
      case "zh":
        return {
          title: `箱根驿传 第${leg}区 历代区间纪录排行榜 TOP 10`,
          description: `箱根驿传第${leg}区官方历代前10最快区间成绩排行榜，汇总历届选手用时、所属大学与届次记录。`,
          h1: `箱根驿传 第${leg}区 历代区间纪录 TOP 10`,
          keywords: [`箱根驿传 第${leg}区`, `箱根驿传${leg}区纪录`, "箱根驿传区间赏"],
        };
      case "zh-Hant":
        return {
          title: `箱根驛傳 第${leg}區 歷代區間紀錄排行榜 TOP 10`,
          description: `箱根驛傳第${leg}區官方歷代前10最快區間成績排行榜，彙整歷屆選手用時、所屬大學與屆次記錄。`,
          h1: `箱根驛傳 第${leg}區 歷代區間紀錄 TOP 10`,
          keywords: [`箱根驛傳 第${leg}區`, `箱根驛傳${leg}區紀錄`],
        };
      case "ko":
        return {
          title: `하코네 역전 ${leg}구 역대 구간 기록 랭킹 TOP 10`,
          description: `하코네 역전 ${leg}구 공식 역대 상위 10위 구간 기록 순위, 출전 선수, 소속 대학 및 대회 회차 정보를 확인하세요.`,
          h1: `하코네 역전 ${leg}구 역대 구간 기록 TOP 10`,
          keywords: [`하코네 역전 ${leg}구`, "하코네 역전 구간 기록"],
        };
      case "en":
        return {
          title: `Hakone Ekiden Leg ${leg} All-Time Fastest Splits TOP 10`,
          description: `Official Top 10 all-time fastest Hakone Ekiden Leg ${leg} splits, with runner profiles, universities, and edition records.`,
          h1: `Hakone Ekiden Leg ${leg} All-Time TOP 10`,
          keywords: [`Hakone Ekiden Leg ${leg}`, `Hakone Ekiden Leg ${leg} record`],
        };
      default:
        return {
          title: `箱根駅伝 ${leg}区 歴代区間記録ランキング TOP10`,
          description: `箱根駅伝${leg}区の公式歴代上位10傑ランキング。区間タイム・選手・大学・回次別に一覧表示します。`,
          h1: `箱根駅伝 ${leg}区 歴代区間記録 TOP10`,
          keywords: [`箱根駅伝 ${leg}区`, `箱根駅伝 ${leg}区 歴代`, `箱根駅伝 ${leg}区 記録`],
        };
    }
  }

  const seasonSpec = parseSeasonRankingSlug(slug);
  const discLabel: Record<Locale, Record<string, string>> = {
    ja: { m5000: "5000m", m10000: "10000m", half_marathon: "ハーフマラソン", marathon: "マラソン" },
    zh: { m5000: "5000米", m10000: "10000米", half_marathon: "半程马拉松", marathon: "马拉松" },
    "zh-Hant": { m5000: "5000公尺", m10000: "10000公尺", half_marathon: "半程馬拉松", marathon: "馬拉松" },
    ko: { m5000: "5000m", m10000: "10000m", half_marathon: "하프 마라톤", marathon: "마라톤" },
    en: { m5000: "5000m", m10000: "10000m", half_marathon: "Half Marathon", marathon: "Marathon" },
  };
  if (seasonSpec) {
    const d = discLabel[locale][seasonSpec.discipline] ?? seasonSpec.label;
    switch (locale) {
      case "zh":
        return {
          title: `2026 年度日本男子 ${d} 排行榜 TOP 50（室外）`,
          description: `对照 World Athletics 官方 2026 赛季室外认证成绩收录的日本男子 ${d} 年度前 50 名排行榜，附选手所属、达成日期与比赛地点。`,
          h1: `2026 年度日本男子 ${d} 排行榜 TOP 50`,
          keywords: [`2026 日本男子 ${d}`, `2026 ${d} 日本年度榜`, `日本长跑 2026 ${d}`],
        };
      case "zh-Hant":
        return {
          title: `2026 年度日本男子 ${d} 排行榜 TOP 50（室外）`,
          description: `對照 World Athletics 官方 2026 賽季室外認證成績收錄的日本男子 ${d} 年度前 50 名排行榜，附選手所屬、達成日期與比賽地點。`,
          h1: `2026 年度日本男子 ${d} 排行榜 TOP 50`,
          keywords: [`2026 日本男子 ${d}`, `2026 ${d} 日本年度榜`],
        };
      case "ko":
        return {
          title: `2026 시즌 일본 남자 ${d} 랭킹 TOP 50 (실외)`,
          description: `World Athletics 2026 시즌 실외 공인 기록 기준 일본 남자 ${d} 상위 50명 순위, 소속 팀 및 달성일 정보.`,
          h1: `2026 시즌 일본 남자 ${d} 랭킹 TOP 50`,
          keywords: [`2026 일본 ${d} 랭킹`, `일본 육상 2026 ${d}`],
        };
      case "en":
        return {
          title: `2026 Japan Men's ${d} Season Rankings (Outdoor TOP 50)`,
          description: `Official 2026 World Athletics outdoor/regular top 50 Japanese men's ${d} performances (best by athlete), with team affiliations, dates, and venues.`,
          h1: `2026 Japan Men's ${d} Top 50`,
          keywords: [`2026 Japan ${d} rankings`, `Japan men ${d} 2026`],
        };
      default:
        return {
          title: `2026年 日本男子 ${d} 年度ランキング TOP50（屋外）`,
          description: `World Athletics公認の2026年屋外・ロード記録（選手別最高）に基づく日本男子${d}年間上位50傑。所属・達成日・会場とあわせて確認できます。`,
          h1: `2026年 日本男子 ${d} 年度ランキング TOP50`,
          keywords: [`2026年 ${d} 日本ランキング`, `男子${d} 2026 年度ランキング`],
        };
    }
  }

  const pb = parsePbRankingSlug(slug)!;
  const d = discLabel[locale][pb.discipline] ?? pb.label;
  switch (locale) {
    case "zh":
      return {
        title: `日本驿传选手 ${d} 个人最好成绩(PB)排行榜 TOP 50`,
        description: `按日本长跑与箱根驿传数据库收录的 ${d} 个人最好成绩(PB)排序，查看前50名选手所属大学与实业团。`,
        h1: `日本驿传选手 ${d} PB 排行榜`,
        keywords: [`日本长跑 ${d} PB`, `箱根驿传 ${d} 排行`],
      };
    case "zh-Hant":
      return {
        title: `日本驛傳選手 ${d} 個人最佳成績(PB)排行榜 TOP 50`,
        description: `依日本長跑與箱根驛傳資料庫收錄的 ${d} 個人最佳成績(PB)排序，查看前50名選手所屬大學與實業團。`,
        h1: `日本驛傳選手 ${d} PB 排行榜`,
        keywords: [`日本長跑 ${d} PB`, `箱根驛傳 ${d} 排行`],
      };
    case "ko":
      return {
        title: `일본 역전 선수 ${d} 개인 최고 기록(PB) 랭킹 TOP 50`,
        description: `일본 장거리 육상 및 하코네 역전 데이터베이스 기준 ${d} 최고 기록(PB) 상위 50명 순위.`,
        h1: `일본 역전 선수 ${d} PB 랭킹`,
        keywords: [`일본 육상 ${d} 기록`, `하코네 역전 ${d}`],
      };
    case "en":
      return {
        title: `Japanese Ekiden Runners ${d} Personal Best (PB) Rankings`,
        description: `Top 50 fastest ${d} personal bests among Japanese Ekiden runners with university and corporate team links.`,
        h1: `Japanese Ekiden ${d} PB Rankings`,
        keywords: [`Japanese ${d} rankings`, `Hakone Ekiden ${d} PB`],
      };
    default:
      return {
        title: `駅伝選手 ${d} 自己ベスト(PB)ランキング TOP50`,
        description: `駅伝データベース収録選手の${d}自己ベスト（PB）上位50名ランキング。所属大学・実業団とあわせて確認できます。`,
        h1: `駅伝選手 ${d} 自己ベスト（PB）ランキング`,
        keywords: [`駅伝 ${d} ランキング`, `大学駅伝 ${d} 持ちタイム`],
      };
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isSeoRankingSlug(slug) || !isRankingSlugEnabled(slug)) {
    return { robots: { index: false, follow: false } };
  }
  const meta = buildRankingMeta(slug, locale);
  return buildPageMetadata({
    locale,
    path: `/rankings/${slug}`,
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
    useDynamicOgImage: true,
  });
}

export default async function RankingPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  const resolvedSearchParams = await searchParams;
  if (!isLocale(locale) || !isSeoRankingSlug(slug) || !isRankingSlugEnabled(slug)) notFound();

  const meta = buildRankingMeta(slug, locale);
  const scopeCopy = getScopeCopy(locale);
  const leg = parseHakoneLegSlug(slug);
  const seasonSpec = parseSeasonRankingSlug(slug);
  const pbSpec = parsePbRankingSlug(slug);

  const rankingsIndexLabel =
    locale === "zh"
      ? "历代纪录排行榜"
      : locale === "zh-Hant"
        ? "歷代紀錄排行榜"
        : locale === "ko"
          ? "역대 기록 랭킹"
          : locale === "en"
            ? "All-Time Rankings"
            : "歴代記録一覧";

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
      { "@type": "ListItem", position: 2, name: rankingsIndexLabel, item: buildLocalizedUrl(locale, "/rankings") },
      { "@type": "ListItem", position: 3, name: meta.h1, item: buildLocalizedUrl(locale, `/rankings/${slug}`) },
    ],
  };

  if (leg !== null) {
    const scope = parseRankingScope(resolvedSearchParams.scope, "all");
    const rows = await getHakoneLegRankingData(leg, scope);
    const fastest = rows[0];
    const japaneseBest =
      scope === "all" && fastest && isForeignNationality(fastest.person.nationality)
        ? (await getHakoneLegRankingData(leg, "jp"))[0] ?? null
        : null;
    const fastestName = fastest ? localizePersonName(fastest.person, locale) : "-";
    const fastestOrg = fastest?.organization ? localizeOrganizationName(fastest.organization, locale) : "";
    const jpBestName = japaneseBest ? localizePersonName(japaneseBest.person, locale) : "";
    const jpBestOrg = japaneseBest?.organization ? localizeOrganizationName(japaneseBest.organization, locale) : "";
    const jpBestSentence = japaneseBest
      ? locale === "zh"
        ? ` 日本选手最高纪录为 ${japaneseBest.mark}，由 ${jpBestName}（${jpBestOrg}，${localizeCompetitionEditionName(japaneseBest.race.competitionEdition, locale)}）创造。`
        : locale === "zh-Hant"
          ? ` 日本選手最高紀錄為 ${japaneseBest.mark}，由 ${jpBestName}（${jpBestOrg}）創造。`
          : locale === "ko"
            ? ` 일본인 최고 기록은 ${jpBestName}(${jpBestOrg})의 ${japaneseBest.mark}입니다.`
            : locale === "en"
              ? ` Top Japanese mark: ${japaneseBest.mark} by ${jpBestName} (${jpBestOrg}).`
              : ` 日本人最高記録は、${jpBestName}（${jpBestOrg}・${localizeCompetitionEditionName(japaneseBest.race.competitionEdition, locale)}）の ${japaneseBest.mark} です。`
      : "";
    const summary = fastest
      ? (locale === "zh"
          ? `箱根驿传第${leg}区${scope === "jp" ? "日本选手" : ""}历代最快纪录为 ${fastest.mark}，由 ${fastestName}（${fastestOrg}，${localizeCompetitionEditionName(fastest.race.competitionEdition, locale)}）创造。`
          : locale === "zh-Hant"
            ? `箱根驛傳第${leg}區${scope === "jp" ? "日本選手" : ""}歷代最快紀錄為 ${fastest.mark}，由 ${fastestName}（${fastestOrg}）創造。`
            : locale === "ko"
              ? `하코네 역전 ${leg}구 ${scope === "jp" ? "일본 선수 " : ""}역대 최고 기록은 ${fastestName}(${fastestOrg})의 ${fastest.mark}입니다.`
              : locale === "en"
                ? `The all-time fastest ${scope === "jp" ? "Japanese " : ""}Hakone Ekiden Leg ${leg} mark is ${fastest.mark} by ${fastestName} (${fastestOrg}).`
                : `箱根駅伝${leg}区の${scope === "jp" ? "日本人" : ""}歴代最速記録は、${fastestName}（${fastestOrg}・${localizeCompetitionEditionName(fastest.race.competitionEdition, locale)}）の ${fastest.mark} です。`) +
        jpBestSentence
      : "";

    return (
      <PageShell locale={locale} path={`/rankings/${slug}`} jsonLd={breadcrumbJsonLd} mainClassName="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <section className="panel">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                {locale === "ja"
                  ? "箱根駅伝 歴代区間記録"
                  : locale === "zh"
                    ? "箱根驿传 历代区间纪录"
                    : locale === "zh-Hant"
                      ? "箱根驛傳 歷代區間紀錄"
                      : locale === "ko"
                        ? "하코네 역전 역대 구간 기록"
                        : "Hakone Ekiden All-Time Records"}
              </div>
              <Link
                href={`/${locale}/rankings`}
                className="text-xs font-semibold text-slate-500 transition hover:text-[#0c1117] hover:underline"
              >
                ← {rankingsIndexLabel}
              </Link>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0c1117] sm:text-3xl">{meta.h1}</h1>
            {summary ? (
              <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm leading-6 text-slate-700">
                {summary}
              </p>
            ) : null}
            <div className="mt-4">
              <ShareBar locale={locale} url={buildLocalizedUrl(locale, `/rankings/${slug}`)} title={meta.title} />
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {HAKONE_LEG_RANKING_SLUGS.map((otherSlug, idx) => (
                  <Link
                    key={otherSlug}
                    href={buildScopeHref(locale, otherSlug, scope, "all")}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      otherSlug === slug
                        ? "bg-[#0c1117] text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-[#0c1117] hover:text-[#0c1117]"
                    }`}
                  >
                    {locale === "en" ? `Leg ${idx + 1}` : locale === "ko" ? `${idx + 1}구` : locale === "zh-Hant" ? `${idx + 1}區` : `${idx + 1}区`}
                  </Link>
                ))}
              </div>
              <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
                {(["all", "jp"] as const).map((option) => (
                  <Link
                    key={option}
                    href={buildScopeHref(locale, slug, option, "all")}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      scope === option
                        ? "bg-[#0c1117] text-white shadow-xs"
                        : "text-slate-600 hover:text-[#0c1117]"
                    }`}
                  >
                    {option === "all" ? scopeCopy.allHakone : scopeCopy.jpHakone}
                  </Link>
                ))}
              </div>
            </div>
          </section>

          <section className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">{locale === "en" ? "Rank" : locale === "ko" ? "순위" : locale === "zh" || locale === "zh-Hant" ? "排名" : "順位"}</th>
                  <th className="py-2.5 pr-3">{locale === "en" ? "Athlete" : locale === "ko" ? "선수" : locale === "zh" ? "选手" : locale === "zh-Hant" ? "選手" : "選手"}</th>
                  <th className="py-2.5 pr-3">{locale === "en" ? "Team" : locale === "ko" ? "소속" : locale === "zh" ? "大学" : locale === "zh-Hant" ? "大學" : "大学"}</th>
                  <th className="py-2.5 pr-3">{locale === "en" ? "Edition" : locale === "ko" ? "대회" : locale === "zh" ? "届次" : locale === "zh-Hant" ? "屆次" : "大会"}</th>
                  <th className="py-2.5 text-right">{locale === "en" ? "Time" : locale === "ko" ? "기록" : locale === "zh" ? "成绩" : locale === "zh-Hant" ? "成績" : "記録"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => {
                  const accent = row.organization ? getTasukiTheme(row.organization.nameJa, row.organization.type) : null;
                  return (
                    <tr key={row.id} className="transition hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <RankBadge rank={idx + 1} variant="circle" />
                      </td>
                      <td className="py-3 pr-3">
                        <div className="inline-flex items-center gap-1.5">
                          <Link className="font-semibold text-[#0c1117] hover:underline" href={`/${locale}/players/${row.person.slug}`}>
                            {localizePersonName(row.person, locale)}
                          </Link>
                          {isForeignNationality(row.person.nationality) ? (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                              {row.person.nationality}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        {row.organization ? (
                          <Link className="inline-flex items-center gap-2 text-slate-700 hover:text-[#0c1117] hover:underline" href={`/${locale}/organizations/${row.organization.slug}`}>
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: accent?.primary ?? "#64748b" }}
                            />
                            <span>{localizeOrganizationName(row.organization, locale)}</span>
                          </Link>
                        ) : (
                          <span className="text-slate-600">{row.organizationNameSnapshot ?? "-"}</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        {row.race.competitionEdition.isListed ? (
                          <Link className="text-slate-600 hover:text-[#0c1117] hover:underline" href={`/${locale}/competitions/${row.race.competitionEdition.slug}`}>
                            {localizeCompetitionEditionName(row.race.competitionEdition, locale)}
                          </Link>
                        ) : (
                          <span className="text-slate-500">
                            {localizeCompetitionEditionName(row.race.competitionEdition, locale)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 text-right font-mono text-sm font-semibold tabular-nums text-[#0c1117]">{row.mark}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
      </PageShell>
    );
  }

  if (seasonSpec) {
    const records = await getSeasonBestRankingData(seasonSpec.year, seasonSpec.discipline);
    const pbCounterpartSlug = slug.replace(/^2026-/, "pb-");
    const venueColLabel =
      locale === "en" ? "Venue" : locale === "ko" ? "장소" : locale === "zh" ? "地点" : locale === "zh-Hant" ? "地點" : "会場";
    return (
      <PageShell locale={locale} path={`/rankings/${slug}`} jsonLd={breadcrumbJsonLd} mainClassName="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <section className="panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8a1f2d]">
              {locale === "ja"
                ? "2026年 日本男子 年度ランキング（屋外）"
                : locale === "zh"
                  ? "2026 年度日本男子排行榜（室外）"
                  : locale === "zh-Hant"
                    ? "2026 年度日本男子排行榜（室外）"
                    : locale === "ko"
                      ? "2026 시즌 일본 남자 랭킹 (실외)"
                      : "2026 Season Rankings (Outdoor)"}
            </div>
            <Link
              href={`/${locale}/rankings`}
              className="text-xs font-semibold text-slate-500 transition hover:text-[#0c1117] hover:underline"
            >
              ← {rankingsIndexLabel}
            </Link>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0c1117] sm:text-3xl">{meta.h1}</h1>
          <p className="mt-2 text-sm text-slate-600">{meta.description}</p>
          <div className="mt-4">
            <ShareBar locale={locale} url={buildLocalizedUrl(locale, `/rankings/${slug}`)} title={meta.title} />
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {SEASON_2026_RANKING_SLUGS.map((seasonSlug) => {
                const tabLabel =
                  seasonSlug === "2026-5000m"
                    ? locale === "zh" ? "5000米" : locale === "zh-Hant" ? "5000公尺" : "5000m"
                    : seasonSlug === "2026-10000m"
                      ? locale === "zh" ? "10000米" : locale === "zh-Hant" ? "10000公尺" : "10000m"
                      : seasonSlug === "2026-half-marathon"
                        ? locale === "ja" ? "ハーフマラソン" : locale === "zh" ? "半程马拉松" : locale === "zh-Hant" ? "半程馬拉松" : locale === "ko" ? "하프 마라톤" : "Half Marathon"
                        : locale === "ja" ? "マラソン" : locale === "zh" ? "马拉松" : locale === "zh-Hant" ? "馬拉松" : locale === "ko" ? "마라톤" : "Marathon";
                return (
                  <Link
                    key={seasonSlug}
                    href={`/${locale}/rankings/${seasonSlug}`}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      seasonSlug === slug
                        ? "bg-[#0c1117] text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-[#0c1117] hover:text-[#0c1117]"
                    }`}
                  >
                    {tabLabel}
                  </Link>
                );
              })}
            </div>
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
              <span className="rounded-full bg-[#0c1117] px-3 py-1 text-xs font-semibold text-white shadow-xs">
                {locale === "en" ? "2026 Season" : locale === "ko" ? "2026 시즌" : locale === "zh" || locale === "zh-Hant" ? "2026 年度" : "2026年度"}
              </span>
              <Link
                href={`/${locale}/rankings/${pbCounterpartSlug}`}
                className="rounded-full px-3 py-1 text-xs font-semibold text-slate-600 transition hover:text-[#0c1117]"
              >
                {locale === "en" ? "All-Time PB" : locale === "ko" ? "역대 PB" : locale === "zh" ? "历代 PB" : locale === "zh-Hant" ? "歷代 PB" : "歴代PB"}
              </Link>
            </div>
          </div>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">{locale === "en" ? "Rank" : locale === "ko" ? "순위" : locale === "zh" || locale === "zh-Hant" ? "排名" : "順位"}</th>
                <th className="py-2.5 pr-3">{locale === "en" ? "Athlete" : locale === "ko" ? "선수" : locale === "zh" ? "选手" : locale === "zh-Hant" ? "選手" : "選手"}</th>
                <th className="py-2.5 pr-3">{locale === "en" ? "Affiliation" : locale === "ko" ? "소속" : locale === "zh" ? "所属" : locale === "zh-Hant" ? "所屬" : "所属"}</th>
                <th className="hidden py-2.5 pr-3 md:table-cell">{venueColLabel}</th>
                <th className="hidden py-2.5 pr-3 sm:table-cell">{scopeCopy.dateCol}</th>
                <th className="py-2.5 text-right">2026 SB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((rec, idx) => {
                const org = getDisplayMembership(rec.person.memberships)?.organization ?? null;
                const accent = org ? getTasukiTheme(org.nameJa, org.type) : null;
                return (
                  <tr key={rec.id} className="transition hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold tabular-nums text-slate-500">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${
                          idx === 0
                            ? "bg-[#0c1117] text-white"
                            : idx < 3
                              ? "bg-slate-200/80 text-[#0c1117]"
                              : "text-slate-500"
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <Link className="font-semibold text-[#0c1117] hover:underline" href={`/${locale}/players/${rec.person.slug}`}>
                        {localizePersonName(rec.person, locale)}
                      </Link>
                    </td>
                    <td className="py-3 pr-3">
                      {org ? (
                        <Link className="inline-flex items-center gap-2 text-slate-700 hover:text-[#0c1117] hover:underline" href={`/${locale}/organizations/${org.slug}`}>
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: accent?.primary ?? "#64748b" }}
                          />
                          <span>{localizeOrganizationName(org, locale)}</span>
                        </Link>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="hidden py-3 pr-3 text-xs text-slate-500 md:table-cell">
                      {rec.venue ?? "-"}
                    </td>
                    <td className="hidden py-3 pr-3 font-mono text-xs tabular-nums text-slate-500 sm:table-cell">
                      {formatAchievedDate(rec.achievedOn)}
                    </td>
                    <td className="py-3 text-right font-mono text-sm font-semibold tabular-nums text-[#0c1117]">{rec.mark}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </PageShell>
    );
  }

  // PB Ranking (Japanese athletes only)
  const records = await getPersonalBestRankingData(pbSpec!.discipline);
  const seasonCounterpartSlug = slug.replace(/^pb-/, "2026-");
  return (
    <PageShell locale={locale} path={`/rankings/${slug}`} jsonLd={breadcrumbJsonLd} mainClassName="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <section className="panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
              {locale === "ja"
                ? "自己ベスト（PB）歴代ランキング"
                : locale === "zh"
                  ? "个人最好成绩（PB）历代榜单"
                  : locale === "zh-Hant"
                    ? "個人最佳成績（PB）歷代榜單"
                    : locale === "ko"
                      ? "개인 최고 기록(PB) 역대 랭킹"
                      : "Personal Best Rankings"}
            </div>
            <Link
              href={`/${locale}/rankings`}
              className="text-xs font-semibold text-slate-500 transition hover:text-[#0c1117] hover:underline"
            >
              ← {rankingsIndexLabel}
            </Link>
          </div>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0c1117] sm:text-3xl">{meta.h1}</h1>
          <p className="mt-2 text-sm text-slate-600">{meta.description}</p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {PB_RANKING_SLUGS.map((pbSlug) => {
                const tabLabel =
                  pbSlug === "pb-5000m"
                    ? locale === "zh"
                      ? "5000米"
                      : locale === "zh-Hant"
                        ? "5000公尺"
                        : "5000m"
                    : pbSlug === "pb-10000m"
                      ? locale === "zh"
                        ? "10000米"
                        : locale === "zh-Hant"
                          ? "10000公尺"
                          : "10000m"
                      : pbSlug === "pb-half-marathon"
                        ? locale === "ja"
                          ? "ハーフマラソン"
                          : locale === "zh"
                            ? "半程马拉松"
                            : locale === "zh-Hant"
                              ? "半程馬拉松"
                              : locale === "ko"
                                ? "하프 마라톤"
                                : "Half Marathon"
                        : locale === "ja"
                          ? "マラソン"
                          : locale === "zh"
                            ? "马拉松"
                            : locale === "zh-Hant"
                              ? "馬拉松"
                              : locale === "ko"
                                ? "마라톤"
                                : "Marathon";
                return (
                  <Link
                    key={pbSlug}
                    href={`/${locale}/rankings/${pbSlug}`}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      pbSlug === slug
                        ? "bg-[#0c1117] text-white"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-[#0c1117] hover:text-[#0c1117]"
                    }`}
                  >
                    {tabLabel}
                  </Link>
                );
              })}
            </div>
            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
              <Link
                href={`/${locale}/rankings/${seasonCounterpartSlug}`}
                className="rounded-full px-3 py-1 text-xs font-semibold text-slate-600 transition hover:text-[#0c1117]"
              >
                {locale === "en" ? "2026 Season" : locale === "ko" ? "2026 시즌" : locale === "zh" || locale === "zh-Hant" ? "2026 年度" : "2026年度"}
              </Link>
              <span className="rounded-full bg-[#0c1117] px-3 py-1 text-xs font-semibold text-white shadow-xs">
                {locale === "en" ? "All-Time PB" : locale === "ko" ? "역대 PB" : locale === "zh" ? "历代 PB" : locale === "zh-Hant" ? "歷代 PB" : "歴代PB"}
              </span>
            </div>
          </div>
        </section>

        <section className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">{locale === "en" ? "Rank" : locale === "ko" ? "순위" : locale === "zh" || locale === "zh-Hant" ? "排名" : "順位"}</th>
                <th className="py-2.5 pr-3">{locale === "en" ? "Athlete" : locale === "ko" ? "선수" : locale === "zh" ? "选手" : locale === "zh-Hant" ? "選手" : "選手"}</th>
                <th className="py-2.5 pr-3">{locale === "en" ? "Affiliation" : locale === "ko" ? "소속" : locale === "zh" ? "所属" : locale === "zh-Hant" ? "所屬" : "所属"}</th>
                <th className="hidden py-2.5 pr-3 sm:table-cell">{scopeCopy.dateCol}</th>
                <th className="py-2.5 text-right">PB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((rec, idx) => {
                const org = getDisplayMembership(rec.person.memberships)?.organization ?? null;
                const accent = org ? getTasukiTheme(org.nameJa, org.type) : null;
                return (
                  <tr key={rec.id} className="transition hover:bg-slate-50/70">
                    <td className="py-3 pr-3 font-mono text-xs font-semibold tabular-nums text-slate-500">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${
                          idx === 0
                            ? "bg-[#0c1117] text-white"
                            : idx < 3
                              ? "bg-slate-200/80 text-[#0c1117]"
                              : "text-slate-500"
                        }`}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <Link className="font-semibold text-[#0c1117] hover:underline" href={`/${locale}/players/${rec.person.slug}`}>
                        {localizePersonName(rec.person, locale)}
                      </Link>
                    </td>
                    <td className="py-3 pr-3">
                      {org ? (
                        <Link className="inline-flex items-center gap-2 text-slate-700 hover:text-[#0c1117] hover:underline" href={`/${locale}/organizations/${org.slug}`}>
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: accent?.primary ?? "#64748b" }}
                          />
                          <span>{localizeOrganizationName(org, locale)}</span>
                        </Link>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="hidden py-3 pr-3 font-mono text-xs tabular-nums text-slate-500 sm:table-cell">
                      {formatAchievedDate(rec.achievedOn)}
                    </td>
                    <td className="py-3 text-right font-mono text-sm font-semibold tabular-nums text-[#0c1117]">{rec.mark}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
    </PageShell>
  );
}
