import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { PageShell } from '@/components/editorial/PageShell';

/** Только для role === admin (доступ к /admin — панель управления) */
export const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  const ready = useAuthStore((s) => s.ready);
  const user = useAuthStore((s) => s.user);
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    if (!ready) void hydrate();
  }, [hydrate, ready]);

  if (!ready) {
    return (
      <PageShell tag="AUTH" title="Проверка сессии" intro="Подготавливаем доступ к панели управления." backTo="/">
        <span className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">Проверка сессии…</span>
      </PageShell>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.role !== 'admin') {
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
};
