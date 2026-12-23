import assert from "node:assert/strict";
import test from "node:test";
import { formatRaceResultNotes, formatRankWithNotes } from "./format";
import { locales } from "./i18n";
import { JAPAN_PREFECTURES, localizeJapanPrefecture } from "./japan-prefectures";

test("47 prefecture labels are present and distinct in every locale", () => {
  for (const locale of locales) {
    const labels = JAPAN_PREFECTURES.map((prefecture) => localizeJapanPrefecture(prefecture, locale));
    assert.equal(new Set(labels).size, 47, locale);
    assert.ok(labels.every(Boolean), locale);
  }
  assert.equal(localizeJapanPrefecture("北信越地区", "en"), "Hokushinetsu");
  assert.equal(localizeJapanPrefecture("Gunma, Japan", "zh-Hant"), "群馬縣");
  assert.equal(localizeJapanPrefecture("東京", "ko"), "도쿄");
  assert.equal(localizeJapanPrefecture("関西", "zh"), "关西");
});

test("legacy Chinese qualifier result notes are readable across locales", () => {
  const raw = "官方预选会学校综合成绩（前十名选手合计）";
  const expected = [
    "予選会 チーム総合記録（上位10名合計）",
    raw,
    "官方預選賽學校綜合成績（前十名選手合計）",
    "Qualifier Team Total (Top 10 Runners)",
    "예선전 팀 종합 기록 (상위 10명 합계)",
  ];
  assert.deepEqual(locales.map((locale) => formatRaceResultNotes(raw, locale)), expected);
});

test("localized notes preserve rank semantics and unknown source text", () => {
  assert.equal(formatRaceResultNotes("区間賞 / 区間新 / 地区代表:北関東地区", "en"), "Leg Winner / Leg Record / Regional Rep.: North Kanto");
  assert.equal(formatRaceResultNotes("区間賞 / 地区代表：北関東地区", "ko", { suppressRepresentativeNotes: true }), "구간상");
  assert.equal(formatRaceResultNotes("参照: https://example.com/record", "en"), "参照: https://example.com/record");
  assert.equal(formatRankWithNotes(9, "OP / PB", "zh"), "OP");
  assert.equal(formatRankWithNotes(9, null, "zh-Hant"), "第9名");
  assert.equal(formatRankWithNotes(9, null, "ko"), "9위");
});

test("Korean and Traditional Chinese observability routes retain their locale", async () => {
  const { NextRequest } = await import("next/server");
  const { proxy } = await import("../proxy");
  for (const locale of ["ko", "zh-Hant"]) {
    const response = proxy(new NextRequest(`https://tasukikeifu.com/${locale}/observability?view=details`));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-middleware-request-x-tasuki-locale"), locale);

    const login = proxy(new NextRequest(`https://tasukikeifu.com/${locale}/login`));
    assert.equal(new URL(login.headers.get("location")!).searchParams.get("next"), `/${locale}/observability`);
  }
});

test("global stylesheet defines locale-specific sans font stacks in safe cascade order", async () => {
  const { readFileSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

  const zhIndex = css.indexOf(":root:lang(zh)");
  const zhTwIndex = css.indexOf(":root:lang(zh-TW)");
  assert.ok(zhIndex !== -1, "Simplified Chinese font stack rule missing");
  assert.ok(zhTwIndex > zhIndex, "Traditional Chinese font stack must follow :lang(zh)");
  assert.ok(css.includes(":root:lang(ja)"), "Japanese font stack rule missing");
  assert.ok(css.includes(":root:lang(ko)"), "Korean font stack rule missing");
  assert.ok(css.includes(":root:lang(en)"), "English font stack rule missing");
  assert.ok(css.includes("font-family: var(--tasuki-font-sans);"), "body must use --tasuki-font-sans");
});
