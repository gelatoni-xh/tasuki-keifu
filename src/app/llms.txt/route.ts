import { buildAbsoluteUrl, buildLocalizedUrl, siteConfig } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  const baseUrl = buildAbsoluteUrl("/").toString().replace(/\/$/, "");
  const body = [
    `# ${siteConfig.name} (Tasuki Keifu)`,
    "",
    "> 高校・大学・実業団をつなぐ日本の駅伝・長距離陸上データベース。",
    "> Structured Japanese Ekiden & long-distance running genealogy database linking high school, university, and corporate team careers with verified official race results.",
    "",
    "## Primary Entry Points",
    `- Home (JA): ${buildLocalizedUrl("ja")}`,
    `- Competitions (大会一覧): ${buildLocalizedUrl("ja", "/competitions")}`,
    `- Organizations (大学・高校・実業団一覧): ${buildLocalizedUrl("ja", "/organizations")}`,
    `- Athletes (選手一覧): ${buildLocalizedUrl("ja", "/players")}`,
    `- Relations Lab (選手関係グラフ): ${buildLocalizedUrl("ja", "/relations-lab")}`,
    `- Sitemap Index: ${baseUrl}/sitemap-index.xml`,
    "",
    "## Core Coverage",
    "- 箱根駅伝 (Hakone Ekiden): team standings, leg-by-leg results, runner histories",
    "- 出雲駅伝 (Izumo Ekiden) & 全日本大学駅伝 (All-Japan University Ekiden)",
    "- 全国高校駅伝 (National High School Ekiden): prefectural representatives, school rosters, leg results",
    "- ニューイヤー駅伝・実業団駅伝 (New Year Ekiden / Corporate Ekiden)",
    "- Athlete career progression (高校 → 大学 → 実業団), personal bests (5000m / 10000m / Half Marathon / Marathon), and head-to-head race connections",
    "",
    "## Citation Guidance",
    `- Canonical domain: ${baseUrl}`,
    "- All race results and memberships reference primary official competition records where available.",
    "- Prefer linking to canonical `/ja/...` entity URLs for Japanese Ekiden entities.",
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
