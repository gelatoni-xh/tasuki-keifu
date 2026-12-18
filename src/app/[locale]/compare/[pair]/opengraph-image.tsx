import { ImageResponse } from "next/og";
import { getDictionary, isLocale } from "@/lib/i18n";
import { localizeOrganizationName } from "@/lib/entity-localization";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import { getOrganizationCompareData, parseComparePair } from "@/lib/seo-hubs";
import { getTasukiTheme } from "@/lib/tasuki-colors";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function CompareOgImage({
  params,
}: {
  params: Promise<{ locale: string; pair: string }>;
}) {
  const { locale: rawLocale, pair } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";
  const parsed = parseComparePair(pair);
  const data = parsed ? await getOrganizationCompareData(parsed.leftSlug, parsed.rightSlug) : null;

  const leftName = data ? localizeOrganizationName(data.left, locale) : getDictionary(locale).social.teamA;
  const rightName = data ? localizeOrganizationName(data.right, locale) : getDictionary(locale).social.teamB;
  const leftTheme = data ? getTasukiTheme(data.left.nameJa, data.left.type) : { primary: "#006837", secondary: "#22a06b", onPrimary: "#ffffff", tint: "#ecfdf5" };
  const rightTheme = data ? getTasukiTheme(data.right.nameJa, data.right.type) : { primary: "#5b21b6", secondary: "#9333ea", onPrimary: "#ffffff", tint: "#f5f3ff" };
  const leftWins = data?.leftWins ?? 0;
  const rightWins = data?.rightWins ?? 0;
  const meetings = data?.sharedMeetings.length ?? 0;

  const badge =
    locale === "zh"
      ? `同场大赛直接交锋 (${meetings}场)`
      : locale === "zh-Hant"
        ? `同場大賽直接交鋒 (${meetings}場)`
        : locale === "ko"
          ? `역대 직접 맞대결 (${meetings}대회)`
          : locale === "en"
            ? `HEAD-TO-HEAD EKIDEN (${meetings} MEETINGS)`
            : `駅伝 直接対決データ (${meetings}大会)`;

  const subtitle = getOgBrandSubtitle(locale);
  const fonts = await loadOgFonts(locale, `${leftName}${rightName}${badge}${subtitle}`);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#0c1117",
          color: "#ffffff",
          fontFamily: fonts.length > 0 ? "TasukiSans, sans-serif" : "sans-serif",
          position: "relative",
        }}
      >
        {/* Top dual tasuki bar */}
        <div style={{ display: "flex", width: "100%", height: 14 }}>
          <div style={{ flex: 1, backgroundColor: leftTheme.primary }} />
          <div style={{ flex: 1, backgroundColor: rightTheme.primary }} />
        </div>

        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "32px 52px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 28, backgroundColor: "#0c1117", transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.04em" }}>{getDictionary(locale).social.siteName}</span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.1)",
              fontSize: 20,
              color: "#e2e8f0",
            }}
          >
            {badge}
          </div>
        </div>

        {/* Main split rivalry stage */}
        <div style={{ display: "flex", flex: 1, alignItems: "center", padding: "12px 52px", gap: 28 }}>
          <div
            style={{
              flex: 1,
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: leftTheme.primary,
              color: leftTheme.onPrimary,
              borderRadius: 20,
              padding: "28px 24px",
              textAlign: "center",
            }}
          >
            <div style={{ display: "flex", fontSize: 96, fontWeight: 700, lineHeight: 1 }}>{leftWins}</div>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 700, marginTop: 18, lineHeight: 1.25 }}>{leftName}</div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: 90,
            }}
          >
            <div
              style={{
                width: 76,
                height: 76,
                borderRadius: 999,
                backgroundColor: "#f7f8fa",
                color: "#0c1117",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 28,
                fontWeight: 700,
              }}
            >
              VS
            </div>
          </div>

          <div
            style={{
              flex: 1,
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: rightTheme.primary,
              color: rightTheme.onPrimary,
              borderRadius: 20,
              padding: "28px 24px",
              textAlign: "center",
            }}
          >
            <div style={{ display: "flex", fontSize: 96, fontWeight: 700, lineHeight: 1 }}>{rightWins}</div>
            <div style={{ display: "flex", fontSize: 34, fontWeight: 700, marginTop: 18, lineHeight: 1.25 }}>{rightName}</div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 52px 30px", color: "#94a3b8", fontSize: 19 }}>
          <span>{subtitle}</span>
          <span>{getDictionary(locale).social.hakoneTag}</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
