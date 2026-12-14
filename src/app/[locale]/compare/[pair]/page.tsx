import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { isLocale, type Locale } from "@/lib/i18n";
import {
  localizeCompetitionEditionName,
  localizeOrganizationName,
  localizePersonName,
} from "@/lib/entity-localization";
import {
  FEATURED_COMPARE_PAIRS,
  getOrganizationCompareData,
  parseComparePair,
} from "@/lib/seo-hubs";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";

export const revalidate = 1800;

type Props = { params: Promise<{ locale: string; pair: string }> };

function buildCompareMeta(leftName: string, rightName: string, locale: Locale) {
  switch (locale) {
    case "zh":
      return {
        title: `${leftName} vs ${rightName} | 历届箱根驿传直接交锋与实力对比`,
        description: `对比 ${leftName} 与 ${rightName} 在箱根驿传、出云驿传、全日本大学驿传及全国高中驿传的同场交锋胜负记录、历届排名与主力选手10000米PB。`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} ${rightName}`, `${leftName} vs ${rightName}`, "箱根驿传 实力对比"],
      };
    case "zh-Hant":
      return {
        title: `${leftName} vs ${rightName} | 歷屆箱根驛傳直接交鋒與實力對比`,
        description: `對比 ${leftName} 與 ${rightName} 在箱根驛傳、出雲驛傳與全日本大學驛傳的同場交鋒勝負記錄、歷屆排名與主力選手PB。`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} ${rightName}`, `${leftName} vs ${rightName}`],
      };
    case "ko":
      return {
        title: `${leftName} vs ${rightName} | 하코네 역전 역대 맞대결・전력 비교`,
        description: `${leftName}와 ${rightName}의 하코네 역전・이즈모 역전・전일본 대학 역전 직접 맞대결 전적 및 주요 선수 10000m PB 비교.`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} ${rightName}`, "하코네 역전 비교"],
      };
    case "en":
      return {
        title: `${leftName} vs ${rightName} | Ekiden Head-to-Head & PB Comparison`,
        description: `Compare ${leftName} vs ${rightName} head-to-head standings across Hakone, Izumo, All-Japan University, and High School Ekidens plus top 10,000m PBs.`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} vs ${rightName}`, "Hakone Ekiden comparison"],
      };
    default:
      return {
        title: `${leftName} vs ${rightName} | 駅伝直接対決・歴代成績・10000m持ちタイム比較`,
        description: `${leftName}と${rightName}の箱根駅伝・出雲駅伝・全日本大学駅伝・全国高校駅伝での直接対決成績、勝敗推移、主力選手の10000m自己ベストを一覧比較します。`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} ${rightName}`, `${leftName} vs ${rightName}`, "駅伝 比較"],
      };
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, pair } = await params;
  if (!isLocale(locale)) return {};
  const parsed = parseComparePair(pair);
  if (!parsed) return {};
  const data = await getOrganizationCompareData(parsed.leftSlug, parsed.rightSlug);
  if (!data) return {};
  const leftName = localizeOrganizationName(data.left, locale);
  const rightName = localizeOrganizationName(data.right, locale);
  const meta = buildCompareMeta(leftName, rightName, locale);
  return buildPageMetadata({
    locale,
    path: `/compare/${pair}`,
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
  });
}

export default async function OrganizationComparePage({ params }: Props) {
  const { locale, pair } = await params;
  if (!isLocale(locale)) notFound();
  const parsed = parseComparePair(pair);
  if (!parsed) notFound();

  const data = await getOrganizationCompareData(parsed.leftSlug, parsed.rightSlug);
  if (!data) notFound();

  const leftName = localizeOrganizationName(data.left, locale);
  const rightName = localizeOrganizationName(data.right, locale);
  const meta = buildCompareMeta(leftName, rightName, locale);

  const summary =
    locale === "zh"
      ? `在本库收录的 ${data.sharedMeetings.length} 场同场大赛直接交锋中，${leftName} 领先 ${data.leftWins} 次，${rightName} 领先 ${data.rightWins} 次。`
      : locale === "zh-Hant"
        ? `在本庫收錄的 ${data.sharedMeetings.length} 場同場大賽直接交鋒中，${leftName} 領先 ${data.leftWins} 次，${rightName} 領先 ${data.rightWins} 次。`
        : locale === "ko"
          ? `수록된 ${data.sharedMeetings.length}회 직접 맞대결에서 ${leftName} ${data.leftWins}승, ${rightName} ${data.rightWins}승을 기록 중입니다.`
          : locale === "en"
            ? `Across ${data.sharedMeetings.length} archived head-to-head meetings, ${leftName} leads ${data.leftWins}–${data.rightWins} over ${rightName}.`
            : `本データベース収録の直接対決${data.sharedMeetings.length}大会では、${leftName}が${data.leftWins}勝、${rightName}が${data.rightWins}勝となっています。`;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: buildLocalizedUrl(locale) },
      { "@type": "ListItem", position: 2, name: meta.h1, item: buildLocalizedUrl(locale, `/compare/${pair}`) },
    ],
  };

  return (
    <div className="min-h-screen bg-[#f8f7f4] text-[#0c1117]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader locale={locale} path={`/compare/${pair}`} />
      <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-2xl font-bold sm:text-4xl">{meta.h1}</h1>
          <p className="mt-4 rounded-lg border-l-4 border-[#8a1f2d] bg-[#fbfaf7] p-4 text-sm leading-7 text-slate-700">
            {summary}
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <Link className="text-lg font-bold text-[#8a1f2d] hover:underline" href={`/${locale}/organizations/${data.left.slug}`}>
                {leftName}
              </Link>
              <p className="mt-1 text-xs text-slate-500">
                H2H Wins: <strong className="text-[#0c1117]">{data.leftWins}</strong> · Athletes: <strong className="text-[#0c1117]">{data.left._count.memberships}</strong>
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 p-4">
              <Link className="text-lg font-bold text-[#8a1f2d] hover:underline" href={`/${locale}/organizations/${data.right.slug}`}>
                {rightName}
              </Link>
              <p className="mt-1 text-xs text-slate-500">
                H2H Wins: <strong className="text-[#0c1117]">{data.rightWins}</strong> · Athletes: <strong className="text-[#0c1117]">{data.right._count.memberships}</strong>
              </p>
            </div>
          </div>
        </section>

        <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-bold">Head-to-Head Ekiden Results ({data.sharedMeetings.length})</h2>
          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-4">Competition</th>
                <th className="py-2 pr-4">{leftName}</th>
                <th className="py-2">{rightName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.sharedMeetings.map((m) => {
                const leftWon = (m.leftResult.finalRank ?? 999) < (m.rightResult.finalRank ?? 999);
                const rightWon = (m.rightResult.finalRank ?? 999) < (m.leftResult.finalRank ?? 999);
                return (
                  <tr key={m.edition.id}>
                    <td className="py-2.5 pr-4">
                      <Link className="font-medium text-[#8a1f2d] hover:underline" href={`/${locale}/competitions/${m.edition.slug}`}>
                        {localizeCompetitionEditionName(m.edition, locale)} ({m.edition.year})
                      </Link>
                    </td>
                    <td className={`py-2.5 pr-4 tabular-nums ${leftWon ? "font-bold text-[#0c1117]" : "text-slate-600"}`}>
                      #{m.leftResult.finalRank} {m.leftResult.finalMark ? `(${m.leftResult.finalMark})` : ""}
                    </td>
                    <td className={`py-2.5 tabular-nums ${rightWon ? "font-bold text-[#0c1117]" : "text-slate-600"}`}>
                      #{m.rightResult.finalRank} {m.rightResult.finalMark ? `(${m.rightResult.finalMark})` : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          {[
            { name: leftName, pbs: data.leftTopPbs },
            { name: rightName, pbs: data.rightTopPbs },
          ].map((side) => (
            <section key={side.name} className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold">{side.name} — Top 10000m PBs</h2>
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {side.pbs.map((pb) => (
                  <li key={pb.id} className="flex items-center justify-between py-2">
                    <Link className="font-medium text-[#8a1f2d] hover:underline" href={`/${locale}/players/${pb.person.slug}`}>
                      {localizePersonName(pb.person, locale)}
                    </Link>
                    <span className="font-mono text-xs font-semibold tabular-nums">{pb.mark}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold">More Comparisons</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED_COMPARE_PAIRS.filter((p) => p !== pair)
              .slice(0, 6)
              .map((other) => (
                <Link
                  key={other}
                  href={`/${locale}/compare/${other}`}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:border-[#8a1f2d] hover:text-[#8a1f2d]"
                >
                  <span className="truncate">{other.replace(/-university|-high-school/g, "").replace("-vs-", " vs ")}</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              ))}
          </div>
        </section>
      </main>
    </div>
  );
}
