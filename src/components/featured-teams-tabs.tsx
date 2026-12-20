"use client";

import { useState } from "react";
import Link from "@/components/app-link";
import type { FeaturedEkidenType } from "@/lib/home-highlights";

export type FeaturedTeamCard = {
  slug: string;
  name: string;
  primaryColor: string;
  motif: string | null;
};

export type FeaturedTeamTabGroup = {
  type: FeaturedEkidenType;
  label: string;
  latestEditionLabel: string | null;
  latestEditionSlug: string | null;
  teams: FeaturedTeamCard[];
};

export function FeaturedTeamsTabs({
  locale,
  groups,
}: {
  locale: string;
  groups: FeaturedTeamTabGroup[];
}) {
  const [activeType, setActiveType] = useState<FeaturedEkidenType>(
    groups[0]?.type ?? "university_ekiden",
  );

  const activeGroup = groups.find((group) => group.type === activeType) ?? groups[0];
  if (!activeGroup) return null;

  return (
    <div className="mt-4 space-y-3.5">
      {groups.length > 1 || activeGroup.latestEditionLabel ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {groups.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5" role="tablist">
              {groups.map((group) => {
                const isActive = group.type === activeGroup.type;
                return (
                  <button
                    key={group.type}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveType(group.type)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                      isActive
                        ? "bg-[#0c1117] text-white shadow-2xs"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                    }`}
                  >
                    {group.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          {activeGroup.latestEditionLabel && activeGroup.latestEditionSlug ? (
            <Link
              href={`/${locale}/competitions/${activeGroup.latestEditionSlug}`}
              className="truncate text-xs font-medium text-slate-500 underline-offset-4 transition hover:text-[#0c1117] hover:underline"
            >
              {activeGroup.latestEditionLabel}
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3">
        {activeGroup.teams.map((team) => (
          <Link
            key={team.slug}
            href={`/${locale}/organizations/${team.slug}`}
            className="group relative overflow-hidden rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 pl-5 shadow-2xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5 transition-all group-hover:w-2"
              style={{ backgroundColor: team.primaryColor }}
            />
            <p className="truncate text-sm font-bold text-[#0c1117]">{team.name}</p>
            {team.motif ? (
              <p className="mt-0.5 truncate text-[0.7rem] text-slate-500">{team.motif}</p>
            ) : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
