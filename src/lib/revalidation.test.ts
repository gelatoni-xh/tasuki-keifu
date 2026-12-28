import assert from "node:assert/strict";
import test from "node:test";
import {
  extractBearerOrHeaderSecret,
  isRevalidatePreset,
  normalizeExplicitRevalidatePaths,
  resolveRevalidatePresetPaths,
  verifyRevalidateSecret,
} from "./revalidation";

test("verifyRevalidateSecret validates secrets in constant time and rejects blanks", () => {
  assert.equal(verifyRevalidateSecret("super-secret-token", "super-secret-token"), true);
  assert.equal(verifyRevalidateSecret("  super-secret-token  ", "super-secret-token"), true);
  assert.equal(verifyRevalidateSecret("wrong-token", "super-secret-token"), false);
  assert.equal(verifyRevalidateSecret("short", "much-longer-secret"), false);
  assert.equal(verifyRevalidateSecret("", "super-secret-token"), false);
  assert.equal(verifyRevalidateSecret("super-secret-token", ""), false);
  assert.equal(verifyRevalidateSecret(null, "super-secret-token"), false);
});

test("extractBearerOrHeaderSecret supports Authorization Bearer and direct header", () => {
  assert.equal(
    extractBearerOrHeaderSecret({ authorization: "Bearer my-token-123" }),
    "my-token-123",
  );
  assert.equal(
    extractBearerOrHeaderSecret({ revalidateSecret: "header-token" }),
    "header-token",
  );
  assert.equal(
    extractBearerOrHeaderSecret({
      authorization: "Bearer fallback",
      revalidateSecret: "preferred",
    }),
    "preferred",
  );
  assert.equal(extractBearerOrHeaderSecret({ authorization: "Basic abc" }), null);
});

test("resolveRevalidatePresetPaths expands all 5 locales for Hakone and New Year presets", () => {
  assert.equal(isRevalidatePreset("hakone-2027"), true);
  assert.equal(isRevalidatePreset("new-year-ekiden-2027"), true);
  assert.equal(isRevalidatePreset("all-2027"), true);
  assert.equal(isRevalidatePreset("invalid"), false);

  const hakonePaths = resolveRevalidatePresetPaths("hakone-2027", ["hakone-ekiden-103-leg-1"]);
  assert.ok(hakonePaths.includes("/ja/hubs/hakone-2027"));
  assert.ok(hakonePaths.includes("/zh/hubs/hakone-2027"));
  assert.ok(hakonePaths.includes("/zh-Hant/hubs/hakone-2027"));
  assert.ok(hakonePaths.includes("/ko/hubs/hakone-2027"));
  assert.ok(hakonePaths.includes("/en/hubs/hakone-2027"));
  assert.ok(hakonePaths.includes("/ja/competitions/hakone-ekiden-103"));
  assert.ok(hakonePaths.includes("/ja/competitions/hakone-ekiden-103/races/hakone-ekiden-103-leg-1"));
  assert.ok(hakonePaths.includes("/ja/rankings/hakone-leg-2"));
  assert.ok(!hakonePaths.includes("/ja/hubs/new-year-ekiden-2027"));

  const nyPaths = resolveRevalidatePresetPaths("new-year-ekiden-2027", ["new-year-ekiden-71-leg-1"]);
  assert.ok(nyPaths.includes("/ja/hubs/new-year-ekiden-2027"));
  assert.ok(nyPaths.includes("/en/competitions/new-year-ekiden-71"));
  assert.ok(nyPaths.includes("/zh/competitions/new-year-ekiden-71/races/new-year-ekiden-71-leg-1"));
  assert.ok(!nyPaths.includes("/ja/hubs/hakone-2027"));
});

test("normalizeExplicitRevalidatePaths filters malformed or traversal paths", () => {
  assert.deepEqual(
    normalizeExplicitRevalidatePaths([
      "/ja/hubs/hakone-2027",
      " /zh/hubs/hakone-2027 ",
      "/ja/hubs/hakone-2027",
      "relative/path",
      "/../etc/passwd",
      "https://evil.example/ja",
      123,
    ]),
    ["/ja/hubs/hakone-2027", "/zh/hubs/hakone-2027"],
  );
});
