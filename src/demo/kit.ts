import { ApiError } from '@/api/errors';
import type { OpKey } from '@/api/ops';
import type { PageMeta } from '@/api/types';

/**
 * Helpers of the sample data (demo mode only, see src/demo/index.ts). Numbers come from a seeded
 * generator so every load shows the same data; dates are relative to today so it never looks stale.
 */

/** What a demo endpoint receives: path params, query and body of the screen's call. */
export interface In {
  params: Record<string, string>;
  query: Record<string, unknown>;
  body: Record<string, unknown>;
}

/** An answer with paging meta or a file name; anything else a handler returns is the `data`. */
export class Answer {
  constructor(
    readonly data: unknown,
    readonly meta?: PageMeta,
    readonly fileName?: string,
  ) {}
}

/** Mulberry32: small, fast, deterministic. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min;
  return {
    next,
    int,
    pick: <T>(list: readonly T[]): T => list[int(0, list.length - 1)] as T,
    chance: (p: number) => next() < p,
  };
}

const DAY = 86_400_000;
const NOW = Date.now();
const pad = (n: number) => String(n).padStart(2, '0');

/** ISO date-time `days` from now (negative: past) at a stable local time. */
export const at = (days: number, hour = 10, minute = 0) => {
  const d = new Date(NOW + days * DAY);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};
/** ISO date-time `minutes` from now. */
export const inMinutes = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
/** Local calendar date `days` from now, `YYYY-MM-DD`. */
export const day = (days: number) => {
  const d = new Date(NOW + days * DAY);
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** Whole days from today to a date (negative: past). */
export const daysUntil = (iso: string) => Math.round((new Date(iso).getTime() - NOW) / DAY);
/** `YYYY-MM` of the month `months` from this one. */
export const month = (months: number) => {
  const d = new Date(NOW);
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}`;
};
export const nowIso = () => new Date().toISOString();

/** Money and quantities as Decimal text, like the house API. */
export const dec = (n: number, places = 2) => n.toFixed(places);
export const num = (d: string | number | undefined | null) => (d === undefined || d === null ? 0 : Number(d) || 0);
export const round = (n: number, step = 1) => Math.round(n / step) * step;

let seq = 0;
/** A new id for a record made in this session. */
export const newId = (prefix: string) => `${prefix}-${String(9100 + ++seq)}`;

export const notFound = (what: string): never => {
  throw new ApiError({ status: 404, code: 'NOT_FOUND', message: `${what} was not found.` });
};
export const refuse = (message: string, code = 'VALIDATION_FAILED'): never => {
  throw new ApiError({ status: 422, code, message });
};
export const find = <T>(rows: readonly T[], test: (row: T) => boolean, what: string): T => rows.find(test) ?? notFound(what);

const empty = (v: unknown) => v === undefined || v === null || v === '';

/**
 * The list filters every screen sends: a field of the row equal to the value (or containing it when
 * the field is a list), `q` anywhere in the row, `from` / `to` on `dateKey`. Unknown keys are ignored.
 */
export function filtered<T extends object>(rows: readonly T[], query: Record<string, unknown>, dateKey?: keyof T): T[] {
  return rows.filter((row) => {
    const cells = row as Record<string, unknown>;
    for (const [key, value] of Object.entries(query)) {
      if (empty(value) || key === 'limit' || key === 'cursor') continue;
      const text = String(value);
      if (key === 'q') {
        if (!JSON.stringify(row).toLowerCase().includes(text.toLowerCase())) return false;
      } else if ((key === 'from' || key === 'to') && dateKey !== undefined) {
        const date = String(cells[dateKey as string] ?? '').slice(0, 10);
        if (key === 'from' ? date < text.slice(0, 10) : date > text.slice(0, 10)) return false;
      } else if (key in cells) {
        const cell = cells[key];
        if (Array.isArray(cell) ? !cell.map(String).includes(text) : String(cell) !== text) return false;
      }
    }
    return true;
  });
}

/** One page of a cursor list (`cursor` = offset, `limit`; next page while rows remain). */
export function page<T>(rows: readonly T[], input: In): Answer {
  const limit = Number(input.query.limit ?? 25) || 25;
  const start = Number(input.query.cursor ?? 0) || 0;
  const end = start + limit;
  return new Answer(rows.slice(start, end), { nextCursor: end < rows.length ? String(end) : null, limit, total: rows.length });
}

/** Filters, then pages. */
export const list = <T extends object>(rows: readonly T[], input: In, dateKey?: keyof T) =>
  page(filtered(rows, input.query, dateKey), input);

const BOM = String.fromCharCode(0xfeff);
const cell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** A CSV download (also stands in for XLSX exports in demo mode). */
export function csvFile(name: string, rows: readonly Record<string, unknown>[]) {
  const headers = Object.keys(rows[0] ?? { note: '' });
  const body = [headers.join(','), ...rows.map((r) => headers.map((h) => cell(r[h])).join(','))].join('\n');
  return new Answer(new Blob([BOM + body], { type: 'text/csv;charset=utf-8' }), undefined, `${name}.csv`);
}

/** A one-page PDF with a title and lines of text (ASCII; "Rs" for rupees). */
export function pdfFile(name: string, title: string, lines: readonly string[]) {
  const esc = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e]/g, '?');
  const text = [`BT /F1 16 Tf 56 780 Td (${esc(title)}) Tj ET`, `BT /F1 9 Tf 56 762 Td (${esc('Demo document - sample data, not a real record')}) Tj ET`]
    .concat(lines.map((l, i) => `BT /F1 11 Tf 56 ${String(730 - i * 18)} Td (${esc(l)}) Tj ET`))
    .join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${String(text.length)} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(out.length);
    out += `${String(i + 1)} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${String(objects.length + 1)}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\nstartxref\n${String(xref)}\n%%EOF`;
  return new Answer(new Blob([out], { type: 'application/pdf' }), undefined, `${name}.pdf`);
}

/** Demo answers by documented endpoint. */
export type Handlers = Partial<Record<OpKey, (input: In) => unknown>>;
