import { NextRequest, NextResponse } from "next/server";
import {
  createServiceClient,
  requireAuthenticatedUser,
} from "@/lib/supabase/server";
import { broadcastToRoom } from "@/lib/supabase/broadcast";
import {
  getPlayerHand,
  getPublicGameState,
  getAvailableActions,
  resolveExpiredClaimWindow,
} from "@/lib/mahjong/engine";
import { GameState } from "@/lib/mahjong/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: gameId } = await params;

    const supabase = createServiceClient();

    const { data: game, error } = await supabase
      .from("games")
      .select("*, rooms(code)")
      .eq("id", gameId)
      .single();

    if (error || !game) {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }

    const state: GameState = resolveExpiredClaimWindow(game.state);
    let version = game.version ?? 0;

    if (state !== game.state) {
      version += 1;
      await supabase
        .from("games")
        .update({
          state,
          current_turn_seat: state.currentTurnSeat,
          status: state.phase === "finished" ? "finished" : "in_progress",
          winner_id: state.winner
            ? state.players[state.winner.seat].playerId
            : null,
          version,
        })
        .eq("id", game.id)
        .eq("version", game.version ?? 0);

      if (game.rooms?.code) {
        await broadcastToRoom(
          game.rooms.code,
          "game-update",
          { publicState: getPublicGameState(state, version) }
        );
      }
    }

    // Find seat by player id (user_id -> players table -> player.id -> state)
    const { data: player } = await supabase
      .from("players")
      .select("id, seat_position")
      .eq("user_id", user.id)
      .eq("room_id", game.room_id)
      .single();

    if (!player) {
      return NextResponse.json({ error: "Not in this game" }, { status: 403 });
    }

    const seat = state.players.findIndex((p) => p.playerId === player.id);
    if (seat === -1) {
      return NextResponse.json(
        { error: "Player not found in state" },
        { status: 403 }
      );
    }

    return NextResponse.json({
      publicState: getPublicGameState(state, version),
      hand: getPlayerHand(state, seat),
      seat,
      availableActions: getAvailableActions(state, seat),
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
