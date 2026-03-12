"use client";

import { useCallback } from "react";
import { useGameStore } from "@/store/game-store";
import { GameAction, Tile } from "@/lib/mahjong/types";

export function useGameActions() {
  const gameId = useGameStore((state) => state.gameId);
  const seat = useGameStore((state) => state.seat);
  const updateFromAction = useGameStore((state) => state.updateFromAction);
  const hydrateGameSnapshot = useGameStore((state) => state.hydrateGameSnapshot);
  const setPendingAction = useGameStore((state) => state.setPendingAction);
  const pendingAction = useGameStore((state) => state.pendingAction);
  const isSubmitting = useGameStore((state) => state.isSubmitting);

  const sendAction = useCallback(
    async (
      type: GameAction["type"],
      tile?: Tile,
      meldTiles?: Tile[]
    ) => {
      if (!gameId || useGameStore.getState().isSubmitting) return false;

      setPendingAction(type);

      try {
        const res = await fetch(`/api/games/${gameId}/action`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, tile, meldTiles }),
        });

        if (!res.ok) {
          const err = await res.json();
          if (
            res.status === 409 &&
            err.publicState &&
            err.hand &&
            err.availableActions &&
            useGameStore.getState().gameId === gameId
          ) {
            hydrateGameSnapshot({
              gameId,
              seat: useGameStore.getState().seat ?? 0,
              hand: err.hand,
              publicState: err.publicState,
              availableActions: err.availableActions,
            });
            return true;
          }

          const snapshot = await fetchSnapshot(gameId);
          if (snapshot && useGameStore.getState().gameId === gameId) {
            hydrateGameSnapshot({
              gameId,
              seat: snapshot.seat,
              hand: snapshot.hand,
              publicState: snapshot.publicState,
              availableActions: snapshot.availableActions,
            });
          }

          if (res.status !== 409) {
            console.error("Action error:", err);
          }
          return false;
        }

        const data = await res.json();
        if (useGameStore.getState().gameId !== gameId) {
          return false;
        }

        updateFromAction({
          publicState: data.publicState,
          hand: data.hand,
          availableActions: data.availableActions,
        });
        return true;
      } catch (error) {
        console.error("Action request failed:", error);
        return false;
      } finally {
        setPendingAction(null);
      }
    },
    [gameId, hydrateGameSnapshot, setPendingAction, updateFromAction]
  );

  const draw = useCallback(() => sendAction("draw"), [sendAction]);

  const discard = useCallback(
    (tile: Tile) => sendAction("discard", tile),
    [sendAction]
  );

  const chi = useCallback(
    (meldTiles: Tile[]) => sendAction("chi", undefined, meldTiles),
    [sendAction]
  );

  const pong = useCallback(() => sendAction("pong"), [sendAction]);

  const kong = useCallback(() => sendAction("kong"), [sendAction]);

  const concealedKong = useCallback(
    (tile: Tile) => sendAction("concealed_kong", tile),
    [sendAction]
  );

  const win = useCallback(() => sendAction("win"), [sendAction]);

  const pass = useCallback(() => sendAction("pass"), [sendAction]);

  return {
    draw,
    discard,
    chi,
    pong,
    kong,
    concealedKong,
    win,
    pass,
    seat,
    pendingAction,
    isSubmitting,
  };
}

async function fetchSnapshot(gameId: string) {
  try {
    const res = await fetch(`/api/games/${gameId}/hand`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
