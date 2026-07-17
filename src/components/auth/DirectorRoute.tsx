import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { canUser, useAuthStore } from '@/store/authStore';
import { PageShell } from '@/components/editorial/PageShell';

/** Только для role === director или manage_employees (не путать с /admin платформы). */
export const DirectorRoute = ({ children }: { children: React.ReactNode }) => {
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

  if (user.role !== 'director' && !canUser(user, 'manage_employees')) {
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
};
