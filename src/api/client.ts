import { getDemo } from './demo';
import { ApiError, toApiError } from './errors';
import { AUX, OPS, type AuxKey, type Method, type OpKey, type VendorOp } from './ops';
import { API_BASE, session, type Session } from './session';
import type { ApiResult, CallOptions, PageMeta } from './types';

/** A gateway route, `{name}` = path parameter. */
export interface Target {
  method: Method;
  path: string;
}

export interface CallInput extends CallOptions {
  params?: object;
  query?: object;
  body?: unknown;
}

export interface ClientDeps {
  fetch: typeof fetch;
  session: Pick<Session, 'token' | 'refresh'>;
  baseUrl: string;
  timeoutMs: number;
}

/** A documented endpoint the backend does not serve yet. No request is ever sent for it. */
export class PendingApiError extends ApiError {
  readonly op: VendorOp;
  constructor(op: VendorOp) {
    super({
      status: 501,
      code: 'PENDING_API',
      message: `${op.method} ${op.path} (API #${String(op.n)}) is not built in the backend yet`,
    });
    this.name = 'PendingApiError';
    this.op = op;
  }
}

/** `/a/{id}` + { id } → `/a/123`. A missing value is a programming error. */
export function buildPath(path: string, params: object = {}): string {
  const values = params as Record<string, unknown>;
  return path.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = values[name];
    if (v === undefined || v === null || v === '')
      throw new Error(`Missing path parameter "${name}" in ${path}`);
    return encodeURIComponent(String(v));
  });
}

/** Empty values are left out; arrays repeat the key (`?a=1&a=2`). */
export function buildQuery(query: object = {}): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    for (const item of Array.isArray(v) ? (v as unknown[]) : [v]) {
      if (item === undefined || item === null || item === '') continue;
      q.append(k, String(item));
    }
  }
  const s = q.toString();
  return s === '' ? '' : `?${s}`;
}

const fileNameOf = (res: Response): string | undefined => {
  const cd = res.headers.get('content-disposition') ?? '';
  const star = /filename\*=UTF-8''([^;]+)/i.exec(cd)?.[1];
  if (star !== undefined) return decodeURIComponent(star);
  return /filename="?([^";]+)"?/i.exec(cd)?.[1];
};

/** The one HTTP client of the portal: token, refresh, error mapping, optimistic lock, idempotency. */
export function createClient(deps: ClientDeps) {
  async function send(target: Target, input: CallInput, token: string | null): Promise<Response> {
    const isWrite = target.method !== 'GET';
    const url = `${deps.baseUrl}${buildPath(target.path, input.params)}${buildQuery(input.query)}`;
    const headers = new Headers({ Accept: 'application/json, */*' });
    if (token !== null) headers.set('Authorization', `Bearer ${token}`);
    if (input.ifMatch !== undefined)
      headers.set('If-Match', `"${String(input.ifMatch).replace(/^(W\/)?"|"$/g, '')}"`);
    if (input.idempotencyKey !== undefined) headers.set('Idempotency-Key', input.idempotencyKey);
    let body: BodyInit | undefined;
    if (input.body instanceof FormData) body = input.body;
    else if (input.body !== undefined) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(input.body);
    }
    const timeout = AbortSignal.timeout(deps.timeoutMs);
    const signal = input.signal === undefined ? timeout : AbortSignal.any([input.signal, timeout]);
    try {
      return await deps.fetch(url, {
        method: target.method,
        headers,
        signal,
        credentials: 'same-origin',
        ...(body === undefined ? {} : { body }),
      });
    } catch (error) {
      if (input.signal?.aborted === true) throw error; // the caller cancelled (page left)
      const timedOut = timeout.aborted;
      throw new ApiError({
        status: 0,
        code: timedOut ? 'TIMEOUT' : 'NETWORK',
        message: timedOut ? 'The server took too long to answer' : 'Cannot reach the server',
        outcomeUnknown: isWrite,
      });
    }
  }

  async function call<T>(target: Target, input: CallInput = {}): Promise<ApiResult<T>> {
    const isWrite = target.method !== 'GET';
    const used = input.anonymous === true ? null : (input.token ?? deps.session.token);
    let res = await send(target, input, used);
    if (res.status === 401 && input.anonymous !== true && input.token === undefined) {
      // One refresh for all callers, then exactly one replay: same body, same Idempotency-Key.
      const fresh = await deps.session.refresh(used);
      res = await send(target, input, fresh);
    }
    if (!res.ok) throw await toApiError(res, isWrite);
    const base = { etag: res.headers.get('etag'), status: res.status };
    if (res.status === 204) return { ...base, data: null as T };
    if (!(res.headers.get('content-type') ?? '').includes('json')) {
      const name = fileNameOf(res);
      return {
        ...base,
        data: (await res.blob()) as T,
        ...(name === undefined ? {} : { fileName: name }),
      };
    }
    let json: { data?: T; meta?: PageMeta };
    try {
      json = (await res.json()) as { data?: T; meta?: PageMeta };
    } catch {
      throw new ApiError({
        status: res.status,
        code: 'BAD_RESPONSE',
        message: 'The server sent an answer the portal cannot read',
        outcomeUnknown: isWrite,
      });
    }
    return {
      ...base,
      data: json.data as T,
      ...(json.meta === undefined ? {} : { meta: json.meta }),
    };
  }

  return {
    call,
    /**
     * A documented endpoint (API List row). When it is not built: the sample data answers in demo mode,
     * otherwise it throws PendingApiError without a request.
     */
    op<T>(key: OpKey, input: CallInput = {}): Promise<ApiResult<T>> {
      const op: VendorOp = OPS[key];
      if (op.live === null) {
        const demo = getDemo();
        return demo === null ? Promise.reject(new PendingApiError(op)) : (demo.answer(key, input) as Promise<ApiResult<T>>);
      }
      return call<T>(op.live, { ...input, anonymous: input.anonymous ?? op.anonymous });
    },
    /** An existing helper endpoint a documented flow also needs. */
    aux<T>(key: AuxKey, input: CallInput = {}): Promise<ApiResult<T>> {
      return call<T>(AUX[key], input);
    },
  };
}

export const api = createClient({
  fetch: (...args) => fetch(...args),
  session,
  baseUrl: API_BASE,
  timeoutMs: 30_000,
});
