import { localizeCompetitionEditionName, localizePersonName, localizeRaceName } from "@/lib/entity-localization";
import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { formatDate, formatRaceMark, formatRankWithNotes } from "@/lib/format";
import { getDictionary, interpolate, isLocale } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";
import { getPlayerHeadToHead } from "@/lib/player-relations/get-player-head-to-head";
import type { HeadToHeadMatch, RelationStageKey } from "@/lib/player-relations/types";
import { buildPageMetadata } from "@/lib/site";

type HeadToHeadPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
    rightSlug: string;
  }>;
};

function formatStageLabel(dictionary: ReturnType<typeof getDictionary>, stage: RelationStageKey) {
  return dictionary.players.headToHeadStageLabels[stage];
}

function formatContextTags(
  dictionary: ReturnType<typeof getDictionary>,
  context: Awaited<ReturnType<typeof getPlayerHeadToHead>>["context"],
) {
  const tags: string[] = [];

  for (const stage of context.sharedTeamStages) {
    tags.push(dictionary.players.sharedTeamStages[stage]);
  }

  if (context.sharedHometown) {
    tags.push(dictionary.players.sharedHometown);
  }

  if (context.sharedHighSchool) {
    tags.push(dictionary.players.sharedHighSchool);
  }

  if (context.sharedUniversity) {
    tags.push(dictionary.players.sharedUniversity);
  }

  return tags;
}

function formatComparisonLabel(
  dictionary: ReturnType<typeof getDictionary>,
  match: HeadToHeadMatch,
  leftName: string,
  rightName: string,
) {
  switch (match.comparison.status) {
    case "left_ahead":
      return interpolate(dictionary.players.headToHeadLeftAhead, { name: leftName });
    case "right_ahead":
      return interpolate(dictionary.players.headToHeadRightAhead, { name: rightName });
    case "tie":
      return dictionary.players.headToHeadTie;
    case "not_comparable":
      return dictionary.players.headToHeadNotComparable;
  }
}

