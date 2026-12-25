import type { HolidayKind, HolidaySettings } from '../types';

export interface HolidayOption {
  kind: HolidayKind;
  title: string;
  emoji: string;
  hint: string;
}

export const HOLIDAY_OPTIONS: HolidayOption[] = [
  { kind: 'newyear', title: 'Новый год', emoji: '🎄', hint: '1 января' },
  { kind: 'feb14', title: '14 февраля', emoji: '💘', hint: 'День влюблённых' },
  { kind: 'feb23', title: '23 Февраля', emoji: '🎖️', hint: 'Праздник настоящих мужчин' },
  { kind: 'mar8', title: '8 Марта', emoji: '🌷', hint: 'Международный женский день' },
  { kind: 'birthday', title: 'День рождения', emoji: '🎂', hint: 'Укажи дату' },
  { kind: 'anniversary', title: 'Годовщина', emoji: '💞', hint: 'Укажи дату' },
  { kind: 'custom', title: 'Свой праздник', emoji: '🎁', hint: 'Название и дата' },
  { kind: 'none', title: 'Без даты', emoji: '✨', hint: 'Просто список желаний' },
];

export interface HolidayInfo {
  kind: HolidayKind;
  title: string;
  emoji: string;
  /** Ближайшая дата праздника (или null, если дата не задана). */
  date: Date | null;
  daysLeft: number;
  isToday: boolean;
  dateLabel: string;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function nextFixedDate(monthIndex: number, day: number, now: Date): Date {
  const today = startOfDay(now);
  let date = new Date(now.getFullYear(), monthIndex, day);
  if (date.getTime() < today.getTime()) {
    date = new Date(now.getFullYear() + 1, monthIndex, day);
  }
  return date;
}

function parseMonthDay(raw: string | undefined): { month: number; day: number } | null {
  if (!raw) return null;
  const m = raw.match(/^(?:\d{4}-)?(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const month = Number(m[1]) - 1;
  const day = Number(m[2]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { month, day };
}

export function resolveHoliday(settings: HolidaySettings, now: Date): HolidayInfo {
  const { kind } = settings;

  if (kind === 'none') {
    return {
      kind,
      title: 'Просто так',
      emoji: '✨',
      date: null,
      daysLeft: 0,
      isToday: false,
      dateLabel: 'Каждый день — повод',
    };
  }

  let date: Date | null = null;
  let title = 'Праздник';
  let emoji = '🎁';

  switch (kind) {
    case 'newyear':
      date = nextFixedDate(0, 1, now);
      title = 'Новый год';
      emoji = '🎄';
      break;
    case 'feb14':
      date = nextFixedDate(1, 14, now);
      title = 'День всех влюблённых';
      emoji = '💘';
      break;
    case 'feb23':
      date = nextFixedDate(1, 23, now);
      title = '23 Февраля';
      emoji = '🎖️';
      break;
    case 'mar8':
      date = nextFixedDate(2, 8, now);
      title = '8 Марта';
      emoji = '🌷';
      break;
    case 'birthday': {
      const md = parseMonthDay(settings.customDate);
      title = 'День рождения';
      emoji = '🎂';
      if (md) date = nextFixedDate(md.month, md.day, now);
      break;
    }
    case 'anniversary': {
      const md = parseMonthDay(settings.customDate);
      title = 'Годовщина';
      emoji = '💞';
      if (md) date = nextFixedDate(md.month, md.day, now);
      break;
    }
    case 'custom': {
      const md = parseMonthDay(settings.customDate);
      title = settings.customTitle?.trim() || 'Наш праздник';
      emoji = '🎁';
      if (md) date = nextFixedDate(md.month, md.day, now);
      break;
    }
  }

  if (!date) {
    return {
      kind,
      title,
      emoji,
      date: null,
      daysLeft: 0,
      isToday: false,
      dateLabel: 'Дата пока не выбрана',
    };
  }

  const today = startOfDay(now);
  const daysLeft = Math.max(0, Math.round((startOfDay(date).getTime() - today.getTime()) / 86_400_000));
  const isToday = daysLeft === 0;
  const dateLabel = date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });

  return { kind, title, emoji, date, daysLeft, isToday, dateLabel };
}

export function plural(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export function daysWord(n: number): string {
  return plural(n, ['день', 'дня', 'дней']);
}

export function hourWord(n: number): string {
  return plural(n, ['час', 'часа', 'часов']);
}

/** Часы:минуты:секунды до ближайшей полуночи даты праздника. */
export function splitCountdown(msLeft: number): { h: string; m: string; s: string } {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const h = Math.floor(total / 3600) % 24;
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  const pad = (v: number) => String(v).padStart(2, '0');
  return { h: pad(h), m: pad(m), s: pad(s) };
}

export function toDateInputValue(raw?: string): string {
  if (!raw) return '';
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return raw;
  const md = parseMonthDay(raw);
  if (!md) return '';
  const year = new Date().getFullYear();
  const mm = String(md.month + 1).padStart(2, '0');
  const dd = String(md.day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function fromDateInputToMonthDay(value: string): string {
  // Храним только месяц и день: год не важен, праздник всегда ближайший.
  const m = value.match(/^\d{4}-(\d{2})-(\d{2})$/);
  return m ? `${m[1]}-${m[2]}` : '';
}
