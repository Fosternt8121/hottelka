import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow,
  Heart,
  Lock,
  Search,
  X,
} from 'lucide-react';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { AddBar } from './components/AddBar';
import { WishGrid } from './components/WishGrid';
import { EmptyState } from './components/EmptyState';
import { EditModal } from './components/EditModal';
import { SettingsModal } from './components/SettingsModal';
import { SecretGate } from './components/SecretGate';
import { ConfirmModal } from './components/ConfirmModal';
import { Lightbox } from './components/Lightbox';
import { Snowfall } from './components/Snowfall';
import { ToastStack, type ToastItem } from './components/Toast';
import { Confetti } from './components/Confetti';
import { useWishStore, normalizeUrl } from './store/useWishStore';
import { useSecretStore } from './store/useSecretStore';
import { resolveHoliday } from './logic/date';
import { parseInput } from './logic/parse';
import { fetchProduct } from './logic/fetchProduct';
import { WishSync } from './logic/sync';
import type {
  ConnStatus,
  SecretFilter,
  ShopId,
  ShopInfo,
  SortMode,
  SyncPayload,
  WishItem,
} from './types';

export default function App() {
  /* ---------- Публичный список ---------- */
  const allItems = useWishStore((s) => s.items);
  const holidaySettings = useWishStore((s) => s.holiday);
  const ownerName = useWishStore((s) => s.ownerName);
  const addItem = useWishStore((s) => s.addItem);
  const updateItem = useWishStore((s) => s.updateItem);
  const removeItem = useWishStore((s) => s.removeItem);
  const mergeRemote = useWishStore((s) => s.mergeRemote);
  const clearAll = useWishStore((s) => s.clearAll);

  /* ---------- Тайный слой ---------- */
  const unlocked = useSecretStore((s) => s.unlocked);
  const bought = useSecretStore((s) => s.data.bought);
  const secretNotes = useSecretStore((s) => s.data.notes);
  const initSecret = useSecretStore((s) => s.init);
  const lockSecret = useSecretStore((s) => s.lock);
  const toggleBought = useSecretStore((s) => s.toggleBought);
  const setSecretNote = useSecretStore((s) => s.setNote);
  const forgetItem = useSecretStore((s) => s.forgetItem);
  const resetSecret = useSecretStore((s) => s.reset);

  const items = useMemo(() => allItems.filter((it) => !it.deletedAt), [allItems]);

  /* ---------- Время и праздник ---------- */
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const holiday = useMemo(() => resolveHoliday(holidaySettings, now), [holidaySettings, now]);

  /* ---------- Тайный слой: инициализация ---------- */
  useEffect(() => {
    void initSecret();
  }, [initSecret]);

  /* ---------- Тосты ---------- */
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(0);
  const pushToast = useCallback((text: string, tone: ToastItem['tone'] = 'ok') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  /* ---------- Синхронизация публичного списка ---------- */
  const [syncStatus, setSyncStatus] = useState<ConnStatus>('connecting');
  const syncRef = useRef<WishSync | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const holidayRef = useRef(holidaySettings);
  holidayRef.current = holidaySettings;
  const mergeRef = useRef(mergeRemote);
  mergeRef.current = mergeRemote;
  const clientId = useRef(`c_${Math.random().toString(36).slice(2, 10)}`).current;

  const sendState = useCallback(() => {
    const payload: SyncPayload = {
      items: itemsRef.current,
      holiday: holidayRef.current,
    };
    syncRef.current?.send({ type: 'state', from: clientId, payload });
  }, [clientId]);

  useEffect(() => {
    let sync: WishSync | null = null;
    try {
      sync = new WishSync({
        onStatus: (s) => setSyncStatus(s),
        onPeerFound: () => sendState(),
        onMessage: (msg) => {
          if (msg.type === 'state') mergeRef.current(msg.payload);
          else sendState();
        },
      });
      syncRef.current = sync;
    } catch {
      setSyncStatus('offline');
    }
    return () => {
      sync?.close();
      syncRef.current = null;
    };
  }, [sendState]);

  useEffect(() => {
    const t = window.setTimeout(sendState, 500);
    return () => window.clearTimeout(t);
  }, [items, holidaySettings, sendState]);

  /* ---------- Добавление ---------- */
  const [addValue, setAddValue] = useState('');
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [confetti, setConfetti] = useState(0);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WishItem | null>(null);

  // PWA Share Target: «Поделиться» из маркетплейса на Android
  const shareHandled = useRef(false);
  useEffect(() => {
    if (shareHandled.current) return;
    shareHandled.current = true;
    const params = new URLSearchParams(window.location.search);
    const text = params.get('text') ?? '';
    const url = params.get('url') ?? '';
    const title = params.get('title') ?? '';
    if (text || url) {
      const raw = [title, text, url].filter(Boolean).join(' ').trim();
      if (raw) setAddValue(raw);
      window.history.replaceState({}, '', window.location.pathname + window.location.hash);
    }
  }, []);

  const handleAdd = useCallback(
    async (raw: string) => {
      const parsed = parseInput(raw);
      if (!parsed.url) {
        setAddError('Не вижу ссылку. Вставь адрес товара — например, с Wildberries или Ozon.');
        return;
      }
      const norm = normalizeUrl(parsed.url);
      const existing = itemsRef.current.find((it) => it.url && normalizeUrl(it.url) === norm);
      if (existing) {
        setAddError('Этот товар уже есть в списке ✨');
        return;
      }

      setAddBusy(true);
      setAddError(null);
      try {
        const res = await fetchProduct(parsed.url, parsed.text);
        const id = addItem({
          url: parsed.url,
          title: res.title?.trim() || 'Товар без названия',
          price: res.price,
          oldPrice: res.oldPrice,
          image: res.image,
          description: res.description,
          shop: res.shop,
          rating: res.rating,
          reviews: res.reviews,
          source: res.found ? 'auto' : 'manual',
        });

        setAddValue('');
        setConfetti((c) => c + 1);
        try {
          navigator.vibrate?.(12);
        } catch {
          /* ignore */
        }

        if (res.found) {
          pushToast(
            res.price != null
              ? 'Добавлено в список желаний'
              : 'Добавлено — цену можно указать вручную',
            'ok',
          );
        } else {
          pushToast('Карточка добавлена — проверь детали', 'info');
          setEditId(id);
        }
      } catch {
        setAddError('Не получилось разобрать ссылку. Попробуй ещё раз или заполни карточку вручную.');
      } finally {
        setAddBusy(false);
      }
    },
    [addItem, pushToast],
  );

  /* ---------- Редактирование и удаление ---------- */
  const editItem = editId ? allItems.find((it) => it.id === editId && !it.deletedAt) ?? null : null;

  const handleEditSave = (patch: Partial<WishItem>, secretNote?: string) => {
    if (!editId) return;
    updateItem(editId, patch);
    if (unlocked && secretNote !== undefined) void setSecretNote(editId, secretNote);
    setEditId(null);
    pushToast('Сохранено', 'ok');
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    removeItem(deleteTarget.id);
    void forgetItem(deleteTarget.id);
    setDeleteTarget(null);
    setEditId(null);
    pushToast('Удалено из списка', 'info');
  };

  /* ---------- Тайный режим ---------- */
  const [secretGate, setSecretGate] = useState<'setup' | 'enter' | null>(null);

  const handleSecret = useCallback(() => {
    const st = useSecretStore.getState();
    if (!st.ready || st.unlocked) return;
    setSecretGate(st.hasPin ? 'enter' : 'setup');
  }, []);

  // Скрытый вход по ссылке: …/#secret (можно сохранить в закладки и открывать в один тап).
  useEffect(() => {
    const tryOpen = (tries: number) => {
      if (window.location.hash !== '#secret') return;
      if (useSecretStore.getState().ready) {
        window.history.replaceState({}, '', window.location.pathname + window.location.search);
        handleSecret();
      } else if (tries > 0) {
        window.setTimeout(() => tryOpen(tries - 1), 80);
      }
    };
    const onHash = () => tryOpen(25);
    onHash();
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [handleSecret]);

  const handleLock = useCallback(() => {
    lockSecret();
    pushToast('Тайный режим закрыт', 'info');
  }, [lockSecret, pushToast]);

  const handleToggleBought = useCallback(
    async (id: string) => {
      const wasBought = Boolean(useSecretStore.getState().data.bought[id]);
      await toggleBought(id);
      try {
        navigator.vibrate?.(10);
      } catch {
        /* ignore */
      }
      if (!wasBought) {
        setConfetti((c) => c + 1);
        pushToast('Отмечено как купленное 🎁', 'ok');
      }
    },
    [toggleBought, pushToast],
  );

  const handleResetAll = () => {
    clearAll();
    void resetSecret();
    pushToast('Все данные удалены', 'info');
  };

  const handleImport = (payload: SyncPayload) => {
    mergeRemote(payload);
  };

  /* ---------- Установка PWA ---------- */
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const handleInstall = async () => {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === 'accepted') pushToast('Приложение установлено ✨', 'ok');
    } catch {
      /* ignore */
    }
    setInstallEvent(null);
  };

  /* ---------- Фильтры и сортировка ---------- */
  const [query, setQuery] = useState('');
  const [shopFilter, setShopFilter] = useState<ShopId | 'all'>('all');
  const [sort, setSort] = useState<SortMode>('new');
  const [secretFilter, setSecretFilter] = useState<SecretFilter>('all');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);

  useEffect(() => {
    if (!unlocked) setSecretFilter('all');
  }, [unlocked]);

  const shops = useMemo(() => {
    const map = new Map<ShopId, ShopInfo>();
    for (const it of items) map.set(it.shop.id, it.shop);
    return [...map.values()];
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((it) => {
      if (q) {
        const hay = `${it.title} ${it.description ?? ''} ${it.note ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (shopFilter !== 'all' && it.shop.id !== shopFilter) return false;
      if (unlocked) {
        const isBought = Boolean(bought[it.id]);
        if (secretFilter === 'bought' && !isBought) return false;
        if (secretFilter === 'unbought' && isBought) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sort) {
      case 'price-asc':
        sorted.sort((a, b) => (a.price ?? Number.POSITIVE_INFINITY) - (b.price ?? Number.POSITIVE_INFINITY));
        break;
      case 'price-desc':
        sorted.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
        break;
      case 'title':
        sorted.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
        break;
      default:
        sorted.sort((a, b) => b.createdAt - a.createdAt);
    }
    return sorted;
  }, [items, query, shopFilter, sort, unlocked, bought, secretFilter]);

  const resetFilters = () => {
    setQuery('');
    setShopFilter('all');
    setSecretFilter('all');
  };

  /* ---------- Статистика ---------- */
  const totalPrice = useMemo(() => items.reduce((sum, it) => sum + (it.price ?? 0), 0), [items]);
  const boughtCount = useMemo(
    () => (unlocked ? items.filter((it) => bought[it.id]).length : 0),
    [items, bought, unlocked],
  );
  const boughtSum = useMemo(
    () =>
      unlocked
        ? items.reduce((sum, it) => (bought[it.id] ? sum + (it.price ?? 0) : sum), 0)
        : 0,
    [items, bought, unlocked],
  );

  /* ---------- Секретный вход с футера (5 тапов) ---------- */
  const footerTaps = useRef({ count: 0, last: 0 });
  const handleFooterTap = () => {
    const ts = Date.now();
    if (ts - footerTaps.current.last > 2200) footerTaps.current.count = 0;
    footerTaps.current.count += 1;
    footerTaps.current.last = ts;
    if (footerTaps.current.count >= 5) {
      footerTaps.current.count = 0;
      handleSecret();
    }
  };

  return (
    <>
      <div className="app-bg" aria-hidden="true" />
      <Snowfall />
      <Confetti burst={confetti} />

      <div className="app">
        <Header
          holiday={holiday}
          syncStatus={syncStatus}
          unlocked={unlocked}
          onSecret={handleSecret}
          onOpenSettings={() => setSettingsOpen(true)}
          onLock={handleLock}
        />

        <main className="layout">
          <Hero
            holiday={holiday}
            now={now}
            itemsCount={items.length}
            totalPrice={totalPrice}
            unlocked={unlocked}
            boughtCount={boughtCount}
            boughtSum={boughtSum}
            ownerName={ownerName}
          />

          <AddBar
            value={addValue}
            onChange={setAddValue}
            busy={addBusy}
            error={addError}
            onSubmit={handleAdd}
            onClearError={() => setAddError(null)}
          />

          {items.length > 0 && (
            <section className="toolbar card" aria-label="Поиск и фильтры">
              <div className="toolbar__row">
                <div className="search">
                  <Search size={17} className="search__icon" />
                  <input
                    className="search__input"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Поиск по списку"
                    aria-label="Поиск по списку"
                  />
                  {query && (
                    <button
                      type="button"
                      className="search__clear"
                      onClick={() => setQuery('')}
                      aria-label="Очистить поиск"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                <div className="sort">
                  <ArrowDownWideNarrow size={16} />
                  <select
                    className="sort__select"
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortMode)}
                    aria-label="Сортировка"
                  >
                    <option value="new">Сначала новые</option>
                    <option value="price-asc">Цена: по возрастанию</option>
                    <option value="price-desc">Цена: по убыванию</option>
                    <option value="title">По названию</option>
                  </select>
                </div>
              </div>

              <div className="toolbar__chips">
                <button
                  type="button"
                  className={`chip ${shopFilter === 'all' ? 'is-active' : ''}`}
                  onClick={() => setShopFilter('all')}
                >
                  Все магазины
                </button>
                {shops.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`chip ${shopFilter === s.id ? 'is-active' : ''}`}
                    onClick={() => setShopFilter(s.id)}
                  >
                    <span className="chip__dot" style={{ background: s.color }} />
                    {s.name}
                  </button>
                ))}
              </div>

              {unlocked && (
                <div className="toolbar__chips toolbar__chips--secret">
                  {(
                    [
                      ['all', 'Все'],
                      ['unbought', 'Ещё не куплено'],
                      ['bought', 'Куплено'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      className={`chip chip--secret ${secretFilter === value ? 'is-active' : ''}`}
                      onClick={() => setSecretFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                  <span className="toolbar__secret-hint">
                    <Lock size={12} />
                    видно только тебе
                  </span>
                </div>
              )}
            </section>
          )}

          {items.length === 0 ? (
            <EmptyState />
          ) : filtered.length === 0 ? (
            <EmptyState filtered onReset={resetFilters} />
          ) : (
            <WishGrid
              items={filtered}
              unlocked={unlocked}
              bought={bought}
              notes={secretNotes}
              onToggleBought={handleToggleBought}
              onEdit={(item) => setEditId(item.id)}
              onDelete={(item) => setDeleteTarget(item)}
              onOpenPhoto={setLightbox}
            />
          )}
        </main>

        <footer className="footer" onClick={handleFooterTap}>
          <span className="footer__heart" aria-hidden="true">
            <Heart size={13} fill="currentColor" />
          </span>
          Хотелка · список желаний · сделано с любовью
        </footer>
      </div>

      {editItem && (
        <EditModal
          key={editItem.id}
          item={editItem}
          unlocked={unlocked}
          secretNote={secretNotes[editItem.id] ?? ''}
          onClose={() => setEditId(null)}
          onSave={handleEditSave}
          onDelete={() => setDeleteTarget(editItem)}
          onToast={pushToast}
        />
      )}

      {deleteTarget && (
        <ConfirmModal
          title="Удалить желание?"
          text={`«${deleteTarget.title}» исчезнет из списка на всех устройствах.`}
          confirmLabel="Удалить"
          onConfirm={confirmDelete}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      {secretGate && (
        <SecretGate
          mode={secretGate}
          onClose={() => setSecretGate(null)}
          onSuccess={() => {
            setSecretGate(null);
            pushToast('Тайный режим включён 🔒', 'ok');
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          syncStatus={syncStatus}
          onClose={() => setSettingsOpen(false)}
          onImport={handleImport}
          onToast={pushToast}
          installEvent={installEvent}
          onInstall={handleInstall}
          onResetAll={handleResetAll}
        />
      )}

      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}

      <ToastStack toasts={toasts} />
    </>
  );
}
