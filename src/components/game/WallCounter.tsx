"use client";

import { WindValue } from "@/lib/mahjong/types";

interface WallCounterProps {
  remaining: number;
  roundWind: WindValue;
  roundNumber: number;
}

const WIND_CHARS: Record<WindValue, string> = {
  east: "東",
  south: "南",
  west: "西",
  north: "北",
};

export function WallCounter({
  remaining,
  roundWind,
  roundNumber,
}: WallCounterProps) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="text-4xl font-semibold text-accent drop-shadow-[0_6px_18px_rgba(15,118,110,0.25)]">
        {WIND_CHARS[roundWind]}
      </div>
      <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        Round {roundNumber}
      </div>
      <div className="mt-1 rounded-full border border-border-subtle bg-white px-4 py-2 shadow-sm">
        <span className="text-sm font-mono font-bold text-foreground">
          {remaining}
        </span>
        <span className="text-xs text-muted-foreground ml-1.5 font-medium">
          tiles
        </span>
      </div>
    </div>
  );
}
