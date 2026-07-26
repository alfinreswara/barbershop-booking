import { describe, expect, it } from 'vitest';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  buildObjectPath,
  isUploadKind,
} from '@/lib/uploads';

describe('isUploadKind', () => {
  it('accepts the three known kinds', () => {
    expect(isUploadKind('barber')).toBe(true);
    expect(isUploadKind('service')).toBe(true);
    expect(isUploadKind('avatar')).toBe(true);
  });

  it('rejects anything else, including path fragments', () => {
    for (const value of ['', 'admin', '../', undefined, null, 42]) {
      expect(isUploadKind(value)).toBe(false);
    }
  });
});

describe('ALLOWED_IMAGE_TYPES', () => {
  it('maps the three permitted types to a safe extension', () => {
    expect(ALLOWED_IMAGE_TYPES['image/jpeg']).toBe('jpg');
    expect(ALLOWED_IMAGE_TYPES['image/png']).toBe('png');
    expect(ALLOWED_IMAGE_TYPES['image/webp']).toBe('webp');
  });

  it('has no entry for types that would be served back as active content', () => {
    // The bucket is public, so a stored .html or .svg would be fetchable as a
    // document with whatever script it carries.
    for (const type of ['text/html', 'image/svg+xml', 'application/pdf', '']) {
      expect(ALLOWED_IMAGE_TYPES[type]).toBeUndefined();
    }
  });
});

describe('buildObjectPath', () => {
  it('namespaces avatars per user', () => {
    const path = buildObjectPath('avatar', 'user-123', 'png');
    expect(path.startsWith('avatars/user-123/')).toBe(true);
    expect(path.endsWith('.png')).toBe(true);
  });

  it('keeps shop content out of user folders', () => {
    expect(buildObjectPath('barber', 'user-123', 'jpg').startsWith('barbers/')).toBe(true);
    expect(buildObjectPath('service', 'user-123', 'jpg').startsWith('services/')).toBe(true);
  });

  it('never repeats a path, so an upload cannot clobber an earlier one', () => {
    const paths = new Set(
      Array.from({ length: 200 }, () => buildObjectPath('barber', 'user-123', 'jpg'))
    );
    expect(paths.size).toBe(200);
  });

  it('takes the extension from the detected type, not from a filename', () => {
    // The route passes ALLOWED_IMAGE_TYPES[file.type]; a caller-supplied
    // "photo.html" can never reach this argument.
    expect(buildObjectPath('barber', 'u', 'jpg')).toMatch(/\.jpg$/);
  });
});

describe('MAX_IMAGE_BYTES', () => {
  it('matches the 2 MiB limit declared on the bucket in migration 005', () => {
    expect(MAX_IMAGE_BYTES).toBe(2097152);
  });
});
