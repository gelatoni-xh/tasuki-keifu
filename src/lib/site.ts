import type { Metadata } from "next";
import { locales, type Locale } from "@/lib/i18n";

const defaultSiteUrl = "https://tasukikeifu.com";
const defaultSocialImage = "/social/tasuki-card.png";

const openGraphLocaleMap: Record<Locale, string> = {
  ja: "ja_JP",
  zh: "zh_CN",
  "zh-Hant": "zh_TW",
  en: "en_US",
  ko: "ko_KR",
};

const hreflangCodeMap: Record<Locale, string> = {
  ja: "ja",
  zh: "zh-CN",
  "zh-Hant": "zh-TW",
  en: "en",
  ko: "ko",
};

export const htmlLangMap: Record<Locale, string> = {
  ja: "ja",
  zh: "zh-CN",
  "zh-Hant": "zh-TW",
  en: "en",
  ko: "ko",
};

const localizedSiteKeywords: Record<Locale, string[]> = {
  ja: ["駅伝", "駅伝データベース", "大学駅伝", "箱根駅伝", "全日本大学駅伝", "出雲駅伝", "駅伝選手", "陸上長距離"],
  zh: ["箱根驿传", "日本驿传", "驿传数据库", "大学驿传", "全日本大学驿传", "出云驿传", "全国高中驿传", "长跑选手"],
  "zh-Hant": ["箱根驛傳", "日本驛傳", "驛傳資料庫", "大學驛傳", "全日本大學驛傳", "出雲驛傳", "全國高中驛傳", "長跑選手"],
  en: ["Hakone Ekiden", "Japanese Ekiden", "Ekiden database", "Izumo Ekiden", "All-Japan University Ekiden", "Japanese distance running"],
  ko: ["하코네 역전", "일본 역전 마라톤", "역전 데이터베이스", "이즈모 역전", "전일본 대학 역전", "전국 고교 역전", "일본 장거리 육상"],
};

export const siteConfig = {
  name: "襷の系譜",
  searchName: "襷の系譜",
  alternateSiteNames: ["Tasuki Keifu", "駅伝データベース 襷の系譜", "箱根驿传数据库 襷の系譜", "하코네 역전 데이터베이스"],
  description: "高校・大学・実業団をつなぐ駅伝データベース",
  keywords: localizedSiteKeywords.ja,
  authors: [{ name: "襷の系譜" }],
  defaultLocale: "ja" as Locale,
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? defaultSiteUrl,
};

export function buildAbsoluteUrl(path = "") {
  return new URL(path || "/", siteConfig.siteUrl);
}

export function buildLocalizedPath(locale: Locale, path = "") {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  return `/${locale}${normalizedPath === "/" ? "" : normalizedPath}`;
}

export function buildLocalizedUrl(locale: Locale, path = "") {
  return buildAbsoluteUrl(buildLocalizedPath(locale, path)).toString();
}

export function buildLocaleAlternates(path = "") {
  const entries: Array<[string, string]> = locales.map((alternateLocale) => [
    hreflangCodeMap[alternateLocale],
    buildLocalizedUrl(alternateLocale, path),
  ]);
  entries.push(["x-default", buildLocalizedUrl(siteConfig.defaultLocale, path)]);
  return Object.fromEntries(entries);
}

type BuildMetadataInput = {
  title: string;
  description: string;
  path: string;
  locale: Locale;
  keywords?: string[];
  type?: "website" | "article";
  useDynamicOgImage?: boolean;
};

export function buildPageMetadata({
  title,
  description,
  path,
  locale,
  keywords = [],
  type = "website",
  useDynamicOgImage = false,
}: BuildMetadataInput): Metadata {
  return {
    title,
    description,
    keywords: Array.from(new Set([...localizedSiteKeywords[locale], ...keywords])),
    authors: siteConfig.authors,
    creator: siteConfig.name,
    publisher: siteConfig.name,
    category: "Sports",
    alternates: {
      canonical: buildLocalizedPath(locale, path),
      languages: buildLocaleAlternates(path),
    },
    openGraph: {
      type,
      locale: openGraphLocaleMap[locale],
      siteName: siteConfig.searchName,
      title,
      description,
      url: buildLocalizedPath(locale, path),
      ...(useDynamicOgImage
        ? {}
        : { images: [{ url: defaultSocialImage, width: 1200, height: 630, alt: siteConfig.searchName }] }),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(useDynamicOgImage ? {} : { images: [defaultSocialImage] }),
    },
    other: {
      dateUpdate: new Date().toISOString().slice(0, 10),
    },
  };
}

const datasetDescriptionMap: Record<Locale, string> = {
  ja: "高校・大学・実業団をつなぐ日本の駅伝・長距離陸上選手、所属履歴、PB、箱根駅伝・出雲駅伝・全日本大学駅伝・全国高校駅伝の公式成績データベース。",
  zh: "连接日本高中、大学与实业团的箱根驿传、出云驿传、全日本大学驿传与全国高中驿传选手系谱、历届官方成绩与个人最好成绩（PB）数据库。",
  "zh-Hant": "連接日本高中、大學與實業團的箱根驛傳、出雲驛傳、全日本大學驛傳與全國高中驛傳選手系譜、歷屆官方成績與個人最佳成績（PB）資料庫。",
  ko: "일본 고교·대학·실업단을 잇는 하코네 역전, 이즈모 역전, 전일본 대학 역전, 전국 고교 역전 선수 계보·공식 기록·개인 최고기록(PB) 데이터베이스.",
  en: "Structured Japanese Ekiden and long-distance running dataset linking high school, university, and corporate team athletes with official Hakone, Izumo, All-Japan University, and High School Ekiden results and personal bests.",
};

export function getSiteEntityIds() {
  const baseUrl = buildAbsoluteUrl("/").toString().replace(/\/$/, "");
  return {
    website: `${baseUrl}/#website`,
    organization: `${baseUrl}/#organization`,
    dataset: `${baseUrl}/#dataset`,
  };
}

export function buildWebsiteJsonLd(locale: Locale = siteConfig.defaultLocale) {
  const ids = getSiteEntityIds();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": ids.website,
    name: siteConfig.searchName,
    alternateName: siteConfig.alternateSiteNames,
    url: buildAbsoluteUrl("/").toString(),
    inLanguage: htmlLangMap[locale],
    publisher: {
      "@id": ids.organization,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: `${buildLocalizedUrl(locale, "/players")}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function buildOrganizationJsonLd() {
  const ids = getSiteEntityIds();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ids.organization,
    name: siteConfig.searchName,
    alternateName: siteConfig.alternateSiteNames,
    url: buildAbsoluteUrl("/").toString(),
  };
}

export function buildDatasetJsonLd(locale: Locale = siteConfig.defaultLocale) {
  const ids = getSiteEntityIds();
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    "@id": ids.dataset,
    name: `${siteConfig.searchName} (Tasuki Keifu)`,
    alternateName: siteConfig.alternateSiteNames,
    description: datasetDescriptionMap[locale],
    url: buildLocalizedUrl(locale),
    inLanguage: locales.map((l) => htmlLangMap[l]),
    keywords: localizedSiteKeywords[locale],
    creator: {
      "@id": ids.organization,
    },
    isAccessibleForFree: true,
  };
}
