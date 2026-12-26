import { useCallback, useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import type { NotifyPrefs } from '../api';
import { api, biometricOn, setBiometric, setToken } from '../session';
import { turnOffAlerts, turnOnAlerts } from '../push';
import { sessionChanged } from '../account-paths';
import { Done } from '@almash/kit/native-app/Done';
import { Button, Card, Field, PageTitle, H2, Note, P, Reveal, Screen, Skeleton, success, useTheme, space } from '../ui';

// The client's Notifications tab (the website's /account/notifications) plus what only a phone has: app alerts on this
// phone and Face ID or fingerprint unlock. Invoices, receipts, payment instructions, agreements and sign-in links are
// locked: they always arrive. Sign out ends this phone's session in the database.
const CHANNEL = { email: 'Email', push: 'App' } as const;
const FREQ = [['instant', 'As it happens'], ['daily', 'One email a day'], ['weekly', 'One email a week']] as const;
export function Settings(_: { path?: string }) {
  const { c } = useTheme();
  const [p, setP] = useState<NotifyPrefs | null>(null); const [bio, setBio] = useState(false);
  const [qf, setQf] = useState(''); const [qt, setQt] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setMsg(null);
    api.notifications().then((r) => { if (r.ok) { setP(r.data); setQf(r.data.quiet_from === null ? '' : String(r.data.quiet_from)); setQt(r.data.quiet_to === null ? '' : String(r.data.quiet_to)); } else setMsg({ kind: 'bad', text: r.error }); });
    biometricOn().then(setBio);
  }, []);
  useEffect(() => { Promise.resolve().then(load); }, [load]);
  const flip = (topic: string, ch: keyof typeof CHANNEL) => setP((x) => x && { ...x, topics: x.topics.map((t) => (t.topic === topic ? { ...t, [ch]: !t[ch] } : t)) });
  const hr = (v: string) => (/^([0-9]|1[0-9]|2[0-3])$/.test(v.trim()) ? Number(v.trim()) : null);
  const bad = [qf, qt].some((v) => v.trim() !== '' && hr(v) === null);
  async function save() {
    if (!p) return;
    setBusy(true);
    const r = await api.saveNotifications({ frequency: p.frequency, quiet_from: hr(qf), quiet_to: hr(qt), email: p.topics.filter((t) => t.email).map((t) => t.topic), push: p.topics.filter((t) => t.push).map((t) => t.topic) });
    setBusy(false);
    setMsg(r.ok ? { kind: 'ok', text: 'Saved.' } : { kind: 'bad', text: r.error });
    if (r.ok) success();
  }
  const row = { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m } as const;
  return (
    <Screen>
      <PageTitle>Notifications</PageTitle>
      <Reveal i={0}><Card>
        <H2>What we tell you about</H2>
        <P quiet>Pick what you want, by email and in the app. Locked items always reach you, because they are about money, agreements or your sign-in.</P>
        {p === null ? <Skeleton lines={4} /> : p.topics.map((t) => (
          <View key={t.topic} style={{ gap: space.xs }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{t.label}{t.locked ? <Text style={{ color: c.text2, fontWeight: '400' }}> (always sent)</Text> : null}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.l }}>
              {(Object.keys(CHANNEL) as Array<keyof typeof CHANNEL>).map((ch) => (
                <View key={ch} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                  <Switch style={{ alignSelf: 'center' }} value={t[ch] || t.locked} disabled={t.locked} onValueChange={() => flip(t.topic, ch)} accessibilityLabel={`${t.label} ${ch === 'email' ? 'by email' : 'in the app'}`} />
                  <Text style={{ color: c.text2 }}>{CHANNEL[ch]}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </Card></Reveal>
      <Reveal i={1}><Card>
        <H2>When</H2>
        {p ? <>
          <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>How often</Text>
          <View style={{ flexDirection: 'row', gap: space.s, flexWrap: 'wrap' }}>
            {FREQ.map(([f, label]) => <Button key={f} kind={p.frequency === f ? 'primary' : 'quiet'} title={label} onPress={() => setP({ ...p, frequency: f })} />)}
          </View>
          <Field label="Quiet from (hour, 0 to 23)" value={qf} onChangeText={setQf} keyboardType="number-pad" maxLength={2} placeholder="No quiet hours" />
          <Field label="Quiet until (hour, 0 to 23)" value={qt} onChangeText={setQt} keyboardType="number-pad" maxLength={2} placeholder="No quiet hours" />
          <P quiet>Times are Toronto time. A daily or weekly digest arrives at 08:00 (Mondays for weekly). Locked items ignore these settings.</P>
        </> : <Skeleton lines={2} />}
        {bad ? <Text style={{ color: c.text2 }}>Still needed: an hour from 0 to 23, or leave it empty</Text> : null}
        {p ? <Button title="Save notifications" onPress={save} busy={busy} disabled={bad} /> : msg ? <Button title="Try again" onPress={load} /> : null}
        {msg ? msg.kind === 'ok' ? <Done tap={false}>{msg.text}</Done> : <Note kind="bad">{msg.text}</Note> : null}
      </Card></Reveal>
      <Reveal i={2}><Card>
        <H2>This phone</H2>
        <Button title="Turn alerts on" onPress={async () => { const r = await turnOnAlerts(); setMsg({ kind: r.ok ? 'ok' : 'bad', text: r.message }); }} />
        <Button kind="quiet" title="Stop alerts on this phone" onPress={async () => { await turnOffAlerts().then(() => setMsg({ kind: 'ok', text: 'Alerts are off for this phone.' }), () => setMsg({ kind: 'bad', text: 'That did not work. Try again.' })); }} />
        <View style={row}>
          <Text style={{ flex: 1, fontSize: 16, color: c.text }}>Unlock with Face ID or fingerprint</Text>
          <Switch style={{ alignSelf: 'center' }} value={bio} onValueChange={async (v) => { if (await setBiometric(v)) setBio(v); else setMsg({ kind: 'bad', text: 'Set up Face ID or a fingerprint in the phone settings first, then try again.' }); }} accessibilityLabel="Unlock with Face ID or fingerprint" />
        </View>
      </Card></Reveal>
      <Reveal i={3}><Card>
        <P quiet>To delete your account, open Profile.</P>
        <Button kind="quiet" title="Sign out" onPress={async () => { await turnOffAlerts().catch(() => null); await api.signOut().catch(() => null); await setToken(null); sessionChanged(); }} />
      </Card></Reveal>
    </Screen>
  );
}
