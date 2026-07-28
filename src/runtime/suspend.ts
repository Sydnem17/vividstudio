/**
 * Compact, versioned resume state for SCORM `cmi.suspend_data`.
 *
 * SCORM 1.2 guarantees only 4,096 characters (an SPM). Overflow is silently
 * truncated by most LMSs, and a truncated blob decodes to nothing — which the
 * learner experiences as "the course keeps restarting". So the encoding is
 * designed to be small from the outset, and `encodeWithBudget` degrades
 * deliberately rather than letting the LMS truncate arbitrarily.
 *
 * This module is shared by the authoring preview and by the published package,
 * and must stay dependency-free so it can be inlined into the player bundle.
 */

export const SUSPEND_VERSION = 1;

/** SCORM 1.2 smallest permitted maximum for cmi.suspend_data. */
export const SCORM12_SUSPEND_LIMIT = 4096;
/** SCORM 2004 raises the ceiling; kept here so the codec can be reused. */
export const SCORM2004_SUSPEND_LIMIT = 64000;
/** Headroom below the hard ceiling, for LMSs that count encoding differently. */
export const DEFAULT_BUDGET = 3800;

export interface AnswerState {
  /** Bitmask of selected option indices (single-choice sets exactly one bit). */
  mask: number;
  /** Attempts used so far, capped at 15 by the packing. */
  attempts: number;
  /** Whether the recorded response was correct / the best available choice. */
  correct: boolean;
}

export interface RuntimeState {
  /** Structure fingerprint; a mismatch on resume means the course changed. */
  fingerprint: string;
  /** Index of the lesson the learner was on, in linear order. */
  cursor: number;
  /** Lesson indices already visited. */
  visited: number[];
  /** Interaction index → response. Only answered interactions are stored. */
  answers: Record<number, AnswerState>;
  /** Named score buckets, e.g. { safety: -2 }. Values are integers. */
  scores: Record<string, number>;
}

export interface EncodeResult {
  data: string;
  /** True when detail was dropped to stay inside the budget. */
  degraded: boolean;
  /** Human-readable note for the author-facing publish report. */
  notes: string[];
}

const FIELD = "~";
const PAIR = ",";
const KV = ":";

export function emptyState(fingerprint: string): RuntimeState {
  return { fingerprint, cursor: 0, visited: [], answers: {}, scores: {} };
}

// ─── base64url for the visited bitfield ──────────────────────────────────────

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function bytesToB64(bytes: number[]): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += B64[b0 >> 2];
    out += B64[((b0 & 3) << 4) | ((b1 ?? 0) >> 4)];
    if (b1 === undefined) break;
    out += B64[((b1 & 15) << 2) | ((b2 ?? 0) >> 6)];
    if (b2 === undefined) break;
    out += B64[b2 & 63];
  }
  return out;
}

function b64ToBytes(value: string): number[] {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of value) {
    const index = B64.indexOf(char);
    if (index < 0) continue;
    buffer = (buffer << 6) | index;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return bytes;
}

export function packBitfield(indices: number[]): string {
  if (indices.length === 0) return "";
  const highest = Math.max(...indices);
  const bytes = new Array<number>(Math.floor(highest / 8) + 1).fill(0);
  for (const index of indices) {
    if (index < 0) continue;
    bytes[Math.floor(index / 8)] |= 1 << index % 8;
  }
  return bytesToB64(bytes);
}

export function unpackBitfield(value: string): number[] {
  const bytes = b64ToBytes(value);
  const indices: number[] = [];
  bytes.forEach((byte, byteIndex) => {
    for (let bit = 0; bit < 8; bit += 1) {
      if (byte & (1 << bit)) indices.push(byteIndex * 8 + bit);
    }
  });
  return indices;
}

// ─── answer packing ──────────────────────────────────────────────────────────

/**
 * One base36 integer per answer: mask << 5 | attempts << 1 | correct.
 * A 4-option single-answer question with one attempt costs three characters
 * including its index, which keeps a 60-question course well inside budget.
 */
export function packAnswer(answer: AnswerState): string {
  const attempts = Math.min(Math.max(answer.attempts, 0), 15);
  const packed = answer.mask * 32 + attempts * 2 + (answer.correct ? 1 : 0);
  return packed.toString(36);
}

