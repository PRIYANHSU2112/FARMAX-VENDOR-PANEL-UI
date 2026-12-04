import type { DemoAccount } from '@/api/demo';
import type { SessionUser } from '@/api/session';
import type { Uploaded } from '@/api/upload';
import type { Me } from '@/features/auth/authContext';
import { ROLE_LABEL } from '@/features/auth/roles';
import type { InboxItem } from '@/features/notifications/useNotifications';

import { at, inMinutes } from './kit';

/**
 * Demo sign-ins (one per vendor role) and the live endpoints they use: sign-in, refresh, /me, sign-out,
 * the bell and picture upload are answered in the browser, so no backend is needed. Every other
 * account goes to the real gateway. The demo sign-in skips 2FA.
 */
export const DEMO_PASSWORD = 'Demo@12345';

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { identifier: 'demo@vendor.test', password: DEMO_PASSWORD, role: 'admin' },
  { identifier: 'marketing@vendor.test', password: DEMO_PASSWORD, role: 'marketing' },
  { identifier: 'viewer@vendor.test', password: DEMO_PASSWORD, role: 'viewer' },
  { identifier: 'field@vendor.test', password: DEMO_PASSWORD, role: 'field' },
];

const userOf = (a: DemoAccount): SessionUser => ({
  id: `demo-${a.role}`,
  fullName: `Demo ${ROLE_LABEL[a.role]}`,
  userType: 'VENDOR',
  roles: [ROLE_LABEL[a.role]],
  mustChangePassword: false,
});
const meOf = (a: DemoAccount): Me => ({
  id: `demo-${a.role}`,
  fullName: `Demo ${ROLE_LABEL[a.role]}`,
  displayName: null,
  email: a.identifier,
  phone: null,
  employeeCode: null,
  avatarUrl: null,
  roles: [{ roleKey: `VENDOR_${a.role.toUpperCase()}`, roleName: ROLE_LABEL[a.role], scopeType: 'VENDOR', scopeId: null }],
  permissions: [],
  mfaEnabled: true,
  mfaRequired: true,
  mustChangePassword: false,
});
const tokens = (a: DemoAccount) => ({
  accessToken: `demo-access-${a.role}`,
  refreshToken: `demo-refresh-${a.role}`,
  expiresIn: 3600,
  user: userOf(a),
});
const accountOfToken = (token: string | null) => DEMO_ACCOUNTS.find((a) => token === tokens(a).accessToken);

const note = (id: string, category: string, priority: string, title: string, body: string, minutesAgo: number, read = false): InboxItem => ({
  id,
  category,
  priority,
  title,
  body,
  data: null,
  read,
  readAt: read ? inMinutes(-minutesAgo + 5) : null,
  createdAt: inMinutes(-minutesAgo),
});
const INBOX: InboxItem[] = [
  note('NT-1', 'LEADS', 'HIGH', 'New lead breaching SLA', 'Golden Egg Farms (score 86) is waiting 52 min for its first call.', 12),
  note('NT-2', 'SETTLEMENTS', 'HIGH', 'Payout run PR-2618 is on hold', 'Invoice HL/26-27/0187 does not match the run. Upload a corrected invoice.', 95),
  note('NT-3', 'PURCHASING', 'NORMAL', 'PO FX/PO/26-27/9227 approved', 'Upload the delivery challan and e-way bill to dispatch.', 240),
  note('NT-4', 'LIQUIDATION', 'NORMAL', '3 batches moved to tier 2', 'Layer Mash Premium and two more batches now sell at 20% off.', 60 * 9),
  note('NT-5', 'ADS', 'NORMAL', 'Creative approved', 'Your Broiler Starter banner passed review and goes live on Monday.', 60 * 22, true),
  note('NT-6', 'COMPLIANCE', 'HIGH', 'Drug licence expires in 26 days', 'Upload the renewed licence to keep vaccines listed.', 60 * 30, true),
];

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const ok = (data: unknown) => reply(200, { success: true, data });

/** Wraps fetch: only demo accounts (by sign-in name or token) are answered here. */
export function installDemoAccounts() {
  const real = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const key = `${request.method} ${url.pathname}`;
    if (key === 'POST /v1/auth/auth/admin/login' || key === 'POST /v1/auth/auth/refresh') {
      const body = (await request.json().catch(() => null)) as {
        identifier?: string;
        password?: string;
        refreshToken?: string;
      } | null;
      const named = DEMO_ACCOUNTS.find((a) => a.identifier === body?.identifier?.trim().toLowerCase());
      if (named !== undefined)
        return body?.password === named.password
          ? ok({ status: 'authenticated', ...tokens(named) })
          : reply(401, { success: false, error: { code: 'INVALID_CREDENTIALS', message: 'Wrong email or password.' } });
      const rotated = DEMO_ACCOUNTS.find((a) => body?.refreshToken === tokens(a).refreshToken);
      if (rotated !== undefined) return ok(tokens(rotated));
      return real(input, init);
    }
    const auth = request.headers.get('Authorization');
    const account = accountOfToken(auth?.replace(/^Bearer /, '') ?? null);
    if (account === undefined) return real(input, init);
    if (key === 'GET /v1/auth/me') return ok(meOf(account));
    if (key === 'POST /v1/auth/auth/logout') return ok({});
    if (key === 'GET /v1/notifications') return ok(INBOX.slice(0, Number(url.searchParams.get('limit') ?? 20)));
    if (key === 'GET /v1/notifications/unread-count') return ok({ unreadCount: INBOX.filter((n) => !n.read).length });
    if (key === 'POST /v1/notifications/read-all') {
      for (const n of INBOX) if (!n.read) Object.assign(n, { read: true, readAt: at(0, new Date().getHours()) });
      return ok({});
    }
    const read = /^POST \/v1\/notifications\/([^/]+)\/read$/.exec(key);
    if (read !== null) {
      const n = INBOX.find((x) => x.id === read[1]);
      if (n !== undefined) Object.assign(n, { read: true, readAt: new Date().toISOString() });
      return ok({});
    }
    return reply(503, {
      success: false,
      error: { code: 'DEMO_ACCOUNT', message: 'This needs the backend: demo accounts work with sample data only.' },
    });
  };
}

/** Picture upload of a demo account: kept in the browser as an object URL until reload. */
export function demoUpload(file: File, token: string | null): Promise<Uploaded> | null {
  if (accountOfToken(token) === undefined) return null;
  const url = URL.createObjectURL(file);
  return Promise.resolve({ key: `demo/${file.name}`, url, thumbUrl: url, size: file.size });
}
