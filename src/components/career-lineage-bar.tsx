import Link from "@/components/app-link";
import { ArrowDown, ArrowRight } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { localizeOrganizationName } from "@/lib/entity-localization";
import { formatOrganizationType } from "@/lib/format";
import { getTasukiTheme } from "@/lib/tasuki-colors";
import {
  buildCareerLineageLayout,
  type LineageStepInput,
} from "@/lib/career-lineage";

export type LineageStep = LineageStepInput;

function formatStageCount(spineCount: number, parallelCount: number, locale: Locale): string {
  if (parallelCount === 0) {
    switch (locale) {
      case "ja":
        return `${spineCount}段階`;
      case "zh":
        return `${spineCount} 个阶段`;
      case "zh-Hant":
        return `${spineCount} 個階段`;
      case "ko":
        return `${spineCount}단계`;
      default:
        return spineCount === 1 ? "1 STAGE" : `${spineCount} STAGES`;
    }
  }

  switch (locale) {
    case "ja":
      return `${spineCount}段階 · 並行${parallelCount}件`;
    case "zh":
      return `${spineCount} 个阶段 · 并行 ${parallelCount} 项`;
    case "zh-Hant":
      return `${spineCount} 個階段 · 並行 ${parallelCount} 項`;
    case "ko":
      return `${spineCount}단계 · 병행 ${parallelCount}건`;
    default:
      return `${spineCount} STAGES · ${parallelCount} PARALLEL`;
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

function formatParallelLabel(locale: Locale): string {
  switch (locale) {
    case "ja":
      return "並行";
    case "zh":
      return "并行";
    case "zh-Hant":
      return "並行";
    case "ko":
      return "병행";
    default:
      return "Parallel";
  }
}

type CareerLineageBarProps = {
  locale: Locale;
  title: string;
  steps: LineageStep[];
};

function LineageCard({
  step,
  locale,
  variant = "spine",
}: {
  step: LineageStep;
  locale: Locale;
  variant?: "spine" | "parallel";
}) {
  const theme = getTasukiTheme(step.organization.nameJa, step.organization.type);
  const organizationName = localizeOrganizationName(step.organization, locale);
  const organizationType = formatOrganizationType(step.organization.type, locale);

  if (variant === "parallel") {
    return (
      <Link
        href={`/${locale}/organizations/${step.organization.slug}`}
        className="group relative flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 pl-4 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-md"
      >
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1.5"
          style={{ backgroundColor: theme.primary }}
        />
        <div className="min-w-0">
          <span className="block text-[0.68rem] font-bold uppercase tracking-[0.1em] text-slate-500">
            {organizationType}
          </span>
          <p className="mt-0.5 text-base font-extrabold text-[#0c1117]">
            {organizationName}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <p className="stat-num font-mono text-xs whitespace-nowrap text-slate-500">
            {step.periodLabel}
          </p>
          {step.isCurrent ? (
            <span
              className="rounded-full px-2 py-0.5 text-[0.62rem] font-bold"
              style={{ backgroundColor: theme.primary, color: theme.onPrimary }}
            >
              {formatCurrentBadge(locale)}
            </span>
          ) : null}
        </div>
      </Link>
    );
  }

  return (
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
        <span className="truncate whitespace-nowrap text-[0.68rem] font-bold uppercase tracking-[0.1em] text-slate-500">
          {organizationType}
        </span>
        {step.isCurrent ? (
          <span
            className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[0.62rem] font-bold"
            style={{ backgroundColor: theme.primary, color: theme.onPrimary }}
          >
            {formatCurrentBadge(locale)}
          </span>
        ) : null}
      </div>
      <p className="mt-1.5 truncate text-base font-extrabold text-[#0c1117]">
        {organizationName}
      </p>
      <p className="stat-num mt-1 whitespace-nowrap font-mono text-xs text-slate-500">{step.periodLabel}</p>
    </Link>
  );
}

export function CareerLineageBar({ locale, title, steps }: CareerLineageBarProps) {
  if (steps.length === 0) {
    return null;
  }

  const layout = buildCareerLineageLayout(steps);
  const { spine, attachments } = layout;
  const parallelLabel = formatParallelLabel(locale);

  // Linear career path: single row up to 5 stages, clean multi-row wrap for 6+ stages so cards never clip or squish
  if (attachments.length === 0) {
    const shouldWrap = spine.length > 5;
    return (
      <section className="panel overflow-hidden" aria-label={title}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-block h-4 w-1.5 -skew-x-12 rounded-[1px] bg-[#0c1117]" aria-hidden="true" />
            <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[#0c1117]">{title}</h2>
          </div>
          <span className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] tabular-nums text-slate-400">
            {formatStageCount(spine.length, 0, locale)}
          </span>
        </div>

        <div
          className={`mt-4 flex flex-col gap-2 md:flex-row md:items-stretch md:gap-2 ${
            shouldWrap ? "md:flex-wrap md:gap-y-3" : ""
          }`}
        >
          {spine.map((step, index) => {
            const isLast = index === spine.length - 1;
            return (
              <div
                className={`flex flex-col items-stretch gap-2 md:flex-row md:items-center ${
                  shouldWrap ? "md:min-w-[200px] md:flex-[1_1_22%]" : "md:min-w-0 md:flex-1"
                }`}
                key={step.id}
              >
                <LineageCard step={step} locale={locale} />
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

  const attachmentsByStartSpine = new Map<number, typeof attachments>();
  for (const attachment of attachments) {
    const existing = attachmentsByStartSpine.get(attachment.startSpineIndex) ?? [];
    existing.push(attachment);
    attachmentsByStartSpine.set(attachment.startSpineIndex, existing);
  }

  const desktopGridColumns = spine
    .map((_, index) => (index === spine.length - 1 ? "minmax(160px, 1fr)" : "minmax(160px, 1fr) 1.5rem"))
    .join(" ");

  return (
    <section className="panel overflow-hidden" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-block h-4 w-1.5 -skew-x-12 rounded-[1px] bg-[#0c1117]" aria-hidden="true" />
          <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[#0c1117]">{title}</h2>
        </div>
        <span className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] tabular-nums text-slate-400">
          {formatStageCount(spine.length, attachments.length, locale)}
        </span>
      </div>

      {/* Mobile: vertical spine with indented parallel attachments */}
      <div className="mt-4 flex flex-col gap-2 md:hidden">
        {spine.map((step, index) => {
          const isLast = index === spine.length - 1;
          const attachedHere = attachmentsByStartSpine.get(index) ?? [];

          return (
            <div className="flex flex-col gap-2" key={step.id}>
              <LineageCard step={step} locale={locale} />

              {attachedHere.length > 0 ? (
                <div className="ml-4 space-y-2 border-l-2 border-slate-200 pl-3.5 py-0.5">
                  <span className="block text-[0.68rem] font-bold tracking-[0.08em] text-slate-400">
                    {parallelLabel}
                  </span>
                  {attachedHere.map((attachment) => (
                    <LineageCard
                      key={attachment.step.id}
                      step={attachment.step}
                      locale={locale}
                      variant="parallel"
                    />
                  ))}
                </div>
              ) : null}

              {!isLast ? (
                <ArrowDown className="mx-auto h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Desktop: uniform-height primary spine on row 1, parallel cards attached cleanly underneath */}
      <div className="mt-4 hidden overflow-x-auto pb-1 md:block">
        <div
          className="grid items-stretch"
          style={{ gridTemplateColumns: desktopGridColumns }}
        >
          {spine.map((step, index) => {
            const isLast = index === spine.length - 1;
            const col = index * 2 + 1;

            return (
              <div
                key={step.id}
                className="contents"
              >
                <div
                  className="flex min-w-0"
                  style={{ gridColumn: `${col} / ${col + 1}`, gridRow: 1 }}
                >
                  <LineageCard step={step} locale={locale} />
                </div>
                {!isLast ? (
                  <div
                    className="flex items-center justify-center"
                    style={{ gridColumn: `${col + 1} / ${col + 2}`, gridRow: 1 }}
                  >
                    <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                  </div>
                ) : null}
              </div>
            );
          })}

          {attachments.map((attachment) => {
            const connectorRow = 2 + attachment.lane * 2;
            const cardRow = 3 + attachment.lane * 2;
            const isMultiSpan = attachment.endSpineIndex > attachment.startSpineIndex;

            return (
              <div key={attachment.step.id} className="contents">
                {/* Vertical connector aligned directly beneath the overlapped spine stage(s) */}
                <div
                  className={`flex flex-col items-center justify-center ${attachment.lane === 0 ? "h-7" : "h-4"}`}
                  style={{
                    gridColumn: `${attachment.connectorColStart} / ${attachment.connectorColEnd}`,
                    gridRow: connectorRow,
                  }}
                >
                  {isMultiSpan && attachment.lane === 0 ? (
                    <div className="h-1.5 w-3/4 rounded-b border-x border-b border-slate-200" aria-hidden="true" />
                  ) : null}
                  <div className="flex h-full items-center gap-1.5">
                    <span className="h-full w-px bg-slate-300" aria-hidden="true" />
                    {attachment.lane === 0 ? (
                      <span className="text-[0.68rem] font-bold tracking-[0.08em] text-slate-400">
                        {parallelLabel}
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Parallel membership card */}
                <div
                  className="min-w-0"
                  style={{
                    gridColumn: `${attachment.gridColStart} / ${attachment.gridColEnd}`,
                    gridRow: cardRow,
                  }}
                >
                  <LineageCard
                    step={attachment.step}
                    locale={locale}
                    variant="parallel"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
