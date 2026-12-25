/**
 * Шифрование тайных отметок о покупках.
 *
 * PIN никогда не хранится. Из него через PBKDF2 (SHA-256, 150 000 итераций)
 * выводится ключ AES-GCM-256, которым шифруется JSON с отметками. В localStorage
 * лежит только соль, IV и шифротекст. Без PIN (и без ключа в sessionStorage)
 * прочитать отметки нельзя — даже открыв DevTools.
 *
 * Если WebCrypto недоступен (не secure context), включается запасная
 * обфускация на XOR + хеш — она слабее, но тоже не показывает данные открытым текстом.
 */

export const SECRET_STORAGE_KEY = 'hottelka-secret-v1';

export interface SecretBlob {
  v: 1;
  salt: string;
  iv: string;
  data: string;
  /** 'aes' | 'xor' — чтобы понимать, чем расшифровывать. */
  alg: 'aes' | 'xor';
}

export interface SecretData {
  /** id товара → время, когда отметили купленным. */
  bought: Record<string, number>;
  /** id товара → тайная заметка («заказано, придёт 30.12»). */
  notes: Record<string, string>;
}

export interface SecretSession {
  key: string;
  salt: string;
  alg: 'aes' | 'xor';
}

export const EMPTY_SECRET: SecretData = { bought: {}, notes: {} };

const enc = new TextEncoder();
const dec = new TextDecoder();

function hasSubtle(): boolean {
  return typeof crypto !== 'undefined' && !!crypto.subtle && typeof crypto.subtle.importKey === 'function';
}

function randomBytes(n: number): Uint8Array {
  const arr = new Uint8Array(n);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < n; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return arr;
}

function bytesToB64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

/* ---------- AES-GCM (основной путь) ---------- */

async function deriveKeyAes(pin: string, salt: Uint8Array): Promise<string> {
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 150_000, hash: 'SHA-256' },
    baseKey,
    256,
  );
  return bytesToB64(new Uint8Array(bits));
}

async function encryptAes(keyB64: string, saltB64: string, data: SecretData): Promise<SecretBlob> {
  const key = await crypto.subtle.importKey(
    'raw',
    b64ToBytes(keyB64) as BufferSource,
    'AES-GCM',
    false,
    ['encrypt'],
  );
  const iv = randomBytes(12);
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    enc.encode(JSON.stringify(data)),
  );
  return {
    v: 1,
    alg: 'aes',
    salt: saltB64,
    iv: bytesToB64(iv),
    data: bytesToB64(new Uint8Array(ct)),
  };
}

async function decryptAes(keyB64: string, blob: SecretBlob): Promise<SecretData | null> {
  try {
    const key = await crypto.subtle.importKey(
      'raw',
      b64ToBytes(keyB64) as BufferSource,
      'AES-GCM',
      false,
      ['decrypt'],
    );
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(blob.iv) as BufferSource },
      key,
      b64ToBytes(blob.data) as BufferSource,
    );
    return normalizeSecret(JSON.parse(dec.decode(plain)));
  } catch {
    return null;
  }
}

/* ---------- Запасной путь без WebCrypto ---------- */

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function deriveKeyXor(pin: string, salt: Uint8Array): string {
  const base = `${pin}|${bytesToB64(salt)}`;
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += fnv1a(`${base}|${i}`).toString(16).padStart(8, '0');
  }
  return out;
}

function xorBytes(bytes: Uint8Array, key: string): Uint8Array {
  const k = enc.encode(key);
  const out = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ k[i % k.length];
  return out;
}

function encryptXor(key: string, saltB64: string, data: SecretData): SecretBlob {
  const payload = enc.encode(`HTK1:${JSON.stringify(data)}`);
  return {
    v: 1,
    alg: 'xor',
    salt: saltB64,
    iv: '',
    data: bytesToB64(xorBytes(payload, key)),
  };
}

function decryptXor(key: string, blob: SecretBlob): SecretData | null {
  try {
    const raw = dec.decode(xorBytes(b64ToBytes(blob.data), key));
    if (!raw.startsWith('HTK1:')) return null;
    return normalizeSecret(JSON.parse(raw.slice(5)));
  } catch {
    return null;
  }
}

/* ---------- Общее ---------- */

