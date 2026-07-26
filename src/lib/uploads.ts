import 'server-only';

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
