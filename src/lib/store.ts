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
import { ensureSession, supabase, supabaseAdmin } from './supabase';
import type { AppSettings, ApprovalStatus, Booking, BookingStatus, CaptainProfile, CaptainRecord } from './types';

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
  /** Demo only: pretend the admin approved the application. */
  demoApproveCaptain?(): Promise<void>;
  subscribe(fn: Listener): () => void;

  // ---- settings (read by everyone, saved by an admin)
  loadSettings(): Promise<Partial<AppSettings> | null>;
  saveSettings(next: AppSettings): Promise<void>;

  // ---- admin (platform staff only; enforced on the server)
  isAdmin(): Promise<boolean>;
  adminSignIn(email: string, password: string): Promise<void>;
  adminSignOut(): Promise<void>;
  listCaptains(): Promise<CaptainRecord[]>;
  reviewCaptain(id: string, approval: Exclude<ApprovalStatus, 'pending'>, note: string): Promise<void>;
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
  async saveSettings(next: AppSettings) {
    await AsyncStorage.setItem(this.settingsKey, JSON.stringify(next));
  }
  private adminKey = 'caravan.demo.admin';
  async isAdmin() {
    try {
      return (await AsyncStorage.getItem(this.adminKey)) === '1';
    } catch {
      return false;
    }
  }
  async adminSignIn() {
    // Demo: any email/password opens the admin screens on this device.
    await AsyncStorage.setItem(this.adminKey, '1');
    this.listeners.forEach((l) => l());
  }
  async adminSignOut() {
    await AsyncStorage.removeItem(this.adminKey);
    this.listeners.forEach((l) => l());
  }
  async listCaptains() {
    const c = await this.getCaptain();
    return c ? [{ ...c, id: 'local', createdAt: new Date().toISOString() }] : [];
  }
  async reviewCaptain(_id: string, approval: Exclude<ApprovalStatus, 'pending'>, note: string) {
    const c = await this.getCaptain();
    if (c) await AsyncStorage.setItem(this.captainKey, JSON.stringify({ ...c, approval, approvalNote: note || undefined }));
    this.listeners.forEach((l) => l());
  }
  async demoApproveCaptain() {
    const c = await this.getCaptain();
    if (c) await AsyncStorage.setItem(this.captainKey, JSON.stringify({ ...c, approval: 'approved' }));
    this.listeners.forEach((l) => l());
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
  private adminDb = supabaseAdmin!;

  async loadSettings() {
    const { data, error } = await this.db.from('cv_settings').select('data').eq('id', 1).maybeSingle();
    if (error) throw error;
    return (data?.data as Partial<AppSettings> | undefined) ?? null;
  }
  async saveSettings(next: AppSettings) {
    const { data, error } = await this.adminDb
      .from('cv_settings')
      .update({ data: next, updated_at: new Date().toISOString() })
      .eq('id', 1)
      .select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('not allowed');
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
  async isAdmin() {
    const { data: sess } = await this.adminDb.auth.getSession();
    if (!sess.session || sess.session.user.is_anonymous) return false;
    const { data, error } = await this.adminDb.rpc('cv_is_admin');
    return !error && data === true;
  }
  async adminSignIn(email: string, password: string) {
    const { error } = await this.adminDb.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }
  async adminSignOut() {
    await this.adminDb.auth.signOut();
  }
  async listCaptains() {
    const { data, error } = await this.adminDb
      .from('cv_captains')
      .select('user_id, created_at, profile, approval, approval_note')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      ...(r.profile as CaptainProfile),
      id: r.user_id as string,
      createdAt: r.created_at as string,
      approval: r.approval as ApprovalStatus,
      approvalNote: (r.approval_note as string | null) ?? undefined,
    }));
  }
  async reviewCaptain(id: string, approval: Exclude<ApprovalStatus, 'pending'>, note: string) {
    const { error } = await this.adminDb.rpc('cv_review_captain', { p_user_id: id, p_approval: approval, p_note: note || null });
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
export type Mode = 'live' | 'connector' | 'demo';

let mode: Mode = supabase ? 'live' : 'demo';
let active: Store = supabase ? new SupabaseStore() : new DemoStore();
const modeListeners = new Set<Listener>();

const ready: Promise<void> =
  supabase || Platform.OS !== 'web'
    ? Promise.resolve()
    : connectorStore().then((c) => {
        if (!c) return;
        const createBooking = c.createBooking.bind(c);
        active = Object.assign(c, {
          createBooking: (b: Omit<Booking, 'id' | 'createdAt' | 'captain'>) => createBooking(b, newId()),
        }) as unknown as Store;
        mode = 'connector';
        modeListeners.forEach((l) => l());
      });

export const getMode = () => mode;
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
    if (key === 'demoApproveCaptain' && mode !== 'demo') return undefined;
    return async (...args: unknown[]) => {
      await ready;
      return (active[key] as (...a: unknown[]) => unknown).apply(active, args);
    };
  },
});
