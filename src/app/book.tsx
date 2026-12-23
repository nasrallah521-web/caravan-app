import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons';
import { vehicleImage } from '@/components/vehicles';
import { Button, Card, Chip, Field, Label, Muted, Option, Row, Screen, Stepper, Text, Title } from '@/components/ui';
import { loc } from '@/i18n';
import { destinationLabel, ltr, money } from '@/lib/format';
import { cairoToIso } from '@/lib/cairoTime';
import { fleetOptions, isMixed, sameFleet, splitGroup, type Fleet } from '@/lib/fleet';
import { normalizeFlight } from '@/lib/flight';
import { convert, fittingClasses, quote, scaleQuote, vehiclesNeeded } from '@/lib/pricing';
import { useSettings } from '@/lib/settings';
import { createTrip, type NewBooking } from '@/lib/trip';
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
  const [chosenFleet, setChosenFleet] = useState<Fleet | null>(null);
  const [roundTrip, setRoundTrip] = useState(false);
  const [backDate, setBackDate] = useState('');
  const [backTime, setBackTime] = useState('');
  const [backFlight, setBackFlight] = useState('');
  const [currency, setCurrency] = useState(s.currencies.find((c) => c.code === 'USD')?.code ?? s.currencies[0].code);
  const [method, setMethod] = useState<PaymentMethod>(s.paymentMethods[0] ?? 'cash');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [signName, setSignName] = useState('');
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
  const pickup = direction === 'pickup';
  const withReturn = pickup && roundTrip;

  const classes = useMemo(() => s.classes.filter((c) => c.active).sort((a, b) => a.sort - b.sort), [s.classes]);
  const cur = s.currencies.find((c) => c.code === currency) ?? s.currencies[0];

  /** Price of one vehicle, one way. */
  const quoteFor = (id: string): Quote | null => (destination ? quote(s, id, destination) : null);
  const legs = withReturn ? 2 : 1;
  /** Whole trip in the customer's currency: each vehicle and way is its own booking, rounded on its own. */
  const fleetPrice = (f: Fleet): number | null => {
    let sum = 0;
    for (const [id, n] of Object.entries(f)) {
      const q = quoteFor(id);
      if (!q) return null;
      sum += convert(q.totalEgp, cur) * n * legs;
    }
    return sum;
  };

  const single = fittingClasses(classes, pax, bags)[0] ?? null;
  const options = fleetOptions(classes, pax, bags, (id) => quoteFor(id)?.totalEgp ?? null);
  // Mixed fleets: when no single vehicle fits, or when a mix is the cheapest way.
  const mixes = (single ? options.slice(0, 1).filter((o) => o.price !== null) : options).filter((o) => isMixed(o.fleet)).slice(0, 2);
  const suggested: Fleet | null = single ? { [single.id]: 1 } : (options[0]?.fleet ?? null);
  const fleet = chosenFleet ?? suggested;
  const cars = fleet ? splitGroup(classes, fleet, pax, bags) : [];
  const fleetName = (f: Fleet) =>
    classes
      .filter((c) => f[c.id])
      .sort((a, b) => b.seats - a.seats)
      .map((c) => `${loc(c.name, lang)}${f[c.id] > 1 ? ` × ${f[c.id]}` : ''}`)
      .join(' + ');
  const total = fleet ? fleetPrice(fleet) : null;
  const quotes = cars.flatMap((v) => {
    const q = quoteFor(v.classId);
    return q ? [scaleQuote(q, legs)] : [];
  });
  const sum = (f: (q: Quote) => number) => quotes.reduce((a, q) => a + f(q), 0);

  const dateLabel = t(pickup ? 'book.arrivalDate' : 'plan.pickupDate');
  const timeLabel = t(pickup ? 'book.arrivalTime' : 'plan.pickupTime');

  /** What stops the customer from moving on, or null. */
  function problem(): string | null {
    const m: string[] = [];
    if (step === 0) {
      if (timing === 'later') {
        if (pickup && !flightNo.trim()) m.push(t('book.flightNo'));
        if (!date.trim()) m.push(dateLabel);
        if (!time.trim()) m.push(timeLabel);
      }
      if (withReturn) {
        if (!backDate.trim()) m.push(t('plan.pickupDate'));
        if (!backTime.trim()) m.push(t('plan.pickupTime'));
      }
      if (!destination || (destination.kind === 'other' && !destination.address)) m.push(t('book.destination'));
    }
    if (step === 2) {
      if (!name.trim()) m.push(t('book.name'));
      if (phone.replace(/\D/g, '').length < 8) m.push(t('book.phone'));
    }
    if (m.length) return t('book.missing', { fields: m.join('، ') });
    if (step !== 0) return null;

    if (flightNo.trim() && !normalizeFlight(flightNo)) return t('plan.badFlight');
    const now = Date.now();
    let start = now;
    if (timing === 'later') {
      const iso = cairoToIso(date, time);
      if (!iso) return t('plan.badTime', { fields: `${date} ${time}` });
      start = Date.parse(iso);
      if (start < now) return t('plan.past');
    }
    if (withReturn) {
      if (backFlight.trim() && !normalizeFlight(backFlight)) return t('plan.badFlight');
      const iso = cairoToIso(backDate, backTime);
      if (!iso) return t('plan.badTime', { fields: `${backDate} ${backTime}` });
      if (Date.parse(iso) <= start) return t('plan.returnBefore');
    }
    return null;
  }

  function next() {
    const p = problem();
    if (p) return notify(p);
    setMsg('');
    setStep((x) => Math.min(x + 1, STEPS.length - 1));
  }

  async function submit() {
    if (!destination || !cars.length) return;
    setSaving(true);
    try {
      const parts: NewBooking[] = (withReturn ? (['outbound', 'return'] as const) : (['outbound'] as const)).flatMap((leg) => {
        const back = leg === 'return';
        return cars.map((v, i): NewBooking => {
          const q = quoteFor(v.classId);
          return {
            status: q ? 'searching' : 'quote_pending',
            timing: back ? 'later' : timing,
            direction: back ? 'dropoff' : direction,
            pickupAt: back ? cairoToIso(backDate, backTime) : timing === 'now' ? new Date().toISOString() : cairoToIso(date, time),
            flightNo: normalizeFlight(back ? backFlight : flightNo) ?? '',
            terminal,
            destination,
            destinationLabel: destinationLabel(s, destination, 'en'),
            passengers: v.passengers,
            bags: v.bags,
            classId: v.classId,
            vehicles: 1,
            quote: q,
            currency: cur.code,
            amountInCurrency: q ? convert(q.totalEgp, cur) : null,
            paymentMethod: method,
            customerName: name.trim(),
            customerPhone: phone.trim(),
            notes: notes.trim(),
            signName: signName.trim() || name.trim(),
            leg,
            vehicleNo: i + 1,
            vehiclesInLeg: cars.length,
          };
        });
      });
      const [first] = await createTrip(parts);
      router.replace({ pathname: '/booking/[id]', params: { id: first.id } });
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
              <Field label={pickup ? t('book.flightNo') : t('plan.returnFlight')} value={flightNo} onChangeText={setFlightNo} autoCapitalize="characters" placeholder="MS 986" />
              {pickup ? <Muted>{t('book.flightHint')}</Muted> : null}
              <Row style={{ flexWrap: 'nowrap' }}>
                <View style={{ flex: 1 }}>
                  <Field label={dateLabel} value={date} onChangeText={setDate} placeholder="2026-12-24" keyboardType="numbers-and-punctuation" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label={timeLabel} value={time} onChangeText={setTime} placeholder="14:30" keyboardType="numbers-and-punctuation" />
                </View>
              </Row>
              <Muted>{t(pickup ? 'plan.cairoTime' : 'plan.returnHint')}</Muted>
            </>
          )}
          <Label>{t(pickup ? 'book.terminal' : 'plan.terminalOut')}</Label>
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

          {pickup ? (
            <>
              <Row>
                <Chip label={t('plan.oneWay')} selected={!roundTrip} onPress={() => setRoundTrip(false)} />
                <Chip label={t('plan.roundTrip')} selected={roundTrip} onPress={() => setRoundTrip(true)} />
              </Row>
              <Muted>{t('plan.roundHint')}</Muted>
            </>
          ) : null}
          {withReturn ? (
            <Card>
              <Title>{t('plan.wayBack')}</Title>
              <Row style={{ flexWrap: 'nowrap' }}>
                <View style={{ flex: 1 }}>
                  <Field label={t('plan.pickupDate')} value={backDate} onChangeText={setBackDate} placeholder="2026-12-31" keyboardType="numbers-and-punctuation" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label={t('plan.pickupTime')} value={backTime} onChangeText={setBackTime} placeholder="10:00" keyboardType="numbers-and-punctuation" />
                </View>
              </Row>
              <Muted>{t('plan.returnHint')}</Muted>
              <Field label={t('plan.returnFlight')} value={backFlight} onChangeText={setBackFlight} autoCapitalize="characters" placeholder="MS 985" />
            </Card>
          ) : null}
        </>
      )}

      {step === 1 && (
        <>
          <Card>
            <Stepper label={t('common.passengers')} value={pax} min={1} max={MAX_GROUP} onChange={(n) => { setPax(n); setChosenFleet(null); }} />
            <Stepper label={t('common.bags')} value={bags} min={0} max={MAX_GROUP * 2} onChange={(n) => { setBags(n); setChosenFleet(null); }} />
          </Card>
          {!single && <Muted>{t('book.tooBig')}</Muted>}
          {mixes.length > 0 && <Title>{t('plan.mixTitle')}</Title>}
          {mixes.map((o) => {
            const price = fleetPrice(o.fleet);
            return (
              <Option key={fleetName(o.fleet)} selected={!!fleet && sameFleet(fleet, o.fleet)} onPress={() => setChosenFleet(o.fleet)}>
                <View style={styles.between}>
                  <Text bold style={{ fontSize: 17, color: colors.greenDeep, flexShrink: 1 }}>{fleetName(o.fleet)}</Text>
                  {o === options[0] && o.price !== null ? <Text bold style={styles.badge}>{t('plan.cheapest')}</Text> : null}
                </View>
                <Row style={{ flexWrap: 'nowrap' }}>
                  {classes.filter((c) => o.fleet[c.id]).sort((a, b) => b.seats - a.seats).map((c) => (
                    <Image key={c.id} source={vehicleImage(c)} style={styles.mixImg} resizeMode="cover" />
                  ))}
                </Row>
                <Muted>
                  {t('plan.fleetFits', { pax: o.seats, bags: classes.reduce((n, c) => n + c.bags * (o.fleet[c.id] ?? 0), 0) })}
                </Muted>
                <Text bold style={styles.price}>{price !== null ? money(price, cur) : t('book.priceLater')}</Text>
                {withReturn ? <Muted>{t('plan.roundTrip')}</Muted> : null}
              </Option>
            );
          })}
          <Title>{mixes.length ? t('plan.orOne') : t('ui.chooseVehicle')}</Title>
          {classes.map((c) => {
            const n = vehiclesNeeded(c, pax, bags);
            const own: Fleet = { [c.id]: n };
            const price = fleetPrice(own);
            const isRec = single?.id === c.id;
            const on = !!fleet && sameFleet(fleet, own);
            if (!Number.isFinite(n)) return null; // no luggage room at all
            return (
              <Pressable
                key={c.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setChosenFleet(own)}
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
                  <Text bold style={styles.price}>{price !== null ? money(price, cur) : t('book.priceLater')}</Text>
                  {withReturn ? <Muted>{t('plan.roundTrip')}</Muted> : null}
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
          {pickup ? (
            <>
              <Field label={t('plan.signName')} value={signName} onChangeText={setSignName} placeholder={name || 'Mr. John Smith'} maxLength={40} />
              <Muted>{t('plan.signHint')}</Muted>
            </>
          ) : null}
          <Field label={t('book.notes')} value={notes} onChangeText={setNotes} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
        </>
      )}

      {step === 3 && destination && fleet && (
        <>
          <Card>
            <Text bold style={{ fontSize: 17 }}>
              {direction === 'dropoff' ? `${destinationLabel(s, destination, lang)} → ${t('ui.toAirport')}` : destinationLabel(s, destination, lang)}
            </Text>
            <Muted>{t(direction === 'dropoff' ? 'ui.dirDropoff' : 'ui.dirPickup')}</Muted>
            <Muted>
              {[...(timing === 'now' ? [t('book.now')] : [normalizeFlight(flightNo), ltr(`${date} ${time}`)]), terminal].filter(Boolean).join(' · ')}
            </Muted>
            {withReturn ? (
              <Muted>
                {t('plan.wayBack')}: {[normalizeFlight(backFlight), ltr(`${backDate} ${backTime}`)].filter(Boolean).join(' · ')}
              </Muted>
            ) : null}
            <Muted>
              {pax} {t('common.passengers')} · {bags} {t('common.bags')}
            </Muted>
            <Text bold>{fleetName(fleet)}</Text>
            {withReturn ? <Text bold style={{ color: colors.goldDeep }}>{t('plan.roundTrip')}</Text> : null}
            {pickup ? <Muted>{t('plan.signName')}: {signName.trim() || name.trim()}</Muted> : null}
          </Card>

          <Card>
            {total !== null && quotes.length ? (
              <>
                {quotes[0].fixed ? (
                  <Muted>{t('book.fixed')}</Muted>
                ) : (
                  <>
                    <Line label={t('book.breakdownBase')} egp={sum((q) => q.breakdown.base)} />
                    <Line label={t('book.breakdownDistance')} egp={sum((q) => q.breakdown.distance)} />
                    {sum((q) => q.breakdown.minFareTopUp) > 0 && <Line label={t('book.breakdownMin')} egp={sum((q) => q.breakdown.minFareTopUp)} />}
                    {sum((q) => q.breakdown.tolls) > 0 && <Line label={t('book.breakdownTolls')} egp={sum((q) => q.breakdown.tolls)} />}
                    <Line label={t('book.breakdownParking')} egp={sum((q) => q.breakdown.parking)} />
                  </>
                )}
                <View style={[styles.between, styles.totalRow]}>
                  <Text bold style={{ fontSize: 18 }}>{t('book.total')}</Text>
                  <Text bold style={[styles.price, { fontSize: 22 }]}>{money(total, cur)}</Text>
                </View>
                {cur.code !== 'EGP' && <Muted>{t('book.approxEgp', { amount: Math.ceil(sum((q) => q.totalEgp)).toLocaleString('en-US') })}</Muted>}
              </>
            ) : (
              <>
                <Text bold>{t('book.priceLater')}</Text>
                <Muted>{t('book.otherNote')}</Muted>
              </>
            )}
            <Muted>{method === 'cash' ? t('book.cash') : s.paymentTestMode ? t('book.onlineTest') : t('book.online')}</Muted>
          </Card>
          <Muted>{t(pickup ? 'book.meetingPoint' : 'plan.pickupAddress')}</Muted>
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
  mixImg: { width: 104, height: 62, borderRadius: 12 },
  vMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vImg: { width: 128, height: 76, borderRadius: 12 },
  check: { position: 'absolute', top: 10, end: 10, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  price: { color: colors.greenDeep, fontSize: 17 },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: space(3), marginTop: space(1) },
});
