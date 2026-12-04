import { describe, expect, it, vi } from 'vitest';

import { PendingApiError, buildPath, buildQuery, createClient } from './client';
import { ApiError } from './errors';

const ok = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: status === 204 ? {} : { 'content-type': 'application/json' },
  });

function setup(answers: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>(() => {
    const next = answers.shift();
    return next === undefined ? Promise.reject(new Error('no answer')) : Promise.resolve(next);
  });
  const refresh = vi.fn(() => Promise.resolve('fresh'));
  const client = createClient({ fetch, session: { token: 'old', refresh }, baseUrl: '', timeoutMs: 5_000 });
  const header = (call: number, name: string) => new Headers(fetch.mock.calls[call]?.[1]?.headers).get(name);
  return { client, fetch, refresh, header };
}

describe('paths and queries', () => {
  it('fills {params} and encodes them', () => {
    expect(buildPath('/v1/notifications/{id}/read', { id: 'a b' })).toBe('/v1/notifications/a%20b/read');
    expect(() => buildPath('/x/{id}', {})).toThrow(/Missing path parameter "id"/);
  });
  it('leaves out empty values and repeats arrays', () => {
    expect(buildQuery({ a: 1, b: '', c: undefined, d: null, e: ['x', 'y'] })).toBe('?a=1&e=x&e=y');
    expect(buildQuery({})).toBe('');
  });
});

describe('client', () => {
  it('a documented endpoint that is not built makes no request', async () => {
    const { client, fetch } = setup([]);
    await expect(client.op('getVendorDashboard')).rejects.toBeInstanceOf(PendingApiError);
    await expect(client.op('getVendorDashboard')).rejects.toMatchObject({ code: 'PENDING_API', op: { n: 36 } });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('a built endpoint goes to its live gateway path and method', async () => {
    const { client, fetch, header } = setup([ok({ data: { id: 'n1' } })]);
    await client.op('patchNotificationsByIdRead', { params: { id: 'n1' }, query: { app: 'VENDOR' } });
    expect(fetch.mock.calls[0]?.[0]).toBe('/v1/notifications/n1/read?app=VENDOR');
    expect(fetch.mock.calls[0]?.[1]?.method).toBe('POST'); // documented as PATCH
    expect(header(0, 'authorization')).toBe('Bearer old');
  });

  it('sign-in sends no token and is never refreshed', async () => {
    const { client, refresh, header } = setup([ok({ error: { code: 'INVALID_CREDENTIALS', message: 'Wrong email or password' } }, 401)]);
    await expect(client.op('postAuthLogin', { body: { identifier: 'x@y.in', password: 'p' } })).rejects.toMatchObject({ status: 401 });
    expect(header(0, 'authorization')).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('after a 401 it refreshes once and replays once with the same Idempotency-Key', async () => {
    const { client, refresh, header } = setup([ok({}, 401), ok({ data: { saved: true } })]);
    const res = await client.call<{ saved: boolean }>(
      { method: 'POST', path: '/v1/x' },
      { body: { a: 1 }, idempotencyKey: 'key-1' },
    );
    expect(res.data.saved).toBe(true);
    expect(refresh).toHaveBeenCalledOnce();
    expect(refresh).toHaveBeenCalledWith('old');
    expect(header(1, 'authorization')).toBe('Bearer fresh');
    expect(header(0, 'idempotency-key')).toBe('key-1');
    expect(header(1, 'idempotency-key')).toBe('key-1');
  });

  it('a second 401 is an error, not a loop', async () => {
    const { client, refresh, fetch } = setup([ok({}, 401), ok({ error: { code: 'UNAUTHORIZED', message: 'No' } }, 401)]);
    await expect(client.call({ method: 'GET', path: '/v1/x' })).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(refresh).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('maps the error envelope; a 5xx write has an unknown outcome', async () => {
    const { client } = setup([ok({ error: { code: 'BOOM', message: 'Down', requestId: 'req-9' } }, 503)]);
    const error = await client.call({ method: 'POST', path: '/v1/x' }, { body: {} }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 503, code: 'BOOM', requestId: 'req-9', outcomeUnknown: true });
  });

  it('204 gives null data; meta is passed through for cursor lists', async () => {
    const { client } = setup([ok(null, 204), ok({ data: [1], meta: { nextCursor: 'c2', limit: 1 } })]);
    await expect(client.call({ method: 'POST', path: '/v1/a' })).resolves.toMatchObject({ data: null, status: 204 });
    await expect(client.call({ method: 'GET', path: '/v1/b' })).resolves.toMatchObject({ data: [1], meta: { nextCursor: 'c2' } });
  });
});
