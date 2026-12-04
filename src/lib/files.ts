/** What a file field accepts. The server checks extension, declared type and content again. */
export type FileKind = 'image' | 'pdf' | 'video' | 'tiff';

export interface FileRule {
  kinds: readonly FileKind[];
  /** Largest file that is sent, per kind (images: after compression). */
  maxBytes: Partial<Record<FileKind, number>>;
  /** Longest side of an image after compression. */
  maxSide?: number;
  /** Shown in the hint, e.g. "800×800". */
  recommended?: string;
}

export const MB = 1024 * 1024;
export const IMAGE_MAX_BYTES = 2 * MB;
/** A picture above this is not even read by the browser. */
export const SOURCE_MAX_BYTES = 25 * MB;

const TYPES: Record<FileKind, { mimes: string[]; ext: string[]; label: string }> = {
  image: {
    mimes: ['image/jpeg', 'image/png', 'image/webp'],
    ext: ['jpg', 'jpeg', 'png', 'webp'],
    label: 'JPG, PNG or WebP',
  },
  pdf: { mimes: ['application/pdf'], ext: ['pdf'], label: 'PDF' },
  video: { mimes: ['video/mp4'], ext: ['mp4'], label: 'MP4 video' },
  tiff: { mimes: ['image/tiff'], ext: ['tif', 'tiff'], label: 'TIFF' },
};

export const extensionOf = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';

/** Kind by extension and type; both must agree (an empty type is taken from the extension). */
export function kindOf(file: Pick<File, 'name' | 'type'>): FileKind | null {
  const ext = extensionOf(file.name);
  const found = (Object.keys(TYPES) as FileKind[]).find((k) => TYPES[k].ext.includes(ext));
  if (found === undefined) return null;
  return file.type === '' || TYPES[found].mimes.includes(file.type) ? found : null;
}

export const formatBytes = (n: number) =>
  n >= MB
    ? `${(n / MB).toFixed(n % MB === 0 ? 0 : 1)} MB`
    : `${String(Math.max(1, Math.round(n / 1024)))} KB`;

export const limitOf = (rule: FileRule, kind: FileKind) =>
  rule.maxBytes[kind] ?? (kind === 'image' ? IMAGE_MAX_BYTES : 10 * MB);

const joinOr = (list: string[]) =>
  list.length < 2
    ? (list[0] ?? '')
    : `${list.slice(0, -1).join(', ')} or ${list[list.length - 1] ?? ''}`;

export const kindsLabel = (rule: FileRule) =>
  joinOr(rule.kinds.flatMap((k) => TYPES[k].label.split(/, | or /)));

/** "JPG, PNG or WebP · max 2 MB · recommended 800×800" */
export function ruleHint(rule: FileRule): string {
  const limits = [...new Set(rule.kinds.map((k) => limitOf(rule, k)))];
  const size =
    limits.length === 1
      ? `max ${formatBytes(limits[0]!)}`
      : rule.kinds.map((k) => `${TYPES[k].label} max ${formatBytes(limitOf(rule, k))}`).join(', ');
  return [
    ...(limits.length === 1 ? [kindsLabel(rule)] : []),
    size,
    ...(rule.recommended === undefined ? [] : [`recommended ${rule.recommended}`]),
  ].join(' · ');
}

export const acceptOf = (rule: FileRule) =>
  rule.kinds.flatMap((k) => [...TYPES[k].mimes, ...TYPES[k].ext.map((e) => `.${e}`)]).join(',');

/** Problem with a chosen file (before compression), or null. */
export function checkChosen(
  file: Pick<File, 'name' | 'type' | 'size'>,
  rule: FileRule,
): string | null {
  const kind = kindOf(file);
  if (kind === null || !rule.kinds.includes(kind))
    return `${file.name}: choose a ${kindsLabel(rule)} file`;
  if (file.size === 0) return `${file.name}: the file is empty`;
  // Pictures are made smaller first; everything else is sent as it is.
  const max = kind === 'image' ? SOURCE_MAX_BYTES : limitOf(rule, kind);
  return file.size > max ? `${file.name}: larger than ${formatBytes(max)}` : null;
}

/** Problem with the file that would be sent, or null. */
export function checkReady(
  file: Pick<File, 'name' | 'type' | 'size'>,
  rule: FileRule,
): string | null {
  const kind = kindOf(file);
  const max = kind === null ? IMAGE_MAX_BYTES : limitOf(rule, kind);
  return file.size > max
    ? `${file.name}: still larger than ${formatBytes(max)} after compression`
    : null;
}

/** PDF or picture of a document (company papers, invoices, licences). */
export const DOC_ACCEPT = 'application/pdf,image/jpeg,image/png';

/** Multipart body of a documented upload: the fields, then the file. */
export function fileForm(file: File, fields: Record<string, string> = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append('file', file, file.name);
  return form;
}
