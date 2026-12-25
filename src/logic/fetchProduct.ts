import type { FetchResult, ShopInfo } from '../types';
import { detectShop } from './shops';
import { normalizePrice, parsePriceFromText, parsePricesFromText } from './price';
import { parseInput, titleFromSlug } from './parse';

/* ============================ Общие помощники ============================ */

async function fetchJson(url: string, ms = 8000): Promise<unknown | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/json, text/plain, */*' },
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
    });
    if (!res.ok) return null;
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url: string, ms = 8000): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'text/html,application/xhtml+xml,*/*' },
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtml(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

function parseMetaTags(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of tags) {
    const prop = tag.match(/(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1];
    const content = tag.match(/content\s*=\s*["']([^"']*)["']/i)?.[1];
    if (prop && content && !(prop.toLowerCase() in out)) {
      out[prop.toLowerCase()] = decodeHtml(content);
    }
  }
  return out;
}

// Только те прокси, что отдают CORS-заголовки даже при ошибке — иначе браузер
// пишет красную ошибку в консоль, хотя приложение просто продолжает работу.
const CORS_PROXIES: Array<(u: string) => string> = [
  (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
];

async function imageExists(url: string): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, { method: 'HEAD', signal: ctrl.signal, mode: 'cors' });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function truncate(text: string | undefined, max: number): string | undefined {
  if (!text) return undefined;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return undefined;
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function normalizeImage(raw: unknown, base?: string): string | undefined {
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  let s = raw.trim();
  if (s.startsWith('//')) s = `https:${s}`;
  try {
    const u = new URL(s, base);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = Number.parseFloat(value.replace(',', '.'));
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

/* ============================ Wildberries ============================ */

const WB_BASKET_RANGES: Array<[number, number]> = [
  [143, 1],
  [287, 2],
  [431, 3],
  [719, 4],
  [1007, 5],
  [1061, 6],
  [1115, 7],
  [1169, 8],
  [1313, 9],
  [1601, 10],
  [1655, 11],
  [1919, 12],
  [2045, 13],
  [2189, 14],
  [2405, 15],
  [2621, 16],
  [2837, 17],
  [3053, 18],
  [3269, 19],
  [3485, 20],
  [3701, 21],
  [3917, 22],
  [4133, 23],
  [4349, 24],
];

function wbBasketForVol(vol: number): number {
  for (const [maxVol, basket] of WB_BASKET_RANGES) {
    if (vol <= maxVol) return basket;
  }
  return 25;
}

function wbPath(nm: number): { vol: number; part: number } {
  return { vol: Math.floor(nm / 100_000), part: Math.floor(nm / 1000) };
}

function wbBasketUrl(basket: number, nm: number): string {
  const { vol, part } = wbPath(nm);
  return `https://basket-${String(basket).padStart(2, '0')}.wbbasket.ru/vol${vol}/part${part}/${nm}`;
}

function wbNmFromUrl(url: string): number | null {
  try {
    const u = new URL(url);
    const host = u.hostname;
    if (!/wildberries|wb\.ru/i.test(host)) return null;
    const pathMatch = u.pathname.match(/\/catalog\/(\d{5,})/i);
    if (pathMatch) return Number(pathMatch[1]);
    const card = u.searchParams.get('card');
    if (card && /^\d{5,}$/.test(card)) return Number(card);
    const nm = u.searchParams.get('nm');
    if (nm && /^\d{5,}$/.test(nm)) return Number(nm);
    const any = u.pathname.match(/(\d{7,})/);
    return any ? Number(any[1]) : null;
  } catch {
    return null;
  }
}

interface WbCard {
  imt_name?: string;
  description?: string;
  subj_name?: string;
  selling?: { brand_name?: string };
  options?: Array<{ name?: string; value?: string }>;
}

async function fetchWbCard(nm: number, basket: number): Promise<WbCard | null> {
  const data = await fetchJson(`${wbBasketUrl(basket, nm)}/info/ru/card.json`, 7000);
  if (data && typeof data === 'object' && 'imt_name' in (data as Record<string, unknown>)) {
    return data as WbCard;
  }
  return null;
}

async function findWbCard(nm: number): Promise<{ basket: number; card: WbCard | null }> {
  const { vol } = wbPath(nm);
  const guess = wbBasketForVol(vol);

  const first = await fetchWbCard(nm, guess);
  if (first) return { basket: guess, card: first };

  // Таблица хостов иногда меняется — на всякий случай перебираем остальные.
  const others: number[] = [];
  for (let b = 1; b <= 25; b++) if (b !== guess) others.push(b);

  const found = await Promise.any(
    others.map(async (b) => {
      const card = await fetchWbCard(nm, b);
      if (!card) throw new Error('no-card');
      return { basket: b, card };
    }),
  ).catch(() => null);
  if (found) return found;

  // Карточки нет, но фото может быть доступно на «угаданном» хосте.
  if (await imageExists(`${wbBasketUrl(guess, nm)}/images/big/1.webp`)) {
    return { basket: guess, card: null };
  }
  return { basket: guess, card: null };
}

interface WbApiProduct {
  name?: string;
  brand?: string;
  reviewRating?: number;
  rating?: number;
  feedbacks?: number;
  salePriceU?: number;
  priceU?: number;
  sizes?: Array<{ price?: { product?: number; basic?: number; total?: number } }>;
}

async function fetchWbApi(nm: number): Promise<WbApiProduct | null> {
  const urls = [
    `https://card.wb.ru/cards/v2/detail?appType=1&curr=rub&dest=-1257786&spp=30&nm=${nm}`,
    `https://card.wb.ru/cards/detail?appType=1&curr=rub&dest=-1257786&spp=30&nm=${nm}`,
  ];

  const pick = (data: unknown): WbApiProduct | null => {
    const d = data as { data?: { products?: WbApiProduct[] }; products?: WbApiProduct[] } | null;
    return d?.data?.products?.[0] ?? d?.products?.[0] ?? null;
  };

  // 1) Напрямую — в обычном браузере это основной путь.
  for (const url of urls) {
    const product = pick(await fetchJson(url, 6000));
    if (product) return product;
  }

  // 2) Если сеть/провайдер режет card.wb.ru — пробуем через публичные CORS-прокси.
  for (const proxy of CORS_PROXIES) {
    for (const url of urls.slice(0, 1)) {
      const product = pick(await fetchJson(proxy(url), 7000));
      if (product) return product;
    }
  }
  return null;
}

async function fetchWb(url: string): Promise<Partial<FetchResult>> {
  const nm = wbNmFromUrl(url);
  if (!nm) return {};

  const [{ basket, card }, api] = await Promise.all([findWbCard(nm), fetchWbApi(nm)]);
  const image = `${wbBasketUrl(basket, nm)}/images/big/1.webp`;

  const apiPrice = normalizePrice(
    api?.sizes?.[0]?.price?.product ?? api?.sizes?.[0]?.price?.total ?? api?.salePriceU ?? api?.priceU,
  );
  const apiBasic = normalizePrice(api?.sizes?.[0]?.price?.basic ?? api?.priceU);

  const title = card?.imt_name?.trim() || api?.name?.trim();
  const rating = asNumber(api?.reviewRating ?? api?.rating);
  const reviews = asNumber(api?.feedbacks);

  let description = truncate(card?.description, 280);
  if (!description && card?.options?.length) {
    description = truncate(
      card.options
        .filter((o) => o.name && o.value)
        .slice(0, 5)
        .map((o) => `${o.name}: ${o.value}`)
        .join(' · '),
      240,
    );
  }

  return {
    title,
    image,
    description,
    price: apiPrice,
    oldPrice: apiBasic && apiPrice && apiBasic > apiPrice ? apiBasic : undefined,
    rating: rating && rating > 0 ? rating : undefined,
    reviews: reviews && reviews > 0 ? Math.round(reviews) : undefined,
  };
}

/* ============================ Ozon ============================ */

function ozonIdFromUrl(url: string): { id: string; slug?: string } | null {
  try {
    const u = new URL(url);
    if (!/ozon\.ru$/i.test(u.hostname)) return null;
    const m = u.pathname.match(/\/product\/(?:([^/]+?)-)?(\d{5,})(?:\/|$)/i);
    if (!m) return null;
    return { id: m[2], slug: m[1] };
  } catch {
    return null;
  }
}

function deepCollect(value: unknown, out: Record<string, unknown>, depth = 0): void {
  if (depth > 6 || value == null) return;
  if (Array.isArray(value)) {
    for (const v of value) deepCollect(v, out, depth + 1);
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (!(k in out)) out[k] = v;
      deepCollect(v, out, depth + 1);
    }
  }
}

function parseOzonWidgets(api: unknown): Partial<FetchResult> {
  const states = (api as { widgetStates?: Record<string, string> } | null)?.widgetStates;
  if (!states || typeof states !== 'object') return {};

  const parsed: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(states)) {
    if (typeof raw !== 'string') continue;
    try {
      parsed[key] = JSON.parse(raw);
    } catch {
      /* не JSON — пропускаем */
    }
  }

  const bag: Record<string, unknown> = {};
  for (const key of ['webSale', 'webProductHeading', 'webGallery', 'webDescription', 'webPrice', 'webReviewProductScore']) {
    if (parsed[key]) deepCollect(parsed[key], bag);
  }

  let title: string | undefined;
  const heading = parsed['webProductHeading'] as { title?: string } | undefined;
  const sale = parsed['webSale'] as
    | { cellTrackingInfo?: { product?: { title?: string; price?: string | number; finalPrice?: string | number } } }
    | undefined;
  const saleProduct = sale?.cellTrackingInfo?.product;
  title = heading?.title || saleProduct?.title || (typeof bag['title'] === 'string' ? bag['title'] : undefined);

  const gallery = parsed['webGallery'] as { images?: unknown[]; coverImage?: string } | undefined;
  let image: string | undefined;
  if (Array.isArray(gallery?.images) && gallery.images.length > 0) {
    const first = gallery.images[0];
    image =
      typeof first === 'string'
        ? normalizeImage(first)
        : normalizeImage((first as { src?: string; url?: string } | null)?.src ?? (first as { url?: string } | null)?.url);
  }
  if (!image && gallery?.coverImage) image = normalizeImage(gallery.coverImage);

  let price: number | undefined;
  const rawFinal = saleProduct?.finalPrice ?? bag['finalPrice'];
  const rawPrice = saleProduct?.price ?? bag['price'];
  if (typeof rawFinal === 'string') price = parsePriceFromText(rawFinal);
  else price = normalizePrice(rawFinal);
  if (!price) {
    if (typeof rawPrice === 'string') price = parsePriceFromText(rawPrice);
    else price = normalizePrice(rawPrice);
  }
  const oldPrice = normalizePrice(rawPrice);

  const descRaw = (parsed['webDescription'] as { text?: string } | undefined)?.text;
  const description = truncate(descRaw, 280);

  const score = asNumber(
    (parsed['webReviewProductScore'] as { totalScore?: number } | undefined)?.totalScore,
  );

  return {
    title,
    image,
    price,
    oldPrice: oldPrice && price && oldPrice > price ? oldPrice : undefined,
    description,
    rating: score && score > 0 ? score : undefined,
  };
}

async function fetchOzon(url: string): Promise<Partial<FetchResult>> {
  const info = ozonIdFromUrl(url);
  if (!info) return {};

  const apiUrl = `https://www.ozon.ru/api/composer-api.bx/page/json/v2?url=${encodeURIComponent(
    `/product/${info.id}/`,
  )}`;

  // Ozon закрыт антиботом и не отдаёт CORS-заголовки, поэтому ходим только
  // через публичные CORS-прокси — так в консоли нет сетевых ошибок.
  for (const proxy of CORS_PROXIES) {
    const data = await fetchJson(proxy(apiUrl), 7000);
    if (!data) continue;
    const parsed = parseOzonWidgets(data);
    if (parsed.title || parsed.image || parsed.price) return parsed;
  }

  // Название из slug Ozon — транслит («sviter-oversajz-…»), поэтому оставляем
  // его только как последний резерв (см. fetchProduct), а не приоритетом.
  return {};
}

/* ============================ Остальные магазины ============================ */

const BAD_TITLES = [
  'доступ ограничен',
  'проверяем браузер',
  'just a moment',
  'attention required',
  'access denied',
  '403 forbidden',
  'error',
  'page not found',
  'антибот',
  'captcha',
];

function looksLikeBadTitle(title: string | undefined, host: string): boolean {
  if (!title) return true;
  const low = title.toLowerCase().trim();
  if (low.length < 5) return true;
  if (low === host || low === `www.${host}`) return true;
  if (/^[a-z0-9-]+$/i.test(low) && !low.includes(' ') && /-/.test(low)) return true;
  return BAD_TITLES.some((bad) => low.includes(bad));
}

/** Запасной путь: тянем страницу через CORS-прокси и разбираем OpenGraph. */
async function fetchOgViaProxy(url: string, host: string): Promise<Partial<FetchResult>> {
  for (const proxy of CORS_PROXIES) {
    const html = await fetchText(proxy(url), 9000);
    if (!html || html.length < 200 || !/<meta/i.test(html)) continue;
    const meta = parseMetaTags(html);
    const rawTitle = meta['og:title'] || meta['twitter:title'];
    const htmlTitle = html.match(/<title[^>]*>([^<]{3,180})<\/title>/i)?.[1];
    const title = rawTitle || (htmlTitle ? decodeHtml(htmlTitle) : undefined);
    const out: Partial<FetchResult> = {};
    if (title && !looksLikeBadTitle(title, host)) out.title = truncate(title, 170);
    const desc = meta['og:description'] || meta['description'] || meta['twitter:description'];
    if (desc && desc.length > 12 && !looksLikeBadTitle(desc, host)) {
      out.description = truncate(desc, 260);
    }
    const img = meta['og:image'] || meta['twitter:image'];
    if (img && !/favicon|logo|sprite/i.test(img)) {
      out.image = normalizeImage(img, url);
    }
    if (out.title || out.image) return out;
  }
  return {};
}

async function fetchGeneric(url: string, shop: ShopInfo): Promise<Partial<FetchResult>> {
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  })();

  const api = `https://api.microlink.io/?url=${encodeURIComponent(url)}&meta=true`;
  const data = (await fetchJson(api, 11_000)) as
    | {
        status?: string;
        data?: {
          title?: string;
          description?: string;
          image?: { url?: string; width?: number; height?: number };
          publisher?: string;
        };
      }
    | null;

  const out: Partial<FetchResult> = {};
  if (data?.status === 'success' && data.data) {
    const d = data.data;
    if (!looksLikeBadTitle(d.title, host)) out.title = truncate(d.title, 170);
    if (d.description && d.description.length > 12 && !looksLikeBadTitle(d.description, host)) {
      out.description = truncate(d.description, 260);
    }
    const img = d.image?.url;
    if (img && !/favicon|logo|sprite/i.test(img)) {
      out.image = normalizeImage(img, url);
    }
  }

  if (!out.title || !out.image) {
    const og = await fetchOgViaProxy(url, host);
    if (!out.title && og.title) out.title = og.title;
    if (!out.image && og.image) out.image = og.image;
    if (!out.description && og.description) out.description = og.description;
  }

  if (!out.title) {
    const slugTitle = titleFromSlug(url);
    if (slugTitle) out.title = slugTitle;
  }
  if (!out.title && shop.id === 'other' && host) {
    out.title = host;
  }

  return out;
}

/* ============================ Точка входа ============================ */

export async function fetchProduct(url: string, rawText = ''): Promise<FetchResult> {
  const shop = detectShop(url);
  const parsedInput = parseInput(rawText || url);

  let partial: Partial<FetchResult> = {};
  try {
    if (shop.id === 'wb') partial = await fetchWb(url);
    else if (shop.id === 'ozon') partial = await fetchOzon(url);
    else partial = await fetchGeneric(url, shop);
  } catch {
    partial = {};
  }

  const textPrices = parsePricesFromText(rawText);

  const title =
    partial.title?.trim() ||
    parsedInput.title ||
    titleFromSlug(url) ||
    shop.name;

  const price = partial.price ?? textPrices.price ?? parsedInput.price;
  const oldPrice =
    partial.oldPrice ?? (textPrices.oldPrice && price && textPrices.oldPrice > price ? textPrices.oldPrice : undefined);

  const image = partial.image ? normalizeImage(partial.image, url) : undefined;

  return {
    title,
    price,
    oldPrice,
    image,
    description: partial.description,
    rating: partial.rating,
    reviews: partial.reviews,
    shop,
    found: Boolean(partial.title || partial.image || partial.price),
  };
}
