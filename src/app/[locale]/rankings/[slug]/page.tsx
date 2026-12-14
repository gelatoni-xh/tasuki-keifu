import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { isLocale, type Locale } from "@/lib/i18n";
import {
  localizeCompetitionEditionName,
  localizeOrganizationName,
  localizePersonName,
} from "@/lib/entity-localization";
import {
  ENABLE_PUBLIC_RANKINGS,
  getHakoneLegRankingData,
  getPersonalBestRankingData,
  HAKONE_LEG_RANKING_SLUGS,
  isSeoRankingSlug,
  parseHakoneLegSlug,
  parsePbRankingSlug,
  PB_RANKING_SLUGS,
} from "@/lib/seo-hubs";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";

export const revalidate = 1800;

type Props = { params: Promise<{ locale: string; slug: string }> };

function buildRankingMeta(slug: string, locale: Locale) {
  const leg = parseHakoneLegSlug(slug);
  if (leg !== null) {
    switch (locale) {
      case "zh":
        return {
          title: `箱根驿传 第${leg}区 历代区间纪录排行榜 TOP 30`,
          description: `箱根驿传第${leg}区历代最快区间成绩排行榜，汇总历届选手用时、所属大学、届次与区间赏记录。`,
          h1: `箱根驿传 第${leg}区 历代区间纪录榜`,
          keywords: [`箱根驿传 第${leg}区`, `箱根驿传${leg}区纪录`, "箱根驿传区间赏"],
        };
      case "zh-Hant":
        return {
          title: `箱根驛傳 第${leg}區 歷代區間紀錄排行榜 TOP 30`,
          description: `箱根驛傳第${leg}區歷代最快區間成績排行榜，彙整歷屆選手用時、所屬大學與屆次記錄。`,
          h1: `箱根驛傳 第${leg}區 歷代區間紀錄榜`,
          keywords: [`箱根驛傳 第${leg}區`, `箱根驛傳${leg}區紀錄`],
        };
      case "ko":
        return {
          title: `하코네 역전 ${leg}구 역대 구간 기록 랭킹 TOP 30`,
          description: `하코네 역전 ${leg}구 역대 최고 구간 기록 순위, 출전 선수, 소속 대학 및 대회 회차 정보를 확인하세요.`,
          h1: `하코네 역전 ${leg}구 역대 구간 기록 랭킹`,
          keywords: [`하코네 역전 ${leg}구`, "하코네 역전 구간 기록"],
        };
      case "en":
        return {
          title: `Hakone Ekiden Leg ${leg} All-Time Fastest Splits Ranking`,
          description: `Top 30 fastest Hakone Ekiden Leg ${leg} times in our archive, with runner profiles, universities, and edition links.`,
          h1: `Hakone Ekiden Leg ${leg} All-Time Ranking`,
          keywords: [`Hakone Ekiden Leg ${leg}`, `Hakone Ekiden Leg ${leg} record`],
        };
      default:
        return {
          title: `箱根駅伝 ${leg}区 歴代区間記録ランキング TOP30`,
          description: `箱根駅伝${leg}区の歴代好記録ランキング。収録大会の区間タイム上位30件を選手・大学・回次別に一覧表示します。`,
          h1: `箱根駅伝 ${leg}区 歴代区間記録ランキング`,
          keywords: [`箱根駅伝 ${leg}区`, `箱根駅伝 ${leg}区 歴代`, `箱根駅伝 ${leg}区 記録`],
        };
    }
  }

  const pb = parsePbRankingSlug(slug)!;
  const discLabel: Record<Locale, Record<string, string>> = {
    ja: { m5000: "5000m", m10000: "10000m", half_marathon: "ハーフマラソン" },
    zh: { m5000: "5000米", m10000: "10000米", half_marathon: "半程马拉松" },
    "zh-Hant": { m5000: "5000公尺", m10000: "10000公尺", half_marathon: "半程馬拉松" },
    ko: { m5000: "5000m", m10000: "10000m", half_marathon: "하프 마라톤" },
    en: { m5000: "5000m", m10000: "10000m", half_marathon: "Half Marathon" },
  };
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
  if (!ENABLE_PUBLIC_RANKINGS) return { robots: { index: false, follow: false } };
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isSeoRankingSlug(slug)) return {};
  const meta = buildRankingMeta(slug, locale);
  return buildPageMetadata({
    locale,
    path: `/rankings/${slug}`,
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
  });
}

