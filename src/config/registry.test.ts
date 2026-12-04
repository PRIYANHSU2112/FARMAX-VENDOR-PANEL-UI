import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { API_CSV, SCREEN_CSV, readCsv } from '../../scripts/csv.mjs';
import { AUX, OPS } from '../api/ops';
import { NAV } from './navigation';
import { NO_UI_REASON, SCREENS } from './screens';

const ops = Object.entries(OPS).map(([key, op]) => ({ key, ...op }));
const rows = readCsv(API_CSV).slice(1).filter((r) => Number(r[0]) >= 1 && Number(r[0]) <= 204);

describe('API registry = API List rows #1–204', () => {
  it('has every row with its documented method and path', () => {
    expect(rows).toHaveLength(204);
    for (const [n, , method, path] of rows) {
      const op = ops.find((o) => o.n === Number(n));
      expect(op, `row #${String(n)}`).toBeDefined();
      expect([op?.method, op?.path]).toEqual([method, path]);
    }
  });

  it('live equivalents are gateway paths; helper endpoints support a documented row', () => {
    for (const o of ops) if (o.live !== null) expect(o.live.path, `#${String(o.n)}`).toMatch(/^\/v1\//);
    for (const a of Object.values(AUX)) expect(ops.some((o) => o.n === a.supports && o.live !== null)).toBe(true);
  });
});

describe('screens = Screen List vendor rows', () => {
  const listed = readCsv(SCREEN_CSV)
    .slice(1)
    .map((r) => r[0] ?? '')
    .filter((c) => /^(C-0[1-3]|V-\d+[a-d]?)$/.test(c));

  it('has every C-/V- screen once', () => {
    expect(SCREENS.map((s) => s.code).sort()).toEqual([...listed].sort());
  });

  it('routes are unique and every menu item opens its screen', () => {
    const routes = SCREENS.flatMap((s) => (s.route === null ? [] : [s.route]));
    expect(new Set(routes).size).toBe(routes.length);
    for (const item of NAV.flatMap((g) => g.items))
      expect(SCREENS.find((s) => s.code === item.screen)?.route, item.label).toBe(item.to);
  });

  it('every in-scope endpoint has a screen part; every other one has its reason', () => {
    const bound = new Set(SCREENS.flatMap((s) => s.sections.flatMap((x) => x.ops)));
    for (const o of ops) {
      if (o.scope === 'ui') expect(bound.has(o.n), `#${String(o.n)} ${o.path}`).toBe(true);
      else expect(NO_UI_REASON[o.n], `#${String(o.n)}`).toBeTruthy();
    }
    for (const n of bound) expect(ops.some((o) => o.n === n), `#${String(n)}`).toBe(true);
  });
});

// ── Coverage gate: a screen marked `@screen <code>` must call every endpoint its parts list ──
const SRC = join(__dirname, '..');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
const code = files(SRC)
  .filter((f) => !/[\\/](ops|screens)\.ts$/.test(f))
  .map((f) => readFileSync(f, 'utf8'))
  .join('\n');

/** Endpoints a built screen may still leave unused, each with its reason. */
const ALLOWED_UNUSED: Record<number, string> = {};

describe('coverage gate', () => {
  const built = new Set([...code.matchAll(/@screen ((?:C|V)-\d+[a-d]?)\b/g)].map((m) => m[1]));

  it('every web portal screen is built (the field app V-30 is Android, out of scope)', () => {
    const web = SCREENS.filter((s) => s.audience !== 'field-app').map((s) => s.code);
    expect(web.filter((c) => !built.has(c))).toEqual([]);
  });

  it('every routed screen has its page in the router', () => {
    const router = readFileSync(join(SRC, 'app', 'router.tsx'), 'utf8');
    const routed = SCREENS.filter((s) => s.code.startsWith('V-') && s.route !== null && s.route !== '/' && s.audience !== 'field-app');
    expect(routed.filter((s) => !router.includes(`'${s.code}': <`) && !router.includes(`path: '${s.route ?? ''}'`)).map((s) => s.code)).toEqual([]);
  });

  it('every part of a built screen is on its page', () => {
    const titles = new Map<string, Set<string>>();
    const add = (screen: string, title: string) => titles.set(screen, (titles.get(screen) ?? new Set<string>()).add(title));
    for (const text of files(SRC).map((f) => readFileSync(f, 'utf8'))) {
      const screen = /const SCREEN = '([^']+)'/.exec(text)?.[1] ?? /@screen ((?:C|V)-\d+[a-d]?)\b/.exec(text)?.[1];
      if (screen !== undefined) for (const m of text.matchAll(/<(?:Section|ListPanel)\s+screen=\{SCREEN\}\s+title="([^"]+)"/g)) add(screen, m[1] ?? '');
      // A part that is a sheet, a wizard step or a header button carries `{/* @part <title> */}`,
      // or `@part <screen> · <title>` when it lives in a child component.
      for (const m of text.matchAll(/@part (?:((?:C|V)-\d+[a-d]?) · )?(.+?) \*\//g)) {
        const owner = m[1] ?? screen;
        if (owner !== undefined) add(owner, m[2] ?? '');
      }
    }
    const missing = SCREENS.filter((s) => built.has(s.code)).flatMap((s) =>
      s.sections.filter((x) => !(titles.get(s.code)?.has(x.title) ?? false)).map((x) => `${s.code} · ${x.title}`),
    );
    expect(missing).toEqual([]);
  });

  it('every endpoint of a built screen is used by key (or allowed with a reason)', () => {
    const missing = SCREENS.filter((s) => built.has(s.code))
      .flatMap((s) => s.sections.flatMap((x) => x.ops))
      .filter((n) => ALLOWED_UNUSED[n] === undefined)
      .map((n) => ops.find((o) => o.n === n))
      .filter((o) => o !== undefined && !new RegExp(`\\b${o.key}\\b`).test(code))
      .map((o) => `#${String(o?.n)} ${String(o?.key)}`);
    expect(missing).toEqual([]);
  });

  it('the allowlist holds no stale entry', () => {
    for (const n of Object.keys(ALLOWED_UNUSED).map(Number)) {
      const o = ops.find((x) => x.n === n);
      expect(o !== undefined && !new RegExp(`\\b${o.key}\\b`).test(code), `#${String(n)} is used now: drop it`).toBe(true);
    }
  });
});

describe('screen parts used in pages exist in the registry', () => {
  it('every <Section|ListPanel screen={SCREEN} title="…"> names a part of its screen', () => {
    const pages = files(SRC).map((f) => readFileSync(f, 'utf8')).filter((t) => t.includes('<Section') || t.includes('<ListPanel'));
    let checked = 0;
    for (const text of pages) {
      const screen = /const SCREEN = '([^']+)'/.exec(text)?.[1];
      for (const m of text.matchAll(/<(?:Section|ListPanel)\s+screen=\{SCREEN\}\s+title="([^"]+)"/g)) {
        const def = SCREENS.find((s) => s.code === screen);
        expect(def?.sections.some((x) => x.title === m[1]), `${String(screen)} · ${String(m[1])}`).toBe(true);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(14);
  });
});
