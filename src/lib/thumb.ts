/**
 * Address of the 200 px copy. media-service marks pictures that have one with `-t` before the
 * extension; older pictures have none and are never asked for it.
 */
export const thumbOf = (url: string): string | null =>
  /-t\.webp$/i.test(url) ? url.replace(/-t\.webp$/i, '-t200.webp') : null;
