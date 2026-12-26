import assert from "node:assert/strict";
import test from "node:test";
import { __TESTING__, getTasukiTheme, localizeTasukiMotif } from "./tasuki-colors";

const LOCALES = ["en", "zh", "zh-Hant", "ko"] as const;

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

test("prevents cross-type hijacking between universities and high schools", () => {
  const josaiUniv = getTasukiTheme("城西大学", "university");
  const kagoshimaJosai = getTasukiTheme("鹿児島城西高校", "high_school");
  assert.equal(josaiUniv.motif, "イエロー");
  assert.equal(kagoshimaJosai.motif, "ブルー");
  assert.notEqual(kagoshimaJosai.primary, josaiUniv.primary);

  // Even when type is omitted, school suffix prevents matching the university rule.
  assert.equal(getTasukiTheme("鹿児島城西高校").motif, "ブルー");

  // Affiliated high schools without dedicated rules fall back cleanly instead of inheriting university colors.
  const chuoSuginami = getTasukiTheme("中央大学杉並高校", "high_school");
  assert.equal(chuoSuginami.motif, undefined);
  assert.equal(chuoSuginami.primary, __TESTING__.FALLBACK_BY_TYPE.high_school.primary);

  const teikyoNagaoka = getTasukiTheme("帝京長岡高校", "high_school");
  assert.equal(teikyoNagaoka.motif, undefined);

  // Affiliated high schools WITH dedicated high-school rules resolve cleanly on their own rule.
  assert.equal(getTasukiTheme("東洋大牛久高校", "high_school").motif, "鉄紺");

  // Kokugakuin Kugayama uses its own high-school crimson rather than Kokugakuin Univ purple.
  assert.equal(getTasukiTheme("國學院大學", "university").motif, "紫");
  assert.equal(getTasukiTheme("國學院久我山高校", "high_school").motif, "クリムゾン");

  // Joint teams (合同) fall back cleanly rather than attributing one school's color.
  assert.equal(getTasukiTheme("鹿児島城西・宮崎日本大学高合同", "high_school").motif, undefined);
});

test("prevents intra-type substring collisions among similar university and corporate names", () => {
  // Meiji University vs Meiji Gakuin University have distinct themes
  assert.equal(getTasukiTheme("明治大学", "university").motif, "紫紺");
  assert.equal(getTasukiTheme("明治学院大学", "university").motif, "イエロー");

  // National universities do not collide with similar-prefix private universities
  assert.equal(getTasukiTheme("京都大学", "university").motif, "濃青");
  assert.equal(getTasukiTheme("京都産業大学", "university").motif, "臙脂");
  assert.equal(getTasukiTheme("大阪大学", "university").motif, "スカイブルー");
  assert.equal(getTasukiTheme("大阪公立大学", "university").motif, "ゴールド");
  assert.equal(getTasukiTheme("大阪国際大学", "university").motif, "ブルー");
  assert.equal(getTasukiTheme("東京科学大学", "university").motif, "サイエンスブルー");
  assert.equal(getTasukiTheme("東京工業高等専門学校", "university").motif, undefined);
  assert.equal(getTasukiTheme("九州大学", "university").motif, "ワインレッド");
  assert.equal(getTasukiTheme("西九州大学", "university").motif, undefined);

  // Josai University vs Josai International University
  assert.equal(getTasukiTheme("城西国際大学", "university").motif, undefined);

  // Kansai Gakuin vs Kansai University vs Kansai High School
  assert.equal(getTasukiTheme("関西学院大学", "university").primary, "#1e3a8a");
  assert.equal(getTasukiTheme("関西大学", "university").primary, "#172554");
  assert.equal(getTasukiTheme("関西高校", "high_school").motif, undefined);

  // Toyota Motor Kyushu & Toyota Boshoku do not collide with Toyota Motor
  assert.equal(getTasukiTheme("トヨタ自動車", "corporate_team").motif, "トヨタレッド");
  assert.equal(getTasukiTheme("トヨタ自動車九州", "corporate_team").secondary, "#facc15");
  assert.equal(getTasukiTheme("トヨタ紡織", "corporate_team").primary, "#b91c1c");

  // Toyokawa High School vs Toyokawa Koka High School
  assert.equal(getTasukiTheme("豊川高校", "high_school").motif, "レッド");
  assert.equal(getTasukiTheme("豊川工科高校", "high_school").motif, undefined);
});

