import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Muted, Option, Screen, Text } from '@/components/ui';
import { isRTL, LANGUAGE_NAMES, RESOURCES, setLanguage, type LangCode } from '@/i18n';
import { useSettings } from '@/lib/settings';

export default function LanguageScreen() {
  const { t, i18n } = useTranslation();
  const settings = useSettings();
  // Only languages the admin enabled AND that have a translation file.
  const langs = settings.languages.filter((l): l is LangCode => l in RESOURCES);

  return (
    <Screen>
      {langs.map((l) => (
        <Option
          key={l}
          selected={i18n.language === l}
          onPress={async () => {
            const needsRestart = isRTL(l) !== isRTL(i18n.language);
            await setLanguage(l);
            if (!needsRestart) router.back();
          }}>
          <Text bold style={{ fontSize: 17 }}>{LANGUAGE_NAMES[l] ?? l}</Text>
        </Option>
      ))}
      <Muted>{t('language.restart')}</Muted>
    </Screen>
  );
}
