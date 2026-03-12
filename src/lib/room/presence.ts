const RECENT_PRESENCE_WINDOW_MS = 30_000;

export function isPlayerConnected(
  lastSeenAt: string | null | undefined,
  isConnected = true
) {
  if (!isConnected || !lastSeenAt) {
    return false;
  }

  return Date.now() - new Date(lastSeenAt).getTime() <= RECENT_PRESENCE_WINDOW_MS;
}

export { RECENT_PRESENCE_WINDOW_MS };
