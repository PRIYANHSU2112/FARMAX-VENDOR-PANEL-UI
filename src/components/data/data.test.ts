import { describe, expect, it } from 'vitest';

import { formatInrShort, initialsOf, toNumber } from '@/lib/format';

import { rangeOf } from './dateRange';
import { C, arcs } from './donutArcs';

describe('date range presets', () => {
  it('counts today as the last day', () => {
    expect(rangeOf('7d', new Date(2026, 9, 2))).toEqual({ from: '2026-09-26', to: '2026-10-02', preset: '7d' });
    expect(rangeOf('30d', new Date(2026, 2, 1)).from).toBe('2026-01-31');
  });
  it('the financial year starts on 1 April', () => {
    expect(rangeOf('fy', new Date(2026, 3, 1)).from).toBe('2026-04-01');
    expect(rangeOf('fy', new Date(2026, 2, 31)).from).toBe('2025-04-01');
  });
});

describe('donut arcs', () => {
  it('shares follow the values and the ring is not overfilled', () => {
    const a = arcs([
      { key: 'a', label: 'A', value: 62, color: '' },
      { key: 'b', label: 'B', value: 38, color: '' },
    ]);
    expect(a.map((x) => x.share)).toEqual([0.62, 0.38]);
    expect(a.reduce((s, x) => s + x.dash, 0)).toBeLessThan(C);
    expect(a[1]?.start).toBeCloseTo(0.62 * C);
  });
  it('nothing to draw for an empty whole', () => {
    expect(arcs([{ key: 'a', label: 'A', value: 0, color: '' }])[0]?.dash).toBe(0);
  });
});

describe('format', () => {
  it('Indian short money', () => {
    expect(formatInrShort(5_100_000)).toBe('₹51.0L');
    expect(formatInrShort(23_000_000)).toBe('₹2.3Cr');
    expect(formatInrShort(12_400)).toBe('₹12.4K');
    expect(formatInrShort(-950)).toBe('−₹950');
  });
  it('decimal text and initials', () => {
    expect(toNumber('1250.50')).toBe(1250.5);
    expect(toNumber('x')).toBe(0);
    expect(initialsOf('Ravi Kumar Reddy')).toBe('RK');
  });
});
