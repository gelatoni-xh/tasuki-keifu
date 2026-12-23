import { formatDiscipline } from "@/lib/format";
import { ImageResponse } from "next/og";
import { getDictionary, isLocale } from "@/lib/i18n";
import { getDisplayMembership } from "@/lib/membership";
import { localizeOrganizationName, localizePersonName, localizeRaceName } from "@/lib/entity-localization";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import {
  getHakoneLegRankingData,
  getPersonalBestRankingData,
  getSeasonBestRankingData,
  parseHakoneLegSlug,
  parsePbRankingSlug,
  parseSeasonRankingSlug,
} from "@/lib/seo-hubs";

export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function RankingOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = isLocale(rawLocale) ? rawLocale : "ja";

  let title = getDictionary(locale).social.allTime;
  let badge = getDictionary(locale).social.allTime;
  let podium: Array<{ rank: number; name: string; team: string; mark: string }> = [];

  const leg = parseHakoneLegSlug(slug);
  const seasonSpec = parseSeasonRankingSlug(slug);
  const pbSpec = parsePbRankingSlug(slug);

  if (leg !== null) {
    badge = localizeRaceName(`第${leg}区`, locale);
    title =
      locale === "zh"
        ? `箱根驿传 第${leg}区 历代纪录榜`
        : locale === "zh-Hant"
          ? `箱根驛傳 第${leg}區 歷代紀錄榜`
          : locale === "ko"
            ? `하코네 역전 ${leg}구 역대 구간 기록`
            : locale === "en"
              ? `Hakone Ekiden Leg ${leg} All-Time Fastest`
              : `箱根駅伝 ${leg}区 歴代区間記録ランキング`;
    const rows = await getHakoneLegRankingData(leg);
    podium = rows.slice(0, 3).map((r, i) => ({
      rank: i + 1,
      name: localizePersonName(r.person, locale),
      team: r.organization ? localizeOrganizationName(r.organization, locale) : r.organizationNameSnapshot ?? "",
      mark: r.mark ?? "-",
    }));
  } else if (seasonSpec) {
    const label = formatDiscipline(seasonSpec.discipline, locale);
    badge = `2026 · ${label} · ${getDictionary(locale).common.topCount.replace("{count}", "50")}`;
    title =
      locale === "zh"
        ? `2026 年度日本男子 ${label} 排行榜`
        : locale === "zh-Hant"
          ? `2026 年度日本男子 ${label} 排行榜`
          : locale === "ko"
            ? `2026 시즌 일본 남자 ${label} 랭킹`
            : locale === "en"
              ? `2026 Japan Men's ${label} Rankings`
              : `2026年 日本男子 ${label} 年度ランキング`;
    const rows = await getSeasonBestRankingData(seasonSpec.year, seasonSpec.discipline);
    podium = rows.slice(0, 3).map((r, i) => {
      const org = getDisplayMembership(r.person.memberships)?.organization ?? null;
      return {
        rank: i + 1,
        name: localizePersonName(r.person, locale),
        team: org ? localizeOrganizationName(org, locale) : "",
        mark: r.mark ?? "-",
      };
    });
  } else if (pbSpec) {
    const label = formatDiscipline(pbSpec.discipline, locale);
    badge = `${label} · ${getDictionary(locale).common.topCount.replace("{count}", "50")}`;
    title =
      locale === "zh"
        ? `日本男子 ${label} 历代 PB 排行榜`
        : locale === "zh-Hant"
          ? `日本男子 ${label} 歷代 PB 排行榜`
          : locale === "ko"
            ? `일본 남자 ${label} 역대 PB 랭킹`
            : locale === "en"
              ? `Japan Men's ${label} All-Time PBs`
              : `日本男子 ${label} 歴代PBランキング`;
    const rows = await getPersonalBestRankingData(pbSpec.discipline);
    podium = rows.slice(0, 3).map((r, i) => {
      const org = getDisplayMembership(r.person.memberships)?.organization ?? null;
      return {
        rank: i + 1,
        name: localizePersonName(r.person, locale),
        team: org ? localizeOrganizationName(org, locale) : "",
        mark: r.mark ?? "-",
      };
    });
  }

  const subtitle = getOgBrandSubtitle(locale);
  const allText = `${badge}${title}${podium.map((p) => `${p.name}${p.team}${p.mark}`).join("")}${subtitle}`;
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
          padding: "44px 56px 38px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 10, height: 28, backgroundColor: "#ffffff", transform: "skewX(-12deg)" }} />
            <span style={{ fontSize: 26, fontWeight: 700 }}>{getDictionary(locale).social.siteName}</span>
          </div>
          <div style={{ display: "flex", padding: "8px 18px", borderRadius: 999, backgroundColor: "#334155", fontSize: 20, fontWeight: 700 }}>
            {badge}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: 48, fontWeight: 700, lineHeight: 1.2 }}>{title}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {podium.map((item) => (
              <div
                key={item.rank}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: item.rank === 1 ? "rgba(138, 31, 45, 0.35)" : "rgba(255,255,255,0.06)",
                  border: item.rank === 1 ? "1px solid rgba(244, 63, 94, 0.5)" : "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 14,
                  padding: "16px 26px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                  <span style={{ fontSize: 30, fontWeight: 700, color: item.rank === 1 ? "#fbbf24" : "#94a3b8", width: 42 }}>
                    #{item.rank}
                  </span>
                  <span style={{ fontSize: 30, fontWeight: 700 }}>{item.name}</span>
                  {item.team ? <span style={{ fontSize: 22, color: "#cbd5e1" }}>{item.team}</span> : null}
                </div>
                <span style={{ fontSize: 32, fontWeight: 700, color: "#f8fafc" }}>{item.mark}</span>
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
