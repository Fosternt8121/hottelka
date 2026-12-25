import { create } from 'zustand';
import {
  EMPTY_SECRET,
  clearSession,
  createSecret,
  hasSecretBlob,
  removeSecretBlob,
  resealSecretWithPin,
  restoreFromSession,
  saveSecretBlob,
  saveSession,
  sealSecret,
  unlockSecret,
  type SecretData,
  type SecretSession,
} from '../logic/crypto';

interface SecretState {
  /** Задан ли PIN (есть ли зашифрованный секрет в localStorage). */
  hasPin: boolean;
  /** Открыт ли тайный режим прямо сейчас. */
  unlocked: boolean;
  session: SecretSession | null;
  data: SecretData;
  busy: boolean;
  error: string | null;
  /** Восстановление из sessionStorage уже пробовали. */
  ready: boolean;

  init: () => Promise<void>;
  setup: (pin: string) => Promise<boolean>;
  unlock: (pin: string) => Promise<boolean>;
  lock: () => void;
  toggleBought: (id: string) => Promise<void>;
  setBought: (id: string, bought: boolean) => Promise<void>;
  setNote: (id: string, note: string) => Promise<void>;
  forgetItem: (id: string) => Promise<void>;
  changePin: (newPin: string) => Promise<boolean>;
  reset: () => Promise<void>;
  clearError: () => void;
}

function validatePin(pin: string): string | null {
  if (!/^\d{4,6}$/.test(pin)) return 'PIN — от 4 до 6 цифр';
  return null;
}

export const useSecretStore = create<SecretState>()((set, get) => ({
  hasPin: false,
  unlocked: false,
  session: null,
  data: EMPTY_SECRET,
  busy: false,
  error: null,
  ready: false,

  init: async () => {
    if (get().ready) return;
    const hasPin = hasSecretBlob();
    if (!hasPin) {
      set({ hasPin: false, ready: true });
      return;
    }
    try {
      const restored = await restoreFromSession();
      if (restored) {
        set({
          hasPin: true,
          unlocked: true,
          session: restored.session,
          data: restored.data,
          ready: true,
        });
        return;
      }
    } catch {
      /* сессия не восстановилась — попросим PIN */
    }
    set({ hasPin: true, ready: true });
  },

  setup: async (pin) => {
    const invalid = validatePin(pin);
    if (invalid) {
      set({ error: invalid });
      return false;
    }
    set({ busy: true, error: null });
    try {
      const { blob, session, data } = await createSecret(pin);
      saveSecretBlob(blob);
      saveSession(session);
      set({ hasPin: true, unlocked: true, session, data, busy: false, error: null });
      return true;
    } catch {
      set({ busy: false, error: 'Не получилось создать PIN. Попробуй ещё раз.' });
      return false;
    }
  },

  unlock: async (pin) => {
    const invalid = validatePin(pin);
    if (invalid) {
      set({ error: 'Введи PIN из 4–6 цифр' });
      return false;
    }
    set({ busy: true, error: null });
    try {
      const result = await unlockSecret(pin);
      if (!result) {
        set({ busy: false, error: 'Неверный PIN' });
        return false;
      }
      saveSession(result.session);
      set({
        hasPin: true,
        unlocked: true,
        session: result.session,
        data: result.data,
        busy: false,
        error: null,
      });
      return true;
    } catch {
      set({ busy: false, error: 'Не удалось проверить PIN' });
      return false;
    }
  },

  lock: () => {
    clearSession();
    set({ unlocked: false, session: null, data: EMPTY_SECRET, error: null });
  },

  toggleBought: async (id) => {
    const { data } = get();
    const has = Boolean(data.bought[id]);
    await get().setBought(id, !has);
  },

  setBought: async (id, bought) => {
    const { data, session } = get();
    const nextBought = { ...data.bought };
    if (bought) nextBought[id] = Date.now();
    else delete nextBought[id];
    const nextData: SecretData = { ...data, bought: nextBought };
    set({ data: nextData });
    if (!session) return;
    try {
      saveSecretBlob(await sealSecret(session, nextData));
    } catch {
      /* не смогли сохранить — данные останутся в памяти до перезагрузки */
    }
  },

  setNote: async (id, note) => {
    const { data, session } = get();
    const nextNotes = { ...data.notes };
    const clean = note.trim().slice(0, 200);
    if (clean) nextNotes[id] = clean;
    else delete nextNotes[id];
    const nextData: SecretData = { ...data, notes: nextNotes };
    set({ data: nextData });
    if (!session) return;
    try {
      saveSecretBlob(await sealSecret(session, nextData));
    } catch {
      /* ignore */
    }
  },

  forgetItem: async (id) => {
    const { data, session } = get();
    if (!(id in data.bought) && !(id in data.notes)) return;
    const nextBought = { ...data.bought };
    const nextNotes = { ...data.notes };
    delete nextBought[id];
    delete nextNotes[id];
    const nextData: SecretData = { bought: nextBought, notes: nextNotes };
    set({ data: nextData });
    if (!session) return;
    try {
      saveSecretBlob(await sealSecret(session, nextData));
    } catch {
      /* ignore */
    }
  },

  changePin: async (newPin) => {
    const invalid = validatePin(newPin);
    if (invalid) {
      set({ error: invalid });
      return false;
    }
    const { data } = get();
    set({ busy: true, error: null });
    try {
      const { blob, session } = await resealSecretWithPin(newPin, data);
      saveSecretBlob(blob);
      saveSession(session);
      set({ session, busy: false, error: null });
      return true;
    } catch {
      set({ busy: false, error: 'Не удалось сменить PIN' });
      return false;
    }
  },

  reset: async () => {
    removeSecretBlob();
    clearSession();
    set({
      hasPin: false,
      unlocked: false,
      session: null,
      data: EMPTY_SECRET,
      error: null,
      busy: false,
    });
  },

  clearError: () => set({ error: null }),
}));
