import { useRef } from 'react';
import { Gift, Settings, Lock, EyeOff, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import type { ConnStatus } from '../types';
import { daysWord, type HolidayInfo } from '../logic/date';

interface HeaderProps {
  holiday: HolidayInfo;
  syncStatus: ConnStatus;
  unlocked: boolean;
  onSecret: () => void;
  onOpenSettings: () => void;
  onLock: () => void;
}

const SYNC_LABEL: Record<ConnStatus, string> = {
  connecting: 'Ищу второе устройство…',
  online: 'Список синхронизирован',
  offline: 'Синхронизация в ожидании',
};

export function Header({ holiday, syncStatus, unlocked, onSecret, onOpenSettings, onLock }: HeaderProps) {
  const pressTimer = useRef<number | null>(null);
  const longPressed = useRef(false);

  const startPress = () => {
    longPressed.current = false;
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = window.setTimeout(() => {
      longPressed.current = true;
      try {
        navigator.vibrate?.(18);
      } catch {
        /* вибрация не поддерживается */
      }
      onSecret();
    }, 1100);
  };

  const cancelPress = () => {
    if (pressTimer.current) {
      window.clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  const subtitle = holiday.date
    ? holiday.isToday
      ? `${holiday.title} · сегодня`
      : `${holiday.title} · через ${holiday.daysLeft} ${daysWord(holiday.daysLeft)}`
    : 'список желаний';

  const SyncIcon = syncStatus === 'online' ? Wifi : syncStatus === 'offline' ? WifiOff : RefreshCw;

  return (
    <header className="header">
      <div className="header__brand">
        <button
          type="button"
          className="header__logo"
          aria-label="Хотелка"
          onPointerDown={startPress}
          onPointerUp={cancelPress}
          onPointerLeave={cancelPress}
          onPointerCancel={cancelPress}
          onContextMenu={(e) => e.preventDefault()}
        >
          <Gift size={22} strokeWidth={2.1} />
        </button>
        <div className="header__titles">
          <span className="header__title">Хотелка</span>
          <span className="header__subtitle">
            {holiday.emoji} {subtitle}
          </span>
        </div>
      </div>

      <div className="header__actions">
        <span
          className={`sync-chip sync-chip--${syncStatus}`}
          title={SYNC_LABEL[syncStatus]}
          aria-label={SYNC_LABEL[syncStatus]}
        >
          <SyncIcon size={14} className={syncStatus === 'connecting' ? 'spin' : undefined} />
          <span className="sync-chip__dot" />
        </span>

        {unlocked && (
          <button
            type="button"
            className="secret-chip"
            onClick={onLock}
            title="Закрыть тайный режим"
          >
            <EyeOff size={14} />
            <span>тайный режим</span>
            <Lock size={13} />
          </button>
        )}

        <button type="button" className="icon-btn" onClick={onOpenSettings} aria-label="Настройки">
          <Settings size={19} />
        </button>
      </div>
    </header>
  );
}
