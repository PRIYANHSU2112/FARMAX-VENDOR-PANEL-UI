import { ImageOff } from 'lucide-react';
import { useState } from 'react';

import { cn } from '@/lib/cn';
import { thumbOf } from '@/lib/thumb';

/**
 * Picture that never moves the layout: fixed box, plain colour while it loads, small copy where one
 * exists (`-t200.webp`), full picture on sharp screens and for big boxes.
 */
export function SmartImage({
  src,
  alt = '',
  size,
  className,
  fit = 'cover',
}: {
  src: string;
  alt?: string;
  /** Width and height of the box in CSS pixels. */
  size: number;
  className?: string;
  fit?: 'cover' | 'contain';
}) {
  const [state, setState] = useState<'loading' | 'ready' | 'broken'>('loading');
  const thumb = thumbOf(src);
  if (state === 'broken')
    return (
      <span
        className={cn('grid place-items-center bg-surface-muted', className)}
        style={{ width: size, height: size }}
      >
        <ImageOff className="size-4 text-muted-foreground" aria-hidden />
      </span>
    );
  return (
    <img
      src={thumb !== null && size <= 200 ? thumb : src}
      {...(thumb === null
        ? {}
        : { srcSet: `${thumb} 200w, ${src} 1600w`, sizes: `${String(size)}px` })}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onLoad={() => setState('ready')}
      onError={() => setState('broken')}
      className={cn(
        'bg-surface-muted transition-opacity duration-200',
        fit === 'cover' ? 'object-cover' : 'object-contain',
        state === 'loading' && 'opacity-60',
        className,
      )}
    />
  );
}
