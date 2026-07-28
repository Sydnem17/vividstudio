import { build } from "esbuild";
import path from "node:path";

/**
 * Bundles the player from TypeScript at publish time so the package ships the
 * same tested codec and tracking rules the authoring app uses. Bundling — as
 * opposed to keeping a hand-maintained JS copy — is what stops the two halves
 * of the product drifting apart.
 */

let cached: { code: string; builtAt: number } | null = null;
const CACHE_MS = process.env.NODE_ENV === "production" ? Infinity : 2_000;

export async function playerScript(): Promise<string> {
  if (cached && Date.now() - cached.builtAt < CACHE_MS) return cached.code;

  const root = process.cwd();
  const result = await build({
    entryPoints: [path.join(root, "src/publish/runtime/player.ts")],
    bundle: true,
    write: false,
    format: "iife",
    // Published packages must run from a file:// URL and inside old LMS frames.
    target: ["es2018"],
    minify: true,
    legalComments: "none",
    alias: { "@": path.join(root, "src") },
  });

  const code = result.outputFiles?.[0]?.text ?? "";
  if (!code) throw new Error("Vivid Studio: the player bundle came back empty.");
  cached = { code, builtAt: Date.now() };
  return code;
}