test("supports renamed corporate teams and newly added regular teams", () => {
  // Kraftia (formerly Kyudenko) inherits yellow/black
  const kraftia = getTasukiTheme("クラフティア", "corporate_team");
  const kyudenko = getTasukiTheme("九電工", "corporate_team");
  assert.equal(kraftia.primary, kyudenko.primary);
  assert.equal(kraftia.motif, "イエロー");

  // Logisteed (formerly Hitachi Logistics)
  assert.equal(getTasukiTheme("ロジスティード", "corporate_team").motif, "イエロー");
  assert.equal(getTasukiTheme("日立物流", "corporate_team").motif, "イエロー");

  // Kanebo maps to Kao theme
  assert.equal(
    getTasukiTheme("カネボウ", "corporate_team").primary,
    getTasukiTheme("花王", "corporate_team").primary,
  );

  // Newly added regulars across all three tiers
  assert.equal(getTasukiTheme("立命館大学", "university").motif, "臙脂");
  assert.equal(getTasukiTheme("筑波大学", "university").motif, "筑波紫");
  assert.equal(getTasukiTheme("東京大学", "university").motif, "淡青");
  assert.equal(getTasukiTheme("安川電機", "corporate_team").motif, "クリムゾン");
  assert.equal(getTasukiTheme("マツダ", "corporate_team").motif, "ソウルレッド");
  assert.equal(getTasukiTheme("大牟田高校", "high_school").motif, "レッド");
  assert.equal(getTasukiTheme("須磨学園高校", "high_school").motif, "ブルー");
  assert.equal(getTasukiTheme("那須拓陽高", "high_school").motif, "ライムグリーン");
  assert.equal(getTasukiTheme("京セラ鹿児島", "corporate_team").motif, "京セラレッド");
  assert.equal(getTasukiTheme("JP日本郵政", "corporate_team").motif, "ゆうせいレッド");
  assert.equal(getTasukiTheme("鎮西学院高校", "high_school").motif, "ブルー");
  assert.equal(getTasukiTheme("樹徳高校", "high_school").motif, "パープル");
});

test("every named theme has valid hex colors, readable contrast, and complete 5-locale motif labels", () => {
  const hexRe = /^#[0-9a-f]{6}$/i;
  for (const rule of __TESTING__.NAMED_TASUKI_THEMES) {
    const label = rule.match[0];
    assert.match(rule.theme.primary, hexRe, `invalid primary for ${label}`);
    assert.match(rule.theme.secondary, hexRe, `invalid secondary for ${label}`);
    assert.match(rule.theme.onPrimary, hexRe, `invalid onPrimary for ${label}`);
    assert.match(rule.theme.tint, hexRe, `invalid tint for ${label}`);

    const ratio = contrastRatio(rule.theme.primary, rule.theme.onPrimary);
    assert.ok(
      ratio >= 3.0,
      `contrast ratio ${ratio.toFixed(2)} too low for ${label} (${rule.theme.primary} on ${rule.theme.onPrimary})`,
    );

    assert.ok(rule.theme.motif, `missing motif for ${label}`);
    const translations = __TESTING__.MOTIF_LABELS[rule.theme.motif];
    assert.ok(translations, `missing MOTIF_LABELS entry for motif "${rule.theme.motif}" (${label})`);
    for (const locale of LOCALES) {
      assert.ok(
        translations[locale] && translations[locale].trim().length > 0,
        `missing ${locale} localization for motif "${rule.theme.motif}" (${label})`,
      );
      assert.equal(localizeTasukiMotif(rule.theme.motif, locale), translations[locale]);
    }
  }
});