function normalizeSecret(value: unknown): SecretData {
  const obj = (value ?? {}) as Partial<SecretData>;
  return {
    bought: obj.bought && typeof obj.bought === 'object' ? obj.bought : {},
    notes: obj.notes && typeof obj.notes === 'object' ? obj.notes : {},
  };
}

export function loadSecretBlob(): SecretBlob | null {
  try {
    const raw = localStorage.getItem(SECRET_STORAGE_KEY);
    if (!raw) return null;
    const blob = JSON.parse(raw) as SecretBlob;
    if (!blob || blob.v !== 1 || typeof blob.data !== 'string' || typeof blob.salt !== 'string') {
      return null;
    }
    return blob;
  } catch {
    return null;
  }
}

export function saveSecretBlob(blob: SecretBlob): void {
  try {
    localStorage.setItem(SECRET_STORAGE_KEY, JSON.stringify(blob));
  } catch {
    /* localStorage может быть недоступен */
  }
}

export function removeSecretBlob(): void {
  try {
    localStorage.removeItem(SECRET_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function hasSecretBlob(): boolean {
  return loadSecretBlob() !== null;
}

/** Создаёт новый секрет с нуля: соль, ключ из PIN и пустые данные. */
export async function createSecret(
  pin: string,
): Promise<{ blob: SecretBlob; session: SecretSession; data: SecretData }> {
  const salt = randomBytes(16);
  const saltB64 = bytesToB64(salt);
  const data: SecretData = { bought: {}, notes: {} };
  if (hasSubtle()) {
    const key = await deriveKeyAes(pin, salt);
    const blob = await encryptAes(key, saltB64, data);
    return { blob, session: { key, salt: saltB64, alg: 'aes' }, data };
  }
  const key = deriveKeyXor(pin, salt);
  const blob = encryptXor(key, saltB64, data);
  return { blob, session: { key, salt: saltB64, alg: 'xor' }, data };
}

/** Пробует расшифровать существующий секрет по PIN. */
export async function unlockSecret(
  pin: string,
): Promise<{ blob: SecretBlob; session: SecretSession; data: SecretData } | null> {
  const blob = loadSecretBlob();
  if (!blob) return null;
  const salt = b64ToBytes(blob.salt);

  if (blob.alg === 'xor') {
    const key = deriveKeyXor(pin, salt);
    const data = decryptXor(key, blob);
    return data ? { blob, session: { key, salt: blob.salt, alg: 'xor' }, data } : null;
  }

  if (!hasSubtle()) return null;
  const key = await deriveKeyAes(pin, salt);
  const data = await decryptAes(key, blob);
  return data ? { blob, session: { key, salt: blob.salt, alg: 'aes' }, data } : null;
}

/** Перешифровывает данные текущим ключом (после изменения отметок). */
export async function sealSecret(session: SecretSession, data: SecretData): Promise<SecretBlob> {
  if (session.alg === 'xor') return encryptXor(session.key, session.salt, data);
  return encryptAes(session.key, session.salt, data);
}

/** Смена PIN: новая соль и новый ключ, данные остаются теми же. */
export async function resealSecretWithPin(
  pin: string,
  data: SecretData,
): Promise<{ blob: SecretBlob; session: SecretSession }> {
  const salt = randomBytes(16);
  const saltB64 = bytesToB64(salt);
  if (hasSubtle()) {
    const key = await deriveKeyAes(pin, salt);
    const blob = await encryptAes(key, saltB64, data);
    return { blob, session: { key, salt: saltB64, alg: 'aes' } };
  }
  const key = deriveKeyXor(pin, salt);
  const blob = encryptXor(key, saltB64, data);
  return { blob, session: { key, salt: saltB64, alg: 'xor' } };
}

/* ---------- Ключ на время сессии вкладки ---------- */

const SESSION_KEY = 'hottelka-session-v1';

export function saveSession(session: SecretSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore */
  }
}

export function loadSession(): SecretSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SecretSession;
    if (!s || typeof s.key !== 'string' || typeof s.salt !== 'string') return null;
    return s;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/** Восстановление после перезагрузки вкладки: ключ сессии + расшифровка данных. */
export async function restoreFromSession(): Promise<{ data: SecretData; session: SecretSession } | null> {
  const session = loadSession();
  const blob = loadSecretBlob();
  if (!session || !blob || blob.salt !== session.salt) return null;
  const data =
    session.alg === 'xor' ? decryptXor(session.key, blob) : await decryptAes(session.key, blob);
  return data ? { data, session } : null;
}
