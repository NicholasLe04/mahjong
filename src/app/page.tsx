"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useGuestAuth } from "@/hooks/useGuestAuth";
import { useGameStore } from "@/store/game-store";
import { motion } from "framer-motion";

export default function Home() {
  const router = useRouter();
  const { isReady, userId, authError } = useGuestAuth();
  const setAuth = useGameStore((s) => s.setAuth);
  const setRoom = useGameStore((s) => s.setRoom);
  const [name, setName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"menu" | "join">("menu");

  const handleCreate = async () => {
    if (!name.trim() || !userId) return;
    setLoading(true);
    setError("");

    try {
      setAuth(userId, name.trim());
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name.trim() }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to create room");
        return;
      }

      const data = await res.json();
      setRoom({
        roomCode: data.room.code,
        roomId: data.room.id,
        playerId: data.player.id,
        hostPlayerId: data.room.host_player_id,
        isHost: data.room.host_player_id === data.player.id,
      });
      router.push(`/room/${data.room.code}`);
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!name.trim() || !joinCode.trim() || !userId) return;
    setLoading(true);
    setError("");

    try {
      setAuth(userId, name.trim());
      const code = joinCode.trim().toUpperCase();
      const res = await fetch(`/api/rooms/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name.trim() }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to join room");
        return;
      }

      const data = await res.json();
      setRoom({
        roomCode: data.room.code,
        roomId: data.room.id,
        playerId: data.player.id,
        hostPlayerId: data.room.host_player_id,
        isHost: data.room.host_player_id === data.player.id,
      });
      router.push(`/room/${code}`);
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center gap-4"
        >
          <div className="h-1.5 w-24 rounded-full bg-muted/80 overflow-hidden">
            <motion.div
              animate={{ x: ["-100%", "100%"] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              className="h-full w-1/2 rounded-full bg-accent"
            />
          </div>
          <span className="text-muted-foreground text-sm font-semibold tracking-wide">
            Preparing your table...
          </span>
        </motion.div>
      </div>
    );
  }

  if (authError) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md text-center space-y-4 rounded-2xl bg-card/95 border border-border p-8 shadow-lg"
        >
          <h1 className="text-2xl font-semibold text-foreground">Unable to Start Session</h1>
          <p className="text-error text-sm leading-relaxed">{authError}</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-6 py-12 sm:py-16">
      <div className="mx-auto w-full max-w-6xl">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground shadow-sm">
              Hong Kong Old Style
            </div>
            <div className="space-y-4">
              <h1 className="text-5xl sm:text-6xl font-semibold leading-tight tracking-tight text-foreground">
                Mahjong, refined for the modern table
              </h1>
              <p className="text-base sm:text-lg text-foreground-muted leading-relaxed max-w-xl">
                Start a private room, invite friends, and play a clean, readable
                Hong Kong ruleset with real-time updates and a calm, focused
                interface.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              {["Live rooms", "Zero installs", "Mobile-friendly"].map((chip) => (
                <span
                  key={chip}
                  className="inline-flex items-center rounded-full border border-border-subtle bg-surface px-4 py-1.5 text-xs font-semibold text-foreground"
                >
                  {chip}
                </span>
              ))}
            </div>
            <div className="pt-2 text-4xl font-semibold tracking-tight text-foreground">
              麻雀
              <span className="ml-3 text-sm font-semibold text-muted-foreground">
                Mahjong
              </span>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="w-full"
          >
            <div className="rounded-2xl bg-card/95 border border-border p-8 shadow-xl">
              <div className="mb-6 space-y-2">
                <h2 className="text-2xl font-semibold text-foreground">
                  {mode === "menu" ? "Create or join" : "Join a room"}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Use your display name so friends can recognize you.
                </p>
              </div>

              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    maxLength={20}
                    className="w-full rounded-xl border border-border bg-white/90 px-4 py-3 text-base text-foreground shadow-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
                  />
                </div>

                {mode === "menu" ? (
                  <div className="space-y-3 pt-1">
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      onClick={handleCreate}
                      disabled={!name.trim() || loading}
                      className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {loading ? "Creating..." : "Create Room"}
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setMode("join")}
                      disabled={!name.trim()}
                      className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-foreground transition hover:border-accent/40 hover:bg-card-hover disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Join Room
                    </motion.button>
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                        Room Code
                      </label>
                      <input
                        type="text"
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="ABCDEF"
                        maxLength={6}
                        className="w-full rounded-xl border border-border bg-white/90 px-4 py-3 text-center text-lg font-semibold tracking-[0.35em] text-foreground shadow-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
                      />
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      onClick={handleJoin}
                      disabled={!name.trim() || joinCode.length < 6 || loading}
                      className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {loading ? "Joining..." : "Join"}
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setMode("menu")}
                      className="w-full py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      ← Back to menu
                    </motion.button>
                  </div>
                )}

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error text-center"
                  >
                    {error}
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
