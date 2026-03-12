"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { useGuestAuth } from "@/hooks/useGuestAuth";
import { useGameStore } from "@/store/game-store";
import { useGameChannel } from "@/hooks/useGameChannel";
import { Lobby } from "@/components/room/Lobby";
import { Board } from "@/components/game/Board";

export default function RoomPage() {
  const { code } = useParams<{ code: string }>();
  const targetCode = code.toUpperCase();
  const { isReady, userId, authError } = useGuestAuth();
  const {
    roomCode,
    gameId,
    displayName,
    setRoom,
    setPlayers,
    resetRoomState,
  } = useGameStore();
  const [joining, setJoining] = useState(false);
  const [needsName, setNeedsName] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useGameChannel(roomCode === targetCode ? roomCode : null);

  // Poll for player list while in lobby
  const pollPlayers = useCallback(async () => {
    if (!roomCode) return;
    try {
      const res = await fetch(`/api/rooms/${roomCode}`);
      if (!res.ok) return;
      const data = await res.json();
      const allPlayers = mapPlayers(data.room.players);
      setPlayers(allPlayers);

      // If room switched to playing, check for active game
      if (data.room.status === "playing" && !useGameStore.getState().gameId) {
        const gamesRes = await fetch(`/api/rooms/${roomCode}?t=${Date.now()}`);
        if (gamesRes.ok) {
          const gData = await gamesRes.json();
          if (gData.room.status === "playing") {
            // Game started via broadcast — if we missed it, fetch game state
            await fetchActiveGame(roomCode);
          }
        }
      }
    } catch {
      // ignore polling errors
    }
  }, [roomCode, setPlayers]);

  useEffect(() => {
    if (roomCode === targetCode && !gameId) {
      pollPlayers();
      pollingRef.current = setInterval(pollPlayers, 3000);
    }
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [roomCode, targetCode, gameId, pollPlayers]);

  useEffect(() => {
    if (!userId || roomCode !== targetCode) return;

    const syncPresence = async (isConnected: boolean) => {
      try {
        await fetch(`/api/rooms/${targetCode}/presence`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isConnected }),
          keepalive: true,
        });
      } catch {
        // Best-effort presence
      }
    };

    void syncPresence(true);
    const interval = setInterval(() => {
      void syncPresence(true);
    }, 15000);

    const handleVisibility = () => {
      void syncPresence(!document.hidden);
    };

    const handlePageHide = () => {
      void syncPresence(false);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      void syncPresence(false);
    };
  }, [roomCode, targetCode, userId]);

  useEffect(() => {
    if (!isReady) return;
    if (roomCode && roomCode !== targetCode) {
      resetRoomState();
    }
  }, [isReady, roomCode, resetRoomState, targetCode]);

  // Auto-join on page load
  useEffect(() => {
    if (!isReady || !userId) return;
    if (roomCode === targetCode) return;

    if (!displayName) {
      setNeedsName(true);
      return;
    }

    void joinRoom(targetCode, displayName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, userId, targetCode, roomCode, displayName]);

  const joinRoom = async (roomCode: string, dispName: string) => {
    setJoining(true);
    setError("");

    try {
      const res = await fetch(`/api/rooms/${roomCode}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: dispName }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Failed to join");
        return false;
      }

      const data = await res.json();
      const { room, player } = data;

      setRoom({
        roomCode: room.code,
        roomId: room.id,
        playerId: player.id,
        hostPlayerId: room.host_player_id ?? room.hostPlayerId ?? null,
        isHost: (room.host_player_id ?? room.hostPlayerId ?? null) === player.id,
      });

      // Fetch full player list
      const roomRes = await fetch(`/api/rooms/${room.code}`);
      if (roomRes.ok) {
        const roomData = await roomRes.json();
        setPlayers(mapPlayers(roomData.room.players));

        if (roomData.room.status === "playing") {
          await fetchActiveGame(room.code);
        }
      }

      return true;
    } catch {
      setError("Something went wrong");
      return false;
    } finally {
      setJoining(false);
    }
  };

  const fetchActiveGame = async (code: string) => {
    try {
      const res = await fetch(`/api/rooms/${code}/game`);
      if (res.ok) {
        const data = await res.json();
        if (data.gameId) {
          useGameStore.getState().setGameStarted({
            gameId: data.gameId,
            seat: data.seat,
            hand: data.hand,
            publicState: data.publicState,
            availableActions: data.availableActions,
          });
        }
      }
    } catch {
      // ignore
    }
  };

  const handleNameSubmit = async () => {
    if (!name.trim() || !userId) return;
    useGameStore.getState().setAuth(userId, name.trim());
    const joined = await joinRoom(targetCode, name.trim());
    if (joined) {
      setNeedsName(false);
    }
  };

  if (!isReady) {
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
            Loading room...
          </span>
        </div>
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
          <h2 className="text-2xl font-semibold text-foreground">Unable to Join Room</h2>
          <p className="text-error text-sm leading-relaxed">{authError}</p>
        </motion.div>
      </div>
    );
  }

  if (needsName) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="rounded-2xl bg-card/95 border border-border p-8 shadow-xl space-y-5">
            <div className="text-center space-y-2">
              <h2 className="text-2xl font-semibold text-foreground">Join the Room</h2>
              <p className="text-muted-foreground text-sm font-medium">
                Enter your name to join room{" "}
                <span className="font-mono font-bold text-accent">{targetCode}</span>
              </p>
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Display Name"
              maxLength={20}
              className="w-full rounded-xl border border-border bg-white/90 px-4 py-3 text-base text-foreground shadow-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
              onKeyDown={(e) => e.key === "Enter" && handleNameSubmit()}
              autoFocus
            />
            <button
              onClick={handleNameSubmit}
              disabled={!name.trim() || joining}
              className="w-full rounded-xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {joining ? "Joining..." : "Join"}
            </button>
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
        </motion.div>
      </div>
    );
  }

  if (joining) {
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
            Joining room...
          </span>
        </div>
      </div>
    );
  }

  if (error && !roomCode) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="rounded-2xl bg-card/95 border border-border p-8 shadow-xl space-y-5 text-center">
            <h2 className="text-2xl font-semibold text-foreground">Unable to Join Room</h2>
            <div className="rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-error text-sm">
              {error}
            </div>
            <button
              onClick={() => {
                setError("");
                setNeedsName(true);
              }}
              className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm font-semibold text-foreground transition hover:border-accent/40 hover:bg-card-hover"
            >
              Try Again
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  if (gameId) {
    return <Board />;
  }

  return <Lobby />;
}

function mapPlayers(
  rows: {
    id: string;
    display_name: string;
    seat_position: number;
    is_connected: boolean;
  }[]
) {
  return rows.map((p) => ({
    id: p.id,
    displayName: p.display_name,
    seatPosition: p.seat_position,
    isConnected: p.is_connected,
  }));
}
