import { useCallback, useEffect, useRef, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { ActResult, Block } from '@almash/kit/native-app/view';
import { views } from '../session';
import { isId, newId, stillNeeded } from '../site-logic';
import { solve } from '../bot-check';
import { Done } from '@almash/kit/native-app/Done';
import { FormVoice } from '@almash/kit/native-app/voice-slot';
import { useUnsentForm } from '@almash/kit/leads/app';
import { unsent } from '../unsent';
import { APPLE_RELAY_NOTE, isAppleRelay } from '@almash/kit/forms/apple-relay';
import { Button, Card, Field, Note, P, space, success, type, useTheme } from '../ui';

// The enquiry form, native: the website's fields, the same missing-field words, "Save and finish later", and the same server write
// (POST /v/contact?act=send). The website's bot check needs a web page, so the phone does the app's own one while the person types
// (bot-check.ts), and the write carries this install's id (see src/server/mobile-views/site.ts).
type Form = Extract<Block, { t: 'form' }>;
const KEY = 'tokenrocket.install';
export async function installId(): Promise<string> {
  const have = await SecureStore.getItemAsync(KEY).catch(() => null);
  if (isId(have)) return have;
  const id = newId();
  await SecureStore.setItemAsync(KEY, id).catch(() => {});
  return id;
}

export function EnquiryForm({ form, kind, path }: { form: Form; kind: 'home' | 'contact' | 'service'; path: string }) {
  const { c } = useTheme();
  const [v, setV] = useState<Record<string, unknown>>(() => Object.fromEntries(form.fields.map((f) => [f.id, f.kind === 'switch' ? !!f.value : (f as { value?: string }).value ?? ''])));
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [saved, setSaved] = useState<'' | 'saving' | 'sent'>('');
  const [problem, setProblem] = useState('');
  const [done, setDone] = useState('');
  const set = (id: string, x: unknown) => setV((o) => ({ ...o, [id]: x }));
  const busy = useRef(false);
  const ours = !form.submit.params?.page;   // a personal page's enquiry goes to that person, not to us
  const keep = useUnsentForm(unsent, kind, path, { name: String(v.name ?? ''), email: String(v.email ?? '') });
  // the bot check: asked for when the form is first touched, good for one send or save within half an hour
  const proof = useRef<{ at: number; done: Promise<{ question: string; answer: string } | null> } | null>(null);
  const check = useCallback(() => {
    if (proof.current && Date.now() - proof.current.at < 25 * 60_000) return proof.current.done;
    const done = views.post<{ question: string; bits: number }>('/v/contact?act=check').then(async (r) => { const answer = r.ok ? await solve(r.data.question, r.data.bits) : null; return r.ok && answer ? { question: r.data.question, answer } : null; });
    proof.current = { at: Date.now(), done };
    return done;
  }, []);
  const touched = Object.values(v).some((x) => typeof x === 'string' && x.length > 0);
  useEffect(() => { if (touched) check(); }, [touched, check]);
  const body = async () => { const p = await check(); proof.current = null; return { ...v, ...form.submit.params, ...p, form: kind, path, install: await installId() }; };
  async function send() {
    const missing = stillNeeded(form.fields, v);
    if (missing.length) { setProblem(`Still needed: ${missing.join(', ')}.`); return; }
    if (busy.current) return;
    busy.current = true; setStatus('sending'); setProblem('');
    const r = await views.post<ActResult>('/v/contact?act=send', await body());
    busy.current = false;
    if (r.ok) { if (ours) keep.sent(); setDone(r.data.message ?? "Sent! We'll be in touch."); setStatus('sent'); success(); }
    else { setProblem(r.error); setStatus('idle'); }
  }
  async function saveLater() {
    if (!String(v.email ?? '').trim()) { setProblem('Add your email address first, so we know where to send the link.'); return; }
    setSaved('saving'); setProblem('');
    const r = await views.post<ActResult>('/v/contact?act=save', await body());
    if (r.ok) setSaved('sent'); else { setSaved(''); setProblem(r.error); }
  }
  if (status === 'sent') return <Card><Text accessibilityRole="header" style={{ color: c.text, fontSize: type.h2, fontWeight: '700' }}>Sent! We'll be in touch.</Text><P quiet>{done.replace(/^Sent! We'll be in touch\.\s*/, '')}</P></Card>;
  const services = form.fields.filter((f) => f.id.startsWith('svc:'));
  const one = (f: Form['fields'][number]) => {
    if (f.kind === 'switch') return null;
    if (f.kind === 'select') return (
      <View key={f.id} style={{ gap: space.xs }}>
        <Text style={{ color: c.text2, fontSize: type.small, fontWeight: '600' }}>{f.label}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {f.options.map((o) => <Button key={o.value} kind={v[f.id] === o.value ? 'primary' : 'quiet'} title={o.label} onPress={() => set(f.id, v[f.id] === o.value && !f.required ? '' : o.value)} />)}
        </View>
      </View>);
    const k = f.kind;
    return <View key={f.id} style={{ gap: space.xs }}><Field label={f.label} value={String(v[f.id] ?? '')} onChangeText={(x) => set(f.id, x)} onBlur={ours && (f.id === 'name' || k === 'email') ? keep.left : undefined} multiline={k === 'long'} numberOfLines={k === 'long' ? 4 : 1}
      keyboardType={k === 'email' ? 'email-address' : 'default'} autoCapitalize={k === 'email' ? 'none' : 'sentences'} autoComplete={k === 'email' ? 'email' : f.id === 'name' ? 'name' : 'off'}
      maxLength={f.id === 'message' ? 4000 : f.id === 'email' ? 254 : 200} placeholder={k === 'date' ? 'YYYY-MM-DD' : 'hint' in f ? f.hint : undefined} />{k === 'email' && isAppleRelay(String(v[f.id] ?? '')) ? <Note kind="warn">{APPLE_RELAY_NOTE}</Note> : null}</View>;
  };
  const sw = (f: Form['fields'][number]) => f.kind === 'switch' ? (
    <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 44 }}>
      <Text style={{ flex: 1, color: c.text, fontSize: type.body }}>{f.label}</Text>
      <Switch style={{ alignSelf: 'center' }} value={!!v[f.id]} onValueChange={(x) => set(f.id, x)} accessibilityLabel={f.label} />
    </View>) : null;
  const before = form.fields.filter((f) => !f.id.startsWith('svc:') && f.id !== 'consent' && !['telegram', 'heard_from', 'message'].includes(f.id));
  const after = form.fields.filter((f) => ['telegram', 'heard_from', 'message'].includes(f.id));
  return (
    <View style={{ gap: space.m }}>
      <FormVoice fields={form.fields.filter((f) => !f.id.startsWith('svc:'))} values={v} onFill={(got) => setV((o) => ({ ...o, ...got }))} />
      {before.map(one)}
      {services.length ? <View style={{ gap: space.xs }}><Text style={{ color: c.text2, fontSize: type.small, fontWeight: '600' }}>Services you want help with (optional)</Text>{services.map(sw)}</View> : null}
      {after.map(one)}
      {form.fields.filter((f) => f.id === 'consent').map(sw)}
      <Button title={status === 'sending' ? 'Sending...' : form.submit.label} onPress={send} busy={status === 'sending'} />
      <Button kind="quiet" title={saved === 'saving' ? 'Saving...' : 'Save and finish later'} onPress={saveLater} disabled={saved === 'saving'} />
      {saved === 'sent' ? <Done>Saved. We emailed you a link to pick this up again.</Done> : null}
      {problem ? <Note kind="bad">{problem}</Note> : null}
    </View>
  );
}
