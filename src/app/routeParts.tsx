import { SearchX } from 'lucide-react';
import { Link, Navigate } from 'react-router';

import { FullPageState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { homeOf } from '@/config/navigation';
import { RoleGate } from '@/features/auth/RequireAuth';
import { useAuth } from '@/features/auth/useAuth';
import { lazyPage } from '@/lib/lazyPage';

const HomePage = lazyPage(() => import('@/features/home/HomePage').then((m) => m.HomePage));

/** "/" = Home for administrators; other roles start on their first screen. */
export function HomeGate() {
  const { roles } = useAuth();
  const to = homeOf(roles);
  if (to === null || to === '/') return <RoleGate screen="V-03"><HomePage /></RoleGate>;
  return <Navigate to={to} replace />;
}

export function NotFound() {
  return (
    <FullPageState
      icon={SearchX}
      title="Page not found"
      text="The link may be old, or the page moved."
      action={
        <Button asChild variant="outline">
          <Link to="/">Back to start</Link>
        </Button>
      }
    />
  );
}
