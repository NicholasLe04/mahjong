"use client";

import { Tile } from "@/lib/mahjong/types";
import { TileComponent } from "./Tile";
import { motion } from "framer-motion";

interface DiscardPoolProps {
  tiles: Tile[];
  highlight?: number;
  layout?: "table" | "side";
}

export function DiscardPool({
  tiles,
  highlight,
  layout = "table",
}: DiscardPoolProps) {
  const containerClass =
    layout === "side"
      ? "grid max-w-[calc(var(--game-tile-compact-w)*2+var(--game-tile-gap))] grid-cols-2 gap-[var(--game-tile-gap)]"
      : "flex max-w-full flex-wrap justify-center gap-[var(--game-tile-gap)]";

  return (
    <div className={containerClass}>
      {tiles.map((tile) => (
        <motion.div
          key={tile.id}
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          <TileComponent
            tile={tile}
            size="compact"
            className={
              highlight === tile.id
                ? "ring-2 ring-warning/50 shadow-md"
                : "opacity-90"
            }
          />
        </motion.div>
      ))}
    </div>
  );
}
