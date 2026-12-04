import type { CallInput } from '@/api/client';
import { ApiError } from '@/api/errors';
import type { OpKey } from '@/api/ops';
import type { ApiResult } from '@/api/types';

import { handlers } from './handlers';
import { Answer, type In } from './kit';

const pause = () => new Promise((resolve) => setTimeout(resolve, 120 + Math.random() * 220));

const record = (v: unknown): Record<string, unknown> =>
  v instanceof FormData ? Object.fromEntries(v.entries()) : typeof v === 'object' && v !== null ? { ...(v as Record<string, unknown>) } : {};

/**
 * Answers a documented endpoint from the sample data, like the gateway would: a short wait, then the
 * data (a copy, so a later write shows up as new data) or an ApiError the screen already handles.
 */
export async function answer(key: OpKey, input: CallInput): Promise<ApiResult<unknown>> {
  await pause();
  const handler = handlers[key];
  if (handler === undefined)
    throw new ApiError({ status: 501, code: 'NO_SAMPLE_DATA', message: `There is no sample data for ${key} yet.` });
  const params = Object.fromEntries(Object.entries(record(input.params)).map(([k, v]) => [k, String(v)]));
  const request: In = { params, query: record(input.query), body: record(input.body) };
  const out = handler(request);
  const res = out instanceof Answer ? out : new Answer(out);
  return {
    data: res.data === undefined ? null : structuredClone(res.data),
    ...(res.meta === undefined ? {} : { meta: res.meta }),
    ...(res.fileName === undefined ? {} : { fileName: res.fileName }),
    etag: null,
    status: 200,
  };
}
