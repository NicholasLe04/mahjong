import {
  GameState,
  GameAction,
  PublicGameState,
  PublicPlayerState,
  ClaimRequest,
  Tile,
  Meld,
} from "./types";
import { dealInitialHands, buildWall } from "./deck";
import { tilesMatch, isBonusTile, sortHand } from "./tiles";
import {
  canChi,
  canPong,
  canKong,
  canConcealedKong,
  canPromoteKong,
  canWin,
  canWinSelfDraw,
  isWinningHand,
} from "./validator";
import { resolveClaimPriority, CLAIM_WINDOW_MS } from "./claims";
import { calculateFaan, type FaanResult } from "./scoring";

export function createNewGame(playerIds: string[]): GameState {
  if (playerIds.length !== 4) throw new Error("Need exactly 4 players");
  const { wall, deadWall } = buildWall();
  const state = dealInitialHands(wall, deadWall, playerIds);
  for (const p of state.players) {
    p.hand = sortHand(p.hand);
  }
  return state;
}

export function processAction(
  state: GameState,
  action: GameAction
): GameState {
  const s = structuredClone(state);

  switch (action.type) {
    case "draw":
      return processDraw(s, action.seat);
    case "discard":
      return processDiscard(s, action.seat, action.tile!);
    case "chi":
      return processChi(s, action.seat, action.meldTiles!);
    case "pong":
      return processPong(s, action.seat);
    case "kong":
      return processKong(s, action.seat);
    case "concealed_kong":
      return processConcealedKong(s, action.seat, action.tile!);
    case "win":
      return processWin(s, action.seat);
    case "pass":
      return processPass(s, action.seat);
    default:
      throw new Error(`Unknown action: ${action.type}`);
  }
}

function processDraw(state: GameState, seat: number): GameState {
  if (state.phase !== "drawing") throw new Error("Not in drawing phase");
  if (state.currentTurnSeat !== seat) throw new Error("Not your turn");

  const player = state.players[seat];
  const drewPlayableTile = drawResolvedTile(
    state,
    player,
    () => state.wall.shift(),
    () => state.deadWall.shift() ?? state.wall.shift()
  );

  if (!drewPlayableTile) {
    state.phase = "finished";
    return state;
  }

  // Check for self-drawn win (tsumo)
  if (canWinSelfDraw(player.hand, player.melds)) {
    // Player can choose to win — move to discarding, they can declare win
    state.phase = "discarding";
    return state;
  }

  // Check for concealed kong
  // Player can choose — move to discarding phase
  state.phase = "discarding";
  return state;
}

function processDiscard(state: GameState, seat: number, tile: Tile): GameState {
  if (state.phase !== "discarding") throw new Error("Not in discarding phase");
  if (state.currentTurnSeat !== seat) throw new Error("Not your turn");

  const player = state.players[seat];
  const tileIdx = player.hand.findIndex((t) => t.id === tile.id);
  if (tileIdx === -1) throw new Error("Tile not in hand");

  const [discarded] = player.hand.splice(tileIdx, 1);
  player.discards.push(discarded);
  state.lastDiscard = { tile: discarded, seat };
  state.turnCount++;

  // Check if any other player can claim
  const canAnyClaim = checkClaimOpportunities(state, discarded, seat);

  if (canAnyClaim) {
    state.phase = "claiming";
    state.pendingClaims = [];
    state.passedSeats = [];
    state.claimDeadline = new Date(
      Date.now() + CLAIM_WINDOW_MS
    ).toISOString();
  } else {
    advanceToNextTurn(state, seat);
  }

  return state;
}

function checkClaimOpportunities(
  state: GameState,
  discardedTile: Tile,
  discardSeat: number
): boolean {
  for (let i = 0; i < 4; i++) {
    if (i === discardSeat) continue;
    const p = state.players[i];
    if (canWin(p.hand, p.melds, discardedTile)) return true;
    if (canPong(p.hand, discardedTile)) return true;
    if (canKong(p.hand, discardedTile)) return true;
    if (canChi(p.hand, discardedTile, i, discardSeat).length > 0) return true;
  }
  return false;
}

function processChi(
  state: GameState,
  seat: number,
  meldTiles: Tile[]
): GameState {
  if (state.phase !== "claiming") throw new Error("Not in claiming phase");
  if (!state.lastDiscard) throw new Error("No discard to claim");

  const { tile: discardedTile, seat: discardSeat } = state.lastDiscard;

  const combos = canChi(
    state.players[seat].hand,
    discardedTile,
    seat,
    discardSeat
  );
  if (combos.length === 0) throw new Error("Cannot chi");
  if (meldTiles.length !== 2) throw new Error("Invalid chi tiles");

  const chosenIds = new Set(meldTiles.map((tile) => tile.id));
  const isValidCombo = combos.some((combo) => {
    const comboIds = new Set(combo.map((tile) => tile.id));
    return (
      combo.length === meldTiles.length &&
      [...chosenIds].every((id) => comboIds.has(id))
    );
  });

  if (!isValidCombo) throw new Error("Invalid chi tiles");

  // Register claim
  state.pendingClaims.push({ seat, type: "chi", tiles: meldTiles });

  return tryResolveClaims(state);
}

