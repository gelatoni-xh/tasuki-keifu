import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { ArrowRight, Trophy } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { RankBadge } from "@/components/rank-badge";
import { ShareBar } from "@/components/share-bar";
import { getDictionary, interpolate, isLocale, type Locale } from "@/lib/i18n";
import { getDisplayMembership } from "@/lib/membership";
import {
  localizeCompetitionEditionName,
  localizeOrganizationName,
  localizePersonName,
} from "@/lib/entity-localization";
import { ENABLE_PUBLIC_RANKINGS, getRankingsIndexData } from "@/lib/seo-hubs";
import { getTasukiTheme } from "@/lib/tasuki-colors";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";

export const revalidate = 1800;

type Props = { params: Promise<{ locale: string }> };

function getRankingsIndexCopy(locale: Locale) {
  switch (locale) {
    case "zh":
      return {
        metaTitle: "历代纪录排行榜汇总 | 日本男子 PB TOP 50 · 箱根驿传 1–10 区区间纪录",
        metaDescription:
          "襷の系譜官方核验历代纪录总入口：汇总日本男子 5000米 / 10000米 / 半程马拉松 / 马拉松历代 TOP 50，以及箱根驿传 1区至10区历代最快区间纪录 TOP 10。",
        eyebrow: "官方核验纪录库",
        h1: "历代纪录排行榜",
        subtitle:
          "全部榜单均对照日本田协（JAAF）与关东学生陆连（KGRR）官方纪录逐条核验。点击任意项目可查看完整榜单与选手履历。",
        pbSectionTitle: "日本男子 个人最好成绩（PB）历代 TOP 50",
        pbSectionSub: "收录日本男子 5000米 / 10000米 / 半程马拉松 / 马拉松历代前 50 名及所属高校/大学/实业团。",
        season2026SectionTitle: "2026 年度 日本男子排行榜 TOP 50（室外）",
        season2026SectionSub: "对照世界田联（World Athletics）官方 2026 赛季室外认证成绩收录，按选手个人最佳去重排名。",
        viewTop50: "查看完整 TOP 50",
        japaneseBestLabel: "日本人最高",
        hakoneSectionTitle: "箱根驿传 1区〜10区 历代区间纪录 TOP 10",
        hakoneSectionSub: "收录往路 1–5 区与复路 6–10 区官方历代前 10 最快区间成绩，含 2020 年前历史名纪录。",
        legLabel: (leg: number) => `第${leg}区`,
        outbound: "往路",
        inbound: "复路",
        viewTop10: "TOP 10",
        disciplineLabels: {
          m5000: "5000米",
          m10000: "10000米",
          half_marathon: "半程马拉松",
          marathon: "马拉松",
        },
        ctaHakone: "第103届箱根驿传 2027 专题",
        ctaGrid: "挑战「襷九宫格」每日九宫格",
        dailyQuizEyebrow: "每日 3×3 挑战",
        home: "首页",
      };
    case "zh-Hant":
      return {
        metaTitle: "歷代紀錄排行榜彙整 | 日本男子 PB TOP 50 · 箱根驛傳 1–10 區區間紀錄",
        metaDescription:
          "襷の系譜官方核驗歷代紀錄總入口：彙整日本男子 5000公尺 / 10000公尺 / 半程馬拉松 / 馬拉松歷代 TOP 50，以及箱根驛傳 1區至10區歷代最快區間紀錄 TOP 10。",
        eyebrow: "官方核驗紀錄庫",
        h1: "歷代紀錄排行榜",
        subtitle:
          "全部榜單均對照日本田協（JAAF）與關東學生陸連（KGRR）官方紀錄逐條核驗。點擊任意項目可查看完整榜單與選手履歷。",
        pbSectionTitle: "日本男子 個人最佳成績（PB）歷代 TOP 50",
        pbSectionSub: "收錄日本男子 5000公尺 / 10000公尺 / 半程馬拉松 / 馬拉松歷代前 50 名及所屬學校/實業團。",
        season2026SectionTitle: "2026 年度 日本男子排行榜 TOP 50（室外）",
        season2026SectionSub: "對照世界田總（World Athletics）官方 2026 賽季室外認證成績收錄，按選手個人最佳去重排名。",
        viewTop50: "查看完整 TOP 50",
        japaneseBestLabel: "日本人最高",
        hakoneSectionTitle: "箱根驛傳 1區〜10區 歷代區間紀錄 TOP 10",
        hakoneSectionSub: "收錄往路 1–5 區與復路 6–10 區官方歷代前 10 最快區間成績。",
        legLabel: (leg: number) => `第${leg}區`,
        outbound: "往路",
        inbound: "復路",
        viewTop10: "TOP 10",
        disciplineLabels: {
          m5000: "5000公尺",
          m10000: "10000公尺",
          half_marathon: "半程馬拉松",
          marathon: "馬拉松",
        },
        ctaHakone: "第103屆箱根驛傳 2027 專題",
        ctaGrid: "挑戰「襷九宮格」每日九宮格",
        dailyQuizEyebrow: "每日 3×3 挑戰",
        home: "首頁",
      };
    case "ko":
      return {
        metaTitle: "역대 기록 랭킹 모음 | 일본 남자 PB TOP 50 · 하코네 역전 1–10구 기록",
        metaDescription:
          "공식 기록 기반으로 검증된 일본 남자 5000m·10000m·하프 마라톤·마라톤 역대 PB TOP 50 및 하코네 역전 1구~10구 역대 구간 기록 TOP 10을 한눈에 확인하세요.",
        eyebrow: "공식 검증 기록 아카이브",
        h1: "역대 기록 랭킹",
        subtitle:
          "모든 순위는 일본육상연맹(JAAF) 및 관동학생육상연맹(KGRR) 공식 기록을 기준으로 검증되었습니다.",
        pbSectionTitle: "일본 남자 개인 최고 기록(PB) 역대 TOP 50",
        pbSectionSub: "일본 남자 5000m·10000m·하프 마라톤·마라톤 역대 상위 50명과 소속 팀을 정리했습니다.",
        season2026SectionTitle: "2026 시즌 일본 남자 랭킹 TOP 50 (실외)",
        season2026SectionSub: "세계육상연맹(World Athletics) 2026 시즌 실외 공인 기록 기준 선수별 최고 기록 상위 50명입니다.",
        viewTop50: "전체 TOP 50 보기",
        japaneseBestLabel: "일본인 최고",
        hakoneSectionTitle: "하코네 역전 1구~10구 역대 구간 기록 TOP 10",
        hakoneSectionSub: "왕로 1–5구와 복로 6–10구 공식 역대 상위 10위 구간 기록을 정리했습니다.",
        legLabel: (leg: number) => `${leg}구`,
        outbound: "왕로",
        inbound: "복로",
        viewTop10: "TOP 10",
        disciplineLabels: {
          m5000: "5000m",
          m10000: "10000m",
          half_marathon: "하프 마라톤",
          marathon: "마라톤",
        },
        ctaHakone: "제103회 하코네 역전 2027 특집",
        ctaGrid: "타스키 그리드 3×3 퀴즈 도전",
        dailyQuizEyebrow: "데일리 3×3 퀴즈",
        home: "홈",
      };
    case "en":
      return {
        metaTitle: "All-Time Rankings Index | Japan Men's PB Top 50 & Hakone Ekiden Leg Records",
        metaDescription:
          "Official verified all-time Japanese long-distance rankings: Men's 5000m, 10000m, Half Marathon, and Marathon Top 50 PBs plus Hakone Ekiden Legs 1–10 all-time fastest splits.",
        eyebrow: "OFFICIAL VERIFIED ARCHIVE",
        h1: "All-Time Rankings",
        subtitle:
          "Every leaderboard is verified against primary JAAF and KGRR official records. Select any discipline or Hakone leg to inspect the complete table.",
        pbSectionTitle: "Japan Men's All-Time PB Rankings (TOP 50)",
        pbSectionSub: "Japanese men's all-time top 50 across 5000m, 10000m, Half Marathon, and Marathon.",
        season2026SectionTitle: "2026 Japan Men's Season Rankings (Outdoor TOP 50)",
        season2026SectionSub: "Official 2026 World Athletics outdoor/regular season bests for Japanese men (best by athlete).",
        viewTop50: "View Full TOP 50",
        japaneseBestLabel: "Top Japanese",
        hakoneSectionTitle: "Hakone Ekiden Legs 1–10 All-Time Records (TOP 10)",
        hakoneSectionSub: "Official top 10 fastest splits for every Outbound (1–5) and Inbound (6–10) leg.",
        legLabel: (leg: number) => `Leg ${leg}`,
        outbound: "Outbound",
        inbound: "Inbound",
        viewTop10: "TOP 10",
        disciplineLabels: {
          m5000: "5000m",
          m10000: "10000m",
          half_marathon: "Half Marathon",
          marathon: "Marathon",
        },
        ctaHakone: "103rd Hakone Ekiden 2027 Hub",
        ctaGrid: "Play Tasuki Grid 3×3",
        dailyQuizEyebrow: "DAILY 3×3 QUIZ",
        home: "Home",
      };
    default:
      return {
        metaTitle: "歴代記録ランキング一覧 | 日本男子PB TOP50・箱根駅伝1〜10区歴代記録",
        metaDescription:
          "日本男子5000m・10000m・ハーフマラソン・マラソン歴代自己ベスト（PB）TOP50、および箱根駅伝1区〜10区公式歴代区間記録TOP10の総合入口ページ。",
        eyebrow: "公式検証アーカイブ",
        h1: "歴代記録ランキング",
        subtitle:
          "日本陸連（JAAF）・関東学連（KGRR）の公式記録に基づき検証した歴代ランキング一覧です。各種目・各区から詳細テーブルへ進めます。",
        pbSectionTitle: "日本男子 自己ベスト（PB）歴代ランキング TOP50",
        pbSectionSub: "5000m・10000m・ハーフマラソン・マラソンの日本人歴代上位50傑を収録しています。",
        season2026SectionTitle: "2026年 日本男子 年度ランキング TOP50（屋外）",
        season2026SectionSub: "World Athletics 公認の2026年屋外・ロード記録（選手別最高記録）上位50傑を収録しています。",
        viewTop50: "TOP50 をすべて見る",
        japaneseBestLabel: "日本人最高",
        hakoneSectionTitle: "箱根駅伝 1区〜10区 歴代区間記録 TOP10",
        hakoneSectionSub: "往路1〜5区・復路6〜10区の公式歴代上位10傑。2020年以前の歴史的名記録も網羅。",
        legLabel: (leg: number) => `${leg}区`,
        outbound: "往路",
        inbound: "復路",
        viewTop10: "TOP10",
        disciplineLabels: {
          m5000: "5000m",
          m10000: "10000m",
          half_marathon: "ハーフマラソン",
          marathon: "マラソン",
        },
        ctaHakone: "第103回箱根駅伝 2027 特集へ",
        ctaGrid: "襷グリッド（毎日3×3クイズ）で遊ぶ",
        dailyQuizEyebrow: "毎日 3×3 クイズ",
        home: "ホーム",
      };
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale) || !ENABLE_PUBLIC_RANKINGS) {
    return { robots: { index: false, follow: false } };
  }
  const copy = getRankingsIndexCopy(locale);
  return buildPageMetadata({
    locale,
    path: "/rankings",
    title: copy.metaTitle,
    description: copy.metaDescription,
    useDynamicOgImage: true,
  });
}

