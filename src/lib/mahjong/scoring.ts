import { Tile, Meld, WindValue } from "./types";
import {
  isHonorTile,
  tileKey,
} from "./tiles";

export interface ScoringContext {
  hand: Tile[];
  melds: Meld[];
  pair: Tile[];
  bonusTiles: Tile[];
  seatWind: WindValue;
  roundWind: WindValue;
  selfDrawn: boolean;
  lastTile: Tile;
  wallRemaining: number;
}

export interface FaanResult {
  totalFaan: number;
  breakdown: { name: string; faan: number }[];
}

export function calculateFaan(ctx: ScoringContext): FaanResult {
  const breakdown: { name: string; faan: number }[] = [];

  // Check limit hands first (max faan)
  const limitHand = checkLimitHands(ctx);
  if (limitHand) {
    return { totalFaan: limitHand.faan, breakdown: [limitHand] };
  }

  // Regular scoring
  const allMelds = ctx.melds;
  const isConcealed = allMelds.every(
    (m) => m.sourceSeat === null || m.type === "concealed_kong"
  );

  // All Pongs (對對糊) - 3 faan
  if (allMelds.every((m) => m.type === "pong" || m.type === "kong" || m.type === "concealed_kong")) {
    if (allMelds.length >= 4) {
      breakdown.push({ name: "All Pongs (對對糊)", faan: 3 });
    }
  }

  // Mixed One Suit (混一色) - 3 faan
  const suitInHand = getUniqueSuits(ctx.hand);
  const hasHonors = ctx.hand.some(isHonorTile);
  if (suitInHand.size === 1 && hasHonors) {
    breakdown.push({ name: "Mixed One Suit (混一色)", faan: 3 });
  }

  // Pure One Suit (清一色) - 7 faan
  if (suitInHand.size === 1 && !hasHonors) {
    breakdown.push({ name: "Pure One Suit (清一色)", faan: 7 });
  }

  // All Honors (字一色) - limit
  if (ctx.hand.every(isHonorTile)) {
    return {
      totalFaan: 13,
      breakdown: [{ name: "All Honors (字一色)", faan: 13 }],
    };
  }

  // Dragon Pong/Kong - 1 faan each
  for (const meld of allMelds) {
    if (
      (meld.type === "pong" || meld.type === "kong" || meld.type === "concealed_kong") &&
      meld.tiles[0].kind.type === "dragon"
    ) {
      const names: Record<string, string> = {
        red: "Red Dragon (中)", green: "Green Dragon (發)", white: "White Dragon (白)"
      };
      breakdown.push({
        name: `${names[meld.tiles[0].kind.value]} Pong`,
        faan: 1,
      });
    }
  }

  // Seat Wind Pong - 1 faan
  for (const meld of allMelds) {
    if (
      (meld.type === "pong" || meld.type === "kong" || meld.type === "concealed_kong") &&
      meld.tiles[0].kind.type === "wind" &&
      meld.tiles[0].kind.value === ctx.seatWind
    ) {
      breakdown.push({ name: "Seat Wind (門風)", faan: 1 });
    }
  }

  // Round Wind Pong - 1 faan
  for (const meld of allMelds) {
    if (
      (meld.type === "pong" || meld.type === "kong" || meld.type === "concealed_kong") &&
      meld.tiles[0].kind.type === "wind" &&
      meld.tiles[0].kind.value === ctx.roundWind
    ) {
      breakdown.push({ name: "Round Wind (圈風)", faan: 1 });
    }
  }

  // Self-drawn (自摸) - 1 faan
  if (ctx.selfDrawn) {
    breakdown.push({ name: "Self-Drawn (自摸)", faan: 1 });
  }

  // Concealed Hand (門前清) - 1 faan
  if (isConcealed && !ctx.selfDrawn) {
    breakdown.push({ name: "Concealed Hand (門前清)", faan: 1 });
  }

  // All Chows (平糊) - 1 faan (only chi melds + non-honor pair)
  if (
    allMelds.length >= 4 &&
    allMelds.every((m) => m.type === "chi") &&
    ctx.pair.length === 2 &&
    !isHonorTile(ctx.pair[0])
  ) {
    breakdown.push({ name: "All Chows (平糊)", faan: 1 });
  }

  // Bonus tiles - 1 faan each matching seat
  for (const bonus of ctx.bonusTiles) {
    if (bonus.kind.type === "bonus") {
      const seatIndex = ["east", "south", "west", "north"].indexOf(ctx.seatWind);
      if (bonus.kind.index === seatIndex) {
        breakdown.push({ name: `Bonus Tile (花牌)`, faan: 1 });
      }
    }
  }

  // All bonus flowers or seasons - 2 faan
  const flowers = ctx.bonusTiles.filter(
    (t) => t.kind.type === "bonus" && t.kind.bonusType === "flower"
  );
  const seasons = ctx.bonusTiles.filter(
    (t) => t.kind.type === "bonus" && t.kind.bonusType === "season"
  );
  if (flowers.length === 4) {
    breakdown.push({ name: "All Flowers (花槓)", faan: 2 });
  }
  if (seasons.length === 4) {
    breakdown.push({ name: "All Seasons (季槓)", faan: 2 });
  }

  // Last Tile Draw (海底撈月) - 1 faan
  if (ctx.selfDrawn && ctx.wallRemaining === 0) {
    breakdown.push({ name: "Last Tile Draw (海底撈月)", faan: 1 });
  }

  // Kong Bloom (嶺上開花) - 1 faan (win on kong replacement draw)
  // Detected by the engine: selfDrawn after a kong

  // No Flowers (冇花) - 1 faan
  if (ctx.bonusTiles.length === 0) {
    breakdown.push({ name: "No Flowers (冇花)", faan: 1 });
  }

  const totalFaan = breakdown.reduce((sum, b) => sum + b.faan, 0);
  return { totalFaan, breakdown };
}

