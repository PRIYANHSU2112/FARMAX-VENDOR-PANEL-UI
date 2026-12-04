import {
  ArrowLeft,
  ArrowRight,
  FileText,
  ImageUp,
  Link2,
  RefreshCw,
  Trash2,
  Video,
} from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';

import { ApiError, errorMessage } from '@/api/errors';
import { cn } from '@/lib/cn';
import {
  acceptOf,
  checkChosen,
  checkReady,
  type FileRule,
  formatBytes,
  ruleHint,
} from '@/lib/files';
import { prepareImage } from '@/lib/image';
import { thumbOf } from '@/lib/thumb';

import { useUploadGuard } from './uploadGuard';

const IMAGE = /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i;
const VIDEO = /\.mp4(\?.*)?$/i;
const LINK = /^https?:\/\/\S+$/i;

/** What is known about a stored file that its value alone does not tell (receipts, keys). */
interface Known {
  name: string;
  size: number;
  preview?: string;
}

interface Pending {
  id: string;
  name: string;
  size: number;
  preview?: string;
  /** 0–1; null = being prepared. */
  share: number | null;
  error?: string;
  file: File;
  /** Value this upload replaces. */
  replaces?: string;
  abort: AbortController;
}

export interface FileUploadProps {
  id?: string;
  label: string;
  rule: FileRule;
  value: string[];
  onChange: (value: string[]) => void;
  /** Sends a prepared file and answers the value to store. */
  upload: (
    file: File,
    options: { onProgress: (share: number) => void; signal: AbortSignal },
  ) => Promise<string>;
  multiple?: boolean;
  /** Most files of a multiple field. */
  max?: number;
  /** Allow a pasted link instead of a file. */
  allowLink?: boolean;
  /** First file is marked as the main picture. */
  mainLabel?: string;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
}

const shortName = (value: string) => {
  if (!LINK.test(value)) return 'Uploaded file';
  try {
    return decodeURIComponent(new URL(value).pathname.split('/').at(-1) ?? value);
  } catch {
    return value;
  }
};

const iconButton =
  'grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40 touch-target';

/**
 * One upload control for the whole panel: browse or drop, one file or several, preview, progress,
 * replace, remove and reorder. Files are checked and made smaller in the browser, then sent at once;
 * the form waits (`uploadGuard`) until everything has arrived.
 */
