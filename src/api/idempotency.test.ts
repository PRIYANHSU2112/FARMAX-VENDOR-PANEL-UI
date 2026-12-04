import { describe, expect, it } from 'vitest';

import { ApiError } from './errors';
import { ActionKey } from './idempotency';

const keys = () => {
  let n = 0;
  return () => `k${String(++n)}`;
};

describe('ActionKey: one Idempotency-Key per user action', () => {
  it('a retry of the same body keeps the key', () => {
    const a = new ActionKey(keys());
    expect(a.for({ x: 1 })).toBe('k1');
    a.settle(new ApiError({ status: 0, code: 'NETWORK', message: '', outcomeUnknown: true }));
    expect(a.for({ x: 1 })).toBe('k1');
  });

  it('a changed body after a definite answer gets a new key', () => {
    const a = new ActionKey(keys());
    a.for({ x: 1 });
    a.settle(new ApiError({ status: 422, code: 'VALIDATION', message: '' }));
    expect(a.for({ x: 2 })).toBe('k2');
  });

  it('a changed body while the outcome is unknown is refused', () => {
    const a = new ActionKey(keys());
    a.for({ x: 1 });
    a.settle(new ApiError({ status: 503, code: 'DOWN', message: '', outcomeUnknown: true }));
    expect(a.locked).toBe(true);
    expect(() => a.for({ x: 2 })).toThrow(/Retry it unchanged/);
  });

  it('key order in the body does not matter; success starts a new action', () => {
    const a = new ActionKey(keys());
    expect(a.for({ a: 1, b: 2 })).toBe(a.for({ b: 2, a: 1 }));
    a.settle();
    expect(a.for({ a: 1, b: 2 })).toBe('k2');
  });

  it('another file in a form body is another body', () => {
    const form = (name: string) => {
      const f = new FormData();
      f.append('type', 'GST');
      f.append('file', new File(['x'], name, { lastModified: 1 }));
      return f;
    };
    const a = new ActionKey(keys());
    a.for(form('a.pdf'));
    a.settle(new ApiError({ status: 422, code: 'VALIDATION', message: '' }));
    expect(a.for(form('a.pdf'))).toBe('k1');
    expect(a.for(form('b.pdf'))).toBe('k2');
  });
});
