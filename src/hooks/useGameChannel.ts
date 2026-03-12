"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useGameStore } from "@/store/game-store";
import { GameAction, PublicGameState, Tile } from "@/lib/mahjong/types";

export function useGameChannel(roomCode: string | null) {
  const setGameStarted = useGameStore((s) => s.setGameStarted);
  const hydrateGameSnapshot = useGameStore((s) => s.hydrateGameSnapshot);
  const setPlayers = useGameStore((s) => s.setPlayers);
  const channelRef = useRef<ReturnType<
    ReturnType<typeof createClient>["channel"]
  > | null>(null);

  useEffect(() => {
    if (!roomCode) return;

    const supabase = createClient();
    const channel = supabase.channel(`room:${roomCode}`, {
      config: { broadcast: { self: true } },
    });

    channel
      .on("broadcast", { event: "game-update" }, (payload) => {
        const publicState = payload.payload.publicState as PublicGameState;
        const currentVersion = useGameStore.getState().publicState?.version ?? -1;
        if (publicState.version <= currentVersion) {
          return;
        }

        void syncSnapshot(roomCode, hydrateGameSnapshot);
      })
      .on("broadcast", { event: "game-start" }, (payload) => {
        const { gameId: gId } = payload.payload;
        if (!gId) return;

        fetchHand(gId).then((data) => {
          if (!data || useGameStore.getState().roomCode !== roomCode) {
            return;
          }

          if (useGameStore.getState().gameId && useGameStore.getState().gameId !== gId) {
            return;
          }

          if (data) {
            setGameStarted({
              gameId: gId,
              seat: data.seat,
              hand: data.hand,
              publicState: data.publicState,
              availableActions: data.availableActions,
            });
          }
        });
      })
      .on("broadcast", { event: "player-joined" }, (payload) => {
        if (payload.payload?.players) {
          setPlayers(payload.payload.players);
        }
      })
      .on("broadcast", { event: "player-left" }, (payload) => {
        if (payload.payload?.players) {
          setPlayers(payload.payload.players);
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void syncSnapshot(roomCode, hydrateGameSnapshot);
        }
      });

    channelRef.current = channel;

    const handleVisibility = () => {
      if (!document.hidden) {
        void syncSnapshot(roomCode, hydrateGameSnapshot);
      }
    };

    const handleOnline = () => {
      void syncSnapshot(roomCode, hydrateGameSnapshot);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [
    roomCode,
    hydrateGameSnapshot,
    setGameStarted,
    setPlayers,
  ]);

  return channelRef;
}

async function fetchHand(gameId: string) {
  try {
    const res = await fetch(`/api/games/${gameId}/hand`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function syncSnapshot(
  roomCode: string,
  hydrateGameSnapshot: (data: {
    gameId?: string | null;
    seat: number;
    hand: Tile[];
    publicState: PublicGameState;
    availableActions: GameAction["type"][];
  }) => void
) {
  const { gameId, userId } = useGameStore.getState();
  if (!userId) return;

  if (gameId) {
    const data = await fetchHand(gameId);
    const currentVersion = useGameStore.getState().publicState?.version ?? -1;
    if (
      data &&
      data.publicState.version > currentVersion &&
      useGameStore.getState().gameId === gameId &&
      useGameStore.getState().roomCode === roomCode
    ) {
      hydrateGameSnapshot({
        gameId,
        seat: data.seat,
        hand: data.hand,
        publicState: data.publicState,
        availableActions: data.availableActions,
      });
    }
    return;
  }

  const roomSnapshot = await fetchRoom(roomCode);
  if (!roomSnapshot?.room) {
    return;
  }

  if (roomSnapshot.room.status !== "playing") {
    return;
  }

  const data = await fetchRoomGame(roomCode);
  const currentVersion = useGameStore.getState().publicState?.version ?? -1;
  if (
    data &&
    data.publicState.version > currentVersion &&
    useGameStore.getState().roomCode === roomCode
  ) {
    hydrateGameSnapshot({
      gameId: data.gameId,
      seat: data.seat,
      hand: data.hand,
      publicState: data.publicState,
      availableActions: data.availableActions,
    });
  }
}

async function fetchRoomGame(roomCode: string) {
  try {
    const res = await fetch(`/api/rooms/${roomCode}/game`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchRoom(roomCode: string) {
  try {
    const res = await fetch(`/api/rooms/${roomCode}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

