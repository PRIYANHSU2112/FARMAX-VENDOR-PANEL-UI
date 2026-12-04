import { useCallback } from 'react';

import { uploadCreative, type UploadOptions } from '@/api/upload';
import { useVendorAction } from '@/api/vendor';
import type { FileRule } from '@/lib/files';
import { IMAGE_MAX_BYTES } from '@/lib/files';

/** Ad pictures: compressed in the browser, public by nature (farmers see them). */
export const CREATIVE_RULE: FileRule = { kinds: ['image'], maxBytes: { image: IMAGE_MAX_BYTES }, maxSide: 1600, recommended: '1200×628' };

export interface Asset {
  assetId: string;
  url: string;
}

/**
 * Picture upload (API #14, live as POST /v1/upload) registered in the vendor's asset library (API #146).
 * While #146 is not built the upload stays off, so no file is stored without its asset.
 */
export function useAssetUpload(onAsset?: (asset: Asset) => void) {
  const register = useVendorAction<Asset>('postVendorCreativesAssets');
  const { run, reset } = register;
  const upload = useCallback(
    async (file: File, o: UploadOptions) => {
      const url = await uploadCreative(file, o);
      const asset = await run({ body: { url, kind: 'IMAGE', fileName: file.name } });
      reset();
      onAsset?.(asset);
      return asset.url;
    },
    [run, reset, onAsset],
  );
  return { upload, register };
}
