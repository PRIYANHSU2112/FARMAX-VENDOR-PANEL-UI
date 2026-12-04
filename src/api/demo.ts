import type { VendorRole } from '@/config/screens';

import type { CallInput } from './client';
import type { OpKey } from './ops';
import type { ApiResult } from './types';
import type { Uploaded } from './upload';

export interface DemoAccount {
  identifier: string;
  password: string;
  role: VendorRole;
}

/**
 * Sample-data mode: the dev server and builds made with VITE_DEMO=true install it (main.tsx loads
 * src/demo on demand); a normal production build never does, so there `getDemo()` stays null.
 */
export interface Demo {
  /** Answers a documented endpoint the backend has not built yet. Writes change the sample data until reload. */
  answer: (key: OpKey, input: CallInput) => Promise<ApiResult<unknown>>;
  /** Stores a picked file in the browser when a demo account is signed in (null: use the real upload). */
  upload: (file: File, token: string | null) => Promise<Uploaded> | null;
  accounts: readonly DemoAccount[];
}

let demo: Demo | null = null;

export const getDemo = () => demo;

export const setDemo = (next: Demo) => {
  demo = next;
};
