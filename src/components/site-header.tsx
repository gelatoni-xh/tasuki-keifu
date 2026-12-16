import Link from "@/components/app-link";
import { cookies } from "next/headers";
import { Search } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { MobileSiteNav } from "@/components/mobile-site-nav";
import type { Locale } from "@/lib/i18n";
import { getDictionary, locales } from "@/lib/i18n";
import { ENABLE_SUPPORT_PAGE, getStaticPageCopy } from "@/lib/static-pages";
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
  const rankingsLabel =
    locale === "zh"
      ? "历代榜单"
      : locale === "zh-Hant"
        ? "歷代榜單"
        : locale === "ko"
          ? "역대 기록"
          : locale === "en"
            ? "Rankings"
            : "歴代記録";

  const exploreMenuLabel =
    locale === "zh"
      ? "专题与玩法"
      : locale === "zh-Hant"
        ? "專題與玩法"
        : locale === "ko"
          ? "특집·도구"
          : locale === "en"
            ? "Explore"
            : "特集・ラボ";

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
      href: "/rankings",
      label: rankingsLabel,
    },
  ];

  const featuredBarLabel =
    locale === "zh"
      ? "2027 专题"
      : locale === "zh-Hant"
        ? "2027 專題"
        : locale === "ko"
          ? "2027 특집"
          : locale === "en"
            ? "2027 FEATURED"
            : "2027 特集";

  const exploreItems: Array<{
    href: string;
    label: string;
    shortLabel: string;
    badge?: string;
    tone: "hakone" | "newyear" | "grid" | "neutral";
  }> = [
    {
      href: "/hubs/hakone-2027",
      label:
        locale === "zh"
          ? "第103届箱根驿传 2027"
          : locale === "zh-Hant"
            ? "第103屆箱根驛傳 2027"
            : locale === "ko"
              ? "제103회 하코네 역전 2027"
              : locale === "en"
                ? "103rd Hakone Ekiden 2027"
                : "第103回箱根駅伝 2027",
      shortLabel:
        locale === "zh"
          ? "箱根驿传 2027"
          : locale === "zh-Hant"
            ? "箱根驛傳 2027"
            : locale === "ko"
              ? "하코네 2027"
              : locale === "en"
                ? "Hakone 2027"
                : "箱根駅伝 2027",
      badge: locale === "en" ? "JAN 2–3" : "1/2–3",
      tone: "hakone",
    },
    {
      href: "/hubs/new-year-ekiden-2027",
      label:
        locale === "zh"
          ? "第71届新年驿传 2027"
          : locale === "zh-Hant"
            ? "第71屆新年驛傳 2027"
            : locale === "ko"
              ? "제71회 뉴이어 역전 2027"
              : locale === "en"
                ? "71st New Year Ekiden 2027"
                : "第71回ニューイヤー駅伝 2027",
      shortLabel:
        locale === "zh"
          ? "新年驿传 2027"
          : locale === "zh-Hant"
            ? "新年驛傳 2027"
            : locale === "ko"
              ? "뉴이어 2027"
              : locale === "en"
                ? "New Year 2027"
                : "ニューイヤー 2027",
      badge:
        locale === "zh" || locale === "zh-Hant"
          ? "元旦"
          : locale === "ko"
            ? "1월 1일"
            : locale === "en"
              ? "JAN 1"
              : "元日",
      tone: "newyear",
    },
    {
      href: "/play/grid",
      label:
        locale === "en"
          ? "Tasuki Grid"
          : locale === "ko"
            ? "타스키 그리드"
            : "襷グリッド",
      shortLabel:
        locale === "en"
          ? "Tasuki Grid"
          : locale === "ko"
            ? "타스키 그리드"
            : "襷グリッド",
      badge: "3×3",
      tone: "grid",
    },
    {
      href: "/relations-lab",
      label: dictionary.relationsLab.title,
      shortLabel: dictionary.relationsLab.title,
      tone: "neutral",
    },
    {
      href: "/compare/aoyama-gakuin-university-vs-komazawa-university",
      label:
        locale === "zh"
          ? "强校 1v1 对比"
          : locale === "zh-Hant"
            ? "強校 1v1 對比"
            : locale === "ko"
              ? "강호 대학 1대1 비교"
              : locale === "en"
                ? "Head-to-Head Compare"
                : "強校 1対1 比較",
      shortLabel:
        locale === "zh"
          ? "强校 1v1"
          : locale === "zh-Hant"
            ? "強校 1v1"
            : locale === "ko"
              ? "1대1 비교"
              : locale === "en"
                ? "1v1 Compare"
                : "強校 1対1",
      tone: "neutral",
    },
  ];
  const secondaryNavigationItems = [
    ...(ENABLE_SUPPORT_PAGE
      ? [
          {
            href: "/support",
            label: staticPageCopy.labels.support,
          },
        ]
      : []),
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
        exploreLabel={exploreMenuLabel}
        exploreItems={exploreItems.map(({ href, label }) => ({ href, label }))}
        secondaryItems={secondaryNavigationItems}
      />

      {/* Mobile featured quick-access strip for SEO landing visitors */}
      <nav
        aria-label={featuredBarLabel}
        className="border-b border-slate-200/80 bg-slate-50/95 px-4 py-2 lg:hidden"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            {featuredBarLabel}
          </span>
          {exploreItems.slice(0, 3).map((item) => {
            const active = isActivePath(normalizedPath, item.href);
            const pillClass =
              item.tone === "hakone"
                ? active
                  ? "border-emerald-900 bg-emerald-900 text-white"
                  : "border-emerald-200/90 bg-emerald-50/90 text-emerald-950"
                : item.tone === "newyear"
                  ? active
                    ? "border-rose-900 bg-rose-900 text-white"
                    : "border-rose-200/90 bg-rose-50/90 text-rose-950"
                  : "border-[#0c1117] bg-[#0c1117] text-white";
            return (
              <Link
                key={item.href}
                href={`/${locale}${item.href}`}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-bold transition ${pillClass}`}
              >
                <span>{item.shortLabel}</span>
                {item.badge ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${
                      item.tone === "grid" || active
                        ? "bg-white/15 text-emerald-300"
                        : item.tone === "hakone"
                          ? "bg-emerald-900/10 text-emerald-800"
                          : "bg-rose-900/10 text-rose-800"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>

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

        {/* Desktop 2nd-row featured sub-bar visible on every page (incl. SEO landing pages) */}
        <div className="border-t border-slate-200/70 bg-slate-50/90">
          <nav
            aria-label={featuredBarLabel}
            className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-6 py-2"
          >
            <span className="mr-1 shrink-0 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              {featuredBarLabel}
            </span>
            {exploreItems.map((item) => {
              const active = isActivePath(normalizedPath, item.href);
              const pillClass =
                item.tone === "hakone"
                  ? active
                    ? "border-emerald-900 bg-emerald-900 text-white shadow-xs"
                    : "border-emerald-200/90 bg-emerald-50/80 text-emerald-950 hover:border-emerald-400 hover:bg-emerald-50"
                  : item.tone === "newyear"
                    ? active
                      ? "border-rose-900 bg-rose-900 text-white shadow-xs"
                      : "border-rose-200/90 bg-rose-50/80 text-rose-950 hover:border-rose-400 hover:bg-rose-50"
                    : item.tone === "grid"
                      ? active
                        ? "border-[#0c1117] bg-[#0c1117] text-white shadow-xs ring-2 ring-emerald-400/50"
                        : "border-[#0c1117] bg-[#0c1117] text-white hover:bg-slate-800"
                      : active
                        ? "border-[#0c1117] bg-[#0c1117] text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:text-[#0c1117]";

              const dotClass =
                item.tone === "hakone"
                  ? active
                    ? "bg-emerald-300"
                    : "bg-emerald-600"
                  : item.tone === "newyear"
                    ? active
                      ? "bg-rose-300"
                      : "bg-rose-600"
                    : null;

              const badgeClass =
                item.tone === "grid"
                  ? "bg-emerald-400/20 text-emerald-300"
                  : active
                    ? "bg-white/15 text-white"
                    : item.tone === "hakone"
                      ? "bg-emerald-900/10 text-emerald-800"
                      : item.tone === "newyear"
                        ? "bg-rose-900/10 text-rose-800"
                        : "bg-slate-100 text-slate-600";

              return (
                <Link
                  key={item.href}
                  href={`/${locale}${item.href}`}
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold transition ${pillClass}`}
                >
                  {dotClass ? <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" /> : null}
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${badgeClass}`}>
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
    </>
  );
}
