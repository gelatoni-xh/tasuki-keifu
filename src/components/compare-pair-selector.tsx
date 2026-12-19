"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ArrowRight } from "lucide-react";

export type CompareOrgOption = {
  slug: string;
  label: string;
};

type ComparePairSelectorProps = {
  locale: string;
  currentLeftSlug: string;
  currentRightSlug: string;
  options: CompareOrgOption[];
  leftLabel: string;
  rightLabel: string;
  swapLabel: string;
  submitLabel: string;
};

export function ComparePairSelector({
  locale,
  currentLeftSlug,
  currentRightSlug,
  options,
  leftLabel,
  rightLabel,
  swapLabel,
  submitLabel,
}: ComparePairSelectorProps) {
  const router = useRouter();
  const [leftSlug, setLeftSlug] = useState(currentLeftSlug);
  const [rightSlug, setRightSlug] = useState(currentRightSlug);

  const canSubmit = Boolean(leftSlug && rightSlug && leftSlug !== rightSlug);

  function navigateTo(nextLeft: string, nextRight: string) {
    if (!nextLeft || !nextRight || nextLeft === nextRight) return;
    router.push(`/${locale}/compare/${nextLeft}-vs-${nextRight}`);
  }

  return (
    <div className="panel">
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr_auto]">
        <label className="filter-field">
          <span className="filter-label">{leftLabel}</span>
          <select
            className="filter-input"
            value={leftSlug}
            onChange={(event) => setLeftSlug(event.target.value)}
          >
            {options.map((option) => (
              <option key={option.slug} value={option.slug}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          title={swapLabel}
          aria-label={swapLabel}
          onClick={() => {
            const nextLeft = rightSlug;
            const nextRight = leftSlug;
            setLeftSlug(nextLeft);
            setRightSlug(nextRight);
            navigateTo(nextLeft, nextRight);
          }}
          className="inline-flex h-[42px] cursor-pointer items-center justify-center rounded-[0.65rem] border border-slate-200 bg-slate-50 px-3 text-slate-600 transition hover:border-[#0c1117] hover:bg-white hover:text-[#0c1117]"
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <label className="filter-field">
          <span className="filter-label">{rightLabel}</span>
          <select
            className="filter-input"
            value={rightSlug}
            onChange={(event) => setRightSlug(event.target.value)}
          >
            {options.map((option) => (
              <option key={option.slug} value={option.slug}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          disabled={!canSubmit}
          onClick={() => navigateTo(leftSlug, rightSlug)}
          className="inline-flex h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-[0.65rem] bg-[#0c1117] px-5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
