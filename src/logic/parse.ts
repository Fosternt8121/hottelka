import { parsePricesFromText, parsePriceFromText } from './price';
import type { ParsedInput } from '../types';

const KNOWN_HOSTS =
  /(?:www\.)?(?:wildberries\.ru|wb\.ru|ozon\.ru|market\.yandex\.ru|aliexpress\.ru|aliexpress\.com|lamoda\.ru|goldapple\.ru|dns-shop\.ru|mvideo\.ru|letu\.ru|rivegauche\.ru|12storeez\.com|respect-shoes\.ru)\/[^\s<>"']*/i;

const URL_RE = /https?:\/\/[^\s<>"']+/gi;

function trimUrlPunctuation(url: string): string {
  return url.replace(/[)\]}>.,;:!?]+$/g, '');
}

/** Достаёт первую ссылку из текста (или известный домен без протокола). */
export function extractUrl(raw: string): string | null {
  if (!raw) return null;
  const matches = raw.match(URL_RE);
  if (matches && matches.length > 0) {
    const u = trimUrlPunctuation(matches[0]);
    try {
      const parsed = new URL(u);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
    } catch {
      /* пробуем следующий вариант */
    }
  }
  const known = raw.match(KNOWN_HOSTS);
  if (known) {
    const u = trimUrlPunctuation(known[0]);
    try {
      return new URL(`https://${u}`).toString();
    } catch {
      /* ignore */
    }
  }
  const bare = raw.trim().match(/^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s]*)?$/i);
  if (bare) {
    try {
      return new URL(`https://${bare[0]}`).toString();
    } catch {
      /* ignore */
    }
  }
  return null;
}

export function cleanTitle(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/^[\s«»"'•·—–-]+|[\s«»"'•·—–-]+$/g, '')
    .slice(0, 180)
    .trim();
}

/** Пытается вытащить название из текста, который скопирован вместе со ссылкой. */
export function titleFromText(raw: string, url: string | null): string | undefined {
  if (!raw) return undefined;
  let text = raw;
  if (url) text = text.replace(url, ' ');
  text = text.replace(URL_RE, ' ');

  const lines = text
    .split(/[\r\n]+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  for (const line of lines) {
    // Убираем цены и типовые приписки маркетплейсов.
    const withoutPrices = line
      .replace(
        /(\d{1,3}(?:[\s\u00A0\u202F]\d{3})+|\d+)(?:[.,]\d{1,2})?\s*(?:₽|руб(?:\.|лей|ля|ль)?|р\.)/gi,
        ' ',
      )
      .replace(/\b(?:купить|в корзину|цена|скидка|отзывы?|артикул|наличии|доставка|оплата)\b/gi, ' ')
      .replace(/[-—–·•|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const letters = (withoutPrices.match(/[a-zа-яё]/gi) ?? []).length;
    if (withoutPrices.length >= 4 && withoutPrices.length <= 170 && letters >= 3) {
      return cleanTitle(withoutPrices);
    }
  }
  return undefined;
}

/* Обратная транслитерация slug'а: «sviter-oversajz» → «Свитер оверсайз». */
const TRANSLIT_PAIRS: Array<[string, string]> = [
  ['shch', 'щ'],
  ['sch', 'щ'],
  ['shh', 'ш'],
  ['zh', 'ж'],
  ['kh', 'х'],
  ['ts', 'ц'],
  ['ch', 'ч'],
  ['sh', 'ш'],
  ['yu', 'ю'],
  ['ya', 'я'],
  ['yo', 'ё'],
  ['ye', 'е'],
  ['j', 'й'],
  ['x', 'кс'],
  ['w', 'в'],
  ['q', 'к'],
  ['a', 'а'],
  ['b', 'б'],
  ['c', 'ц'],
  ['d', 'д'],
  ['e', 'е'],
  ['f', 'ф'],
  ['g', 'г'],
  ['h', 'х'],
  ['i', 'и'],
  ['k', 'к'],
  ['l', 'л'],
  ['m', 'м'],
  ['n', 'н'],
  ['o', 'о'],
  ['p', 'п'],
  ['r', 'р'],
  ['s', 'с'],
  ['t', 'т'],
  ['u', 'у'],
  ['v', 'в'],
  ['y', 'й'],
  ['z', 'з'],
];

/* Латинские бренды и термины, которые транслитерировать не нужно. */
const LATIN_WORDS = new Set([
  'iphone', 'ipad', 'ipod', 'airpods', 'macbook', 'imac', 'apple', 'watch',
  'samsung', 'xiaomi', 'huawei', 'honor', 'realme', 'oppo', 'vivo', 'oneplus',
  'poco', 'redmi', 'sony', 'philips', 'bosch', 'dyson', 'nike', 'adidas',
  'puma', 'reebok', 'asics', 'zara', 'uniqlo', 'kaspersky', 'windows', 'office',
  'google', 'android', 'usb', 'hdmi', 'type', 'pro', 'max', 'plus', 'mini',
  'ultra', 'lite', 'air', 'premium', 'deluxe', 'smart', 'led', 'rgb', 'wi',
  'fi', 'bluetooth', 'gps', '4k', 'full', 'hd', 'tv',
]);

function translitWord(word: string): string {
  const low = word.toLowerCase();
  if (LATIN_WORDS.has(low)) return word;
  if (!/^[a-z]+$/.test(low)) return word;
  let out = '';
  let i = 0;
  while (i < low.length) {
    // «…ye» на конце слова — это «…ые» (besprovodnye → беспроводные).
    if (i === low.length - 2 && low.endsWith('ye')) {
      out += 'ые';
      break;
    }
    let matched = false;
    for (const [lat, cyr] of TRANSLIT_PAIRS) {
      if (low.startsWith(lat, i)) {
        out += cyr;
        i += lat.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += word[i];
      i += 1;
    }
  }
  return out;
}

/** Название из slug в ссылке (Ozon и похожие магазины). */
export function titleFromSlug(url: string): string | undefined {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    let slug = '';
    if (u.hostname.includes('ozon.ru')) {
      const idx = parts.indexOf('product');
      slug = idx >= 0 ? parts[idx + 1] ?? '' : '';
      slug = slug.replace(/-\d{5,}$/u, '');
    } else if (u.hostname.includes('market.yandex')) {
      // /product--naushniki/123456 → naushniki
      const part = parts.find((p) => p.startsWith('product--')) ?? '';
      slug = part.replace(/^product--/, '');
    } else if (u.hostname.includes('goldapple.ru')) {
      slug = parts[parts.length - 1]?.replace(/\.html$/i, '') ?? '';
    } else {
      slug = parts.find((p) => p.length > 12 && /-/.test(p)) ?? '';
      slug = slug.replace(/\.(?:html?|aspx)$/i, '');
    }
    if (!slug || !/[a-zа-яё]/i.test(slug)) return undefined;
    const words = decodeURIComponent(slug)
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .map((w) => translitWord(w))
      .join(' ');
    if (words.length < 4) return undefined;
    return words.charAt(0).toUpperCase() + words.slice(1);
  } catch {
    return undefined;
  }
}

export function parseInput(raw: string): ParsedInput {
  const text = raw.trim();
  const url = extractUrl(text);
  const prices = parsePricesFromText(text);
  const title = titleFromText(text, url) ?? (url ? titleFromSlug(url) : undefined);
  return {
    url,
    text,
    title,
    price: prices.price ?? parsePriceFromText(text),
    oldPrice: prices.oldPrice,
  };
}
