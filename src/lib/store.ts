/**
 * Where bookings and captain profiles are kept.
 *
 * - Demo mode: on the device (AsyncStorage). Book as a tourist, switch to
 *   captain mode on the same phone and you'll see the request.
 * - Supabase mode: `cv_bookings` / `cv_captains` tables (see supabase/migrations).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { connectorStore } from './connector';
import { ensureSession, supabase } from './supabase';
import type { AppSettings, Booking, BookingStatus, CaptainProfile } from './types';

type Listener = () => void;

export interface Store {
  myBookings(): Promise<Booking[]>;
  getBooking(id: string): Promise<Booking | null>;
  createBooking(b: Omit<Booking, 'id' | 'createdAt' | 'captain'>): Promise<Booking>;
  cancelBooking(id: string): Promise<void>;
  /** Requests a captain can take: searching, same class. */
  openRequests(classId: string): Promise<Booking[]>;
  captainTrips(): Promise<Booking[]>;
  acceptBooking(id: string, c: CaptainProfile): Promise<void>;
  setStatus(id: string, status: BookingStatus): Promise<void>;
  getCaptain(): Promise<CaptainProfile | null>;
  /** Submit captain + vehicle for admin review. Always saved as `pending`. */
  saveCaptain(c: CaptainProfile | null): Promise<void>;
  subscribe(fn: Listener): () => void;

  // ---- settings: read-only here. Captain approval and every setting are
  // managed from the Speed One admin panel, never from this app.
  loadSettings(): Promise<Partial<AppSettings> | null>;
}

const newId = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = 'CV-';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
};

// ---------------------------------------------------------------- demo store

class DemoStore implements Store {
  private listeners = new Set<Listener>();
  private key = 'caravan.demo.bookings';
  private captainKey = 'caravan.demo.captain';

  private async all(): Promise<Booking[]> {
    try {
      const raw = await AsyncStorage.getItem(this.key);
      return raw ? (JSON.parse(raw) as Booking[]) : [];
    } catch {
      return [];
    }
  }
  private async write(list: Booking[]) {
    await AsyncStorage.setItem(this.key, JSON.stringify(list));
    this.listeners.forEach((l) => l());
  }
  private async patch(id: string, p: Partial<Booking>) {
    const list = await this.all();
    await this.write(list.map((b) => (b.id === id ? { ...b, ...p } : b)));
  }

