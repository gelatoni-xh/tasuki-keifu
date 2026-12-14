import { ImageResponse } from "next/og";
import { isLocale } from "@/lib/i18n";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import { getDailyPuzzleNumber, getJstDateString } from "@/lib/tasuki-grid";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function TasukiGridOgImage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";

  const today = getJstDateString();
  const num = getDailyPuzzleNumber(today);
  const title =
    locale === "en"
      ? "Tasuki Grid — Daily 3×3 Ekiden Quiz"
      : locale === "ko"
        ? "타스키 그리드 · 3×3 역전 퀴즈"
        : locale === "zh"
          ? "襷グリッド · 每日驿传九宫格"
          : locale === "zh-Hant"
            ? "襷グリッド · 每日驛傳九宮格"
            : "襷グリッド · 駅伝3×3デイリークイズ";
  const desc =
    locale === "en"
      ? "High School × University × Corporate × PB Milestones"
      : "高校 × 大学 × 実業団 × 持ちタイムで9マスを埋めよう";
  const badge = `DAILY #${num}`;
  const subtitle = getOgBrandSubtitle(locale);
  const allText = `${title}${desc}${badge}${subtitle}`;
  const fonts = await loadOgFonts(locale, allText);

  const gridPattern = [
    ["#10b981", "#10b981", "#10b981"],
    ["#10b981", "#e2e8f0", "#10b981"],
    ["#10b981", "#10b981", "#e2e8f0"],
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#f7f8fa",
          color: "#0c1117",
          fontFamily: fonts.length > 0 ? "TasukiSans, sans-serif" : "sans-serif",
          borderTop: "16px solid #0c1117",
          padding: "46px 60px 40px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 28, backgroundColor: "#0c1117", transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 26, fontWeight: 700 }}>襷の系譜</span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 20px",
              borderRadius: 999,
              backgroundColor: "#0c1117",
              color: "#ffffff",
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            {badge}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1 }}>
            <div style={{ fontSize: 52, fontWeight: 700, lineHeight: 1.18 }}>{title}</div>
            <div style={{ fontSize: 24, color: "#475569" }}>{desc}</div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              backgroundColor: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: 20,
              padding: 20,
            }}
          >
            {gridPattern.map((row, ri) => (
              <div key={ri} style={{ display: "flex", gap: 12 }}>
                {row.map((bg, ci) => (
                  <div
                    key={ci}
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: 12,
                      backgroundColor: bg,
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #e2e8f0",
            paddingTop: 20,
            color: "#64748b",
            fontSize: 19,
          }}
        >
          <span>{subtitle}</span>
          <span>TASUKI GRID</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
