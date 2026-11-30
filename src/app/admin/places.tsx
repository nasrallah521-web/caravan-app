import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AdminGate, allFinite, NumField, SaveBar, useSettingsDraft } from '@/components/admin';
import { Button, Card, Field, Screen } from '@/components/ui';
import type { Place } from '@/lib/types';

export default function PlacesAdmin() {
  const { t } = useTranslation('admin');
  return (
    <>
      <Stack.Screen options={{ title: t('menuPlaces') }} />
      <AdminGate>
        <Editor />
      </AdminGate>
    </>
  );
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}`;

function Editor() {
  const { t } = useTranslation('admin');
  const { draft, update, commit, state } = useSettingsDraft();
  const setPlace = (id: string, fn: (p: Place) => Place) =>
    update((d) => ({ ...d, places: d.places.map((p) => (p.id === id ? fn(p) : p)) }));

  const valid = draft.places.every((p) => p.name.en.trim() && allFinite(p.km, p.tolls));

  return (
    <Screen>
      {draft.places.map((p) => (
        <Card key={p.id}>
          <Field label={t('nameAr')} value={p.name.ar ?? ''} onChangeText={(v) => setPlace(p.id, (x) => ({ ...x, name: { ...x.name, ar: v } }))} />
          <Field label={t('nameEn')} value={p.name.en} onChangeText={(v) => setPlace(p.id, (x) => ({ ...x, name: { ...x.name, en: v } }))} />
          <NumField label={t('km')} suffix="km" value={p.km} onChange={(n) => setPlace(p.id, (x) => ({ ...x, km: n ?? NaN }))} />
          <NumField label={t('tolls')} suffix={t('egp')} value={p.tolls} onChange={(n) => setPlace(p.id, (x) => ({ ...x, tolls: n ?? NaN }))} />
          <Button variant="danger" title={t('remove')} onPress={() => update((d) => ({ ...d, places: d.places.filter((x) => x.id !== p.id) }))} />
        </Card>
      ))}
      <Button
        variant="secondary"
        title={t('addPlace')}
        onPress={() => update((d) => ({ ...d, places: [...d.places, { id: newId('place'), name: { en: '', ar: '' }, km: 0, tolls: 0 }] }))}
      />
      <SaveBar state={state} onSave={() => commit(Boolean(valid))} />
    </Screen>
  );
}