function processPong(state: GameState, seat: number): GameState {
  if (state.phase !== "claiming") throw new Error("Not in claiming phase");
  if (!state.lastDiscard) throw new Error("No discard to claim");

  const { tile: discardedTile } = state.lastDiscard;
  if (!canPong(state.players[seat].hand, discardedTile)) {
    throw new Error("Cannot pong");
  }

  state.pendingClaims.push({ seat, type: "pong" });
  return tryResolveClaims(state);
}

function processKong(state: GameState, seat: number): GameState {
  if (state.phase !== "claiming") throw new Error("Not in claiming phase");
  if (!state.lastDiscard) throw new Error("No discard to claim");

  const { tile: discardedTile } = state.lastDiscard;
  if (!canKong(state.players[seat].hand, discardedTile)) {
    throw new Error("Cannot kong");
  }

  state.pendingClaims.push({ seat, type: "kong" });
  return tryResolveClaims(state);
}

function processConcealedKong(
  state: GameState,
  seat: number,
  tile: Tile
): GameState {
  if (state.phase !== "discarding") throw new Error("Not in discarding phase");
  if (state.currentTurnSeat !== seat) throw new Error("Not your turn");

  const player = state.players[seat];
  const kongKinds = canConcealedKong(player.hand);
  const matchKind = kongKinds.find((k) => tilesMatch(k, tile.kind));
  if (!matchKind) {
    // Check promote kong
    const promotable = canPromoteKong(player.hand, player.melds);
    const promTile = promotable.find((t) => t.id === tile.id);
    if (!promTile) throw new Error("Cannot concealed kong");

    // Promote pong to kong
    const meldIdx = player.melds.findIndex(
      (m) => m.type === "pong" && tilesMatch(m.tiles[0].kind, promTile.kind)
    );
    player.melds[meldIdx].type = "kong";
    player.melds[meldIdx].tiles.push(promTile);
    player.hand = player.hand.filter((t) => t.id !== promTile.id);
  } else {
    // Concealed kong from hand
    const kongTiles = player.hand.filter((t) => tilesMatch(t.kind, matchKind));
    const meld: Meld = {
      type: "concealed_kong",
      tiles: kongTiles.slice(0, 4),
      sourceSeat: null,
    };
    player.melds.push(meld);
    const ids = new Set(meld.tiles.map((t) => t.id));
    player.hand = player.hand.filter((t) => !ids.has(t.id));
  }

  const drewPlayableTile = drawResolvedTile(
    state,
    player,
    () => state.deadWall.shift() ?? state.wall.shift(),
    () => state.deadWall.shift() ?? state.wall.shift()
  );
  if (!drewPlayableTile) {
    state.phase = "finished";
    return state;
  }
  state.phase = "discarding";
  return state;
}

function processWin(state: GameState, seat: number): GameState {
  const player = state.players[seat];
  let selfDrawn = false;

  if (state.phase === "discarding" && state.currentTurnSeat === seat) {
    // Self-drawn win (tsumo)
    if (!canWinSelfDraw(player.hand, player.melds)) {
      throw new Error("Not a winning hand");
    }
    selfDrawn = true;
  } else if (state.phase === "claiming") {
    // Win on discard
    if (!state.lastDiscard) throw new Error("No discard");
    if (!canWin(player.hand, player.melds, state.lastDiscard.tile)) {
      throw new Error("Not a winning hand");
    }
    // Add the discarded tile to hand for scoring
    player.hand.push(state.lastDiscard.tile);
    player.hand = sortHand(player.hand);
    // Remove from discarder's discard pile
    const discarder = state.players[state.lastDiscard.seat];
    discarder.discards = discarder.discards.filter(
      (t) => t.id !== state.lastDiscard!.tile.id
    );
  } else {
    throw new Error("Cannot win in current phase");
  }

  const decompositions = isWinningHand(player.hand, player.melds);
  if (decompositions.length === 0) throw new Error("Not a winning hand");

  // Score each decomposition, pick the highest
  let bestResult: FaanResult | null = null;
  for (const decomp of decompositions) {
    const allMelds = [...player.melds, ...decomp.melds];
    const result = calculateFaan({
      hand: player.hand,
      melds: allMelds,
      pair: decomp.pair,
      bonusTiles: player.bonusTiles,
      seatWind: (["east", "south", "west", "north"] as const)[seat],
      roundWind: state.roundWind,
      selfDrawn,
      lastTile: selfDrawn
        ? player.hand[player.hand.length - 1]
        : state.lastDiscard!.tile,
      wallRemaining: state.wall.length,
    });
    if (!bestResult || result.totalFaan > bestResult.totalFaan) {
      bestResult = result;
    }
  }

  state.winner = {
    seat,
    hand: player.hand,
    melds: player.melds,
    faan: bestResult!.totalFaan,
    faanBreakdown: bestResult!.breakdown,
    selfDrawn,
  };
  state.phase = "finished";

  // Score transfer
  const pointValue = faanToPoints(bestResult!.totalFaan);
  if (selfDrawn) {
    for (let i = 0; i < 4; i++) {
      if (i !== seat) {
        state.players[i].score -= pointValue;
        state.players[seat].score += pointValue;
      }
    }
  } else {
    const loserSeat = state.lastDiscard!.seat;
    state.players[loserSeat].score -= pointValue * 3;
    state.players[seat].score += pointValue * 3;
  }

  return state;
}

