const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

/** 2999 → «2 999 ₽» (неразрывные пробелы, чтобы цена не ломалась на строки). */
export function formatPrice(value?: number): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return '';
  return `${nf.format(Math.round(value)).replace(/\s/g, '\u00A0')}\u00A0₽`;
}

export function formatPricePlain(value?: number): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return '';
  return nf.format(Math.round(value));
}

function toNumber(raw: string): number | undefined {
  const cleaned = raw
    .replace(/[\s\u00A0\u202F]/g, '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '');
  if (!cleaned) return undefined;
  const n = Number.parseFloat(cleaned);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return n;
}

/**
 * Ищет цену в произвольном тексте (например, в том, что прилетело из «Поделиться»).
 * Понимает «2 999 ₽», «2 999 руб.», «Цена: 2999», «1 299,00 ₽».
 */
export function parsePriceFromText(text: string): number | undefined {
  if (!text) return undefined;

  const withCurrency =
    /(?:^|[^\d])(\d{1,3}(?:[\s\u00A0\u202F]\d{3})+|\d+)(?:[.,]\d{1,2})?\s*(?:₽|руб(?:\.|лей|ля|ль)?|р\.(?=\s|$|[,;)]))/i;
  const m1 = text.match(withCurrency);
  if (m1) {
    const n = toNumber(m1[1] + (m1[0].match(/([.,]\d{1,2})\s*(?:₽|руб|р\.)/i)?.[1] ?? ''));
    if (n && n >= 1) return n;
  }

  const labelled = /(?:цена|стоимость|price)\s*[:\-—]?\s*(\d{1,3}(?:[\s\u00A0\u202F]\d{3})+|\d+)(?:[.,]\d{1,2})?/i;
  const m2 = text.match(labelled);
  if (m2) {
    const n = toNumber(m2[1]);
    if (n && n >= 1) return n;
  }

  return undefined;
}

/** Достаёт до двух цен из текста: актуальную и, если есть, старую. */
export function parsePricesFromText(text: string): { price?: number; oldPrice?: number } {
  if (!text) return {};
  const re =
    /(\d{1,3}(?:[\s\u00A0\u202F]\d{3})+|\d+)(?:[.,]\d{1,2})?\s*(?:₽|руб(?:\.|лей|ля|ль)?|р\.(?=\s|$|[,;)]))/gi;
  const found: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const n = toNumber(m[1]);
    if (n && n >= 1 && !found.includes(n)) found.push(n);
    if (found.length >= 2) break;
  }
  if (found.length === 0) return { price: parsePriceFromText(text) };
  if (found.length === 1) return { price: found[0] };
  // Обычно первая цена — «со скидкой», вторая — старая (перечёркнутая).
  const [a, b] = found;
  return a <= b ? { price: a, oldPrice: b } : { price: b, oldPrice: a };
}

/** Нормализует цену из API: копейки → рубли, если значение явно в копейках. */
export function normalizePrice(value: unknown): number | undefined {
  if (value == null) return undefined;
  if (typeof value === 'string') {
    const n = toNumber(value);
    return n && n > 0 ? n : undefined;
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return undefined;
  return value > 200_000 ? Math.round(value / 100) : value;
}
