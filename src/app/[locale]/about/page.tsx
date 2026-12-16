import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { ENABLE_SUPPORT_PAGE } from "@/lib/static-pages";

type AboutPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export async function generateMetadata({ params }: AboutPageProps): Promise<Metadata> {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam) || !ENABLE_SUPPORT_PAGE) {
    return { robots: { index: false, follow: false } };
  }

  return {};
}

export default async function AboutPage({ params }: AboutPageProps) {
  const { locale: localeParam } = await params;

  if (!isLocale(localeParam) || !ENABLE_SUPPORT_PAGE) {
    notFound();
  }

  redirect(`/${localeParam}/support`);
}
