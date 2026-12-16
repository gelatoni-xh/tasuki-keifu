import Link from "@/components/app-link";
import { cookies } from "next/headers";
import { Search } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { HeaderNavMenu, type HeaderDropdownItem } from "@/components/header-nav-menu";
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

  const exploreItems: HeaderDropdownItem[] = [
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
      description:
        locale === "zh"
          ? "21校完整名单・出身高校输送榜"
          : locale === "zh-Hant"
            ? "21校完整名單・出身高校輸送榜"
            : locale === "ko"
              ? "21개 대학 엔트리・출신 고교 순위"
              : locale === "en"
                ? "21-team rosters & high school pipeline"
                : "21校エントリー・出身高校ランキング",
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
      description:
        locale === "zh"
          ? "37支实业团名单・出身大学输送榜"
          : locale === "zh-Hant"
            ? "37支實業團名單・出身大學輸送榜"
            : locale === "ko"
              ? "37개 실업팀 엔트리・출신 대학 랭킹"
              : locale === "en"
                ? "37 corporate teams & university pipeline"
                : "37チームエントリー・出身大学ランキング",
      badge: "1/1",
    },
    {
      href: "/play/grid",
      label:
        locale === "en"
          ? "Tasuki Grid"
          : locale === "ko"
            ? "타스키 그리드"
            : "襷グリッド",
      description:
        locale === "zh"
          ? "每日3×3箱根驿传猜人挑战"
          : locale === "zh-Hant"
            ? "每日3×3箱根驛傳猜人挑戰"
            : locale === "ko"
              ? "매일 3×3 하코네 역전 퀴즈"
              : locale === "en"
                ? "Daily 3×3 Hakone Ekiden trivia grid"
                : "毎日更新・箱根駅伝3×3クイズ",
      badge: "3×3",
    },
    {
      href: "/relations-lab",
      label: dictionary.relationsLab.title,
      description:
        locale === "zh"
          ? "探索高中・大学・实业团选手关系网络"
          : locale === "zh-Hant"
            ? "探索高中・大學・實業團選手關係網絡"
            : locale === "ko"
              ? "고교·대학·실업단 선수 연결망 탐색"
              : locale === "en"
                ? "Explore school & corporate team connections"
                : "高校・大学・実業団のつながりを可視化",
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
      description:
        locale === "zh"
          ? "青山学院 vs 驹泽等历届箱根战绩对比"
          : locale === "zh-Hant"
            ? "青山學院 vs 駒澤等歷屆箱根戰績對比"
            : locale === "ko"
              ? "아오야마 가쿠인 vs 고마자와 등 전적 비교"
              : locale === "en"
                ? "Compare Hakone Ekiden records head-to-head"
                : "青山学院 vs 駒澤など歴代成績を比較",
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
              <HeaderNavMenu
                locale={locale}
                label={exploreMenuLabel}
                currentPath={normalizedPath}
                items={exploreItems}
              />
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
