"use client";

import { Tile } from "@/lib/mahjong/types";
import { TileComponent } from "./Tile";
import { useGameStore } from "@/store/game-store";
import { useGameActions } from "@/hooks/useGameActions";

interface HandProps {
  tiles: Tile[];
  interactive?: boolean;
  onDiscard?: (tile: Tile) => void;
}

export function Hand({ tiles, interactive = false, onDiscard }: HandProps) {
  const availableActions = useGameStore((state) => state.availableActions);
  const { isSubmitting } = useGameActions();
  const canDiscard = availableActions.includes("discard");

  const handleClick = (tile: Tile) => {
    if (!interactive || !canDiscard || isSubmitting) return;
    onDiscard?.(tile);
  };

  return (
    <div className="flex max-w-full flex-wrap items-end justify-center gap-[var(--game-tile-gap)]">
      {tiles.map((tile) => (
        <TileComponent
          key={tile.id}
          tile={tile}
          size="large"
          disabled={isSubmitting}
          onClick={interactive ? () => handleClick(tile) : undefined}
        />
      ))}
    </div>
  );
}
