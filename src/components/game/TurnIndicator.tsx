"use client";

import { GamePhase } from "@/lib/mahjong/types";

interface TurnIndicatorProps {
  currentSeat: number;
  mySeat: number;
  phase: GamePhase;
  playerNames: string[];
  lastDiscardSeat?: number | null;
  canClaim?: boolean;
}

const SEAT_WINDS = ["East", "South", "West", "North"];

export function TurnIndicator({
  currentSeat,
  mySeat,
  phase,
  playerNames,
  lastDiscardSeat,
  canClaim = false,
}: TurnIndicatorProps) {
  const isMyTurn = currentSeat === mySeat;
  const isClaiming = phase === "claiming";

  const phaseLabel: Record<GamePhase, string> = {
    dealing: "Dealing",
    drawing: "Draw phase",
    discarding: "Discard phase",
    claiming: "Claim window",
    finished: "Game over",
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div
        className={`rounded-full px-4 py-2 text-sm font-semibold border transition-all ${
          isClaiming
            ? canClaim
              ? "bg-warning/15 text-warning border-warning/30"
              : "bg-surface text-muted-foreground border-border-subtle"
            : isMyTurn
              ? "bg-accent/15 text-accent border-accent/30"
              : "bg-surface text-muted-foreground border-border-subtle"
        }`}
      >
        {isClaiming
          ? canClaim
            ? "Your claim window"
            : `Claim on ${
                playerNames[lastDiscardSeat ?? currentSeat] ||
                SEAT_WINDS[lastDiscardSeat ?? currentSeat]
              }'s discard`
          : isMyTurn
            ? "Your turn"
            : `${playerNames[currentSeat] || SEAT_WINDS[currentSeat]}'s turn`}
      </div>
      <div className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground font-semibold">
        {phaseLabel[phase]}
      </div>
    </div>
  );
}
