import { getScopeVersion } from "@/lib/cache-invalidation";
import { buildPlayerHeadToHead } from "@/lib/player-relations/build-player-head-to-head";
import { getCachedValue } from "@/lib/server-cache";

const HEAD_TO_HEAD_CACHE_TTL_MS = 1000 * 60 * 10;

export async function getPlayerHeadToHead(leftPersonId: string, rightPersonId: string) {
  const orderedKey = `${leftPersonId}:${rightPersonId}`;
  const playerScopeVersion = await getScopeVersion("player-detail");

  return getCachedValue(`player:head-to-head:v4:${playerScopeVersion}:${orderedKey}`, HEAD_TO_HEAD_CACHE_TTL_MS, async () =>
    buildPlayerHeadToHead(leftPersonId, rightPersonId),
  );
}
