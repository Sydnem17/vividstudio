import type { Course } from "@/schema/course";
import { allImageSources } from "@/schema/course";
import { collectAssetIds, packageResolver, type AssetResolver } from "@/renderer/assets";
import { ALLOWED_MIME, listAssets, readAsset, type AssetRecord } from "@/server/assets";

export interface PackagedAsset {
  /** Path inside the package, relative to index.html. */
  path: string;
  data: Buffer;
  record: AssetRecord;
}

export interface AssetBundle {
  files: PackagedAsset[];
  resolver: AssetResolver;
  /** Asset ids a block still references but whose file has gone missing. */
  missing: string[];
  totalBytes: number;
}

/**
 * Gathers the media a course actually uses and works out where each file will
 * sit inside the package.
 *
 * Only referenced assets travel: an author who uploads six images and uses two
 * should not ship the other four to every learner.
 */
export async function bundleAssets(course: Course): Promise<AssetBundle> {
  const ids = collectAssetIds(allImageSources(course));
  if (ids.length === 0) {
    return { files: [], resolver: packageResolver({}), missing: [], totalBytes: 0 };
  }

  const known = new Map((await listAssets(course.id)).map((record) => [record.id, record]));
  const files: PackagedAsset[] = [];
  const paths: Record<string, string> = {};
  const missing: string[] = [];
  let totalBytes = 0;

  for (const id of ids) {
    const record = known.get(id);
    const asset = record ? await readAsset(course.id, id) : null;
    if (!record || !asset) {
      missing.push(id);
      continue;
    }
    // Named by id, not by the original filename: two uploads called
    // "screenshot.png" must not collide inside the package.
    const path = `assets/${record.id}.${ALLOWED_MIME[record.mime]}`;
    paths[id] = path;
    files.push({ path, data: asset.data, record });
    totalBytes += record.bytes;
  }

  return { files, resolver: packageResolver(paths), missing, totalBytes };
}
