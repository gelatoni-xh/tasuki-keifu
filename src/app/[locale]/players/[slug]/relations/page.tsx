import { localizePersonName } from "@/lib/entity-localization";
import type { Metadata } from "next";
import Link from "@/components/app-link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageShell } from "@/components/page-shell";
import { PlayerRelationGraph } from "@/components/player-relation-graph";
import { getDictionary, isLocale } from "@/lib/i18n";
import { prisma } from "@/lib/prisma";
import { getPlayerRelations } from "@/lib/player-relations/get-player-relations";
import { getMatrixOverlaps } from "@/lib/player-relations/matrix-overlaps";
import { matrixCopy } from "@/lib/player-relations/matrix-copy";
import { buildPageMetadata } from "@/lib/site";

type PlayerRelationsPageProps = { params: Promise<{ locale: string; slug: string }> };

export async function generateMetadata({ params }: PlayerRelationsPageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const player = await prisma.person.findUnique({ where: { slug }, select: { displayNameJa: true, displayNameKana: true, displayNameRoman: true, displayNameZh: true, displayNameEn: true } });
  if (!player) return {};
  const metadata = buildPageMetadata({
    title: `${localizePersonName(player, locale)} | ${matrixCopy[locale].title}`,
    description: `${localizePersonName(player, locale)} | ${matrixCopy[locale].description}`,
    path: `/players/${slug}/relations`, locale,
  });
  metadata.robots = { index: false, follow: true, googleBot: { index: false, follow: true } };
  return metadata;
}

export default async function PlayerRelationsPage({ params }: PlayerRelationsPageProps) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const dictionary = getDictionary(locale);
  const player = await prisma.person.findUnique({ where: { slug }, select: { id: true, slug: true, displayNameJa: true, displayNameKana: true, displayNameRoman: true, displayNameZh: true, displayNameEn: true } });
  if (!player) notFound();
  const payload = await getPlayerRelations(player.id);
  const relations = payload.topRelations;
  const overlaps = await getMatrixOverlaps(player.id, relations.map((entry) => entry.relatedPersonId));
  const people = await prisma.person.findMany({
    where: { id: { in: relations.map((entry) => entry.relatedPersonId) } },
    select: { id: true, slug: true, displayNameJa: true, displayNameKana: true, displayNameRoman: true, displayNameZh: true, displayNameEn: true },
  });
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const nodes = relations.flatMap((entry) => {
    const person = peopleById.get(entry.relatedPersonId);
    if (!person) return [];
    return [{ id: person.id, slug: person.slug, name: localizePersonName(person, locale), matchupCount: entry.matchupCount, sameHometown: entry.context.sameHometown, origins: entry.context.sharedOrigins, overlapYears: overlaps.get(person.id) ?? {}, hasHeadToHeadDetail: entry.hasHeadToHeadDetail }];
  });
  return (
    <PageShell locale={locale} path={`/players/${slug}/relations`}>
      <Link className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-[#0c1117]" href={`/${locale}/players/${player.slug}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {dictionary.players.headToHeadBackToPlayer}
      </Link>
      <header><h1 className="page-title">{localizePersonName(player, locale)}</h1></header>
      {nodes.length ? <PlayerRelationGraph key={player.id} locale={locale} playerSlug={player.slug} nodes={nodes} /> : <p className="py-6 text-sm text-slate-500">{dictionary.players.relationNetworkEmpty}</p>}
    </PageShell>
  );
}
