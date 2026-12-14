import { ImageResponse } from "next/og";
import { isLocale } from "@/lib/i18n";
import { localizeOrganizationName } from "@/lib/entity-localization";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import { getHakone2027HubData, getHighSchoolEkiden2026HubData, isSeoHubSlug } from "@/lib/seo-hubs";
import { getTasukiTheme } from "@/lib/tasuki-colors";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function HubOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";

  let dateBadge = "2027.01.02–03";
  let title = "第103回箱根駅伝 2027";
  let subline = "シード10校・予選会通過校・歴代区間記録";
  let pills: Array<{ name: string; color: string }> = [];

  if (isSeoHubSlug(slug) && slug === "hakone-2027") {
    const data = await getHakone2027HubData();
    dateBadge = "2027.01.02 – 03";
    title =
      locale === "zh"
        ? "第103届箱根驿传 2027 专题"
        : locale === "zh-Hant"
          ? "第103屆箱根驛傳 2027 專題"
          : locale === "ko"
            ? "제103회 하코네 역전 2027 특집"
            : locale === "en"
              ? "103rd Hakone Ekiden 2027 Hub"
              : "第103回箱根駅伝 2027 データハブ";
    subline =
      locale === "zh"
        ? "种子10校 · 预选赛晋级校 · 1–10区历代纪录"
        : locale === "zh-Hant"
          ? "種子10校 · 預選賽晉級校 · 1–10區歷代紀錄"
          : locale === "ko"
            ? "시드 10개 대학 · 예선전 통과교 · 1–10구 역대 기록"
            : locale === "en"
              ? "Seeded Top 10 · Qualifier Advancers · Leg 1–10 Records"
              : "シード10校 · 第103回予選会通過校 · 1〜10区歴代記録";
    pills = data.seededTeams.slice(0, 5).map((row) => ({
      name: `${row.finalRank}. ${localizeOrganizationName(row.organization, locale)}`,
      color: getTasukiTheme(row.organization.nameJa, row.organization.type).primary,
    }));
  } else if (isSeoHubSlug(slug) && slug === "high-school-ekiden-2026") {
    const data = await getHighSchoolEkiden2026HubData();
    dateBadge = "2026.12.20 · KYOTO";
    title =
      locale === "zh"
        ? "全国高中驿传 2026（都大路）"
        : locale === "zh-Hant"
          ? "全國高中驛傳 2026（都大路）"
          : locale === "ko"
            ? "전국 고교 역전 2026 특집"
            : locale === "en"
              ? "National High School Ekiden 2026"
              : "全国高校駅伝 2026（都大路）特集";
    subline =
      locale === "zh"
        ? "2019–2025 历届冠军 · 强校综合榜 · 出身系谱"
        : locale === "zh-Hant"
          ? "2019–2025 歷屆冠軍 · 強校綜合榜 · 出身系譜"
          : locale === "ko"
            ? "2019–2025 역대 우승교 · 강호 고교 랭킹"
            : locale === "en"
              ? "2019–2025 Champions · Powerhouse Schools Archive"
              : "2019〜2025 歴代優勝校 · 強豪校総合ランキング";
    pills = data.topSchools.slice(0, 5).map((row, idx) => ({
      name: `${idx + 1}. ${localizeOrganizationName(row.organization, locale)}`,
      color: getTasukiTheme(row.organization.nameJa, row.organization.type).primary,
    }));
  }

  const subtitle = getOgBrandSubtitle(locale);
  const allText = `${dateBadge}${title}${subline}${pills.map((p) => p.name).join("")}${subtitle}`;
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
          borderTop: "14px solid #0c1117",
          padding: "46px 60px 42px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 30, backgroundColor: "#0c1117", transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 28, fontWeight: 700 }}>襷の系譜</span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 20px",
              borderRadius: 999,
              backgroundColor: "#0c1117",
              color: "#ffffff",
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            {dateBadge}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.15, letterSpacing: "-0.02em" }}>{title}</div>
          <div style={{ fontSize: 26, color: "#475569", lineHeight: 1.4 }}>{subline}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12 }}>
            {pills.map((p) => (
              <div
                key={p.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 18px",
                  borderRadius: 12,
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e1",
                  fontSize: 21,
                  fontWeight: 700,
                }}
              >
                <div style={{ width: 10, height: 22, backgroundColor: p.color, transform: "skewX(-12deg)" }} />
                <span>{p.name}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #e2e8f0", paddingTop: 20, color: "#64748b", fontSize: 19 }}>
          <span>{subtitle}</span>
          <span>OFFICIAL DATA ARCHIVE</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
