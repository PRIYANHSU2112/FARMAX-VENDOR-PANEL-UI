import { describe, expect, it } from 'vitest';

import { SessionEndedError } from './errors';
import { REFRESH_PATH, createSession, type Message, type SessionDeps, type SessionTokens } from './session';

const pair = (n: number): SessionTokens => ({
  accessToken: `a${String(n)}`,
  refreshToken: `r${String(n)}`,
  expiresIn: 900,
  user: { id: 'u1', fullName: 'Test Vendor', userType: 'VENDOR', roles: ['Vendor Administrator'], mustChangePassword: false },
});

const json = (status: number, body: unknown) => () =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** One tab: fake fetch answers in order; `others` = what other tabs answer on the channel. */
function tab(answers: (() => Response)[] = [], others: (m: Message) => Message | null = () => null) {
  const posted: Message[] = [];
  const requests: { url: string; init: RequestInit }[] = [];
  let handler: (m: Message) => void = () => undefined;
  let gen = 0;
  const deps: SessionDeps = {
    fetch: (url, init) => {
      requests.push({ url: String(url), init: init ?? {} });
      const next = answers.shift();
      return next === undefined ? Promise.reject(new Error('no answer')) : Promise.resolve(next());
    },
    lock: (_name, work) => work(),
    channel: {
      post: (m) => {
        posted.push(m);
        const reply = others(m);
        if (reply !== null) queueMicrotask(() => handler(reply));
      },
      listen: (h) => {
        handler = h;
      },
    },
    readGen: () => gen,
    writeGen: (g) => {
      gen = g;
    },
    now: () => 1_000,
    wait: () => Promise.resolve(),
    baseUrl: '',
  };
  return { session: createSession(deps), posted, requests, deliver: (m: Message) => handler(m), setGen: (g: number) => (gen = g) };
}

describe('vendor session (tokens in memory only)', () => {
  it('rotates with the refresh token in the body and shares the new pair with other tabs', async () => {
    const t = tab([json(200, { data: pair(2) })]);
    t.session.start(pair(1));
    await expect(t.session.refresh('a1')).resolves.toBe('a2');
    expect(t.requests[0]?.url).toBe(REFRESH_PATH);
    expect(JSON.parse(String(t.requests[0]?.init.body))).toEqual({ refreshToken: 'r1' });
    expect(t.posted.at(-1)).toMatchObject({ t: 'token', token: 'a2', refreshToken: 'r2', gen: 2 });
  });

  it('uses the newest refresh token for the next rotation', async () => {
    const t = tab([json(200, { data: pair(2) }), json(200, { data: pair(3) })]);
    t.session.start(pair(1));
    await t.session.refresh('a1');
    await t.session.refresh('a2');
    expect(JSON.parse(String(t.requests[1]?.init.body))).toEqual({ refreshToken: 'r2' });
  });

  it('makes one call for many concurrent refreshes', async () => {
    const t = tab([json(200, { data: pair(2) })]);
    t.session.start(pair(1));
    const all = await Promise.all([t.session.refresh('a1'), t.session.refresh('a1'), t.session.refresh('a1')]);
    expect(all).toEqual(['a2', 'a2', 'a2']);
    expect(t.requests).toHaveLength(1);
  });

  it('answers at once when the token was already replaced', async () => {
    const t = tab();
    t.session.start(pair(5));
    await expect(t.session.refresh('a4')).resolves.toBe('a5');
    expect(t.requests).toHaveLength(0);
  });

  it('a refused refresh ends the session here and in every other tab', async () => {
    const t = tab([json(401, { error: { code: 'INVALID_REFRESH', message: 'no' } })]);
    t.session.start(pair(1));
    await expect(t.session.refresh('a1')).rejects.toBeInstanceOf(SessionEndedError);
    expect(t.session.token).toBeNull();
    expect(t.posted.at(-1)).toMatchObject({ t: 'end' });
  });

  it('with nothing to rotate it fails without a request', async () => {
    const t = tab();
    await expect(t.session.refresh(null)).rejects.toBeInstanceOf(SessionEndedError);
    expect(t.requests).toHaveLength(0);
  });

  it('adopts a newer pair from another tab and ignores an older one', () => {
    const t = tab();
    t.session.start(pair(1));
    t.deliver({ t: 'token', token: 'a9', refreshToken: 'r9', expiresAt: 5_000, user: null, gen: 9 });
    expect(t.session.token).toBe('a9');
    t.deliver({ t: 'token', token: 'a3', refreshToken: 'r3', expiresAt: 5_000, user: null, gen: 3 });
    expect(t.session.token).toBe('a9');
  });

  it('a tab that lost the race takes the rotated pair instead of signing out', async () => {
    const t = tab([json(401, { error: { code: 'INVALID_REFRESH', message: 'reused' } })], (m) =>
      m.t === 'ask' ? { t: 'token', token: 'a7', refreshToken: 'r7', expiresAt: 9_000, user: null, gen: 7 } : null,
    );
    t.session.start(pair(1));
    t.setGen(7); // another tab rotated meanwhile
    await expect(t.session.refresh('a1')).resolves.toBe('a7');
    expect(t.session.token).toBe('a7');
  });

  it('restore takes the session of an open tab', async () => {
    const t = tab([], (m) =>
      m.t === 'ask' ? { t: 'token', token: 'a4', refreshToken: 'r4', expiresAt: 9_000, user: pair(4).user ?? null, gen: 4 } : null,
    );
    await expect(t.session.restore()).resolves.toMatchObject({ userType: 'VENDOR' });
    expect(t.session.token).toBe('a4');
    expect(t.requests).toHaveLength(0);
  });

  it('restore without another open tab is signed out (no request, nothing in storage)', async () => {
    const t = tab();
    await expect(t.session.restore()).resolves.toBeNull();
    expect(t.requests).toHaveLength(0);
  });

  it('answers another tab even after its access token expired (the refresh token may be good)', () => {
    const t = tab();
    t.session.start({ ...pair(1), expiresIn: -1 });
    t.deliver({ t: 'ask' });
    expect(t.posted.at(-1)).toMatchObject({ t: 'token', refreshToken: 'r1' });
  });

  it('end() signs out every tab', () => {
    const t = tab();
    t.session.start(pair(1));
    t.session.end(null);
    expect(t.session.token).toBeNull();
    expect(t.posted.at(-1)).toEqual({ t: 'end', reason: null });
  });
});
