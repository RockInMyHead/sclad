import { create } from 'zustand';
import { useWarehouseStore } from '@/store/warehouseStore';
import { buildPatrolWaypoints, initialPatrolLeg } from '@/utils/virtualWorkerPatrol';
import { pickThoughtLine } from '@/utils/virtualWorkerThoughts';

export type VRole = 'ceo' | 'manager' | 'forklift' | 'picker' | 'packer' | 'loader';

export interface VWorker {
  id: string;
  name: string;
  role: VRole;
  avatar: string;
  status: 'idle' | 'working' | 'moving';
  currentTask: VTask | null;
  position: [number, number];
  targetPosition: [number, number] | null;
  speed: number;
  color: string;
  /** Данные с сервера Paperclip — без случайных «складских» задач в tick */
  external?: boolean;
  /** Индекс точки патруля по складу (стеллажи / зоны) */
  patrolLeg?: number;
  /** Текущая «мысль» для 3D-пузыря */
  thoughtLine?: string;
  /** Когда сменить фразу (ms epoch) */
  thoughtExpiresAt?: number;
  /** Строка из лога run Paperclip (opencode) — не подменять шаблонами */
  paperclipLiveThought?: string;
}

export interface VTask {
  id: string;
  title: string;
  description: string;
  assigneeId: string;
  status: 'pending' | 'in_progress' | 'done';
  targetShelfId?: string;
  createdAt: number;
}

/** Ответ GET /api/integrations/paperclip/live */
export interface PaperclipLiveSnapshot {
  enabled: boolean;
  connected: boolean;
  companyId: string | null;
  companyName?: string;
  uiUrl: string;
  agents: VWorker[];
  stats: { staff: number; busy: number; tasks: number };
  error?: string;
}

/** Ответ GET /api/integrations/paperclip/config — не зависит от доступности Paperclip API */
export interface PaperclipConfigSnapshot {
  enabled: boolean;
  uiUrl: string;
}

export const ROLE_LABELS: Record<VRole, string> = {
  ceo: 'Генеральный директор',
  manager: 'Менеджер',
  forklift: 'Водитель погрузчика',
  picker: 'Комплектовщик',
  packer: 'Упаковщик',
  loader: 'Грузчик',
};

export const ROLE_COLORS: Record<VRole, string> = {
  ceo: '#DC9F85',
  manager: '#eab308',
  forklift: '#f97316',
  picker: '#3b82f6',
  packer: '#22c55e',
  loader: '#a855f7',
};

const WORKER_NAMES: { name: string; role: VRole }[] = [
  { name: 'Алексей Иванов', role: 'ceo' },
  { name: 'Мария Соколова', role: 'manager' },
  { name: 'Дмитрий Козлов', role: 'forklift' },
  { name: 'Елена Петрова', role: 'picker' },
  { name: 'Сергей Новиков', role: 'picker' },
  { name: 'Анна Морозова', role: 'packer' },
  { name: 'Иван Волков', role: 'loader' },
  { name: 'Ольга Лебедева', role: 'loader' },
];

const TASK_TEMPLATES: Omit<VTask, 'id' | 'assigneeId' | 'status' | 'createdAt'>[] = [
  { title: 'Разгрузка фуры', description: 'Принять 24 палеты со входа' },
  { title: 'Инвентаризация ряд 3', description: 'Пересчёт товаров на стеллажах ряда 3' },
  { title: 'Перемещение палет', description: 'Переместить 4 палеты с зоны хранения на отгрузку' },
  { title: 'Комплектация заказа #417', description: 'Собрать 12 позиций для отправки' },
  { title: 'Упаковка партии', description: 'Стретч-плёнка, маркировка, 8 коробок' },
  { title: 'Размещение на стеллаж', description: 'Разместить новый товар на свободные ячейки' },
  { title: 'Контроль зоны погрузки', description: 'Проверить свободные доки и очередь машин' },
  { title: 'Обход склада', description: 'Визуальный контроль порядка и безопасности' },
];

let _nextId = 1;
function genId() {
  return `vw-${_nextId++}`;
}
function genTaskId() {
  return `vt-${_nextId++}`;
}

function randomPos(): [number, number] {
  return [Math.random() * 30 - 15, Math.random() * 30 - 15];
}

function createInitialWorkers(): VWorker[] {
  return WORKER_NAMES.map((w) => {
    const id = genId();
    const worker: VWorker = {
      id,
      name: w.name,
      role: w.role,
      avatar: w.name
        .split(' ')
        .map((n) => n[0])
        .join(''),
      status: 'idle' as const,
      currentTask: null,
      position: randomPos(),
      targetPosition: null,
      speed: 1.2 + Math.random() * 0.8,
      color: ROLE_COLORS[w.role],
      patrolLeg: 0,
      thoughtExpiresAt: 0,
    };
    worker.thoughtLine = pickThoughtLine(worker);
    worker.thoughtExpiresAt = Date.now() + 2500;
    return worker;
  });
}

