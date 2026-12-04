import { ApiError } from './errors';

/** JSON with sorted keys, so the same data always gives the same text. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  // A file counts by name, size and date: another file is another body.
  if (value instanceof FormData)
    return stable(
      [...value.entries()].map(([k, v]) => [
        k,
        typeof v === 'string' ? v : `${v.name}:${String(v.size)}:${String(v.lastModified)}`,
      ]),
    );
  if (value !== null && typeof value === 'object')
    return `{${Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`)
      .join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}

/**
 * The Idempotency-Key of ONE user action (one open form or confirm dialog).
 * - double click, timeout, 5xx, network retry, replay after a token refresh → same key
 * - body changed after a definite answer (4xx) → new key (services refuse the same key with
 *   another body)
 * - result unknown (no answer / 5xx) → only the same request may be sent again (`locked`)
 */
export class ActionKey {
  private key: string;
  private body: string | null = null;
  private unknown = false;

  constructor(private readonly newKey: () => string = () => crypto.randomUUID()) {
    this.key = newKey();
  }

  /** The last attempt may have reached the server: only retry it unchanged, or discard. */
  get locked() {
    return this.unknown;
  }

  /** Key for this body. Throws when the body changed while the previous result is unknown. */
  for(body: unknown): string {
    const text = stable(body);
    if (this.body !== null && this.body !== text) {
      if (this.unknown)
        throw new Error('The last attempt may have been saved. Retry it unchanged or discard it.');
      this.key = this.newKey();
    }
    this.body = text;
    return this.key;
  }

  /** Records how the attempt ended. */
  settle(error?: unknown) {
    this.unknown = error instanceof ApiError && error.outcomeUnknown;
    if (error === undefined) this.reset();
  }

  /** A new user action. */
  reset() {
    this.key = this.newKey();
    this.body = null;
    this.unknown = false;
  }
}
