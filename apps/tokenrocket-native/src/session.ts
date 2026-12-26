import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { createApi } from './api';
import { createClient } from '@almash/kit/native-app/api-core';
import { timedFetch } from './net';
import { unlocked } from './lock';

// The token lives in the Keychain or Keystore only (never AsyncStorage), readable only while the phone is unlocked.
const KEY = 'tokenrocket.token';
const LOCK = 'tokenrocket.biometric';
const opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
let cached: string | null | undefined;
export async function getToken(): Promise<string | null> { if (cached === undefined) cached = await SecureStore.getItemAsync(KEY, opts); return cached; }
export async function setToken(t: string | null): Promise<void> { cached = t; if (t) await SecureStore.setItemAsync(KEY, t, opts); else await SecureStore.deleteItemAsync(KEY, opts); }

const extra = (Constants.expoConfig?.extra ?? {}) as { apiBase?: string; build?: number };
/** The website this app belongs to. */
export const SITE = (extra.apiBase ?? 'https://tokenrocket.ca/api/m/v1').replace(/\/api\/m\/v1\/?$/, '');
export const api = createApi(extra.apiBase ?? 'https://tokenrocket.ca/api/m/v1', extra.build ?? 1, getToken, timedFetch);
/** Every site page and portal screen: GET /v/<path>, POST /v/<path>?act=<act> (src/server/mobile-views). */
export const views = createClient(extra.apiBase ?? 'https://tokenrocket.ca/api/m/v1', extra.build ?? 1, 'x-tr-build', getToken, timedFetch);
export const platform: 'ios' | 'android' = Platform.OS === 'android' ? 'android' : 'ios';

/** The person's roles from the last good answer, so the app still opens their own pages while there is no connection. */
const ROLES = 'tokenrocket.roles';
export const savedRoles = async (): Promise<string[]> => ((await SecureStore.getItemAsync(ROLES, opts).catch(() => null)) ?? '').split(',').filter(Boolean);
export const saveRoles = (r: string[]) => SecureStore.setItemAsync(ROLES, r.join(','), opts).catch(() => {});

/** Face ID or fingerprint unlock, when the member turned it on in Settings. */
export const biometricOn = async () => (await SecureStore.getItemAsync(LOCK)) === '1';
export async function setBiometric(on: boolean): Promise<boolean> {
  if (on) {
    const ok = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
    if (!ok) return false;
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Turn on unlock for TokenRocket' });
    if (!r.success) return false;
  }
  await SecureStore.setItemAsync(LOCK, on ? '1' : '0');
  return true;
}
export async function unlock(): Promise<boolean> {
  if (!(await biometricOn())) return true;
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock TokenRocket', fallbackLabel: 'Use passcode' });
  if (r.success) unlocked();
  return r.success;
}
