import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LazyMotion } from 'framer-motion';
import { Suspense } from 'react';
import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';

import { retryRead } from '@/api/retry';
import { ShellSkeleton } from '@/components/layout/ShellSkeleton';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { loadMotion } from '@/lib/motion';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { isDark } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

import { router } from './router';

const queryClient = new QueryClient({
  defaultOptions: {
    // No polling and no refetch on focus: background calls would keep an idle session alive.
    queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: retryRead },
    // A write is only ever repeated by the user (same Idempotency-Key).
    mutations: { retry: false },
  },
});

function ThemedToaster() {
  const { settings } = useTheme();
  return (
    <Toaster
      position="top-right"
      style={{ zIndex: 'var(--z-toast)' }}
      richColors
      closeButton
      theme={isDark(settings.mode) ? 'dark' : 'light'}
    />
  );
}

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TooltipProvider>
            {/* Only the features of `m.*` elements, in their own chunk; strict = no full `motion.*`. */}
            <LazyMotion features={loadMotion} strict>
              <Suspense fallback={<ShellSkeleton />}>
                <RouterProvider router={router} />
              </Suspense>
            </LazyMotion>
            <ThemedToaster />
          </TooltipProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
