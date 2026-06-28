import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { canUser, type Permission, useAuthStore } from '@/store/authStore';
import { Loader2 } from 'lucide-react';

export const ProtectedRoute = ({ children, permission }: { children: React.ReactNode; permission?: Permission }) => {
  const location = useLocation();
  const ready = useAuthStore((s) => s.ready);
  const user = useAuthStore((s) => s.user);
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    if (!ready) void hydrate();
  }, [hydrate, ready]);

  if (!ready) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-2 bg-background text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="font-mono text-sm">Проверка сессии…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.role === 'admin' && location.pathname === '/app') {
    return <Navigate to="/admin" replace />;
  }

  if (permission && !canUser(user, permission)) {
    return <Navigate to="/account" replace />;
  }

  return <>{children}</>;
};
