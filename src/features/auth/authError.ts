import { ApiError, errorMessage } from '@/api/errors';

/** Text of a failed auth call: field problems first. */
export const authError = (error: unknown) =>
  error instanceof ApiError && error.issues.length > 0
    ? error.issues.map((i) => i.message).join('. ')
    : errorMessage(error);
