"use client";

import { motion } from "framer-motion";
import { useGameStore } from "@/store/game-store";
import { TileComponent } from "./Tile";
import { MeldDisplay } from "./MeldDisplay";

const SEAT_WINDS = ["East", "South", "West", "North"];

export function ScoreBoard() {
  const { publicState, seat, players } = useGameStore();

  if (!publicState?.winner) return null;

  const { winner } = publicState;
  const winnerName =
    players.find((p) => p.seatPosition === winner.seat)?.displayName ||
    SEAT_WINDS[winner.seat];
  const isMe = winner.seat === seat;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="w-full max-w-xl rounded-2xl border border-border bg-card/95 p-8 shadow-2xl"
      >
        <div className="text-center space-y-2">
          <h2 className="text-4xl font-semibold tracking-tight text-foreground">
            {isMe ? "You Win!" : `${winnerName} Wins!`}
          </h2>
          <p className="text-muted-foreground text-sm font-medium">
            {winner.selfDrawn ? "Self-drawn (自摸)" : "Won on discard"}
          </p>
        </div>

        <div className="mt-6 space-y-5">
          <div className="flex flex-wrap gap-1 justify-center rounded-xl border border-border-subtle bg-surface px-4 py-4">
            {winner.hand.map((tile) => (
              <TileComponent key={tile.id} tile={tile} small />
            ))}
          </div>

          {winner.melds.length > 0 && (
            <div className="flex justify-center">
              <MeldDisplay melds={winner.melds} small />
            </div>
          )}

          <div className="rounded-xl border border-border-subtle bg-white px-5 py-4 shadow-sm">
            <div className="text-center mb-4">
              <span className="text-5xl font-semibold text-accent">
                {winner.faan}
              </span>
              <span className="text-muted-foreground ml-2 text-lg font-semibold">
                faan
              </span>
            </div>
            <div className="space-y-2">
              {winner.faanBreakdown.map((item, i) => (
                <div
                  key={i}
                  className="flex justify-between rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm"
                >
                  <span className="font-medium text-foreground-muted">{item.name}</span>
                  <span className="font-mono font-bold text-accent">+{item.faan}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {publicState.players.map((p) => (
              <div
                key={p.seat}
                className={`rounded-xl border p-3 text-center transition-all ${
                  p.seat === winner.seat
                    ? "border-accent/50 bg-accent/10"
                    : "border-border-subtle bg-surface"
                }`}
              >
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-1">
                  {SEAT_WINDS[p.seat]}
                </div>
                <div className="text-xs font-semibold truncate text-foreground mb-1">
                  {players.find((pl) => pl.seatPosition === p.seat)?.displayName ||
                    `P${p.seat + 1}`}
                </div>
                <div
                  className={`font-mono text-sm font-bold ${
                    p.score >= 0 ? "text-success" : "text-error"
                  }`}
                >
                  {p.score >= 0 ? "+" : ""}
                  {p.score}
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
