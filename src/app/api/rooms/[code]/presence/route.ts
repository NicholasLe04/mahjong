import { NextRequest, NextResponse } from "next/server";
import {
  createServiceClient,
  requireAuthenticatedUser,
} from "@/lib/supabase/server";
import { isPlayerConnected } from "@/lib/room/presence";
import { broadcastToRoom } from "@/lib/supabase/broadcast";
import { z } from "zod";

const PresenceSchema = z.object({
  isConnected: z.boolean(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { code } = await params;
    const body = await request.json();
    const parsed = PresenceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const supabase = createServiceClient();
    const upperCode = code.toUpperCase();

    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .select("id, code")
      .eq("code", upperCode)
      .single();

    if (roomError || !room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    const { data: player, error: playerError } = await supabase
      .from("players")
      .select("id")
      .eq("room_id", room.id)
      .eq("user_id", user.id)
      .single();

    if (playerError || !player) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    await supabase
      .from("players")
      .update({
        is_connected: parsed.data.isConnected,
        last_seen_at: new Date().toISOString(),
      })
      .eq("id", player.id);

    const { data: players } = await supabase
      .from("players")
      .select("*")
      .eq("room_id", room.id)
      .order("seat_position");

    const normalizedPlayers = (players ?? []).map((row) => ({
      id: row.id,
      displayName: row.display_name,
      seatPosition: row.seat_position,
      isConnected: isPlayerConnected(row.last_seen_at, row.is_connected),
    }));

    await broadcastToRoom(
      room.code,
      parsed.data.isConnected ? "player-joined" : "player-left",
      { players: normalizedPlayers }
    );

    return NextResponse.json({ players: normalizedPlayers });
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
