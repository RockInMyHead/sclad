import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { DEFAULT_COMPANY_FEATURES, type CompanyFeature, type CompanyFeatures } from '@/store/authStore';
import { PageShell } from '@/components/editorial/PageShell';
import { Activity, AlertTriangle, Building2, Clock, Copy, Database, Eye, HardDrive, KeyRound, LogOut, Shield, UserPlus, Users } from 'lucide-react';

type AdminUserRow = {
  id: number;
  login: string;
  role: string;
  companyId: number | null;
  companyName: string | null;
  permissions: string[];
};

type Company = {
  id: number;
  name: string;
  profile: string;
  description: string;
  manager: string;
  features: CompanyFeatures;
  oneC?: OneCSettings;
};

type OneCSettings = {
  enabled: boolean;
  baseUrl: string;
  tokenConfigured: boolean;
  tokenMasked: string;
};

type CompaniesResponse = {
  companies?: Array<Company & { employees?: AdminUserRow[] }>;
  error?: string;
};

type WarehouseAdminRow = {
  id: number;
  name: string;
  profile: string;
  description: string;
  manager: string;
  features: CompanyFeatures;
  oneC?: OneCSettings;
  usersCount: number;
  directorsCount: number;
  employeesCount: number;
  shelvesCount: number;
  palletsCount: number;
  boxesCount: number;
  itemsCount: number;
  floorItemsCount: number;
  floorBoxesCount: number;
  zonesCount: number;
  lastActivityAt: string | null;
};

type AdminActionRow = {
  kind: string;
  id: number;
  created_at: string;
  company_name: string | null;
  actor_login: string;
  action: string;
  target_type: string;
  target_id: string;
  target_name: string;
  details: string;
};

type AdminErrorRow = {
  id: number;
  level: string;
  source: string;
  message: string;
  details: string;
  actor_login: string;
  company_name: string | null;
  created_at: string;
};

type ServerStatus = {
  now: string;
  startedAt: string;
  uptimeSeconds: number;
  pid: number;
  nodeVersion: string;
  platform: string;
  memory: { rss: number; heapUsed: number; heapTotal: number; external: number };
  database: {
    path: string;
    sizeBytes: number;
    modifiedAt: string;
    integrity: string;
    foreignKeyErrors: number;
  };
  backups: {
    directory: string;
    count: number;
    totalSizeBytes: number;
    latest: null | { name: string; sizeBytes: number; modifiedAt: string };
    error?: string;
  };
};

type BackupFile = {
  name: string;
  sizeBytes: number;
  modifiedAt: string;
};

type OpenClawTelegramBot = {
  id: number;
  name: string;
  companyId: number;
  companyName?: string;
  agentId: string;
  allowedChatIds: string;
  enabled: boolean;
  username: string;
  tokenMasked: string;
};

const PERM_OPTIONS = ['view_warehouse', 'edit_warehouse', 'manage_employees', 'manage_company', 'manage_users'];
const PERM_LABELS: Record<string, string> = {
  view_warehouse: 'Просмотр',
  edit_warehouse: 'Редактирование',
  manage_employees: 'Сотрудники',
  manage_company: 'Компания',
  manage_users: 'Пользователи',
};

const FEATURE_OPTIONS: Array<{ id: CompanyFeature; label: string; description: string }> = [
  { id: 'shelves', label: 'Стеллажи', description: 'Создание и работа со стеллажами' },
  { id: 'zones', label: 'Зоны', description: 'Разметка зон на полу' },
  { id: 'pallets', label: 'Палеты', description: 'Размещение палет' },
  { id: 'boxes', label: 'Коробки', description: 'Напольные и складские коробки' },
  { id: 'items', label: 'Товары', description: 'Штучные товары на полу и в ячейках' },
  { id: 'coils', label: 'Бублики', description: 'Рулоны накатанного металла' },
  { id: 'scanner', label: 'QR-сканер', description: 'Сканирование QR' },
  { id: 'navigation', label: 'Маршруты', description: 'Где я и маршрут к товару' },
  { id: 'aiChat', label: 'ИИ-чат', description: 'Чат с ИИ по складу' },
  { id: 'aiAssessment', label: 'ИИ-оценка', description: 'Аудит состояния склада' },
  { id: 'openclawAgent', label: 'OpenClaw агент', description: 'Автономный агент и Telegram-боты' },
  { id: 'oneCIntegration', label: '1С', description: 'Подтягивание номенклатуры по ID из 1С' },
];

const ALL_COMPANY_FEATURES: CompanyFeatures = Object.fromEntries(
  Object.keys(DEFAULT_COMPANY_FEATURES).map((key) => [key, true]),
) as CompanyFeatures;

const formatBytes = (bytes?: number) => {
  const value = Number(bytes || 0);
  if (value < 1024) return `${value} Б`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} КБ`;
  if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} МБ`;
  return `${(value / 1024 / 1024 / 1024).toFixed(1)} ГБ`;
};

const formatDuration = (seconds?: number) => {
  const total = Math.max(0, Math.floor(Number(seconds || 0)));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days > 0) return `${days} д ${hours} ч ${minutes} м`;
  if (hours > 0) return `${hours} ч ${minutes} м`;
  return `${minutes} м`;
};

const formatDateTime = (value?: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('ru-RU');
};

const prettyAction = (value?: string) => {
  const map: Record<string, string> = {
    'admin.company.create': 'Создание склада',
    'admin.user.create': 'Создание пользователя',
    'admin.user.update': 'Обновление пользователя',
    'admin.user.delete': 'Удаление пользователя',
  };
  return map[value || ''] || value || '—';
};

