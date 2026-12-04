import { setDemo } from '@/api/demo';

import { DEMO_ACCOUNTS, demoUpload, installDemoAccounts } from './accounts';
import { answer } from './server';

/** vite.config.ts fails a normal production build that still contains this text. */
export const DEMO_MARKER = 'farmx-demo-data';

/**
 * Sample-data mode: demo sign-ins plus sample answers for every endpoint the backend has not built.
 * main.tsx loads this module only on the dev server or in a VITE_DEMO=true build.
 */
export function installDemo() {
  installDemoAccounts();
  setDemo({ answer, upload: demoUpload, accounts: DEMO_ACCOUNTS });
  console.info(`[${DEMO_MARKER}] Sample data is on: nothing on screen is real vendor data.`);
}
