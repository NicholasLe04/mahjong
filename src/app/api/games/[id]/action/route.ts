import { NextRequest, NextResponse } from "next/server";
import {
  createServiceClient,
  requireAuthenticatedUser,
} from "@/lib/supabase/server";
import { broadcastToRoom } from "@/lib/supabase/broadcast";
import {
  processAction,
  getPublicGameState,
  getPlayerHand,
  getAvailableActions,
  resolveExpiredClaimWindow,
} from "@/lib/mahjong/engine";
import { GameState, GameAction } from "@/lib/mahjong/types";
import { z } from "zod";

const ActionSchema = z.object({
  type: z.enum([
    "draw",
    "discard",
    "chi",
    "pong",
    "kong",
    "concealed_kong",
    "win",
    "pass",
  ]),
  tile: z.any().optional(),
  meldTiles: z.any().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: gameId } = await params;
    const body = await request.json();
    const parsed = ActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { type, tile, meldTiles } = parsed.data;
    const supabase = createServiceClient();

    // Get game state
    const { data: game, error: gameError } = await supabase
      .from("games")
      .select("*, rooms(code)")
      .eq("id", gameId)
      .single();

    if (gameError || !game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    if (game.status !== "in_progress") {
      return NextResponse.json({ error: "Game is over" }, { status: 400 });
    }

    const state: GameState = resolveExpiredClaimWindow(game.state);

    // Find the player's seat
    const playerIdx = state.players.findIndex((p) => p.playerId === user.id);
    if (playerIdx === -1) {
      // Check if userId matches via players table
      const { data: player } = await supabase
        .from("players")
        .select("id, seat_position")
        .eq("user_id", user.id)
        .eq("room_id", game.room_id)
        .single();

      if (!player) {
        return NextResponse.json(
          { error: "Not in this game" },
          { status: 403 }
        );
      }

      // Match by player.id in state
      const seatIdx = state.players.findIndex(
        (p) => p.playerId === player.id
      );
      if (seatIdx === -1) {
        return NextResponse.json(
          { error: "Player not found in game state" },
          { status: 403 }
        );
      }

      return await processAndRespond(
        supabase,
        game,
        state,
        { type, seat: seatIdx, tile, meldTiles } as GameAction,
        seatIdx,
        game.rooms?.code
      );
    }

    return await processAndRespond(
      supabase,
      game,
      state,
      { type, seat: playerIdx, tile, meldTiles } as GameAction,
      playerIdx,
      game.rooms?.code
    );
  } catch (err) {
    if (err instanceof Error && err.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.error("Game action route error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

async function processAndRespond(
  supabase: ReturnType<typeof createServiceClient>,
  game: { id: string; room_id: string; version: number },
  state: GameState,
  action: GameAction,
  seat: number,
  roomCode?: string
) {
  let newState: GameState;

  try {
    newState = processAction(state, action);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid action";

    if (isStaleActionError(message, action.type)) {
      return NextResponse.json(
        {
          error: "Game state changed, resync required",
          publicState: getPublicGameState(state, game.version),
          hand: getPlayerHand(state, seat),
          availableActions: getAvailableActions(state, seat),
        },
        { status: 409 }
      );
    }

    throw error;
  }

  const nextVersion = game.version + 1;
  const publicState = getPublicGameState(newState, nextVersion);

  // Persist
  const { data: updatedGame, error: updateError } = await supabase
    .from("games")
    .update({
      state: newState,
      current_turn_seat: newState.currentTurnSeat,
      status: newState.phase === "finished" ? "finished" : "in_progress",
      winner_id: newState.winner
        ? newState.players[newState.winner.seat].playerId
        : null,
      version: nextVersion,
    })
    .eq("id", game.id)
    .eq("version", game.version)
    .select("id")
    .maybeSingle();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }
  if (!updatedGame) {
    return NextResponse.json(
      { error: "Game state changed, resync required" },
      { status: 409 }
    );
  }

  // Broadcast public state
  if (roomCode) {
    await broadcastToRoom(roomCode, "game-update", { publicState });
  }

  return NextResponse.json({
    publicState,
    hand: getPlayerHand(newState, seat),
    availableActions: getAvailableActions(newState, seat),
  });
}

function isStaleActionError(message: string, type: GameAction["type"]) {
  if (
    ["pass", "chi", "pong", "kong", "win"].includes(type) &&
    message === "Not in claiming phase"
  ) {
    return true;
  }

  if (
    ["draw", "discard", "concealed_kong", "win"].includes(type) &&
    (
      message === "Not your turn" ||
      message === "Not in discarding phase" ||
      message === "Cannot win in current phase"
    )
  ) {
    return true;
  }

  return false;
}
