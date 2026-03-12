import { ClaimRequest } from "./types";

const CLAIM_PRIORITY: Record<ClaimRequest["type"], number> = {
  win: 4,
  kong: 3,
  pong: 2,
  chi: 1,
};

/** Resolve which claim wins when multiple players claim the same discard */
export function resolveClaimPriority(
  claims: ClaimRequest[],
  discardSeat: number
): ClaimRequest | null {
  if (claims.length === 0) return null;

  const sorted = [...claims].sort((a, b) => {
    const prioA = CLAIM_PRIORITY[a.type];
    const prioB = CLAIM_PRIORITY[b.type];
    if (prioA !== prioB) return prioB - prioA;

    return distanceFromDiscarder(a.seat, discardSeat) -
      distanceFromDiscarder(b.seat, discardSeat);
  });

  return sorted[0];
}

function distanceFromDiscarder(seat: number, discardSeat: number) {
  return (seat - discardSeat + 4) % 4;
}

export const CLAIM_WINDOW_MS = 8000;