export function FileUpload({
  id,
  label,
  rule,
  value,
  onChange,
  upload,
  multiple = false,
  max = multiple ? 10 : 1,
  allowLink = false,
  mainLabel,
  invalid = false,
  disabled = false,
  describedBy,
}: FileUploadProps) {
  const autoId = useId();
  const base = id ?? autoId;
  const guard = useUploadGuard();
  const [pending, setPending] = useState<Pending[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const [moving, setMoving] = useState<number | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const known = useRef(new Map<string, Known>());
  const urls = useRef(new Set<string>());
  const input = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);
  // Uploads end later than the render that started them: always work on the newest list.
  const latest = useRef(value);
  latest.current = value;
  const alive = useRef(true);
  const running = useRef(new Set<AbortController>());

  useEffect(() => {
    alive.current = true;
    const u = urls.current;
    const r = running.current;
    return () => {
      alive.current = false;
      for (const a of r) a.abort();
      for (const x of u) URL.revokeObjectURL(x);
    };
  }, []);

  const set = useCallback(
    (next: string[]) => {
      latest.current = next;
      onChange(next);
    },
    [onChange],
  );
  const patch = (pid: string, p: Partial<Pending>) =>
    setPending((list) => list.map((x) => (x.id === pid ? { ...x, ...p } : x)));
  const drop = (pid: string) => setPending((list) => list.filter((x) => x.id !== pid));

  const run = async (item: Pending) => {
    const release = guard.begin();
    running.current.add(item.abort);
    try {
      const ready = await prepareImage(item.file, rule.maxSide);
      const bad = checkReady(ready, rule);
      if (bad !== null) throw new Error(bad);
      patch(item.id, { share: 0, size: ready.size });
      const stored = await upload(ready, {
        onProgress: (share) => patch(item.id, { share }),
        signal: item.abort.signal,
      });
      if (!alive.current) return;
      known.current.set(stored, {
        name: item.name,
        size: ready.size,
        ...(item.preview === undefined ? {} : { preview: item.preview }),
      });
      const now = latest.current;
      set(
        item.replaces !== undefined && now.includes(item.replaces)
          ? now.map((v) => (v === item.replaces ? stored : v))
          : multiple
            ? [...now, stored]
            : [stored],
      );
      drop(item.id);
    } catch (error) {
      if (!alive.current || item.abort.signal.aborted) return;
      patch(item.id, {
        share: null,
        error:
          error instanceof ApiError && error.status === 415
            ? 'The server does not accept this file. Save it again as JPG, PNG, WebP or PDF.'
            : errorMessage(error),
      });
    } finally {
      running.current.delete(item.abort);
      release();
    }
  };

  const take = async (files: File[]) => {
    const replaces = replaceTarget.current ?? (multiple ? undefined : value[0]);
    replaceTarget.current = null;
    const bad: string[] = [];
    const ok: File[] = [];
    const active = pending.filter((p) => p.error === undefined).length;
    const room =
      replaces !== undefined || !multiple ? 1 : Math.max(0, max - latest.current.length - active);
    for (const f of files) {
      const problem = checkChosen(f, rule);
      if (problem !== null) bad.push(problem);
      else if (ok.length >= room)
        bad.push(
          multiple && replaces === undefined
            ? `${f.name}: at most ${String(max)} files`
            : `${f.name}: choose one file`,
        );
      else ok.push(f);
    }
    setProblems(bad);
    const items = ok.map((file): Pending => {
      const preview = file.type.startsWith('image/') && file.type !== 'image/tiff';
      const url = preview ? URL.createObjectURL(file) : undefined;
      if (url !== undefined) urls.current.add(url);
      return {
        id: crypto.randomUUID(),
        name: file.name,
        size: file.size,
        share: null,
        file,
        abort: new AbortController(),
        ...(url === undefined ? {} : { preview: url }),
        ...(replaces === undefined ? {} : { replaces }),
      };
    });
    setPending((list) => [...list.filter((p) => p.error === undefined), ...items]);
    // One after the other: the files keep their order and the server is not flooded.
    for (const item of items) await run(item);
  };

  const retry = (item: Pending) => {
    const next: Pending = { ...item, share: null, abort: new AbortController() };
    delete next.error;
    setPending((list) => list.map((x) => (x.id === item.id ? next : x)));
    void run(next);
  };
  const browse = (target: string | null = null) => {
    replaceTarget.current = target;
    input.current?.click();
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length || from === to) return;
    const next = [...value];
    next.splice(to, 0, next.splice(from, 1)[0]!);
    set(next);
  };

  const errors = useMemo(
    () => [
      ...problems,
      ...pending.flatMap((p) => (p.error === undefined ? [] : [`${p.name}: ${p.error}`])),
    ],
    [problems, pending],
  );
  const busy = pending.some((p) => p.error === undefined);
  const full = multiple && value.length + pending.length >= max;
  const showZone = multiple ? !full : value.length === 0 && !busy;
  const replacing = new Map(
    pending.flatMap((p) => (p.replaces === undefined ? [] : [[p.replaces, p] as const])),
  );
  const extra = pending.filter((p) => p.replaces === undefined || !value.includes(p.replaces));

  return (
    <div className="space-y-2" aria-busy={busy}>
      {(value.length > 0 || extra.length > 0) && (
        <ul
          className={multiple ? 'grid grid-cols-2 gap-2 sm:grid-cols-3' : 'grid grid-cols-1 gap-2'}
          aria-label={label}
        >
          {value.map((v, i) => {
            const k = known.current.get(v);
            const p = replacing.get(v);
            return (
              <Tile
                key={v}
                wide={!multiple}
                name={k?.name ?? shortName(v)}
                note={k === undefined ? undefined : formatBytes(k.size)}
                src={
                  k?.preview ??
                  (LINK.test(v) && !VIDEO.test(v) && !/.pdf/i.test(v)
                    ? (thumbOf(v) ?? v)
                    : undefined)
                }
                kind={
                  VIDEO.test(v)
                    ? 'video'
                    : IMAGE.test(v) || k?.preview !== undefined
                      ? 'image'
                      : 'file'
                }
                badge={i === 0 && mainLabel !== undefined ? mainLabel : undefined}
                pending={p}
                dragging={moving === i}
                {...(multiple && !disabled
                  ? {
                      onDragStart: () => setMoving(i),
                      onDragEnd: () => setMoving(null),
                      onDropTile: () => {
                        if (moving !== null) move(moving, i);
                        setMoving(null);
                      },
                    }
                  : {})}
                actions={
                  <>
                    {multiple && value.length > 1 && (
                      <>
                        <button
                          type="button"
                          className={iconButton}
                          disabled={disabled || i === 0}
                          onClick={() => move(i, i - 1)}
                          aria-label={`Move ${k?.name ?? shortName(v)} earlier`}
                        >
                          <ArrowLeft className="size-4" />
                        </button>
                        <button
                          type="button"
                          className={iconButton}
                          disabled={disabled || i === value.length - 1}
                          onClick={() => move(i, i + 1)}
                          aria-label={`Move ${k?.name ?? shortName(v)} later`}
                        >
                          <ArrowRight className="size-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className={iconButton}
                      disabled={disabled || p !== undefined}
                      onClick={() => browse(v)}
                      aria-label={`Replace ${k?.name ?? shortName(v)}`}
                    >
                      <RefreshCw className="size-4" />
                    </button>
                    <button
                      type="button"
                      className={cn(iconButton, 'hover:text-danger')}
                      disabled={disabled}
                      onClick={() => {
                        p?.abort.abort();
                        if (p !== undefined) drop(p.id);
                        set(value.filter((x) => x !== v));
                      }}
                      aria-label={`Remove ${k?.name ?? shortName(v)}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </>
                }
              />
            );
          })}
          {extra.map((p) => (
            <Tile
              key={p.id}
              wide={!multiple}
              name={p.name}
              note={formatBytes(p.size)}
              src={p.preview}
              kind={p.preview === undefined ? 'file' : 'image'}
              pending={p}
              actions={
                <>
                  {p.error !== undefined && (
                    <button
                      type="button"
                      className={iconButton}
                      onClick={() => retry(p)}
                      aria-label={`Try ${p.name} again`}
                    >
                      <RefreshCw className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    className={cn(iconButton, 'hover:text-danger')}
                    onClick={() => {
                      p.abort.abort();
                      drop(p.id);
                    }}
                    aria-label={`Cancel ${p.name}`}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </>
              }
            />
          ))}
        </ul>
      )}

      {showZone && (
        <button
          type="button"
          id={base}
          disabled={disabled}
          onClick={() => browse()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            void take([...e.dataTransfer.files]);
          }}
          aria-describedby={cn(`${base}-hint`, describedBy)}
          aria-label={`Upload ${label.toLowerCase()}`}
          aria-invalid={invalid}
          className={cn(
            'flex w-full flex-col items-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-5 text-center text-sm outline-none transition-colors focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 disabled:opacity-60',
            drag
              ? 'border-primary bg-primary/5'
              : 'hover:border-primary/60 hover:bg-surface-muted/50',
            invalid && 'border-danger',
          )}
        >
          <ImageUp className="size-5 text-primary" />
          <span className="font-medium">
            {multiple ? 'Drop files or click to browse' : 'Drop a file or click to browse'}
          </span>
          {multiple && (
            <span className="text-xs text-muted-foreground">
              {value.length} of {max} added
            </span>
          )}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept={acceptOf(rule)}
        multiple={multiple}
        tabIndex={-1}
        aria-hidden
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length > 0) void take(files);
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p id={`${base}-hint`} className="text-xs text-muted-foreground">
          {ruleHint(rule)}
          {rule.kinds.includes('image') && '. Bigger photos are made smaller automatically.'}
        </p>
        {allowLink && (showZone || link !== null) && (
          <button
            type="button"
            onClick={() => setLink((x) => (x === null ? '' : null))}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            <Link2 className="size-3.5" />{' '}
            {link === null ? 'Paste a link instead' : 'Upload a file'}
          </button>
        )}
      </div>
      {link !== null && showZone && (
        <input
          type="url"
          inputMode="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            }
          }}
          onBlur={() => {
            const v = link.trim();
            if (v === '') return;
            if (!LINK.test(v)) {
              setProblems(['Enter a full link that starts with https://']);
              return;
            }
            setProblems([]);
            setLink(null);
            set(multiple ? [...value, v] : [v]);
          }}
          placeholder="e.g. https://cdn.example.com/neem-oil-1l.webp"
          aria-label={`Link of ${label.toLowerCase()}`}
          className="field-input"
        />
      )}
      <div role="alert" aria-live="assertive" className="space-y-0.5 empty:hidden">
        {errors.map((e) => (
          <p key={e} className="text-xs text-danger">
            {e}
          </p>
        ))}
      </div>
    </div>
  );
}

function Tile({
  wide,
  name,
  note,
  src,
  kind,
  badge,
  pending,
  dragging = false,
  actions,
  onDragStart,
  onDragEnd,
  onDropTile,
}: {
  wide: boolean;
  name: string;
  note?: string | undefined;
  src?: string | undefined;
  kind: 'image' | 'video' | 'file';
  badge?: string | undefined;
  pending?: Pending | undefined;
  dragging?: boolean;
  actions: ReactNode;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onDropTile?: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const Icon = kind === 'video' ? Video : FileText;
  const share = pending?.error === undefined ? pending?.share : undefined;
  return (
    <li
      draggable={onDragStart !== undefined}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={(e) => {
        if (onDropTile !== undefined) e.preventDefault();
      }}
      onDrop={(e) => {
        if (onDropTile === undefined || e.dataTransfer.files.length > 0) return;
        e.preventDefault();
        onDropTile();
      }}
      className={cn(
        'relative overflow-hidden rounded-xl border bg-surface',
        wide ? 'flex items-center gap-3 p-2' : 'flex flex-col',
        onDragStart !== undefined && 'cursor-grab active:cursor-grabbing',
        dragging && 'opacity-50',
        pending?.error !== undefined && 'border-danger',
      )}
    >
      <div
        className={cn(
          'relative shrink-0 overflow-hidden bg-surface-muted',
          wide ? 'size-16 rounded-lg border' : 'aspect-square w-full border-b',
        )}
      >
        {src !== undefined && !broken ? (
          <img
            src={src}
            alt=""
            width={wide ? 64 : 200}
            height={wide ? 64 : 200}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => setBroken(true)}
            className="size-full object-cover"
          />
        ) : (
          <div className="grid size-full place-items-center">
            <Icon className="size-6 text-muted-foreground" />
          </div>
        )}
        {badge !== undefined && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-white">
            {badge}
          </span>
        )}
      </div>
      <div className={cn('min-w-0 flex-1 text-xs', !wide && 'px-2 pt-1.5')}>
        <div className="truncate font-medium" title={name}>
          {name}
        </div>
        {note !== undefined && <div className="text-muted-foreground">{note}</div>}
        {pending !== undefined && pending.error === undefined && (
          <div
            role="progressbar"
            aria-label={`Uploading ${name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            {...(share === null || share === undefined
              ? {}
              : { 'aria-valuenow': Math.round(share * 100) })}
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted"
          >
            <div
              className={cn(
                'h-full rounded-full bg-primary transition-[width] duration-200',
                (share === null || share === undefined) && 'w-1/3 animate-pulse',
              )}
              style={
                share === null || share === undefined
                  ? undefined
                  : { width: `${String(Math.max(4, Math.round(share * 100)))}%` }
              }
            />
          </div>
        )}
      </div>
      <div className={cn('flex shrink-0', !wide && 'justify-end p-1')}>{actions}</div>
    </li>
  );
}
