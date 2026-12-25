import { joinRoom } from 'trystero';
import { joinRoom as joinTorrentRoom } from '@trystero-p2p/torrent';
import type { Room, MessageAction } from 'trystero';
import type { ConnStatus, SyncMessage, SyncPayload } from '../types';

/**
 * Синхронизация публичного списка желаний без сервера.
 *
 * Два устройства находят друг друга через публичные ретрансляторы trystero
 * (Nostr + BitTorrent), дальше данные идут напрямую по WebRTC (P2P, зашифровано).
 * Комната ограничена двумя участниками, «семейный ключ» зашит в код.
 *
 * ВАЖНО: по этому каналу ездит только публичный список (товары и праздник).
 * Тайные отметки о покупках никогда не покидают устройство.
 */

const APP_ID = 'hottelka.wishlist.app';
const ROOM_ID = 'our-wishlist';
const FAMILY_KEY = 'hottelka-wishlist-2026-8c4f1d7a';
const MAX_USERS = 2;

export interface SyncEvents {
  onStatus?: (s: ConnStatus) => void;
  onMessage?: (msg: SyncMessage) => void;
  onPeerFound?: () => void;
}

interface Channel {
  room: Room;
  action: MessageAction<SyncMessage>;
  active: boolean;
}

export class WishSync {
  private channels: Channel[] = [];
  private events: SyncEvents;
  private found = false;
  private closed = false;
  private status: ConnStatus = 'offline';
  private statusHandlers = new Set<(s: ConnStatus) => void>();

  constructor(events: SyncEvents = {}) {
    this.events = events;
    this.start();
  }

  private start(): void {
    const strategies: Array<{ join: typeof joinRoom }> = [
      { join: joinRoom },
      { join: joinTorrentRoom },
    ];

    for (const strategy of strategies) {
      try {
        const room = strategy.join(
          {
            appId: APP_ID,
            password: FAMILY_KEY,
            maxUsers: MAX_USERS,
            relayConfig: { redundancy: 5 },
          },
          ROOM_ID,
        );
        const action = room.makeAction<SyncMessage>('wishlist');
        const channel: Channel = { room, action, active: true };

        action.onMessage((data) => {
          if (!channel.active || this.closed) return;
          const msg = data as SyncMessage;
          this.events.onMessage?.(msg);
        });

        room.onPeerJoin(() => this.handlePeerJoin(channel));
        room.onPeerLeave(() => this.handlePeerLeave(channel));
        this.channels.push(channel);
      } catch {
        /* стратегия недоступна — работаем на оставшихся */
      }
    }

    this.setStatus('connecting');
  }

  private handlePeerJoin(channel: Channel): void {
    if (this.closed || !channel.active) return;
    for (const c of this.channels) {
      if (c !== channel) {
        c.active = false;
        c.room.leave().catch(() => {});
      }
    }
    this.setStatus('online');
    if (!this.found) {
      this.found = true;
      this.events.onPeerFound?.();
    }
  }

  private handlePeerLeave(channel: Channel): void {
    if (this.closed || !channel.active) return;
    if (Object.keys(channel.room.getPeers()).length === 0) {
      this.found = false;
      this.setStatus('offline');
    }
  }

  private setStatus(s: ConnStatus): void {
    this.status = s;
    this.events.onStatus?.(s);
    for (const h of this.statusHandlers) h(s);
  }

  send(msg: SyncMessage): void {
    const active = this.channels.find((c) => c.active);
    active?.action.send(msg).catch(() => {});
  }

  onStatus(handler: (s: ConnStatus) => void): void {
    this.statusHandlers.add(handler);
    handler(this.status);
  }

  getStatus(): ConnStatus {
    return this.status;
  }

  close(): void {
    this.closed = true;
    for (const c of this.channels) {
      c.active = false;
      c.room.leave().catch(() => {});
    }
    this.channels = [];
  }
}

/* ============================ Код списка (резервная синхронизация) ============================ */

function utf8ToB64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64ToUtf8(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeShareCode(payload: SyncPayload): string {
  const compact: SyncPayload = {
    items: payload.items.map((item) => ({
      ...item,
      // Фото, загруженные вручную (data:), в код не тащим — они слишком большие.
      image: item.image?.startsWith('data:') ? undefined : item.image,
    })),
    holiday: payload.holiday,
  };
  return `WISH1:${utf8ToB64(JSON.stringify(compact))}`;
}

export function decodeShareCode(raw: string): SyncPayload | null {
  try {
    const code = raw.trim().replace(/\s+/g, '');
    const body = code.startsWith('WISH1:') ? code.slice(6) : code;
    const parsed = JSON.parse(b64ToUtf8(body)) as Partial<SyncPayload>;
    if (!parsed || !Array.isArray(parsed.items) || !parsed.holiday) return null;
    const items = parsed.items.filter(
      (it) => it && typeof it.id === 'string' && typeof it.title === 'string' && it.shop,
    );
    return { items, holiday: parsed.holiday };
  } catch {
    return null;
  }
}
