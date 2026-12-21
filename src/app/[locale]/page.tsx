import type { Metadata } from "next";
import Link from "@/components/app-link";
import { ArrowRight, Compass, Search } from "lucide-react";
import { notFound } from "next/navigation";
import { HomeHighlights } from "@/components/home-highlights";
import { SiteHeader } from "@/components/site-header";
import { getHomeDiscovery } from "@/lib/home-discovery";
import { localizeOrganizationName } from "@/lib/entity-localization";
import { getDictionary, isLocale } from "@/lib/i18n";
import { buildDatasetJsonLd, buildOrganizationJsonLd, buildPageMetadata, buildWebsiteJsonLd } from "@/lib/site";
import { getTasukiTheme } from "@/lib/tasuki-colors";

export const revalidate = 600;

type HomePageProps = {
  params: Promise<{
    locale: string;
  }>;
};

const HOME_METADATA: Record<
  import("@/lib/i18n").Locale,
  { title: string; description: string; keywords: string[] }
> = {
  ja: {
    title: "駅伝人物・所属・出身校データベース",
    description: "駅伝の人物を名前、所属、出身校から探せる人物検索入口です。PBやレース記録の確認にも使えます。",
    keywords: ["駅伝人物検索", "駅伝選手検索", "所属検索", "出身校検索"],
  },
  zh: {
    title: "箱根驿传与日本长跑选手・大学・高中系谱数据库",
    description: "按姓名、所属大学、出身高中与实业团检索日本箱根驿传、出云驿传、全日本大学驿传与全国高中驿传选手PB及历届战绩，亦适合从《强风吹拂》《我们的箱根驿传》入坑查阅真实箱根驿传资料。",
    keywords: ["箱根驿传", "箱根驿传选手", "日本大学驿传", "全国高中驿传", "长跑PB", "强风吹拂", "我们的箱根驿传"],
  },
  "zh-Hant": {
    title: "箱根驛傳與日本長跑選手・大學・高中系譜資料庫",
    description: "依姓名、所屬大學、出身高中與實業團檢索日本箱根驛傳、出雲驛傳、全日本大學驛傳與全國高中驛傳選手PB及歷屆戰績，亦適合從《強風吹拂》《我們的箱根驛傳》入坑查閱真實箱根驛傳資料。",
    keywords: ["箱根驛傳", "箱根驛傳選手", "日本大學驛傳", "全國高中驛傳", "長跑PB", "強風吹拂", "我們的箱根驛傳"],
  },
  ko: {
    title: "하코네 역전・일본 장거리 육상 선수・대학・고교 데이터베이스",
    description: "이름, 소속 대학, 출신 고교 및 실업단으로 하코네 역전, 이즈모 역전, 전일본 대학 역전, 전국 고교 역전 선수 기록과 PB를 검색하세요.",
    keywords: ["하코네 역전", "하코네 에키덴", "일본 역전 마라톤", "일본 대학 육상"],
  },
  en: {
    title: "Japanese Ekiden Athletes, Teams & Race Results Database",
    description: "Search Japanese Ekiden runners by name, university, high school, and corporate team. Explore Hakone, Izumo, All-Japan University, and High School Ekiden results and personal bests.",
    keywords: ["Hakone Ekiden database", "Japanese distance runners", "Ekiden results", "Izumo Ekiden"],
  },
};

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const copy = HOME_METADATA[localeParam];

  return buildPageMetadata({
    title: copy.title,
    description: copy.description,
    path: "",
    locale: localeParam,
    keywords: copy.keywords,
    useDynamicOgImage: true,
  });
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam)) {
    notFound();
  }

  const discovery = await getHomeDiscovery();
  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const websiteJsonLd = buildWebsiteJsonLd(locale);
  const organizationJsonLd = buildOrganizationJsonLd();
  const datasetJsonLd = buildDatasetJsonLd(locale);
  const quickTeams = (discovery.teamGroups.find((group) => group.type === "university_ekiden")?.teams ?? []).slice(0, 10);

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetJsonLd) }}
      />
      <SiteHeader locale={locale} path="" />

      {/* Swiss-Japanese Light Editorial Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
        <div className="editorial-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        {/* Subtle decorative multi-tasuki color spectrum strip on the right */}
        <div
          className="pointer-events-none absolute top-0 right-12 hidden h-full items-stretch gap-2 opacity-85 lg:flex"
          aria-hidden="true"
        >
          <span className="w-2 -skew-x-12 bg-[#006837]/18" />
          <span className="w-2 -skew-x-12 bg-[#5b21b6]/18" />
          <span className="w-2 -skew-x-12 bg-[#172554]/18" />
          <span className="w-2 -skew-x-12 bg-[#c8102e]/18" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-14 lg:py-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
              <span className="inline-block h-2.5 w-1 -skew-x-12 bg-[#0c1117]" aria-hidden="true" />
              <span className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.2em] text-slate-600">
                {dictionary.site.label}
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0c1117] sm:mt-5 sm:text-5xl lg:text-6xl">
              {dictionary.site.name}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:mt-4 sm:text-lg sm:leading-7">
              {dictionary.site.shortDescription}
            </p>
          </div>

          {/* Crisp Search Bar */}
          <form
            className="mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-[0_12px_36px_-16px_rgba(12,17,23,0.14)] sm:flex-row sm:items-center"
            action={`/${locale}/players`}
            data-analytics-event="home_search_submit"
            data-analytics-form="home_search"
          >
            <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2">
              <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                className="min-w-0 flex-1 bg-transparent text-base text-[#0c1117] outline-none placeholder:text-slate-400"
                name="q"
                placeholder={dictionary.common.homeSearchPlaceholder}
                aria-label={dictionary.common.search}
                type="search"
              />
            </div>
            <button
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0c1117] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-slate-800 sm:w-auto"
              type="submit"
            >
              {dictionary.common.search}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          {/* Team Tasuki Color Quick Pills — Horizontal swipe on mobile, wrapped on desktop */}
          {quickTeams.length > 0 ? (
            <div className="mt-6 sm:mt-7">
              <span className="mb-2 inline-flex items-center gap-1.5 font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] text-slate-400 sm:hidden">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                {dictionary.home.featuredTeamsTitle}
              </span>
              <div className="no-scrollbar -mx-4 flex flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
                <span className="mr-1 hidden items-center gap-1.5 font-mono text-[0.7rem] font-bold uppercase tracking-[0.14em] text-slate-400 sm:inline-flex">
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  {dictionary.home.featuredTeamsTitle}
                </span>
                {quickTeams.map((team) => {
                  const theme = getTasukiTheme(team.nameJa, "university");

                  return (
                    <Link
                      key={team.slug}
                      href={`/${locale}/organizations/${team.slug}`}
                      className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:text-[#0c1117] hover:shadow-xs"
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 -skew-x-12 rounded-[2px]"
                        style={{ backgroundColor: theme.primary }}
                        aria-hidden="true"
                      />
                      {localizeOrganizationName(team, locale)}
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Main Content Bento Stage */}
      <main className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:py-14">
        <section className="panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="page-kicker">
              {locale === "ja"
                ? "2026–2027 特集"
                : locale === "zh"
                  ? "2026–2027 精选专题"
                  : locale === "zh-Hant"
                    ? "2026–2027 精選專題"
                    : locale === "ko"
                      ? "2026–2027 특집"
                      : "2026–2027 FEATURED"}
            </p>
            <h2 className="sr-only">
              {locale === "zh"
                ? "2026–2027 驿传年度专题与强校对比"
                : locale === "zh-Hant"
                  ? "2026–2027 驛傳年度專題與強校對比"
                  : locale === "ko"
                    ? "2026–2027 역전 특집 및 대학 비교"
                    : locale === "en"
                      ? "2026–2027 Ekiden Hubs & Team Comparisons"
                      : "2026–2027 駅伝特集・大学比較"}
            </h2>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href={`/${locale}/hubs/hakone-2027`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-emerald-950 bg-gradient-to-br from-[#0e3629] to-[#08221a] p-4 text-white transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <p className="stat-num font-mono text-[0.7rem] font-bold text-emerald-300">
                  {locale === "zh"
                    ? "2027/01/02–03 · 21校"
                    : locale === "zh-Hant"
                      ? "2027/01/02–03 · 21校"
                      : locale === "ko"
                        ? "2027/01/02–03 · 21팀"
                        : locale === "en"
                          ? "2027/01/02–03 · 21 TEAMS"
                          : "2027/01/02–03 · 21校"}
                </p>
                <p className="mt-1 text-sm font-extrabold text-white">
                  {locale === "zh"
                    ? "第103届箱根驿传 2027 专题"
                    : locale === "zh-Hant"
                      ? "第103屆箱根驛傳 2027 專題"
                      : locale === "ko"
                        ? "제103회 하코네 역전 2027 특집"
                        : locale === "en"
                          ? "103rd Hakone Ekiden 2027 Hub"
                          : "第103回箱根駅伝 2027 特集"}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-emerald-300 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href={`/${locale}/hubs/new-year-ekiden-2027`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-rose-950 bg-gradient-to-br from-[#4d1221] to-[#320a15] p-4 text-white transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <p className="stat-num font-mono text-[0.7rem] font-bold text-rose-300">
                  {locale === "zh"
                    ? "2027/01/01 元旦 · 37队"
                    : locale === "zh-Hant"
                      ? "2027/01/01 元旦 · 37隊"
                      : locale === "ko"
                        ? "2027/01/01 · 37팀"
                        : locale === "en"
                          ? "2027/01/01 · 37 TEAMS"
                          : "2027/01/01 元日 · 37チーム"}
                </p>
                <p className="mt-1 text-sm font-extrabold text-white">
                  {locale === "zh"
                    ? "第71届新年驿传 2027 专题"
                    : locale === "zh-Hant"
                      ? "第71屆新年驛傳 2027 專題"
                      : locale === "ko"
                        ? "제71회 뉴이어 역전 2027 특집"
                        : locale === "en"
                          ? "71st New Year Ekiden 2027 Hub"
                          : "第71回ニューイヤー駅伝 2027 特集"}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-rose-300 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href={`/${locale}/play/grid`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-[#0c1117] bg-[#0c1117] p-4 text-white transition hover:-translate-y-0.5 hover:bg-slate-900 hover:shadow-md"
            >
              <div>
                <p className="stat-num font-mono text-[0.7rem] font-bold text-emerald-400">
                  {locale === "ja"
                    ? "毎日 3×3 クイズ"
                    : locale === "zh"
                      ? "每日 3×3 挑战"
                      : locale === "zh-Hant"
                        ? "每日 3×3 挑戰"
                        : locale === "ko"
                          ? "데일리 3×3 퀴즈"
                          : "DAILY 3×3 QUIZ"}
                </p>
                <p className="mt-1 text-sm font-extrabold text-white">
                  {locale === "zh"
                    ? "襷九宫格 · 每日挑战"
                    : locale === "zh-Hant"
                      ? "襷九宮格 · 每日挑戰"
                      : locale === "ko"
                        ? "타스키 그리드 · 3×3 퀴즈"
                        : locale === "en"
                          ? "Tasuki Grid · Daily 3×3"
                          : "襷グリッド · 毎日3×3クイズ"}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-emerald-400 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              href={`/${locale}/rankings`}
              className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 transition hover:-translate-y-0.5 hover:border-[#0c1117] hover:bg-white hover:shadow-xs"
            >
              <div>
                <p className="stat-num font-mono text-[0.7rem] font-bold text-slate-500">
                  {locale === "ja"
                    ? "公式歴代記録"
                    : locale === "zh"
                      ? "官方历代纪录"
                      : locale === "zh-Hant"
                        ? "官方歷代紀錄"
                        : locale === "ko"
                          ? "공식 역대 기록"
                          : "OFFICIAL RECORDS"}
                </p>
                <p className="mt-1 text-sm font-extrabold text-[#0c1117]">
                  {locale === "zh"
                    ? "历代纪录排行榜汇总"
                    : locale === "zh-Hant"
                      ? "歷代紀錄排行榜彙整"
                      : locale === "ko"
                        ? "역대 기록 랭킹 모음"
                        : locale === "en"
                          ? "All-Time Rankings Index"
                          : "歴代記録ランキング一覧"}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117]" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <HomeHighlights locale={locale} discovery={discovery} />
      </main>

      <footer className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2">
            <span className="inline-block h-3.5 w-1.5 -skew-x-12 bg-[#0c1117]" aria-hidden="true" />
            <span className="font-bold text-[#0c1117]">{dictionary.site.name}</span>
          </div>
          <p>{dictionary.site.footer}</p>
        </div>
      </footer>
    </div>
  );
}
