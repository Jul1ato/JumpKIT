/**
 * Secure key/value storage backed by iOS Keychain / Android Keystore.
 *
 * Two concerns this wraps:
 *  - SecureStore values have a ~2 KB iOS limit, but Supabase session JSON
 *    (access + refresh JWT + user metadata) is typically 3–5 KB. We chunk.
 *  - SecureStore keys reject characters outside [A-Za-z0-9._-], but our
 *    existing keys use "@jumpkit/..." prefixes. We sanitize.
 *
 * Exposes a Supabase-compatible adapter and standalone helpers used by
 * services/storage.ts for our own sensitive keys (user id, push token).
 */

import * as SecureStore from "expo-secure-store";

const CHUNK_SIZE = 1500;
const COUNT_SUFFIX = "__count";

function sanitize(key: string): string {
  return key.replace(/[^A-Za-z0-9._-]/g, "_");
}

async function readValue(key: string): Promise<string | null> {
  const safe = sanitize(key);
  const countStr = await SecureStore.getItemAsync(`${safe}${COUNT_SUFFIX}`);
  if (countStr === null) {
    return SecureStore.getItemAsync(safe);
  }
  const count = parseInt(countStr, 10);
  if (!Number.isFinite(count) || count < 1) return null;
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const part = await SecureStore.getItemAsync(`${safe}__${i}`);
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join("");
}

async function writeValue(key: string, value: string): Promise<void> {
  const safe = sanitize(key);
  await removeValue(key);
  if (value.length <= CHUNK_SIZE) {
    await SecureStore.setItemAsync(safe, value);
    return;
  }
  const chunks: string[] = [];
  for (let i = 0; i < value.length; i += CHUNK_SIZE) {
    chunks.push(value.substring(i, i + CHUNK_SIZE));
  }
  for (let i = 0; i < chunks.length; i++) {
    await SecureStore.setItemAsync(`${safe}__${i}`, chunks[i]);
  }
  await SecureStore.setItemAsync(`${safe}${COUNT_SUFFIX}`, String(chunks.length));
}

async function removeValue(key: string): Promise<void> {
  const safe = sanitize(key);
  await SecureStore.deleteItemAsync(safe).catch(() => {});
  const countStr = await SecureStore.getItemAsync(`${safe}${COUNT_SUFFIX}`);
  if (countStr) {
    const count = parseInt(countStr, 10);
    if (Number.isFinite(count)) {
      for (let i = 0; i < count; i++) {
        await SecureStore.deleteItemAsync(`${safe}__${i}`).catch(() => {});
      }
    }
    await SecureStore.deleteItemAsync(`${safe}${COUNT_SUFFIX}`).catch(() => {});
  }
}

/** Storage adapter shaped for Supabase's `auth.storage` option. */
export const SecureStoreAdapter = {
  getItem: readValue,
  setItem: writeValue,
  removeItem: removeValue,
};

export async function secureGet(key: string): Promise<string | null> {
  return readValue(key);
}

export async function secureSet(key: string, value: string): Promise<void> {
  return writeValue(key, value);
}

export async function secureRemove(key: string): Promise<void> {
  return removeValue(key);
}
