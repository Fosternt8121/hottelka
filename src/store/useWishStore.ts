import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { HolidaySettings, SyncPayload, WishItem } from '../types';

export const WISH_STORAGE_KEY = 'hottelka-v1';

const DEFAULT_HOLIDAY: HolidaySettings = { kind: 'newyear', updatedAt: 0 };

const TOMBSTONE_TTL = 45 * 24 * 60 * 60 * 1000;

function uid(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch {
    /* ignore */
  }
  return `w_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function pruneTombstones(items: WishItem[]): WishItem[] {
  const now = Date.now();
  return items.filter((it) => !it.deletedAt || now - it.deletedAt < TOMBSTONE_TTL);
}

export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    // Убираем трекинг-метки, чтобы одна и та же ссылка не добавлялась дважды.
    const drop = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'targetUrl', 'size', 'from', 'share', 'yclid', 'gclid'];
    for (const key of drop) u.searchParams.delete(key);
    u.hash = '';
    return u.toString().replace(/\/$/, '').toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

interface WishState {
  items: WishItem[];
  holiday: HolidaySettings;
  ownerName: string;

  addItem: (data: Omit<WishItem, 'id' | 'createdAt' | 'updatedAt'>) => string;
  updateItem: (id: string, patch: Partial<Omit<WishItem, 'id' | 'createdAt'>>) => void;
  removeItem: (id: string) => void;
  setHoliday: (patch: Partial<Pick<HolidaySettings, 'kind' | 'customDate' | 'customTitle'>>) => void;
  setOwnerName: (name: string) => void;
  mergeRemote: (payload: SyncPayload) => void;
  clearAll: () => void;
}

export const useWishStore = create<WishState>()(
  persist(
    (set) => ({
      items: [],
      holiday: DEFAULT_HOLIDAY,
      ownerName: '',

      addItem: (data) => {
        const id = uid();
        const now = Date.now();
        set((state) => ({
          items: pruneTombstones([...state.items, { ...data, id, createdAt: now, updatedAt: now }]),
        }));
        return id;
      },

      updateItem: (id, patch) =>
        set((state) => ({
          items: state.items.map((it) =>
            it.id === id ? { ...it, ...patch, id: it.id, updatedAt: Date.now() } : it,
          ),
        })),

      removeItem: (id) =>
        set((state) => ({
          items: state.items.map((it) =>
            it.id === id && !it.deletedAt ? { ...it, deletedAt: Date.now(), updatedAt: Date.now() } : it,
          ),
        })),

      setHoliday: (patch) =>
        set((state) => ({
          holiday: { ...state.holiday, ...patch, updatedAt: Date.now() },
        })),

      setOwnerName: (ownerName) => set({ ownerName }),

      mergeRemote: (payload) =>
        set((state) => {
          const byId = new Map<string, WishItem>();
          for (const it of state.items) byId.set(it.id, it);
          let changed = false;
          for (const remote of payload.items ?? []) {
            if (!remote || typeof remote.id !== 'string') continue;
            const local = byId.get(remote.id);
            if (!local || (remote.updatedAt ?? 0) > (local.updatedAt ?? 0)) {
              byId.set(remote.id, remote);
              changed = true;
            }
          }
          const holiday =
            (payload.holiday?.updatedAt ?? 0) > (state.holiday.updatedAt ?? 0)
              ? payload.holiday
              : state.holiday;
          const holidayChanged = holiday !== state.holiday;
          if (!changed && !holidayChanged) return state;
          const nextItems = changed ? pruneTombstones([...byId.values()]) : state.items;
          return { items: nextItems, holiday };
        }),

      clearAll: () => {
        set({ items: [], holiday: DEFAULT_HOLIDAY, ownerName: '' });
        try {
          localStorage.removeItem(WISH_STORAGE_KEY);
        } catch {
          /* localStorage может быть недоступен */
        }
      },
    }),
    {
      name: WISH_STORAGE_KEY,
      version: 1,
      partialize: (state) => ({
        items: state.items,
        holiday: state.holiday,
        ownerName: state.ownerName,
      }),
    },
  ),
);

/** Активные (не удалённые) товары. */
export function selectActiveItems(state: WishState): WishItem[] {
  return state.items.filter((it) => !it.deletedAt);
}
