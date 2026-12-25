import assert from "node:assert/strict";
import test from "node:test";
import {
  expandMultilingualTextVariants,
  extractLatinTokens,
  hiraganaToKatakana,
  kanaToRomaji,
  matchesMultilingualQuery,
} from "./multilingual-search";
import { matchesMultilingualQueryClient } from "./multilingual-search-client";

test("kanaToRomaji converts Katakana and Hiragana names into standard Hepburn Romaji", () => {
  assert.equal(kanaToRomaji("クロダ アサヒ"), "Kuroda Asahi");
  assert.equal(kanaToRomaji("くろだ あさひ"), "Kuroda Asahi");
  assert.equal(kanaToRomaji("スズキ メブキ"), "Suzuki Mebuki");
  assert.equal(kanaToRomaji("サトウ ケイタ"), "Sato Keita");
  assert.equal(kanaToRomaji("ハッタ ユウキ"), "Hatta Yuki");
  assert.equal(kanaToRomaji("ミウラ リュウジ"), "Miura Ryuji");
});

test("expandMultilingualTextVariants bridges Simplified Chinese and Hiragana to Japanese DB forms", () => {
  const kuroda = expandMultilingualTextVariants("黑田朝日");
  assert.ok(kuroda.includes("黒田朝日"), `Expected 黒田朝日 in ${kuroda}`);

  const komazawa = expandMultilingualTextVariants("驹泽大学");
  assert.ok(komazawa.includes("駒澤大学"), `Expected 駒澤大学 in ${komazawa}`);

  const waseda = expandMultilingualTextVariants("早稻田");
  assert.ok(waseda.includes("早稲田"), `Expected 早稲田 in ${waseda}`);

  const hira = expandMultilingualTextVariants("くろだ");
  assert.ok(hira.includes("クロダ"));
  assert.equal(hiraganaToKatakana("くろだ"), "クロダ");
});

test("matchesMultilingualQuery handles order-independent Romaji, Simplified Chinese, Korean, and Kana", () => {
  const hay = ["黒田朝日", "クロダ アサヒ", "KURODA Asahi", "青山学院大学", "Aoyama Gakuin University", "아오야마 가쿠인 대학"];
  assert.equal(matchesMultilingualQuery(hay, "黑田"), true);
  assert.equal(matchesMultilingualQuery(hay, "Asahi Kuroda"), true);
  assert.equal(matchesMultilingualQuery(hay, "くろだ"), true);
  assert.equal(matchesMultilingualQuery(hay, "aoyama gakuin"), true);
  assert.equal(matchesMultilingualQuery(hay, "아오야마"), true);
  assert.equal(matchesMultilingualQuery(hay, "Komazawa"), false);
  assert.deepEqual(extractLatinTokens("Asahi Kuroda"), ["asahi", "kuroda"]);
});

test("matchesMultilingualQueryClient bridges Traditional/Simplified Chinese, Kyujitai/Shinjitai, Kana, Korean, and Romaji", () => {
  const hay = ["青山学院大学", "國學院大學", "駒澤大学", "Aoyama Gakuin University", "아오야마 가쿠인 대학", "くろだ あさひ"];
  assert.equal(matchesMultilingualQueryClient(hay, "青山學院"), true);
  assert.equal(matchesMultilingualQueryClient(hay, "国学院"), true);
  assert.equal(matchesMultilingualQueryClient(hay, "驹泽"), true);
  assert.equal(matchesMultilingualQueryClient(hay, "クロダ"), true);
  assert.equal(matchesMultilingualQueryClient(hay, "아오야마"), true);
  assert.equal(matchesMultilingualQueryClient(hay, "gakuin aoyama"), true);
});
