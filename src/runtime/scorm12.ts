/**
 * SCORM 1.2 run-time adapter for the *content* side of the package.
 *
 * `scorm-again` implements the LMS half of the conversation (it provides
 * `window.API`); Vivid Studio uses it for the built-in test harness. Inside a
 * published package we are the SCO, so what we need is the other half: find the
 * API the LMS exposed, and talk to it defensively.
 *
 * Dependency-free and framework-free so it can be inlined into the player.
 */

export interface Scorm12Api {
  LMSInitialize(arg: string): string;
  LMSFinish(arg: string): string;
  LMSGetValue(key: string): string;
  LMSSetValue(key: string, value: string): string;
  LMSCommit(arg: string): string;
  LMSGetLastError(): string;
  LMSGetErrorString(code: string): string;
  LMSGetDiagnostic(code: string): string;
}

interface ApiWindow {
  API?: Scorm12Api;
  parent?: ApiWindow;
  opener?: ApiWindow | null;
}

/** Guards against a self-referential `window.parent` at the top of the chain. */
const MAX_DEPTH = 10;

function searchChain(start: ApiWindow | null | undefined): Scorm12Api | null {
  let current = start;
  let depth = 0;
  while (current && depth < MAX_DEPTH) {
    try {
      if (current.API) return current.API;
    } catch {
      // Cross-origin frame: unreadable, so stop walking this chain.
      return null;
    }
    if (current.parent === current) break;
    current = current.parent;
    depth += 1;
  }
  return null;
}

/**
 * Standard discovery: walk the frame ancestors, then the opener's ancestors
 * (LMSs that launch content in a new window).
 */
export function findApi(win: ApiWindow | null | undefined): Scorm12Api | null {
  if (!win) return null;
  const fromParents = searchChain(win);
  if (fromParents) return fromParents;
  try {
    if (win.opener) return searchChain(win.opener);
  } catch {
    return null;
  }
  return null;
}

export interface ScormError {
  code: string;
  message: string;
  diagnostic: string;
}

export interface ScormConnection {
  readonly available: boolean;
  initialize(): boolean;
  get(key: string): string;
  set(key: string, value: string): boolean;
  commit(): boolean;
  finish(): boolean;
  lastError(): ScormError;
  /** Every call made, for the authoring-side test harness. */
  readonly log: string[];
}

export interface ConnectionOptions {
  /** Called on any LMS error so the player can surface it rather than fail mutely. */
  onError?: (error: ScormError, context: string) => void;
  /** Records traffic for the built-in LMS test harness. */
  trace?: boolean;
}

export function createConnection(
  win: ApiWindow | null | undefined,
  options: ConnectionOptions = {},
): ScormConnection {
  const api = findApi(win);
  const log: string[] = [];
  let initialised = false;
  let terminated = false;

  const record = (line: string) => {
    if (options.trace) log.push(line);
  };

  const lastError = (): ScormError => {
    if (!api) return { code: "0", message: "", diagnostic: "" };
    const code = api.LMSGetLastError();
    return {
      code,
      message: code === "0" ? "" : api.LMSGetErrorString(code),
      diagnostic: code === "0" ? "" : api.LMSGetDiagnostic(code),
    };
  };

  const check = (context: string): boolean => {
    const error = lastError();
    if (error.code !== "0") {
      record(`! ${context} → ${error.code} ${error.message}`);
      options.onError?.(error, context);
      return false;
    }
    return true;
  };

  return {
    available: api !== null,
    log,

    initialize() {
      if (!api || initialised) return initialised;
      const ok = api.LMSInitialize("") === "true";
      record(`LMSInitialize → ${ok}`);
      initialised = ok && check("LMSInitialize");
      return initialised;
    },

    get(key) {
      if (!api || !initialised) return "";
      const value = api.LMSGetValue(key);
      record(`LMSGetValue(${key}) → "${value}"`);
      check(`LMSGetValue(${key})`);
      return value ?? "";
    },

    set(key, value) {
      if (!api || !initialised || terminated) return false;
      const ok = api.LMSSetValue(key, value) === "true";
      record(`LMSSetValue(${key}, "${truncate(value)}") → ${ok}`);
      return ok && check(`LMSSetValue(${key})`);
    },

    commit() {
      if (!api || !initialised || terminated) return false;
      const ok = api.LMSCommit("") === "true";
      record(`LMSCommit → ${ok}`);
      return ok && check("LMSCommit");
    },

    finish() {
      if (!api || !initialised || terminated) return false;
      terminated = true;
      const ok = api.LMSFinish("") === "true";
      record(`LMSFinish → ${ok}`);
      return ok && check("LMSFinish");
    },

    lastError,
  };
}

function truncate(value: string): string {
  return value.length > 60 ? `${value.slice(0, 57)}…` : value;
}

/** CMI keys used by Vivid Studio, named once so typos surface in one place. */
export const CMI = {
  lessonStatus: "cmi.core.lesson_status",
  lessonLocation: "cmi.core.lesson_location",
  suspendData: "cmi.suspend_data",
  scoreRaw: "cmi.core.score.raw",
  scoreMin: "cmi.core.score.min",
  scoreMax: "cmi.core.score.max",
  entry: "cmi.core.entry",
  exit: "cmi.core.exit",
  sessionTime: "cmi.core.session_time",
  studentName: "cmi.core.student_name",
} as const;

/** SCORM 1.2 session time: HHHH:MM:SS.SS */
export function formatSessionTime(milliseconds: number): string {
  const total = Math.max(0, milliseconds) / 1000;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(Math.floor(value)).padStart(2, "0");
  return `${String(hours).padStart(2, "0")}:${pad(minutes)}:${pad(seconds)}.${String(
    Math.floor((seconds % 1) * 100),
  ).padStart(2, "0")}`;
}
