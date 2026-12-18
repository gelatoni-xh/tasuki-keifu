import { getDictionary, type Locale } from "@/lib/i18n";
import { getCachedValue } from "@/lib/server-cache";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const FONT_FAMILY_BY_LOCALE: Record<Locale, string> = {
  ja: "Noto Sans JP",
  zh: "Noto Sans SC",
  "zh-Hant": "Noto Sans TC",
  ko: "Noto Sans KR",
  en: "Noto Sans JP",
};

const FONT_CACHE_TTL_MS = 1000 * 60 * 60 * 24;

export type OgFontOption = {
  name: string;
  data: ArrayBuffer;
  style: "normal";
  weight: 700;
};

export async function loadOgFonts(locale: Locale, text: string): Promise<OgFontOption[]> {
  const family = FONT_FAMILY_BY_LOCALE[locale];
  const dictionary = getDictionary(locale);
  const fixedCopy = Object.values(dictionary.social).join("") + dictionary.common.gridName;
  const uniqueChars = Array.from(
    new Set(`${text}${fixedCopy}襷の系譜ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789:.-—/·|()#`.split("")),
  )
    .sort()
    .join("");
  const cacheKey = `og-font:${family}:${uniqueChars}`;

  try {
    const data = await getCachedValue<ArrayBuffer | null>(cacheKey, FONT_CACHE_TTL_MS, async () => {
      const cssUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@700&text=${encodeURIComponent(uniqueChars)}`;
      const cssRes = await fetch(cssUrl, {
        headers: {
          // Legacy Safari UA makes Google Fonts serve truetype (.ttf) instead of woff2 (required by Satori)
          "User-Agent":
            "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!cssRes.ok) return null;
      const css = await cssRes.text();
      const match = css.match(/src:\s*url\((https:[^)]+)\)\s*format\(['"](?:truetype|opentype|woff)['"]\)/);
      if (!match) return null;
      const fontRes = await fetch(match[1], { signal: AbortSignal.timeout(8000) });
      if (!fontRes.ok) return null;
      return fontRes.arrayBuffer();
    });

    if (!data) return [];
    return [
      {
        name: "TasukiSans",
        data,
        style: "normal",
        weight: 700,
      },
    ];
  } catch {
    return [];
  }
}

export function buildOgOptions(fonts: OgFontOption[]) {
  return fonts.length > 0 ? { ...OG_SIZE, fonts } : { ...OG_SIZE };
}

export function getOgBrandSubtitle(locale: Locale): string {
  switch (locale) {
    case "zh":
      return "日本驿传与长跑系谱数据库 · tasukikeifu.com";
    case "zh-Hant":
      return "日本驛傳與長跑系譜資料庫 · tasukikeifu.com";
    case "ko":
      return "일본 역전・장거리 육상 데이터베이스 · tasukikeifu.com";
    case "en":
      return "Japanese Ekiden Genealogy Database · tasukikeifu.com";
    default:
      return "高校・大学・実業団をつなぐ駅伝データベース · tasukikeifu.com";
  }
}
