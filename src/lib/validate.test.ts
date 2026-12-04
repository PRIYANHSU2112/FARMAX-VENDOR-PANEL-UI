import { describe, expect, it } from 'vitest';

import { isAadhaar, isEmail, isGstin, isMobile, isPan, maskAadhaar } from './validate';

describe('Indian ids', () => {
  it('GSTIN format and check character', () => {
    expect(isGstin('27AAPFU0939F1ZV')).toBe(true);
    expect(isGstin('27aapfu0939f1zv')).toBe(true);
    expect(isGstin('27AAPFU0939F1ZW')).toBe(false); // wrong check character
    expect(isGstin('27AAPFU0939F1Z')).toBe(false);
  });
  it('Aadhaar Verhoeff check digit, never shown in full', () => {
    expect(isAadhaar('2341 2341 2346')).toBe(true);
    expect(isAadhaar('234123412347')).toBe(false);
    expect(isAadhaar('123412341234')).toBe(false); // cannot start with 1
    expect(maskAadhaar('2341 2341 2346')).toBe('XXXX XXXX 2346');
  });
  it('PAN, email, mobile', () => {
    expect(isPan('AAPFU0939F')).toBe(true);
    expect(isPan('AAPF0939F')).toBe(false);
    expect(isEmail('a@b.in')).toBe(true);
    expect(isEmail('a@b')).toBe(false);
    expect(isMobile('+91 98480 22338')).toBe(true);
    expect(isMobile('5848022338')).toBe(false);
  });
});
