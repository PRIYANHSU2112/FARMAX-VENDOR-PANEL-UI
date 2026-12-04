import { readFileSync } from 'node:fs';

/** The two documented sheets (CSV exports). Read-only: nothing here ever writes them. */
export const API_CSV = new URL(
  '../../Documents/FarmX – Vendor, Warehouse & Logistics API List - API List.csv',
  import.meta.url,
);
export const SCREEN_CSV = new URL(
  '../../Documents/FarmX – Vendor, Warehouse & Logistics API List - Screen List.csv',
  import.meta.url,
);

/** RFC 4180 reader: quoted fields, "" escapes, CRLF or LF. The UTF-8 BOM is not data. */
export function parseCsv(text) {
  const src = text.replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (src[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export const readCsv = (url) => parseCsv(readFileSync(url, 'utf8'));
