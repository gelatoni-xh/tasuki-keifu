import { ImageResponse } from "next/og";
import { getDictionary, isLocale } from "@/lib/i18n";
import { localizePersonName } from "@/lib/entity-localization";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import { getRankingsIndexData } from "@/lib/seo-hubs";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function RankingsIndexOgImage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";

  const { pbRankings } = await getRankingsIndexData();

  const title =
    locale === "zh"
      ? "历代纪录排行榜汇总"
      : locale === "zh-Hant"
        ? "歷代紀錄排行榜彙整"
        : locale === "ko"
          ? "역대 기록 랭킹 모음"
          : locale === "en"
            ? "All-Time Rankings Index"
            : "歴代記録ランキング一覧";

  const subline =
    locale === "zh"
      ? "日本男子 PB TOP 50 · 箱根驿传 1–10 区区间纪录 TOP 10"
      : locale === "zh-Hant"
        ? "日本男子 PB TOP 50 · 箱根驛傳 1–10 區區間紀錄 TOP 10"
        : locale === "ko"
          ? "일본 남자 PB TOP 50 · 하코네 역전 1–10구 역대 기록"
          : locale === "en"
            ? "Japan Men's PB TOP 50 · Hakone Ekiden Legs 1–10 TOP 10"
            : "日本男子PB TOP50 · 箱根駅伝 1〜10区 歴代区間記録 TOP10";

  const cards = pbRankings.map((item) => {
    const top1 = item.top3[0];
    return {
      label: item.label.toUpperCase(),
      mark: top1?.mark ?? "-",
      name: top1 ? localizePersonName(top1.person, locale) : "-",
    };
  });

  const subtitle = getOgBrandSubtitle(locale);
  const allText = `${title}${subline}${cards.map((c) => `${c.label}${c.mark}${c.name}`).join("")}${subtitle}`;
  const fonts = await loadOgFonts(locale, allText);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0c1117",
          color: "#ffffff",
          fontFamily: fonts.length > 0 ? "TasukiSans, sans-serif" : "sans-serif",
          borderTop: "14px solid #0c1117",
          padding: "46px 56px 40px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 28, backgroundColor: "#ffffff", transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 26, fontWeight: 700 }}>{getDictionary(locale).social.siteName}</span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: "#334155",
              fontSize: 19,
              fontWeight: 700,
            }}
          >
            ALL-TIME RECORDS
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 54, fontWeight: 700, lineHeight: 1.15 }}>{title}</div>
          <div style={{ fontSize: 24, color: "#cbd5e1" }}>{subline}</div>
          <div style={{ display: "flex", gap: 18, marginTop: 12 }}>
            {cards.map((card) => (
              <div
                key={card.label}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  padding: "20px 22px",
                  borderRadius: 16,
                  backgroundColor: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.12)",
                }}
              >
                <span style={{ fontSize: 18, color: "#94a3b8", fontWeight: 700 }}>{card.label} #1</span>
                <span style={{ fontSize: 36, fontWeight: 700, color: "#fbbf24" }}>{card.mark}</span>
                <span style={{ fontSize: 22, fontWeight: 700, color: "#f8fafc" }}>{card.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", color: "#94a3b8", fontSize: 19 }}>
          <span>{subtitle}</span>
          <span>{getDictionary(locale).social.verifiedRecords}</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
