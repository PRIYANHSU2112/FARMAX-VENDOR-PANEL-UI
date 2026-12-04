import { createContext, useContext, useMemo, useState } from 'react';

interface UploadGuard {
  /** Call when an upload starts; call the answer when it ends. */
  begin: () => () => void;
}

/** Lets a form know that files are still on their way. */
export const UploadGuardContext = createContext<UploadGuard>({ begin: () => () => undefined });
export const useUploadGuard = () => useContext(UploadGuardContext);

/** Counter of running uploads for the form that owns them. */
export function useUploadCounter() {
  const [count, setCount] = useState(0);
  const guard = useMemo<UploadGuard>(
    () => ({
      begin: () => {
        let open = true;
        setCount((n) => n + 1);
        return () => {
          if (!open) return;
          open = false;
          setCount((n) => Math.max(0, n - 1));
        };
      },
    }),
    [],
  );
  return { uploading: count, guard };
}
