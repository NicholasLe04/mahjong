import { describe, expect, it } from "vitest";
import { resolveClaimPriority } from "./claims";

describe("resolveClaimPriority", () => {
  it("breaks same-priority ties by distance from the discarder", () => {
    const winner = resolveClaimPriority(
      [
        { seat: 0, type: "win" },
        { seat: 3, type: "win" },
      ],
      2
    );

    expect(winner?.seat).toBe(3);
  });

  it("still prioritizes hand rank before seat distance", () => {
    const winner = resolveClaimPriority(
      [
        { seat: 1, type: "chi" },
        { seat: 3, type: "pong" },
      ],
      0
    );

    expect(winner?.type).toBe("pong");
    expect(winner?.seat).toBe(3);
  });
});
