import { BookOpen, FileSpreadsheet, Info, Upload, Wrench } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { type Column } from '@/components/data/DataTable';
import { DownloadButton } from '@/components/data/DownloadButton';
import { FilePickButton } from '@/components/data/FilePickButton';
import { ListPanel } from '@/components/data/ListPanel';
import { Panel } from '@/components/data/Panel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { Segmented } from '@/components/data/Segmented';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import { fileForm } from '@/lib/files';
import { formatDateTime, formatNumber } from '@/lib/format';

import { RowFixSheet } from './parts/RowFixSheet';
import type { UploadDetail, UploadRow, ValidationRow } from './types';

const SCREEN = 'V-04b';
const SHEET_ACCEPT = '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';

const UPLOADS: Column<UploadRow>[] = [
  { key: 'file', label: 'File', cell: (r) => <span className="font-medium">{r.fileName}</span> },
  { key: 'at', label: 'Uploaded', cell: (r) => formatDateTime(r.uploadedAt) },
  { key: 'by', label: 'By', cell: (r) => r.uploadedBy },
  {
    key: 'rows',
    label: 'Rows',
    align: 'right',
    cell: (r) =>
      r.status === 'VALIDATING' ? (
        <Pill tone="info">Checking</Pill>
      ) : (
        <span className="num text-sm">
          <span className="text-success">{formatNumber(r.rowsGood)} good</span> · <span className={r.rowsWaiting > 0 ? 'text-warning' : ''}>{formatNumber(r.rowsWaiting)} waiting</span>
        </span>
      ),
  },
];

/** @screen V-04b Send product information (Design Book p7): template, upload, history, row validation. */
export function ProductInfoPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('upload');
  const [show, setShow] = useState<'WAITING' | 'GOOD' | 'ALL'>('WAITING');
  const [fixing, setFixing] = useState<ValidationRow | null>(null);
  const history = useVendorList<UploadRow>('getVendorProductInfoUploads');
  const detail = useVendorQuery<UploadDetail>('getVendorProductInfoUploadsById', { params: { id: selected ?? '-' } }, selected !== null);
  const upload = useVendorAction<UploadRow>('postVendorProductInfoUploads');
  const open = (id: string) => setParams({ upload: id }, { replace: true });

  const rowColumns: Column<ValidationRow>[] = [
    { key: 'no', label: 'Row', cell: (r) => <span className="num font-mono">{r.rowNo}</span> },
    { key: 'product', label: 'Product', cell: (r) => <span className="font-medium">{r.product}</span> },
    { key: 'state', label: 'State', cell: (r) => <Pill tone={r.state === 'GOOD' ? 'success' : 'warning'}>{r.state === 'GOOD' ? 'Good · goes ahead' : 'Waiting'}</Pill> },
    {
      key: 'errors',
      label: 'Field errors',
      minWidth: 220,
      cell: (r) =>
        r.errors.length === 0 ? (
          '—'
        ) : (
          <ul className="space-y-0.5 text-xs">
            {r.errors.map((e) => (
              <li key={e.field}>
                <span className="font-medium">{e.field}:</span> <span className="text-danger">{e.message}</span>
              </li>
            ))}
          </ul>
        ),
    },
    {
      key: 'fix',
      label: '',
      align: 'right',
      cell: (r) =>
        r.state === 'WAITING' && (
          <Button size="sm" variant="outline" onClick={() => setFixing(r)}>
            <Wrench /> Fix
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Send product information" description="You send the product facts; FarmX builds the listing and sets every price." />
      <PendingBanner screen={screenOf(SCREEN)} />

      <div className="grid gap-5 lg:grid-cols-2">
        {/* @part Template and Listing Guide */}
        <Panel title="Template and Listing Guide" hint="Fill one row per pack size">
          <div className="flex flex-wrap gap-2">
            <DownloadButton op="getVendorProductInfoTemplate" input={{ query: { file: 'template' } }} name="farmx-product-template.xlsx">
              <FileSpreadsheet /> Template
            </DownloadButton>
            <DownloadButton op="getVendorProductInfoTemplate" input={{ query: { file: 'listing-guide' } }} name="farmx-listing-guide.pdf">
              <BookOpen /> Listing Guide
            </DownloadButton>
          </div>
        </Panel>
        {/* @part File upload */}
        <Panel title="File upload" hint="XLSX or CSV">
          <div className="flex flex-wrap items-center gap-3">
            <FilePickButton
              action={upload}
              accept={SHEET_ACCEPT}
              onFile={(file) =>
                void upload
                  .run({ body: fileForm(file) })
                  .then((u) => {
                    upload.reset();
                    toast.success('File received: checking each row');
                    void history.refetch();
                    open(u.uploadId);
                  })
                  .catch((e: unknown) => toast.error(errorMessage(e)))
              }
            >
              <Upload /> Upload product file
            </FilePickButton>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Info className="size-3.5 shrink-0" /> Price columns are ignored: FarmX sets prices.
            </p>
          </div>
        </Panel>
      </div>

      <ListPanel
        screen={SCREEN}
        title="Upload history"
        source={history}
        columns={UPLOADS}
        rowKey={(r) => r.uploadId}
        onOpen={(r) => open(r.uploadId)}
        empty={<EmptyState compact title="No files yet" text="Download the template, fill it in and upload it." />}
      />

      {(detail.pending || selected !== null) && (
        <ListPanel
          screen={SCREEN}
          title="Row-by-row validation"
          label={detail.data === undefined ? 'Row-by-row validation' : `Rows of ${detail.data.fileName}`}
          hint="Good rows go ahead; rows with errors wait until fixed"
          source={{ ...detail, data: detail.data?.rows }}
          columns={rowColumns}
          rowKey={(r) => r.rowId}
          rows={(rows) => (show === 'ALL' ? rows : rows.filter((r) => r.state === show))}
          toolbar={
            <Segmented
              label="Rows"
              value={show}
              onChange={setShow}
              options={[
                { value: 'WAITING', label: 'Waiting' },
                { value: 'GOOD', label: 'Good' },
                { value: 'ALL', label: 'All' },
              ]}
            />
          }
          empty={<EmptyState compact title={show === 'WAITING' ? 'No rows waiting' : 'No rows'} />}
        />
      )}
      {fixing !== null && selected !== null && (
        <RowFixSheet
          uploadId={selected}
          row={fixing}
          onClose={() => setFixing(null)}
          onFixed={() => {
            setFixing(null);
            void detail.refetch();
            void history.refetch();
          }}
        />
      )}
    </div>
  );
}
