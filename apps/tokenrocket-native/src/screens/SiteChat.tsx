import * as SecureStore from 'expo-secure-store';
import { useBarTitle } from '@almash/kit/native-app/bar';
import { ChatTalk } from '@almash/kit/native-app/ChatTalk';
import { useVisitorChat } from '@almash/kit/chat/use-visitor-chat';
import type { Poll } from '@almash/kit/chat/visitor-state';
import { P } from '../ui';
import { SITE } from '../session';
import { go } from '../nav';
import { installId } from './SiteEnquiry';

// Live chat, native: the website widget's own calls (POST /api/chat) with the same assistant and the same hand-off to a person. The
// conversation's secret lives in the Keychain or Keystore on this phone only. TokenRocket has no phone line, so it asks for an email.
const KEY = 'tokenrocket.chat';
const post = async (body: Record<string, unknown>): Promise<Poll> => {
  const r = await fetch(`${SITE}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  return (await r.json()) as Poll;
};
const keep = { get: () => SecureStore.getItemAsync(KEY), set: (t: string | null) => (t ? SecureStore.setItemAsync(KEY, t) : SecureStore.deleteItemAsync(KEY)).catch(() => {}) };
const page = () => '/app';

export function SiteChat() {
  const chat = useVisitorChat({ post, keep, vid: installId, page, open: true, emailOnly: true });
  useBarTitle(chat.agent ? `${chat.agent} from TokenRocket` : 'Live chat');
  return <ChatTalk chat={chat} site={SITE} onOpen={go} emailOnly
    head={!chat.token && !chat.msgs.length && !chat.hello?.greeting ? <P quiet>Ask about launches, community or campaigns. A person from the team can join this chat.</P> : null} />;
}
