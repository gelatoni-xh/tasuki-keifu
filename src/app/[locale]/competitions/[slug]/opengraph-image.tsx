import { ImageResponse } from "next/og";
import { getDictionary, isLocale } from "@/lib/i18n";
import { localizeCompetitionEditionName, localizeOrganizationName } from "@/lib/entity-localization";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import { prisma } from "@/lib/prisma";
import { getTasukiTheme } from "@/lib/tasuki-colors";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function CompetitionOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";

  const edition = await prisma.competitionEdition.findUnique({
    where: { slug },
    include: {
      competition: true,
      teamCompetitionResults: {
        where: { finalRank: { not: null } },
        include: { organization: true },
        orderBy: { finalRank: "asc" },
        take: 3,
      },
      _count: {
        select: {
          races: true,
        },
      },
    },
  });

  const title = edition ? localizeCompetitionEditionName(edition, locale) : "Competition";
  const yearLabel = edition?.year ? `${edition.year}` : "";
  const podium = (edition?.teamCompetitionResults ?? []).map((row) => ({
    rank: row.finalRank ?? 0,
    name: row.organization
      ? `${localizeOrganizationName(row.organization, locale)}${row.squadLabel ? ` ${row.squadLabel}` : ""}`
      : (row.teamNameSnapshot ?? ""),
    mark: row.finalMark ?? "",
    color: row.organization ? getTasukiTheme(row.organization.nameJa, row.organization.type).primary : "#334155",
  }));

  const subtitle = getOgBrandSubtitle(locale);
  const podiumText = podium.map((p) => `${p.rank}${p.name}${p.mark}`).join("");
  const allText = `${title}${yearLabel}${podiumText}${subtitle}`;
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
          padding: "46px 60px 40px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 28, backgroundColor: "#0c1117", transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 26, fontWeight: 700 }}>{getDictionary(locale).social.siteName}</span>
          </div>
          {yearLabel ? (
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
              {yearLabel}
            </div>
          ) : null}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.15 }}>{title}</div>
          {podium.length > 0 ? (
            <div style={{ display: "flex", gap: 16 }}>
              {podium.map((item) => (
                <div
                  key={item.rank}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    backgroundColor: "#ffffff",
                    border: "1px solid #cbd5e1",
                    borderLeft: `8px solid ${item.color}`,
                    borderRadius: 12,
                    padding: "14px 22px",
                    flex: 1,
                  }}
                >
                  <span style={{ fontSize: 16, color: "#64748b" }}>#{item.rank}</span>
                  <span style={{ fontSize: 26, fontWeight: 700, color: "#0c1117", marginTop: 4 }}>{item.name}</span>
                  {item.mark ? (
                    <span style={{ fontSize: 18, color: "#475569", marginTop: 4 }}>{item.mark}</span>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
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
          <span>{getDictionary(locale).social.competitionResults}</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
