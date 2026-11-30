import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AdminGate, allFinite, NumField, SaveBar, Toggle, useSettingsDraft } from '@/components/admin';
import { Card, Screen, Title } from '@/components/ui';
import type { PaymentMethod } from '@/lib/types';

export default function CurrenciesAdmin() {
  const { t } = useTranslation('admin');
  return (
    <>
      <Stack.Screen options={{ title: t('menuCurrencies') }} />
      <AdminGate>
        <Editor />
      </AdminGate>
    </>
  );
}

function Editor() {
  const { t } = useTranslation('admin');
  const { draft, update, commit, state } = useSettingsDraft();
  const has = (m: PaymentMethod) => draft.paymentMethods.includes(m);
  const toggle = (m: PaymentMethod, on: boolean) =>
    update((d) => ({ ...d, paymentMethods: on ? [...new Set([...d.paymentMethods, m])] : d.paymentMethods.filter((x) => x !== m) }));

  const valid = draft.paymentMethods.length > 0 && draft.currencies.every((c) => allFinite(c.egpRate) && c.egpRate > 0);

  return (
    <Screen>
      <Card>
        <Title>{t('menuCurrencies')}</Title>
        {draft.currencies
          .filter((c) => c.code !== 'EGP')
          .map((c) => (
            <NumField
              key={c.code}
              label={t('rate', { code: c.code })}
              suffix={t('egp')}
              value={c.egpRate}
              onChange={(n) => update((d) => ({ ...d, currencies: d.currencies.map((x) => (x.code === c.code ? { ...x, egpRate: n ?? NaN } : x)) }))}
            />
          ))}
      </Card>
      <Card>
        <Toggle label={t('cashOn')} value={has('cash')} onChange={(v) => toggle('cash', v)} />
        <Toggle label={t('onlineOn')} value={has('online')} onChange={(v) => toggle('online', v)} />
        <Toggle label={t('testMode')} value={draft.paymentTestMode} onChange={(v) => update((d) => ({ ...d, paymentTestMode: v }))} />
      </Card>
      <SaveBar state={state} onSave={() => commit(valid)} />
    </Screen>
  );
}