export default async function RankingPage({ params }: Props) {
  if (!ENABLE_PUBLIC_RANKINGS) notFound();
  const { locale, slug } = await params;
  if (!isLocale(locale) || !isSeoRankingSlug(slug)) notFound();

  const meta = buildRankingMeta(slug, locale);
  const leg = parseHakoneLegSlug(slug);
  const pbSpec = parsePbRankingSlug(slug);

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: buildLocalizedUrl(locale) },
      { "@type": "ListItem", position: 2, name: meta.h1, item: buildLocalizedUrl(locale, `/rankings/${slug}`) },
    ],
  };

  if (leg !== null) {
    const rows = await getHakoneLegRankingData(leg);
    const fastest = rows[0];
    const fastestName = fastest ? localizePersonName(fastest.person, locale) : "-";
    const fastestOrg = fastest?.organization ? localizeOrganizationName(fastest.organization, locale) : "";
    const summary = fastest
      ? locale === "zh"
        ? `当前数据库收录的箱根驿传第${leg}区最快成绩为 ${fastest.mark}，由 ${fastestName}（${fastestOrg}，${localizeCompetitionEditionName(fastest.race.competitionEdition, locale)}）创造。`
        : locale === "zh-Hant"
          ? `目前資料庫收錄的箱根驛傳第${leg}區最快成績為 ${fastest.mark}，由 ${fastestName}（${fastestOrg}）創造。`
          : locale === "ko"
            ? `수록 데이터 기준 하코네 역전 ${leg}구 최고 기록은 ${fastestName}(${fastestOrg})의 ${fastest.mark}입니다.`
            : locale === "en"
              ? `The fastest archived Hakone Ekiden Leg ${leg} mark is ${fastest.mark} by ${fastestName} (${fastestOrg}).`
              : `本データベース収録の箱根駅伝${leg}区最速記録は、${fastestName}（${fastestOrg}・${localizeCompetitionEditionName(fastest.race.competitionEdition, locale)}）の ${fastest.mark} です。`
      : "";

    return (
      <div className="min-h-screen bg-[#f8f7f4] text-[#0c1117]">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c") }} />
        <SiteHeader locale={locale} path={`/rankings/${slug}`} />
        <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h1 className="text-2xl font-bold sm:text-3xl">{meta.h1}</h1>
            {summary ? (
              <p className="mt-3 rounded-lg border-l-4 border-[#8a1f2d] bg-[#fbfaf7] p-3.5 text-sm leading-6 text-slate-700">
                {summary}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {HAKONE_LEG_RANKING_SLUGS.map((otherSlug, idx) => (
                <Link
                  key={otherSlug}
                  href={`/${locale}/rankings/${otherSlug}`}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    otherSlug === slug ? "bg-[#0c1117] text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-[#8a1f2d]"
                  }`}
                >
                  {locale === "en" ? `Leg ${idx + 1}` : locale === "ko" ? `${idx + 1}구` : `${idx + 1}区`}
                </Link>
              ))}
            </div>
          </section>

          <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Athlete</th>
                  <th className="py-2 pr-3">Team</th>
                  <th className="py-2 pr-3">Edition</th>
                  <th className="py-2 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-3 font-semibold tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 pr-3">
                      <Link className="font-medium text-[#8a1f2d] hover:underline" href={`/${locale}/players/${row.person.slug}`}>
                        {localizePersonName(row.person, locale)}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.organization ? (
                        <Link className="hover:underline" href={`/${locale}/organizations/${row.organization.slug}`}>
                          {localizeOrganizationName(row.organization, locale)}
                        </Link>
                      ) : (
                        row.organizationNameSnapshot ?? "-"
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {row.race.competitionEdition.isListed ? (
                        <Link className="text-slate-600 hover:underline" href={`/${locale}/competitions/${row.race.competitionEdition.slug}`}>
                          {localizeCompetitionEditionName(row.race.competitionEdition, locale)}
                        </Link>
                      ) : (
                        <span className="text-slate-600">
                          {localizeCompetitionEditionName(row.race.competitionEdition, locale)}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs font-semibold tabular-nums">{row.mark}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </main>
      </div>
    );
  }

  // PB Ranking
  const records = await getPersonalBestRankingData(pbSpec!.discipline);
  return (
    <div className="min-h-screen bg-[#f8f7f4] text-[#0c1117]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader locale={locale} path={`/rankings/${slug}`} />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h1 className="text-2xl font-bold sm:text-3xl">{meta.h1}</h1>
          <p className="mt-2 text-sm text-slate-600">{meta.description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {PB_RANKING_SLUGS.map((pbSlug) => (
              <Link
                key={pbSlug}
                href={`/${locale}/rankings/${pbSlug}`}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold ${
                  pbSlug === slug ? "bg-[#0c1117] text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-[#8a1f2d]"
                }`}
              >
                {pbSlug.replace("pb-", "").toUpperCase()}
              </Link>
            ))}
          </div>
        </section>

        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Athlete</th>
                <th className="py-2 pr-3">Affiliation</th>
                <th className="py-2 text-right">PB</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((rec, idx) => {
                const org = rec.person.memberships[0]?.organization;
                return (
                  <tr key={rec.id}>
                    <td className="py-2.5 pr-3 font-semibold tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 pr-3">
                      <Link className="font-medium text-[#8a1f2d] hover:underline" href={`/${locale}/players/${rec.person.slug}`}>
                        {localizePersonName(rec.person, locale)}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3">
                      {org ? (
                        <Link className="hover:underline" href={`/${locale}/organizations/${org.slug}`}>
                          {localizeOrganizationName(org, locale)}
                        </Link>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs font-semibold tabular-nums">{rec.mark}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  );
}