function paperclipThoughtFallback(w: VWorker): string {
  const t = w.currentTask?.title?.trim();
  if (t) return `Выполняю: ${t}`;
  return 'Ожидание событий из run Paperclip…';
}

function mergePaperclipWorkers(prev: VWorker[], incoming: VWorker[]): VWorker[] {
  const prevById = new Map(prev.map((w) => [w.id, w]));
  return incoming.map((a) => {
    const p = prevById.get(a.id);
    const live = (a as { liveThought?: string | null }).liveThought;
    const hasLive = Boolean(live && String(live).trim());
    const merged: VWorker = {
      ...a,
      external: true,
      position: p?.position ?? a.position,
      targetPosition: p?.targetPosition ?? null,
      speed: p?.speed ?? a.speed,
      patrolLeg: p?.patrolLeg,
      paperclipLiveThought: hasLive ? String(live).trim() : undefined,
      thoughtLine: hasLive ? String(live).trim() : paperclipThoughtFallback({ ...a, external: true }),
      thoughtExpiresAt: p?.thoughtExpiresAt,
    };
    return merged;
  });
}

interface VCompanyState {
  workers: VWorker[];
  tasks: VTask[];
  selectedWorkerId: string | null;
  simulationRunning: boolean;
  dataSource: 'demo' | 'paperclip';
  paperclipConnected: boolean;
  paperclipError: string | null;
  /** URL из live-снимка (приоритет для iframe) */
  paperclipUiUrl: string | null;
  paperclipCompanyName: string | null;
  /** В server/.env задан PAPERCLIP_API_URL — вкладка Paperclip показывается даже если live недоступен */
  paperclipFeatureEnabled: boolean;
  /** URL UI из /config (стабильный fallback для iframe) */
  paperclipConfigUiUrl: string | null;
  selectWorker: (id: string | null) => void;
  startSimulation: () => void;
  stopSimulation: () => void;
  tick: (dt: number) => void;
  applyPaperclipLive: (snap: PaperclipLiveSnapshot) => void;
  applyPaperclipConfig: (cfg: PaperclipConfigSnapshot) => void;
  /** 8 демо-сотрудников — только если Paperclip не задан на сервере */
  seedDemoWorkers: () => void;
  /** Режим «только Paperclip»: пустой пол до прихода агентов с API */
  switchToPaperclipOnlyLayout: (uiUrl: string | null) => void;
}

