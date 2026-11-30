import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AdminGate, allFinite, NumField, SaveBar, Toggle, useSettingsDraft } from '@/components/admin';
import { Card, Screen, Text, Title } from '@/components/ui';
import { loc } from '@/i18n';

export default function PricingAdmin() {
  const { t } = useTranslation('admin');
  return (
    <>
      <Stack.Screen options={{ title: t('menuPricing') }} />
      <AdminGate>
        <Editor />
      </AdminGate>
    </>
  );
}

function Editor() {
  const { t, i18n } = useTranslation('admin');
  const { draft, update, commit, state } = useSettingsDraft();
  const egp = t('egp');
  const classes = [...draft.classes].sort((a, b) => a.sort - b.sort);

  const valid =
    allFinite(draft.airportParkingFee, draft.commission.defaultPct, ...Object.values(draft.commission.byClass)) &&
    draft.classes.every((c) => allFinite(c.seats, c.bags, c.minModelYear) && c.seats >= 1) &&
    Object.values(draft.pricing).every((p) => allFinite(p.base, p.perKm, p.minFare));

  return (
    <Screen>
      <Card>
        <Title>{t('general')}</Title>
        <NumField label={t('parking')} suffix={egp} value={draft.airportParkingFee} onChange={(n) => update((d) => ({ ...d, airportParkingFee: n ?? NaN }))} />
        <NumField
          label={t('defaultCommission')}
          suffix="%"
          value={draft.commission.defaultPct}
          onChange={(n) => update((d) => ({ ...d, commission: { ...d.commission, defaultPct: n ?? NaN } }))}
        />
      </Card>

      {classes.map((c) => {
        const p = draft.pricing[c.id] ?? { base: 0, perKm: 0, minFare: 0 };
        const setP = (k: keyof typeof p, n: number | null) =>
          update((d) => ({ ...d, pricing: { ...d.pricing, [c.id]: { ...p, [k]: n ?? NaN } } }));
        const setC = (k: 'seats' | 'bags' | 'minModelYear', n: number | null) =>
          update((d) => ({ ...d, classes: d.classes.map((x) => (x.id === c.id ? { ...x, [k]: n ?? NaN } : x)) }));
        return (
          <Card key={c.id}>
            <Text bold style={{ fontSize: 18 }}>{loc(c.name, i18n.language)}</Text>
            <NumField label={t('base')} suffix={egp} value={p.base} onChange={(n) => setP('base', n)} />
            <NumField label={t('perKm')} suffix={egp} value={p.perKm} onChange={(n) => setP('perKm', n)} />
            <NumField label={t('minFare')} suffix={egp} value={p.minFare} onChange={(n) => setP('minFare', n)} />
            <NumField
              label={t('classCommission')}
              suffix="%"
              optional
              value={draft.commission.byClass[c.id] ?? null}
              onChange={(n) =>
                update((d) => {
                  const byClass = { ...d.commission.byClass };
                  if (n == null) delete byClass[c.id];
                  else byClass[c.id] = n;
                  return { ...d, commission: { ...d.commission, byClass } };
                })
              }
            />
            <NumField label={t('seats')} value={c.seats} onChange={(n) => setC('seats', n)} />
            <NumField label={t('bags')} value={c.bags} onChange={(n) => setC('bags', n)} />
            <NumField label={t('minModelYear')} value={c.minModelYear} onChange={(n) => setC('minModelYear', n)} />
            <Toggle
              label={t('active')}
              value={c.active}
              onChange={(v) => update((d) => ({ ...d, classes: d.classes.map((x) => (x.id === c.id ? { ...x, active: v } : x)) }))}
            />
          </Card>
        );
      })}
      <SaveBar state={state} onSave={() => commit(valid)} />
    </Screen>
  );
}
