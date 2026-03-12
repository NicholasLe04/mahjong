import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { isPlayerConnected } from "@/lib/room/presence";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params;
    const supabase = createServiceClient();
    const upperCode = code.toUpperCase();

    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("*")
      .eq("code", upperCode)
      .single();

    if (roomError || !room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const { data: playersRows, error: playersError } = await supabase
      .from("players")
      .select("*")
      .eq("room_id", room.id)
      .order("seat_position");

    if (playersError) {
      return NextResponse.json(
        { error: "Failed to load room players" },
        { status: 500 }
      );
    }

    const players = [...(playersRows ?? [])]
      .sort((a, b) => a.seat_position - b.seat_position)
      .map((player) => ({
        id: player.id,
        display_name: player.display_name,
        seat_position: player.seat_position,
        is_connected: isPlayerConnected(
          player.last_seen_at,
          player.is_connected
        ),
      }));

    return NextResponse.json({
      room: {
        id: room.id,
        code: room.code,
        status: room.status,
        hostPlayerId: room.host_player_id,
        settings: room.settings,
        createdAt: room.created_at,
        players,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