const Admin = () => {
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [inlineCreateCompanyId, setInlineCreateCompanyId] = useState<number | null>(null);
  const [createLogin, setCreateLogin] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createCompanyId, setCreateCompanyId] = useState('');
  const [createRole, setCreateRole] = useState<'director' | 'employee'>('employee');
  const [createPermissions, setCreatePermissions] = useState<string[]>(['view_warehouse']);
  const [companyName, setCompanyName] = useState('');
  const [companyProfile, setCompanyProfile] = useState('');
  const [companyDescription, setCompanyDescription] = useState('');
  const [companyManager, setCompanyManager] = useState('');
  const [companyDirectorLogin, setCompanyDirectorLogin] = useState('');
  const [companyDirectorPassword, setCompanyDirectorPassword] = useState('');
  const [companyFeatures, setCompanyFeatures] = useState<CompanyFeatures>(DEFAULT_COMPANY_FEATURES);
  const [companyOneCEnabled, setCompanyOneCEnabled] = useState(false);
  const [companyOneCBaseUrl, setCompanyOneCBaseUrl] = useState('');
  const [companyOneCToken, setCompanyOneCToken] = useState('');
  const [editingOneCByCompanyId, setEditingOneCByCompanyId] = useState<Record<number, { enabled: boolean; baseUrl: string; token: string }>>({});
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [editLogin, setEditLogin] = useState('');
  const [editRole, setEditRole] = useState<'director' | 'employee'>('employee');
  const [editPassword, setEditPassword] = useState('');
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseAdminRow[]>([]);
  const [actions, setActions] = useState<AdminActionRow[]>([]);
  const [errorEvents, setErrorEvents] = useState<AdminErrorRow[]>([]);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [backupFiles, setBackupFiles] = useState<BackupFile[]>([]);
  const [downloadingBackup, setDownloadingBackup] = useState<string | null>(null);
  const [telegramBots, setTelegramBots] = useState<OpenClawTelegramBot[]>([]);
  const [botName, setBotName] = useState('');
  const [botToken, setBotToken] = useState('');
  const [botCompanyId, setBotCompanyId] = useState('');
  const [botAllowedChatIds, setBotAllowedChatIds] = useState('');

  // Активации десктопа
  const [activationStats, setActivationStats] = useState<{
    total: number; used: number; unused: number;
    recentActivations: { key: string; used_at: number; activated_by: string; activated_device: string }[];
    recentKeys: { key: string; is_used: number; created_at: number }[];
  } | null>(null);
  const [generatedKeys, setGeneratedKeys] = useState<string[]>([]);
  const [generatingKeys, setGeneratingKeys] = useState(false);
  const [keysCount, setKeysCount] = useState(1);

  const loadData = useCallback(async () => {
    if (!token) return;
    setError(null);
    setLoadingData(true);
    try {
      const fetchJson = async <T,>(path: string): Promise<{ ok: boolean; status: number; data: T }> => {
        const res = await fetch(path, { headers: { Authorization: `Bearer ${token}` } });
        const data = (await res.json().catch(() => ({}))) as T;
        return { ok: res.ok, status: res.status, data };
      };

      const [usersResult, compResult, warehousesResult] = await Promise.all([
        fetchJson<{ users?: AdminUserRow[]; error?: string }>('/api/admin/users'),
        fetchJson<CompaniesResponse>('/api/companies'),
        fetchJson<{ warehouses?: WarehouseAdminRow[]; error?: string }>('/api/admin/warehouses'),
      ]);

      if (!usersResult.ok) throw new Error(usersResult.data.error || 'Не удалось загрузить пользователей');
      if (!compResult.ok) throw new Error(compResult.data.error || 'Не удалось загрузить компании');
      if (!warehousesResult.ok) throw new Error(warehousesResult.data.error || 'Не удалось загрузить склады');

      setUsers(usersResult.data.users ?? []);
      setCompanies((compResult.data.companies ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        profile: c.profile ?? '',
        description: c.description ?? '',
        manager: c.manager ?? '',
        features: { ...DEFAULT_COMPANY_FEATURES, ...(c.features ?? {}) },
        oneC: c.oneC,
      })));
      setWarehouses(warehousesResult.data.warehouses ?? []);

      const [activityRes, errorsRes, statusRes, backupsRes, botsRes] = await Promise.allSettled([
        fetch('/api/admin/activity', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/admin/errors', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/admin/server-status', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/admin/backups', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/admin/openclaw/telegram-bots', { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const readSettledJson = async <T,>(result: PromiseSettledResult<Response>): Promise<{ ok: boolean; data: T | null }> => {
        if (result.status !== 'fulfilled' || !result.value.ok) return { ok: false, data: null };
        return { ok: true, data: (await result.value.json().catch(() => null)) as T | null };
      };

      const activityData = await readSettledJson<{ actions?: AdminActionRow[] }>(activityRes);
      if (activityData.ok) setActions(activityData.data?.actions ?? []);

      const errorsData = await readSettledJson<{ events?: AdminErrorRow[] }>(errorsRes);
      if (errorsData.ok) setErrorEvents(errorsData.data?.events ?? []);

      const statusData = await readSettledJson<ServerStatus>(statusRes);
      if (statusData.ok && statusData.data) setServerStatus(statusData.data);

      const backupsData = await readSettledJson<{ backups?: BackupFile[] }>(backupsRes);
      if (backupsData.ok) setBackupFiles(backupsData.data?.backups ?? []);

      const botsData = await readSettledJson<{ bots?: OpenClawTelegramBot[] }>(botsRes);
      if (botsData.ok) setTelegramBots(botsData.data?.bots ?? []);

      const actData = await readSettledJson<typeof activationStats>({ status: 'fulfilled', value: await fetch('/api/admin/activation-stats', { headers: { Authorization: `Bearer ${token}` } }) });
      if (actData.ok && actData.data) setActivationStats(actData.data);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    } finally {
      setLoadingData(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const resetCreateUserForm = () => {
    setCreateLogin('');
    setCreatePassword('');
    setCreateCompanyId('');
    setCreateRole('employee');
    setCreatePermissions(['view_warehouse']);
    setInlineCreateCompanyId(null);
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    const name = companyName.trim();
    if (!name) {
      setError('Укажите название компании');
      return;
    }
    const directorLogin = companyDirectorLogin.trim();
    const directorPassword = companyDirectorPassword.trim();
    if ((directorLogin || directorPassword) && (!directorLogin || !directorPassword)) {
      setError('Для директора нужны логин и пароль');
      return;
    }
    setCreatingCompany(true);
    try {
      const res = await fetch('/api/companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name,
          profile: companyProfile.trim(),
          description: companyDescription.trim(),
          manager: companyManager.trim(),
          features: companyFeatures,
          oneC: {
            enabled: companyOneCEnabled,
            baseUrl: companyOneCBaseUrl.trim(),
            token: companyOneCToken.trim(),
          },
          directorLogin,
          directorPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось создать компанию');
      setSuccess(directorLogin ? `Компания ${name} создана, директор ${directorLogin} добавлен` : `Компания ${name} создана`);
      setCompanyName('');
      setCompanyProfile('');
      setCompanyDescription('');
      setCompanyManager('');
      setCompanyDirectorLogin('');
      setCompanyDirectorPassword('');
      setCompanyFeatures(DEFAULT_COMPANY_FEATURES);
      setCompanyOneCEnabled(false);
      setCompanyOneCBaseUrl('');
      setCompanyOneCToken('');
      await loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    } finally {
      setCreatingCompany(false);
    }
  };

  const handleDelete = async (userId: number, loginName: string) => {
    if (!window.confirm(`Удалить пользователя ${loginName}?`)) return;
    resetMessages();
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Ошибка удаления');
      setSuccess(`Пользователь ${loginName} удалён`);
      loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!createLogin || !createPassword || !createCompanyId) {
      setError('Заполните логин, пароль и компанию');
      return;
    }
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          login: createLogin,
          password: createPassword,
          companyId: Number(createCompanyId),
          role: createRole,
          permissions: createPermissions,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Ошибка создания');
      setSuccess(`Пользователь ${createLogin} создан`);
      resetCreateUserForm();
      setShowCreateForm(false);
      loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const startEdit = (u: AdminUserRow) => {
    setEditingUserId(u.id);
    setEditLogin(u.login);
    setEditRole(u.role as 'director' | 'employee');
    setEditPassword('');
    setEditPermissions(u.permissions);
  };

  const handleUpdate = async (userId: number) => {
    resetMessages();
    const body: Record<string, unknown> = { login: editLogin.trim(), role: editRole };
    if (editPassword.trim()) body.password = editPassword;
    body.permissions = editPermissions;
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Ошибка обновления');
      setSuccess('Пользователь обновлён');
      setEditingUserId(null);
      loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const handleDownloadBackup = async (fileName: string) => {
    if (!token) return;
    resetMessages();
    setDownloadingBackup(fileName);
    try {
      const res = await fetch(`/api/admin/backups/${encodeURIComponent(fileName)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Не удалось скачать бэкап');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    } finally {
      setDownloadingBackup(null);
    }
  };

  const togglePerm = (perm: string) => {
    setEditPermissions((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  };

  const toggleCreatePerm = (perm: string) => {
    setCreatePermissions((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  };

  const toggleCompanyFeature = (feature: CompanyFeature) => {
    setCompanyFeatures((prev) => {
      const enabled = !prev[feature];
      if (feature === 'oneCIntegration') setCompanyOneCEnabled(enabled);
      return { ...prev, [feature]: enabled };
    });
  };

  const handleUpdateCompanyFeatures = async (companyId: number, features: CompanyFeatures) => {
    resetMessages();
    try {
      const res = await fetch(`/api/admin/companies/${companyId}/features`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ features }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось обновить функции склада');
      setSuccess('Функции склада обновлены');
      await loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const getOneCEditState = (warehouse: WarehouseAdminRow) =>
    editingOneCByCompanyId[warehouse.id] ?? {
      enabled: Boolean(warehouse.oneC?.enabled),
      baseUrl: warehouse.oneC?.baseUrl ?? '',
      token: '',
    };

  const updateOneCEditState = (companyId: number, patch: Partial<{ enabled: boolean; baseUrl: string; token: string }>) => {
    setEditingOneCByCompanyId((prev) => ({
      ...prev,
      [companyId]: {
        enabled: false,
        baseUrl: '',
        token: '',
        ...(prev[companyId] ?? {}),
        ...patch,
      },
    }));
  };

  const handleUpdateOneC = async (warehouse: WarehouseAdminRow) => {
    resetMessages();
    const current = getOneCEditState(warehouse);
    try {
      const res = await fetch(`/api/admin/companies/${warehouse.id}/onec`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(current),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось обновить 1С');
      setSuccess(`Интеграция 1С для ${warehouse.name} обновлена`);
      setEditingOneCByCompanyId((prev) => ({ ...prev, [warehouse.id]: { ...current, token: '' } }));
      await loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const handleDeleteCompany = async (warehouse: WarehouseAdminRow) => {
    const label = `Удалить склад "${warehouse.name}" вместе с пользователями и объектами?`;
    if (!window.confirm(label)) return;
    resetMessages();
    try {
      const res = await fetch(`/api/admin/companies/${warehouse.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось удалить склад');
      setSuccess(`Склад ${warehouse.name} удалён`);
      await loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const openWarehouseView = (companyId: number) => {
    navigate(`/admin/warehouse/${companyId}`);
  };

  const startInlineCreateUser = (companyId: number) => {
    resetMessages();
    setShowCreateForm(false);
    setInlineCreateCompanyId(companyId);
    setCreateCompanyId(String(companyId));
    setCreateRole('employee');
    setCreatePermissions(['view_warehouse']);
    setCreateLogin('');
    setCreatePassword('');
  };

  const handleCreateTelegramBot = async (e: React.FormEvent) => {
    e.preventDefault();
    resetMessages();
    if (!botToken.trim() || !botCompanyId) {
      setError('Укажите токен Telegram-бота и компанию');
      return;
    }
    try {
      const res = await fetch('/api/admin/openclaw/telegram-bots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          name: botName.trim() || 'OpenClaw Telegram bot',
          token: botToken.trim(),
          companyId: Number(botCompanyId),
          allowedChatIds: botAllowedChatIds.trim(),
          enabled: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось добавить Telegram-бота');
      setBotName('');
      setBotToken('');
      setBotAllowedChatIds('');
      setSuccess('Telegram-бот OpenClaw добавлен');
      await loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const handleToggleTelegramBot = async (bot: OpenClawTelegramBot) => {
    resetMessages();
    try {
      const res = await fetch(`/api/admin/openclaw/telegram-bots/${bot.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...bot, enabled: !bot.enabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось обновить Telegram-бота');
      await loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const handleDeleteTelegramBot = async (bot: OpenClawTelegramBot) => {
    if (!window.confirm(`Удалить Telegram-бота ${bot.name}?`)) return;
    resetMessages();
    try {
      const res = await fetch(`/api/admin/openclaw/telegram-bots/${bot.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось удалить Telegram-бота');
      await loadData();
    } catch (e) {
      setError(String(e instanceof Error ? e.message : 'Ошибка'));
    }
  };

  const usersList = users ?? [];
  const directorCount = usersList.filter((u) => u.role === 'director').length;
  const employeeCount = usersList.filter((u) => u.role === 'employee').length;
  const adminCount = usersList.filter((u) => u.role === 'admin').length;
  const isInitialLoading = loadingData && users === null;
  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const generateKeys = async () => {
    if (!token) return;
    setGeneratingKeys(true);
    try {
      const res = await fetch('/api/admin/activation-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ count: keysCount }),
      });
      const data = await res.json();
      if (res.ok && data.keys) {
        setGeneratedKeys((prev) => [...data.keys, ...prev].slice(0, 50));
        // Обновляем статистику
        loadData();
      }
    } catch {}
    setGeneratingKeys(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
  };

  return (
    <PageShell
      tag="ADMIN"
      title="Администратор"
      intro="Глобальное управление складами, компаниями, пользователями и состоянием сервера."
      backTo="/login"
      size="wide"
      surface={false}
    >
      <div className="space-y-5">
        <div className="rounded-3xl border border-white/80 bg-white/86 p-5 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
          <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-slate-500">Панель управления</p>
          <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-2xl font-black tracking-[-0.03em] text-slate-950">Склады и доступы</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
                Администратор видит все склады, создаёт новые пространства и выдаёт роли пользователям.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {!showCreateForm && (
                <button
                  type="button"
                  onClick={() => {
                    resetMessages();
                    setShowCreateForm(true);
                  }}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-[0.15em] text-white transition hover:bg-slate-800"
                >
                  Создать пользователя
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 px-5 text-xs font-bold uppercase tracking-[0.15em] text-rose-700 transition hover:bg-rose-100"
              >
                <LogOut className="h-4 w-4" />
                Выйти
              </button>
            </div>
          </div>
          {error && <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
          {success && <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: 'Склады', value: isInitialLoading ? '…' : companies.length, icon: Building2 },
            { label: 'Пользователи', value: isInitialLoading ? '…' : usersList.length, icon: Users },
            { label: 'Директора', value: isInitialLoading ? '…' : directorCount, icon: Shield },
            { label: 'Сотрудники', value: isInitialLoading ? '…' : employeeCount + adminCount, icon: UserPlus },
            { label: 'Uptime', value: isInitialLoading ? '…' : serverStatus ? formatDuration(serverStatus.uptimeSeconds) : '—', icon: Clock },
          ].map((card) => (
            <div key={card.label} className="rounded-2xl border border-white/80 bg-white/86 p-4 shadow-[0_12px_34px_rgba(15,23,42,0.05)] backdrop-blur-md">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-500">{card.label}</p>
                <card.icon className="h-4 w-4 text-sky-700" strokeWidth={1.75} />
              </div>
              <p className="mt-2 text-2xl font-black tracking-[-0.04em] text-slate-950">{card.value}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_420px]">
          <section className="overflow-hidden rounded-3xl border border-white/80 bg-white/90 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Склады пользователей</p>
                <h3 className="mt-1 text-lg font-black tracking-[-0.02em] text-slate-950">Состояние пространств</h3>
              </div>
              <Building2 className="h-5 w-5 text-sky-700" strokeWidth={1.75} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    {['Компания', 'Пользователи', 'Объекты', 'На полу', 'Зоны', 'Активность', 'Действия'].map((h) => (
                      <th key={h} className="px-4 py-3 text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {warehouses.map((w) => (
                    <tr key={w.id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openWarehouseView(w.id)}
                          className="text-left text-base font-black text-slate-950 underline-offset-4 transition hover:text-sky-700 hover:underline"
                        >
                          {w.name}
                        </button>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">ID {w.id}</span>
                          {w.profile && <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700">{w.profile}</span>}
                          {w.manager && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">Менеджер: {w.manager}</span>}
                          <button
                            type="button"
                            onClick={() => openWarehouseView(w.id)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-sky-700 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-white shadow-[0_10px_24px_rgba(2,132,199,0.22)] transition hover:bg-sky-800"
                          >
                            <Eye className="h-3 w-3" />
                            Смотреть 3D-склад
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCompany(w)}
                            className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-rose-700 transition hover:bg-rose-100"
                          >
                            Удалить склад
                          </button>
                          <button
                            type="button"
                            onClick={() => startInlineCreateUser(w.id)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-slate-950 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-white transition hover:bg-slate-800"
                          >
                            <UserPlus className="h-3 w-3" />
                            Создать пользователя
                          </button>
                        </div>
                        {inlineCreateCompanyId === w.id && (
                          <form onSubmit={handleCreate} className="mt-3 max-w-xl rounded-2xl border border-sky-100 bg-sky-50/70 p-3">
                            <div className="mb-3 flex items-center justify-between gap-3">
                              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-sky-800">Новый пользователь в {w.name}</p>
                              <button type="button" onClick={resetCreateUserForm} className="text-xs font-bold text-slate-400 hover:text-slate-900">Закрыть</button>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input value={createLogin} onChange={(e) => setCreateLogin(e.target.value)} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-950 outline-none focus:border-sky-500" placeholder="Логин / email" />
                              <input value={createPassword} onChange={(e) => setCreatePassword(e.target.value)} type="password" className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-950 outline-none focus:border-sky-500" placeholder="Пароль" />
                              <select value={createRole} onChange={(e) => setCreateRole(e.target.value as 'director' | 'employee')} className="min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-950 outline-none focus:border-sky-500">
                                <option value="employee">Сотрудник</option>
                                <option value="director">Директор</option>
                              </select>
                              <button type="submit" className="min-h-10 rounded-xl bg-slate-950 px-3 text-[10px] font-black uppercase tracking-[0.12em] text-white">
                                Создать
                              </button>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {PERM_OPTIONS.map((perm) => (
                                <button
                                  key={perm}
                                  type="button"
                                  onClick={() => toggleCreatePerm(perm)}
                                  className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.06em] ${
                                    createPermissions.includes(perm)
                                      ? 'bg-slate-950 text-white'
                                      : 'border border-slate-200 bg-white text-slate-500'
                                  }`}
                                >
                                  {PERM_LABELS[perm] ?? perm}
                                </button>
                              ))}
                            </div>
                          </form>
                        )}
                        {w.description && <p className="mt-2 line-clamp-2 max-w-sm text-xs leading-5 text-slate-500">{w.description}</p>}
                        <div className="mt-3 flex max-w-md flex-wrap gap-1.5">
                          {FEATURE_OPTIONS.map((feature) => {
                            const enabled = w.features?.[feature.id] ?? DEFAULT_COMPANY_FEATURES[feature.id];
                            return (
                              <button
                                key={feature.id}
                                type="button"
                                onClick={() => handleUpdateCompanyFeatures(w.id, { ...DEFAULT_COMPANY_FEATURES, ...(w.features ?? {}), [feature.id]: !enabled })}
                                className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                                  enabled
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    : 'border-slate-200 bg-slate-50 text-slate-400 hover:bg-slate-100'
                                }`}
                                title={feature.description}
                              >
                                {feature.label}
                              </button>
                            );
                          })}
                        </div>
                        {(() => {
                          const oneC = getOneCEditState(w);
                          const featureEnabled = w.features?.oneCIntegration ?? DEFAULT_COMPANY_FEATURES.oneCIntegration;
                          return (
                            <div className="mt-3 max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-3">
                              <div className="flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">1С</p>
                                  <p className="mt-0.5 text-[11px] text-slate-500">
                                    {w.oneC?.tokenConfigured ? `Токен: ${w.oneC.tokenMasked}` : 'Токен не задан'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  disabled={!featureEnabled}
                                  onClick={() => updateOneCEditState(w.id, { enabled: !oneC.enabled, baseUrl: oneC.baseUrl || w.oneC?.baseUrl || '' })}
                                  className={`min-h-9 rounded-full px-3 text-[11px] font-bold disabled:opacity-40 ${
                                    oneC.enabled && featureEnabled ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-500'
                                  }`}
                                >
                                  {oneC.enabled && featureEnabled ? 'Включена' : 'Выключена'}
                                </button>
                              </div>
                              <div className="mt-3 grid gap-2">
                                <input
                                  value={oneC.baseUrl}
                                  onChange={(e) => updateOneCEditState(w.id, { baseUrl: e.target.value })}
                                  className="min-h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-sky-500"
                                  placeholder="URL API 1С"
                                />
                                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                                  <input
                                    value={oneC.token}
                                    onChange={(e) => updateOneCEditState(w.id, { token: e.target.value })}
                                    type="password"
                                    className="min-h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-sky-500"
                                    placeholder="Новый API токен, если нужно заменить"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateOneC(w)}
                                    className="min-h-9 rounded-xl bg-slate-950 px-3 text-[11px] font-bold text-white"
                                  >
                                    Сохранить 1С
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {w.usersCount} всего, {w.directorsCount} директор, {w.employeesCount} сотрудник
                        <div className="mt-3 max-w-xs space-y-2">
                          {usersList.filter((u) => u.companyId === w.id).map((u) => (
                            <div key={u.id} className="rounded-2xl border border-slate-100 bg-white/75 p-2.5">
                              {editingUserId === u.id ? (
                                <div className="space-y-2">
                                  <input
                                    value={editLogin}
                                    onChange={(e) => setEditLogin(e.target.value)}
                                    className="min-h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-sky-500"
                                    placeholder="Логин"
                                  />
                                  <div className="grid grid-cols-2 gap-2">
                                    <select value={editRole} onChange={(e) => setEditRole(e.target.value as 'director' | 'employee')} className="min-h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none focus:border-sky-500">
                                      <option value="employee">Сотрудник</option>
                                      <option value="director">Директор</option>
                                    </select>
                                    <input value={editPassword} onChange={(e) => setEditPassword(e.target.value)} type="password" placeholder="Новый пароль" className="min-h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none focus:border-sky-500" />
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {PERM_OPTIONS.map((perm) => (
                                      <button
                                        key={perm}
                                        type="button"
                                        onClick={() => togglePerm(perm)}
                                        className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-[0.06em] ${
                                          editPermissions.includes(perm) ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-500'
                                        }`}
                                      >
                                        {PERM_LABELS[perm] ?? perm}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="flex gap-2">
                                    <button type="button" onClick={() => handleUpdate(u.id)} className="rounded-full bg-slate-950 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-white">Сохранить</button>
                                    <button type="button" onClick={() => setEditingUserId(null)} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-600">Отмена</button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-bold text-slate-950">{u.login}</p>
                                    <p className="mt-0.5 text-[11px] text-slate-500">ID {u.id} · {u.role === 'director' ? 'Директор' : u.role === 'admin' ? 'Администратор' : 'Сотрудник'}</p>
                                  </div>
                                  <div className="flex shrink-0 gap-1">
                                    <button type="button" onClick={() => startEdit(u)} className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[9px] font-bold uppercase tracking-[0.08em] text-slate-600">Изм.</button>
                                    {user?.id !== u.id && (
                                      <button type="button" onClick={() => handleDelete(u.id, u.login)} className="rounded-full border border-rose-200 bg-rose-50 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.08em] text-rose-700">Удал.</button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                          {usersList.filter((u) => u.companyId === w.id).length === 0 && (
                            <p className="text-xs text-slate-400">Пользователей нет</p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {w.shelvesCount} стелл., {w.palletsCount} пал., {w.boxesCount} короб., {w.itemsCount} тов.
                      </td>
                      <td className="px-4 py-3 text-slate-600">{w.floorItemsCount} тов., {w.floorBoxesCount} короб.</td>
                      <td className="px-4 py-3 text-slate-600">{w.zonesCount}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDateTime(w.lastActivityAt)}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openWarehouseView(w.id)}
                          className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-sky-700 transition hover:bg-sky-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Смотреть
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCompany(w)}
                          className="rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-rose-700 transition hover:bg-rose-100"
                        >
                          Удалить
                        </button>
                      </td>
                    </tr>
                  ))}
                  {warehouses.length === 0 && (
                    <tr>
                      <td className="px-4 py-6 text-sm text-slate-500" colSpan={7}>Склады пока не загружены.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Активации десктоп-версии */}
          <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Десктоп</p>
                <h3 className="mt-1 text-lg font-black tracking-[-0.02em] text-slate-950">Активации приложения</h3>
              </div>
              <KeyRound className="h-5 w-5 text-sky-700" strokeWidth={1.75} />
            </div>
            <div className="mt-5 grid gap-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Всего ключей</p>
                  <p className="mt-2 text-2xl font-black tracking-[-0.04em] text-slate-950">{activationStats?.total ?? '—'}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Использовано</p>
                  <p className="mt-2 text-2xl font-black tracking-[-0.04em] text-emerald-600">{activationStats?.used ?? '—'}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Осталось</p>
                  <p className="mt-2 text-2xl font-black tracking-[-0.04em] text-slate-950">{activationStats?.unused ?? '—'}</p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Генерация ключей</p>
                <div className="mt-3 flex items-end gap-3">
                  <div className="flex-1">
                    <label className="mb-1 block text-xs text-slate-500">Количество</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={keysCount}
                      onChange={(e) => setKeysCount(Math.min(Math.max(Number(e.target.value) || 1, 1), 50))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-950 outline-none focus:border-sky-400"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={generateKeys}
                    disabled={generatingKeys}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-slate-950 px-5 text-xs font-black uppercase tracking-[0.12em] text-white transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    {generatingKeys ? '...' : <>
                      <KeyRound className="h-3.5 w-3.5" />
                      Сгенерировать
                    </>}
                  </button>
                </div>

                {generatedKeys.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2 text-xs font-bold text-slate-600">Сгенерированные ключи (нажмите для копирования):</p>
                    <div className="flex flex-wrap gap-2">
                      {generatedKeys.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => copyToClipboard(k)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-100 hover:shadow-sm"
                        >
                          <Copy className="h-3 w-3" />
                          {k}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {activationStats?.recentActivations && activationStats.recentActivations.length > 0 && (
                <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Последние активации</p>
                  <div className="mt-3 max-h-40 space-y-2 overflow-auto pr-1">
                    {activationStats.recentActivations.map((act) => (
                      <div key={act.key} className="flex items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/50 px-3 py-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-emerald-900">{act.key}</p>
                          <p className="text-[11px] text-emerald-600">{act.activated_by} · {act.activated_device}</p>
                        </div>
                        <p className="shrink-0 text-[11px] text-emerald-500">{formatDateTime(String(act.used_at ?? ''))}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Сервер</p>
                <h3 className="mt-1 text-lg font-black tracking-[-0.02em] text-slate-950">Uptime и база</h3>
              </div>
              <Activity className="h-5 w-5 text-sky-700" strokeWidth={1.75} />
            </div>
            <div className="mt-5 grid gap-3">
              <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                  <Clock className="h-4 w-4" /> Uptime
                </div>
                <p className="mt-2 text-2xl font-black tracking-[-0.04em] text-slate-950">{serverStatus ? formatDuration(serverStatus.uptimeSeconds) : '—'}</p>
                <p className="mt-1 text-xs text-slate-500">Старт: {formatDateTime(serverStatus?.startedAt)}</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                  <Database className="h-4 w-4" /> SQLite
                </div>
                <p className="mt-2 text-sm font-bold text-slate-950">
                  {formatBytes(serverStatus?.database.sizeBytes)} · integrity: {serverStatus?.database.integrity ?? '—'}
                </p>
                <p className="mt-1 text-xs text-slate-500">FK ошибок: {serverStatus?.database.foreignKeyErrors ?? '—'}</p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                  <HardDrive className="h-4 w-4" /> Бэкапы
                </div>
                <p className="mt-2 text-sm font-bold text-slate-950">
                  {serverStatus?.backups.latest?.name ?? 'нет файлов'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {serverStatus?.backups.count ?? 0} файлов · {formatBytes(serverStatus?.backups.totalSizeBytes)} · {formatDateTime(serverStatus?.backups.latest?.modifiedAt)}
                </p>
                <div className="mt-3 max-h-44 space-y-2 overflow-auto pr-1">
                  {backupFiles.slice(0, 6).map((file) => (
                    <div key={file.name} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">{file.name}</p>
                        <p className="text-[11px] text-slate-500">{formatBytes(file.sizeBytes)} · {formatDateTime(file.modifiedAt)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadBackup(file.name)}
                        disabled={downloadingBackup === file.name}
                        className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-[0.12em] text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        {downloadingBackup === file.name ? '...' : 'Скачать'}
                      </button>
                    </div>
                  ))}
                  {backupFiles.length === 0 && <p className="text-xs text-slate-500">Файлы бэкапов не найдены.</p>}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">Память</p>
                <p className="mt-2 text-sm font-bold text-slate-950">
                  RSS {formatBytes(serverStatus?.memory.rss)} · Heap {formatBytes(serverStatus?.memory.heapUsed)} / {formatBytes(serverStatus?.memory.heapTotal)}
                </p>
                <p className="mt-1 text-xs text-slate-500">{serverStatus?.nodeVersion ?? '—'} · PID {serverStatus?.pid ?? '—'}</p>
              </div>
            </div>
          </section>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Журнал действий</p>
                <h3 className="mt-1 text-lg font-black tracking-[-0.02em] text-slate-950">Последние операции</h3>
              </div>
              <Activity className="h-5 w-5 text-sky-700" strokeWidth={1.75} />
            </div>
            <div className="mt-5 max-h-[420px] space-y-3 overflow-auto pr-1">
              {actions.map((a) => (
                <article key={`${a.kind}-${a.id}`} className="rounded-2xl border border-slate-100 bg-white/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-950">{prettyAction(a.action)}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(a.created_at)}</p>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{a.target_name || a.target_id || a.target_type || '—'}</p>
                  <p className="mt-1 text-xs text-slate-500">{a.actor_login || 'system'} · {a.company_name || 'без склада'}</p>
                </article>
              ))}
              {actions.length === 0 && <p className="text-sm text-slate-500">Действий пока нет.</p>}
            </div>
          </section>

          <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Ошибки</p>
                <h3 className="mt-1 text-lg font-black tracking-[-0.02em] text-slate-950">Журнал проблем</h3>
              </div>
              <AlertTriangle className="h-5 w-5 text-amber-600" strokeWidth={1.75} />
            </div>
            <div className="mt-5 max-h-[420px] space-y-3 overflow-auto pr-1">
              {errorEvents.map((event) => (
                <article key={event.id} className="rounded-2xl border border-rose-100 bg-rose-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-rose-950">{event.message}</p>
                    <p className="text-xs text-rose-500">{formatDateTime(event.created_at)}</p>
                  </div>
                  <p className="mt-2 text-xs font-bold uppercase tracking-[0.14em] text-rose-700">{event.source}</p>
                  {event.details && <p className="mt-2 line-clamp-3 text-xs text-rose-800">{event.details}</p>}
                </article>
              ))}
              {errorEvents.length === 0 && <p className="text-sm text-slate-500">Ошибок в журнале нет.</p>}
            </div>
          </section>
        </div>

        <form onSubmit={handleCreateCompany} className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
          <div className="flex flex-col gap-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">Новая компания</p>
              <h3 className="mt-1 text-lg font-black tracking-[-0.02em] text-slate-950">Создать компанию, склад и директора</h3>
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Компания</span>
                <input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500"
                  placeholder="Название компании"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Профиль</span>
                <input
                  value={companyProfile}
                  onChange={(e) => setCompanyProfile(e.target.value)}
                  className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500"
                  placeholder="Металлургия, логистика..."
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Менеджер</span>
                <input
                  value={companyManager}
                  onChange={(e) => setCompanyManager(e.target.value)}
                  className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500"
                  placeholder="Кто ведёт компанию"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Описание</span>
              <textarea
                value={companyDescription}
                onChange={(e) => setCompanyDescription(e.target.value)}
                className="min-h-24 w-full resize-y rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-900 outline-none focus:border-sky-500"
                placeholder="Чем занимается компания, особенности склада, контактные заметки"
              />
            </label>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Интеграция 1С</p>
                  <p className="mt-1 text-sm text-slate-500">Опционально. Если включена, названия товаров подтягиваются по ID из 1С.</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const enabled = !companyOneCEnabled;
                    setCompanyFeatures((prev) => ({ ...prev, oneCIntegration: enabled }));
                    setCompanyOneCEnabled(enabled);
                  }}
                  className={`min-h-10 rounded-full px-4 text-xs font-bold ${
                    companyOneCEnabled ? 'bg-slate-950 text-white' : 'border border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  {companyOneCEnabled ? '1С включена' : '1С выключена'}
                </button>
              </div>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">URL API 1С</span>
                  <input
                    value={companyOneCBaseUrl}
                    onChange={(e) => setCompanyOneCBaseUrl(e.target.value)}
                    className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500"
                    placeholder="https://1c.example.ru/api/products"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">API токен</span>
                  <input
                    value={companyOneCToken}
                    onChange={(e) => setCompanyOneCToken(e.target.value)}
                    type="password"
                    className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500"
                    placeholder="Bearer token или чистый токен"
                  />
                </label>
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Функции склада</p>
                <button
                  type="button"
                  onClick={() => {
                    setCompanyFeatures(ALL_COMPANY_FEATURES);
                    setCompanyOneCEnabled(true);
                  }}
                  className="text-xs font-bold text-slate-400 hover:text-slate-900"
                >
                  Включить всё
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {FEATURE_OPTIONS.map((feature) => {
                  const enabled = companyFeatures[feature.id];
                  return (
                    <button
                      key={feature.id}
                      type="button"
                      onClick={() => toggleCompanyFeature(feature.id)}
                      className={`rounded-2xl border px-3 py-3 text-left transition ${
                        enabled
                          ? 'border-slate-950 bg-slate-950 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      <span className="block text-sm font-black">{feature.label}</span>
                      <span className={`mt-1 block text-[11px] leading-4 ${enabled ? 'text-white/65' : 'text-slate-400'}`}>
                        {feature.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
              <label className="block">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Логин директора</span>
                <input
                  value={companyDirectorLogin}
                  onChange={(e) => setCompanyDirectorLogin(e.target.value)}
                  className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500"
                  placeholder="email директора"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Пароль директора</span>
                <input
                  value={companyDirectorPassword}
                  onChange={(e) => setCompanyDirectorPassword(e.target.value)}
                  type="password"
                  className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500"
                  placeholder="от 6 символов"
                />
              </label>
              <button
                type="submit"
                disabled={creatingCompany}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-[0.15em] text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                Создать компанию
              </button>
            </div>
          </div>
        </form>

        <section className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
          <div className="flex flex-col gap-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-500">OpenClaw Telegram</p>
            <h3 className="text-lg font-black tracking-[-0.02em] text-slate-950">Боты агента для складов</h3>
            <p className="max-w-3xl text-sm leading-6 text-slate-500">
              Добавьте токен Telegram-бота от BotFather, выберите компанию и при необходимости ограничьте доступ списком chat id через запятую.
            </p>
          </div>

          <form onSubmit={handleCreateTelegramBot} className="mt-5 grid gap-4 lg:grid-cols-[1fr_1.4fr_1fr_1fr_auto] lg:items-end">
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Название</span>
              <input value={botName} onChange={(e) => setBotName(e.target.value)} className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500" placeholder="OpenClaw склад 1" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Token</span>
              <input value={botToken} onChange={(e) => setBotToken(e.target.value)} className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 font-mono text-sm text-slate-900 outline-none focus:border-sky-500" placeholder="123456:ABC..." />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Компания</span>
              <select value={botCompanyId} onChange={(e) => setBotCompanyId(e.target.value)} className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500">
                <option value="">Выберите</option>
                {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Chat IDs</span>
              <input value={botAllowedChatIds} onChange={(e) => setBotAllowedChatIds(e.target.value)} className="min-h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-sky-500" placeholder="опционально" />
            </label>
            <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-[0.15em] text-white transition hover:bg-slate-800">
              Добавить
            </button>
          </form>

          <div className="mt-5 grid gap-2">
            {telegramBots.map((bot) => (
              <div key={bot.id} className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white/75 p-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-slate-950">{bot.name}</p>
                    <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${bot.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {bot.enabled ? 'Включён' : 'Выключен'}
                    </span>
                    {bot.username && <span className="rounded-full bg-sky-50 px-2 py-1 text-[10px] font-bold text-sky-700">@{bot.username}</span>}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{bot.companyName || `Компания ${bot.companyId}`} · {bot.tokenMasked}</p>
                  {bot.allowedChatIds && <p className="mt-1 text-xs text-slate-400">chat ids: {bot.allowedChatIds}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleToggleTelegramBot(bot)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-700">
                    {bot.enabled ? 'Выключить' : 'Включить'}
                  </button>
                  <button type="button" onClick={() => handleDeleteTelegramBot(bot)} className="rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-rose-700">
                    Удалить
                  </button>
                </div>
              </div>
            ))}
            {telegramBots.length === 0 && <p className="text-sm text-slate-500">Дополнительные Telegram-боты OpenClaw пока не добавлены.</p>}
          </div>
        </section>

        {showCreateForm && (
          <form onSubmit={handleCreate} className="rounded-3xl border border-white/80 bg-white/90 p-5 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h3 className="text-lg font-black tracking-[-0.03em] text-slate-950">Новый пользователь</h3>
              <button type="button" onClick={() => setShowCreateForm(false)} className="text-sm font-medium text-slate-500 hover:text-slate-900">Скрыть</button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Логин</label>
                <input value={createLogin} onChange={(e) => setCreateLogin(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500" placeholder="email или логин" />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Пароль</label>
                <input value={createPassword} onChange={(e) => setCreatePassword(e.target.value)} type="password" className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500" />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Компания</label>
                <select value={createCompanyId} onChange={(e) => setCreateCompanyId(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500">
                  <option value="">Выберите компанию</option>
                  {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Роль</label>
                <select value={createRole} onChange={(e) => setCreateRole(e.target.value as 'director' | 'employee')} className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-sky-500">
                  <option value="employee">Сотрудник</option>
                  <option value="director">Директор</option>
                </select>
              </div>
            </div>
            <div className="mt-5">
              <p className="mb-2 text-[10px] font-medium uppercase tracking-[0.15em] text-slate-500">Права доступа</p>
              <div className="flex flex-wrap gap-2">
                {PERM_OPTIONS.map((perm) => (
                  <button
                    key={perm}
                    type="button"
                    onClick={() => toggleCreatePerm(perm)}
                    className={`rounded-full px-3 py-2 text-[10px] font-bold uppercase tracking-[0.08em] transition-colors ${
                      createPermissions.includes(perm)
                        ? 'bg-slate-950 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {PERM_LABELS[perm] ?? perm}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-full bg-slate-950 px-5 text-xs font-bold uppercase tracking-[0.15em] text-white">Создать</button>
              <button type="button" onClick={() => setShowCreateForm(false)} className="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold uppercase tracking-[0.15em] text-slate-700">Отмена</button>
            </div>
          </form>
        )}

        {users === null && !error && <p className="px-2 text-sm tracking-[0.15em] text-slate-500">Загрузка…</p>}
        {users && users.length === 0 && <p className="px-2 text-sm text-slate-500">Пользователей нет.</p>}

        {users && users.length > 0 && (
          <div className="overflow-hidden rounded-3xl border border-white/80 bg-white/90 shadow-[0_16px_50px_rgba(15,23,42,0.07)] backdrop-blur-md">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    {['ID', 'Логин', 'Роль', 'Компания', 'Права', 'Действия'].map((h) => (
                      <th key={h} className="px-4 py-4 text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-t border-slate-100">
                      {editingUserId === u.id ? (
                        <>
                          <td className="px-4 py-4 tabular-nums text-slate-700">{u.id}</td>
                          <td className="px-4 py-4">
                            <input value={editLogin} onChange={(e) => setEditLogin(e.target.value)} className="w-48 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-950 outline-none focus:border-sky-500" />
                          </td>
                          <td className="px-4 py-4">
                            <select value={editRole} onChange={(e) => setEditRole(e.target.value as 'director' | 'employee')} className="rounded-2xl border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 outline-none focus:border-sky-500">
                              <option value="employee">Сотрудник</option>
                              <option value="director">Директор</option>
                            </select>
                          </td>
                          <td className="px-4 py-4 text-slate-600">{u.companyName ?? '—'}</td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-2">
                              {PERM_OPTIONS.map((perm) => (
                                <button
                                  key={perm}
                                  type="button"
                                  onClick={() => togglePerm(perm)}
                                  className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.08em] transition-colors ${
                                    editPermissions.includes(perm)
                                      ? 'bg-slate-950 text-white'
                                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                  }`}
                                >
                                  {PERM_LABELS[perm] ?? perm}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-2">
                              <input value={editPassword} onChange={(e) => setEditPassword(e.target.value)} type="password" placeholder="Новый пароль" className="w-36 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-sky-500" />
                              <button type="button" onClick={() => handleUpdate(u.id)} className="rounded-full bg-slate-950 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-white">Сохранить</button>
                              <button type="button" onClick={() => setEditingUserId(null)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-700">Отмена</button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-4 tabular-nums text-slate-700">{u.id}</td>
                          <td className="px-4 py-4 font-medium text-slate-950">{u.login}</td>
                          <td className="px-4 py-4 text-slate-600">{u.role === 'director' ? 'Директор' : u.role === 'admin' ? 'Администратор' : 'Сотрудник'}</td>
                          <td className="px-4 py-4 text-slate-600">{u.companyName ?? '—'}</td>
                          <td className="px-4 py-4 text-slate-600">{u.permissions.length ? u.permissions.map((p) => PERM_LABELS[p] ?? p).join(', ') : '—'}</td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap gap-2">
                              <button type="button" onClick={() => startEdit(u)} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-700">Редактировать</button>
                              {user?.id !== u.id && (
                                <button type="button" onClick={() => handleDelete(u.id, u.login)} className="rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-rose-700">Удалить</button>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </PageShell>
  );
};

export default Admin;
