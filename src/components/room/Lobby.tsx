"use client";

import { useState } from "react";
import { useGameStore } from "@/store/game-store";
import { InviteLink } from "./InviteLink";
import { PlayerSlots } from "./PlayerSlots";
import { motion } from "framer-motion";

export function Lobby() {
  const { roomCode, hostPlayerId, isHost, players } = useGameStore();
  const setGameStarted = useGameStore((s) => s.setGameStarted);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleStart = async () => {
    if (!roomCode) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/rooms/${roomCode}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to start");
        return;
      }

      setGameStarted({
        gameId: data.gameId,
        seat: data.seat,
        hand: data.hand,
        publicState: data.publicState,
        availableActions: data.availableActions ?? [],
      });
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (!roomCode) return null;

  const connectedPlayers = players.filter((player) => player.isConnected).length;

  return (
    <div className="min-h-screen px-6 py-10 sm:py-14">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="mx-auto w-full max-w-5xl"
      >
        <div className="rounded-2xl bg-card/95 border border-border p-8 shadow-xl space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-foreground">
                Game Lobby
              </h2>
              <p className="text-sm text-muted-foreground">
                Waiting for players to join the table.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Room {roomCode}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-5">
              <InviteLink code={roomCode} />
              {!isHost && (
                <div className="rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm text-muted-foreground">
                  Waiting for the host to start the game.
                </div>
              )}
              {isHost && (
                <div className="rounded-xl border border-border-subtle bg-surface px-4 py-3 text-sm text-muted-foreground">
                  You are the host. Start the game when all players are ready.
                </div>
              )}
            </div>

            <div className="space-y-5">
              <PlayerSlots
                players={players.map((p) => ({
                  id: p.id,
                  displayName: p.displayName,
                  seatPosition: p.seatPosition,
                  isConnected: p.isConnected,
                }))}
                hostId={hostPlayerId}
              />

              {isHost && (
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  onClick={handleStart}
                  disabled={connectedPlayers < 4 || loading}
                  className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {loading
                    ? "Starting..."
                    : connectedPlayers < 4
                      ? `Waiting for ${4 - connectedPlayers} more player${4 - connectedPlayers !== 1 ? "s" : ""}...`
                      : "Start Game"}
                </motion.button>
              )}
            </div>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-error text-sm text-center"
            >
              {error}
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