export const useVirtualCompanyStore = create<VCompanyState>((set, get) => ({
  workers: [],
  tasks: [],
  selectedWorkerId: null,
  simulationRunning: false,
  dataSource: 'demo',
  paperclipConnected: false,
  paperclipError: null,
  paperclipUiUrl: null,
  paperclipCompanyName: null,
  paperclipFeatureEnabled: false,
  paperclipConfigUiUrl: null,

  selectWorker: (id) => set({ selectedWorkerId: id }),

  startSimulation: () => set({ simulationRunning: true }),

  stopSimulation: () => set({ simulationRunning: false }),

  seedDemoWorkers: () =>
    set((state) => ({
      workers: createInitialWorkers(),
      tasks: [],
      selectedWorkerId: null,
      dataSource: 'demo',
      paperclipConnected: false,
      paperclipError: null,
      paperclipUiUrl: null,
      paperclipCompanyName: null,
      paperclipFeatureEnabled: state.paperclipFeatureEnabled,
      paperclipConfigUiUrl: state.paperclipConfigUiUrl,
    })),

  applyPaperclipConfig: (cfg) =>
    set({
      paperclipFeatureEnabled: Boolean(cfg.enabled),
      paperclipConfigUiUrl:
        cfg.enabled && typeof cfg.uiUrl === 'string' && cfg.uiUrl.trim() ? cfg.uiUrl.trim() : null,
    }),

  switchToPaperclipOnlyLayout: (uiUrl) =>
    set({
      workers: [],
      tasks: [],
      selectedWorkerId: null,
      simulationRunning: false,
      dataSource: 'paperclip',
      paperclipConnected: false,
      paperclipError: null,
      paperclipUiUrl: uiUrl,
      paperclipCompanyName: null,
    }),

  applyPaperclipLive: (snap) =>
    set((state) => {
      if (!snap.enabled) {
        if (state.dataSource !== 'paperclip') {
          return {
            paperclipConnected: false,
            paperclipError: null,
            paperclipUiUrl: null,
            paperclipCompanyName: null,
          };
        }
        return {
          workers: createInitialWorkers(),
          tasks: [],
          selectedWorkerId: null,
          simulationRunning: false,
          dataSource: 'demo',
          paperclipConnected: false,
          paperclipError: null,
          paperclipUiUrl: null,
          paperclipCompanyName: null,
        };
      }

      const baseMeta = {
        paperclipUiUrl: snap.uiUrl || null,
        paperclipCompanyName: snap.companyName ?? null,
      };

      if (!snap.connected) {
        return {
          paperclipConnected: false,
          paperclipError: snap.error ?? null,
          dataSource: 'paperclip',
          workers: [],
          tasks: [],
          selectedWorkerId: null,
          simulationRunning: false,
          ...baseMeta,
        };
      }

      const workers = mergePaperclipWorkers(state.workers, snap.agents);

      return {
        workers,
        dataSource: 'paperclip',
        paperclipConnected: true,
        paperclipError: null,
        ...baseMeta,
      };
    }),

  tick: (dt) => {
    const { workers, simulationRunning, dataSource, paperclipConnected } = get();
    /** Демо-режим: только по кнопке «Симуляция». Paperclip: всегда при живом API — без «симуляции». */
    const livePaperclip = dataSource === 'paperclip' && paperclipConnected;
    if (!simulationRunning && !livePaperclip) return;

    const { shelves, floorZones } = useWarehouseStore.getState();
    const waypoints = buildPatrolWaypoints(shelves, floorZones);
    const nWp = waypoints.length;

    const updatedWorkers = workers.map((w) => {
      const updated = { ...w };
      const now = Date.now();

      if (updated.external) {
        updated.thoughtLine = updated.paperclipLiveThought ?? paperclipThoughtFallback(updated);
      } else if (!updated.paperclipLiveThought) {
        if (!updated.thoughtExpiresAt || now > updated.thoughtExpiresAt) {
          updated.thoughtLine = pickThoughtLine(updated);
          updated.thoughtExpiresAt = now + 2600 + Math.random() * 1400;
        }
      } else {
        updated.thoughtLine = updated.paperclipLiveThought;
      }

      let leg = updated.patrolLeg ?? initialPatrolLeg(updated.id, nWp);
      const wpAt = (): [number, number] => waypoints[leg % nWp];

      if (!updated.external) {
        if (!updated.currentTask && Math.random() < 0.008) {
          const tmpl = TASK_TEMPLATES[Math.floor(Math.random() * TASK_TEMPLATES.length)];
          const task: VTask = {
            ...tmpl,
            id: genTaskId(),
            assigneeId: w.id,
            status: 'in_progress',
            createdAt: Date.now(),
          };
          updated.currentTask = task;
          updated.status = 'moving';
          updated.targetPosition = wpAt();
          updated.patrolLeg = leg;
        }
      } else if (
        !updated.targetPosition &&
        updated.external &&
        updated.currentTask &&
        updated.status === 'working' &&
        Math.random() < 0.004
      ) {
        /* Патруль по стеллажам/зонам во время задачи Paperclip */
        updated.targetPosition = wpAt();
        updated.status = 'moving';
        updated.patrolLeg = leg;
      } else if (!updated.targetPosition && updated.external && !(updated.currentTask && updated.status === 'working') && Math.random() < 0.008) {
        updated.targetPosition = wpAt();
        updated.status = 'moving';
        updated.patrolLeg = leg;
      }

      if (updated.targetPosition) {
        const dx = updated.targetPosition[0] - updated.position[0];
        const dz = updated.targetPosition[1] - updated.position[1];
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 0.15) {
          updated.position = [...updated.targetPosition];
          updated.targetPosition = null;
          leg = (leg + 1) % nWp;
          updated.patrolLeg = leg;
          if (updated.external) {
            updated.status = updated.currentTask ? 'working' : 'idle';
          } else if (updated.currentTask) {
            if (updated.status === 'moving') {
              updated.status = 'working';
            } else if (Math.random() < 0.02) {
              updated.currentTask = { ...updated.currentTask, status: 'done' };
              updated.status = 'idle';
              updated.currentTask = null;
            }
          } else {
            updated.status = 'idle';
          }
        } else {
          const step = updated.speed * dt;
          updated.position = [
            updated.position[0] + (dx / dist) * Math.min(step, dist),
            updated.position[1] + (dz / dist) * Math.min(step, dist),
          ];
        }
      } else if (!updated.external) {
        if (updated.status === 'working' && Math.random() < 0.012) {
          updated.targetPosition = wpAt();
          updated.patrolLeg = leg;
          updated.status = 'moving';
        } else if (updated.status === 'working' && Math.random() < 0.004) {
          updated.currentTask = null;
          updated.status = 'idle';
        } else if (updated.status === 'idle' && Math.random() < 0.006) {
          updated.targetPosition = wpAt();
          updated.patrolLeg = leg;
          updated.status = 'moving';
        }
      }

      return updated;
    });

    set({ workers: updatedWorkers });
  },
}));
