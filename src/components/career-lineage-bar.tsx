import Link from "@/components/app-link";
import { ArrowDown, ArrowRight } from "lucide-react";
import type { OrganizationType } from "@prisma/client";
import type { Locale } from "@/lib/i18n";
import { localizeOrganizationName } from "@/lib/entity-localization";
import { formatOrganizationType } from "@/lib/format";
import { getTasukiTheme } from "@/lib/tasuki-colors";

export type LineageStep = {
  id: string;
  organization: {
    slug: string;
    nameJa: string;
    nameKana?: string | null;
    nameRoman?: string | null;
    nameZh?: string | null;
    nameEn?: string | null;
    shortName?: string | null;
    type: OrganizationType;
  };
  periodLabel: string;
  isCurrent?: boolean;
};

function formatStageCount(count: number, locale: Locale): string {
  switch (locale) {
    case "ja":
      return `${count}段階`;
    case "zh":
      return `${count} 个阶段`;
    case "zh-Hant":
      return `${count} 個階段`;
    case "ko":
      return `${count}단계`;
    default:
      return count === 1 ? "1 STAGE" : `${count} STAGES`;
  }
}

function formatCurrentBadge(locale: Locale): string {
  switch (locale) {
    case "ja":
      return "現在";
    case "zh":
      return "现属";
    case "zh-Hant":
      return "現屬";
    case "ko":
      return "현재";
    default:
      return "CURRENT";
  }
}

type CareerLineageBarProps = {
  locale: Locale;
  title: string;
  steps: LineageStep[];
};

export function CareerLineageBar({ locale, title, steps }: CareerLineageBarProps) {
  if (steps.length === 0) {
    return null;
  }

  return (
    <section className="panel overflow-hidden" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-block h-4 w-1.5 -skew-x-12 rounded-[1px] bg-[#0c1117]" aria-hidden="true" />
          <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[#0c1117]">{title}</h2>
        </div>
        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] tabular-nums text-slate-400">
          {formatStageCount(steps.length, locale)}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-2 md:flex-row md:items-stretch md:gap-2">
        {steps.map((step, index) => {
          const theme = getTasukiTheme(step.organization.nameJa, step.organization.type);
          const isLast = index === steps.length - 1;

          return (
            <div className="flex flex-1 flex-col items-stretch gap-2 md:flex-row md:items-center" key={step.id}>
              <Link
                href={`/${locale}/organizations/${step.organization.slug}`}
                className="group relative flex min-w-0 flex-1 flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 pl-4 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-md"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: theme.primary }}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[0.68rem] font-bold uppercase tracking-[0.1em] text-slate-500">
                    {formatOrganizationType(step.organization.type, locale)}
                  </span>
                  {step.isCurrent ? (
                    <span
                      className="rounded-full px-2 py-0.5 text-[0.62rem] font-bold"
                      style={{ backgroundColor: theme.primary, color: theme.onPrimary }}
                    >
                      {formatCurrentBadge(locale)}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 truncate text-base font-extrabold text-[#0c1117]">
                  {localizeOrganizationName(step.organization, locale)}
                </p>
                <p className="stat-num mt-1 font-mono text-xs text-slate-500">{step.periodLabel}</p>
              </Link>

              {!isLast ? (
                <>
                  <ArrowDown className="mx-auto h-4 w-4 shrink-0 text-slate-300 md:hidden" aria-hidden="true" />
                  <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-300 md:block" aria-hidden="true" />
                </>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
