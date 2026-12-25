import { useRef, type FormEvent } from 'react';
import { ClipboardPaste, Link2, Plus, X, AlertCircle } from 'lucide-react';

interface AddBarProps {
  value: string;
  onChange: (value: string) => void;
  busy: boolean;
  error: string | null;
  onSubmit: (raw: string) => void;
  onClearError: () => void;
}

export function AddBar({ value, onChange, busy, error, onSubmit, onClearError }: AddBarProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    onSubmit(value);
  };

  const handlePaste = async () => {
    onClearError();
    try {
      const text = await navigator.clipboard.readText();
      if (text) onChange(text);
      inputRef.current?.focus();
    } catch {
      inputRef.current?.focus();
    }
  };

  return (
    <section className="addbar card">
      <form className="addbar__form" onSubmit={handleSubmit}>
        <div className={`addbar__field ${error ? 'has-error' : ''}`}>
          <Link2 size={18} className="addbar__icon" />
          <input
            ref={inputRef}
            className="addbar__input"
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="Вставь ссылку на товар из Wildberries, Ozon, Lamoda…"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              if (error) onClearError();
            }}
            aria-label="Ссылка на товар"
          />
          {value && !busy && (
            <button
              type="button"
              className="addbar__clear"
              onClick={() => {
                onChange('');
                onClearError();
                inputRef.current?.focus();
              }}
              aria-label="Очистить"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="btn btn--ghost addbar__paste"
          onClick={handlePaste}
          disabled={busy}
          title="Вставить из буфера обмена"
        >
          <ClipboardPaste size={17} />
          <span>Вставить</span>
        </button>

        <button type="submit" className="btn btn--primary addbar__submit" disabled={busy}>
          {busy ? (
            <>
              <span className="spinner" />
              <span>Разбираю…</span>
            </>
          ) : (
            <>
              <Plus size={18} />
              <span>Добавить</span>
            </>
          )}
        </button>
      </form>

      {busy && (
        <div className="addbar__loading" aria-hidden="true">
          <div className="addbar__skeleton">
            <span className="shimmer addbar__skeleton-img" />
            <div className="addbar__skeleton-lines">
              <span className="shimmer" />
              <span className="shimmer" />
              <span className="shimmer" />
            </div>
          </div>
          <p>Ищу фото, название и цену…</p>
        </div>
      )}

      {error && (
        <p className="addbar__error" role="alert">
          <AlertCircle size={15} />
          {error}
        </p>
      )}

      {!busy && !error && (
        <p className="addbar__hint">
          Можно вставить ссылку вместе с текстом из «Поделиться» — название и цена подхватятся сами.
          А ещё на телефоне можно поделиться товаром прямо в «Хотелку».
        </p>
      )}
    </section>
  );
}
