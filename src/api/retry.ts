import { ApiError } from './errors';

/** Only network trouble is worth a second try; a 4xx answer will not change. */
export const retryRead = (count: number, error: unknown) =>
  count < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500);
