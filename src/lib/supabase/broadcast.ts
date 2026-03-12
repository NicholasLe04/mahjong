import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Broadcast a message to a room channel from the server side.
 * Supabase requires subscribing to a channel before sending.
 * Uses a dedicated client to avoid connection pooling issues.
 */
export async function broadcastToRoom(
  roomCode: string,
  event: string,
  payload: Record<string, unknown>
): Promise<void> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { persistSession: false },
      realtime: { params: { eventsPerSecond: 10 } },
    }
  );

  return new Promise<void>((resolve) => {
    const channel = supabase.channel(`room:${roomCode}`, {
      config: { broadcast: { self: false } },
    });

    const timeout = setTimeout(() => {
      try {
        supabase.removeChannel(channel);
      } catch {}
      resolve();
    }, 5000);

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        channel
          .send({ type: "broadcast", event, payload })
          .then(() => {
            clearTimeout(timeout);
            supabase.removeChannel(channel);
            resolve();
          })
          .catch(() => {
            clearTimeout(timeout);
            supabase.removeChannel(channel);
            resolve();
          });
      }
    });
  });
}
