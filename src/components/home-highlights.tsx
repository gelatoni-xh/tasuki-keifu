import { ArrowRight, Award, Building2, Calendar, Network, Sparkles } from "lucide-react";
import Link from "@/components/app-link";
import type { getHomeDiscovery } from "@/lib/home-discovery";
import { getDictionary, type Locale } from "@/lib/i18n";
import { localizeCompetitionEditionName, localizeOrganizationName, localizePersonName, localizeRaceName } from "@/lib/entity-localization";
import { getTasukiTheme, localizeTasukiMotif } from "@/lib/tasuki-colors";

type Props = { locale: Locale; discovery: Awaited<ReturnType<typeof getHomeDiscovery>> };

export function HomeHighlights({ locale, discovery }: Props) {
  const dictionary = getDictionary(locale);
  const { home, relationsLab } = dictionary;
  const { recentCompetitions, teamGroups, latestEkiden } = discovery;

  const latestEditionName = latestEkiden ? localizeCompetitionEditionName(latestEkiden, locale) : "";
  const players = new Map<string, { name: string; honors: string[] }>();
  for (const leg of latestEkiden?.legs ?? []) {
    for (const result of leg.results) {
      const player = players.get(result.person.slug) ?? { name: localizePersonName(result.person, locale), honors: [] };
      player.honors.push(`${localizeRaceName(leg.name, locale)} ${result.awards.map((award) => home[award]).join(" / ")}`);
      players.set(result.person.slug, player);
    }
  }
  const highlightedPlayers = [...players.entries()].slice(0, 12);
  const featuredTeams = (teamGroups.find((group) => group.type === "university_ekiden")?.teams ?? []).slice(0, 12);

  return (
    <section className="grid gap-6 lg:grid-cols-12" aria-label={home.browseTitle}>
      {/* Featured Award Players — 7 cols */}
      <article className="panel flex min-w-0 flex-col overflow-hidden lg:col-span-7">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="page-kicker">
              <Award className="h-3.5 w-3.5" aria-hidden="true" />
              {home.latestEkidenAwardsTitle}
            </p>
            <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0c1117]">
              {home.quickLinks.players.title}
            </h2>
            {latestEkiden ? (
              <p className="mt-1 text-xs font-medium text-slate-500">{latestEditionName}</p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">{home.quickLinks.players.description}</p>
            )}
          </div>
          <Link
            href={`/${locale}/players`}
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
          >
            {home.openDirectory}
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        {highlightedPlayers.length > 0 ? (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {highlightedPlayers.map(([slug, player]) => (
              <Link
                key={slug}
                href={`/${locale}/players/${slug}`}
                title={`${latestEditionName}: ${player.honors.join("; ")}`}
                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-3 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0c1117]">{player.name}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{player.honors[0]}</p>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117]"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">{home.quickLinks.players.description}</p>
        )}
      </article>

      {/* Recent Competitions — 5 cols */}
      <article className="panel flex min-w-0 flex-col overflow-hidden lg:col-span-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="page-kicker">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {home.recentCompetitionsTitle}
            </p>
            <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0c1117]">
              {home.quickLinks.competitions.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500">{home.quickLinks.competitions.description}</p>
          </div>
          <Link
            href={`/${locale}/competitions`}
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
          >
            {home.openDirectory}
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        <ul className="mt-4 flex flex-1 flex-col gap-2.5">
          {recentCompetitions.slice(0, 5).map((edition, index) => (
            <li key={edition.slug}>
              <Link
                href={`/${locale}/competitions/${edition.slug}`}
                className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="stat-num flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#0c1117] font-mono text-[0.68rem] font-bold text-white">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="truncate text-sm font-semibold text-[#0c1117]">{localizeCompetitionEditionName(edition, locale)}</span>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0c1117]"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </article>

      {/* Featured Teams with Tasuki Colors — 7 cols */}
      <article className="panel flex min-w-0 flex-col overflow-hidden lg:col-span-7">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="page-kicker">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              {home.featuredTeamsTitle}
            </p>
            <h2 className="mt-1.5 text-xl font-extrabold tracking-tight text-[#0c1117]">
              {home.quickLinks.organizations.title}
            </h2>
            <p className="mt-1 text-xs text-slate-500">{home.quickLinks.organizations.description}</p>
          </div>
          <Link
            href={`/${locale}/organizations`}
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#0c1117] transition hover:border-[#0c1117] hover:bg-[#0c1117] hover:text-white"
          >
            {home.openDirectory}
            <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
          {featuredTeams.map((team) => {
            const theme = getTasukiTheme(team.nameJa, "university");
            const motif = localizeTasukiMotif(theme.motif, locale);

            return (
              <Link
                key={team.slug}
                href={`/${locale}/organizations/${team.slug}`}
                className="group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 pl-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5 transition-all group-hover:w-2"
                  style={{ backgroundColor: theme.primary }}
                />
                <p className="truncate text-sm font-bold text-[#0c1117]">{localizeOrganizationName(team, locale)}</p>
                {motif ? (
                  <p className="mt-0.5 truncate text-[0.7rem] text-slate-500">{motif}</p>
                ) : null}
              </Link>
            );
          })}
        </div>
      </article>

      {/* Relations Lab — Crisp Editorial Highlight Card — 5 cols */}
      <article className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-900 bg-[#0c1117] p-6 text-white shadow-[0_16px_40px_-16px_rgba(12,17,23,0.35)] lg:col-span-5">
        <div className="relative flex flex-1 flex-col">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1 font-mono text-[0.68rem] font-bold uppercase tracking-[0.16em] text-slate-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {locale === "ja"
              ? "インタラクティブ図鑑"
              : locale === "zh"
                ? "交互式关系图谱"
                : locale === "zh-Hant"
                  ? "互動式關係圖譜"
                  : locale === "ko"
                    ? "인터랙티브 그래프"
                    : "INTERACTIVE GRAPH"}
          </div>

          <div className="mt-5 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-white/15">
              <Network className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-white">{relationsLab.title}</h2>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-300">{relationsLab.description}</p>

          <div className="mt-6 grid grid-cols-3 gap-2 text-center text-[0.72rem] font-semibold">
            <div className="rounded-xl border border-white/10 bg-white/6 px-2 py-2.5 text-teal-200">
              {relationsLab.types.high_school}
            </div>
            <div className="rounded-xl border border-white/10 bg-white/6 px-2 py-2.5 text-sky-200">
              {relationsLab.types.university}
            </div>
            <div className="rounded-xl border border-white/10 bg-white/6 px-2 py-2.5 text-indigo-200">
              {relationsLab.types.corporate_team}
            </div>
          </div>

          <div className="mt-auto pt-6">
            <Link
              href={`/${locale}/relations-lab`}
              className="group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#0c1117] shadow-sm transition hover:bg-slate-100"
            >
              {relationsLab.open}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </article>
    </section>
  );
}
