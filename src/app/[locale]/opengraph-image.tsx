import { ImageResponse } from "next/og";
import { isLocale, type Locale } from "@/lib/i18n";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import { prisma } from "@/lib/prisma";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

const HOME_OG_COPY: Record<Locale, { headline: string; badge: string; stats: [string, string, string] }> = {
  ja: {
    headline: "高校・大学・実業団をつなぐ駅伝系譜データベース",
    badge: "EKIDEN GENEALOGY ARCHIVE",
    stats: ["収録選手", "所属組織", "レース結果"],
  },
  zh: {
    headline: "连接高中・大学・实业团的日本驿传系谱数据库",
    badge: "EKIDEN GENEALOGY ARCHIVE",
    stats: ["收录选手", "所属组织", "比赛成绩"],
  },
  "zh-Hant": {
    headline: "連結高中・大學・實業團的日本驛傳系譜資料庫",
    badge: "EKIDEN GENEALOGY ARCHIVE",
    stats: ["收錄選手", "所屬組織", "比賽成績"],
  },
  ko: {
    headline: "고교・대학・실업단을 잇는 일본 역전 계보 데이터베이스",
    badge: "EKIDEN GENEALOGY ARCHIVE",
    stats: ["수록 선수", "소속 조직", "경기 기록"],
  },
  en: {
    headline: "Japanese Ekiden Genealogy: High School to University to Corporate",
    badge: "EKIDEN GENEALOGY ARCHIVE",
    stats: ["Athletes", "Organizations", "Race Results"],
  },
};

export default async function HomeOgImage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";
  const copy = HOME_OG_COPY[locale];

  const [peopleCount, orgCount, resultCount] = await Promise.all([
    prisma.person.count(),
    prisma.organization.count(),
    prisma.raceResult.count(),
  ]);

  const statValues = [
    peopleCount.toLocaleString("en-US"),
    orgCount.toLocaleString("en-US"),
    resultCount.toLocaleString("en-US"),
  ];
  const subtitle = getOgBrandSubtitle(locale);
  const allText = `${copy.headline}${copy.badge}${copy.stats.join("")}${statValues.join("")}${subtitle}`;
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
          backgroundColor: "#f7f8fa",
          color: "#0c1117",
          fontFamily: fonts.length > 0 ? "TasukiSans, sans-serif" : "sans-serif",
          borderTop: "16px solid #0c1117",
          padding: "48px 60px 42px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 12, height: 34, backgroundColor: "#0c1117", transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 32, fontWeight: 700 }}>襷の系譜</span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: "#0c1117",
              color: "#ffffff",
              fontSize: 16,
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            {copy.badge}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ fontSize: 54, fontWeight: 700, lineHeight: 1.2 }}>{copy.headline}</div>
          <div style={{ display: "flex", gap: 20 }}>
            {copy.stats.map((label, idx) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e1",
                  borderRadius: 14,
                  padding: "16px 28px",
                  minWidth: 220,
                }}
              >
                <span style={{ fontSize: 16, color: "#64748b" }}>{label}</span>
                <span style={{ fontSize: 38, fontWeight: 700, color: "#0c1117", marginTop: 4 }}>
                  {statValues[idx]}
                </span>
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
          <span>TASUKI KEIFU</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
