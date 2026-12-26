import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBarTitle } from '@almash/kit/native-app/bar';
import { Frame } from '@almash/kit/native-app/Layout';
import { ChatCards, ChatChoices, useChatScroll } from '@almash/kit/native-app/ChatCards';
import { useChatUi } from '@almash/kit/chat/use-chat-ui';
import { chatStart, chatToken, mergePoll, type ChatState, type Poll } from '../site-logic';
import { Button, Field, Note, Skeleton, space, type, useTheme } from '../ui';
import { SITE } from '../session';
import { go } from '../nav';
import { installId } from './SiteEnquiry';

// Live chat, native: the website widget's own calls (POST /api/chat: open, poll, typing, send, contact, person) with the same
// assistant and the same hand-off to a person. The conversation's secret lives in the Keychain or Keystore on this phone only.
const KEY = 'tokenrocket.chat';
const ENDPOINT = `${SITE}/api/chat`;
/** The bar above this page: the page is moved up by the keyboard's whole height only when that is counted too. */
const BAR = 54;
async function post(body: Record<string, unknown>): Promise<Poll> {
  const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  return (await r.json()) as Poll;
}

export function SiteChat() {
  const { c } = useTheme(), { top } = useSafeAreaInsets();
  const [s, setS] = useState<ChatState>(chatStart);
  const [ready, setReady] = useState(false);
  const [text, setText] = useState('');
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef<ScrollViewInstance>(null);
  const live = useRef(s); live.current = s;
  useBarTitle(s.agent ? `${s.agent} from TokenRocket` : 'Chat with TokenRocket');
  const fold = useCallback((p: Poll) => {
    if (!p.ok && p.error === 'not_found') SecureStore.deleteItemAsync(KEY).catch(() => {});
    setS((x) => mergePoll(p.token ? { ...x, token: p.token } : x, p));
  }, []);
  useEffect(() => { SecureStore.getItemAsync(KEY).then((t) => { if (chatToken(t)) setS((x) => ({ ...x, token: t })); }).catch(() => {}).finally(() => setReady(true)); }, []);
  useEffect(() => {
    if (!s.token) return;
    let stop = false;
    const tick = async () => { try { const p = await post({ action: 'poll', token: live.current.token, after: live.current.last }); if (!stop) fold(p); } catch { /* next time */ } };
    tick();
    const t = setInterval(tick, 3000);
    return () => { stop = true; clearInterval(t); };
  }, [s.token, fold]);
  const { hello, tastes, taste, choices } = useChatUi({ post, token: s.token, msgs: s.msgs, status: s.status, open: ready, page: () => '/app', onError: setError });
  const { place, follow } = useChatScroll(ref, s.msgs, String(s.typing), true);

  const ensure = async (): Promise<string | null> => {
    if (live.current.token) return live.current.token;
    try {
      const p = await post({ action: 'open', vid: await installId(), page: '/app', greet: true });
      if (!p.ok || !chatToken(p.token)) { setError('Chat is not available right now. Please try again in a moment.'); return null; }
      await SecureStore.setItemAsync(KEY, p.token).catch(() => {});
      live.current = { ...live.current, token: p.token }; fold(p);
      return p.token;
    } catch { setError('Chat is not available right now. Please try again in a moment.'); return null; }
  };
  const send = () => say(text.trim(), true);
  const say = async (t: string, typed = false) => {
    if (!t || busy) return;
    setBusy(true); setError('');
    const tok = await ensure();
    if (!tok) { setBusy(false); return; }
    setS((x) => ({ ...x, msgs: [...x.msgs, { id: -Date.now(), sender: 'visitor', body: t }] })); if (typed) setText('');
    try { fold(await post({ action: 'send', token: tok, text: t, after: live.current.last })); } catch { setError('Your message did not send. Please try again.'); if (typed) setText(t); }
    setBusy(false);
  };
  const person = async () => { const tok = await ensure(); if (tok) try { fold(await post({ action: 'person', token: tok, after: live.current.last })); } catch { setError('We could not reach the server. Try again.'); } };
  const leave = async () => {
    const v = contact.trim();
    if (!v || !s.token) return;
    try { const p = await post({ action: 'contact', token: s.token, email: v }); if (p.ok) { setS((x) => ({ ...x, hasContact: true })); setContact(''); setError(''); } else setError('That did not look like an email address.'); } catch { setError('We could not reach the server. Try again.'); }
  };
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg, padding: space.l }}><Skeleton lines={4} /></View>;
  const shown = s.msgs.filter((m) => m.sender !== 'system');
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={top + BAR}>
      <Frame>
      <ScrollView ref={ref} accessibilityLabel="Messages" onContentSizeChange={follow} contentContainerStyle={{ padding: space.l, gap: space.s }}>
        {!shown.length ? <Text style={{ color: c.text2, fontSize: type.body }}>{hello?.greeting || 'Hi, this is TokenRocket. Ask about launches, community or campaigns. A person from the team can join this chat.'}</Text> : null}
        {shown.map((m) => (
          <View key={m.id} onLayout={place(m.id)} style={{ gap: space.s }}>
          <View style={{ alignSelf: m.sender === 'visitor' ? 'flex-end' : 'flex-start', maxWidth: '85%', backgroundColor: m.sender === 'visitor' ? c.ink : c.card, borderRadius: 14, paddingVertical: space.s, paddingHorizontal: space.m, borderWidth: m.sender === 'visitor' ? 0 : 1, borderColor: c.line }}>
            <Text selectable style={{ color: m.sender === 'visitor' ? c.onInk : c.text, fontSize: type.body }}>{m.body}</Text>
          </View>
          {m.ui?.cards?.length ? <ChatCards cards={m.ui.cards} tastes={tastes} onTaste={taste} onSay={say} onOpen={go} site={SITE} busy={busy} /> : null}
          </View>))}
        <ChatChoices choices={choices} onSay={say} busy={busy} />
        {s.typing ? <Text accessibilityLabel="Typing" style={{ color: c.text2 }}>...</Text> : null}
        {s.status === 'waiting' ? <Text style={{ color: c.text2, fontSize: type.small }}>A team member will join soon.</Text> : null}
        {s.status === 'closed' ? <Text style={{ color: c.text2, fontSize: type.small }}>This chat is closed. Write a message to start again.</Text> : null}
      </ScrollView>
      <View style={{ padding: space.l, gap: space.s, borderTopWidth: 1, borderColor: c.line }}>
        {!s.hasContact && s.token && shown.length > 1 ? <View style={{ gap: space.xs }}><Field label="Your email, in case we get cut off" value={contact} onChangeText={setContact} autoCapitalize="none" keyboardType="email-address" autoComplete="email" /><Button kind="quiet" title="Save" onPress={leave} /></View> : null}
        {error ? <Note kind="bad">{error}</Note> : null}
        <Field label="Your message" value={text} multiline numberOfLines={2} maxLength={2000} placeholder="Ask about launches, community or campaigns"
          onChangeText={(x) => { setText(x); if (s.token) post({ action: 'typing', token: s.token }).catch(() => {}); }} />
        <Button title="Send" onPress={send} busy={busy} disabled={!text.trim()} />
        {s.status === 'ai' ? <Button kind="quiet" title="Talk to a person" onPress={person} /> : null}
      </View>
      </Frame>
    </KeyboardAvoidingView>
  );
}
