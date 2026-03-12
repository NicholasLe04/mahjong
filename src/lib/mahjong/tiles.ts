import { Tile, TileKind, Suit, WindValue, DragonValue } from "./types";

const SUITS: Suit[] = ["wan", "tong", "tiao"];
const WINDS: WindValue[] = ["east", "south", "west", "north"];
const DRAGONS: DragonValue[] = ["red", "green", "white"];

export function createFullTileSet(): Tile[] {
  const tiles: Tile[] = [];
  let id = 0;

  for (const suit of SUITS) {
    for (let value = 1; value <= 9; value++) {
      for (let copy = 0; copy < 4; copy++) {
        tiles.push({ id: id++, kind: { type: "suit", suit, value } });
      }
    }
  }

  for (const value of WINDS) {
    for (let copy = 0; copy < 4; copy++) {
      tiles.push({ id: id++, kind: { type: "wind", value } });
    }
  }

  for (const value of DRAGONS) {
    for (let copy = 0; copy < 4; copy++) {
      tiles.push({ id: id++, kind: { type: "dragon", value } });
    }
  }

  for (let i = 0; i < 4; i++) {
    tiles.push({ id: id++, kind: { type: "bonus", bonusType: "flower", index: i } });
  }
  for (let i = 0; i < 4; i++) {
    tiles.push({ id: id++, kind: { type: "bonus", bonusType: "season", index: i } });
  }

  return tiles;
}

export function shuffleTiles(tiles: Tile[]): Tile[] {
  const arr = [...tiles];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function tileKey(kind: TileKind): string {
  switch (kind.type) {
    case "suit":
      return `${kind.suit}_${kind.value}`;
    case "wind":
      return `wind_${kind.value}`;
    case "dragon":
      return `dragon_${kind.value}`;
    case "bonus":
      return `${kind.bonusType}_${kind.index}`;
  }
}

export function tileDisplayName(kind: TileKind): string {
  switch (kind.type) {
    case "suit": {
      const suitNames = { wan: "萬", tong: "筒", tiao: "條" };
      const numNames = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];
      return `${numNames[kind.value - 1]}${suitNames[kind.suit]}`;
    }
    case "wind": {
      const windNames = { east: "東", south: "南", west: "西", north: "北" };
      return windNames[kind.value];
    }
    case "dragon": {
      const dragonNames = { red: "中", green: "發", white: "白" };
      return dragonNames[kind.value];
    }
    case "bonus":
      return kind.bonusType === "flower" ? `花${kind.index + 1}` : `季${kind.index + 1}`;
  }
}

export function tilesMatch(a: TileKind, b: TileKind): boolean {
  return tileKey(a) === tileKey(b);
}

export function isBonusTile(tile: Tile): boolean {
  return tile.kind.type === "bonus";
}

export function isHonorTile(tile: Tile): boolean {
  return tile.kind.type === "wind" || tile.kind.type === "dragon";
}

export function isTerminalTile(tile: Tile): boolean {
  return tile.kind.type === "suit" && (tile.kind.value === 1 || tile.kind.value === 9);
}

export function isTerminalOrHonor(tile: Tile): boolean {
  return isHonorTile(tile) || isTerminalTile(tile);
}

export function sortHand(hand: Tile[]): Tile[] {
  return [...hand].sort((a, b) => {
    const ka = tileKey(a.kind);
    const kb = tileKey(b.kind);
    return ka.localeCompare(kb);
  });
}
