import { ImageResponse } from "next/og";
import { getDictionary, isLocale } from "@/lib/i18n";
import { localizeOrganizationName, localizePersonName } from "@/lib/entity-localization";
import { getCurrentMembership, getHighSchoolMembership, getUniversityMembership } from "@/lib/membership";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import { prisma } from "@/lib/prisma";
import { getTasukiTheme } from "@/lib/tasuki-colors";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function PlayerOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";

  const player = await prisma.person.findUnique({
    where: { slug },
    include: {
      memberships: { include: { organization: true } },
      personalBests: { orderBy: { markMillis: "asc" } },
    },
  });

  const name = player ? localizePersonName(player, locale) : "Athlete";
  const current = player ? getCurrentMembership(player.memberships) : null;
  const univ = player ? getUniversityMembership(player.memberships) : null;
  const hs = player ? getHighSchoolMembership(player.memberships) : null;

  const primaryOrg = current?.organization ?? univ?.organization ?? hs?.organization;
  const theme = primaryOrg
    ? getTasukiTheme(primaryOrg.nameJa, primaryOrg.type)
    : { primary: "#0c1117", secondary: "#334155", onPrimary: "#ffffff", tint: "#f7f8fa" };

  const lineageSteps = [
    hs?.organization ? localizeOrganizationName(hs.organization, locale) : null,
    univ?.organization ? localizeOrganizationName(univ.organization, locale) : null,
    current?.organization && current.organization.id !== univ?.organization?.id && current.organization.id !== hs?.organization?.id
      ? localizeOrganizationName(current.organization, locale)
      : null,
  ].filter(Boolean) as string[];

  const pbMap = new Map<string, string>();
  for (const pb of player?.personalBests ?? []) {
    if (!pbMap.has(pb.discipline) && pb.mark) {
      pbMap.set(pb.discipline, pb.mark);
    }
  }
  const keyPbs = [
    pbMap.get("m5000") ? { label: "5000m", mark: pbMap.get("m5000")! } : null,
    pbMap.get("m10000") ? { label: "10000m", mark: pbMap.get("m10000")! } : null,
    pbMap.get("half_marathon") ? { label: "HALF", mark: pbMap.get("half_marathon")! } : null,
  ].filter(Boolean) as Array<{ label: string; mark: string }>;

  const subtitle = getOgBrandSubtitle(locale);
  const lineageLine = lineageSteps.join("  →  ");
  const allText = `${name}${player?.displayNameJa ?? ""}${lineageLine}${keyPbs.map((p) => `${p.label}${p.mark}`).join("")}${subtitle}`;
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
          borderLeft: `22px solid ${theme.primary}`,
          padding: "46px 60px 40px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 28, backgroundColor: theme.primary, transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 26, fontWeight: 700 }}>{getDictionary(locale).social.siteName}</span>
          </div>
          {primaryOrg ? (
            <div
              style={{
                display: "flex",
                padding: "8px 20px",
                borderRadius: 999,
                backgroundColor: theme.primary,
                color: theme.onPrimary,
                fontSize: 21,
                fontWeight: 700,
              }}
            >
              {localizeOrganizationName(primaryOrg, locale)}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 72, fontWeight: 700, lineHeight: 1.1 }}>{name}</div>
          {lineageLine ? (
            <div style={{ fontSize: 27, color: "#334155", lineHeight: 1.4 }}>{lineageLine}</div>
          ) : null}
          {keyPbs.length > 0 ? (
            <div style={{ display: "flex", gap: 18, marginTop: 12 }}>
              {keyPbs.map((pb) => (
                <div
                  key={pb.label}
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
                  <span style={{ fontSize: 16, color: "#64748b", letterSpacing: "0.08em" }}>{pb.label} PB</span>
                  <span style={{ fontSize: 36, fontWeight: 700, color: "#0c1117", marginTop: 4 }}>{pb.mark}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #e2e8f0", paddingTop: 20, color: "#64748b", fontSize: 19 }}>
          <span>{subtitle}</span>
          <span>{getDictionary(locale).social.athleteProfile}</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
