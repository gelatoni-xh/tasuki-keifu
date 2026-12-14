"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, Languages } from "lucide-react";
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
  variant?: "card" | "inline" | "compact" | "sidebar" | "topbar";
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
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const currentLabel = options.find((option) => option.value === currentLocale)?.label ?? currentLocale;

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function handleSelect(href: string) {
    setOpen(false);
    startTransition(() => {
      router.push(href);
    });
  }

  if (variant === "topbar" || variant === "compact") {
    return (
      <div ref={containerRef} className={`relative shrink-0 ${className ?? ""}`}>
        <button
          type="button"
          id={id}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => setOpen((prev) => !prev)}
          className={
            variant === "compact"
              ? "inline-flex h-9 cursor-pointer items-center justify-between gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-[#0c1117] transition hover:border-slate-300 hover:bg-white"
              : "inline-flex h-9 cursor-pointer items-center justify-between gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50/90 px-3 text-xs font-semibold text-[#0c1117] transition hover:border-slate-300 hover:bg-white"
          }
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <Languages className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="whitespace-nowrap leading-none">{currentLabel}</span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>

        {open ? (
          <div
            role="listbox"
            aria-labelledby={id}
            className="absolute right-0 z-50 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
          >
            {options.map((option) => {
              const active = option.value === currentLocale;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => handleSelect(option.href)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    active ? "bg-[#0c1117] text-white" : "text-slate-700 hover:bg-slate-100 hover:text-[#0c1117]"
                  }`}
                >
                  <span>{option.label}</span>
                  {active ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

  const select = (
    <select
      aria-label={ariaLabel}
      className="w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-[#0c1117] outline-none transition focus:border-[#0c1117]"
      value={currentLocale}
      id={id}
      onChange={(event) => {
        const nextHref = options.find((option) => option.value === event.target.value)?.href;
        if (nextHref) handleSelect(nextHref);
      }}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value} className="bg-white text-[#0c1117]">
          {option.label}
        </option>
      ))}
    </select>
  );

  if (variant === "sidebar") {
    return (
      <div className={`relative ${className ?? ""}`}>
        <Languages className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
        {select}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-xs">
        <div className="mb-2 flex items-center gap-2">
          <Languages className="h-4 w-4 text-slate-600" aria-hidden="true" />
          <label className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-600" htmlFor={id}>
            {ariaLabel}
          </label>
          <span className="ml-auto text-xs text-slate-500">{currentLabel}</span>
        </div>
        {select}
      </div>
    </div>
  );
}
