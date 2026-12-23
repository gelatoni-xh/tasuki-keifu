"use client";

import Link from "@/components/app-link";
import { useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { LocaleSwitcher } from "@/components/locale-switcher";
import type { Locale } from "@/lib/i18n";

type NavigationItem = { href: string; label: string };

type MobileSiteNavProps = {
  locale: Locale;
  siteLabel: string;
  siteName: string;
  searchPlaceholder: string;
  currentPath: string;
  localeOptions: Array<{ value: Locale; label: string; href: string }>;
  primaryItems: NavigationItem[];
  exploreLabel: string;
  exploreItems: NavigationItem[];
  secondaryItems: NavigationItem[];
};

function isActivePath(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`) || path.startsWith(`${href}?`);
}

export function MobileSiteNav({
  locale,
  siteLabel,
  siteName,
  searchPlaceholder,
  currentPath,
  localeOptions,
  primaryItems,
  exploreLabel,
  exploreItems,
  secondaryItems,
}: MobileSiteNavProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/92 text-[#0c1117] backdrop-blur-md lg:hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <Link href={`/${locale}`} className="flex min-w-0 items-center gap-2.5" onClick={() => setIsOpen(false)}>
          <BrandMark className="h-7 w-7 shrink-0" />
          <div className="min-w-0">
            <p className="truncate font-mono text-[0.6rem] font-bold uppercase tracking-[0.2em] text-slate-500">
              {siteLabel}
            </p>
            <span lang="ja" className="block truncate text-base font-extrabold tracking-tight text-[#0c1117]">{siteName}</span>
          </div>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <LocaleSwitcher
            ariaLabel={locale === "ja" ? "言語切替" : locale === "zh" ? "切换语言" : locale === "zh-Hant" ? "切換語言" : locale === "ko" ? "언어 선택" : "Language"}
            className="shrink-0"
            currentLocale={locale}
            options={localeOptions}
            variant="compact"
          />
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls="mobile-site-navigation"
            aria-label={
              isOpen
                ? locale === "ja"
                  ? "ナビゲーションを閉じる"
                  : locale === "zh"
                    ? "关闭导航"
                    : locale === "zh-Hant"
                      ? "關閉導覽"
                      : locale === "ko"
                        ? "메뉴 닫기"
                        : "Close navigation"
                : locale === "ja"
                  ? "ナビゲーションを開く"
                  : locale === "zh"
                    ? "打开导航"
                    : locale === "zh-Hant"
                      ? "開啟導覽"
                      : locale === "ko"
                        ? "메뉴 열기"
                        : "Open navigation"
            }
            onClick={() => setIsOpen((open) => !open)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-[#0c1117] transition hover:bg-slate-100"
          >
            {isOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          id="mobile-site-navigation"
          className="max-h-[calc(100dvh-4.25rem)] overflow-y-auto border-t border-slate-200/80 bg-white px-4 py-4 shadow-xl"
        >
          <form
            action={`/${locale}/players`}
            className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
            onSubmit={() => setIsOpen(false)}
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              name="q"
              placeholder={searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-sm text-[#0c1117] outline-none placeholder:text-slate-400"
            />
          </form>

          <nav
            className="grid grid-cols-2 gap-2 text-sm font-semibold"
            aria-label={locale === "ja" ? "メインナビゲーション" : locale === "zh" ? "主导航" : locale === "zh-Hant" ? "主導覽" : locale === "ko" ? "주 메뉴" : "Primary"}
          >
            {primaryItems.map((item) => {
              const active = isActivePath(currentPath, item.href);

              return (
                <Link
                  className={
                    active
                      ? "rounded-xl bg-[#0c1117] px-3 py-3 text-center text-white shadow-xs"
                      : "rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-center text-slate-700 transition hover:border-slate-300 hover:bg-white hover:text-[#0c1117]"
                  }
                  href={`/${locale}${item.href}`}
                  key={item.href}
                  onClick={() => setIsOpen(false)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {exploreItems.length > 0 ? (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {exploreLabel}
              </p>
              <nav className="grid grid-cols-2 gap-2 text-xs font-semibold" aria-label={exploreLabel}>
                {exploreItems.map((item) => {
                  const active = isActivePath(currentPath, item.href);

                  return (
                    <Link
                      className={
                        active
                          ? "rounded-xl bg-[#0c1117] px-3 py-2.5 text-center text-white shadow-xs"
                          : "rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-center text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0c1117]"
                      }
                      href={`/${locale}${item.href}`}
                      key={item.href}
                      onClick={() => setIsOpen(false)}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          ) : null}

          <nav
            className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs"
            aria-label={locale === "ja" ? "補助ナビゲーション" : locale === "zh" ? "辅助导航" : locale === "zh-Hant" ? "輔助導覽" : locale === "ko" ? "보조 메뉴" : "Secondary"}
          >
            {secondaryItems.map((item) => {
              const active = isActivePath(currentPath, item.href);

              return (
                <Link
                  className={
                    active
                      ? "rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white"
                      : "rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-600 transition hover:bg-slate-50 hover:text-[#0c1117]"
                  }
                  href={`/${locale}${item.href}`}
                  key={item.href}
                  onClick={() => setIsOpen(false)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
