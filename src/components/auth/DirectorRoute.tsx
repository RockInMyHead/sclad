import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';

const BG = '#181818';

/** Только для role === director (доступ к /admin) */
export const DirectorRoute = ({ children }: { children: React.ReactNode }) => {
  const location = useLocation();
  const ready = useAuthStore((s) => s.ready);
  const user = useAuthStore((s) => s.user);
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!ready) {
    return (
      <div
        className="relative flex h-screen items-center justify-center font-['General_Sans'] text-sm font-light text-[#B6A596]"
        style={{ backgroundColor: BG }}
      >
        <NoiseOverlay />
        <span className="relative z-10 tracking-[0.2em]">Проверка сессии…</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.role !== 'director') {
    return <Navigate to="/app" replace />;
  }

  return <>{children}</>;
};
