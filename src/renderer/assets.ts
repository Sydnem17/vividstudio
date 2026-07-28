/**
 * Asset references.
 *
 * Uploaded media is stored in content as `asset:<id>`, never as a URL. The same
 * course document therefore renders correctly in the editor, in a preview and
 * inside a published package — each supplies its own resolver instead of the
 * author's content being rewritten for each destination.
 *
 * External images are still allowed as plain URLs, and pass through untouched.
 */

export const ASSET_PREFIX = "asset:";

export type AssetResolver = (src: string) => string;

export function isAssetRef(src: string): boolean {
  return src.startsWith(ASSET_PREFIX);
}

export function assetRef(id: string): string {
  return `${ASSET_PREFIX}${id}`;
}

export function assetIdOf(src: string): string | null {
  return isAssetRef(src) ? src.slice(ASSET_PREFIX.length) : null;
}

/** Leaves non-asset sources alone; used as the default everywhere. */
export const passthroughResolver: AssetResolver = (src) => src;

/** In the studio and its preview, assets are served by the app. */
export function editorResolver(courseId: string): AssetResolver {
  return (src) => {
    const id = assetIdOf(src);
    return id ? `/api/courses/${courseId}/assets/${id}` : src;
  };
}

/**
 * Inside a package, assets are files sitting next to index.html. Relative paths
 * matter: an LMS serves the package from a path nobody can predict.
 */
export function packageResolver(paths: Record<string, string>): AssetResolver {
  return (src) => {
    const id = assetIdOf(src);
    if (!id) return src;
    return paths[id] ?? "";
  };
}

/** Every asset id a course references, in document order, de-duplicated. */
export function collectAssetIds(sources: string[]): string[] {
  const seen = new Set<string>();
  for (const source of sources) {
    const id = assetIdOf(source);
    if (id) seen.add(id);
  }
  return [...seen];
}
