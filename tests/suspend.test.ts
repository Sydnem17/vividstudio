import { describe, expect, it } from "vitest";
import {
  DEFAULT_BUDGET,
  SCORM12_SUSPEND_LIMIT,
  type RuntimeState,
  decode,
  encode,
  encodeWithBudget,
  emptyState,
  fingerprintOf,
  packAnswer,
  packBitfield,
  restore,
  unpackAnswer,
  unpackBitfield,
} from "@/runtime/suspend";

const state: RuntimeState = {
  fingerprint: "abc123",
  cursor: 7,
  visited: [0, 1, 2, 5, 9, 40],
  answers: {
    0: { mask: 0b0010, attempts: 1, correct: true },
    3: { mask: 0b1001, attempts: 2, correct: false },
    41: { mask: 0b0001, attempts: 3, correct: true },
  },
  scores: { safety: -2, care: 3 },
};

describe("bitfield", () => {
  it("round-trips sparse indices", () => {
    expect(unpackBitfield(packBitfield(state.visited))).toEqual(state.visited);
  });

  it("handles the empty case", () => {
    expect(packBitfield([])).toBe("");
    expect(unpackBitfield("")).toEqual([]);
  });

  it("packs 200 lesson flags into under 40 characters", () => {
    const all = Array.from({ length: 200 }, (_, i) => i);
    expect(packBitfield(all).length).toBeLessThan(40);
  });
});

describe("answer packing", () => {
  it("round-trips mask, attempts and correctness", () => {
    for (const answer of Object.values(state.answers)) {
      expect(unpackAnswer(packAnswer(answer))).toEqual(answer);
    }
  });

  it("caps attempts rather than corrupting neighbouring fields", () => {
    expect(unpackAnswer(packAnswer({ mask: 5, attempts: 99, correct: true }))).toEqual({
      mask: 5,
      attempts: 15,
      correct: true,
    });
  });

  it("stays short for a typical single-answer question", () => {
    expect(packAnswer({ mask: 0b0100, attempts: 1, correct: true }).length).toBeLessThanOrEqual(3);
  });
});

describe("encode / decode", () => {
  it("round-trips a full state", () => {
    const decoded = decode(encode(state));
    expect(decoded).toEqual(state);
  });

  it("round-trips an empty state", () => {
    const empty = emptyState("zz");
    expect(decode(encode(empty))).toEqual(empty);
  });

  it("rejects truncated or foreign data instead of half-restoring", () => {
    expect(decode("")).toBeNull();
    expect(decode("garbage")).toBeNull();
    expect(decode(encode(state).slice(0, 4))).toBeNull();
    expect(decode("v9~abc123~7~~~")).toBeNull();
  });

  it("discards state that belongs to a different course structure", () => {
    const restored = restore(encode(state), "different");
    expect(restored).toEqual(emptyState("different"));
  });

  it("restores state whose fingerprint matches", () => {
    expect(restore(encode(state), "abc123")).toEqual(state);
  });
});

describe("budget", () => {
  const bigCourse = (questions: number): RuntimeState => ({
    fingerprint: "abc123",
    cursor: 120,
    visited: Array.from({ length: 200 }, (_, i) => i),
    answers: Object.fromEntries(
      Array.from({ length: questions }, (_, i) => [
        i,
        { mask: 0b1010, attempts: 2, correct: i % 3 === 0 },
      ]),
    ),
    scores: { safety: -4, care: 7, speed: 2 },
  });

  it("fits a large realistic course without degrading", () => {
    const result = encodeWithBudget(bigCourse(300));
    expect(result.degraded).toBe(false);
    expect(result.data.length).toBeLessThan(DEFAULT_BUDGET);
  });

  it("never exceeds the SCORM 1.2 ceiling, even absurdly oversized", () => {
    const result = encodeWithBudget(bigCourse(5000));
    expect(result.data.length).toBeLessThanOrEqual(DEFAULT_BUDGET);
    expect(result.data.length).toBeLessThan(SCORM12_SUSPEND_LIMIT);
    expect(result.degraded).toBe(true);
    expect(result.notes.length).toBeGreaterThan(0);
  });

  it("keeps the learner's position when it degrades", () => {
    const result = encodeWithBudget(bigCourse(5000));
    const decoded = decode(result.data);
    expect(decoded?.cursor).toBe(120);
  });
});

describe("fingerprint", () => {
  it("is stable for identical structure and differs when it changes", () => {
    expect(fingerprintOf(["a", "b"])).toBe(fingerprintOf(["a", "b"]));
    expect(fingerprintOf(["a", "b"])).not.toBe(fingerprintOf(["a", "c"]));
    expect(fingerprintOf(["ab", "c"])).not.toBe(fingerprintOf(["a", "bc"]));
  });
});