  async myBookings() {
    return (await this.all()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  async getBooking(id: string) {
    return (await this.all()).find((b) => b.id === id) ?? null;
  }
  async createBooking(input: Omit<Booking, 'id' | 'createdAt' | 'captain'>) {
    const b: Booking = { ...input, id: newId(), createdAt: new Date().toISOString(), captain: null };
    await this.write([...(await this.all()), b]);
    return b;
  }
  async cancelBooking(id: string) {
    await this.patch(id, { status: 'cancelled' });
  }
  async openRequests(classId: string) {
    return (await this.all()).filter((b) => b.status === 'searching' && b.classId === classId);
  }
  async captainTrips() {
    const me = await this.getCaptain();
    return (await this.all()).filter((b) => me && b.captain?.phone === me.phone);
  }
  async acceptBooking(id: string, c: CaptainProfile) {
    await this.patch(id, {
      status: 'accepted',
      captain: { name: c.name, phone: c.phone, plate: c.plate, vehicle: `${c.vehicleModel} ${c.modelYear}` },
    });
  }
  async setStatus(id: string, status: BookingStatus) {
    await this.patch(id, { status });
  }
  async getCaptain() {
    try {
      const raw = await AsyncStorage.getItem(this.captainKey);
      return raw ? (JSON.parse(raw) as CaptainProfile) : null;
    } catch {
      return null;
    }
  }
  async saveCaptain(c: CaptainProfile | null) {
    if (c) await AsyncStorage.setItem(this.captainKey, JSON.stringify({ ...c, approval: 'pending' }));
    else await AsyncStorage.removeItem(this.captainKey);
    this.listeners.forEach((l) => l());
  }
  private settingsKey = 'caravan.demo.settings';
  async loadSettings() {
    try {
      const raw = await AsyncStorage.getItem(this.settingsKey);
      return raw ? (JSON.parse(raw) as Partial<AppSettings>) : null;
    } catch {
      return null;
    }
  }
  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}

// ------------------------------------------------------------ supabase store

type Row = {
  id: string;
  ref: string;
  created_at: string;
  status: BookingStatus;
  class_id: string;
  pickup_at: string | null;
  data: Omit<Booking, 'id' | 'createdAt' | 'status' | 'classId' | 'pickupAt' | 'captain'>;
  captain: Booking['captain'];
};

const fromRow = (r: Row): Booking => ({
  ...r.data,
  id: r.id,
  createdAt: r.created_at,
  status: r.status,
  classId: r.class_id,
  pickupAt: r.pickup_at,
  captain: r.captain,
});

class SupabaseStore implements Store {
  private db = supabase!;

  async loadSettings() {
    const { data, error } = await this.db.from('cv_settings').select('data').eq('id', 1).maybeSingle();
    if (error) throw error;
    return (data?.data as Partial<AppSettings> | undefined) ?? null;
  }

  private async rows(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<Booking[]> {
    const { data, error } = await q;
    if (error) throw error;
    return ((data as Row[]) ?? []).map(fromRow);
  }

  async myBookings() {
    const uid = await ensureSession();
    return this.rows(
      this.db.from('cv_bookings').select('*').eq('customer_id', uid).order('created_at', { ascending: false }),
    );
  }
  async getBooking(id: string) {
    await ensureSession();
    const [b] = await this.rows(this.db.from('cv_bookings').select('*').eq('id', id).limit(1));
    return b ?? null;
  }
  async createBooking(input: Omit<Booking, 'id' | 'createdAt' | 'captain'>) {
    const uid = await ensureSession();
    const { status, classId, pickupAt, ...data } = input;
    // The server re-checks the price (cv_create_booking) so the app can't be tricked.
    const { data: row, error } = await this.db.rpc('cv_create_booking', {
      p_ref: newId(),
      p_customer_id: uid,
      p_status: status,
      p_class_id: classId,
      p_pickup_at: pickupAt,
      p_data: data,
    });
    if (error) throw error;
    return fromRow(row as Row);
  }
  async cancelBooking(id: string) {
    await this.setStatus(id, 'cancelled');
  }
  async openRequests(classId: string) {
    await ensureSession();
    return this.rows(
      this.db.from('cv_bookings').select('*').eq('status', 'searching').eq('class_id', classId).order('pickup_at'),
    );
  }
  async captainTrips() {
    const uid = await ensureSession();
    return this.rows(this.db.from('cv_bookings').select('*').eq('captain_id', uid).order('pickup_at'));
  }
  async acceptBooking(id: string) {
    await ensureSession();
    const { error } = await this.db.rpc('cv_accept_booking', { p_booking_id: id });
    if (error) throw error;
  }
  async setStatus(id: string, status: BookingStatus) {
    await ensureSession();
    const { error } = await this.db.rpc('cv_set_booking_status', { p_booking_id: id, p_status: status });
    if (error) throw error;
  }
  async getCaptain() {
    const uid = await ensureSession();
    const { data } = await this.db
      .from('cv_captains')
      .select('profile, approval, approval_note')
      .eq('user_id', uid)
      .maybeSingle();
    if (!data) return null;
    return { ...(data.profile as CaptainProfile), approval: data.approval, approvalNote: data.approval_note ?? undefined };
  }
  async saveCaptain(c: CaptainProfile | null) {
    const uid = await ensureSession();
    if (!c) {
      await this.db.auth.signOut();
      return;
    }
    // The RPC always (re)sets approval to 'pending'; only an admin can approve.
    const { approval: _a, approvalNote: _n, ...profile } = c;
    const { error } = await this.db.rpc('cv_submit_captain', { p_user_id: uid, p_class_id: c.classId, p_profile: profile });
    if (error) throw error;
  }
  subscribe(fn: Listener) {
    const ch = this.db
      .channel('cv_bookings')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cv_bookings' }, () => fn())
      .subscribe();
    return () => {
      this.db.removeChannel(ch);
    };
  }
}

// ------------------------------------------------------------- which store

/**
 * - `live`: the real app with Supabase keys.
 * - `connector`: the claude.ai test link, writing to the same Supabase tables
 *   through the viewer's Supabase connector.
 * - `demo`: nothing connected; data stays on this device.
 */
export type Mode = 'live' | 'connector' | 'demo' | 'disconnected';

let mode: Mode = supabase ? 'live' : 'demo';
let active: Store = supabase ? new SupabaseStore() : new DemoStore();
const modeListeners = new Set<Listener>();

const ready: Promise<void> =
  supabase || Platform.OS !== 'web'
    ? Promise.resolve()
    : connectorStore().then((res) => {
        if (!res.store) {
          // Test-link build that couldn't reach Supabase: say so, never save on the device.
          if (res.problem) {
            problem = res.problem;
            mode = 'disconnected';
            modeListeners.forEach((l) => l());
          }
          return;
        }
        const c = res.store;
        const createBooking = c.createBooking.bind(c);
        active = Object.assign(c, {
          createBooking: (b: Omit<Booking, 'id' | 'createdAt' | 'captain'>) => createBooking(b, newId()),
        }) as unknown as Store;
        mode = 'connector';
        modeListeners.forEach((l) => l());
      });

let problem: string | null = null;
/** Why the test link isn't connected (a connector error code), if it isn't. */
export const getProblem = () => problem;
export const getMode = () => mode;
const WRITES: (keyof Store)[] = ['createBooking', 'cancelBooking', 'acceptBooking', 'setStatus', 'saveCaptain'];
export function useMode(): Mode {
  const [m, setM] = useState(mode);
  useEffect(() => {
    const l = () => setM(mode);
    modeListeners.add(l);
    l();
    return () => {
      modeListeners.delete(l);
    };
  }, []);
  return m;
}

/** Every call waits until we know which store this build talks to. */
export const store: Store = new Proxy({} as Store, {
  get(_t, key: keyof Store) {
    if (key === 'subscribe') {
      return (fn: Listener) => {
        let off = () => {};
        let done = false;
        ready.then(() => {
          if (!done) off = active.subscribe(fn);
        });
        return () => {
          done = true;
          off();
        };
      };
    }
    return async (...args: unknown[]) => {
      await ready;
      if (mode === 'disconnected' && WRITES.includes(key) && args[0] !== null) {
        throw Object.assign(new Error('NOT_CONNECTED'), { code: 'NOT_CONNECTED' });
      }
      return (active[key] as (...a: unknown[]) => unknown).apply(active, args);
    };
  },
});
