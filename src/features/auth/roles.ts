import type { ScreenDef, VendorRole } from '@/config/screens';

export const ROLE_LABEL: Record<VendorRole, string> = {
  admin: 'Vendor Administrator',
  marketing: 'Marketing',
  viewer: 'Viewer',
  field: 'Field Executive',
};

/** The four documented roles (CRD §20.2), matched by key or name of the GET /me roles. */
const MATCH: [VendorRole, RegExp][] = [
  ['admin', /admin/i],
  ['marketing', /marketing/i],
  ['viewer', /viewer|read[\s_-]?only/i],
  ['field', /field/i],
];

export function vendorRoles(
  roles: readonly { roleKey: string; roleName: string }[] = [],
): ReadonlySet<VendorRole> {
  const out = new Set<VendorRole>();
  for (const r of roles)
    for (const [role, re] of MATCH) if (re.test(r.roleKey) || re.test(r.roleName)) out.add(role);
  return out;
}

/** A Viewer (and no other role) reads only: every write button stays off (CRD §20.2). Signed-out pages have no roles. */
export const readOnly = (roles: ReadonlySet<VendorRole>) => roles.size > 0 && [...roles].every((r) => r === 'viewer');

/** Public and first-sign-in screens have no role list; vendor screens need one of theirs. */
export const canOpen = (roles: ReadonlySet<VendorRole>, screen: ScreenDef) =>
  screen.roles.length === 0 || screen.roles.some((r) => roles.has(r));
