import { useEffect } from 'react';
import {
  useVirtualCompanyStore,
  type PaperclipLiveSnapshot,
} from '@/store/virtualCompanyStore';

const POLL_MS = 4000;

const DISABLED_SNAP: PaperclipLiveSnapshot = {
  enabled: false,
  connected: false,
  companyId: null,
  uiUrl: '',
  agents: [],
  stats: { staff: 0, busy: 0, tasks: 0 },
};

/**
 * Синхронизация виртуальной компании с Paperclip (опрос /api/integrations/paperclip/live).
 * 3D-сцена и патруль включаются при подключённом API без кнопки «Симуляция».
 */
export function usePaperclipVirtualCompanySync(token: string | null) {
  useEffect(() => {
    if (!token) {
      useVirtualCompanyStore.getState().applyPaperclipConfig({ enabled: false, uiUrl: '' });
      useVirtualCompanyStore.getState().applyPaperclipLive(DISABLED_SNAP);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const pullConfig = async () => {
      try {
        const res = await fetch('/api/integrations/paperclip/config', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const cfg = (await res.json()) as { enabled?: boolean; uiUrl?: string };
        if (cancelled) return;
        useVirtualCompanyStore.getState().applyPaperclipConfig({
          enabled: Boolean(cfg.enabled),
          uiUrl: typeof cfg.uiUrl === 'string' ? cfg.uiUrl : '',
        });
      } catch {
        /* игнор — live-опрос всё равно идёт */
      }
    };

    const pull = async () => {
      await pullConfig();
      if (cancelled) return;
      try {
        const res = await fetch('/api/integrations/paperclip/live', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const store = useVirtualCompanyStore.getState();

        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          const msg = errBody.error || `HTTP ${res.status}`;
          if (cancelled) return;
          if (store.paperclipFeatureEnabled) {
            store.applyPaperclipLive({
              enabled: true,
              connected: false,
              companyId: null,
              uiUrl: store.paperclipConfigUiUrl || '',
              agents: [],
              stats: { staff: 0, busy: 0, tasks: 0 },
              error: msg,
            });
          }
          return;
        }

        const snap = (await res.json()) as PaperclipLiveSnapshot;
        if (cancelled) return;

        if (!snap.enabled) {
          store.applyPaperclipLive(DISABLED_SNAP);
          if (useVirtualCompanyStore.getState().workers.length === 0) {
            useVirtualCompanyStore.getState().seedDemoWorkers();
          }
          return;
        }

        if (store.dataSource === 'demo') {
          useVirtualCompanyStore.getState().switchToPaperclipOnlyLayout(snap.uiUrl || null);
        }

        useVirtualCompanyStore.getState().applyPaperclipLive(snap);
      } catch (e) {
        console.error('Paperclip: синхронизация', e);
      }
    };

    void pull();
    timer = setInterval(pull, POLL_MS);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [token]);
}
