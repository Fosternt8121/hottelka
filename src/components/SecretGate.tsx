import { useEffect, useRef, useState, type FormEvent } from 'react';
import { KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { useSecretStore } from '../store/useSecretStore';

interface SecretGateProps {
  mode: 'setup' | 'enter';
  onClose: () => void;
  onSuccess: () => void;
}

export function SecretGate({ mode, onClose, onSuccess }: SecretGateProps) {
  const setup = useSecretStore((s) => s.setup);
  const unlock = useSecretStore((s) => s.unlock);
  const reset = useSecretStore((s) => s.reset);
  const busy = useSecretStore((s) => s.busy);
  const storeError = useSecretStore((s) => s.error);
  const clearError = useSecretStore((s) => s.clearError);

  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [shake, setShake] = useState(0);
  const [cooldown, setCooldown] = useState(false);
  const attempts = useRef(0);
  const firstInput = useRef<HTMLInputElement | null>(null);

  const subtle = typeof crypto !== 'undefined' && !!crypto.subtle;

  useEffect(() => {
    clearError();
    const t = window.setTimeout(() => firstInput.current?.focus(), 120);
    return () => window.clearTimeout(t);
  }, [clearError]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const triggerShake = () => setShake((v) => v + 1);

  useEffect(() => {
    if (shake === 0) return;
    const t = window.setTimeout(() => setShake(0), 480);
    return () => window.clearTimeout(t);
  }, [shake]);

  const cleanPin = (v: string) => v.replace(/\D/g, '').slice(0, 6);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || cooldown) return;
    setLocalError(null);
    clearError();

    if (mode === 'setup') {
      if (!/^\d{4,6}$/.test(pin)) {
        setLocalError('PIN — от 4 до 6 цифр');
        triggerShake();
        return;
      }
      if (pin !== pin2) {
        setLocalError('PIN не совпал — попробуй ещё раз');
        setPin2('');
        triggerShake();
        return;
      }
      const ok = await setup(pin);
      if (ok) onSuccess();
      else triggerShake();
      return;
    }

    const ok = await unlock(pin);
    if (ok) {
      onSuccess();
      return;
    }
    attempts.current += 1;
    setPin('');
    triggerShake();
    firstInput.current?.focus();
    if (attempts.current >= 5) {
      attempts.current = 0;
      setCooldown(true);
      window.setTimeout(() => setCooldown(false), 3000);
    }
  };

  const handleReset = async () => {
    await reset();
    onClose();
  };

  const errorText = localError ?? storeError;

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <div
        className={`modal modal--secret ${shake ? 'is-shaking' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'setup' ? 'Секретный режим' : 'Вход в секретный режим'}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="modal__close" onClick={onClose} aria-label="Закрыть">
          <X size={18} />
        </button>

        <div className="secret-gate__icon" aria-hidden="true">
          {mode === 'setup' ? <KeyRound size={30} /> : <Lock size={30} />}
        </div>

        {mode === 'setup' ? (
          <>
            <h2 className="modal__title secret-gate__title">Секретный режим</h2>
            <p className="modal__text secret-gate__text">
              Придумай PIN из 4–6 цифр. Им будут зашифрованы отметки о покупках — их не увидит
              никто, даже если откроет приложение или заглянет в данные сайта.
            </p>

            <form className="secret-gate__form" onSubmit={handleSubmit}>
              <label className="field">
                <span className="field__label">PIN</span>
                <input
                  ref={firstInput}
                  className="input input--pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  value={pin}
                  onChange={(e) => {
                    setPin(cleanPin(e.target.value));
                    setLocalError(null);
                    clearError();
                  }}
                  placeholder="••••"
                  maxLength={6}
                />
              </label>
              <label className="field">
                <span className="field__label">Повтори PIN</span>
                <input
                  className="input input--pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  value={pin2}
                  onChange={(e) => {
                    setPin2(cleanPin(e.target.value));
                    setLocalError(null);
                    clearError();
                  }}
                  placeholder="••••"
                  maxLength={6}
                />
              </label>

              {errorText && <p className="form-error secret-gate__error">{errorText}</p>}

              <button type="submit" className="btn btn--primary secret-gate__submit" disabled={busy}>
                {busy ? <span className="spinner" /> : <ShieldCheck size={17} />}
                Включить тайный режим
              </button>
            </form>
          </>
        ) : (
          <>
            <h2 className="modal__title secret-gate__title">Тс-с… это только для тебя</h2>
            <p className="modal__text secret-gate__text">
              Введи PIN, чтобы увидеть и отметить, что уже куплено.
            </p>

            {confirmReset ? (
              <div className="secret-gate__reset">
                <p>
                  Сбросить тайные отметки? PIN восстановить нельзя — все отметки о покупках
                  и тайные заметки будут удалены.
                </p>
                <div className="secret-gate__reset-actions">
                  <button type="button" className="btn btn--ghost" onClick={() => setConfirmReset(false)}>
                    Отмена
                  </button>
                  <button type="button" className="btn btn--danger" onClick={handleReset}>
                    Сбросить
                  </button>
                </div>
              </div>
            ) : (
              <form className="secret-gate__form" onSubmit={handleSubmit}>
                <label className="field">
                  <span className="field__label">PIN</span>
                  <input
                    ref={firstInput}
                    className="input input--pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    value={pin}
                    onChange={(e) => {
                      setPin(cleanPin(e.target.value));
                      setLocalError(null);
                      clearError();
                    }}
                    placeholder="••••"
                    maxLength={6}
                    disabled={cooldown}
                  />
                </label>

                {errorText && (
                  <p className="form-error secret-gate__error">
                    {cooldown ? 'Слишком много попыток — подожди пару секунд' : errorText}
                  </p>
                )}

                <button
                  type="submit"
                  className="btn btn--primary secret-gate__submit"
                  disabled={busy || cooldown}
                >
                  {busy ? <span className="spinner" /> : <Lock size={17} />}
                  {cooldown ? 'Подожди…' : 'Войти'}
                </button>

                <button
                  type="button"
                  className="secret-gate__forgot"
                  onClick={() => {
                    setConfirmReset(true);
                    clearError();
                  }}
                >
                  Забыл PIN? Сбросить отметки
                </button>
              </form>
            )}
          </>
        )}

        <p className="secret-gate__note">
          {subtle
            ? 'PIN не хранится на устройстве. Отметки зашифрованы AES-256-GCM.'
            : 'Сайт открыт не по HTTPS, поэтому защита упрощённая. Для полной — открой по https.'}
        </p>
      </div>
    </div>
  );
}
