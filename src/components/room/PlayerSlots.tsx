"use client";

import { motion } from "framer-motion";

interface Player {
  id: string;
  displayName: string;
  seatPosition: number;
  isConnected: boolean;
}

const WIND_LABELS = ["East", "South", "West", "North"];

export function PlayerSlots({
  players,
  hostId,
}: {
  players: Player[];
  hostId: string | null;
}) {
  const seats = [0, 1, 2, 3];

  return (
    <div className="grid grid-cols-2 gap-4">
      {seats.map((seat) => {
        const player = players.find((p) => p.seatPosition === seat);
        return (
          <motion.div
            key={seat}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: seat * 0.05, type: "spring", stiffness: 400, damping: 25 }}
            className={`rounded-xl border p-4 transition-all ${
              player
                ? "bg-white/90 border-border shadow-sm"
                : "bg-muted/40 border-border-subtle border-dashed"
            }`}
          >
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">
              {WIND_LABELS[seat]}
            </div>
            {player ? (
              <div className="flex items-center gap-2.5">
                <div
                  className={`h-2.5 w-2.5 rounded-full shrink-0 transition-all ${
                    player.isConnected
                      ? "bg-success shadow-[0_0_10px_rgba(21,128,61,0.4)]"
                      : "bg-muted-foreground/40"
                  }`}
                />
                <span className="font-semibold text-foreground truncate flex-1">
                  {player.displayName}
                </span>
                {player.id === hostId && (
                  <span className="rounded-full border border-border bg-accent-subtle px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                    Host
                  </span>
                )}
              </div>
            ) : (
              <div className="text-muted-foreground text-sm font-medium">
                Waiting...
              </div>
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
