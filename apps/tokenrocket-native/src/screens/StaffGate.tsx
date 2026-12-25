import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Button, Card, H1, Note, P, Screen } from '../ui';
import { askOnce, due, onAnswer, unlocked, type Answer } from '../lock';

// Staff views open only after Face ID, a fingerprint or the phone's passcode, every time the app comes back after a
// minute away. A phone with no screen lock at all cannot open staff views: anyone holding it would be signed in as staff.

async function question(): Promise<Answer> {
  if ((await LocalAuthentication.getEnrolledLevelAsync()) === LocalAuthentication.SecurityLevel.NONE) return 'nolock';
  const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock staff views', fallbackLabel: 'Use passcode' });
  if (r.success) unlocked();
  return r.success ? 'open' : 'failed';
}
export function StaffGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'ask' | Answer>(due() ? 'ask' : 'open');
  const ask = useCallback(async () => {
    if (due()) await askOnce(question); else setState('open');
  }, []);
  useEffect(() => onAnswer(setState), []);
  useEffect(() => { Promise.resolve().then(ask); }, [ask]);
  useEffect(() => {
    const s = AppState.addEventListener('change', (a) => { if (a === 'active' && due()) { setState('ask'); ask(); } });
    return () => s.remove();
  }, [ask]);
  if (state === 'open') return <>{children}</>;
  return (
    <Screen>
      <Card>
        <H1>Staff views are locked</H1>
        {state === 'nolock' ? <Note kind="warn">Set a screen lock on this phone (a passcode, Face ID or fingerprint) to open staff views.</Note>
          : state === 'failed' ? <Note kind="bad">Not unlocked. Try again.</Note>
          : <P quiet>Unlock with Face ID, fingerprint or the phone passcode.</P>}
        <Button title="Unlock" onPress={ask} />
      </Card>
    </Screen>
  );
}
