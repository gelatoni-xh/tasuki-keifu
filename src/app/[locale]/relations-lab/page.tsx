import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getDictionary, isLocale } from "@/lib/i18n";
import { computeRelationsLabPath, getRelationsLabPageData } from "@/lib/relations-lab-server";
import { RelationsLab, type RelationsLabInitialQuery } from "@/components/relations-lab";
import { SiteHeader } from "@/components/site-header";
import { buildPageMetadata } from "@/lib/site";

type SearchParamsInput = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDictionary(locale).relationsLab;
  return buildPageMetadata({ title: copy.title, description: copy.description, path: "/relations-lab", locale });
}

export default async function RelationsLabPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<SearchParamsInput>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await connection();

  const resolvedParams = searchParams ? await searchParams : {};
  const initialQuery: RelationsLabInitialQuery = {
    tab: firstParam(resolvedParams.tab),
    view: firstParam(resolvedParams.view),
    minOrg: firstParam(resolvedParams.minOrg),
    org: firstParam(resolvedParams.org),
    minShared: firstParam(resolvedParams.minShared),
    sameStage: firstParam(resolvedParams.sameStage),
    left: firstParam(resolvedParams.left),
    right: firstParam(resolvedParams.right),
    cohort: firstParam(resolvedParams.cohort),
    flowOrg: firstParam(resolvedParams.flowOrg),
    flowLimit: firstParam(resolvedParams.flowLimit),
    from: firstParam(resolvedParams.from),
    to: firstParam(resolvedParams.to),
  };

  const data = await getRelationsLabPageData(locale);

  const parsedMinOrg = Number(initialQuery.minOrg ?? "3");
  const minOrg = [3, 5, 10, 20].includes(parsedMinOrg) ? parsedMinOrg : 3;
  const fromKey = initialQuery.from || data.defaultPathPeople[0]?.slug || data.defaultPathPeople[0]?.id || "";
  const toKey = initialQuery.to || data.defaultPathPeople[1]?.slug || data.defaultPathPeople[1]?.id || "";
  const initialPath =
    fromKey && toKey
      ? await computeRelationsLabPath({ locale, from: fromKey, to: toKey, minOrg })
      : null;

  return (
    <>
      <SiteHeader locale={locale} path="/relations-lab" />
      <RelationsLab
        locale={locale}
        data={data}
        initialQuery={initialQuery}
        initialPath={initialPath}
      />
    </>
  );
}
