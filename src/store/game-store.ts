import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Tile, PublicGameState, GameAction } from "@/lib/mahjong/types";

interface GameStore {
  // Auth (persisted)
  userId: string | null;
  displayName: string | null;
  setUserId: (userId: string) => void;
  setDisplayName: (displayName: string) => void;
  setAuth: (userId: string, displayName: string) => void;

  // Room
  roomCode: string | null;
  roomId: string | null;
  playerId: string | null;
  hostPlayerId: string | null;
  isHost: boolean;
  players: {
    id: string;
    displayName: string;
    seatPosition: number;
    isConnected: boolean;
  }[];
  setRoom: (data: {
    roomCode: string;
    roomId: string;
    playerId: string;
    hostPlayerId: string | null;
    isHost: boolean;
  }) => void;
  setPlayers: (players: GameStore["players"]) => void;
  resetRoomState: () => void;

  // Game
  gameId: string | null;
  seat: number | null;
  hand: Tile[];
  publicState: PublicGameState | null;
  availableActions: GameAction["type"][];
  selectedTile: Tile | null;
  pendingAction: GameAction["type"] | null;
  isSubmitting: boolean;

  setGameStarted: (data: {
    gameId: string;
    seat: number;
    hand: Tile[];
    publicState: PublicGameState;
    availableActions: GameAction["type"][];
  }) => void;
  updateFromAction: (data: {
    publicState: PublicGameState;
    hand: Tile[];
    availableActions: GameAction["type"][];
  }) => void;
  hydrateGameSnapshot: (data: {
    gameId?: string | null;
    seat: number;
    hand: Tile[];
    publicState: PublicGameState;
    availableActions: GameAction["type"][];
  }) => void;
  updatePublicState: (publicState: PublicGameState) => void;
  setSelectedTile: (tile: Tile | null) => void;
  setPendingAction: (action: GameAction["type"] | null) => void;
  reset: () => void;
}

const initialState = {
  userId: null as string | null,
  displayName: null as string | null,
  roomCode: null as string | null,
  roomId: null as string | null,
  playerId: null as string | null,
  hostPlayerId: null as string | null,
  isHost: false,
  players: [] as GameStore["players"],
  gameId: null as string | null,
  seat: null as number | null,
  hand: [] as Tile[],
  publicState: null as PublicGameState | null,
  availableActions: [] as GameAction["type"][],
  selectedTile: null as Tile | null,
  pendingAction: null as GameAction["type"] | null,
  isSubmitting: false,
};

export const useGameStore = create<GameStore>()(
  persist(
    (set) => ({
      ...initialState,

      setUserId: (userId) => set({ userId }),

      setDisplayName: (displayName) => set({ displayName }),

      setAuth: (userId, displayName) => set({ userId, displayName }),

      setRoom: (data) =>
        set({
          roomCode: data.roomCode,
          roomId: data.roomId,
          playerId: data.playerId,
          hostPlayerId: data.hostPlayerId,
          isHost: data.isHost,
          players: [],
          gameId: null,
          seat: null,
          hand: [],
          publicState: null,
          availableActions: [],
          selectedTile: null,
          pendingAction: null,
          isSubmitting: false,
        }),

      setPlayers: (players) => set({ players }),

      resetRoomState: () =>
        set((state) => ({
          ...state,
          roomCode: null,
          roomId: null,
          playerId: null,
          hostPlayerId: null,
          isHost: false,
          players: [],
          gameId: null,
          seat: null,
          hand: [],
          publicState: null,
          availableActions: [],
          selectedTile: null,
          pendingAction: null,
          isSubmitting: false,
        })),

      setGameStarted: (data) =>
        set((state) => {
          if (
            state.publicState &&
            state.publicState.version > data.publicState.version
          ) {
            return state;
          }

          return {
            ...state,
            gameId: data.gameId,
            seat: data.seat,
            hand: data.hand,
            publicState: data.publicState,
            availableActions: data.availableActions,
            selectedTile: null,
            pendingAction: null,
            isSubmitting: false,
          };
        }),

      updateFromAction: (data) =>
        set((state) => {
          if (
            state.publicState &&
            state.publicState.version > data.publicState.version
          ) {
            return state;
          }

          return {
            ...state,
            publicState: data.publicState,
            hand: data.hand,
            availableActions: data.availableActions,
            selectedTile: null,
            pendingAction: null,
            isSubmitting: false,
          };
        }),

      hydrateGameSnapshot: (data) =>
        set((state) => {
          if (
            state.publicState &&
            state.publicState.version > data.publicState.version
          ) {
            return state;
          }

          return {
            ...state,
            gameId: data.gameId ?? state.gameId,
            seat: data.seat,
            hand: data.hand,
            publicState: data.publicState,
            availableActions: data.availableActions,
            selectedTile: null,
            pendingAction: null,
            isSubmitting: false,
          };
        }),

      updatePublicState: (publicState) =>
        set((state) => {
          if (
            state.publicState &&
            state.publicState.version > publicState.version
          ) {
            return state;
          }

          return { ...state, publicState };
        }),

      setSelectedTile: (tile) => set({ selectedTile: tile }),

      setPendingAction: (pendingAction) =>
        set({
          pendingAction,
          isSubmitting: pendingAction !== null,
        }),

      reset: () => set(initialState),
    }),
    {
      name: "mahjong-game",
      partialize: (state) => ({
        userId: state.userId,
        displayName: state.displayName,
      }),
    }
  )
);
