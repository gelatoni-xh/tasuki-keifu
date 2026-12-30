"use client";

import Link from "@/components/app-link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, Network } from "lucide-react";
import type { Locale } from "@/lib/i18n";
import { headToHeadCopy } from "@/lib/player-relations/head-to-head-copy";

export type HeadToHeadOpponentOption = {
  slug: string;
  name: string;
  matchupCount: number;
};

type HeadToHeadSwitcherProps = {
  locale: Locale;
  leftSlug: string;
  rightSlug: string;
  leftName: string;
  opponentOptions: HeadToHeadOpponentOption[];
};

export function HeadToHeadSwitcher({
  locale,
  leftSlug,
  rightSlug,
  leftName,
  opponentOptions,
}: HeadToHeadSwitcherProps) {
  const router = useRouter();
  const t = headToHeadCopy[locale];

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-[#0c1117]"
          href={`/${locale}/players/${leftSlug}`}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t.backToPlayer}</span>
        </Link>
        <span className="text-slate-300" aria-hidden="true">/</span>
        <Link
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-[#0c1117]"
          href={`/${locale}/players/${leftSlug}/relations`}
        >
          <Network className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.relationsLink}</span>
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/${locale}/players/${rightSlug}/head-to-head/${leftSlug}`}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-[#0c1117] hover:text-[#0c1117]"
          title={t.swapSides}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.swapSides}</span>
        </Link>

        {opponentOptions.length > 1 ? (
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span className="sr-only">{t.switchOpponent}</span>
            <select
              aria-label={`${leftName} ${t.switchOpponent}`}
              value={rightSlug}
              onChange={(event) => {
                const nextRight = event.target.value;
                if (nextRight && nextRight !== rightSlug) {
                  router.push(`/${locale}/players/${leftSlug}/head-to-head/${nextRight}`);
                }
              }}
              className="min-h-9 max-w-[230px] cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0c1117] shadow-2xs outline-none transition hover:border-slate-300 focus:border-[#0c1117]"
            >
              {opponentOptions.map((option) => (
                <option key={option.slug} value={option.slug}>
                  vs {option.name} ({t.opponentMatchCount(option.matchupCount)})
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
    </div>
  );
}
