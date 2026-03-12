"use client";

import { motion } from "framer-motion";
import { Tile as TileType, TileKind } from "@/lib/mahjong/types";

interface TileProps {
  tile?: TileType;
  faceDown?: boolean;
  small?: boolean;
  size?: "compact" | "default" | "large";
  selected?: boolean;
  disabled?: boolean;
  pressed?: boolean;
  onClick?: () => void;
  className?: string;
}

function getTileColor(kind: TileKind): string {
  switch (kind.type) {
    case "suit":
      return kind.suit === "wan"
        ? "text-red-500"
        : kind.suit === "tiao"
          ? "text-emerald-600"
          : "text-blue-500";
    case "wind":
      return "text-slate-500";
    case "dragon":
      return kind.value === "red"
        ? "text-red-500"
        : kind.value === "green"
          ? "text-emerald-600"
          : "text-slate-500";
    case "bonus":
      return kind.bonusType === "flower" ? "text-rose-500" : "text-amber-500";
  }
}

function getSuitLabel(kind: TileKind): string | null {
  if (kind.type !== "suit") return null;
  const labels = { wan: "萬", tong: "筒", tiao: "條" };
  return labels[kind.suit];
}

function getValueLabel(kind: TileKind): string {
  switch (kind.type) {
    case "suit": {
      const nums = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];
      return nums[kind.value - 1];
    }
    case "wind": {
      const winds = { east: "東", south: "南", west: "西", north: "北" };
      return winds[kind.value];
    }
    case "dragon": {
      const dragons = { red: "中", green: "發", white: "白" };
      return dragons[kind.value];
    }
    case "bonus":
      return kind.bonusType === "flower" ? `花` : `季`;
  }
}

export function TileComponent({
  tile,
  faceDown = false,
  small = false,
  size,
  selected = false,
  disabled = false,
  pressed = false,
  onClick,
  className = "",
}: TileProps) {
  const resolvedSize = size ?? (small ? "compact" : "default");
  const sizeClasses = {
    compact: {
      box: "w-[var(--game-tile-compact-w)] h-[var(--game-tile-compact-h)] rounded-[0.55rem]",
      value: "text-[0.8rem]",
      suit: "text-[0.42rem]",
    },
    default: {
      box: "w-[var(--game-tile-default-w)] h-[var(--game-tile-default-h)] rounded-[0.65rem]",
      value: "text-[1rem]",
      suit: "text-[0.55rem]",
    },
    large: {
      box: "w-[var(--game-tile-large-w)] h-[var(--game-tile-large-h)] rounded-[0.7rem]",
      value: "text-[1.15rem]",
      suit: "text-[0.62rem]",
    },
  }[resolvedSize];
  const interactive = Boolean(onClick) && !disabled;

  if (faceDown || !tile) {
    return (
      <div
        className={`${sizeClasses.box} border border-teal-700/40 bg-gradient-to-br from-teal-700 via-teal-900 to-slate-950 shadow-md ${className}`}
        style={{
          backgroundImage:
            "repeating-linear-gradient(45deg, transparent, transparent 2px, rgba(0,0,0,0.08) 2px, rgba(0,0,0,0.08) 4px)",
        }}
      />
    );
  }

  const color = getTileColor(tile.kind);
  const value = getValueLabel(tile.kind);
  const suitLabel = getSuitLabel(tile.kind);

  return (
    <motion.button
      whileHover={interactive ? { y: -4 } : undefined}
      transition={{ type: "spring", stiffness: 450, damping: 22 }}
      whileTap={interactive ? { scale: 0.96, y: 0 } : undefined}
      onClick={onClick}
      disabled={!interactive}
      className={`${sizeClasses.box} flex flex-col items-center justify-center border bg-gradient-to-b from-white via-stone-50 to-stone-100 shadow-md select-none transition-[transform,opacity,box-shadow,border-color] ${
        selected
          ? "border-accent ring-2 ring-accent/30 -translate-y-2 shadow-[0_12px_28px_rgba(15,118,110,0.2)]"
          : "border-stone-200"
      } ${pressed ? "scale-[0.98] opacity-85" : ""} ${
        interactive ? "cursor-pointer hover:shadow-lg active:scale-[0.96]" : "cursor-default"
      } ${disabled ? "pointer-events-none opacity-50" : ""} ${className}`}
    >
      <span className={`${color} ${sizeClasses.value} font-bold leading-none drop-shadow-sm`}>
        {value}
      </span>
      {suitLabel && (
        <span className={`${color} ${sizeClasses.suit} mt-0.5 leading-none font-semibold`}>
          {suitLabel}
        </span>
      )}
    </motion.button>
  );
}
