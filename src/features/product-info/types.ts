import type { IsoDateTime } from '@/api/types';

/* UI data needs of V-04b (Design Book p7). No schema is documented: confirm with the backend. */

/** GET /vendor/product-info/uploads (API #44), POST …/uploads (API #43). */
export interface UploadRow {
  uploadId: string;
  fileName: string;
  uploadedAt: IsoDateTime;
  uploadedBy: string;
  status: 'VALIDATING' | 'DONE' | 'FAILED';
  rowsGood: number;
  rowsWaiting: number;
}

/** One product line of the file with its field errors. */
export interface ValidationRow {
  rowId: string;
  rowNo: number;
  product: string;
  state: 'GOOD' | 'WAITING';
  values: Record<string, string>;
  errors: { field: string; message: string }[];
}

/** GET /vendor/product-info/uploads/{id} (API #45). */
export interface UploadDetail extends UploadRow {
  rows: ValidationRow[];
}
