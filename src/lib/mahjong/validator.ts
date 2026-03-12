import { Tile, TileKind, Meld } from "./types";
import { tilesMatch, tileKey } from "./tiles";

/** Group tiles by their kind key */
function groupByKind(tiles: Tile[]): Map<string, Tile[]> {
  const map = new Map<string, Tile[]>();
  for (const t of tiles) {
    const key = tileKey(t.kind);
    const arr = map.get(key) ?? [];
    arr.push(t);
    map.set(key, arr);
  }
  return map;
}

/** Check if a player can form a chi with discarded tile */
export function canChi(
  hand: Tile[],
  discardedTile: Tile,
  claimingSeat: number,
  discardSeat: number
): Tile[][] {
  // Chi can only be claimed from the player to your left
  if ((discardSeat + 1) % 4 !== claimingSeat) return [];
  if (discardedTile.kind.type !== "suit") return [];

  const { suit, value } = discardedTile.kind;
  const suitTiles = hand.filter(
    (t) => t.kind.type === "suit" && t.kind.suit === suit
  );

  const combos: Tile[][] = [];

  // Possible sequences that include this value
  const sequences = [
    [value - 2, value - 1],
    [value - 1, value + 1],
    [value + 1, value + 2],
  ];

  for (const [v1, v2] of sequences) {
    if (v1 < 1 || v1 > 9 || v2 < 1 || v2 > 9) continue;
    const t1 = suitTiles.find(
      (t) => t.kind.type === "suit" && t.kind.value === v1
    );
    const t2 = suitTiles.find(
      (t) => t.kind.type === "suit" && t.kind.value === v2 && t.id !== t1?.id
    );
    if (t1 && t2) {
      combos.push([t1, t2]);
    }
  }

  return combos;
}

/** Check if a player can pong the discarded tile */
export function canPong(hand: Tile[], discardedTile: Tile): boolean {
  const matching = hand.filter((t) => tilesMatch(t.kind, discardedTile.kind));
  return matching.length >= 2;
}

/** Check if a player can kong the discarded tile */
export function canKong(hand: Tile[], discardedTile: Tile): boolean {
  const matching = hand.filter((t) => tilesMatch(t.kind, discardedTile.kind));
  return matching.length >= 3;
}

/** Check if a player can declare a concealed kong from their hand */
export function canConcealedKong(hand: Tile[]): TileKind[] {
  const groups = groupByKind(hand);
  const result: TileKind[] = [];
  for (const [, tiles] of groups) {
    if (tiles.length === 4) {
      result.push(tiles[0].kind);
    }
  }
  return result;
}

/** Check if a player can add to an existing pong to make a kong */
export function canPromoteKong(hand: Tile[], melds: Meld[]): Tile[] {
  const result: Tile[] = [];
  for (const meld of melds) {
    if (meld.type === "pong") {
      const match = hand.find((t) => tilesMatch(t.kind, meld.tiles[0].kind));
      if (match) result.push(match);
    }
  }
  return result;
}

/**
 * Check if tiles form a valid winning hand (4 melds + 1 pair).
 * Returns all possible meld decompositions.
 */
export function isWinningHand(
  handTiles: Tile[],
  melds: Meld[]
): { melds: Meld[]; pair: Tile[] }[] {
  const results: { melds: Meld[]; pair: Tile[] }[] = [];
  const meldsNeeded = 4 - melds.length;

  findWinDecompositions(handTiles, meldsNeeded, [], results);

  // Check special hands
  if (melds.length === 0 && isThirteenOrphans(handTiles)) {
    results.push({ melds: [], pair: handTiles.slice(0, 2) });
  }

  return results;
}

function findWinDecompositions(
  remaining: Tile[],
  meldsNeeded: number,
  currentMelds: Meld[],
  results: { melds: Meld[]; pair: Tile[] }[]
) {
  if (meldsNeeded === 0) {
    if (remaining.length === 2 && tilesMatch(remaining[0].kind, remaining[1].kind)) {
      results.push({ melds: [...currentMelds], pair: [...remaining] });
    }
    return;
  }

  if (remaining.length < meldsNeeded * 3 + 2) return;

  const sorted = [...remaining].sort((a, b) =>
    tileKey(a.kind).localeCompare(tileKey(b.kind))
  );

  // Try extracting a triplet (pong)
  const groups = groupByKind(sorted);
  for (const [, tiles] of groups) {
    if (tiles.length >= 3) {
      const triplet = tiles.slice(0, 3);
      const rest = removeFromArray(sorted, triplet);
      findWinDecompositions(
        rest,
        meldsNeeded - 1,
        [...currentMelds, { type: "pong", tiles: triplet, sourceSeat: null }],
        results
      );
    }
  }

  // Try extracting a sequence (chi) — only for suit tiles
  const first = sorted[0];
  if (first.kind.type === "suit") {
    const { suit, value } = first.kind;
    if (value <= 7) {
      const t1 = sorted.find(
        (t) => t.kind.type === "suit" && t.kind.suit === suit && t.kind.value === value
      );
      const t2 = sorted.find(
        (t) =>
          t.kind.type === "suit" &&
          t.kind.suit === suit &&
          t.kind.value === value + 1 &&
          t.id !== t1?.id
      );
      const t3 = sorted.find(
        (t) =>
          t.kind.type === "suit" &&
          t.kind.suit === suit &&
          t.kind.value === value + 2 &&
          t.id !== t1?.id &&
          t.id !== t2?.id
      );
      if (t1 && t2 && t3) {
        const seq = [t1, t2, t3];
        const rest = removeFromArray(sorted, seq);
        findWinDecompositions(
          rest,
          meldsNeeded - 1,
          [...currentMelds, { type: "chi", tiles: seq, sourceSeat: null }],
          results
        );
      }
    }
  }
}

function removeFromArray(arr: Tile[], toRemove: Tile[]): Tile[] {
  const ids = new Set(toRemove.map((t) => t.id));
  return arr.filter((t) => !ids.has(t.id));
}

/** Thirteen Orphans: one of each terminal/honor + one duplicate */
function isThirteenOrphans(hand: Tile[]): boolean {
  if (hand.length !== 14) return false;

  const required = [
    "wan_1", "wan_9", "tong_1", "tong_9", "tiao_1", "tiao_9",
    "wind_east", "wind_south", "wind_west", "wind_north",
    "dragon_red", "dragon_green", "dragon_white",
  ];

  const keys = hand.map((t) => tileKey(t.kind));
  const counts = new Map<string, number>();
  for (const k of keys) {
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  let hasPair = false;
  for (const req of required) {
    const count = counts.get(req) ?? 0;
    if (count === 0) return false;
    if (count === 2) hasPair = true;
  }

  return hasPair;
}

/** Can this player win with the given tile? */
export function canWin(
  hand: Tile[],
  melds: Meld[],
  newTile: Tile
): boolean {
  const fullHand = [...hand, newTile];
  return isWinningHand(fullHand, melds).length > 0;
}

/** Can this player win on self-draw (tsumo)? */
export function canWinSelfDraw(hand: Tile[], melds: Meld[]): boolean {
  return isWinningHand(hand, melds).length > 0;
}
