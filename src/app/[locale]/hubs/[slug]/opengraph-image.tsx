import { localizeJapanPrefecture } from "@/lib/japan-prefectures";
import { ImageResponse } from "next/og";
import { getDictionary, isLocale } from "@/lib/i18n";
import { localizeOrganizationName } from "@/lib/entity-localization";
import { buildOgOptions, getOgBrandSubtitle, loadOgFonts, OG_CONTENT_TYPE, OG_SIZE } from "@/lib/og-image";
import {
  getHakone2027HubData,
  getHakone2027LiveData,
  getNewYearEkiden2027HubData,
  getNewYearEkiden2027LiveData,
  isSeoHubSlug,
} from "@/lib/seo-hubs";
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
    const [data, live] = await Promise.all([
      getHakone2027HubData(),
      getHakone2027LiveData(),
    ]);
    const isLive = live.hasLiveResults;
    const isFinal = live.phase === "final";
    const hasLineup = !isLive && live.hasLegEntry;
    dateBadge = isLive
      ? isFinal
        ? "2027.01.02–03 · FINAL"
        : `LIVE · LEG ${live.latestLeg ?? 1}/10`
      : hasLineup
        ? "2027.01.02–03 · LINEUP"
        : "2027.01.02 – 03";
    title = isLive
      ? locale === "zh"
        ? "第103届箱根驿传 2027 速报・赛果"
        : locale === "zh-Hant"
          ? "第103屆箱根驛傳 2027 速報・賽果"
          : locale === "ko"
            ? "제103회 하코네 역전 2027 속보・결과"
            : locale === "en"
              ? "103rd Hakone Ekiden 2027 Results"
              : "第103回箱根駅伝 2027 速報・結果"
      : locale === "zh"
        ? "第103届箱根驿传 2027 专题"
        : locale === "zh-Hant"
          ? "第103屆箱根驛傳 2027 專題"
          : locale === "ko"
            ? "제103회 하코네 역전 2027 특집"
            : locale === "en"
              ? "103rd Hakone Ekiden 2027 Hub"
              : "第103回箱根駅伝 2027 データハブ";
    subline = isLive
      ? locale === "zh"
        ? "综合顺位 · 1–10区区间顺位 · 区间赏"
        : locale === "zh-Hant"
          ? "綜合順位 · 1–10區區間順位 · 區間賞"
          : locale === "ko"
            ? "종합 순위 · 1–10구 구간 순위 · 구간상"
            : locale === "en"
              ? "Overall Standings · Leg 1–10 Splits · Stage Winners"
              : "総合順位 · 1〜10区区間順位 · 区間賞"
      : hasLineup
        ? locale === "zh"
          ? "全21校 1–10区名单＆替补已公开 · 出身高中系谱 · 历代纪录"
          : locale === "zh-Hant"
            ? "全21校 1–10區名單＆候補已公開 · 出身高中系譜 · 歷代紀錄"
            : locale === "ko"
              ? "21개교 1–10구 구간 엔트리・후보 공개 · 출신 고교 계보"
              : locale === "en"
                ? "21-Team Leg 1–10 Lineups & Reserves · High School Pipeline"
                : "全21校 区間エントリー＆補欠公開 · 出身高校系譜 · 歴代記録"
        : locale === "zh"
          ? "种子10校 · 预选赛晋级校 · 1–10区历代纪录"
          : locale === "zh-Hant"
            ? "種子10校 · 預選賽晉級校 · 1–10區歷代紀錄"
            : locale === "ko"
              ? "시드 10개 대학 · 예선전 통과교 · 1–10구 역대 기록"
              : locale === "en"
                ? "Seeded Top 10 · Qualifier Advancers · Leg 1–10 Records"
                : "シード10校 · 第103回予選会通過校 · 1〜10区歴代記録";
    pills =
      isLive && live.standings.length > 0
        ? live.standings.slice(0, 5).map((row, idx) => ({
            name: `${row.rank ?? idx + 1}. ${row.organization ? localizeOrganizationName(row.organization, locale) : (row.teamNameSnapshot ?? "")}`,
            color: row.organization
              ? getTasukiTheme(row.organization.nameJa, row.organization.type ?? "university").primary
              : "#334155",
          }))
        : data.seededTeams.slice(0, 5).map((row) => ({
            name: `${row.finalRank}. ${row.organization ? localizeOrganizationName(row.organization, locale) : (row.teamNameSnapshot ?? "")}`,
            color: row.organization ? getTasukiTheme(row.organization.nameJa, row.organization.type).primary : "#334155",
          }));
  } else if (isSeoHubSlug(slug) && slug === "new-year-ekiden-2027") {
    const [data, live] = await Promise.all([
      getNewYearEkiden2027HubData(),
      getNewYearEkiden2027LiveData(),
    ]);
    const isLive = live.hasLiveResults;
    const isFinal = live.phase === "final";
    const hasLineup = !isLive && live.hasLegEntry;
    dateBadge = isLive
      ? isFinal
        ? "2027.01.01 · FINAL"
        : `LIVE · LEG ${live.latestLeg ?? 1}/7`
      : hasLineup
        ? `2027.01.01 · LINEUP`
        : `2027.01.01 · ${localizeJapanPrefecture("群馬県", locale)}`;
    title = isLive
      ? locale === "zh"
        ? "第71届新年驿传 2027 速报・赛果"
        : locale === "zh-Hant"
          ? "第71屆新年驛傳 2027 速報・賽果"
          : locale === "ko"
            ? "제71회 뉴이어 역전 2027 속보・결과"
            : locale === "en"
              ? "71st New Year Ekiden 2027 Results"
              : "第71回ニューイヤー駅伝 2027 速報・結果"
      : locale === "zh"
        ? "第71届新年驿传 2027 专题"
        : locale === "zh-Hant"
          ? "第71屆新年驛傳 2027 專題"
          : locale === "ko"
            ? "제71회 뉴이어 역전 2027 특집"
            : locale === "en"
              ? "71st New Year Ekiden 2027 Hub"
              : "第71回ニューイヤー駅伝 2027 特集";
    subline = isLive
      ? locale === "zh"
        ? "全37队综合顺位 · 1–7区区间顺位 · 区间赏"
        : locale === "zh-Hant"
          ? "全37隊綜合順位 · 1–7區區間順位 · 區間賞"
          : locale === "ko"
            ? "37개 팀 종합 순위 · 1–7구 구간 순위 · 구간상"
            : locale === "en"
              ? "Overall Standings · Leg 1–7 Splits · Stage Winners"
              : "全37チーム総合順位 · 1〜7区区間順位 · 区間賞"
      : hasLineup
        ? locale === "zh"
          ? "全37队 1–7区棒次＆替补已公开 · 出身大学输送榜 · 前7人平均PB"
          : locale === "zh-Hant"
            ? "全37隊 1–7區棒次＆候補已公開 · 出身大學輸送榜 · 前7人平均PB"
            : locale === "ko"
              ? "37개 팀 1–7구 구간 오더・후보 공개 · 출신 대학 랭킹 · 상위 7명 PB"
              : locale === "en"
                ? "37-Team Leg 1–7 Order & Reserves · University Pipeline · Top-7 PB"
                : "全37チーム 区間オーダー＆補欠公開 · 出身大学ランキング · 上位7人PB"
        : locale === "zh"
          ? "全国6大地区 37 支实业团 · 出身大学输送榜 · 前7人平均PB"
          : locale === "zh-Hant"
            ? "全國6大地區 37 支實業團 · 出身大學輸送榜 · 前7人平均PB"
            : locale === "ko"
              ? "전국 6개 지역 37개 실업팀 · 출신 대학 랭킹 · 상위 7명 평균 PB"
              : locale === "en"
                ? "37 Corporate Teams · University Pipeline · Top-7 Avg PB"
                : "全国6地区 37チーム · 出身大学ランキング · 上位7人平均PB";
    pills =
      isLive && live.standings.length > 0
        ? live.standings.slice(0, 5).map((row, idx) => ({
            name: `${row.rank ?? idx + 1}. ${row.organization ? localizeOrganizationName(row.organization, locale) : (row.teamNameSnapshot ?? "")}`,
            color: row.organization
              ? getTasukiTheme(row.organization.nameJa, row.organization.type ?? "corporate_team").primary
              : "#334155",
          }))
        : data.top8Teams.slice(0, 5).map((row) => ({
            name: `${row.finalRank}. ${row.organization ? localizeOrganizationName(row.organization, locale) : (row.teamNameSnapshot ?? "")}`,
            color: row.organization ? getTasukiTheme(row.organization.nameJa, row.organization.type).primary : "#334155",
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
            <span style={{ fontSize: 28, fontWeight: 700 }}>{getDictionary(locale).social.siteName}</span>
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
          <span>{getDictionary(locale).social.officialArchive}</span>
        </div>
      </div>
    ),
    buildOgOptions(fonts),
  );
}
