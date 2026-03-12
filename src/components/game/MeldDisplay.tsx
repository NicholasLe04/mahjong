"use client";

import { Meld } from "@/lib/mahjong/types";
import { TileComponent } from "./Tile";

interface MeldDisplayProps {
  melds: Meld[];
  small?: boolean;
}

export function MeldDisplay({ melds, small = false }: MeldDisplayProps) {
  if (melds.length === 0) return null;

  return (
    <div className="flex max-w-full flex-wrap justify-center gap-3">
      {melds.map((meld, i) => (
        <div key={i} className="flex gap-[1px] rounded-md overflow-hidden shadow-sm">
          {meld.tiles.map((tile, j) => (
            <TileComponent
              key={tile.id}
              tile={tile}
              size={small ? "compact" : "default"}
              faceDown={meld.type === "concealed_kong" && j > 0 && j < 3}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
