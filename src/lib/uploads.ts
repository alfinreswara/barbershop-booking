import 'server-only';
import { createAdminClient } from './supabase/server';
import { logger } from './logger';

/**
 * Shared upload rules, kept in one place so the API route, the storage bucket
 * definition and the client-side picker cannot drift apart.
 */

export const IMAGE_BUCKET = 'images';

/** 2 MiB. Mirrored in migration 005 as the bucket's file_size_limit. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/**
 * Allowed types, mapped to the extension used when storing.
 *
 * An allow-list rather than a block-list, and the extension comes from the
 * detected type rather than the uploaded filename — a caller-supplied name
 * could otherwise put `.html` in a public bucket and get it served back.
 */
export const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Where each kind of image lives inside the bucket. */
export const UPLOAD_KINDS = ['barber', 'service', 'avatar'] as const;
export type UploadKind = (typeof UPLOAD_KINDS)[number];

export function isUploadKind(value: unknown): value is UploadKind {
  return typeof value === 'string' && (UPLOAD_KINDS as readonly string[]).includes(value);
}

/**
 * Build the object path.
 *
 * Avatars are namespaced per user so one account's uploads can never collide
 * with another's, and a stray listing stays attributable.
 */
export function buildObjectPath(kind: UploadKind, userId: string, extension: string): string {
  const unique = `${Date.now()}-${crypto.randomUUID()}`;
  return kind === 'avatar'
    ? `avatars/${userId}/${unique}.${extension}`
    : `${kind}s/${unique}.${extension}`;
}

/**
 * Recover the object path from a public URL, or null if the URL does not point
 * at this bucket.
 *
 * Records may hold URLs from before uploads existed — externally hosted images
 * that must never be treated as ours to delete.
 */
export function objectPathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${IMAGE_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;

  const path = url.slice(index + marker.length).split('?')[0];
  return path ? decodeURIComponent(path) : null;
}

/**
 * Remove an image this app stored, when the record stops pointing at it.
 *
 * Best-effort: a failed delete leaves an unreferenced object, which is waste
 * but not breakage, so it must never fail the update that triggered it.
 * Called after the record is saved — deleting first would destroy the live
 * image if the save then failed.
 */
export async function deleteStoredImage(url: string | null | undefined): Promise<void> {
  const path = objectPathFromUrl(url);
  if (!path) return;

  try {
    const { error } = await createAdminClient().storage.from(IMAGE_BUCKET).remove([path]);
    if (error) {
      logger.warn('Could not delete replaced image', { path, message: error.message });
      return;
    }
    logger.info('Replaced image deleted', { path });
  } catch (e) {
    logger.warn('Could not delete replaced image', { path, error: String(e) });
  }
}
