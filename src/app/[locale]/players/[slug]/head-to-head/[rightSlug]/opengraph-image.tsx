import { ImageResponse } from "next/og";
import {
  localizeOrganizationName,
  localizePersonName,
} from "@/lib/entity-localization";
import { getDictionary, isLocale, type Locale } from "@/lib/i18n";
import {
  getCurrentMembership,
  getHighSchoolMembership,
  getJuniorHighSchoolMembership,
  getUniversityMembership,
} from "@/lib/membership";
import {
  buildOgOptions,
  getOgBrandSubtitle,
  loadOgFonts,
  OG_CONTENT_TYPE,
  OG_SIZE,
} from "@/lib/og-image";
import { getPlayerHeadToHead } from "@/lib/player-relations/get-player-head-to-head";
import { headToHeadCopy } from "@/lib/player-relations/head-to-head-copy";
import { buildPersonalBestComparisons } from "@/lib/player-relations/head-to-head-helpers";
import { prisma } from "@/lib/prisma";
import { getTasukiTheme, type TasukiTheme } from "@/lib/tasuki-colors";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

const CONTRAST_FALLBACK_THEME: TasukiTheme = {
  primary: "#1e293b",
  secondary: "#475569",
  onPrimary: "#ffffff",
  tint: "#f1f5f9",
};

function resolveDistinctThemes({
  leftPrimaryOrg,
  rightPrimaryOrg,
  rightFallbackOrg,
}: {
  leftPrimaryOrg: { nameJa: string; type: import("@prisma/client").OrganizationType } | null | undefined;
  rightPrimaryOrg: { nameJa: string; type: import("@prisma/client").OrganizationType } | null | undefined;
  rightFallbackOrg: { nameJa: string; type: import("@prisma/client").OrganizationType } | null | undefined;
}): { leftTheme: TasukiTheme; rightTheme: TasukiTheme } {
  const leftTheme = getTasukiTheme(leftPrimaryOrg?.nameJa, leftPrimaryOrg?.type);
  const rightRawTheme = getTasukiTheme(rightPrimaryOrg?.nameJa, rightPrimaryOrg?.type);

  if (rightRawTheme.primary.toLowerCase() !== leftTheme.primary.toLowerCase()) {
    return { leftTheme, rightTheme: rightRawTheme };
  }

  if (rightFallbackOrg) {
    const fallbackTheme = getTasukiTheme(rightFallbackOrg.nameJa, rightFallbackOrg.type);
    if (fallbackTheme.primary.toLowerCase() !== leftTheme.primary.toLowerCase()) {
      return { leftTheme, rightTheme: fallbackTheme };
    }
  }

  return {
    leftTheme,
    rightTheme:
      leftTheme.primary.toLowerCase() === CONTRAST_FALLBACK_THEME.primary
        ? { primary: "#0f766e", secondary: "#14b8a6", onPrimary: "#ffffff", tint: "#f0fdfa" }
        : CONTRAST_FALLBACK_THEME,
  };
}

function formatOgBadge(locale: Locale, startedCount: number, yearSpan: string | null): string {
  const spanSuffix = yearSpan ? ` · ${yearSpan}` : "";
  switch (locale) {
    case "zh":
      return `直接交锋 ${startedCount} 场${spanSuffix}`;
    case "zh-Hant":
      return `直接交鋒 ${startedCount} 場${spanSuffix}`;
    case "ko":
      return `직접 맞대결 ${startedCount}경기${spanSuffix}`;
    case "en":
      return `HEAD-TO-HEAD · ${startedCount} MEETINGS${spanSuffix}`;
    default:
      return `直接対決 ${startedCount}戦${spanSuffix}`;
  }
}

function formatOgEkidenPill(locale: Locale, ekidenCount: number): string {
  switch (locale) {
    case "zh":
      return `驿传 ${ekidenCount} 场`;
    case "zh-Hant":
      return `驛傳 ${ekidenCount} 場`;
    case "ko":
      return `역전 ${ekidenCount}회`;
    case "en":
      return `Ekiden ${ekidenCount}`;
    default:
      return `駅伝 ${ekidenCount}戦`;
  }
}

function shortDisciplineLabel(discipline: string): string {
  switch (discipline) {
    case "m1500":
      return "1500m";
    case "m3000":
      return "3000m";
    case "m3000sc":
      return "3000mSC";
    case "m5000":
      return "5000m";
    case "m10000":
      return "10000m";
    case "half_marathon":
      return "HALF";
    case "marathon":
      return "MARATHON";
    default:
      return discipline.toUpperCase();
  }
}

