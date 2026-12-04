const BOM = String.fromCharCode(0xfeff);

/** Downloads rows as a CSV file (Excel-friendly UTF-8 BOM). */
export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null)[][],
) {
  const escape = (v: string | number | boolean | null) => {
    // A text cell starting with = + - @ would run as a spreadsheet formula.
    const s = v === null ? '' : typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n');
  saveBlob(new Blob([BOM + body], { type: 'text/csv;charset=utf-8' }), `${filename}.csv`);
}

/** Saves a file the browser holds (a download answer, a built CSV). */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