export default async function RankingsIndexPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale) || !ENABLE_PUBLIC_RANKINGS) notFound();

  const copy = getRankingsIndexCopy(locale);
  const { season2026Rankings, pbRankings, hakoneLegs } = await getRankingsIndexData();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: copy.home, item: buildLocalizedUrl(locale) },
          { "@type": "ListItem", position: 2, name: copy.h1, item: buildLocalizedUrl(locale, "/rankings") },
        ],
      },
      {
        "@type": "CollectionPage",
        name: copy.metaTitle,
        description: copy.metaDescription,
        url: buildLocalizedUrl(locale, "/rankings"),
      },
    ],
  };

  return (
    <PageShell locale={locale} path="/rankings" jsonLd={jsonLd} mainClassName="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
        <section className="panel">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
                {copy.eyebrow}
              </p>
              <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0c1117] sm:text-4xl">
                {copy.h1}
              </h1>
              <p className="mt-3 text-sm leading-7 text-slate-600">{copy.subtitle}</p>
            </div>
            <ShareBar locale={locale} url={buildLocalizedUrl(locale, "/rankings")} title={copy.metaTitle} />
          </div>
        </section>

        {/* Section 0: 2026 Japan Men's Season Rankings (Outdoor TOP 50) */}
        {season2026Rankings.some((item) => item.totalCount > 0) ? (
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[#0c1117] sm:text-2xl">
                {copy.season2026SectionTitle}
              </h2>
              <p className="mt-1 text-sm text-slate-500">{copy.season2026SectionSub}</p>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {season2026Rankings.map((item) => {
                const discTitle =
                  copy.disciplineLabels[item.discipline as keyof typeof copy.disciplineLabels] ?? item.label;
                return (
                  <div
                    key={item.slug}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-sm"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <h3 className="min-w-0 truncate text-base font-extrabold text-[#0c1117]">{discTitle}</h3>
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-[#8a1f2d]/10 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#8a1f2d]">
                          {interpolate(getDictionary(locale).common.topCount, { count: item.totalCount })}
                        </span>
                      </div>

                      <ol className="mt-3 divide-y divide-slate-100">
                        {item.top3.map((row, idx) => {
                          const org = getDisplayMembership(row.person.memberships)?.organization ?? null;
                          const accent = org ? getTasukiTheme(org.nameJa, org.type).primary : "#64748b";
                          return (
                            <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <RankBadge rank={idx + 1} variant="circle" />
                                <div className="min-w-0">
                                  <Link
                                    href={`/${locale}/players/${row.person.slug}`}
                                    className="block truncate text-sm font-semibold text-[#0c1117] hover:underline"
                                  >
                                    {localizePersonName(row.person, locale)}
                                  </Link>
                                  {org ? (
                                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                      <span
                                        className="h-2 w-2 shrink-0 rounded-full"
                                        style={{ backgroundColor: accent }}
                                      />
                                      <span className="truncate">{localizeOrganizationName(org, locale)}</span>
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                              <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#0c1117]">
                                {row.mark}
                              </span>
                            </li>
                          );
                        })}
                      </ol>
                    </div>

                    <Link
                      href={`/${locale}/rankings/${item.slug}`}
                      className="mt-4 inline-flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-[#0c1117] transition hover:bg-[#0c1117] hover:text-white"
                    >
                      <span>{copy.viewTop50}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Section 1: Japan Men's PB Top 50 */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#0c1117] sm:text-2xl">
              {copy.pbSectionTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-500">{copy.pbSectionSub}</p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {pbRankings.map((item) => {
              const discTitle =
                copy.disciplineLabels[item.discipline as keyof typeof copy.disciplineLabels] ?? item.label;
              return (
                <div
                  key={item.slug}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <h3 className="min-w-0 truncate text-base font-extrabold text-[#0c1117]">{discTitle}</h3>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-600">
                        {interpolate(getDictionary(locale).common.topCount, { count: item.totalCount })}
                      </span>
                    </div>

                    <ol className="mt-3 divide-y divide-slate-100">
                      {item.top3.map((row, idx) => {
                        const org = getDisplayMembership(row.person.memberships)?.organization ?? null;
                        const accent = org ? getTasukiTheme(org.nameJa, org.type).primary : "#64748b";
                        return (
                          <li key={row.id} className="flex items-center justify-between gap-3 py-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <RankBadge rank={idx + 1} variant="circle" />
                              <div className="min-w-0">
                                <Link
                                  href={`/${locale}/players/${row.person.slug}`}
                                  className="block truncate text-sm font-semibold text-[#0c1117] hover:underline"
                                >
                                  {localizePersonName(row.person, locale)}
                                </Link>
                                {org ? (
                                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                    <span
                                      className="h-2 w-2 shrink-0 rounded-full"
                                      style={{ backgroundColor: accent }}
                                    />
                                    <span className="truncate">{localizeOrganizationName(org, locale)}</span>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#0c1117]">
                              {row.mark}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  <Link
                    href={`/${locale}/rankings/${item.slug}`}
                    className="mt-4 inline-flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-[#0c1117] transition hover:bg-[#0c1117] hover:text-white"
                  >
                    <span>{copy.viewTop50}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Hakone Ekiden Legs 1-10 All-Time Records */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#0c1117] sm:text-2xl">
              {copy.hakoneSectionTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-500">{copy.hakoneSectionSub}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {hakoneLegs.map(({ slug, leg, record, japaneseRecord }) => {
              const accent = record?.organization
                ? getTasukiTheme(record.organization.nameJa, record.organization.type).primary
                : "#0c1117";
              return (
                <Link
                  key={slug}
                  href={`/${locale}/rankings/${slug}`}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-[#0c1117] hover:shadow-sm"
                >
                  <div
                    className="absolute inset-y-0 left-0 w-1"
                    style={{ backgroundColor: accent }}
                    aria-hidden="true"
                  />
                  <div className="pl-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[#0c1117]">{copy.legLabel(leg)}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                        {leg <= 5 ? copy.outbound : copy.inbound}
                      </span>
                    </div>

                    <p className="mt-3 font-mono text-2xl font-extrabold tracking-tight tabular-nums text-[#0c1117]">
                      {record?.mark ?? "-"}
                    </p>

                    {record ? (
                      <div className="mt-2 space-y-0.5">
                        <p className="flex items-center gap-1.5 truncate text-xs font-bold text-slate-800">
                          <span className="truncate">{localizePersonName(record.person, locale)}</span>
                          {record.person.nationality && record.person.nationality !== "JPN" ? (
                            <span className="shrink-0 rounded bg-slate-100 px-1 py-0.5 font-mono text-[9px] font-semibold text-slate-500">
                              {record.person.nationality}
                            </span>
                          ) : null}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">
                          {record.organization
                            ? localizeOrganizationName(record.organization, locale)
                            : record.organizationNameSnapshot ?? "-"}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {localizeCompetitionEditionName(record.race.competitionEdition, locale)}
                        </p>
                      </div>
                    ) : null}

                    {japaneseRecord ? (
                      <div className="mt-2.5 rounded-lg border border-amber-200/80 bg-amber-50/70 px-2 py-1.5">
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-amber-900">
                          <span>{copy.japaneseBestLabel}</span>
                          <span className="font-mono tabular-nums">{japaneseRecord.mark}</span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-800">
                          {localizePersonName(japaneseRecord.person, locale)}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 pl-2 text-[11px] font-bold text-slate-500 group-hover:text-[#0c1117]">
                    <span>{copy.viewTop10}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Cross-navigation CTA */}
        <section className="grid gap-4 sm:grid-cols-2">
          <Link
            href={`/${locale}/hubs/hakone-2027`}
            className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-[#0c1117]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0c1117]">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  2027/01/02–03
                </p>
                <p className="text-sm font-extrabold text-[#0c1117]">{copy.ctaHakone}</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117]" />
          </Link>

          <Link
            href={`/${locale}/play/grid`}
            className="group flex items-center justify-between gap-4 rounded-2xl border border-[#0c1117] bg-[#0c1117] p-5 text-white shadow-xs transition hover:bg-slate-900"
          >
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                {copy.dailyQuizEyebrow}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-white">{copy.ctaGrid}</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-emerald-400 transition group-hover:translate-x-0.5" />
          </Link>
        </section>
    </PageShell>
  );
}
