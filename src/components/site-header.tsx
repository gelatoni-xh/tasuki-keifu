import Link from "@/components/app-link";
import { cookies } from "next/headers";
import { Search } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { MobileSiteNav } from "@/components/mobile-site-nav";
import type { Locale } from "@/lib/i18n";
import { getDictionary, locales } from "@/lib/i18n";
import { getStaticPageCopy } from "@/lib/static-pages";
import { OBSERVABILITY_COOKIE, verifySessionToken } from "@/lib/observability-auth";

type SiteHeaderProps = {
  locale: Locale;
  path: string;
};

function normalizeLanguageSwitchPath(path: string) {
  if (!path) {
    return "";
  }

  const localePrefixPattern = new RegExp(`^/(${locales.join("|")})(?=/|$)`);

  return path.replace(localePrefixPattern, "");
}

function isActivePath(path: string, href: string) {
  if (!path) {
    return href === "";
  }

  return path === href || path.startsWith(`${href}/`) || path.startsWith(`${href}?`);
}

export async function SiteHeader({ locale, path }: SiteHeaderProps) {
  const dictionary = getDictionary(locale);
  const cookieStore = await cookies();
  const isSignedIn = verifySessionToken(cookieStore.get(OBSERVABILITY_COOKIE)?.value);
  const staticPageCopy = getStaticPageCopy(locale);
  const normalizedPath = normalizeLanguageSwitchPath(path);
  const localeOptions = locales.map((targetLocale) => ({
    value: targetLocale,
    label: dictionary.language[targetLocale],
    href: `/${targetLocale}${normalizedPath}`,
  }));
  const navigationItems = [
    {
      href: "/players",
      label: dictionary.nav.players,
    },
    {
      href: "/competitions",
      label: dictionary.nav.competitions,
    },
    {
      href: "/organizations",
      label: dictionary.nav.organizations,
    },
    {
      href: "/relations-lab",
      label: dictionary.relationsLab.title,
    },
    {
      href: "/play/grid",
      label:
        locale === "en"
          ? "Tasuki Grid"
          : locale === "ko"
            ? "타스키 그리드"
            : "襷グリッド",
    },
  ];
  const secondaryNavigationItems = [
    {
      href: "/support",
      label: staticPageCopy.labels.support,
    },
    { href: "/observability", label: dictionary.nav.observability },
    ...(!isSignedIn ? [{ href: `/login?next=/${locale}/observability`, label: dictionary.nav.login }] : []),
  ];

  return (
    <>
      <MobileSiteNav
        locale={locale}
        siteLabel={dictionary.site.label}
        siteName={dictionary.site.name}
        searchPlaceholder={dictionary.common.homeSearchPlaceholder}
        currentPath={normalizedPath}
        localeOptions={localeOptions}
        primaryItems={navigationItems}
        secondaryItems={secondaryNavigationItems}
      />

      <header className="sticky top-0 z-40 hidden border-b border-slate-200/80 bg-white/92 text-[#0c1117] backdrop-blur-md lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-3">
          <div className="flex items-center gap-8">
            <Link href={`/${locale}`} className="group flex items-center gap-3">
              <BrandMark className="h-8 w-8 shrink-0 transition-transform group-hover:scale-105" />
              <div>
                <p className="font-mono text-[0.62rem] font-bold uppercase tracking-[0.22em] text-slate-400">
                  {dictionary.site.label}
                </p>
                <span className="block text-[1.05rem] font-extrabold tracking-tight text-[#0c1117]">
                  {dictionary.site.name}
                </span>
              </div>
            </Link>

            <nav className="flex items-center gap-1" aria-label="Primary">
              {navigationItems.map((item) => {
                const active = isActivePath(normalizedPath, item.href);

                return (
                  <Link
                    className={
                      active
                        ? "whitespace-nowrap rounded-full bg-[#0c1117] px-3.5 py-1.5 text-sm font-semibold text-white shadow-xs"
                        : "whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#0c1117]"
                    }
                    href={`/${locale}${item.href}`}
                    key={item.href}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <form
              action={`/${locale}/players`}
              className="flex w-40 items-center gap-2 rounded-full border border-slate-200 bg-slate-50/90 px-3 py-1.5 transition focus-within:w-52 focus-within:border-[#0c1117] focus-within:bg-white xl:w-52 xl:focus-within:w-60"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <input
                type="search"
                name="q"
                placeholder={dictionary.common.search}
                aria-label={dictionary.common.search}
                className="min-w-0 flex-1 bg-transparent text-xs text-[#0c1117] outline-none placeholder:text-slate-400"
              />
            </form>

            <nav className="flex items-center gap-1 border-l border-slate-200 pl-2.5" aria-label="Secondary">
              {secondaryNavigationItems.map((item) => {
                const active = isActivePath(normalizedPath, item.href);

                return (
                  <Link
                    className={
                      active
                        ? "whitespace-nowrap rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-[#0c1117]"
                        : "whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-[#0c1117]"
                    }
                    href={`/${locale}${item.href}`}
                    key={item.href}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <LocaleSwitcher
              ariaLabel="Language"
              className="shrink-0"
              currentLocale={locale}
              options={localeOptions}
              variant="topbar"
            />
          </div>
        </div>
      </header>
    </>
  );
}
