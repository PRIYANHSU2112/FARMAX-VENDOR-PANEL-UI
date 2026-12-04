import { describe, expect, it } from 'vitest';

import { OPS, type OpKey } from '@/api/ops';

import { handlers } from './handlers';
import { answer } from './server';

const keys = Object.keys(OPS) as OpKey[];
/** Endpoints a screen calls that the backend has not built: the sample data must answer each one. */
const pending = keys.filter((k) => OPS[k].scope === 'ui' && OPS[k].live === null);
/** Lookups that need their input to mean anything. */
const INPUT: Partial<Record<OpKey, Record<string, string>>> = { getVendorApplicationsTrack: { applicationNo: 'APP-26-0412', email: 'owner@example.com' } };

describe('sample data', () => {
  it('answers every endpoint a screen calls that the backend has not built', () => {
    expect(pending.filter((k) => handlers[k] === undefined)).toEqual([]);
  });

  it('answers only documented endpoints that are not built', () => {
    expect(Object.keys(handlers).filter((k) => !pending.includes(k as OpKey))).toEqual([]);
  });

  it('every read without path params answers without an error', async () => {
    const reads = pending.filter((k) => OPS[k].method === 'GET' && !OPS[k].path.includes('{'));
    const answers = await Promise.all(reads.map((key) => answer(key, { query: INPUT[key] ?? {} })));
    answers.forEach((res, i) => expect(res.data, reads[i]).not.toBeUndefined());
  });
});
