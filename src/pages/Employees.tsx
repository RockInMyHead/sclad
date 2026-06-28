import { useCallback, useEffect, useState } from 'react';
import { PageShell } from '@/components/editorial/PageShell';
import { useAuthStore } from '@/store/authStore';

type Employee = {
  id: number;
  login: string;
  password: string;
  role: 'employee';
  permissions: string[];
};

const PERMISSIONS = [
  { id: 'view_warehouse', label: 'Просмотр склада' },
  { id: 'edit_warehouse', label: 'Редактирование склада' },
  { id: 'manage_employees', label: 'Управление сотрудниками' },
];

const DEFAULT_PERMISSIONS = ['view_warehouse'];

export default function Employees() {
  const token = useAuthStore((s) => s.token);
  const [employees, setEmployees] = useState<Employee[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [createLogin, setCreateLogin] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createPermissions, setCreatePermissions] = useState<string[]>(DEFAULT_PERMISSIONS);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editPassword, setEditPassword] = useState('');
  const [editPermissions, setEditPermissions] = useState<string[]>([]);

  const loadEmployees = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const res = await fetch('/api/director/employees', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => ({}))) as { employees?: Employee[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Не удалось загрузить сотрудников');
      setEmployees(data.employees ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка загрузки');
    }
  }, [token]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const resetMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const toggleCreatePermission = (permission: string) => {
    setCreatePermissions((prev) =>
      prev.includes(permission) ? prev.filter((p) => p !== permission) : [...prev, permission],
    );
  };

  const toggleEditPermission = (permission: string) => {
    setEditPermissions((prev) =>
      prev.includes(permission) ? prev.filter((p) => p !== permission) : [...prev, permission],
    );
  };

  const copyText = async (text: string, label: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setSuccess(`${label} скопирован`);
      setError(null);
    } catch {
      setError('Не удалось скопировать');
      setSuccess(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    resetMessages();
    try {
      const res = await fetch('/api/director/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          login: createLogin.trim(),
          password: createPassword,
          permissions: createPermissions,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Не удалось создать сотрудника');
      setSuccess(`Сотрудник ${createLogin.trim()} создан`);
      setCreateLogin('');
      setCreatePassword('');
      setCreatePermissions(DEFAULT_PERMISSIONS);
      await loadEmployees();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка создания');
    }
  };

  const startEdit = (employee: Employee) => {
    setEditingId(employee.id);
    setEditPassword('');
    setEditPermissions(employee.permissions);
    resetMessages();
  };

  const handleUpdate = async (employeeId: number) => {
    if (!token) return;
    resetMessages();
    try {
      const body: Record<string, unknown> = { permissions: editPermissions };
      if (editPassword.trim()) body.password = editPassword;
      const res = await fetch(`/api/director/employees/${employeeId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Не удалось обновить сотрудника');
      setSuccess('Сотрудник обновлён');
      setEditingId(null);
      setEditPassword('');
      await loadEmployees();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка обновления');
    }
  };

  const handleDelete = async (employee: Employee) => {
    if (!token) return;
    if (!window.confirm(`Удалить сотрудника ${employee.login}?`)) return;
    resetMessages();
    try {
      const res = await fetch(`/api/director/employees/${employee.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Не удалось удалить сотрудника');
      setSuccess(`Сотрудник ${employee.login} удалён`);
      await loadEmployees();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ошибка удаления');
    }
  };

  return (
    <PageShell
      tag="EMPLOYEES"
      title="Сотрудники"
      intro="Создавайте сотрудников своей компании и назначайте им права доступа."
      backTo="/app"
    >
      <div className="space-y-6">
        <form
          onSubmit={handleCreate}
          className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)] backdrop-blur-md"
        >
          <div className="mb-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-slate-500">Новый сотрудник</p>
            <h2 className="mt-2 text-2xl font-black tracking-[-0.04em] text-slate-950">Доступ к складу</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">
                Логин
              </span>
              <input
                value={createLogin}
                onChange={(e) => setCreateLogin(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
                placeholder="email или логин"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">
                Пароль
              </span>
              <input
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
                type="password"
                className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500"
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {PERMISSIONS.map((permission) => (
              <button
                key={permission.id}
                type="button"
                onClick={() => toggleCreatePermission(permission.id)}
                className={`rounded-full px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] transition-colors ${
                  createPermissions.includes(permission.id)
                    ? 'bg-slate-950 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {permission.label}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-[0.15em] text-white transition hover:bg-slate-800"
          >
            Создать сотрудника
          </button>
          {error && <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
          {success && <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}
        </form>

        <div className="overflow-hidden rounded-[2rem] border border-white/70 bg-white/80 shadow-[0_18px_40px_rgba(15,23,42,0.06)] backdrop-blur-md">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  {['ID', 'Логин', 'Пароль', 'Права', 'Действия'].map((h) => (
                    <th key={h} className="px-4 py-4 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees === null && (
                  <tr>
                    <td className="px-4 py-5 text-slate-500" colSpan={5}>Загрузка...</td>
                  </tr>
                )}
                {employees?.length === 0 && (
                  <tr>
                    <td className="px-4 py-5 text-slate-500" colSpan={5}>Сотрудников пока нет.</td>
                  </tr>
                )}
                {employees?.map((employee) => (
                  <tr key={employee.id} className="border-t border-slate-100">
                    <td className="px-4 py-4 tabular-nums text-slate-700">{employee.id}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-2">
                        <span className="font-medium text-slate-950">{employee.login}</span>
                        <button
                          type="button"
                          onClick={() => copyText(employee.login, 'Логин')}
                          className="w-fit rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-600"
                        >
                          Копировать логин
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {employee.password ? (
                        <div className="flex flex-col gap-2">
                          <code className="w-fit rounded-xl bg-slate-100 px-3 py-2 font-mono text-xs text-slate-950">
                            {employee.password}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText(employee.password, 'Пароль')}
                            className="w-fit rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-600"
                          >
                            Копировать пароль
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Не сохранён. Задайте новый пароль через «Права».</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {editingId === employee.id ? (
                        <div className="flex flex-wrap gap-2">
                          {PERMISSIONS.map((permission) => (
                            <button
                              key={permission.id}
                              type="button"
                              onClick={() => toggleEditPermission(permission.id)}
                              className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] transition-colors ${
                                editPermissions.includes(permission.id)
                                  ? 'bg-slate-950 text-white'
                                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {permission.label}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-600">
                          {employee.permissions.length
                            ? PERMISSIONS.filter((p) => employee.permissions.includes(p.id)).map((p) => p.label).join(', ')
                            : 'Нет прав'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {editingId === employee.id ? (
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={editPassword}
                            onChange={(e) => setEditPassword(e.target.value)}
                            type="password"
                            placeholder="Новый пароль"
                            className="w-40 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdate(employee.id)}
                            className="rounded-full bg-slate-950 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white"
                          >
                            Сохранить
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-700"
                          >
                            Отмена
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(employee)}
                            className="rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-700"
                          >
                            Права
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(employee)}
                            className="rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-rose-700"
                          >
                            Удалить
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
