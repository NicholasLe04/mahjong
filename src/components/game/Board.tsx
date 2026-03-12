"use client";

import { useEffect, useRef } from "react";
import { useGameStore } from "@/store/game-store";
import { useGameActions } from "@/hooks/useGameActions";
import { Hand } from "./Hand";
import { DiscardPool } from "./DiscardPool";
import { MeldDisplay } from "./MeldDisplay";
import { WallCounter } from "./WallCounter";
import { TurnIndicator } from "./TurnIndicator";
import { ActionBar } from "./ActionBar";
import { ScoreBoard } from "./ScoreBoard";
import { ClaimCountdown } from "./ClaimCountdown";
import { TileComponent } from "./Tile";
import { motion } from "framer-motion";

const SEAT_WINDS = ["East", "South", "West", "North"];

export function Board() {
  const { hand, seat, publicState, players, availableActions } = useGameStore();
  const { draw, discard, pass, isSubmitting, pendingAction } = useGameActions();
  const autoDrawKeyRef = useRef<string | null>(null);
  const autoPassKeyRef = useRef<string | null>(null);
  const currentTurnSeat = publicState?.currentTurnSeat;
  const phase = publicState?.phase;
  const version = publicState?.version;

  useEffect(() => {
    if (!publicState || seat === null) {
      return;
    }

    const canAutoDraw =
      availableActions.includes("draw") &&
      publicState.currentTurnSeat === seat &&
      publicState.phase === "drawing";

    if (!canAutoDraw || isSubmitting) {
      return;
    }

    const autoDrawKey = `${publicState.version}:${publicState.currentTurnSeat}:${publicState.phase}`;
    if (autoDrawKeyRef.current === autoDrawKey) {
      return;
    }

    autoDrawKeyRef.current = autoDrawKey;

    void draw().then((didSubmit) => {
      if (!didSubmit) {
        autoDrawKeyRef.current = null;
      }
    });
  }, [
    availableActions,
    draw,
    isSubmitting,
    currentTurnSeat,
    phase,
    publicState,
    seat,
    version,
  ]);

  // Auto-pass when player has no claim choice (only pass available)
  const canOnlyPass =
    publicState?.phase === "claiming" &&
    availableActions.length === 1 &&
    availableActions[0] === "pass";

  useEffect(() => {
    if (!canOnlyPass || !publicState || isSubmitting) return;

    const key = `${publicState.version}:${publicState.claimDeadline ?? "none"}`;
    if (autoPassKeyRef.current === key) return;

    autoPassKeyRef.current = key;
    void pass().then((didSubmit) => {
      if (!didSubmit) autoPassKeyRef.current = null;
    });
  }, [canOnlyPass, isSubmitting, pass, publicState]);

  if (!publicState || seat === null) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="flex flex-col items-center gap-4">
          <div className="h-1.5 w-24 rounded-full bg-muted/80 overflow-hidden">
            <motion.div
              animate={{ x: ["-100%", "100%"] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              className="h-full w-1/2 rounded-full bg-accent"
            />
          </div>
          <span className="text-muted-foreground text-sm font-semibold tracking-wide">
            Loading game...
          </span>
        </div>
      </div>
    );
  }

  // Rotate player order so current player is at bottom (index 0)
  const rotatedPlayers = [0, 1, 2, 3].map(
    (i) => publicState.players[(seat + i) % 4]
  );
  const playerNames = publicState.players.map(
    (p) =>
      players.find((pl) => pl.seatPosition === p.seat)?.displayName ||
      SEAT_WINDS[p.seat]
  );

  const [bottom, right, top, left] = rotatedPlayers;
  const canClaim =
    !canOnlyPass &&
    publicState.phase === "claiming" &&
    ["chi", "pong", "kong", "win", "pass"].some((action) =>
      availableActions.includes(action as (typeof availableActions)[number])
    );

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden overflow-y-auto">
      {publicState.phase === "finished" && <ScoreBoard />}

      <div className="mx-auto flex w-full max-w-[var(--game-max-width)] items-center justify-between gap-4 border-b border-border px-[var(--game-shell-padding)] py-4 bg-card/85 backdrop-blur-xl shadow-sm">
        <TurnIndicator
          currentSeat={publicState.currentTurnSeat}
          mySeat={seat}
          phase={publicState.phase}
          playerNames={playerNames}
          lastDiscardSeat={publicState.lastDiscard?.seat}
          canClaim={canClaim}
        />
        <div className="flex flex-wrap justify-end gap-x-3 gap-y-2 text-sm">
          {publicState.players.map((p) => (
            <div
              key={p.seat}
              className="flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-3 py-1"
            >
              <span
                className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${
                  p.seat === publicState.currentTurnSeat
                    ? "text-accent"
                    : "text-muted-foreground"
                }`}
              >
                {SEAT_WINDS[p.seat]}
              </span>
              <span className="font-mono text-xs font-bold text-foreground">
                {p.score >= 0 ? "+" : ""}
                {p.score}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-[var(--game-max-width)] flex-1 flex-col px-[var(--game-shell-padding)] pb-[var(--game-shell-padding)] pt-4">
        <div className="game-table flex-1">
          <div className="col-span-3 flex min-h-0 flex-col items-center gap-[var(--game-gap-tight)] pb-[var(--game-gap)]">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground bg-surface px-3 py-1.5 rounded-full border border-border-subtle">
              {playerNames[(seat + 2) % 4]} ({SEAT_WINDS[(seat + 2) % 4]})
            </div>
            <div className="flex max-w-full flex-wrap justify-center gap-[var(--game-tile-gap)]">
              {Array.from({ length: top.handSize }).map((_, i) => (
                <TileComponent key={i} faceDown size="compact" />
              ))}
            </div>
            <MeldDisplay melds={top.melds} small />
            <DiscardPool tiles={top.discards} />
          </div>

          <div className="game-side-player pr-[var(--game-gap)]">
            <div className="mb-2 -rotate-90 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground bg-surface px-2.5 py-1 rounded-full border border-border-subtle">
              {playerNames[(seat + 3) % 4]}
            </div>
            <div className="flex flex-col gap-[var(--game-tile-gap)]">
              {Array.from({ length: left.handSize }).map((_, i) => (
                <TileComponent key={i} faceDown size="compact" />
              ))}
            </div>
            <MeldDisplay melds={left.melds} small />
            {left.discards.length > 0 && (
              <DiscardPool tiles={left.discards} layout="side" />
            )}
          </div>

          <div className="flex min-w-0 items-center justify-center">
            <div className="game-center-zone">
              <WallCounter
                remaining={publicState.wallRemaining}
                roundWind={publicState.roundWind}
                roundNumber={publicState.roundNumber}
              />

              {publicState.lastDiscard && publicState.phase === "claiming" && (
                <motion.div
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className="absolute bottom-4 left-1/2 -translate-x-1/2"
                >
                  <div className="relative rounded-xl border border-warning/40 bg-white/95 px-2.5 pb-2.5 pt-6 shadow-xl">
                    <TileComponent tile={publicState.lastDiscard.tile} size="default" />
                    <div className="absolute left-1/2 top-1.5 -translate-x-1/2 rounded-full bg-warning px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                      Claim
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          </div>

          <div className="game-side-player pl-[var(--game-gap)]">
            <div className="mb-2 rotate-90 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground bg-surface px-2.5 py-1 rounded-full border border-border-subtle">
              {playerNames[(seat + 1) % 4]}
            </div>
            <div className="flex flex-col gap-[var(--game-tile-gap)]">
              {Array.from({ length: right.handSize }).map((_, i) => (
                <TileComponent key={i} faceDown size="compact" />
              ))}
            </div>
            <MeldDisplay melds={right.melds} small />
            {right.discards.length > 0 && (
              <DiscardPool tiles={right.discards} layout="side" />
            )}
          </div>
          <div className="col-span-3 mt-auto flex flex-col items-center gap-3 rounded-2xl border border-border bg-card/85 px-4 py-4 shadow-md">
            {bottom.bonusTiles.length > 0 && (
              <div className="flex max-w-full flex-wrap justify-center gap-[var(--game-tile-gap)]">
                {bottom.bonusTiles.map((tile) => (
                  <TileComponent key={tile.id} tile={tile} size="compact" />
                ))}
              </div>
            )}

            <MeldDisplay melds={bottom.melds} />

            {bottom.discards.length > 0 && (
              <DiscardPool
                tiles={bottom.discards}
                highlight={
                  publicState.lastDiscard?.seat === seat
                    ? publicState.lastDiscard.tile.id
                    : undefined
                }
              />
            )}

            <div className="w-full max-w-4xl rounded-xl border border-border-subtle bg-surface px-4 py-3 shadow-sm">
              <ActionBar canOnlyPass={canOnlyPass} />
              {!canOnlyPass && <ClaimCountdown />}
            </div>

            <Hand tiles={hand} interactive onDiscard={discard} />

            <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs">
              <span className="rounded-full border border-border bg-white px-3 py-1.5 font-semibold text-foreground">
                {playerNames[seat]} ({SEAT_WINDS[seat]}) - You
              </span>
              {isSubmitting && pendingAction && (
                <span className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-medium text-muted-foreground">
                  {pendingAction}...
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
