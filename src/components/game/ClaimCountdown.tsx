"use client";

import { useEffect, useRef, useState } from "react";
import { useGameStore } from "@/store/game-store";
import { useGameActions } from "@/hooks/useGameActions";
import { CLAIM_WINDOW_MS } from "@/lib/mahjong/claims";

export function ClaimCountdown() {
  const { publicState, availableActions } = useGameStore();
  const { pass } = useGameActions();
  const [remaining, setRemaining] = useState<number | null>(null);
  const autoPassedKey = useRef<string | null>(null);

  useEffect(() => {
    if (publicState?.phase !== "claiming" || !publicState.claimDeadline) {
      autoPassedKey.current = null;
      return;
    }

    const deadline = new Date(publicState.claimDeadline).getTime();
    autoPassedKey.current = null;

    const tick = () => {
      const now = Date.now();
      const left = Math.max(0, deadline - now);
      setRemaining(left);

      if (
        left <= 0 &&
        availableActions.includes("pass") &&
        autoPassedKey.current !== publicState.claimDeadline
      ) {
        autoPassedKey.current = publicState.claimDeadline;
        pass();
      }
    };

    tick();
    const interval = setInterval(tick, 100);
    return () => clearInterval(interval);
  }, [publicState?.phase, publicState?.claimDeadline, availableActions, pass]);

  if (remaining === null || publicState?.phase !== "claiming") return null;

  const seconds = Math.ceil(remaining / 1000);
  const pct = publicState?.claimDeadline
    ? (remaining / CLAIM_WINDOW_MS) * 100
    : 0;

  return (
    <div className="w-full max-w-xs mx-auto mt-3">
      <div className="flex justify-between text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">
        <span>Claim window</span>
        <span className="font-mono text-foreground">{seconds}s</span>
      </div>
      <div className="h-2.5 bg-muted/60 rounded-full overflow-hidden border border-border-subtle shadow-sm">
        <div
          className="h-full bg-gradient-to-r from-accent via-accent to-success transition-all duration-100"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
