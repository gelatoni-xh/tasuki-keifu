import assert from "node:assert/strict";
import test from "node:test";
import { resolveLocalizedInclusionNote } from "./competition-inclusion";

test("resolveLocalizedInclusionNote prefers edition note over competition note across all 5 locales", () => {
  const compNote = {
    ja: "登録の部の主要選手を収録。",
    zh: "仅收录登录组主要选手。",
    "zh-Hant": "僅收錄登錄組主要選手。",
    en: "Includes competitive registered-division runners.",
    ko: "등록부 주요 선수만 수록합니다.",
  };
  const editionNote = {
    ja: "第2025回は上位200名中心に収録。",
    zh: "2025届主要收录前200名。",
    "zh-Hant": "2025屆主要收錄前200名。",
    en: "2025 edition focuses on top 200 finishers.",
    ko: "2025년 대회는 상위 200명 중심으로 수록했습니다.",
  };

  assert.equal(resolveLocalizedInclusionNote(null, compNote, "ja"), compNote.ja);
  assert.equal(resolveLocalizedInclusionNote(null, compNote, "zh"), compNote.zh);
  assert.equal(resolveLocalizedInclusionNote(null, compNote, "zh-Hant"), compNote["zh-Hant"]);
  assert.equal(resolveLocalizedInclusionNote(null, compNote, "en"), compNote.en);
  assert.equal(resolveLocalizedInclusionNote(null, compNote, "ko"), compNote.ko);
  assert.equal(resolveLocalizedInclusionNote(editionNote, compNote, "ko"), editionNote.ko);
});

test("resolveLocalizedInclusionNote falls back safely and returns null when empty", () => {
  assert.equal(resolveLocalizedInclusionNote(null, null, "ja"), null);
  assert.equal(resolveLocalizedInclusionNote({}, { ja: "  " }, "zh"), null);
  assert.equal(resolveLocalizedInclusionNote(null, { ja: "日本語のみ" }, "ko"), "日本語のみ");
  assert.equal(resolveLocalizedInclusionNote("plain note", null, "en"), "plain note");
});
