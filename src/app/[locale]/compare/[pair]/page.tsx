import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { ComparePairSelector } from "@/components/compare-pair-selector";
import { PageShell } from "@/components/page-shell";
import { ShareBar } from "@/components/share-bar";
import { formatRank } from "@/lib/format";
import { isLocale, type Locale } from "@/lib/i18n";
import {
  localizeCompetitionEditionName,
  localizeOrganizationName,
} from "@/lib/entity-localization";
import { prisma } from "@/lib/prisma";
import {
  getOrganizationCompareData,
  parseComparePair,
} from "@/lib/seo-hubs";
import { buildLocalizedUrl, buildPageMetadata } from "@/lib/site";
import { getTasukiTheme } from "@/lib/tasuki-colors";

export const revalidate = 1800;

type Props = { params: Promise<{ locale: string; pair: string }> };

function buildCompareMeta(leftName: string, rightName: string, locale: Locale) {
  switch (locale) {
    case "zh":
      return {
        title: `${leftName} vs ${rightName} | 收录大赛直接交锋记录对比`,
        description: `对比 ${leftName} 与 ${rightName} 在箱根驿传、出云驿传、全日本大学驿传及全国高中驿传等收录大赛中的同场直接交锋胜负与排名记录。`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} ${rightName}`, `${leftName} vs ${rightName}`, "箱根驿传 直接交锋"],
      };
    case "zh-Hant":
      return {
        title: `${leftName} vs ${rightName} | 收錄大賽直接交鋒記錄對比`,
        description: `對比 ${leftName} 與 ${rightName} 在箱根驛傳、出雲驛傳與全日本大學驛傳等收錄大賽中的同場直接交鋒勝負與排名記錄。`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} ${rightName}`, `${leftName} vs ${rightName}`],
      };
    case "ko":
      return {
        title: `${leftName} vs ${rightName} | 수록 대회 직접 맞대결 전적 비교`,
        description: `${leftName}와 ${rightName}의 하코네 역전・이즈모 역전・전일본 대학 역전 등 수록 대회 직접 맞대결 전적 및 순위 비교.`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} ${rightName}`, "역전 맞대결 비교"],
      };
    case "en":
      return {
        title: `${leftName} vs ${rightName} | Ekiden Head-to-Head Standings`,
        description: `Compare ${leftName} vs ${rightName} archived head-to-head standings across Hakone, Izumo, All-Japan University, and High School Ekidens.`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} vs ${rightName}`, "Ekiden head-to-head"],
      };
    default:
      return {
        title: `${leftName} vs ${rightName} | 収録大会の駅伝直接対決・順位比較`,
        description: `${leftName}と${rightName}の箱根駅伝・出雲駅伝・全日本大学駅伝・全国高校駅伝など収録大会での直接対決成績・勝敗推移を一覧比較します。`,
        h1: `${leftName} vs ${rightName}`,
        keywords: [`${leftName} ${rightName}`, `${leftName} vs ${rightName}`, "駅伝 直接対決"],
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
    useDynamicOgImage: true,
  });
}

const COMPARE_UI: Record<
  Locale,
  {
    home: string;
    kicker: string;
    h2hWins: string;
    athletes: string;
    resultsTitle: (count: number) => string;
    competitionCol: string;
    moreComparisons: string;
  }
> = {
  ja: {
    home: "ホーム",
    kicker: "直接対決アーカイブ",
    h2hWins: "直接対決勝利",
    athletes: "収録選手数",
    resultsTitle: (n) => `直接対決 駅伝成績（${n}大会）`,
    competitionCol: "大会",
    moreComparisons: "その他の強校比較",
  },
  zh: {
    home: "首页",
    kicker: "直接交锋档案",
    h2hWins: "直接交锋胜场",
    athletes: "收录选手数",
    resultsTitle: (n) => `直接交锋驿传成绩（${n} 场）`,
    competitionCol: "赛事",
    moreComparisons: "更多强校对比",
  },
  "zh-Hant": {
    home: "首頁",
    kicker: "直接交鋒檔案",
    h2hWins: "直接交鋒勝場",
    athletes: "收錄選手數",
    resultsTitle: (n) => `直接交鋒驛傳成績（${n} 場）`,
    competitionCol: "賽事",
    moreComparisons: "更多強校對比",
  },
  ko: {
    home: "홈",
    kicker: "직접 맞대결 아카이브",
    h2hWins: "맞대결 승수",
    athletes: "수록 선수",
    resultsTitle: (n) => `직접 맞대결 역전 성적 (${n}대회)`,
    competitionCol: "대회",
    moreComparisons: "다른 강호 맞대결 보기",
  },
  en: {
    home: "Home",
    kicker: "HEAD-TO-HEAD ARCHIVE",
    h2hWins: "H2H Wins",
    athletes: "Athletes",
    resultsTitle: (n) => `Head-to-Head Ekiden Results (${n})`,
    competitionCol: "Competition",
    moreComparisons: "More Comparisons",
  },
};

