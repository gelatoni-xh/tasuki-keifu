import { localizeJapanPrefecture } from "@/lib/japan-prefectures";
import { ImageResponse } from "next/og";
import { getOrganizationEkiden2027Spotlight, type OrganizationEkiden2027Section } from "@/lib/ekiden-2027-spotlight";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import { localizeOrganizationName } from "@/lib/entity-localization";
import { formatOrganizationType } from "@/lib/format";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import { prisma } from "@/lib/prisma";
import { getTasukiTheme } from "@/lib/tasuki-colors";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

function formatOgSpotlightBadge(section: OrganizationEkiden2027Section, locale: Locale): string {
  const isHakone = section.edition === "hakone-2027";
  const prefix =
    locale === "zh"
      ? isHakone
        ? "第103届箱根"
        : "第71届新年驿传"
      : locale === "zh-Hant"
        ? isHakone
          ? "第103屆箱根"
          : "第71屆新年驛傳"
        : locale === "ko"
          ? isHakone
            ? "제103회 하코네"
            : "제71회 뉴이어"
          : locale === "en"
            ? isHakone
              ? "103rd Hakone"
              : "71st New Year"
            : isHakone
              ? "第103回箱根"
              : "第71回ニューイヤー";

  if (section.starterCount > 0 || section.reserveCount > 0) {
    if (locale === "en") {
      return `${prefix}: ${section.totalCount} (${section.starterCount} legs / ${section.reserveCount} res)`;
    }
    if (locale === "ko") {
      return `${prefix} ${section.totalCount}명 (구간${section.starterCount}・후보${section.reserveCount})`;
    }
    if (locale === "zh") {
      return `${prefix} ${section.totalCount}人（正选${section.starterCount}・替补${section.reserveCount}）`;
    }
    if (locale === "zh-Hant") {
      return `${prefix} ${section.totalCount}人（正選${section.starterCount}・候補${section.reserveCount}）`;
    }
    return `${prefix} ${section.totalCount}名（区間${section.starterCount}・補欠${section.reserveCount}）`;
  }
  return locale === "en"
    ? `${prefix}: ${section.totalCount} entered`
    : `${prefix} ${section.totalCount}${locale === "zh" || locale === "zh-Hant" ? "人入围" : locale === "ko" ? "명 엔트리" : "名エントリー"}`;
}

export default async function OrganizationOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";

  const [org, spotlight] = await Promise.all([
    prisma.organization.findUnique({
      where: { slug },
      include: {
        _count: {
          select: {
            memberships: true,
            teamCompetitionResults: true,
          },
        },
      },
    }),
    getOrganizationEkiden2027Spotlight(slug),
  ]);

  const name = org ? localizeOrganizationName(org, locale) : "Organization";
  const typeLabel = org ? formatOrganizationType(org.type, locale) : "";
  const theme = org
    ? getTasukiTheme(org.nameJa, org.type)
    : { primary: "#0c1117", secondary: "#334155", onPrimary: "#ffffff", tint: "#f7f8fa" };

  const memberLabel =
    locale === "zh" ? "收录选手" : locale === "zh-Hant" ? "收錄選手" : locale === "ko" ? "수록 선수" : locale === "en" ? "Athletes" : "在籍人物";
  const ekidenLabel =
    locale === "zh" ? "驿传战绩" : locale === "zh-Hant" ? "驛傳戰績" : locale === "ko" ? "역전 성적" : locale === "en" ? "Ekiden Results" : "駅伝成績";

  const memberCount = String(org?._count.memberships ?? 0);
  const ekidenCount = String(org?._count.teamCompetitionResults ?? 0);
  const subtitle = getOgBrandSubtitle(locale);
  const prefecture = localizeJapanPrefecture(org?.prefecture, locale);
  const spotlightBadges = (spotlight?.sections ?? [])
    .slice(0, 2)
    .map((sec) => formatOgSpotlightBadge(sec, locale));
  const allText = `${name}${org?.nameJa ?? ""}${typeLabel}${prefecture}${memberLabel}${ekidenLabel}${memberCount}${ekidenCount}${spotlightBadges.join("")}${subtitle}`;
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
          borderLeft: `24px solid ${theme.primary}`,
          padding: "46px 60px 40px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 28, backgroundColor: theme.primary, transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 26, fontWeight: 700 }}>{getDictionary(locale).social.siteName}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {prefecture ? (
              <div
                style={{
                  display: "flex",
                  padding: "7px 16px",
                  borderRadius: 999,
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e1",
                  color: "#475569",
                  fontSize: 18,
                  fontWeight: 700,
                }}
              >
                {prefecture}
              </div>
            ) : null}
            {typeLabel ? (
              <div
                style={{
                  display: "flex",
                  padding: "8px 20px",
                  borderRadius: 999,
                  backgroundColor: theme.primary,
                  color: theme.onPrimary,
                  fontSize: 20,
                  fontWeight: 700,
                }}
              >
                {typeLabel}
              </div>
            ) : null}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.15 }}>{name}</div>
          {spotlightBadges.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {spotlightBadges.map((badge) => (
                <div
                  key={badge}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "9px 20px",
                    borderRadius: 999,
                    backgroundColor: "#0c1117",
                    color: "#ffffff",
                    fontSize: 21,
                    fontWeight: 700,
                  }}
                >
                  <div style={{ width: 8, height: 8, borderRadius: 999, backgroundColor: "#38bdf8" }} />
                  <span>{badge}</span>
                </div>
              ))}
            </div>
          ) : null}
          <div style={{ display: "flex", gap: 18 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                borderRadius: 14,
                padding: "14px 26px",
                minWidth: 210,
              }}
            >
              <span style={{ fontSize: 16, color: "#64748b" }}>{memberLabel}</span>
              <span style={{ fontSize: 38, fontWeight: 700, color: "#0c1117", marginTop: 4 }}>{memberCount}</span>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                backgroundColor: "#ffffff",
                border: "1px solid #cbd5e1",
                borderRadius: 14,
                padding: "14px 26px",
                minWidth: 210,
              }}
            >
              <span style={{ fontSize: 16, color: "#64748b" }}>{ekidenLabel}</span>
              <span style={{ fontSize: 38, fontWeight: 700, color: "#0c1117", marginTop: 4 }}>{ekidenCount}</span>
            </div>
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
          <span>{getDictionary(locale).social.teamArchive}</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
