export const PLAYER_RELATION_CACHE_TTL_MS = 1000 * 60 * 30;

export function buildPlayerRelationScopeHash(playerScopeVersion: string) {
  return playerScopeVersion && playerScopeVersion !== "0" ? `scope:${playerScopeVersion}` : null;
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
  if (!expectedHash) {
    return true;
  }

  if (cached.sourceHash) {
    return cached.sourceHash === expectedHash;
  }

  const scopeVersionMs = Date.parse(playerScopeVersion);
  if (Number.isNaN(scopeVersionMs)) {
    return true;
  }

  return cached.generatedAt.getTime() >= scopeVersionMs;
}
