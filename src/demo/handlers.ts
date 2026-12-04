import { ads } from './data/ads';
import { catalogue } from './data/catalogue';
import { home } from './data/home';
import { leads } from './data/leads';
import { liquidation } from './data/liquidation';
import { money } from './data/money';
import { onboarding } from './data/onboarding';
import { ops } from './data/ops';
import { stock } from './data/stock';
import type { Handlers } from './kit';

/** Every documented endpoint the sample data answers (demo.test.ts checks none is missing). */
export const handlers: Handlers = { ...home, ...stock, ...money, ...ops, ...onboarding, ...catalogue, ...ads, ...liquidation, ...leads };
