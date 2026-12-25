import 'server-only';
import { randomUUID } from 'node:crypto';
import { HANDLE_RE, type PersonalPageData, type PersonalPageMine } from '@almash/kit/personal-page/model';
import { imageSniff } from '@almash/kit/security';
import { putChecked } from '@almash/kit/storage';
import { DbError, rpc } from '@/lib/db/repo';
import { DOMAIN } from '@/lib/guest-host';
import { freshSite } from '@/lib/site';
import { files } from './files';
import { once } from './uploads';

// A person's own page (REQ-115): the public read, and the photo, one implementation for the website and the phone app.
export type MyPage = PersonalPageMine & { domain_target: string };

/** The live page of a handle or of an own domain, read each time: an unpublished or taken down page is gone at once. */
export const publicPage = (at: string): Promise<PersonalPageData | null> =>
  HANDLE_RE.test(at) ? rpc<PersonalPageData | null>('page_public', { p: { handle: at } }) : DOMAIN.test(at) ? rpc<PersonalPageData | null>('page_public', { p: { host: at } }) : Promise.resolve(null);

/** A stored photo as a response, or 404. */
export async function servePhoto(key: string | null | undefined, cache: string): Promise<Response> {
  const got = key ? await files().get(key).catch(() => null) : null;
  if (!got) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(got.body), { headers: { 'content-type': 'image/jpeg', 'cache-control': cache, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
}

export const PHOTO_MAX = 5 * 1024 * 1024;
type Saved = { ok: true } | { ok: false; message: string; status?: number };
/** A photo sent in the background, with the key its device made: a retry after a lost answer changes nothing. */
export const savePagePhotoOnce = (staff: string, file: unknown, key: string | null): Promise<Saved> => once(staff, 'page-photo', key, () => savePagePhoto(staff, file ?? undefined));
/** The person's photo: a JPG or PNG by its bytes, made a 640 pixel square with nothing the camera wrote left in it. No file: the photo is removed. */
export async function savePagePhoto(staff: string, file: unknown): Promise<Saved> {
  const door = <T>(call: string, name: string, p: Record<string, unknown> = {}) => rpc<T>('door', { p_staff: staff, p_aal: 'aal2', p_call: call, p_name: name, p });
  try {
    const { page } = await door<MyPage>('staff_read', 'my_page');
    if (!page) return { ok: false, message: 'Save your page first, then add the photo.' };
    let key: string | null = null;
    if (file !== null) {
      if (!(file instanceof Blob) || file.size === 0) return { ok: false, message: 'Choose a JPG or PNG photo.' };
      if (file.size > PHOTO_MAX) return { ok: false, message: 'The photo is over 5 MB. Choose a smaller one.' };
      const bytes = new Uint8Array(await file.arrayBuffer()), kind = imageSniff(bytes);
      if (!kind.jpg && !kind.png) return { ok: false, message: 'Only a JPG or PNG photo can be used.' };
      let square: Uint8Array;
      try {
        const sharp = (await import('sharp')).default;
        square = await sharp(bytes, { limitInputPixels: 50_000_000 }).rotate().resize(640, 640, { fit: 'cover', position: 'attention' }).flatten({ background: '#ffffff' }).jpeg({ quality: 82 }).toBuffer();
      } catch { return { ok: false, message: 'That photo could not be read. Try another one.' }; }
      key = `pages/${staff}/${randomUUID()}.jpg`;
      const put = await putChecked(files(), key, new Uint8Array(square), 'image/jpeg');
      if (!put.ok) return put;
    }
    try { await door('staff_do', 'page_photo', { photo_key: key }); }
    catch (e) { if (key) await files().delete(key).catch(() => undefined); throw e; }
    if (page.photo_key) await files().delete(page.photo_key).catch(() => undefined);
    freshSite();
    return { ok: true };
  } catch (e) { return e instanceof DbError ? { ok: false, message: e.message } : { ok: false, status: 503, message: 'The photo could not be saved just now. Try again in a minute.' }; }
}
