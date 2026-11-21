import { useEffect, useState } from 'react';
import { Button, Field, H1, Note, P, Screen, success } from '../ui';
import { api } from '../session';
import type { Project } from '../api';

// A message to the team on one of your projects. A person replies in the Updates tab and by email.
export function Support() {
  const [projects, setProjects] = useState<Project[]>([]); const [pid, setPid] = useState('');
  const [body, setBody] = useState(''); const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  useEffect(() => { api.home().then((r) => { if (r.ok) { setProjects(r.data.projects); setPid(r.data.projects[0]?.id ?? ''); } }); }, []);
  const send = async () => {
    if (!pid) return setMsg({ kind: 'bad', text: 'You have no project to message about yet. Write to us on tokenrocket.ca.' });
    if (body.trim().length < 1) return setMsg({ kind: 'bad', text: 'Write your message first.' });
    setBusy(true);
    const r = await api.message(pid, body.trim());
    setBusy(false);
    if (r.ok) { setBody(''); success(); setMsg({ kind: 'ok', text: 'Sent. The team is told at once and replies here and by email.' }); } else setMsg({ kind: 'bad', text: r.error });
  };
  return (
    <Screen>
      <H1>Message the team</H1>
      <P quiet>About your project: a question, a change or a file. Never send a seed phrase or private key; we never need one.</P>
      {projects.length > 1 ? projects.map((p) => <Button key={p.id} kind={p.id === pid ? 'primary' : 'quiet'} title={p.project_name} onPress={() => setPid(p.id)} />) : null}
      <Field label="Your message" value={body} onChangeText={setBody} multiline numberOfLines={5} maxLength={4000} returnKeyType="send" enterKeyHint="send" style={{ minHeight: 120, textAlignVertical: 'top' }} />
      <Button title="Send" onPress={send} busy={busy} />
      {msg && <Note kind={msg.kind}>{msg.text}</Note>}
    </Screen>
  );
}