function processPass(state: GameState, seat: number): GameState {
  if (state.phase !== "claiming") throw new Error("Not in claiming phase");
  if (state.passedSeats.includes(seat)) return state;

  state.passedSeats.push(seat);

  // Check if all non-discarder seats have either claimed or passed
  return tryResolveClaims(state);
}

function tryResolveClaims(state: GameState): GameState {
  if (!state.lastDiscard) return state;

  const discardSeat = state.lastDiscard.seat;
  const otherSeats = [0, 1, 2, 3].filter((s) => s !== discardSeat);
  const respondedSeats = new Set([
    ...state.pendingClaims.map((c) => c.seat),
    ...state.passedSeats,
  ]);

  const allResponded = otherSeats.every((s) => respondedSeats.has(s));
  if (!allResponded) return state;

  // Resolve claims
  const winner = resolveClaimPriority(state.pendingClaims, discardSeat);

  if (!winner) {
    advanceToNextTurn(state, discardSeat);
    return state;
  }

  // Execute the winning claim
  return executeClaim(state, winner);
}

function executeClaim(
  state: GameState,
  claim: ClaimRequest
): GameState {
  if (!state.lastDiscard) return state;

  const { tile: discardedTile, seat: discardSeat } = state.lastDiscard;
  const player = state.players[claim.seat];

  if (claim.type === "win") {
    return processWin(state, claim.seat);
  }

  // Remove from discarder's discard pile
  const discarder = state.players[discardSeat];
  discarder.discards = discarder.discards.filter(
    (t) => t.id !== discardedTile.id
  );

  if (claim.type === "pong") {
    const matching = player.hand.filter((t) =>
      tilesMatch(t.kind, discardedTile.kind)
    );
    const pongTiles = matching.slice(0, 2);
    const meld: Meld = {
      type: "pong",
      tiles: [...pongTiles, discardedTile],
      sourceSeat: discardSeat,
    };
    player.melds.push(meld);
    const ids = new Set(pongTiles.map((t) => t.id));
    player.hand = player.hand.filter((t) => !ids.has(t.id));
  } else if (claim.type === "kong") {
    const matching = player.hand.filter((t) =>
      tilesMatch(t.kind, discardedTile.kind)
    );
    const kongTiles = matching.slice(0, 3);
    const meld: Meld = {
      type: "kong",
      tiles: [...kongTiles, discardedTile],
      sourceSeat: discardSeat,
    };
    player.melds.push(meld);
    const ids = new Set(kongTiles.map((t) => t.id));
    player.hand = player.hand.filter((t) => !ids.has(t.id));

    // Draw replacement
    const drewPlayableTile = drawResolvedTile(
      state,
      player,
      () => state.deadWall.shift() ?? state.wall.shift(),
      () => state.deadWall.shift() ?? state.wall.shift()
    );
    if (!drewPlayableTile) {
      state.phase = "finished";
      return state;
    }
  } else if (claim.type === "chi") {
    if (!claim.tiles || claim.tiles.length !== 2) {
      throw new Error("Chi requires exactly 2 tiles from hand");
    }
    const ids = new Set(claim.tiles.map((t) => t.id));
    const chiTilesFromHand = player.hand.filter((t) => ids.has(t.id));
    if (chiTilesFromHand.length !== 2) throw new Error("Invalid chi tiles");

    const meld: Meld = {
      type: "chi",
      tiles: [...chiTilesFromHand, discardedTile],
      sourceSeat: discardSeat,
    };
    player.melds.push(meld);
    player.hand = player.hand.filter((t) => !ids.has(t.id));
  }

  player.hand = sortHand(player.hand);
  state.currentTurnSeat = claim.seat;
  state.phase = "discarding";
  state.pendingClaims = [];
  state.passedSeats = [];
  state.claimDeadline = null;
  state.lastDiscard = null;

  return state;
}

