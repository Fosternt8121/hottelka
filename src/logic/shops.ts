import type { ShopId, ShopInfo } from '../types';

export const SHOPS: Record<ShopId, ShopInfo> = {
  wb: { id: 'wb', name: 'Wildberries', color: '#cb11ab', color2: '#8b1fc9', emoji: '🟣' },
  ozon: { id: 'ozon', name: 'Ozon', color: '#005bff', color2: '#ff4d8d', emoji: '🔵' },
  yandex: { id: 'yandex', name: 'Яндекс Маркет', color: '#fc3f1d', color2: '#ffb800', emoji: '🟠' },
  aliexpress: { id: 'aliexpress', name: 'AliExpress', color: '#ff4747', color2: '#ff8a00', emoji: '🛍️' },
  lamoda: { id: 'lamoda', name: 'Lamoda', color: '#1f1f1f', color2: '#4a4a4a', emoji: '👗' },
  goldapple: { id: 'goldapple', name: 'Золотое Яблоко', color: '#1b1b1b', color2: '#c9a227', emoji: '🍏' },
  dns: { id: 'dns', name: 'DNS', color: '#00a8e8', color2: '#004e92', emoji: '💻' },
  mvideo: { id: 'mvideo', name: 'М.Видео', color: '#e30613', color2: '#ff6b6b', emoji: '📺' },
  letu: { id: 'letu', name: 'Лэтуаль', color: '#e6007e', color2: '#ff6bb5', emoji: '💄' },
  rivegauche: { id: 'rivegauche', name: 'Рив Гош', color: '#c2185b', color2: '#ff80ab', emoji: '🌸' },
  '12storeez': { id: '12storeez', name: '12 STOREEZ', color: '#6d4c41', color2: '#bcaaa4', emoji: '🧥' },
  respect: { id: 'respect', name: 'RESPECT', color: '#111111', color2: '#555555', emoji: '👟' },
  other: { id: 'other', name: 'Магазин', color: '#7c4dff', color2: '#ff4d8d', emoji: '✨' },
};

const DOMAIN_TO_SHOP: Array<[RegExp, ShopId]> = [
  [/(^|\.)(wildberries\.ru|wb\.ru|wildberries\.by|wildberries\.kz)$/i, 'wb'],
  [/(^|\.)ozon\.ru$/i, 'ozon'],
  [/(^|\.)market\.yandex\.(ru|com|by|kz)$/i, 'yandex'],
  [/(^|\.)(aliexpress\.ru|aliexpress\.com|aliexpress\.us)$/i, 'aliexpress'],
  [/(^|\.)lamoda\.ru$/i, 'lamoda'],
  [/(^|\.)goldapple\.ru$/i, 'goldapple'],
  [/(^|\.)dns-shop\.ru$/i, 'dns'],
  [/(^|\.)mvideo\.ru$/i, 'mvideo'],
  [/(^|\.)letu\.ru$/i, 'letu'],
  [/(^|\.)rivegauche\.ru$/i, 'rivegauche'],
  [/(^|\.)12storeez\.com$/i, '12storeez'],
  [/(^|\.)(respect-shoes\.ru|respect\.ru)$/i, 'respect'],
];

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

export function detectShop(url: string): ShopInfo {
  const host = hostOf(url);
  if (!host) return SHOPS.other;
  for (const [re, id] of DOMAIN_TO_SHOP) {
    if (re.test(host)) return SHOPS[id];
  }
  return { ...SHOPS.other, name: host };
}

export function shopById(id: ShopId): ShopInfo {
  return SHOPS[id] ?? SHOPS.other;
}
