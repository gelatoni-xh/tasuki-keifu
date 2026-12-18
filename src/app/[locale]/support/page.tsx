import type { Metadata } from "next";
import { CircleAlert, ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/page-shell";
import { isLocale } from "@/lib/i18n";
import { buildPageMetadata } from "@/lib/site";
import { ENABLE_SUPPORT_PAGE, getStaticPageCopy } from "@/lib/static-pages";

type SupportPageProps = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: SupportPageProps): Promise<Metadata> {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam) || !ENABLE_SUPPORT_PAGE) {
    return { robots: { index: false, follow: false } };
  }
  const copy = getStaticPageCopy(localeParam);
  return buildPageMetadata({
    title: copy.support.title,
    description: copy.support.intro,
    path: "/support",
    locale: localeParam,
    keywords:
      localeParam === "ja"
        ? ["駅伝サイト支援", "PayPal", "襷の系譜"]
        : localeParam === "zh"
          ? ["驿传站点支持", "PayPal", "Tasuki Keifu"]
          : localeParam === "zh-Hant"
            ? ["驛傳站點支持", "PayPal", "Tasuki Keifu"]
            : localeParam === "ko"
              ? ["역전 사이트 후원", "PayPal", "Tasuki Keifu"]
              : ["Ekiden database support", "PayPal", "Tasuki Keifu"],
  });
}

function SupportSectionList({ sections }: { sections: ReadonlyArray<{ title: string; body: readonly string[] }> }) {
  return (
    <section className="grid gap-4">
      {sections.map((section) => (
        <article key={section.title} className="panel">
          <h2 className="text-lg font-extrabold tracking-tight text-[#0c1117]">{section.title}</h2>
          <div className="mt-3 space-y-3 text-sm leading-7 text-slate-600 sm:text-base">
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </article>
      ))}
    </section>
  );
}

export default async function SupportPage({ params }: SupportPageProps) {
  const { locale: localeParam } = await params;
  if (!isLocale(localeParam) || !ENABLE_SUPPORT_PAGE) notFound();

  const copy = getStaticPageCopy(localeParam);
  const paypalUrl = process.env.NEXT_PUBLIC_SUPPORT_PAYPAL_URL;

  return (
    <PageShell locale={localeParam} path="/support" mainClassName="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
      <section className="panel">
        <p className="page-kicker">{copy.support.projectEyebrow}</p>
        <h1 className="page-title">{copy.support.projectTitle}</h1>
        <p className="page-description">{copy.support.projectIntro}</p>
      </section>

      <SupportSectionList sections={copy.support.projectSections} />

      <section className="panel space-y-5">
        <div>
          <p className="page-kicker">{copy.support.supportEyebrow}</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#0c1117] sm:text-3xl">{copy.support.supportTitle}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600 sm:text-base">{copy.support.supportIntro}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-5">
            <p className="text-sm font-medium leading-7 text-slate-600">{copy.support.note}</p>
          </div>

          {paypalUrl ? (
            <a
              className="inline-flex min-h-32 flex-col justify-between rounded-xl bg-[#0c1117] p-5 text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-slate-800"
              href={paypalUrl}
              rel="noreferrer"
              target="_blank"
              data-analytics-event="support_paypal_click"
              data-analytics-link-type="support_primary_cta"
              data-analytics-placement="hero"
            >
              <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-slate-300">PayPal</span>
              <span className="inline-flex items-center gap-2 text-base font-bold">
                {copy.support.primaryCta}
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </span>
            </a>
          ) : (
            <div className="flex min-h-32 flex-col justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-slate-600">
              <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-slate-400">PayPal</span>
              <span className="text-base font-bold text-[#0c1117]">{copy.support.pendingLabel}</span>
            </div>
          )}
        </div>
      </section>

      <SupportSectionList sections={copy.support.supportSections} />

      <section className="panel flex items-start gap-3">
        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" aria-hidden="true" />
        <p className="text-sm leading-7 text-slate-600">{copy.support.footerPending}</p>
      </section>
    </PageShell>
  );
}
