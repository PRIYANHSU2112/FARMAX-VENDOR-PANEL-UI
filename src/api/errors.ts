export interface FieldIssue {
  path: string;
  message: string;
}

interface ApiErrorInit {
  status: number;
  code: string;
  message: string;
  details?: unknown;
  requestId?: string | null;
  retryAfter?: number | null;
  /** A write whose result is not known (no answer, timeout, 5xx): only the same request may be retried. */
  outcomeUnknown?: boolean;
}

/** Every failed API call. `status` 0 = no answer from the server. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  readonly requestId: string | null;
  readonly retryAfter: number | null;
  readonly outcomeUnknown: boolean;

  constructor(init: ApiErrorInit) {
    super(init.message);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.details = init.details;
    this.requestId = init.requestId ?? null;
    this.retryAfter = init.retryAfter ?? null;
    this.outcomeUnknown = init.outcomeUnknown ?? false;
  }

  /** 422 field errors (`details.issues`), path in dot notation. */
  get issues(): FieldIssue[] {
    const d = this.details as { issues?: unknown } | null | undefined;
    if (!Array.isArray(d?.issues)) return [];
    return (d.issues as { path?: unknown; message?: unknown }[]).map((i) => ({
      path: (Array.isArray(i.path) ? i.path.join('.') : String(i.path ?? ''))
        .replace(/^(body|querystring|query|params)\.?/, '')
        .replace(/\[(\d+)\]/g, '.$1'),
      message: String(i.message ?? 'Invalid value'),
    }));
  }

  get isNetwork() {
    return this.status === 0;
  }
}

/** The session is over: the user must sign in again. */
export class SessionEndedError extends ApiError {
  constructor(message = 'Your session has ended. Please sign in again.') {
    super({ status: 401, code: 'SESSION_ENDED', message });
    this.name = 'SessionEndedError';
  }
}

/** One line a user understands. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError))
    return error instanceof Error ? error.message : 'Something went wrong';
  if (error.isNetwork)
    return error.code === 'TIMEOUT'
      ? 'The server took too long to answer.'
      : 'Cannot reach the server. Check your connection.';
  switch (error.status) {
    case 403:
      return error.message === 'Forbidden' || error.message === ''
        ? 'You do not have permission for this.'
        : error.message;
    case 429:
      return error.retryAfter === null
        ? 'Too many requests. Try again in a moment.'
        : `Too many requests. Try again in ${String(error.retryAfter)} seconds.`;
    case 500:
      return `Something went wrong on the server.${error.requestId === null ? '' : ` Reference: ${error.requestId}`}`;
    case 502:
    case 503:
    case 504:
      return 'This service is not available right now. Try again in a moment.';
    default:
      return error.message;
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: unknown; requestId?: string };
}

/** Response → ApiError (standard envelope, or anything a proxy answered). */
export async function toApiError(res: Response, isWrite: boolean): Promise<ApiError> {
  let body: ErrorBody | null = null;
  try {
    body = (await res.json()) as ErrorBody;
  } catch {
    /* not JSON (proxy page, empty body) */
  }
  const retry = Number(res.headers.get('retry-after'));
  return new ApiError({
    status: res.status,
    code: body?.error?.code ?? `HTTP_${String(res.status)}`,
    message: body?.error?.message ?? (res.statusText || `Request failed (${String(res.status)})`),
    details: body?.error?.details,
    requestId: body?.error?.requestId ?? res.headers.get('x-request-id'),
    retryAfter: res.headers.has('retry-after') && Number.isFinite(retry) ? retry : null,
    outcomeUnknown: isWrite && res.status >= 500,
  });
}
