import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import Constants from 'expo-constants';
import type { Answer } from '@almash/kit/native-app/api-core';
import type { ActResult, FileOut } from './view';
import { getToken } from './session';
import { pickProblem, safeName, uploadParts, utiOf, type Picked } from './files-logic';

// Files in the app (REQ-094), with no WebView and no browser: a PDF is chosen with the phone's own document picker and sent
// as multipart to the same view act (the server reads the type from the bytes, like the website). A download is a 5-minute
// signed link the server made for this person: saved to the app's cache, then the share sheet (Files, Mail, Print, AirDrop).
const extra = (Constants.expoConfig?.extra ?? {}) as { apiBase?: string; build?: number };
const BASE = extra.apiBase ?? 'https://tokenrocket.ca/api/m/v1';

/** Open the document picker. Answers the file, a plain-words problem, or nothing when the person cancelled. */
export async function pickFile(accept: string, maxBytes: number): Promise<{ file: Picked } | { problem: string } | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: accept, copyToCacheDirectory: true, multiple: false }).catch(() => null);
  const a = r && !r.canceled ? r.assets[0] : null;
  if (!a) return null;
  const size = a.size ?? new File(a.uri).size ?? 0;
  const mime = a.mimeType ?? (/\.pdf$/i.test(a.name) ? 'application/pdf' : '');
  const problem = pickProblem(size, maxBytes, mime, accept);
  return problem ? { problem } : { file: { picked: true, uri: a.uri, name: a.name, mime, size } };
}

/** POST /v/<path>?act=... as multipart, with the same bearer token and build header as every other call. */
export async function upload(pathAndQuery: string, values: Record<string, unknown>): Promise<Answer<ActResult>> {
  const token = await getToken();
  const body = new FormData();
  for (const [k, v] of uploadParts(values)) body.append(k, v as unknown as Blob);
  const headers: Record<string, string> = { accept: 'application/json', 'x-tr-build': String(extra.build ?? 1) };
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    const r = await fetch(`${BASE}${pathAndQuery}`, { method: 'POST', headers, body });
    const j = (await r.json().catch(() => null)) as Answer<ActResult> | null;
    if (j && typeof j === 'object' && 'ok' in j) return j;
    return { ok: false, code: 'refused', error: r.status === 413 ? 'The file is over 20 MB. Choose a smaller PDF.' : 'Something went wrong. Try again.' };
  } catch {
    return { ok: false, code: 'offline', error: 'No connection. Check your signal and try again.' };
  }
}

/** Download a signed file link into the cache, then open the share sheet. */
export async function saveAndShare(f: FileOut): Promise<{ ok: boolean; message?: string }> {
  try {
    const dest = new File(Paths.cache, safeName(f.name));
    if (dest.exists) dest.delete();
    const got = await File.downloadFileAsync(f.url, dest, { idempotent: true });
    if (!(await Sharing.isAvailableAsync())) return { ok: false, message: 'This phone cannot share files from the app.' };
    await Sharing.shareAsync(got.uri, { mimeType: f.mime, UTI: utiOf(f.mime), dialogTitle: f.name });
    return { ok: true };
  } catch {
    return { ok: false, message: 'That file could not be downloaded. Check your signal and try again.' };
  }
}
