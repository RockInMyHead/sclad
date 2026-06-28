import { useNavigate } from 'react-router-dom';
import { ArrowLeft, PackageCheck } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

const ACTIONS = [
  {
    id: 'receiving',
    label: 'Приёмка',
    description: 'Оприходование новых товаров на склад',
    icon: PackageCheck,
  },
];

export default function Actions() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-50 to-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4">
          <button
            type="button"
            onClick={() => navigate('/app')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-sm font-black uppercase tracking-wide text-slate-950">Действия</h1>
            <p className="text-[11px] text-slate-500">
              {user?.companyName || 'Склад'}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => navigate(`/actions/${action.id}`)}
                className="group flex flex-col items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all hover:border-slate-300 hover:shadow-[0_4px_16px_rgba(15,23,42,0.08)] cursor-pointer"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white transition-colors group-hover:bg-slate-800">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-black text-slate-950">{action.label}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{action.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
