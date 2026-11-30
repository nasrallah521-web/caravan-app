import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AdminGate, MenuLink } from '@/components/admin';
import { Button, Screen } from '@/components/ui';
import { store } from '@/lib/store';
import { useStoreQuery } from '@/lib/useStore';

export default function AdminHome() {
  const { t } = useTranslation('admin');
  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <AdminGate>
        <Menu />
      </AdminGate>
    </>
  );
}

function Menu() {
  const { t } = useTranslation('admin');
  const { data: captains } = useStoreQuery(() => store.listCaptains());
  const pending = (captains ?? []).filter((c) => c.approval === 'pending').length;
  return (
    <Screen>
      <MenuLink title={t('menuCaptains')} note={pending ? t('pendingCount', { count: pending }) : undefined} href="/admin/captains" />
      <MenuLink title={t('menuPricing')} href="/admin/pricing" />
      <MenuLink title={t('menuPlaces')} href="/admin/places" />
      <MenuLink title={t('menuRoutes')} href="/admin/routes" />
      <MenuLink title={t('menuCurrencies')} href="/admin/currencies" />
      <Button variant="secondary" title={t('signOut')} onPress={() => store.adminSignOut()} />
    </Screen>
  );
}
