import Constants from 'expo-constants';
import { createUpload } from '@almash/kit/native-app/files';
import { getToken } from './session';

// Files in the app (REQ-094): the picker, the share sheet and the multipart upload are the kit's. TokenRocket only says
// where the API is, which token to send and the build header.
const extra = (Constants.expoConfig?.extra ?? {}) as { apiBase?: string; build?: number };
export const upload = createUpload({
  base: extra.apiBase ?? 'https://tokenrocket.ca/api/m/v1',
  getToken,
  headers: () => ({ 'x-tr-build': String(extra.build ?? 1) }),
  tooLarge: 'The file is over 20 MB. Choose a smaller PDF.'
});
