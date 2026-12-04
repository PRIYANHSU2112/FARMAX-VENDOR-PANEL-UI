import { describe, expect, it } from 'vitest';

import { canOpen, readOnly, vendorRoles } from '@/features/auth/roles';

import { screenOf } from './lookup';
import { homeOf, navFor } from './navigation';

const role = (roleName: string, roleKey = roleName.toLowerCase().replace(/\s+/g, '_')) => ({ roleKey, roleName });

describe('vendor roles (CRD §20.2)', () => {
  it('matches the four roles by name or key', () => {
    expect([...vendorRoles([role('Vendor Administrator')])]).toEqual(['admin']);
    expect([...vendorRoles([role('Marketing')])]).toEqual(['marketing']);
    expect([...vendorRoles([role('Read only', 'VENDOR_VIEWER')])]).toEqual(['viewer']);
    expect([...vendorRoles([role('Field Executive')])]).toEqual(['field']);
    expect(vendorRoles([role('Customer')]).size).toBe(0);
  });

  it('each role lands on a screen it may open; Settlements stay hidden from Marketing', () => {
    expect(homeOf(new Set(['admin']))).toBe('/');
    expect(homeOf(new Set(['marketing']))).toBe('/ads/book');
    expect(homeOf(new Set(['viewer']))).toBe('/inventory');
    expect(homeOf(new Set(['field']))).toBe('/leads');
    const marketing = navFor(new Set(['marketing'])).flatMap((g) => g.items.map((i) => i.to));
    expect(marketing).not.toContain('/settlements');
    expect(canOpen(new Set(['marketing']), screenOf('V-09a'))).toBe(false);
    expect(canOpen(new Set(['viewer']), screenOf('V-08'))).toBe(true);
  });

  it('only a Viewer with no other role is read-only; signed-out pages are not', () => {
    expect(readOnly(new Set(['viewer']))).toBe(true);
    expect(readOnly(new Set(['viewer', 'marketing']))).toBe(false);
    expect(readOnly(new Set(['admin']))).toBe(false);
    expect(readOnly(new Set())).toBe(false);
  });
});
