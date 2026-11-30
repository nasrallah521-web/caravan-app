import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Field, Muted, Screen, Text, Title } from '@/components/ui';
import { useSaveSettings, useSettings } from '@/lib/settings';
import { store, useMode } from '@/lib/store';
import type { AppSettings } from '@/lib/types';
import { useStoreQuery } from '@/lib/useStore';
import { colors, radius, space } from '@/theme';

/** Shows children only to a signed-in platform admin; otherwise a sign-in form. */
export function AdminGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation('admin');
  const mode = useMode();
  const { data: ok, loaded, refresh } = useStoreQuery(() => store.isAdmin(), mode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loaded) return <Screen><Muted>…</Muted></Screen>;
  if (ok) return <>{children}</>;

  async function signIn() {
    setBusy(true);
    setError('');
    try {
      await store.adminSignIn(email.trim(), password);
      if (!(await store.isAdmin())) {
        setError(t('notAdmin'));
        await store.adminSignOut();
      }
      refresh();
    } catch (e) {
      setError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>{t('signInTitle')}</Title>
      <Muted>{mode === 'connector' ? t('connectorSignInNote') : mode === 'demo' ? t('demoSignInNote') : t('signInNote')}</Muted>
      {mode !== 'connector' ? (
        <>
          <Field label={t('email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label={t('password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
        </>
      ) : null}
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <Button title={mode === 'connector' ? t('enter') : t('signIn')} onPress={signIn} disabled={busy} />
    </Screen>
  );
}

/** Edit a copy of the settings and save it in one go. */
export function useSettingsDraft() {
  const settings = useSettings();
  const save = useSaveSettings();
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'invalid' | string>('idle');

  const update = (fn: (d: AppSettings) => AppSettings) => {
    setDraft((d) => fn(structuredClone(d)));
    setState('idle');
  };

  async function commit(valid: boolean) {
    if (!valid) return setState('invalid');
    setState('saving');
    try {
      await save(draft);
      setState('saved');
    } catch (e) {
      setState(String((e as Error).message ?? e));
    }
  }
  return { draft, update, commit, state };
}

export function SaveBar({ state, onSave }: { state: string; onSave: () => void }) {
  const { t } = useTranslation('admin');
  const msg =
    state === 'saved' ? t('saved') : state === 'saving' ? t('saving') : state === 'invalid' ? t('invalid') : state !== 'idle' ? state : '';
  return (
    <View style={{ gap: space(2), marginTop: space(2) }}>
      {msg ? <Text bold style={{ color: state === 'saved' ? colors.success : state === 'saving' ? colors.inkMuted : colors.danger }}>{msg}</Text> : null}
      <Button title={t('save')} onPress={onSave} disabled={state === 'saving'} />
    </View>
  );
}

const isNum = (s: string) => s.trim() !== '' && Number.isFinite(Number(s)) && Number(s) >= 0;

/**
 * Number input that keeps what the admin typed (e.g. "12.") and reports the
 * number. `optional` allows an empty value (reported as null).
 */
export function NumField({
  label,
  value,
  onChange,
  optional,
  suffix,
}: {
  label: string;
  value: number | null | undefined;
  onChange: (n: number | null) => void;
  optional?: boolean;
  suffix?: string;
}) {
  const { i18n } = useTranslation();
  const [text, setText] = useState(value == null ? '' : String(value));
  const bad = optional ? text.trim() !== '' && !isNum(text) : !isNum(text);
  return (
    <View style={styles.numRow}>
      <Text style={styles.numLabel}>{label}</Text>
      <View style={styles.numBox}>
        <TextInput
          value={text}
          onChangeText={(v) => {
            const clean = v.replace(',', '.').replace(/[^0-9.]/g, '');
            setText(clean);
            if (clean.trim() === '') onChange(optional ? null : NaN);
            else onChange(isNum(clean) ? Number(clean) : NaN);
          }}
          keyboardType="decimal-pad"
          style={[styles.numInput, bad && { borderColor: colors.danger }, { textAlign: i18n.dir() === 'rtl' ? 'right' : 'left' }]}
          accessibilityLabel={label}
        />
        {suffix ? <Text style={styles.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={styles.toggleRow}>
      <Text style={{ flex: 1 }}>{label}</Text>
      <View style={[styles.track, value && { backgroundColor: colors.green }]}>
        <View style={[styles.knob, value ? { alignSelf: 'flex-end' } : null]} />
      </View>
    </Pressable>
  );
}

export function MenuLink({ title, note, href }: { title: string; note?: string; href: Parameters<typeof router.push>[0] }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push(href)} style={styles.menu}>
      <Text bold style={{ fontSize: 16, color: colors.greenDeep }}>{title}</Text>
      {note ? <Text style={{ color: colors.danger, fontSize: 13 }}>{note}</Text> : null}
    </Pressable>
  );
}

/** Every number in a draft must be finite (NaN marks a bad entry). */
export const allFinite = (...ns: (number | null | undefined)[]) => ns.every((n) => n == null || Number.isFinite(n));

const styles = StyleSheet.create({
  numRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space(3) },
  numLabel: { flex: 1, fontSize: 14 },
  numBox: { flexDirection: 'row', alignItems: 'center', gap: space(1.5) },
  numInput: {
    width: 110,
    minHeight: 44,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: space(2.5),
    backgroundColor: colors.card,
    fontSize: 16,
    color: colors.ink,
  },
  suffix: { fontSize: 12, color: colors.inkMuted, minWidth: 34 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space(3), minHeight: 44 },
  track: { width: 48, height: 28, borderRadius: 14, backgroundColor: colors.border, padding: 3, justifyContent: 'center' },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.white },
  menu: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: space(4),
    gap: space(1),
    minHeight: 56,
    justifyContent: 'center',
  },
});
