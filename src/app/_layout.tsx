import { IBMPlexSansArabic_400Regular, IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic';
import { Montserrat_600SemiBold, Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { initI18n } from '@/i18n';
import { SettingsProvider } from '@/lib/settings';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Montserrat_600SemiBold,
    Montserrat_800ExtraBold,
    IBMPlexSansArabic_400Regular,
    IBMPlexSansArabic_600SemiBold,
  });
  const [i18nReady, setI18nReady] = useState(false);

  useEffect(() => {
    initI18n().finally(() => setI18nReady(true));
  }, []);

  const ready = fontsLoaded && i18nReady;
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <SettingsProvider>
      <StatusBar style="light" />
      <Screens />
    </SettingsProvider>
  );
}

const tab = { headerBackVisible: false, animation: 'none', gestureEnabled: false } as const;

function Screens() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.green },
        headerTintColor: colors.sand,
        headerTitleStyle: { color: colors.sand },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="language" options={{ title: t('language.title'), presentation: 'modal' }} />
      <Stack.Screen name="book" options={{ title: t('ui.bookTransfer') }} />
      <Stack.Screen name="trips" options={{ title: t('tabs.bookings'), ...tab }} />
      <Stack.Screen name="support" options={{ title: t('tabs.support'), ...tab }} />
      <Stack.Screen name="profile" options={{ title: t('tabs.profile'), ...tab }} />
      <Stack.Screen name="booking/[id]" options={{ title: t('trip.title') }} />
      <Stack.Screen name="sign/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="captain" options={{ title: t('captain.title') }} />
    </Stack>
  );
}
