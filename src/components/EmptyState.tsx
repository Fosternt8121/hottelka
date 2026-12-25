import { RotateCcw } from 'lucide-react';

interface EmptyStateProps {
  filtered?: boolean;
  onReset?: () => void;
}

function EmptyArt() {
  return (
    <svg className="empty__art" viewBox="0 0 240 190" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id="es-glow" cx="50%" cy="48%" r="55%">
          <stop offset="0%" stopColor="#ff4d8d" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#ff4d8d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="es-box" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff8fb3" />
          <stop offset="55%" stopColor="#ff4d8d" />
          <stop offset="100%" stopColor="#c035ff" />
        </linearGradient>
        <linearGradient id="es-lid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffe6a8" />
          <stop offset="100%" stopColor="#ffb347" />
        </linearGradient>
        <linearGradient id="es-ribbon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff3cf" />
          <stop offset="100%" stopColor="#ffcf6e" />
        </linearGradient>
      </defs>

      <circle cx="120" cy="98" r="88" fill="url(#es-glow)" />

      <g className="empty__art-float">
        <rect x="62" y="86" width="116" height="72" rx="16" fill="url(#es-box)" />
        <rect x="54" y="72" width="132" height="28" rx="12" fill="url(#es-lid)" />
        <rect x="110" y="72" width="20" height="86" fill="url(#es-ribbon)" opacity="0.92" />
        <rect x="62" y="108" width="116" height="12" fill="url(#es-ribbon)" opacity="0.72" />

        <path
          d="M120 72c-10-26-40-30-44-12-3 15 20 18 44 12Zm0 0c10-26 40-30 44-12 3 15-20 18-44 12Z"
          fill="url(#es-ribbon)"
        />
        <circle cx="120" cy="70" r="9" fill="#fff3cf" />
      </g>

      <g fill="#ffe2a8">
        <path d="M46 48l3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8Z" opacity="0.9" />
        <path d="M196 40l2.2 6 6 2.2-6 2.2-2.2 6-2.2-6-6-2.2 6-2.2 2.2-6Z" opacity="0.75" />
        <path d="M204 120l1.8 4.8 4.8 1.8-4.8 1.8-1.8 4.8-1.8-4.8-4.8-1.8 4.8-1.8 1.8-4.8Z" opacity="0.65" />
      </g>
      <circle cx="36" cy="112" r="3" fill="#8fe3ff" opacity="0.8" />
      <circle cx="186" cy="166" r="2.4" fill="#ff8fb3" opacity="0.8" />
    </svg>
  );
}

export function EmptyState({ filtered, onReset }: EmptyStateProps) {
  if (filtered) {
    return (
      <div className="empty card">
        <EmptyArt />
        <h2 className="empty__title">Ничего не нашлось</h2>
        <p className="empty__text">Попробуй изменить запрос или сбросить фильтры.</p>
        {onReset && (
          <button type="button" className="btn btn--ghost" onClick={onReset}>
            <RotateCcw size={16} />
            Сбросить фильтры
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="empty card">
      <EmptyArt />
      <h2 className="empty__title">Пока пусто — и это ненадолго</h2>
      <p className="empty__text">
        Закинь первую ссылку: например, из Wildberries, Ozon или другого магазина.
        Фото, название и цену я постараюсь подтянуть сам.
      </p>
    </div>
  );
}
