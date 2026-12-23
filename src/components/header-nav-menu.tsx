"use client";

import Link from "@/components/app-link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { Locale } from "@/lib/i18n";

export type HeaderDropdownItem = {
  href: string;
  label: string;
  description: string;
  badge?: string;
};

type HeaderNavMenuProps = {
  locale: Locale;
  label: string;
  currentPath: string;
  items: HeaderDropdownItem[];
};

function isActivePath(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`) || path.startsWith(`${href}?`);
}

export function HeaderNavMenu({ locale, label, currentPath, items }: HeaderNavMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const isAnyChildActive = items.some((item) => isActivePath(currentPath, item.href));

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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
        className={
          isAnyChildActive || open
            ? "inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#0c1117] px-3.5 py-1.5 text-sm font-semibold text-white shadow-xs transition"
            : "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#0c1117]"
        }
      >
        <span>{label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute left-0 top-full z-50 mt-2 w-72 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xl"
        >
          {items.map((item) => {
            const active = isActivePath(currentPath, item.href);
            return (
              <Link
                key={item.href}
                href={`/${locale}${item.href}`}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={`block rounded-xl px-3 py-2.5 transition ${
                  active ? "bg-slate-100 text-[#0c1117]" : "text-slate-700 hover:bg-slate-50 hover:text-[#0c1117]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#0c1117]">{item.label}</span>
                  {item.badge ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold tabular-nums text-emerald-800">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
