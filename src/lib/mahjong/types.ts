export type Suit = "wan" | "tong" | "tiao";
export type WindValue = "east" | "south" | "west" | "north";
export type DragonValue = "red" | "green" | "white";
export type BonusType = "flower" | "season";

export type TileKind =
  | { type: "suit"; suit: Suit; value: number }
  | { type: "wind"; value: WindValue }
  | { type: "dragon"; value: DragonValue }
  | { type: "bonus"; bonusType: BonusType; index: number };

export interface Tile {
  id: number;
  kind: TileKind;
}

export type MeldType = "chi" | "pong" | "kong" | "concealed_kong";

export interface Meld {
  type: MeldType;
  tiles: Tile[];
  /** Seat of the player who discarded the claimed tile, null for self-drawn */
  sourceSeat: number | null;
}

export type GamePhase =
  | "dealing"
  | "drawing"
  | "discarding"
  | "claiming"
  | "finished";

export interface ClaimRequest {
  seat: number;
  type: "chi" | "pong" | "kong" | "win";
  tiles?: Tile[];
}

export interface PlayerState {
  seat: number;
  playerId: string;
  hand: Tile[];
  melds: Meld[];
  discards: Tile[];
  bonusTiles: Tile[];
  score: number;
}

export interface GameState {
  wall: Tile[];
  deadWall: Tile[];
  players: PlayerState[];
  currentTurnSeat: number;
  phase: GamePhase;
  roundWind: WindValue;
  roundNumber: number;
  lastDiscard: { tile: Tile; seat: number } | null;
  /** Pending claims during claim window */
  pendingClaims: ClaimRequest[];
  /** Seats that have passed on the current claim window */
  passedSeats: number[];
  /** Claim window deadline (ISO timestamp) */
  claimDeadline: string | null;
  turnCount: number;
  /** Winning info if game is over */
  winner: {
    seat: number;
    hand: Tile[];
    melds: Meld[];
    faan: number;
    faanBreakdown: { name: string; faan: number }[];
    selfDrawn: boolean;
  } | null;
}

export interface PublicPlayerState {
  seat: number;
  playerId: string;
  handSize: number;
  melds: Meld[];
  discards: Tile[];
  bonusTiles: Tile[];
  score: number;
}

export interface PublicGameState {
  version: number;
  currentTurnSeat: number;
  phase: GamePhase;
  roundWind: WindValue;
  roundNumber: number;
  wallRemaining: number;
  lastDiscard: { tile: Tile; seat: number } | null;
  players: PublicPlayerState[];
  claimDeadline: string | null;
  turnCount: number;
  winner: GameState["winner"];
}

export type ActionType =
  | "draw"
  | "discard"
  | "chi"
  | "pong"
  | "kong"
  | "concealed_kong"
  | "win"
  | "pass";

export interface GameAction {
  type: ActionType;
  seat: number;
  tile?: Tile;
  /** For chi: the two tiles from hand to form the sequence with the discarded tile */
  meldTiles?: Tile[];
}
