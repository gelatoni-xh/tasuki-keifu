"use client";

import { useId, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Languages } from "lucide-react";
import type { Locale } from "@/lib/i18n";

type LocaleSwitcherProps = {
  ariaLabel: string;
  currentLocale: Locale;
  options: Array<{
    value: Locale;
    label: string;
    href: string;
  }>;
  className?: string;
  variant?: "card" | "inline" | "compact" | "sidebar";
};

const selectStyles = {
  card: "w-full px-3 py-2.5",
  inline: "w-full px-3 py-2.5",
  compact: "h-11 w-[5.5rem] px-2 text-center",
  sidebar: "h-10 w-full cursor-pointer pl-9 pr-8 focus-visible:ring-2 focus-visible:ring-[#8a1f2d]",
};

export function LocaleSwitcher({
  ariaLabel,
  className,
  currentLocale,
  options,
  variant = "card",
}: LocaleSwitcherProps) {
  const router = useRouter();
  const id = useId();
  const [, startTransition] = useTransition();
  const currentLabel = options.find((option) => option.value === currentLocale)?.label ?? currentLocale;
  const select = (
    <select
      aria-label={ariaLabel}
      className={`appearance-none border border-[#cfc7b8] bg-[#fbfaf7] text-sm font-medium text-[#2d342f] outline-none transition focus:border-[#8a1f2d] ${selectStyles[variant]}`}
      value={currentLocale}
      id={id}
      onChange={(event) => {
        const nextHref = options.find((option) => option.value === event.target.value)?.href;

        if (!nextHref) {
          return;
        }

        startTransition(() => {
          router.push(nextHref);
        });
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );

  if (variant === "compact") {
    return <div className={className}>{select}</div>;
  }

  if (variant === "sidebar") {
    return (
      <div className={`relative ${className ?? ""}`}>
        <Languages
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8a1f2d]"
          aria-hidden="true"
        />
        {select}
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#59615c]"
          aria-hidden="true"
        />
      </div>
    );
  }

  if (variant === "inline") {
    return (
      <div className={className}>
        <div className="border border-[#d8cfbf] bg-white px-3 py-3 shadow-[0_10px_24px_rgba(31,36,33,0.06)]">
          <div className="mb-2 flex items-center gap-2">
            <Languages className="h-4 w-4 text-[#8a1f2d]" aria-hidden="true" />
            <label className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[#8a1f2d]" htmlFor={id}>
              {ariaLabel}
            </label>
            <span className="ml-auto text-xs text-[#7a807a]">{currentLabel}</span>
          </div>
          {select}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="border border-[#d8cfbf] bg-white shadow-[0_10px_24px_rgba(31,36,33,0.06)]">
        <div className="flex items-center gap-2 border-b border-[#ebe3d6] px-3 py-2">
          <Languages className="h-4 w-4 text-[#8a1f2d]" aria-hidden="true" />
          <label className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[#8a1f2d]" htmlFor={id}>
            {ariaLabel}
          </label>
        </div>
        <div className="px-3 py-3">
          <p className="mb-2 text-xs text-[#7a807a]">当前: {currentLabel}</p>
          {select}
        </div>
      </div>
    </div>
  );
}