function advanceToNextTurn(state: GameState, currentSeat: number) {
  state.currentTurnSeat = (currentSeat + 1) % 4;
  state.phase = "drawing";
  state.pendingClaims = [];
  state.passedSeats = [];
  state.claimDeadline = null;
  state.lastDiscard = null;
}

function faanToPoints(faan: number): number {
  // HK style scoring: base * 2^faan, capped
  const base = 1;
  if (faan <= 0) return 0;
  const multiplied = base * Math.pow(2, Math.min(faan, 13));
  return multiplied;
}

/** Extract public-facing game state (no hidden info) */
export function getPublicGameState(
  state: GameState,
  version: number
): PublicGameState {
  return {
    version,
    currentTurnSeat: state.currentTurnSeat,
    phase: state.phase,
    roundWind: state.roundWind,
    roundNumber: state.roundNumber,
    wallRemaining: state.wall.length,
    lastDiscard: state.lastDiscard,
    claimDeadline: state.claimDeadline,
    turnCount: state.turnCount,
    winner: state.winner,
    players: state.players.map(
      (p): PublicPlayerState => ({
        seat: p.seat,
        playerId: p.playerId,
        handSize: p.hand.length,
        melds: p.melds,
        discards: p.discards,
        bonusTiles: p.bonusTiles,
        score: p.score,
      })
    ),
  };
}

/** Get a specific player's private view (their hand) */
export function getPlayerHand(state: GameState, seat: number): Tile[] {
  return state.players[seat].hand;
}

/** Get available actions for a player */
export function getAvailableActions(
  state: GameState,
  seat: number
): GameAction["type"][] {
  const actions: GameAction["type"][] = [];
  const player = state.players[seat];

  if (state.phase === "drawing" && state.currentTurnSeat === seat) {
    actions.push("draw");
  }

  if (state.phase === "discarding" && state.currentTurnSeat === seat) {
    actions.push("discard");

    if (canWinSelfDraw(player.hand, player.melds)) {
      actions.push("win");
    }

    if (canConcealedKong(player.hand).length > 0) {
      actions.push("concealed_kong");
    }

    if (canPromoteKong(player.hand, player.melds).length > 0) {
      actions.push("concealed_kong");
    }
  }

  if (state.phase === "claiming" && state.lastDiscard) {
    const { tile, seat: discardSeat } = state.lastDiscard;

    if (seat !== discardSeat && !state.passedSeats.includes(seat)) {
      if (canWin(player.hand, player.melds, tile)) {
        actions.push("win");
      }
      if (canKong(player.hand, tile)) {
        actions.push("kong");
      }
      if (canPong(player.hand, tile)) {
        actions.push("pong");
      }
      if (canChi(player.hand, tile, seat, discardSeat).length > 0) {
        actions.push("chi");
      }
      actions.push("pass");
    }
  }

  return [...new Set(actions)];
}

export function resolveExpiredClaimWindow(state: GameState): GameState {
  if (
    state.phase !== "claiming" ||
    !state.claimDeadline ||
    !state.lastDiscard ||
    new Date(state.claimDeadline).getTime() > Date.now()
  ) {
    return state;
  }

  const nextState = structuredClone(state);
  if (!nextState.lastDiscard) {
    return nextState;
  }

  const discardSeat = nextState.lastDiscard.seat;
  const otherSeats = [0, 1, 2, 3].filter((seat) => seat !== discardSeat);
  const respondedSeats = new Set([
    ...nextState.pendingClaims.map((claim) => claim.seat),
    ...nextState.passedSeats,
  ]);

  for (const seat of otherSeats) {
    if (!respondedSeats.has(seat)) {
      nextState.passedSeats.push(seat);
    }
  }

  return tryResolveClaims(nextState);
}

function drawResolvedTile(
  state: GameState,
  player: GameState["players"][number],
  draw: () => Tile | undefined,
  drawReplacement: () => Tile | undefined
) {
  let tile = draw();

  while (tile) {
    if (!isBonusTile(tile)) {
      player.hand.push(tile);
      player.hand = sortHand(player.hand);
      return true;
    }

    player.bonusTiles.push(tile);
    tile = drawReplacement();
  }

  return false;
}
