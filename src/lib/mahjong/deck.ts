import { Tile, GameState, PlayerState, WindValue } from "./types";
import { createFullTileSet, shuffleTiles, isBonusTile } from "./tiles";

const DEAD_WALL_SIZE = 16;
const TILES_PER_PLAYER = 13;

export function buildWall(): { wall: Tile[]; deadWall: Tile[] } {
  const shuffled = shuffleTiles(createFullTileSet());
  const deadWall = shuffled.splice(0, DEAD_WALL_SIZE);
  return { wall: shuffled, deadWall };
}

export function dealInitialHands(
  wall: Tile[],
  deadWall: Tile[],
  playerIds: string[],
  roundWind: WindValue = "east"
): GameState {
  const players: PlayerState[] = playerIds.map((playerId, seat) => ({
    seat,
    playerId,
    hand: [],
    melds: [],
    discards: [],
    bonusTiles: [],
    score: 0,
  }));

  const remainingWall = [...wall];

  // Deal 13 tiles to each player
  for (let round = 0; round < TILES_PER_PLAYER; round++) {
    for (let seat = 0; seat < 4; seat++) {
      const tile = remainingWall.shift();
      if (!tile) throw new Error("Not enough tiles in wall");
      players[seat].hand.push(tile);
    }
  }

  // Handle bonus tiles: replace with draws from the dead wall
  const remainingDeadWall = [...deadWall];
  for (const player of players) {
    let changed = true;
    while (changed) {
      changed = false;
      const bonusInHand = player.hand.filter(isBonusTile);
      for (const bonus of bonusInHand) {
        player.hand = player.hand.filter((t) => t.id !== bonus.id);
        player.bonusTiles.push(bonus);
        const replacement = remainingDeadWall.shift() ?? remainingWall.shift();
        if (!replacement) throw new Error("No replacement tile for bonus");
        player.hand.push(replacement);
        changed = true;
      }
    }
  }

  return {
    wall: remainingWall,
    deadWall: remainingDeadWall,
    players,
    currentTurnSeat: 0,
    phase: "drawing",
    roundWind,
    roundNumber: 1,
    lastDiscard: null,
    pendingClaims: [],
    passedSeats: [],
    claimDeadline: null,
    turnCount: 0,
    winner: null,
  };
}
