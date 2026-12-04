import { afterAll, describe, expect, it, vi } from 'vitest';

import type { Me } from '@/features/auth/authContext';
import { vendorRoles } from '@/features/auth/roles';

import { DEMO_ACCOUNTS, DEMO_PASSWORD, installDemoAccounts } from './accounts';

const original = globalThis.fetch;
const real = vi.fn(async () => new Response('real'));
globalThis.fetch = real;
installDemoAccounts();
afterAll(() => {
  globalThis.fetch = original;
});

const BASE = 'http://localhost:5175';
const LOGIN = '/v1/auth/auth/admin/login';
const post = (path: string, body: unknown) =>
  fetch(`${BASE}${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });
const data = async <T = Record<string, unknown>>(res: Response) => ((await res.json()) as { data: T }).data;
const bearer = (token: unknown) => ({ headers: { Authorization: `Bearer ${String(token)}` } });

describe('dev demo accounts', () => {
  it('each account signs in with its own role only', async () => {
    for (const a of DEMO_ACCOUNTS) {
      const signIn = await data(await post(LOGIN, { identifier: a.identifier, password: DEMO_PASSWORD }));
      expect(signIn.status).toBe('authenticated');
      const me = await data<Me>(await fetch(`${BASE}/v1/auth/me`, bearer(signIn.accessToken)));
      expect([...vendorRoles(me.roles)]).toEqual([a.role]);
    }
    expect((await post(LOGIN, { identifier: DEMO_ACCOUNTS[0]?.identifier, password: 'x' })).status).toBe(401);
  });

  it('every other account and call goes to the gateway; a demo session reaches nothing else', async () => {
    real.mockClear();
    expect(await (await post(LOGIN, { identifier: 'a@b.c', password: 'p' })).text()).toBe('real');
    expect(await (await fetch(`${BASE}/v1/auth/me`)).text()).toBe('real');
    expect(await (await fetch(`${BASE}/v1/auth/me`, bearer('other'))).text()).toBe('real');
    expect(real).toHaveBeenCalledTimes(3);

    const signIn = await data(await post(LOGIN, { identifier: 'viewer@vendor.test', password: DEMO_PASSWORD }));
    expect((await fetch(`${BASE}/v1/vendor/consignments`, bearer(signIn.accessToken))).status).toBe(503);
    expect(real).toHaveBeenCalledTimes(3);
  });
});