export function unpackAnswer(value: string): AnswerState {
  const packed = parseInt(value, 36);
  if (!Number.isFinite(packed) || packed < 0) return { mask: 0, attempts: 0, correct: false };
  return {
    mask: Math.floor(packed / 32),
    attempts: Math.floor((packed % 32) / 2),
    correct: (packed & 1) === 1,
  };
}

// ─── encode / decode ─────────────────────────────────────────────────────────

function encodeAnswers(answers: Record<number, AnswerState>): string {
  return Object.keys(answers)
    .map(Number)
    .sort((a, b) => a - b)
    .map((index) => `${index.toString(36)}${KV}${packAnswer(answers[index])}`)
    .join(PAIR);
}

function encodeScores(scores: Record<string, number>): string {
  return Object.keys(scores)
    .sort()
    .filter((key) => scores[key] !== 0)
    .map((key) => `${key.slice(0, 6)}${KV}${Math.round(scores[key]).toString(36)}`)
    .join(PAIR);
}

export function encode(state: RuntimeState): string {
  return [
    `v${SUSPEND_VERSION}`,
    state.fingerprint,
    state.cursor.toString(36),
    packBitfield(state.visited),
    encodeAnswers(state.answers),
    encodeScores(state.scores),
  ].join(FIELD);
}

export function decode(data: string | null | undefined): RuntimeState | null {
  if (!data) return null;
  const parts = data.split(FIELD);
  if (parts.length < 4) return null;
  const [version, fingerprint, cursor, visited, answers = "", scores = ""] = parts;
  if (version !== `v${SUSPEND_VERSION}`) return null;

  const state: RuntimeState = {
    fingerprint,
    cursor: parseInt(cursor, 36) || 0,
    visited: unpackBitfield(visited),
    answers: {},
    scores: {},
  };

  for (const pair of answers.split(PAIR)) {
    if (!pair) continue;
    const [index, packed] = pair.split(KV);
    if (packed === undefined) continue;
    const parsed = parseInt(index, 36);
    if (!Number.isFinite(parsed)) continue;
    state.answers[parsed] = unpackAnswer(packed);
  }

  for (const pair of scores.split(PAIR)) {
    if (!pair) continue;
    const [key, packed] = pair.split(KV);
    if (packed === undefined) continue;
    state.scores[key] = parseInt(packed, 36) || 0;
  }

  return state;
}

/**
 * Restores state only when it belongs to this exact course structure. Anything
 * else is discarded: resuming a learner into a course that has since been
 * re-sequenced is worse than starting them cleanly.
 */
export function restore(data: string | null | undefined, fingerprint: string): RuntimeState {
  const decoded = decode(data);
  if (!decoded || decoded.fingerprint !== fingerprint) return emptyState(fingerprint);
  return decoded;
}

/**
 * Encodes within a budget, shedding the least valuable detail first:
 *   1. score buckets, 2. per-answer detail (keeping an answered bitfield),
 *   3. visited detail (keeping the cursor).
 * The learner always keeps their place, which is what resume is really for.
 */
export function encodeWithBudget(
  state: RuntimeState,
  budget: number = DEFAULT_BUDGET,
): EncodeResult {
  const notes: string[] = [];
  let candidate = encode(state);
  if (candidate.length <= budget) return { data: candidate, degraded: false, notes };

  const withoutScores: RuntimeState = { ...state, scores: {} };
  candidate = encode(withoutScores);
  notes.push("Score buckets were dropped from resume data to stay within the SCORM 1.2 limit.");
  if (candidate.length <= budget) return { data: candidate, degraded: true, notes };

  // Keep *that* each interaction was answered, discard *what* was answered.
  const answeredOnly: Record<number, AnswerState> = {};
  for (const key of Object.keys(state.answers)) {
    answeredOnly[Number(key)] = { mask: 0, attempts: 1, correct: state.answers[Number(key)].correct };
  }
  candidate = encode({ ...withoutScores, answers: answeredOnly });
  notes.push("Per-answer detail was reduced to answered/correct flags.");
  if (candidate.length <= budget) return { data: candidate, degraded: true, notes };

  candidate = encode({ ...withoutScores, answers: {}, visited: [] });
  notes.push("Only the learner's position could be stored. Consider splitting this course.");
  return { data: candidate.slice(0, budget), degraded: true, notes };
}

/** Cheap, stable structure hash. Not cryptographic — it only detects change. */
export function fingerprintOf(parts: string[]): string {
  let hash = 2166136261;
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 1) {
      hash ^= part.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= 0x2f;
  }
  return (hash >>> 0).toString(36);
}