export default async function OrganizationComparePage({ params }: Props) {
  const { locale, pair } = await params;
  if (!isLocale(locale)) notFound();
  const parsed = parseComparePair(pair);
  if (!parsed) notFound();

  const data = await getOrganizationCompareData(parsed.leftSlug, parsed.rightSlug);
  if (!data) notFound();

  const ui = COMPARE_UI[locale];
  const isUniversityCompare = data.left.type === "university" && data.right.type === "university";
  const universityOptionsRaw = isUniversityCompare
    ? await prisma.organization.findMany({
        where: {
          type: "university",
          OR: [{ memberships: { some: {} } }, { teamCompetitionResults: { some: {} } }],
        },
        select: {
          slug: true,
          nameJa: true,
          nameKana: true,
          nameRoman: true,
          nameZh: true,
          nameEn: true,
          _count: { select: { memberships: true, teamCompetitionResults: true } },
        },
        orderBy: [{ teamCompetitionResults: { _count: "desc" } }, { memberships: { _count: "desc" } }],
        take: 80,
      })
    : [];
  const universitySelectorMap = new Map(
    universityOptionsRaw.map((org) => [org.slug, { slug: org.slug, label: localizeOrganizationName(org, locale) }]),
  );
  if (isUniversityCompare) {
    if (!universitySelectorMap.has(data.left.slug)) {
      universitySelectorMap.set(data.left.slug, { slug: data.left.slug, label: localizeOrganizationName(data.left, locale) });
    }
    if (!universitySelectorMap.has(data.right.slug)) {
      universitySelectorMap.set(data.right.slug, { slug: data.right.slug, label: localizeOrganizationName(data.right, locale) });
    }
  }
  const universitySelectorOptions = [...universitySelectorMap.values()];

  const leftName = localizeOrganizationName(data.left, locale);
  const rightName = localizeOrganizationName(data.right, locale);
  const leftTheme = getTasukiTheme(data.left.nameJa, data.left.type);
  const rightTheme = getTasukiTheme(data.right.nameJa, data.right.type);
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
      { "@type": "ListItem", position: 1, name: ui.home, item: buildLocalizedUrl(locale) },
      { "@type": "ListItem", position: 2, name: meta.h1, item: buildLocalizedUrl(locale, `/compare/${pair}`) },
    ],
  };

  return (
    <PageShell locale={locale} path={`/compare/${pair}`} jsonLd={breadcrumbJsonLd} mainClassName="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
        {isUniversityCompare ? (
          <ComparePairSelector
            key={`${data.left.slug}|${data.right.slug}`}
            locale={locale}
            currentLeftSlug={data.left.slug}
            currentRightSlug={data.right.slug}
            options={universitySelectorOptions}
            leftLabel={locale === "en" ? "University A" : locale === "zh" ? "大学 A" : locale === "zh-Hant" ? "大學 A" : locale === "ko" ? "대학 A" : "大学 A"}
            rightLabel={locale === "en" ? "University B" : locale === "zh" ? "大学 B" : locale === "zh-Hant" ? "大學 B" : locale === "ko" ? "대학 B" : "大学 B"}
            swapLabel={locale === "en" ? "Swap universities" : locale === "zh" ? "互换双方" : locale === "zh-Hant" ? "互換雙方" : locale === "ko" ? "대학 바꾸기" : "左右を入れ替え"}
            submitLabel={locale === "en" ? "Compare" : locale === "zh" ? "开始对比" : locale === "zh-Hant" ? "開始對比" : locale === "ko" ? "비교하기" : "比較する"}
          />
        ) : null}

        {/* Dual-Tasuki Matchup Hero */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
          <div
            className="h-2.5 w-full"
            style={{
              backgroundImage: `linear-gradient(115deg, ${leftTheme.primary} 0%, ${leftTheme.primary} 49.5%, ${rightTheme.primary} 50.5%, ${rightTheme.primary} 100%)`,
            }}
          />
          <div className="p-6 sm:p-8">
            <p className="page-kicker">{ui.kicker}</p>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0c1117] sm:text-4xl">{meta.h1}</h1>
            <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm leading-7 text-slate-600">
              {summary}
            </p>
            <div className="mt-4">
              <ShareBar
                locale={locale}
                url={buildLocalizedUrl(locale, `/compare/${pair}`)}
                title={meta.title}
                shareText={`${leftName} vs ${rightName} (${data.leftWins}–${data.rightWins}) | ${meta.title}`}
              />
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Link
                href={`/${locale}/organizations/${data.left.slug}`}
                className="group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white p-5 pl-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm"
              >
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: leftTheme.primary }} />
                <p className="text-lg font-extrabold text-[#0c1117] group-hover:underline">{leftName}</p>
                <div className="mt-3 flex items-baseline gap-5 text-xs text-slate-500">
                  <span>
                    {ui.h2hWins} <strong className="stat-num ml-1 font-mono text-xl font-extrabold text-[#0c1117]">{data.leftWins}</strong>
                  </span>
                  <span>
                    {ui.athletes} <strong className="stat-num ml-1 font-mono text-sm font-bold text-slate-700">{data.left._count.memberships}</strong>
                  </span>
                </div>
              </Link>

              <Link
                href={`/${locale}/organizations/${data.right.slug}`}
                className="group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white p-5 pl-6 shadow-2xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-sm"
              >
                <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5" style={{ backgroundColor: rightTheme.primary }} />
                <p className="text-lg font-extrabold text-[#0c1117] group-hover:underline">{rightName}</p>
                <div className="mt-3 flex items-baseline gap-5 text-xs text-slate-500">
                  <span>
                    {ui.h2hWins} <strong className="stat-num ml-1 font-mono text-xl font-extrabold text-[#0c1117]">{data.rightWins}</strong>
                  </span>
                  <span>
                    {ui.athletes} <strong className="stat-num ml-1 font-mono text-sm font-bold text-slate-700">{data.right._count.memberships}</strong>
                  </span>
                </div>
              </Link>
            </div>
          </div>
        </section>

        <section className="panel overflow-x-auto">
          <h2 className="text-lg font-extrabold text-[#0c1117]">
            {ui.resultsTitle(data.sharedMeetings.length)}
          </h2>
          <table className="mt-4 w-full min-w-[540px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-bold uppercase tracking-[0.05em] text-slate-500">
                <th className="px-3 py-2.5">{ui.competitionCol}</th>
                <th className="px-3 py-2.5">{leftName}</th>
                <th className="px-3 py-2.5">{rightName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.sharedMeetings.map((m) => {
                const leftWon = (m.leftResult.finalRank ?? 999) < (m.rightResult.finalRank ?? 999);
                const rightWon = (m.rightResult.finalRank ?? 999) < (m.leftResult.finalRank ?? 999);
                return (
                  <tr key={m.edition.id} className="transition hover:bg-slate-50/70">
                    <td className="px-3 py-3">
                      <Link className="font-bold text-[#0c1117] underline-offset-4 hover:underline" href={`/${locale}/competitions/${m.edition.slug}`}>
                        {localizeCompetitionEditionName(m.edition, locale)} ({m.edition.year})
                      </Link>
                    </td>
                    <td className={`stat-num px-3 py-3 font-mono text-xs ${leftWon ? "font-extrabold text-[#0c1117]" : "text-slate-500"}`}>
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: leftWon ? leftTheme.primary : "transparent" }}
                        aria-hidden="true"
                      />
                      {formatRank(m.leftResult.finalRank, locale)} {m.leftResult.finalMark ? `(${m.leftResult.finalMark})` : ""}
                    </td>
                    <td className={`stat-num px-3 py-3 font-mono text-xs ${rightWon ? "font-extrabold text-[#0c1117]" : "text-slate-500"}`}>
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: rightWon ? rightTheme.primary : "transparent" }}
                        aria-hidden="true"
                      />
                      {formatRank(m.rightResult.finalRank, locale)} {m.rightResult.finalMark ? `(${m.rightResult.finalMark})` : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
    </PageShell>
  );
}
