"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

type EditionOption = {
  slug: string;
  label: string;
};

type CompetitionEditionSwitcherProps = {
  locale: string;
  currentSlug: string;
  editions: EditionOption[];
  selectAriaLabel: string;
  prevLabel: string;
  nextLabel: string;
};

export function CompetitionEditionSwitcher({
  locale,
  currentSlug,
  editions,
  selectAriaLabel,
  prevLabel,
  nextLabel,
}: CompetitionEditionSwitcherProps) {
  const router = useRouter();
  if (editions.length <= 1) {
    return null;
  }

  const currentIndex = editions.findIndex((item) => item.slug === currentSlug);
  const olderEdition = currentIndex >= 0 && currentIndex + 1 < editions.length ? editions[currentIndex + 1] : null;
  const newerEdition = currentIndex > 0 ? editions[currentIndex - 1] : null;

  return (
    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-sm">
      <select
        aria-label={selectAriaLabel}
        className="max-w-full rounded-[0.65rem] border border-[#dbe2ea] bg-[#f8fafc] px-3 py-1.5 text-sm font-semibold text-[#0c1117] outline-none transition focus:border-[#0c1117] focus:bg-white"
        value={currentSlug}
        onChange={(event) => {
          const nextSlug = event.target.value;
          if (nextSlug && nextSlug !== currentSlug) {
            router.push(`/${locale}/competitions/${nextSlug}`);
          }
        }}
      >
        {editions.map((edition) => (
          <option key={edition.slug} value={edition.slug}>
            {edition.label}
          </option>
        ))}
      </select>
      <div className="flex items-center gap-1.5">
        {olderEdition ? (
          <Link
            className="inline-flex items-center gap-1 rounded-[0.65rem] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#0c1117] hover:text-[#0c1117]"
            href={`/${locale}/competitions/${olderEdition.slug}`}
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {prevLabel}
          </Link>
        ) : null}
        {newerEdition ? (
          <Link
            className="inline-flex items-center gap-1 rounded-[0.65rem] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-[#0c1117] hover:text-[#0c1117]"
            href={`/${locale}/competitions/${newerEdition.slug}`}
          >
            {nextLabel}
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
