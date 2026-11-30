import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AdminGate } from '@/components/admin';
import { Button, Card, Field, Muted, Row, Screen, Text } from '@/components/ui';
import { loc } from '@/i18n';
import { useSettings } from '@/lib/settings';
import { store } from '@/lib/store';
import type { CaptainRecord } from '@/lib/types';
import { useStoreQuery } from '@/lib/useStore';
import { colors } from '@/theme';

export default function CaptainsAdmin() {
  const { t } = useTranslation('admin');
  return (
    <>
      <Stack.Screen options={{ title: t('menuCaptains') }} />
      <AdminGate>
        <List />
      </AdminGate>
    </>
  );
}

const ORDER = { pending: 0, rejected: 1, approved: 2 } as const;

function List() {
  const { t } = useTranslation('admin');
  const { data, error, refresh } = useStoreQuery(() => store.listCaptains());
  const list = [...(data ?? [])].sort((a, b) => ORDER[a.approval] - ORDER[b.approval]);
  return (
    <Screen>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      {data && data.length === 0 ? <Muted>{t('noCaptains')}</Muted> : null}
      {list.map((c) => (
        <Item key={c.id} c={c} onDone={refresh} />
      ))}
    </Screen>
  );
}

function Item({ c, onDone }: { c: CaptainRecord; onDone: () => void }) {
  const { t, i18n } = useTranslation('admin');
  const s = useSettings();
  const [note, setNote] = useState(c.approvalNote ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const cls = s.classes.find((x) => x.id === c.classId);
  const tooOld = cls && c.modelYear < cls.minModelYear;
  const statusColor = c.approval === 'approved' ? colors.success : c.approval === 'rejected' ? colors.danger : colors.goldDeep;
  const statusText = c.approval === 'approved' ? t('statusApproved') : c.approval === 'rejected' ? t('statusRejected') : t('statusPending');

  async function review(approval: 'approved' | 'rejected') {
    setBusy(true);
    setErr('');
    try {
      await store.reviewCaptain(c.id, approval, approval === 'rejected' ? note.trim() : '');
      onDone();
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card selected={c.approval === 'pending'}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text bold style={{ fontSize: 17 }}>{c.name}</Text>
        <Text bold style={{ color: statusColor }}>{statusText}</Text>
      </Row>
      <Muted>{c.phone}</Muted>
      <Text>
        {loc(cls?.name, i18n.language)} · {c.vehicleModel} {c.modelYear} · {c.plate}
      </Text>
      {tooOld ? <Text style={{ color: colors.danger }}>{t('tooOld', { year: cls!.minModelYear })}</Text> : null}
      <Muted>
        {t('tourismLicense')}: {c.tourismLicenseNo || '-'} · {t('tourismCard')}: {c.tourismCardNo || '-'}
      </Muted>
      {c.approval !== 'approved' ? <Field label={t('rejectNote')} value={note} onChangeText={setNote} /> : null}
      {err ? <Text style={{ color: colors.danger }}>{err}</Text> : null}
      <Row style={{ flexWrap: 'nowrap' }}>
        {c.approval !== 'approved' ? (
          <View style={{ flex: 1 }}>
            <Button title={t('approve')} onPress={() => review('approved')} disabled={busy} />
          </View>
        ) : null}
        {c.approval !== 'rejected' ? (
          <View style={{ flex: 1 }}>
            <Button variant="danger" title={t('reject')} onPress={() => review('rejected')} disabled={busy} />
          </View>
        ) : null}
      </Row>
    </Card>
  );
}
