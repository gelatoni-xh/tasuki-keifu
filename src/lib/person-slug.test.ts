import assert from "node:assert/strict";
import test from "node:test";
import { buildReadablePersonSlug, resolveUniquePersonSlug } from "./person-slug";

test("buildReadablePersonSlug converts standard romanized athlete names", () => {
  assert.equal(buildReadablePersonSlug("MASHIKO Yota"), "mashiko-yota");
  assert.equal(buildReadablePersonSlug("SHIOJIRI Kazuya"), "shiojiri-kazuya");
  assert.equal(buildReadablePersonSlug("Takahashi Yusuke"), "takahashi-yusuke");
  assert.equal(buildReadablePersonSlug("Sato, Kōta"), "sato-kota");
});

test("buildReadablePersonSlug rejects incomplete, single-word, or opaque inputs", () => {
  assert.equal(buildReadablePersonSlug(null), null);
  assert.equal(buildReadablePersonSlug(""), null);
  assert.equal(buildReadablePersonSlug("TOCHIGI"), null);
  assert.equal(buildReadablePersonSlug("1234 5678"), null);
  assert.equal(buildReadablePersonSlug("person foo"), null);
});

test("resolveUniquePersonSlug appends numeric suffix on collisions", () => {
  const used = new Set(["sato-keita", "sato-keita-2"]);
  assert.equal(resolveUniquePersonSlug("mashiko-yota", used), "mashiko-yota");
  assert.equal(resolveUniquePersonSlug("sato-keita", used), "sato-keita-3");
  assert.ok(used.has("mashiko-yota"));
  assert.ok(used.has("sato-keita-3"));
});
