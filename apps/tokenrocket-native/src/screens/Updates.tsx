import { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, Text } from 'react-native';
import type { Update } from '../api';
import { api } from '../session';
import { Card, Empty, Enter, Note, P, Screen, Skeleton, useTheme } from '../ui';
import { HIT, space } from '../theme';

const title = (code: string) => code.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export function Updates() {
  const { c } = useTheme();
  const [rows, setRows] = useState<Update[] | null>(null); const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await api.updates(); if (r.ok) { setRows(r.data.updates); setErr(null); } else setErr(r.error); }, []);
  useEffect(() => { Promise.resolve().then(load); }, [load]);
  return (
    <Screen>
      {err ? <Note kind="bad">{err}</Note> : null}
      {rows === null ? <Skeleton rows={5} height={64} /> : (
        <FlatList data={rows} keyExtractor={(r, i) => `${r.at}${i}`} contentContainerStyle={{ gap: space.m }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
          ListEmptyComponent={<Empty title="All caught up" body="Proposals, invoices, milestones and replies from our team show here as they happen." />}
          renderItem={({ item, index }) => (
            <Enter index={index}>
              <Pressable accessibilityRole="link" style={{ minHeight: HIT }} onPress={() => Linking.openURL('https://tokenrocket.ca/account/updates')}>
                <Card><Text numberOfLines={3} style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{title(item.code)}</Text><P quiet>{new Date(item.at).toLocaleString()}</P></Card>
              </Pressable>
            </Enter>
          )} />
      )}
    </Screen>
  );
}
