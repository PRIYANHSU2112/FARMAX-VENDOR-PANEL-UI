import { Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorQuery } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';

import type { EligibleProduct, Template } from '../types';
import { hasIndicScript } from './labels';

/** New creative from a template; name, pack and price layers follow the linked product (API #148). */
export function NewCreativeSheet({ templates, templateId, onClose, onCreated }: { templates: readonly Template[]; templateId: string | null; onClose: () => void; onCreated: (creativeId: string) => void }) {
  const products = useVendorQuery<EligibleProduct[]>('getVendorAdsEligibleProducts');
  const create = useVendorAction<{ creativeId: string }>('postVendorCreatives');
  const [template, setTemplate] = useState(templateId ?? templates[0]?.templateId ?? '');
  const [name, setName] = useState('');
  const [product, setProduct] = useState('');
  const indic = hasIndicScript(name);
  const close = () => {
    if (!create.busy) onClose();
  };

  return (
    <Sheet
      open
      onOpenChange={(o) => !o && close()}
      title="New creative"
      description="Start from a FarmX template; product name, pack and price come from your catalogue"
      footer={
        <ActionButton
          action={create}
          className="w-full"
          disabled={template === '' || name.trim() === '' || product === '' || indic}
          onClick={() =>
            void create
              .run({ body: { templateId: template, name: name.trim(), productId: product } })
              .then((c) => {
                create.reset();
                toast.success('Creative made: edit its layers below');
                onCreated(c.creativeId);
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <Plus /> Create creative
        </ActionButton>
      }
    >
      <div className="space-y-4">
        <FormField id="nc-template" label="Template" required>
          <select id="nc-template" value={template} onChange={(e) => setTemplate(e.target.value)} className="field-input">
            {templates.map((t) => (
              <option key={t.templateId} value={t.templateId}>
                {t.name} · {t.size}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="nc-name" label="Creative name" required error={indic ? 'English only' : undefined}>
          <Input id="nc-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField id="nc-product" label="Product" required help={products.pending ? 'Product list waits for GET /vendor/ads/eligible-products (API #122)' : undefined}>
          <select id="nc-product" value={product} onChange={(e) => setProduct(e.target.value)} disabled={products.data === undefined} className="field-input disabled:opacity-50">
            <option value="">Choose a listed product</option>
            {(products.data ?? [])
              .filter((p) => p.eligible)
              .map((p) => (
                <option key={p.productId} value={p.productId}>
                  {p.name} · {p.pack}
                </option>
              ))}
          </select>
        </FormField>
      </div>
    </Sheet>
  );
}
