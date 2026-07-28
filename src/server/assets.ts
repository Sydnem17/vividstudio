import { promises as fs } from "node:fs";
import path from "node:path";
import { nanoid } from "nanoid";

/**
 * Per-course media storage.
 *
 * Assets live beside the course JSON and are referenced from content as
 * `asset:<id>` rather than by URL, so the same course document renders in the
 * editor, in a preview and inside a published package without rewriting the
 * author's content. See `src/renderer/assets.ts` for the resolution rules.
 */

const ROOT = path.join(process.cwd(), ".data", "assets");

export interface AssetRecord {
  id: string;
  filename: string;
  mime: string;
  bytes: number;
  /** Intrinsic size, captured at upload so markup can reserve the space. */
  width: number;
  height: number;
  uploadedAt: string;
}

/**
 * SVG is deliberately excluded. It is a document format that can carry script
 * and external references, and it would be served from our own origin — the
 * convenience is not worth handing every author an XSS vector.
 */
export const ALLOWED_MIME: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const MAX_ASSET_BYTES = 5 * 1024 * 1024;

function courseDir(courseId: string) {
  const safe = courseId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safe) throw new Error("Invalid course id");
  return path.join(ROOT, safe);
}

function indexPath(courseId: string) {
  return path.join(courseDir(courseId), "index.json");
}

export async function listAssets(courseId: string): Promise<AssetRecord[]> {
  try {
    const raw = await fs.readFile(indexPath(courseId), "utf8");
    return JSON.parse(raw) as AssetRecord[];
  } catch {
    return [];
  }
}

async function writeIndex(courseId: string, records: AssetRecord[]) {
  await fs.mkdir(courseDir(courseId), { recursive: true });
  await fs.writeFile(indexPath(courseId), JSON.stringify(records, null, 2), "utf8");
}

export async function getAsset(courseId: string, assetId: string): Promise<AssetRecord | null> {
  const records = await listAssets(courseId);
  return records.find((record) => record.id === assetId) ?? null;
}

export function assetFilePath(courseId: string, record: AssetRecord): string {
  return path.join(courseDir(courseId), `${record.id}.${ALLOWED_MIME[record.mime]}`);
}

export async function readAsset(courseId: string, assetId: string): Promise<{
  record: AssetRecord;
  data: Buffer;
} | null> {
  const record = await getAsset(courseId, assetId);
  if (!record) return null;
  try {
    return { record, data: await fs.readFile(assetFilePath(courseId, record)) };
  } catch {
    return null;
  }
}

export interface SaveAssetInput {
  filename: string;
  mime: string;
  data: Buffer;
  width: number;
  height: number;
}

export async function saveAsset(courseId: string, input: SaveAssetInput): Promise<AssetRecord> {
  const extension = ALLOWED_MIME[input.mime];
  if (!extension) {
    throw new AssetError(
      `${input.mime || "That file type"} cannot be used. Upload a PNG, JPEG, WebP or GIF.`,
    );
  }
  if (input.data.byteLength > MAX_ASSET_BYTES) {
    throw new AssetError(
      `That image is ${formatBytes(input.data.byteLength)}. The limit is ${formatBytes(MAX_ASSET_BYTES)} — large images also make the published package slow to download.`,
    );
  }
  if (input.data.byteLength === 0) {
    throw new AssetError("That file is empty.");
  }

  const record: AssetRecord = {
    id: `ast_${nanoid(10)}`,
    filename: sanitiseFilename(input.filename),
    mime: input.mime,
    bytes: input.data.byteLength,
    width: Math.max(0, Math.round(input.width)),
    height: Math.max(0, Math.round(input.height)),
    uploadedAt: new Date().toISOString(),
  };

  await fs.mkdir(courseDir(courseId), { recursive: true });
  await fs.writeFile(assetFilePath(courseId, record), input.data);
  await writeIndex(courseId, [...(await listAssets(courseId)), record]);
  return record;
}

export async function deleteAsset(courseId: string, assetId: string): Promise<void> {
  const records = await listAssets(courseId);
  const record = records.find((item) => item.id === assetId);
  if (!record) return;
  try {
    await fs.unlink(assetFilePath(courseId, record));
  } catch {
    /* already gone */
  }
  await writeIndex(
    courseId,
    records.filter((item) => item.id !== assetId),
  );
}

export class AssetError extends Error {}

/** Kept only for display and for a readable filename inside the package. */
function sanitiseFilename(filename: string): string {
  return (
    filename
      .replace(/[^a-zA-Z0-9._ -]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "image"
  );
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
