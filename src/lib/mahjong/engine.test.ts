import { describe, expect, it } from "vitest";
import { processAction, resolveExpiredClaimWindow } from "./engine";
import { GameState, Tile } from "./types";

function suitTile(id: number, suit: "wan" | "tong" | "tiao", value: number): Tile {
  return { id, kind: { type: "suit", suit, value } };
}

function makeBaseState(): GameState {
  return {
    wall: [],
    deadWall: [],
    players: [
      {
        seat: 0,
        playerId: "p0",
        hand: [],
        melds: [],
        discards: [],
        bonusTiles: [],
        score: 0,
      },
      {
        seat: 1,
        playerId: "p1",
        hand: [],
        melds: [],
        discards: [],
        bonusTiles: [],
        score: 0,
      },
      {
        seat: 2,
        playerId: "p2",
        hand: [],
        melds: [],
        discards: [],
        bonusTiles: [],
        score: 0,
      },
      {
        seat: 3,
        playerId: "p3",
        hand: [],
        melds: [],
        discards: [],
        bonusTiles: [],
        score: 0,
      },
    ],
    currentTurnSeat: 0,
    phase: "claiming",
    roundWind: "east",
    roundNumber: 1,
    lastDiscard: { tile: suitTile(1, "wan", 2), seat: 0 },
    pendingClaims: [],
    passedSeats: [],
    claimDeadline: new Date(Date.now() - 1000).toISOString(),
    turnCount: 0,
    winner: null,
  };
}

describe("resolveExpiredClaimWindow", () => {
  it("auto-passes remaining seats and advances the turn", () => {
    const resolved = resolveExpiredClaimWindow(makeBaseState());

    expect(resolved.phase).toBe("drawing");
    expect(resolved.currentTurnSeat).toBe(1);
    expect(resolved.claimDeadline).toBeNull();
    expect(resolved.lastDiscard).toBeNull();
  });
});

describe("processAction chi validation", () => {
  it("rejects chi requests that do not match a legal combo", () => {
    const state = makeBaseState();
    state.players[1].hand = [
      suitTile(2, "wan", 1),
      suitTile(3, "wan", 3),
      suitTile(4, "tong", 9),
      suitTile(5, "tong", 9),
    ];

    expect(() =>
      processAction(state, {
        type: "chi",
        seat: 1,
        meldTiles: [state.players[1].hand[0], state.players[1].hand[2]],
      })
    ).toThrow("Invalid chi tiles");
  });
});