function checkLimitHands(ctx: ScoringContext): { name: string; faan: number } | null {
  const { hand, melds } = ctx;

  // Thirteen Orphans (十三幺) - 13 faan
  if (melds.length === 0 && isThirteenOrphansScoring(hand)) {
    return { name: "Thirteen Orphans (十三幺)", faan: 13 };
  }

  // Nine Gates (九蓮寶燈) - 13 faan
  if (melds.length === 0 && isNineGates(hand)) {
    return { name: "Nine Gates (九蓮寶燈)", faan: 13 };
  }

  // All Kongs (十八羅漢) - 13 faan
  const kongMelds = melds.filter((m) => m.type === "kong" || m.type === "concealed_kong");
  if (kongMelds.length === 4) {
    return { name: "All Kongs (十八羅漢)", faan: 13 };
  }

  // Great Winds (大四喜) - 13 faan
  const windPongs = melds.filter(
    (m) =>
      (m.type === "pong" || m.type === "kong" || m.type === "concealed_kong") &&
      m.tiles[0].kind.type === "wind"
  );
  if (windPongs.length === 4) {
    return { name: "Great Winds (大四喜)", faan: 13 };
  }

  // Small Winds (小四喜) - 10 faan
  if (
    windPongs.length === 3 &&
    ctx.pair.length === 2 &&
    ctx.pair[0].kind.type === "wind"
  ) {
    return { name: "Small Winds (小四喜)", faan: 10 };
  }

  // Great Dragons (大三元) - 8 faan
  const dragonPongs = melds.filter(
    (m) =>
      (m.type === "pong" || m.type === "kong" || m.type === "concealed_kong") &&
      m.tiles[0].kind.type === "dragon"
  );
  if (dragonPongs.length === 3) {
    return { name: "Great Dragons (大三元)", faan: 8 };
  }

  return null;
}

function isThirteenOrphansScoring(hand: Tile[]): boolean {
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
  for (const req of required) {
    if (!counts.has(req)) return false;
  }
  return true;
}

function isNineGates(hand: Tile[]): boolean {
  if (hand.length !== 14) return false;
  const suits = getUniqueSuits(hand);
  if (suits.size !== 1) return false;
  if (hand.some(isHonorTile)) return false;

  const values = hand
    .filter((t) => t.kind.type === "suit")
    .map((t) => (t.kind as { type: "suit"; suit: string; value: number }).value);

  const counts = new Map<number, number>();
  for (const v of values) {
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }

  // Base: 1112345678999 + one extra
  const baseReq: Record<number, number> = {
    1: 3, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 3,
  };

  let extra = 0;
  for (let v = 1; v <= 9; v++) {
    const have = counts.get(v) ?? 0;
    const need = baseReq[v];
    if (have < need) return false;
    extra += have - need;
  }

  return extra === 1;
}

function getUniqueSuits(tiles: Tile[]): Set<string> {
  const suits = new Set<string>();
  for (const t of tiles) {
    if (t.kind.type === "suit") {
      suits.add(t.kind.suit);
    }
  }
  return suits;
}
