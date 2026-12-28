import assert from "node:assert/strict";
import test from "node:test";
import {
  japaneseToKorean,
  localizeCompetitionEditionName,
  localizeCompetitionName,
  localizeOrganizationName,
  localizePersonName,
  localizeRaceName,
} from "./entity-localization";

test("localizePersonName converts Japanese kanji names to zh and zh-Hant via OpenCC", () => {
  const player = {
    displayNameJa: "黒田 朝日",
    displayNameKana: "くろだ あさひ",
    displayNameRoman: "Kuroda Asahi",
  };
  assert.equal(localizePersonName(player, "ja"), "黒田 朝日");
  assert.equal(localizePersonName(player, "zh"), "黑田 朝日");
  assert.equal(localizePersonName(player, "zh-Hant"), "黑田 朝日");
  assert.equal(localizePersonName(player, "en"), "Kuroda Asahi");
  assert.equal(localizePersonName(player, "ko"), "구로다 아사히");
});

test("localizePersonName preserves DB overrides and handles foreign katakana athletes", () => {
  const foreign = {
    displayNameJa: "キプランガット・ベンソン",
    displayNameRoman: "Benson Kiplangat",
  };
  assert.equal(localizePersonName(foreign, "zh"), "Benson Kiplangat");
  assert.equal(localizePersonName(foreign, "zh-Hant"), "Benson Kiplangat");

  const withDbZh = {
    displayNameJa: "篠原 倖太朗",
    displayNameZh: "筱原幸太朗",
  };
  assert.equal(localizePersonName(withDbZh, "zh"), "筱原幸太朗");
  assert.equal(localizePersonName(withDbZh, "zh-Hant"), "筱原幸太朗");
});

test("localizeOrganizationName uses Ekiden dictionary and deterministic fallback", () => {
  const agu = { nameJa: "青山学院大学" };
  assert.equal(localizeOrganizationName(agu, "zh"), "青山学院大学");
  assert.equal(localizeOrganizationName(agu, "zh-Hant"), "青山學院大學");
  assert.equal(localizeOrganizationName(agu, "ko"), "아오야마 가쿠인 대학");
  assert.equal(localizeOrganizationName(agu, "en"), "Aoyama Gakuin University");

  const komazawa = { nameJa: "駒澤大学" };
  assert.equal(localizeOrganizationName(komazawa, "zh"), "驹泽大学");
  assert.equal(localizeOrganizationName(komazawa, "zh-Hant"), "駒澤大學");
  assert.equal(localizeOrganizationName(komazawa, "ko"), "고마자와 대학");

  const otherSchool = { nameJa: "鳥栖工業高等学校", nameKana: "とすこうぎょうこうとうがっこう" };
  assert.equal(localizeOrganizationName(otherSchool, "zh"), "鸟栖工业高中");
  assert.equal(localizeOrganizationName(otherSchool, "zh-Hant"), "鳥栖工業高中");
  assert.equal(localizeOrganizationName(otherSchool, "ko"), "도스코교 고등학교");
});

test("localizeCompetitionEditionName and localizeRaceName localize major ekidens", () => {
  const hakone102 = {
    officialName: "第102回東京箱根間往復大学駅伝競走",
    editionNumber: 102,
    year: 2026,
    competition: { nameJa: "箱根駅伝" },
  };
  assert.equal(localizeCompetitionEditionName(hakone102, "ja"), "第102回 箱根駅伝");
  assert.equal(localizeCompetitionEditionName(hakone102, "zh"), "第102届 箱根驿传");
  assert.equal(localizeCompetitionEditionName(hakone102, "zh-Hant"), "第102屆 箱根驛傳");
  assert.equal(localizeCompetitionEditionName(hakone102, "ko"), "제102회 하코네 역전");
  assert.equal(localizeCompetitionEditionName(hakone102, "en"), "102nd Hakone Ekiden");

  assert.equal(localizeCompetitionName({ nameJa: "全国高校駅伝" }, "zh"), "全国高中驿传");
  assert.equal(localizeCompetitionName({ nameJa: "全国高校駅伝" }, "ko"), "전국 고교 역전");

  assert.equal(localizeRaceName("5区", "zh"), "第5区");
  assert.equal(localizeRaceName("5区", "zh-Hant"), "第5區");
  assert.equal(localizeRaceName("5区", "ko"), "5구");
  assert.equal(localizeRaceName("5区", "en"), "Leg 5");
});

