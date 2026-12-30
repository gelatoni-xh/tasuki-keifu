export const PLAYER_RELATION_CACHE_TTL_MS = 1000 * 60 * 30;
export const PLAYER_RELATION_CACHE_VERSION = "v2";

export function buildPlayerRelationScopeHash(playerScopeVersion: string) {
  const normalizedScope = playerScopeVersion && playerScopeVersion !== "0" ? playerScopeVersion : "0";
  return `${PLAYER_RELATION_CACHE_VERSION}:scope:${normalizedScope}`;
}

export function isPlayerRelationCacheFresh(
  cached: { generatedAt: Date; sourceHash: string | null },
  playerScopeVersion: string,
  nowMs = Date.now(),
) {
  if (nowMs - cached.generatedAt.getTime() >= PLAYER_RELATION_CACHE_TTL_MS) {
    return false;
  }

  const expectedHash = buildPlayerRelationScopeHash(playerScopeVersion);
  return cached.sourceHash === expectedHash;
}
