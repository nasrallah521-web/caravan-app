import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AdminGate, allFinite, NumField, SaveBar, useSettingsDraft } from '@/components/admin';
import { Button, Card, Field, Label, Muted, Screen } from '@/components/ui';
import { loc } from '@/i18n';
import type { FixedRoute } from '@/lib/types';

export default function RoutesAdmin() {
  const { t } = useTranslation('admin');
  return (
    <>
      <Stack.Screen options={{ title: t('menuRoutes') }} />
      <AdminGate>
        <Editor />
      </AdminGate>
    </>
  );
}

const newId = () => `route-${Date.now().toString(36)}`;

function Editor() {
  const { t, i18n } = useTranslation('admin');
  const { draft, update, commit, state } = useSettingsDraft();
  const classes = [...draft.classes].sort((a, b) => a.sort - b.sort);
  const setRoute = (id: string, fn: (r: FixedRoute) => FixedRoute) =>
    update((d) => ({ ...d, fixedRoutes: d.fixedRoutes.map((r) => (r.id === id ? fn(r) : r)) }));

  const valid = draft.fixedRoutes.every(
    (r) => r.name.en.trim() && Object.values(r.prices).every((p) => allFinite(p.customer, p.vehicle) && p.vehicle <= p.customer),
  );

  return (
    <Screen>
      {draft.fixedRoutes.map((r) => (
        <Card key={r.id}>
          <Field label={t('nameAr')} value={r.name.ar ?? ''} onChangeText={(v) => setRoute(r.id, (x) => ({ ...x, name: { ...x.name, ar: v } }))} />
          <Field label={t('nameEn')} value={r.name.en} onChangeText={(v) => setRoute(r.id, (x) => ({ ...x, name: { ...x.name, en: v } }))} />
          {classes.map((c) => {
            const p = r.prices[c.id] ?? { customer: 0, vehicle: 0 };
            const set = (k: 'customer' | 'vehicle', n: number | null) =>
              setRoute(r.id, (x) => ({ ...x, prices: { ...x.prices, [c.id]: { ...p, [k]: n ?? NaN } } }));
            const margin = p.customer - p.vehicle;
            return (
              <Card key={c.id} style={{ padding: 12 }}>
                <Label>{loc(c.name, i18n.language)}</Label>
                <NumField label={t('customerPrice')} suffix={t('egp')} value={p.customer} onChange={(n) => set('customer', n)} />
                <NumField label={t('vehiclePrice')} suffix={t('egp')} value={p.vehicle} onChange={(n) => set('vehicle', n)} />
                {Number.isFinite(margin) ? (
                  <Muted style={margin < 0 ? { color: '#B3261E' } : undefined}>{t('margin', { amount: `${margin} ${t('egp')}` })}</Muted>
                ) : null}
              </Card>
            );
          })}
          <Button variant="danger" title={t('remove')} onPress={() => update((d) => ({ ...d, fixedRoutes: d.fixedRoutes.filter((x) => x.id !== r.id) }))} />
        </Card>
      ))}
      <Button
        variant="secondary"
        title={t('addRoute')}
        onPress={() => update((d) => ({ ...d, fixedRoutes: [...d.fixedRoutes, { id: newId(), name: { en: '', ar: '' }, prices: {} }] }))}
      />
      <SaveBar state={state} onSave={() => commit(Boolean(valid))} />
    </Screen>
  );
}