test("japaneseToKorean follows NIKL Japanese loanword orthography", () => {
  assert.equal(japaneseToKorean({ kana: "はこね", fallback: "箱根" }), "하코네");
  assert.equal(japaneseToKorean({ roman: "Komazawa", fallback: "駒澤" }), "고마자와");
});

test("track event names handle divisions, consecutive stage text and heats", () => {
  const name = "女子１５００ｍ予選２組";
  assert.equal(localizeRaceName(name, "ja"), name);
  assert.equal(localizeRaceName(name, "en"), "Women's 1500m Heat 2");
  assert.equal(localizeRaceName(name, "zh"), "女子 1500m 预赛 第2组");
  assert.equal(localizeRaceName(name, "zh-Hant"), "女子 1500m 預賽 第2組");
  assert.equal(localizeRaceName(name, "ko"), "여자 1500m 예선 2조");
  assert.equal(localizeRaceName("男子1部 800m 準決勝2組", "en"), "Men's Division 1 800m Semifinal Heat 2");
  assert.equal(localizeRaceName("男子5000m タイムレース決勝 2組", "ko"), "남자 5000m 타임 결승 2조");
  assert.equal(localizeRaceName("GP男子5000m B決勝", "en"), "GP Men's 5000m Final B");
  assert.equal(localizeRaceName("未知種目 5区参考", "en"), "未知種目 5区参考");
});

test("stored half-width kana can localize athlete names for Korean pages", () => {
  assert.equal(localizePersonName({ displayNameJa: "黒田朝日", displayNameKana: "ｸﾛﾀﾞ ｱｻﾋ" }, "ko"), "구로다 아사히");
});

test("localizeOrganizationName localizes New Year Ekiden katakana corporate teams and common suffixes", () => {
  assert.equal(localizeOrganizationName({ nameJa: "マツダ" }, "zh"), "马自达 (Mazda)");
  assert.equal(localizeOrganizationName({ nameJa: "マツダ" }, "zh-Hant"), "馬自達 (Mazda)");
  assert.equal(localizeOrganizationName({ nameJa: "コニカミノルタ" }, "zh"), "柯尼卡美能达");
  assert.equal(localizeOrganizationName({ nameJa: "トヨタ紡織" }, "zh"), "丰田纺织");
  assert.equal(localizeOrganizationName({ nameJa: "ひらまつ病院" }, "zh"), "平松医院");
  assert.equal(localizeOrganizationName({ nameJa: "クラフティア" }, "zh"), "Craftia");
  assert.equal(localizeOrganizationName({ nameJa: "サンベルクス" }, "ko"), "선벨크스");
  assert.equal(localizeOrganizationName({ nameJa: "東京農業大学" }, "zh"), "东京农业大学");
  assert.equal(localizeOrganizationName({ nameJa: "富士見ランニングクラブ" }, "zh"), "富士见跑步俱乐部");
  assert.equal(localizeOrganizationName({ nameJa: "富士見ランニングクラブ" }, "zh-Hant"), "富士見跑步俱樂部");
});

test("localizeCompetitionEditionName preserves Hokuren sub-meet venues across locales", () => {
  const shibetsu = {
    officialName: "ホクレン・ディスタンスチャレンジ2026 第5戦 士別大会",
    shortName: "ホクレンDC2026 士別",
    editionNumber: null,
    year: 2026,
    competition: { nameJa: "ホクレン・ディスタンスチャレンジ" },
  };
  assert.equal(localizeCompetitionEditionName(shibetsu, "ja"), "ホクレンDC2026 士別");
  assert.equal(localizeCompetitionEditionName(shibetsu, "zh"), "Hokuren 长距离挑战赛 2026 · 士别");
  assert.equal(localizeCompetitionEditionName(shibetsu, "zh-Hant"), "Hokuren 長距離挑戰賽 2026 · 士別");
  assert.equal(localizeCompetitionEditionName(shibetsu, "ko"), "호쿠렌 디스턴스 챌린지 2026 · 시베쓰");
  assert.equal(localizeCompetitionEditionName(shibetsu, "en"), "Hokuren Distance Challenge 2026 (Shibetsu)");
});
