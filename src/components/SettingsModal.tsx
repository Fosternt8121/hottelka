import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Download,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { ConnStatus, SyncPayload } from '../types';
import { useWishStore } from '../store/useWishStore';
import { useSecretStore } from '../store/useSecretStore';
import {
  HOLIDAY_OPTIONS,
  daysWord,
  fromDateInputToMonthDay,
  resolveHoliday,
  toDateInputValue,
} from '../logic/date';
import { decodeShareCode, encodeShareCode } from '../logic/sync';

interface SettingsModalProps {
  syncStatus: ConnStatus;
  onClose: () => void;
  onImport: (payload: SyncPayload) => void;
  onToast: (text: string, tone?: 'ok' | 'info' | 'error') => void;
  installEvent: BeforeInstallPromptEvent | null;
  onInstall: () => void;
  onResetAll: () => void;
}

const SYNC_TEXT: Record<ConnStatus, string> = {
  connecting: 'Ищу второе устройство…',
  online: 'На связи — список общий',
  offline: 'Второе устройство пока не в сети',
};

export function SettingsModal({
  syncStatus,
  onClose,
  onImport,
  onToast,
  installEvent,
  onInstall,
  onResetAll,
}: SettingsModalProps) {
  const holiday = useWishStore((s) => s.holiday);
  const ownerName = useWishStore((s) => s.ownerName);
  const items = useWishStore((s) => s.items);
  const setHoliday = useWishStore((s) => s.setHoliday);
  const setOwnerName = useWishStore((s) => s.setOwnerName);

  const unlocked = useSecretStore((s) => s.unlocked);
  const changePin = useSecretStore((s) => s.changePin);
  const resetSecret = useSecretStore((s) => s.reset);
  const lock = useSecretStore((s) => s.lock);

  const [name, setName] = useState(ownerName);
  const [shareCode, setShareCode] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importCode, setImportCode] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const [pinOpen, setPinOpen] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [newPin2, setNewPin2] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);

  const [confirm, setConfirm] = useState<null | 'resetSecret' | 'clearAll'>(null);
  const [copied, setCopied] = useState(false);

  const isIOS = useMemo(
    () => /iphone|ipad|ipod/i.test(typeof navigator !== 'undefined' ? navigator.userAgent : ''),
    [],
  );

  const activeItems = useMemo(() => items.filter((i) => !i.deletedAt), [items]);
  const preview = useMemo(() => resolveHoliday(holiday, new Date()), [holiday]);

  const needsDate = holiday.kind === 'birthday' || holiday.kind === 'anniversary' || holiday.kind === 'custom';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopyCode = async () => {
    const code = encodeShareCode({ items: activeItems, holiday });
    setShareCode(code);
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      onToast('Код списка скопирован', 'ok');
    } catch {
      onToast('Код готов — скопируй его из поля ниже', 'info');
    }
  };

  const handleImport = () => {
    setImportError(null);
    const payload = decodeShareCode(importCode);
    if (!payload) {
      setImportError('Не получилось прочитать код. Проверь, что он скопирован целиком.');
      return;
    }
    onImport(payload);
    setImportCode('');
    setImportOpen(false);
    onToast('Список объединён с твоим', 'ok');
  };

  const cleanPin = (v: string) => v.replace(/\D/g, '').slice(0, 6);

  const handleChangePin = async () => {
    setPinError(null);
    if (!/^\d{4,6}$/.test(newPin)) {
      setPinError('PIN — от 4 до 6 цифр');
      return;
    }
    if (newPin !== newPin2) {
      setPinError('PIN не совпал');
      return;
    }
    setPinBusy(true);
    const ok = await changePin(newPin);
    setPinBusy(false);
    if (ok) {
      setPinOpen(false);
      setNewPin('');
      setNewPin2('');
      onToast('PIN изменён', 'ok');
    } else {
      setPinError('Не удалось сменить PIN');
    }
  };

  const handleConfirm = async () => {
    if (confirm === 'resetSecret') {
      await resetSecret();
      setConfirm(null);
      setPinOpen(false);
      onToast('Тайные отметки сброшены', 'ok');
    } else if (confirm === 'clearAll') {
      setConfirm(null);
      onResetAll();
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className="modal modal--settings"
        role="dialog"
        aria-modal="true"
        aria-label="Настройки"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal__close" onClick={onClose} aria-label="Закрыть">
          <X size={18} />
        </button>

        <div className="modal__head">
          <span className="modal__eyebrow">Настройки</span>
          <h2 className="modal__title">Всё по-твоему</h2>
        </div>

        {/* Имя */}
        <section className="settings__section">
          <h3 className="settings__title">Как тебя зовут?</h3>
          <p className="settings__sub">Имя появится в приветствии. Можно оставить пустым.</p>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              const clean = name.trim().slice(0, 30);
              setName(clean);
              setOwnerName(clean);
            }}
            placeholder="Например, Аня"
            maxLength={30}
          />
        </section>

        {/* Праздник */}
        <section className="settings__section">
          <h3 className="settings__title">Ближайший праздник</h3>
          <p className="settings__sub">До него я буду считать дни в шапке и на главной.</p>

          <div className="holiday-grid">
            {HOLIDAY_OPTIONS.map((opt) => (
              <button
                key={opt.kind}
                type="button"
                className={`holiday-opt ${holiday.kind === opt.kind ? 'is-active' : ''}`}
                onClick={() => setHoliday({ kind: opt.kind })}
              >
                <span className="holiday-opt__emoji" aria-hidden="true">
                  {opt.emoji}
                </span>
                <span className="holiday-opt__text">
                  <b>{opt.title}</b>
                  <small>{opt.hint}</small>
                </span>
              </button>
            ))}
          </div>

          {needsDate && (
            <div className="settings__row">
              <label className="field">
                <span className="field__label">Дата праздника</span>
                <input
                  className="input"
                  type="date"
                  value={toDateInputValue(holiday.customDate)}
                  onChange={(e) => setHoliday({ customDate: fromDateInputToMonthDay(e.target.value) })}
                />
              </label>
              {holiday.kind === 'custom' && (
                <label className="field">
                  <span className="field__label">Название</span>
                  <input
                    className="input"
                    value={holiday.customTitle ?? ''}
                    onChange={(e) => setHoliday({ customTitle: e.target.value })}
                    placeholder="Например, День питомца"
                    maxLength={40}
                  />
                </label>
              )}
            </div>
          )}

          <div className="settings__preview">
            <span>{preview.emoji}</span>
            <div>
              <b>{preview.title}</b>
              <small>
                {preview.date
                  ? preview.isToday
                    ? 'Сегодня! 🎉'
                    : `${preview.dateLabel} · через ${preview.daysLeft} ${daysWord(preview.daysLeft)}`
                  : preview.dateLabel}
              </small>
            </div>
          </div>
        </section>

        {/* Синхронизация */}
        <section className="settings__section">
          <h3 className="settings__title">Синхронизация со вторым телефоном</h3>
          <p className="settings__sub">
            Открой приложение на втором устройстве — список желаний появится сам, без кодов и
            регистрации. Тайные отметки о покупках не передаются и остаются только на твоём
            устройстве.
          </p>

          <div className={`sync-row sync-row--${syncStatus}`}>
            {syncStatus === 'online' ? (
              <Wifi size={16} />
            ) : syncStatus === 'connecting' ? (
              <RefreshCw size={16} className="spin" />
            ) : (
              <WifiOff size={16} />
            )}
            <span>{SYNC_TEXT[syncStatus]}</span>
          </div>

          <div className="settings__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleCopyCode}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Скопировано' : 'Код списка'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setImportOpen((v) => !v);
                setImportError(null);
              }}
            >
              <ClipboardPaste size={15} />
              Вставить код
            </button>
          </div>

          {shareCode && (
            <textarea
              className="input input--area settings__code"
              readOnly
              value={shareCode}
              rows={3}
              onFocus={(e) => e.currentTarget.select()}
            />
          )}

          {importOpen && (
            <div className="settings__import">
              <textarea
                className="input input--area"
                value={importCode}
                onChange={(e) => {
                  setImportCode(e.target.value);
                  setImportError(null);
                }}
                rows={3}
                placeholder="Вставь сюда код списка (начинается с WISH1:…)"
              />
              {importError && <p className="form-error">{importError}</p>}
              <button type="button" className="btn btn--primary btn--sm" onClick={handleImport}>
                <Download size={15} />
                Объединить списки
              </button>
            </div>
          )}
        </section>

        {/* Установка */}
        <section className="settings__section">
          <h3 className="settings__title">Приложение на телефон</h3>
          {installEvent ? (
            <>
              <p className="settings__sub">
                Установи «Хотелку» — она откроется как обычное приложение, со своей иконкой и
                офлайн-режимом.
              </p>
              <button type="button" className="btn btn--primary btn--sm" onClick={onInstall}>
                <Download size={15} />
                Установить приложение
              </button>
            </>
          ) : isIOS ? (
            <p className="settings__sub">
              На iPhone: открой сайт в <b>Safari</b> → «Поделиться» → «На экран „Домой“» →
              «Добавить». Приложение появится на домашнем экране.
            </p>
          ) : (
            <p className="settings__sub">
              В Chrome или Яндекс Браузере открой меню (⋮) → «Установить приложение» или
              «Добавить на главный экран». На iPhone это делается в Safari: «Поделиться» →
              «На экран „Домой“».
            </p>
          )}
        </section>

        {/* Тайный режим — только когда он открыт */}
        {unlocked && (
          <section className="settings__section settings__secret">
            <h3 className="settings__title">
              <KeyRound size={16} />
              Тайный режим
            </h3>
            <p className="settings__sub">
              Отметки о покупках и тайные заметки зашифрованы PIN-кодом. Сейчас режим открыт —
              не забудь запереть его, если рядом кто-то любопытный.
            </p>

            <div className="settings__actions">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setPinOpen((v) => !v);
                  setPinError(null);
                }}
              >
                <KeyRound size={15} />
                Сменить PIN
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setConfirm('resetSecret')}
              >
                <ShieldAlert size={15} />
                Сбросить отметки
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  lock();
                  onClose();
                  onToast('Тайный режим закрыт', 'info');
                }}
              >
                <Lock size={15} />
                Запереть
              </button>
            </div>

            {pinOpen && (
              <div className="settings__pin">
                <div className="settings__row">
                  <label className="field">
                    <span className="field__label">Новый PIN</span>
                    <input
                      className="input input--pin"
                      type="password"
                      inputMode="numeric"
                      value={newPin}
                      onChange={(e) => setNewPin(cleanPin(e.target.value))}
                      placeholder="••••"
                      maxLength={6}
                    />
                  </label>
                  <label className="field">
                    <span className="field__label">Повтори</span>
                    <input
                      className="input input--pin"
                      type="password"
                      inputMode="numeric"
                      value={newPin2}
                      onChange={(e) => setNewPin2(cleanPin(e.target.value))}
                      placeholder="••••"
                      maxLength={6}
                    />
                  </label>
                </div>
                {pinError && <p className="form-error">{pinError}</p>}
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={handleChangePin}
                  disabled={pinBusy}
                >
                  {pinBusy ? <span className="spinner" /> : <Check size={15} />}
                  Сохранить новый PIN
                </button>
              </div>
            )}
          </section>
        )}

        {/* Очистка */}
        <section className="settings__section settings__danger">
          <h3 className="settings__title">Удалить все данные</h3>
          <p className="settings__sub">
            Список желаний, настройки и тайные отметки будут удалены с этого устройства.
          </p>
          <button type="button" className="btn btn--danger btn--sm" onClick={() => setConfirm('clearAll')}>
            <Trash2 size={15} />
            Очистить всё
          </button>
        </section>

        <footer className="settings__about">
          <b>Хотелка</b> · v1.0 · сделано с любовью ✨
        </footer>

        {confirm && (
          <div className="settings__confirm" role="alertdialog" aria-modal="true">
            <div className="settings__confirm-card">
              <h4>
                {confirm === 'clearAll' ? 'Удалить все данные?' : 'Сбросить тайные отметки?'}
              </h4>
              <p>
                {confirm === 'clearAll'
                  ? 'Список желаний и настройки исчезнут с этого устройства. Отменить нельзя.'
                  : 'PIN восстановить не получится — отметки о покупках и тайные заметки будут удалены.'}
              </p>
              <div className="settings__confirm-actions">
                <button type="button" className="btn btn--ghost" onClick={() => setConfirm(null)}>
                  Отмена
                </button>
                <button type="button" className="btn btn--danger" onClick={handleConfirm}>
                  {confirm === 'clearAll' ? 'Удалить всё' : 'Сбросить'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
