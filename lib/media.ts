/**
 * Media URL helpers shared by the public CMS mapping and admin UI.
 *
 * Local `/uploads/...` assets were written to the old server's ephemeral disk
 * and are not present in production (uploads now go to Cloudinary). Treat those
 * paths as missing in production so the UI can fall back instead of rendering
 * broken images. In development the local disk is real, so they are preserved.
 */
export function isStaleUploadUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return url.startsWith('/uploads/');
}

/**
 * Returns a usable media URL, or an empty string when the asset cannot be
 * served in the current environment.
 */
export function servedMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  const value = String(url).trim();
  if (!value) return '';
  if (isStaleUploadUrl(value) && process.env.NODE_ENV === 'production') return '';
  return value;
}

/**
 * Same as `servedMediaUrl`, but returns `undefined` for missing assets so
 * optional fields stay absent rather than empty strings.
 */
export function servedMediaUrlOptional(url: string | null | undefined): string | undefined {
  return servedMediaUrl(url) || undefined;
}
