import { useRef, type ComponentProps } from 'react';

import { ActionButton } from './ActionButton';

/** An upload action: the button opens the file chooser and hands over the chosen file. */
export function FilePickButton({
  accept,
  onFile,
  ...props
}: Omit<ComponentProps<typeof ActionButton>, 'onClick'> & { accept: string; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file !== undefined) onFile(file);
        }}
      />
      <ActionButton {...props} onClick={() => input.current?.click()} />
    </>
  );
}