function pickHighlightPbLine(
  side: "left" | "right",
  comparisons: ReturnType<typeof buildPersonalBestComparisons>,
): string | null {
  const preferredOrder = ["m10000", "m5000", "half_marathon", "marathon", "m1500", "m3000sc"];
  const items: string[] = [];

  for (const discipline of preferredOrder) {
    const row = comparisons.find((entry) => entry.discipline === discipline);
    const val = side === "left" ? row?.left : row?.right;
    if (val?.mark) {
      items.push(`${shortDisciplineLabel(discipline)} ${val.mark}`);
    }
    if (items.length >= 2) break;
  }

  return items.length > 0 ? items.join("  ·  ") : null;
}

export default async function HeadToHeadOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string; rightSlug: string }>;
}) {
  const { locale: rawLocale, slug, rightSlug } = await params;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : "ja";
  const dictionary = getDictionary(locale);
  const t = headToHeadCopy[locale];

  const people = await prisma.person.findMany({
    where: { slug: { in: [slug, rightSlug] } },
    select: {
      id: true,
      slug: true,
      displayNameJa: true,
      displayNameKana: true,
      displayNameRoman: true,
      displayNameZh: true,
      displayNameEn: true,
      memberships: {
        include: { organization: true },
      },
      personalBests: {
        select: {
          discipline: true,
          mark: true,
          markMillis: true,
          achievedOn: true,
        },
      },
    },
  });

  const leftPlayer = people.find((person) => person.slug === slug);
  const rightPlayer = people.find((person) => person.slug === rightSlug);

  const payload =
    leftPlayer && rightPlayer
      ? await getPlayerHeadToHead(leftPlayer.id, rightPlayer.id)
      : null;

  const leftName = leftPlayer ? localizePersonName(leftPlayer, locale) : "Athlete A";
  const rightName = rightPlayer ? localizePersonName(rightPlayer, locale) : "Athlete B";

  const leftCurrent = leftPlayer ? getCurrentMembership(leftPlayer.memberships) : null;
  const leftUniversity = leftPlayer ? getUniversityMembership(leftPlayer.memberships) : null;
  const leftHighSchool = leftPlayer ? getHighSchoolMembership(leftPlayer.memberships) : null;
  const leftJuniorHigh = leftPlayer ? getJuniorHighSchoolMembership(leftPlayer.memberships) : null;
  const leftPrimaryOrg =
    leftCurrent?.organization ??
    leftUniversity?.organization ??
    leftHighSchool?.organization ??
    leftJuniorHigh?.organization;

  const rightCurrent = rightPlayer ? getCurrentMembership(rightPlayer.memberships) : null;
  const rightUniversity = rightPlayer ? getUniversityMembership(rightPlayer.memberships) : null;
  const rightHighSchool = rightPlayer ? getHighSchoolMembership(rightPlayer.memberships) : null;
  const rightJuniorHigh = rightPlayer ? getJuniorHighSchoolMembership(rightPlayer.memberships) : null;
  const rightPrimaryOrg =
    rightCurrent?.organization ??
    rightUniversity?.organization ??
    rightHighSchool?.organization ??
    rightJuniorHigh?.organization;

  const { leftTheme, rightTheme } = resolveDistinctThemes({
    leftPrimaryOrg,
    rightPrimaryOrg,
    rightFallbackOrg: rightUniversity?.organization ?? rightHighSchool?.organization,
  });

  const leftOrgLabel = leftPrimaryOrg ? localizeOrganizationName(leftPrimaryOrg, locale) : null;
  const rightOrgLabel = rightPrimaryOrg ? localizeOrganizationName(rightPrimaryOrg, locale) : null;

  const leftWins = payload?.summary.leftAheadCount ?? 0;
  const rightWins = payload?.summary.rightAheadCount ?? 0;
  const tieCount = payload?.summary.tieCount ?? 0;
  const startedCount = payload?.summary.startedMatchupCount ?? 0;
  const ekidenCount = payload?.summary.ekidenStartedMatchupCount ?? 0;

  const firstYear = payload?.summary.firstMatchAt?.slice(0, 4) ?? null;
  const latestYear = payload?.summary.latestMatchAt?.slice(0, 4) ?? null;
  const yearSpan =
    firstYear && latestYear
      ? firstYear === latestYear
        ? firstYear
        : `${firstYear}–${latestYear}`
      : null;

  const pbComparisons =
    leftPlayer && rightPlayer
      ? buildPersonalBestComparisons(leftPlayer.personalBests, rightPlayer.personalBests)
      : [];
  const leftPbLine = pickHighlightPbLine("left", pbComparisons);
  const rightPbLine = pickHighlightPbLine("right", pbComparisons);

  const badge = formatOgBadge(locale, startedCount, yearSpan);
  const ekidenPill = ekidenCount > 0 ? formatOgEkidenPill(locale, ekidenCount) : null;
  const tiePill = tieCount > 0 ? t.tiesBadge(tieCount) : null;
  const subtitle = getOgBrandSubtitle(locale);

  const decidedTotal = leftWins + rightWins + tieCount;
  const leftFlex = decidedTotal > 0 ? leftWins : 1;
  const tieFlex = decidedTotal > 0 ? tieCount : 0;
  const rightFlex = decidedTotal > 0 ? rightWins : 1;

  const allText = [
    leftName,
    rightName,
    leftOrgLabel,
    rightOrgLabel,
    leftPbLine,
    rightPbLine,
    badge,
    ekidenPill,
    tiePill,
    t.kicker,
    subtitle,
  ]
    .filter(Boolean)
    .join("");

  const fonts = await loadOgFonts(locale, allText);

  const renderAthletePanel = ({
    name,
    wins,
    orgLabel,
    pbLine,
    theme,
  }: {
    name: string;
    wins: number;
    orgLabel: string | null;
    pbLine: string | null;
    theme: TasukiTheme;
  }) => {
    const isDarkText = theme.onPrimary.toLowerCase() !== "#ffffff";
    const pillBg = isDarkText ? "rgba(17,24,39,0.12)" : "rgba(255,255,255,0.16)";
    const nameFontSize = name.length > 14 ? 28 : name.length > 9 ? 34 : 40;

    return (
      <div
        style={{
          flex: 1,
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "center",
          backgroundColor: theme.primary,
          color: theme.onPrimary,
          borderRadius: 22,
          padding: "24px 26px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            padding: "6px 16px",
            borderRadius: 999,
            backgroundColor: orgLabel ? pillBg : "transparent",
            fontSize: 18,
            fontWeight: 700,
          }}
        >
          {orgLabel ?? " "}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", fontSize: 94, fontWeight: 700, lineHeight: 1 }}>
            {wins}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: nameFontSize,
              fontWeight: 700,
              marginTop: 14,
              lineHeight: 1.2,
            }}
          >
            {name}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            fontSize: 17,
            opacity: pbLine ? 0.88 : 0,
          }}
        >
          {pbLine ?? " "}
        </div>
      </div>
    );
  };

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
        }}
      >
        {/* Top Dual-Tasuki Bar */}
        <div style={{ display: "flex", width: "100%", height: 14 }}>
          <div style={{ flex: 1, backgroundColor: leftTheme.primary }} />
          <div style={{ flex: 1, backgroundColor: rightTheme.primary }} />
        </div>

        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "26px 52px 14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 10,
                height: 28,
                backgroundColor: "#38bdf8",
                transform: "skewX(-12deg)",
              }}
            />
            <span style={{ fontSize: 26, fontWeight: 700, letterSpacing: "0.04em" }}>
              {dictionary.social.siteName}
            </span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.1)",
              fontSize: 19,
              color: "#e2e8f0",
            }}
          >
            {badge}
          </div>
        </div>

        {/* Main Split Rivalry Stage */}
        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            padding: "10px 52px 14px",
            gap: 24,
          }}
        >
          {renderAthletePanel({
            name: leftName,
            wins: leftWins,
            orgLabel: leftOrgLabel,
            pbLine: leftPbLine,
            theme: leftTheme,
          })}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: 112,
              gap: 12,
            }}
          >
            <div
              style={{
                width: 78,
                height: 78,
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
            {tiePill ? (
              <div
                style={{
                  display: "flex",
                  padding: "5px 12px",
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.12)",
                  color: "#cbd5e1",
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                {tiePill}
              </div>
            ) : null}
            {ekidenPill ? (
              <div
                style={{
                  display: "flex",
                  padding: "5px 12px",
                  borderRadius: 999,
                  backgroundColor: "rgba(56,189,248,0.18)",
                  color: "#bae6fd",
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                {ekidenPill}
              </div>
            ) : null}
          </div>

          {renderAthletePanel({
            name: rightName,
            wins: rightWins,
            orgLabel: rightOrgLabel,
            pbLine: rightPbLine,
            theme: rightTheme,
          })}
        </div>

        {/* Proportional Win Bar */}
        <div style={{ display: "flex", padding: "0 52px 4px" }}>
          <div
            style={{
              display: "flex",
              width: "100%",
              height: 10,
              borderRadius: 999,
              overflow: "hidden",
              backgroundColor: "rgba(255,255,255,0.1)",
            }}
          >
            {leftFlex > 0 ? (
              <div style={{ flex: leftFlex, backgroundColor: leftTheme.primary }} />
            ) : null}
            {tieFlex > 0 ? (
              <div style={{ flex: tieFlex, backgroundColor: "#94a3b8" }} />
            ) : null}
            {rightFlex > 0 ? (
              <div style={{ flex: rightFlex, backgroundColor: rightTheme.primary }} />
            ) : null}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "14px 52px 26px",
            color: "#94a3b8",
            fontSize: 18,
          }}
        >
          <span>{subtitle}</span>
          <span>{t.kicker}</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
