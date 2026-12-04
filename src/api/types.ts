/** Money / quantities sent as text so no digit is lost, e.g. "1250.00". */
export type Decimal = string;
/** ISO 8601 UTC, e.g. "2026-11-30T09:15:00.000Z". */
export type IsoDateTime = string;

/** House cursor paging (`meta` of a list answer). */
export interface PageMeta {
  nextCursor?: string | null;
  limit?: number;
  total?: number;
  [extra: string]: unknown;
}

export interface ApiResult<T> {
  data: T;
  meta?: PageMeta;
  etag: string | null;
  status: number;
  /** File downloads: name from Content-Disposition. */
  fileName?: string;
}

export interface CallOptions {
  signal?: AbortSignal;
  /** Row version for optimistic locking; sent as `If-Match: "<version>"`. */
  ifMatch?: string | number;
  /** One key per user action (see idempotency.ts). */
  idempotencyKey?: string;
  /** Another bearer token than the session (MFA enrolment); never refreshed. */
  token?: string;
  /** Sign-in calls: no token, no refresh on 401. */
  anonymous?: boolean;
}