function formatMarkDiff(diffMillis: number | null) {
  if (diffMillis === null) {
    return null;
  }

  const absolute = Math.abs(diffMillis);
  const minutes = Math.floor(absolute / 60000);
  const seconds = Math.floor((absolute % 60000) / 1000);
  const millis = absolute % 1000;

  if (minutes > 0) {
    return `${minutes}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
  }

  return `${seconds}.${String(millis).padStart(3, "0")}s`;
}

export async function generateMetadata({ params }: HeadToHeadPageProps): Promise<Metadata> {
  const { locale: localeParam, slug, rightSlug } = await params;

  if (!isLocale(localeParam)) {
    return {};
  }

  const people = await prisma.person.findMany({
    where: {
      slug: { in: [slug, rightSlug] },
    },
    select: {
      slug: true,
      displayNameJa: true, displayNameKana: true, displayNameRoman: true, displayNameZh: true, displayNameEn: true,
    },
  });

  if (people.length !== 2) {
    return {};
  }

  const left = people.find((person) => person.slug === slug);
  const right = people.find((person) => person.slug === rightSlug);

  if (!left || !right) {
    return {};
  }

  const copy = getDictionary(localeParam).players;
  const names = { left: localizePersonName(left, localeParam), right: localizePersonName(right, localeParam) };
  const metadata = buildPageMetadata({
    title: interpolate(copy.headToHeadTitle, names),
    description: interpolate(copy.headToHeadDescription, names),
    path: `/players/${slug}/head-to-head/${rightSlug}`,
    locale: localeParam,
  });

  metadata.robots = {
    index: false,
    follow: true,
    googleBot: {
      index: false,
      follow: true,
    },
  };

  return metadata;
}

export default async function HeadToHeadPage({ params }: HeadToHeadPageProps) {
  const { locale: localeParam, slug, rightSlug } = await params;

  if (!isLocale(localeParam)) {
    notFound();
  }

  const locale = localeParam;
  const dictionary = getDictionary(locale);
  const people = await prisma.person.findMany({
    where: {
      slug: { in: [slug, rightSlug] },
    },
    select: {
      id: true,
      slug: true,
      displayNameJa: true, displayNameKana: true, displayNameRoman: true, displayNameZh: true, displayNameEn: true,
      memberships: {
        include: {
          organization: true,
        },
      },
    },
  });

  if (people.length !== 2) {
    notFound();
  }

  const leftPlayer = people.find((person) => person.slug === slug);
  const rightPlayer = people.find((person) => person.slug === rightSlug);

  if (!leftPlayer || !rightPlayer) {
    notFound();
  }

  const payload = await getPlayerHeadToHead(leftPlayer.id, rightPlayer.id);

  if (payload.summary.matchupCount < 5) {
    notFound();
  }

  const leftName = localizePersonName(leftPlayer, locale);
  const rightName = localizePersonName(rightPlayer, locale);
  const contextTags = formatContextTags(dictionary, payload.context);
  const summaryStats = [
    { label: interpolate(dictionary.players.headToHeadSummary, { count: payload.summary.matchupCount }), value: payload.summary.matchupCount },
    { label: leftName, value: payload.summary.leftAheadCount },
    { label: rightName, value: payload.summary.rightAheadCount },
    { label: dictionary.players.headToHeadEkidenCount, value: payload.summary.ekidenMatchupCount },
  ];

  return (
    <PageShell locale={locale} path={`/players/${slug}/head-to-head/${rightSlug}`}>
      <Link className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#0c1117]" href={`/${locale}/players/${slug}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {dictionary.players.headToHeadBackToPlayer}
      </Link>

      <header className="panel">
        <p className="page-kicker">{dictionary.players.headToHeadOverview}</p>
        <h1 className="page-title">
          {interpolate(dictionary.players.headToHeadTitle, {
            left: leftName,
            right: rightName,
          })}
        </h1>
        <p className="mt-2 text-base font-semibold text-slate-600">
          {interpolate(dictionary.players.headToHeadSummary, { count: payload.summary.matchupCount })}
        </p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
        {summaryStats.map((stat) => (
          <div key={stat.label} className="panel">
            <p className="text-xs font-semibold text-slate-500">{stat.label}</p>
            <p className="stat-num mt-2 font-mono text-2xl font-extrabold text-[#0c1117]">{stat.value}</p>
          </div>
        ))}
      </section>

      {contextTags.length > 0 ? (
        <section className="panel">
          <h2 className="text-lg font-extrabold tracking-tight">{dictionary.players.headToHeadContext}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {contextTags.map((tag) => (
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      <section className="panel">
        <h2 className="text-lg font-extrabold tracking-tight">{dictionary.players.headToHeadHistory}</h2>
        {payload.matches.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">{dictionary.players.headToHeadNoData}</p>
        ) : (
          <div className="mt-4 space-y-3">
            {payload.matches.map((match) => {
              const rankDiff = match.comparison.rankDiff === null ? null : Math.abs(match.comparison.rankDiff);
              const markDiff = formatMarkDiff(match.comparison.markDiffMillis);
              const sides = [
                {
                  title: interpolate(dictionary.players.headToHeadLeftResult, { name: leftName }),
                  entry: match.left,
                },
                {
                  title: interpolate(dictionary.players.headToHeadRightResult, { name: rightName }),
                  entry: match.right,
                },
              ];

              return (
                <article className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4" key={match.raceId}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="font-mono text-xs font-medium text-slate-400">
                        {formatDate(match.raceDate ? new Date(match.raceDate) : null) || dictionary.common.emptyDash}
                      </p>
                      <h3 className="mt-1 font-bold text-[#0c1117]">{match.competitionEdition ? localizeCompetitionEditionName(match.competitionEdition, locale) : match.competitionName}</h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {localizeRaceName(match.raceName, locale)}
                        {match.stage ? ` / ${formatStageLabel(dictionary, match.stage)}` : ""}
                      </p>
                    </div>
                    <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-[#0c1117]">
                      {formatComparisonLabel(dictionary, match, leftName, rightName)}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {sides.map(({ title, entry }) => (
                      <div key={title} className="rounded-xl border border-slate-200/80 bg-white p-3.5">
                        <p className="text-xs font-medium text-slate-500">{title}</p>
                        <p className="mt-1 font-bold text-[#0c1117]">
                          {formatRankWithNotes(entry.rank, entry.notes, locale) || dictionary.common.emptyDash}
                        </p>
                        <p className="stat-num mt-1 font-mono text-sm text-slate-600">
                          {entry.mark ? formatRaceMark(entry.mark, locale) : dictionary.common.notEntered}
                        </p>
                      </div>
                    ))}
                  </div>

                  {(rankDiff !== null || markDiff) ? (
                    <div className="mt-3 flex flex-wrap gap-4 font-mono text-xs text-slate-500">
                      {rankDiff !== null ? <span>{interpolate(dictionary.players.headToHeadRankDiff, { diff: rankDiff })}</span> : null}
                      {markDiff ? <span>{interpolate(dictionary.players.headToHeadMarkDiff, { diff: markDiff })}</span> : null}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </PageShell>
  );
}
