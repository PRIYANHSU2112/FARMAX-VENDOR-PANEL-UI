import { buildQuery } from './client';
import { getDemo } from './demo';
import { ApiError, toApiError } from './errors';
import { OPS } from './ops';
import { API_BASE, session, type Session } from './session';

export interface UploadOptions {
  /** 0–1 */
  onProgress?: (share: number) => void;
  signal?: AbortSignal;
}

export interface UploadDeps {
  xhr: () => XMLHttpRequest;
  session: Pick<Session, 'token' | 'refresh'>;
  baseUrl: string;
  timeoutMs: number;
}

/** Answer of media-service (POST /v1/upload). */
export interface Uploaded {
  key: string;
  url?: string;
  thumbUrl?: string;
  size: number;
}

/** File upload with progress (fetch cannot report it); token, refresh and errors as in client.ts. */
export function createUploader(deps: UploadDeps) {
  const send = (path: string, form: FormData, token: string | null, o: UploadOptions) =>
    new Promise<Response>((resolve, reject) => {
      const xhr = deps.xhr();
      const abort = () => xhr.abort();
      const done = () => o.signal?.removeEventListener('abort', abort);
      const fail = (code: string, message: string) => {
        done();
        reject(new ApiError({ status: 0, code, message }));
      };
      if (o.signal?.aborted === true) {
        fail('ABORTED', 'Upload cancelled');
        return;
      }
      xhr.open('POST', `${deps.baseUrl}${path}`);
      xhr.timeout = deps.timeoutMs;
      xhr.setRequestHeader('Accept', 'application/json');
      if (token !== null) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) o.onProgress?.(e.loaded / e.total);
      };
      xhr.onload = () => {
        done();
        const headers = new Headers();
        for (const k of ['retry-after', 'x-request-id', 'content-type']) {
          const v = xhr.getResponseHeader(k);
          if (v !== null) headers.set(k, v);
        }
        resolve(new Response(xhr.responseText, { status: xhr.status, headers }));
      };
      xhr.onerror = () => fail('NETWORK', 'Cannot reach the server');
      xhr.ontimeout = () => fail('TIMEOUT', 'The upload took too long');
      xhr.onabort = () => fail('ABORTED', 'Upload cancelled');
      o.signal?.addEventListener('abort', abort);
      xhr.send(form);
    });

  return async <T>(path: string, form: FormData, o: UploadOptions = {}): Promise<T> => {
    const used = deps.session.token;
    let res = await send(path, form, used, o);
    // One refresh, then exactly one replay: the first try was refused before the file was kept.
    if (res.status === 401) res = await send(path, form, await deps.session.refresh(used), o);
    if (!res.ok) throw await toApiError(res, false);
    return ((await res.json()) as { data: T }).data;
  };
}

const upload = createUploader({
  xhr: () => new XMLHttpRequest(),
  session,
  baseUrl: API_BASE,
  timeoutMs: 180_000,
});

/**
 * Ad creative (picture) through media-service (API #14, public file): answers its URL.
 * Company documents (PAN, GST, licences, invoices) are not sent this way: they would get a public
 * URL. They wait for a private vendor purpose on POST /v1/upload (listed in VP Missing APIs).
 */
/* @part C-03 · File uploads */
export async function uploadCreative(file: File, o: UploadOptions = {}): Promise<string> {
  const form = new FormData();
  form.append('file', file, file.name);
  // Demo accounts keep the picture in the browser (the gateway does not know them).
  const sample = getDemo()?.upload(file, session.token) ?? null;
  const url =
    sample ?? upload<Uploaded>(`${OPS.postFilesPresign.live.path}${buildQuery({ type: 'image' })}`, form, o);
  const { url: link } = await url;
  if (link === undefined) throw new Error('The upload did not return a picture link');
  return link;
}

