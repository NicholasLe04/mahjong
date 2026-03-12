import { NextRequest, NextResponse } from "next/server";
import {
  createServiceClient,
  requireAuthenticatedUser,
} from "@/lib/supabase/server";
import { isPlayerConnected } from "@/lib/room/presence";
import { broadcastToRoom } from "@/lib/supabase/broadcast";
import {
  createNewGame,
  getPublicGameState,
  getPlayerHand,
  getAvailableActions,
} from "@/lib/mahjong/engine";
import { z } from "zod";

const StartGameSchema = z.object({});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { code } = await params;
    const body = await request.json();
    const parsed = StartGameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();
    const upperCode = code.toUpperCase();

    // Get room + players in separate queries to avoid join issues
    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("*")
      .eq("code", upperCode)
      .single();

    if (roomError || !room) {
      console.error("Start game - room lookup failed:", roomError);
      return NextResponse.json(
        { error: "Room not found" },
        { status: 404 }
      );
    }

    const { data: players, error: playersError } = await supabase
      .from("players")
      .select("*")
      .eq("room_id", room.id)
      .order("seat_position");

    if (playersError) {
      console.error("Start game - players lookup failed:", playersError);
      return NextResponse.json(
        { error: "Failed to load players" },
        { status: 500 }
      );
    }

    if (!players || players.length !== 4) {
      return NextResponse.json(
        { error: `Need exactly 4 players (currently ${players?.length ?? 0})` },
        { status: 400 }
      );
    }

    const connectedPlayers = players.filter((player) =>
      isPlayerConnected(player.last_seen_at, player.is_connected)
    );
    if (connectedPlayers.length !== 4) {
      return NextResponse.json(
        {
          error: `All 4 players must be connected (currently ${connectedPlayers.length})`,
        },
        { status: 400 }
      );
    }

    // Verify host
    const hostPlayer = players.find((p) => p.user_id === user.id);
    if (!hostPlayer || room.host_player_id !== hostPlayer.id) {
      return NextResponse.json(
        { error: "Only host can start" },
        { status: 403 }
      );
    }

    const { data: statusUpdate } = await supabase
      .from("rooms")
      .update({ status: "playing" })
      .eq("id", room.id)
      .eq("status", "waiting")
      .select("id")
      .maybeSingle();

    if (!statusUpdate) {
      return NextResponse.json(
        { error: "Game already started" },
        { status: 400 }
      );
    }

    const sortedPlayers = [...players].sort(
      (a, b) => a.seat_position - b.seat_position
    );
    const playerIds = sortedPlayers.map((p) => p.id);

    const gameState = createNewGame(playerIds);

    const { data: game, error: gameError } = await supabase
      .from("games")
      .insert({
        room_id: room.id,
        state: gameState,
        current_turn_seat: gameState.currentTurnSeat,
        round_wind: gameState.roundWind,
        round_number: gameState.roundNumber,
        status: "in_progress",
      })
      .select()
      .single();

    if (gameError) {
      console.error("Start game - game insert failed:", gameError);
      if (
        gameError.code === "23505" ||
        gameError.message.includes("idx_games_one_active_per_room")
      ) {
        return NextResponse.json(
          { error: "Game already started" },
          { status: 409 }
        );
      }

      await supabase
        .from("rooms")
        .update({ status: "waiting" })
        .eq("id", room.id);

      return NextResponse.json(
        { error: gameError.message },
        { status: 500 }
      );
    }

    const publicState = getPublicGameState(gameState, game.version ?? 0);

    // Broadcast game start (properly subscribed)
    await broadcastToRoom(upperCode, "game-start", {
      gameId: game.id,
      publicState,
    });

    const requestingSeat = sortedPlayers.findIndex(
      (p) => p.user_id === user.id
    );

    return NextResponse.json({
      gameId: game.id,
      publicState,
      hand: getPlayerHand(gameState, requestingSeat),
      seat: requestingSeat,
      availableActions: getAvailableActions(gameState, requestingSeat),
    });
  } catch (err) {
    if (err instanceof Error && err.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.error("Start game error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
