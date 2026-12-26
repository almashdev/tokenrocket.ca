import * as SecureStore from 'expo-secure-store';
import { createUnsent } from '@almash/kit/leads/app';
import { views } from './session';
import { newId } from './site-logic';

// A form left unfinished (REQ-112), as on the site: a complete contact is kept when the person leaves its field, so somebody can help them
// finish. Nothing else they typed is sent. The mark is random and says nothing about the person.
const KEY = 'tokenrocket.form-mark';
export const unsent = createUnsent({
  read: () => SecureStore.getItemAsync(KEY).catch(() => null), keep: (mark) => SecureStore.setItemAsync(KEY, mark).catch(() => undefined), id: () => newId(),
  post: (b) => views.post('/v/contact?act=typed', b)
});
