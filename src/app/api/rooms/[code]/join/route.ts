import { NextRequest, NextResponse } from "next/server";
import {
  createServiceClient,
  requireAuthenticatedUser,
} from "@/lib/supabase/server";
import { isPlayerConnected } from "@/lib/room/presence";
import { broadcastToRoom } from "@/lib/supabase/broadcast";
import { z } from "zod";

const JoinRoomSchema = z.object({
  displayName: z.string().min(1).max(20).trim(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { code } = await params;
    const body = await request.json();
    const parsed = JoinRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { displayName } = parsed.data;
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

    // Check if user is already in the room
    const { data: existing } = await supabase
      .from("players")
      .select("*")
      .eq("room_id", room.id)
      .eq("user_id", user.id)
      .single();

    if (existing) {
      await supabase
        .from("players")
        .update({
          is_connected: true,
          display_name: displayName,
          last_seen_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      // Still broadcast so other clients refresh
      const { data: allPlayers } = await supabase
        .from("players")
        .select("*")
        .eq("room_id", room.id)
        .order("seat_position");

      await broadcastToRoom(upperCode, "player-joined", {
        players: mapPlayers(allPlayers ?? []),
      });

      return NextResponse.json({
        room,
        player: { ...existing, is_connected: true, display_name: displayName },
      });
    }

    if (room.status !== "waiting") {
      return NextResponse.json(
        { error: "Game already in progress" },
        { status: 400 }
      );
    }

    // Count current players
    const { count } = await supabase
      .from("players")
      .select("*", { count: "exact", head: true })
      .eq("room_id", room.id);

    if ((count ?? 0) >= 4) {
      return NextResponse.json({ error: "Room is full" }, { status: 400 });
    }

    const player = await createPlayerWithRetry(
      supabase,
      room.id,
      user.id,
      displayName
    );

    if (!player) {
      return NextResponse.json(
        { error: "Room is full" },
        { status: 409 }
      );
    }

    // Broadcast updated player list
    const { data: allPlayers } = await supabase
      .from("players")
      .select("*")
      .eq("room_id", room.id)
      .order("seat_position");

    await broadcastToRoom(upperCode, "player-joined", {
      players: mapPlayers(allPlayers ?? []),
    });

    return NextResponse.json({ room, player });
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPlayers(rows: any[]) {
  return rows.map((p) => ({
    id: p.id,
    displayName: p.display_name,
    seatPosition: p.seat_position,
    isConnected: isPlayerConnected(p.last_seen_at, p.is_connected),
  }));
}

async function createPlayerWithRetry(
  supabase: ReturnType<typeof createServiceClient>,
  roomId: string,
  userId: string,
  displayName: string
) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data: existingPlayers } = await supabase
      .from("players")
      .select("seat_position")
      .eq("room_id", roomId);

    const takenSeats = new Set(
      (existingPlayers ?? []).map((player) => player.seat_position)
    );
    const seatPosition = [0, 1, 2, 3].find((seat) => !takenSeats.has(seat));

    if (seatPosition === undefined) {
      return null;
    }

    const { data: player, error } = await supabase
      .from("players")
      .insert({
        user_id: userId,
        room_id: roomId,
        display_name: displayName,
        seat_position: seatPosition,
        is_connected: true,
        last_seen_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (!error && player) {
      return player;
    }

    if (
      error &&
      error.code !== "23505" &&
      !error.message.includes("duplicate key")
    ) {
      throw error;
    }
  }

  return null;
}
