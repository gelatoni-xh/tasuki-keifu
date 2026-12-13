import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, Search } from "lucide-react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { HomeHighlights } from "@/components/home-highlights";
import { SiteHeader } from "@/components/site-header";
import { getHomeDiscovery } from "@/lib/home-discovery";
import { getDictionary, isLocale } from "@/lib/i18n";
import { buildOrganizationJsonLd, buildPageMetadata, buildWebsiteJsonLd } from "@/lib/site";
import { getTasukiTheme } from "@/lib/tasuki-colors";

type HomePageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const title = "駅伝人物・所属・出身校データベース";
  const description = "駅伝の人物を名前、所属、出身校から探せる人物検索入口です。PBやレース記録の確認にも使えます。";

  return buildPageMetadata({
    title,
    description,
    path: "",
    locale: localeParam,
    keywords: ["駅伝人物検索", "駅伝選手検索", "所属検索", "出身校検索"],
  });
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam)) {
    notFound();
  }

  await connection();
  const discovery = await getHomeDiscovery();
  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const websiteJsonLd = locale === "ja" ? buildWebsiteJsonLd() : null;
  const organizationJsonLd = locale === "ja" ? buildOrganizationJsonLd() : null;
  const quickTeams = (discovery.teamGroups.find((group) => group.type === "university_ekiden")?.teams ?? []).slice(0, 10);

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#0c1117]">
      {websiteJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
      ) : null}
      {organizationJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
      ) : null}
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
                      {team.nameJa}
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {/* Main Content Bento Stage */}
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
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
