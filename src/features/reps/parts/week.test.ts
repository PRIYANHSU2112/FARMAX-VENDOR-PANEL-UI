import { describe, expect, it } from 'vitest';

import { bookableDays, isHalfHour, mondayOf, shiftWeek, workWeek } from './week';

describe('rep week helpers', () => {
  it('finds the Monday of any day, Sunday included', () => {
    expect(mondayOf(new Date(2026, 11, 4))).toBe('2026-11-30'); // Friday
    expect(mondayOf(new Date(2026, 11, 6))).toBe('2026-11-30'); // Sunday
    expect(mondayOf(new Date(2026, 10, 30))).toBe('2026-11-30'); // Monday
  });

  it('lists Monday to Saturday and moves whole weeks across months', () => {
    expect(workWeek('2026-11-30')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(shiftWeek('2026-11-30', -1)).toBe('2026-11-23');
  });

  it('skips Sunday when counting the three bookable days', () => {
    expect([...bookableDays(new Date(2026, 11, 4))]).toEqual(['2026-12-04', '2026-12-05', '2026-12-07']);
  });

  it('accepts only half-hour times', () => {
    expect(isHalfHour('09:30')).toBe(true);
    expect(isHalfHour('09:15')).toBe(false);
    expect(isHalfHour('24:00')).toBe(false);
  });
});
