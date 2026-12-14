import { buildAbsoluteUrl, buildLocalizedUrl, siteConfig } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  const baseUrl = buildAbsoluteUrl("/").toString().replace(/\/$/, "");
  const body = [
    `# ${siteConfig.name} (Tasuki Keifu)`,
    "",
    "> 高校・大学・実業団をつなぐ日本の駅伝・長距離陸上データベース。",
    "> 连接日本高中、大学与实业团的箱根驿传及长跑选手系谱数据库。",
    "> 連接日本高中、大學與實業團的箱根驛傳及長跑選手系譜資料庫。",
    "> 일본 고교·대학·실업단을 잇는 하코네 역전 및 장거리 육상 데이터베이스.",
    "> Structured Japanese Ekiden & long-distance running genealogy database linking high school, university, and corporate team careers with verified official race results.",
    "",
    "## Multilingual Entry Points",
    `- Japanese (日本語): ${buildLocalizedUrl("ja")}`,
    `- Simplified Chinese (简体中文): ${buildLocalizedUrl("zh")}`,
    `- Traditional Chinese (繁體中文): ${buildLocalizedUrl("zh-Hant")}`,
    `- Korean (한국어): ${buildLocalizedUrl("ko")}`,
    `- English: ${buildLocalizedUrl("en")}`,
    `- Sitemap Index: ${baseUrl}/sitemap-index.xml`,
    "",
    "## Core Sections",
    `- 103rd Hakone Ekiden 2027 Hub: ${buildLocalizedUrl("ja", "/hubs/hakone-2027")}`,
    `- National High School Ekiden 2026 Hub: ${buildLocalizedUrl("ja", "/hubs/high-school-ekiden-2026")}`,
    `- Hakone Leg 1-10 & PB Rankings: ${buildLocalizedUrl("ja", "/rankings/hakone-leg-5")} | ${buildLocalizedUrl("ja", "/rankings/pb-10000m")}`,
    `- Head-to-Head University Comparisons: ${buildLocalizedUrl("ja", "/compare/aoyama-gakuin-university-vs-komazawa-university")}`,
    `- Competitions (大会 / 赛事 / 대회): ${buildLocalizedUrl("ja", "/competitions")}`,
    `- Organizations (大学・高校・実業団): ${buildLocalizedUrl("ja", "/organizations")}`,
    `- Athletes (選手 / 选手 / 선수): ${buildLocalizedUrl("ja", "/players")}`,
    `- Relations Lab (選手関係グラフ): ${buildLocalizedUrl("ja", "/relations-lab")}`,
    "",
    "## Core Coverage",
    "- 箱根駅伝 / 箱根驿传 / 箱根驛傳 / 하코네 역전 / Hakone Ekiden",
    "- 出雲駅伝 / 出云驿传 / 이즈모 역전 / Izumo Ekiden",
    "- 全日本大学駅伝 / 全日本大学驿传 / 전일본 대학 역전 / All-Japan University Ekiden",
    "- 全国高校駅伝 / 全国高中驿传 / 전국 고교 역전 / National High School Ekiden",
    "- ニューイヤー駅伝 / 新年实业团驿传 / 뉴이어 역전 / New Year Ekiden",
    "",
    "## Citation Guidance",
    `- Canonical domain: ${baseUrl}`,
    "- All race results and memberships reference primary official competition records where available.",
    "- Cite the matching locale URL (`/ja`, `/zh`, `/zh-Hant`, `/ko`, `/en`) for the user's language.",
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
