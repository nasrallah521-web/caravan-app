import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons';
import { vehicleImage } from '@/components/vehicles';
import { Button, Card, Chip, Field, Label, Muted, Option, Row, Screen, Stepper, Text, Title } from '@/components/ui';
import { loc } from '@/i18n';
import { destinationLabel, money } from '@/lib/format';
import { convert, quote, recommendClass, scaleQuote, vehiclesNeeded } from '@/lib/pricing';
import { useSettings } from '@/lib/settings';
import { store } from '@/lib/store';
import type { Destination, PaymentMethod, Quote } from '@/lib/types';
import { colors, shadow, space } from '@/theme';

const STEPS = ['stepTrip', 'stepGroup', 'stepPay', 'stepReview'] as const;
const MAX_GROUP = 120;


export default function BookScreen() {
  const { t, i18n } = useTranslation();
  const s = useSettings();
  const lang = i18n.language;

  // Filled in from the home screen card.
  const p = useLocalSearchParams<{ direction?: string; timing?: string; flightNo?: string; date?: string; time?: string; pax?: string }>();
  const direction: 'pickup' | 'dropoff' = p.direction === 'dropoff' ? 'dropoff' : 'pickup';
  const [step, setStep] = useState(0);
  const [timing, setTiming] = useState<'later' | 'now'>(p.timing === 'now' && direction === 'pickup' ? 'now' : 'later');
  const [flightNo, setFlightNo] = useState(p.flightNo ?? '');
  const [date, setDate] = useState(p.date ?? '');
  const [time, setTime] = useState(p.time ?? '');
  const [terminal, setTerminal] = useState(s.terminals[0] ?? '');
  const [dest, setDest] = useState<Destination | null>(null);
  const [otherAddress, setOtherAddress] = useState('');
  const [pax, setPax] = useState(Math.min(MAX_GROUP, Math.max(1, Number(p.pax) || 2)));
  const [bags, setBags] = useState(2);
  const [classId, setClassId] = useState<string | null>(null);
  const [currency, setCurrency] = useState(s.currencies.find((c) => c.code === 'USD')?.code ?? s.currencies[0].code);
  const [method, setMethod] = useState<PaymentMethod>(s.paymentMethods[0] ?? 'cash');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  // Shown above the buttons (alerts don't show on the web).
  const [msg, setMsg] = useState('');
  const notify = (m: string) => {
    setMsg(m);
    if (Platform.OS !== 'web') Alert.alert(m);
  };

  const destination: Destination | null =
    dest?.kind === 'other' ? { kind: 'other', address: otherAddress.trim() } : dest;

  const classes = useMemo(() => s.classes.filter((c) => c.active).sort((a, b) => a.sort - b.sort), [s.classes]);
  const recommended = recommendClass(classes, pax, bags);
  const chosenClass = classes.find((c) => c.id === (classId ?? recommended?.id)) ?? null;
  const vehicles = chosenClass ? vehiclesNeeded(chosenClass, pax, bags) : 1;
  const cur = s.currencies.find((c) => c.code === currency) ?? s.currencies[0];

  const quoteFor = (id: string, n: number): Quote | null => {
    if (!destination) return null;
    const q = quote(s, id, destination);
    return q ? scaleQuote(q, n) : null;
  };
  const finalQuote = chosenClass ? quoteFor(chosenClass.id, vehicles) : null;

  function missingFields(): string[] {
    const m: string[] = [];
    if (step === 0) {
      if (timing === 'later') {
        if (!flightNo.trim()) m.push(t('book.flightNo'));
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) m.push(t('book.arrivalDate'));
        if (!/^\d{1,2}:\d{2}$/.test(time)) m.push(t('book.arrivalTime'));
      }
      if (!destination || (destination.kind === 'other' && !destination.address)) m.push(t('book.destination'));
    }
    if (step === 2) {
      if (!name.trim()) m.push(t('book.name'));
      if (phone.replace(/\D/g, '').length < 8) m.push(t('book.phone'));
    }
    return m;
  }

  function next() {
    const m = missingFields();
    if (m.length) return notify(t('book.missing', { fields: m.join('، ') }));
    setMsg('');
    setStep((x) => Math.min(x + 1, STEPS.length - 1));
  }

  async function submit() {
    if (!destination || !chosenClass) return;
    setSaving(true);
    try {
      const pickupAt =
        timing === 'now' ? new Date().toISOString() : new Date(`${date}T${time.padStart(5, '0')}:00`).toISOString();
      const b = await store.createBooking({
        status: finalQuote ? 'searching' : 'quote_pending',
        timing,
        direction,
        pickupAt,
        flightNo: flightNo.trim().toUpperCase(),
        terminal,
        destination,
        destinationLabel: destinationLabel(s, destination, 'en'),
        passengers: pax,
        bags,
        classId: chosenClass.id,
        vehicles,
        quote: finalQuote,
        currency: cur.code,
        amountInCurrency: finalQuote ? convert(finalQuote.totalEgp, cur) : null,
        paymentMethod: method,
        customerName: name.trim(),
        customerPhone: phone.trim(),
        notes: notes.trim(),
      });
      router.replace({ pathname: '/booking/[id]', params: { id: b.id } });
    } catch (e) {
      const err = e as Error & { code?: string };
      notify(err.code === 'NOT_CONNECTED' ? t('common.notConnected') : String(err.message ?? e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <View style={styles.progress}>
        {STEPS.map((k, i) => (
          <View key={k} style={{ flex: 1, gap: 6 }}>
            <View style={[styles.bar, i <= step && { backgroundColor: colors.gold }]} />
            <Text style={[styles.stepLabel, i === step && { color: colors.greenDeep }]} bold={i === step}>
              {t(`book.${k}`)}
            </Text>
          </View>
        ))}
      </View>

      {step === 0 && (
        <>
          <View style={styles.dirPill}>
            <Icon name={direction === 'pickup' ? 'planeLand' : 'planeUp'} size={18} color={colors.white} />
            <Text bold style={{ color: colors.white }}>{t(direction === 'pickup' ? 'ui.dirPickup' : 'ui.dirDropoff')}</Text>
          </View>
          <Title>{t('book.when')}</Title>
          {direction === 'pickup' ? (
            <Row>
              <Chip label={t('book.later')} selected={timing === 'later'} onPress={() => setTiming('later')} />
              <Chip label={t('book.now')} selected={timing === 'now'} onPress={() => setTiming('now')} />
            </Row>
          ) : null}
          {timing === 'later' && (
            <>
              <Field label={direction === 'dropoff' ? t('ui.departure') : t('book.flightNo')} value={flightNo} onChangeText={setFlightNo} autoCapitalize="characters" placeholder="MS 986" />
              <Muted>{t('book.flightHint')}</Muted>
              <Row style={{ flexWrap: 'nowrap' }}>
                <View style={{ flex: 1 }}>
                  <Field label={t('book.arrivalDate')} value={date} onChangeText={setDate} placeholder="2026-12-24" keyboardType="numbers-and-punctuation" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label={t('book.arrivalTime')} value={time} onChangeText={setTime} placeholder="14:30" keyboardType="numbers-and-punctuation" />
                </View>
              </Row>
            </>
          )}
          <Label>{t('book.terminal')}</Label>
          <Row>
            {s.terminals.map((x) => (
              <Chip key={x} label={x} selected={terminal === x} onPress={() => setTerminal(x)} />
            ))}
          </Row>

          <Title>{direction === 'dropoff' ? t('ui.pickupFrom') : t('book.destination')}</Title>
          <Label>{t('book.places')}</Label>
          {s.places.map((p) => (
            <Option key={p.id} selected={dest?.kind === 'place' && dest.placeId === p.id} onPress={() => setDest({ kind: 'place', placeId: p.id })}>
              <View style={styles.between}>
                <Text bold>{loc(p.name, lang)}</Text>
                <Muted>{t('book.km', { km: p.km })}</Muted>
              </View>
            </Option>
          ))}
          {s.fixedRoutes.length > 0 && <Label>{t('book.routes')}</Label>}
          {s.fixedRoutes.map((r) => (
            <Option key={r.id} selected={dest?.kind === 'route' && dest.routeId === r.id} onPress={() => setDest({ kind: 'route', routeId: r.id })}>
              <View style={styles.between}>
                <Text bold>{loc(r.name, lang)}</Text>
                <Text style={styles.badge} bold>{t('book.fixed')}</Text>
              </View>
            </Option>
          ))}
          <Option selected={dest?.kind === 'other'} onPress={() => setDest({ kind: 'other', address: otherAddress })}>
            <Text bold>{t('book.other')}</Text>
            {dest?.kind === 'other' && (
              <>
                <Field label={t('book.otherHint')} value={otherAddress} onChangeText={setOtherAddress} />
                <Muted>{t('book.otherNote')}</Muted>
              </>
            )}
          </Option>
        </>
      )}

      {step === 1 && (
        <>
          <Card>
            <Stepper label={t('common.passengers')} value={pax} min={1} max={MAX_GROUP} onChange={(n) => { setPax(n); setClassId(null); }} />
            <Stepper label={t('common.bags')} value={bags} min={0} max={MAX_GROUP * 2} onChange={(n) => { setBags(n); setClassId(null); }} />
          </Card>
          {recommended && recommended.seats < pax && <Muted>{t('book.tooBig')}</Muted>}
          <Title>{t('ui.chooseVehicle')}</Title>
          {classes.map((c) => {
            const n = vehiclesNeeded(c, pax, bags);
            const q = quoteFor(c.id, n);
            const isRec = recommended?.id === c.id;
            const on = chosenClass?.id === c.id;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setClassId(c.id)}
                style={[styles.vCard, on && styles.vCardOn]}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text bold style={{ fontSize: 17, color: colors.greenDeep }}>{loc(c.name, lang)}</Text>
                    {isRec ? <Text bold style={styles.badge}>{t('book.recommended')}</Text> : null}
                  </View>
                  <View style={styles.vMeta}>
                    <Icon name="people" size={15} color={colors.green} />
                    <Muted>{t('ui.upTo', { count: c.seats })}</Muted>
                  </View>
                  <View style={styles.vMeta}>
                    <Icon name="bag" size={15} color={colors.green} />
                    <Muted>{t('ui.bagsUpTo', { count: c.bags })}</Muted>
                  </View>
                  {n > 1 ? <Text style={{ color: colors.danger, fontSize: 13 }}>{t('book.vehiclesNeeded', { count: n })}</Text> : null}
                  <Text bold style={styles.price}>{q ? money(convert(q.totalEgp, cur), cur) : t('book.priceLater')}</Text>
                </View>
                <Image source={vehicleImage(c)} style={styles.vImg} resizeMode="cover" />
                {on ? (
                  <View style={styles.check}>
                    <Icon name="check" size={14} color={colors.white} strokeWidth={2.6} />
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </>
      )}

      {step === 2 && (
        <>
          <Label>{t('book.payCurrency')}</Label>
          <Row>
            {s.currencies.map((c) => (
              <Chip key={c.code} label={c.code} selected={currency === c.code} onPress={() => setCurrency(c.code)} />
            ))}
          </Row>
          <Label>{t('book.payMethod')}</Label>
          {s.paymentMethods.map((m) => (
            <Option key={m} selected={method === m} onPress={() => setMethod(m)}>
              <Text bold>{m === 'cash' ? t('book.cash') : s.paymentTestMode ? t('book.onlineTest') : t('book.online')}</Text>
            </Option>
          ))}
          <Field label={t('book.name')} value={name} onChangeText={setName} autoComplete="name" />
          <Field label={t('book.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+44 7700 900123" />
          <Field label={t('book.notes')} value={notes} onChangeText={setNotes} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
        </>
      )}

      {step === 3 && destination && chosenClass && (
        <>
          <Card>
            <Text bold style={{ fontSize: 17 }}>
              {direction === 'dropoff' ? `${destinationLabel(s, destination, lang)} → ${t('ui.toAirport')}` : destinationLabel(s, destination, lang)}
            </Text>
            <Muted>{t(direction === 'dropoff' ? 'ui.dirDropoff' : 'ui.dirPickup')}</Muted>
            <Muted>
              {timing === 'now' ? t('book.now') : `${flightNo.toUpperCase()} · ${date} ${time}`} · {terminal}
            </Muted>
            <Muted>
              {pax} {t('common.passengers')} · {bags} {t('common.bags')}
            </Muted>
            <Text bold>
              {loc(chosenClass.name, lang)}
              {vehicles > 1 ? ` × ${vehicles}` : ''}
            </Text>
          </Card>

          <Card>
            {finalQuote ? (
              <>
                {finalQuote.fixed ? (
                  <Muted>{t('book.fixed')}</Muted>
                ) : (
                  <>
                    <Line label={t('book.breakdownBase')} egp={finalQuote.breakdown.base} />
                    <Line label={t('book.breakdownDistance')} egp={finalQuote.breakdown.distance} />
                    {finalQuote.breakdown.minFareTopUp > 0 && <Line label={t('book.breakdownMin')} egp={finalQuote.breakdown.minFareTopUp} />}
                    {finalQuote.breakdown.tolls > 0 && <Line label={t('book.breakdownTolls')} egp={finalQuote.breakdown.tolls} />}
                    <Line label={t('book.breakdownParking')} egp={finalQuote.breakdown.parking} />
                  </>
                )}
                <View style={[styles.between, styles.totalRow]}>
                  <Text bold style={{ fontSize: 18 }}>{t('book.total')}</Text>
                  <Text bold style={[styles.price, { fontSize: 22 }]}>{money(convert(finalQuote.totalEgp, cur), cur)}</Text>
                </View>
                {cur.code !== 'EGP' && <Muted>{t('book.approxEgp', { amount: Math.ceil(finalQuote.totalEgp).toLocaleString('en-US') })}</Muted>}
              </>
            ) : (
              <>
                <Text bold>{t('book.priceLater')}</Text>
                <Muted>{t('book.otherNote')}</Muted>
              </>
            )}
            <Muted>{method === 'cash' ? t('book.cash') : s.paymentTestMode ? t('book.onlineTest') : t('book.online')}</Muted>
          </Card>
          <Muted>{t('book.meetingPoint')}</Muted>
        </>
      )}

      <View style={{ gap: space(3), marginTop: space(2) }}>
        {msg ? <Text bold style={{ color: colors.danger }}>{msg}</Text> : null}
        {step < STEPS.length - 1 ? (
          <Button title={t('common.next')} icon="arrow" onPress={next} />
        ) : (
          <Button title={t('book.confirm')} onPress={submit} disabled={saving} />
        )}
        {step > 0 && <Button variant="secondary" title={t('common.back')} onPress={() => setStep((x) => x - 1)} />}
      </View>
    </Screen>
  );
}

function Line({ label, egp }: { label: string; egp: number }) {
  return (
    <View style={styles.between}>
      <Muted>{label}</Muted>
      <Text>{money(egp, { code: 'EGP', symbol: 'E£' })}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', gap: space(2) },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.border },
  stepLabel: { fontSize: 11, color: colors.inkMuted },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space(2) },
  badge: { color: colors.goldDeep, backgroundColor: '#FFE9DA', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, fontSize: 11.5, overflow: 'hidden' },
  dirPill: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: colors.green, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  vCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    backgroundColor: '#F4FBFC',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'transparent',
    padding: space(3),
    paddingStart: space(4),
  },
  vCardOn: { borderColor: colors.gold, backgroundColor: '#FFF6EF', ...shadow, shadowOpacity: 0.08 },
  vMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vImg: { width: 128, height: 76, borderRadius: 12 },
  check: { position: 'absolute', top: 10, end: 10, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  price: { color: colors.greenDeep, fontSize: 17 },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space(3), marginTop: space(1) },
});
