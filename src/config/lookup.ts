import { OPS, type VendorOp } from '@/api/ops';

import { SCREENS, type ScreenDef, type UiSection } from './screens';

const BY_CODE = new Map(SCREENS.map((s) => [s.code, s]));
const BY_N = new Map<number, VendorOp>(Object.values(OPS).map((o) => [o.n, o]));

export function screenOf(code: string): ScreenDef {
  const s = BY_CODE.get(code);
  if (s === undefined) throw new Error(`Unknown screen ${code}`);
  return s;
}

export function sectionOf(code: string, title: string): UiSection {
  const s = screenOf(code).sections.find((x) => x.title === title);
  if (s === undefined) throw new Error(`Unknown section "${title}" on ${code}`);
  return s;
}

/** API List row → documented endpoint. */
export function opOfRow(n: number): VendorOp {
  const op = BY_N.get(n);
  if (op === undefined) throw new Error(`Unknown API row #${String(n)}`);
  return op;
}

/** Endpoints of a screen the backend does not serve yet, in row order, each once. */
export const pendingOps = (screen: ScreenDef): VendorOp[] =>
  [...new Set(screen.sections.flatMap((s) => s.ops))]
    .sort((a, b) => a - b)
    .map(opOfRow)
    .filter((o) => o.live === null);
