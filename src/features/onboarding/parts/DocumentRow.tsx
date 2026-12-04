import { CheckCircle2, FileText, Trash2, TriangleAlert, Upload } from 'lucide-react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { MasterItem } from '@/api/master';
import { useVendorAction } from '@/api/vendor';
import { ActionButton } from '@/components/data/ActionButton';
import { FilePickButton } from '@/components/data/FilePickButton';
import { Pill } from '@/components/data/Pill';
import { cn } from '@/lib/cn';
import { DOC_ACCEPT, fileForm } from '@/lib/files';

import type { UploadedDocument } from '../types';

/** One checklist line: the document type, the stored file, what was read from it and the cross-check. */
export function DocumentRow({
  appId,
  type,
  doc,
  onChange,
}: {
  appId: string | null;
  type: MasterItem;
  doc: UploadedDocument | undefined;
  onChange: () => void;
}) {
  const upload = useVendorAction<UploadedDocument>('postVendorApplicationsByIdDocuments');
  const remove = useVendorAction('deleteVendorApplicationsByIdDocumentsByDocId');
  const fail = (e: unknown) => toast.error(errorMessage(e));

  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start">
      <span
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-xl',
          doc === undefined ? 'bg-surface-muted text-muted-foreground' : doc.problem === null ? 'bg-success/12 text-success' : 'bg-warning/12 text-warning',
        )}
      >
        {doc === undefined ? <FileText className="size-5" /> : doc.problem === null ? <CheckCircle2 className="size-5" /> : <TriangleAlert className="size-5" />}
      </span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{type.label}</p>
          {type.mandatory === true ? <Pill tone="primary">Required</Pill> : <Pill>Where it applies</Pill>}
        </div>
        {doc === undefined ? (
          <p className="text-sm text-muted-foreground">Not uploaded · PDF, JPG or PNG</p>
        ) : (
          <>
            <p className="truncate text-sm text-muted-foreground">{doc.fileName}</p>
            {doc.problem !== null && <p className="text-sm text-warning">{doc.problem}</p>}
            {doc.extracted.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {doc.extracted.map((x) => (
                  <Pill key={x.field} tone={x.matches === null ? 'muted' : x.matches ? 'success' : 'danger'}>
                    {x.field}: <span className="font-mono">{x.value}</span>
                    {x.matches === false && ' · does not match'}
                  </Pill>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <FilePickButton
          action={upload}
          size="sm"
          variant={doc === undefined ? 'primary' : 'outline'}
          accept={DOC_ACCEPT}
          disabled={appId === null}
          onFile={(file) =>
            void upload
              .run({ params: { id: appId ?? '' }, body: fileForm(file, { type: type.code }) })
              .then(() => {
                upload.reset();
                onChange();
              })
              .catch(fail)
          }
        >
          <Upload /> {doc === undefined ? 'Upload' : 'Replace'}
        </FilePickButton>
        {doc !== undefined && (
          <ActionButton
            action={remove}
            size="sm"
            variant="ghost"
            aria-label={`Remove ${type.label}`}
            onClick={() =>
              void remove
                .run({ params: { id: appId ?? '', docId: doc.docId } })
                .then(() => {
                  remove.reset();
                  onChange();
                })
                .catch(fail)
            }
          >
            <Trash2 />
          </ActionButton>
        )}
      </div>
    </li>
  );
}
