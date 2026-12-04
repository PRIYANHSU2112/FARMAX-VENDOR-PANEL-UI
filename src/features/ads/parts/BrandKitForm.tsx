import { Plus, Save, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { uploadCreative } from '@/api/upload';
import { useVendorAction } from '@/api/vendor';
import { FileUpload } from '@/components/common/FileUpload';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import type { BrandKit } from '../types';
import { CREATIVE_RULE } from './useAssetUpload';

const MAX_COLOURS = 6;

/** Logo, colours and fonts the templates use (API #144 → #145). */
export function BrandKitForm({ kit, onSaved }: { kit: BrandKit; onSaved: () => void }) {
  const save = useVendorAction('putVendorBrandKit');
  const [logo, setLogo] = useState(kit.logoUrl === null ? [] : [kit.logoUrl]);
  const [colors, setColors] = useState(kit.colors);
  const [fonts, setFonts] = useState(kit.fonts.join(', '));
  const fontList = fonts
    .split(',')
    .map((f) => f.trim())
    .filter((f) => f !== '');
  const dirty = JSON.stringify({ l: logo[0] ?? null, c: colors, f: fontList }) !== JSON.stringify({ l: kit.logoUrl, c: kit.colors, f: kit.fonts });

  return (
    <div className="space-y-4">
      {/* The save stays off while API #145 is missing, so a logo is never stored without its kit. */}
      <FileUpload label="Logo" rule={CREATIVE_RULE} value={logo} onChange={setLogo} upload={uploadCreative} disabled={save.pending} />
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Colours</legend>
        <div className="flex flex-wrap items-center gap-2">
          {colors.map((c, i) => (
            <span key={`${c}-${String(i)}`} className="inline-flex items-center gap-1 rounded-lg border p-1">
              <input type="color" aria-label={`Colour ${String(i + 1)}`} value={c} onChange={(e) => setColors((all) => all.map((v, j) => (j === i ? e.target.value : v)))} className="size-8 cursor-pointer rounded bg-transparent" />
              <Button size="icon-sm" variant="ghost" aria-label={`Remove colour ${String(i + 1)}`} onClick={() => setColors((all) => all.filter((_, j) => j !== i))}>
                <X />
              </Button>
            </span>
          ))}
          {colors.length < MAX_COLOURS && (
            <Button size="sm" variant="outline" onClick={() => setColors((all) => [...all, '#1f7a4d'])}>
              <Plus /> Colour
            </Button>
          )}
        </div>
      </fieldset>
      <FormField id="bk-fonts" label="Fonts" help="Comma separated, for example Urbanist, Inter">
        <Input id="bk-fonts" value={fonts} maxLength={120} onChange={(e) => setFonts(e.target.value)} />
      </FormField>
      <ActionButton
        action={save}
        className="w-full"
        disabled={!dirty}
        onClick={() =>
          void save
            .run({ body: { logoUrl: logo[0] ?? null, colors, fonts: fontList } })
            .then(() => {
              save.reset();
              toast.success('Brand kit saved');
              onSaved();
            })
            .catch((e: unknown) => toast.error(errorMessage(e)))
        }
      >
        <Save /> Save brand kit
      </ActionButton>
    </div>
  );
}
