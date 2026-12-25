export type ShopId =
  | 'wb'
  | 'ozon'
  | 'yandex'
  | 'aliexpress'
  | 'lamoda'
  | 'goldapple'
  | 'dns'
  | 'mvideo'
  | 'letu'
  | 'rivegauche'
  | '12storeez'
  | 'respect'
  | 'other';

export interface ShopInfo {
  id: ShopId;
  name: string;
  color: string;
  color2: string;
  emoji: string;
}

export interface WishItem {
  id: string;
  url: string;
  title: string;
  price?: number;
  oldPrice?: number;
  image?: string;
  description?: string;
  shop: ShopInfo;
  rating?: number;
  reviews?: number;
  /** Публичное пожелание: размер, цвет, ссылка на размерную сетку и т.п. */
  note?: string;
  createdAt: number;
  updatedAt: number;
  /** Мягкое удаление — нужно, чтобы удаление доехало до второго устройства. */
  deletedAt?: number;
  /** Как появилась карточка: разобрали ссылку или заполнили вручную. */
  source: 'auto' | 'manual';
}

export type HolidayKind =
  | 'newyear'
  | 'feb14'
  | 'feb23'
  | 'mar8'
  | 'birthday'
  | 'anniversary'
  | 'custom'
  | 'none';

export interface HolidaySettings {
  kind: HolidayKind;
  /** YYYY-MM-DD — для дня рождения, годовщины или своего праздника. */
  customDate?: string;
  /** Название своего праздника. */
  customTitle?: string;
  updatedAt: number;
}

export interface SyncPayload {
  items: WishItem[];
  holiday: HolidaySettings;
}

export type SyncMessage =
  | { type: 'state'; from: string; payload: SyncPayload }
  | { type: 'hello'; from: string }
  | { type: 'ping'; from: string };

export type ConnStatus = 'connecting' | 'online' | 'offline';

export type SortMode = 'new' | 'price-asc' | 'price-desc' | 'title';

export type SecretFilter = 'all' | 'bought' | 'unbought';

export interface ParsedInput {
  url: string | null;
  text: string;
  title?: string;
  price?: number;
  oldPrice?: number;
}

export interface FetchResult {
  title?: string;
  price?: number;
  oldPrice?: number;
  image?: string;
  description?: string;
  rating?: number;
  reviews?: number;
  shop: ShopInfo;
  /** Удалось ли что-то реально вытащить из ссылки. */
  found: boolean;
}
