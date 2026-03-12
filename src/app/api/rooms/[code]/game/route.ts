import { NextRequest, NextResponse } from "next/server";
import {
  createServiceClient,
  requireAuthenticatedUser,
} from "@/lib/supabase/server";
import { broadcastToRoom } from "@/lib/supabase/broadcast";
import {
  getPublicGameState,
  getPlayerHand,
  getAvailableActions,
  resolveExpiredClaimWindow,
} from "@/lib/mahjong/engine";
import { GameState } from "@/lib/mahjong/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { code } = await params;

    const supabase = createServiceClient();

    // Find room
    const { data: room } = await supabase
      .from("rooms")
      .select("id")
      .eq("code", code.toUpperCase())
      .single();

    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    // Find active game
    const { data: game } = await supabase
      .from("games")
      .select("*")
      .eq("room_id", room.id)
      .eq("status", "in_progress")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (!game) {
      return NextResponse.json({ error: "No active game" }, { status: 404 });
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

      await broadcastToRoom(code.toUpperCase(), "game-update", {
        publicState: getPublicGameState(state, version),
      });
    }

    // Find player's seat
    const { data: player } = await supabase
      .from("players")
      .select("id, seat_position")
      .eq("user_id", user.id)
      .eq("room_id", room.id)
      .single();

    if (!player) {
      return NextResponse.json({ error: "Not in game" }, { status: 403 });
    }

    const seat = state.players.findIndex((p) => p.playerId === player.id);
    if (seat === -1) {
      return NextResponse.json(
        { error: "Player not found in game state" },
        { status: 403 }
      );
    }

    return NextResponse.json({
      gameId: game.id,
      seat,
      hand: getPlayerHand(state, seat),
      publicState: getPublicGameState(state, version),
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
