import { NextRequest, NextResponse } from "next/server";
import {
  createServiceClient,
  requireAuthenticatedUser,
} from "@/lib/supabase/server";
import { customAlphabet } from "nanoid";
import { z } from "zod";

const generateCode = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);

const CreateRoomSchema = z.object({
  displayName: z.string().min(1).max(20).trim(),
  settings: z
    .object({ minFaan: z.number().min(0).max(13).default(3) })
    .optional()
    .default({ minFaan: 3 }),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const body = await request.json();
    const parsed = CreateRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { displayName, settings } = parsed.data;
    const supabase = createServiceClient();
    const code = generateCode();

    // Create the room
    const { data: room, error: roomError } = await supabase
      .from("rooms")
      .insert({ code, settings, status: "waiting" })
      .select()
      .single();

    if (roomError) {
      return NextResponse.json({ error: roomError.message }, { status: 500 });
    }

    // Create the host player
    const { data: player, error: playerError } = await supabase
      .from("players")
      .insert({
        user_id: user.id,
        room_id: room.id,
        display_name: displayName,
        seat_position: 0,
        is_connected: true,
        last_seen_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (playerError) {
      await supabase.from("rooms").delete().eq("id", room.id);
      return NextResponse.json(
        { error: playerError.message },
        { status: 500 }
      );
    }

    // Set host
    await supabase
      .from("rooms")
      .update({ host_player_id: player.id })
      .eq("id", room.id);

    return NextResponse.json({ room: { ...room, host_player_id: player.id }, player });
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
