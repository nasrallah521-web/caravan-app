/**
 * Test-link backend: when the web build runs as a claude.ai Artifact, the
 * page can't reach supabase.co directly, but it can ask the viewer's own
 * Supabase connector to run SQL. This store does exactly what the real app
 * does (same tables, same cv_* functions, same server-side price check),
 * acting as a test user created on the first booking.
 *
 * Only the person who owns the Supabase connector can use it, and it only
 * exists in the preview build (EXPO_PUBLIC_CONNECTOR_PROJECT is set there).
 */
import type { AppSettings, ApprovalStatus, Booking, BookingStatus, CaptainProfile, CaptainRecord } from './types';

type Listener = () => void;
type Mcp = { callTool(server: string, tool: string, input?: unknown, opts?: unknown): Promise<{ payload?: unknown; content?: { type: string; text?: string }[] }> };

const SERVER = 'Supabase';
const UID_KEY = 'caravan.connector.uid';
const ADMIN_KEY = 'caravan.connector.admin';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const lit = (v: unknown) => `'${String(v ?? '').replace(/\u0000/g, '').replace(/'/g, "''")}'`;
const json = (v: unknown) => `${lit(JSON.stringify(v ?? null))}::jsonb`;
const uuid = (v: string) => {
  if (!UUID.test(v)) throw new Error('bad id');
  return `${lit(v)}::uuid`;
};

const local = {
  get(k: string) {
    try {
      return globalThis.localStorage?.getItem(k) ?? null;
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null) {
    try {
      if (v === null) globalThis.localStorage?.removeItem(k);
      else globalThis.localStorage?.setItem(k, v);
    } catch {
      // private window: the test user just won't be remembered
    }
  },
};

/** Pulls the rows out of the connector's answer (a JSON array inside a text block). */
function rowsOf(res: { payload?: unknown; content?: { type: string; text?: string }[] }): Record<string, unknown>[] {
  let text: unknown = res.payload;
  if (text && typeof text === 'object' && 'result' in (text as object)) text = (text as { result: unknown }).result;
  if (typeof text !== 'string') text = res.content?.find((c) => c.type === 'text')?.text ?? '';
  const m = /<untrusted-data-[^>]*>\s*([\s\S]*?)\s*<\/untrusted-data-/.exec(text as string);
  const body = (m ? m[1] : (text as string)).trim();
  if (!body) return [];
  const parsed = JSON.parse(body);
  return Array.isArray(parsed) ? parsed : [];
}

function cleanError(e: unknown): Error {
  const msg = String((e as { message?: string })?.message ?? e);
  const m = /ERROR:\s+\w+:\s+([^\n"\\]+)/.exec(msg);
  return new Error(m ? m[1].trim() : msg);
}

type Row = {
  id: string;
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

export class ConnectorStore {
  private listeners = new Set<Listener>();
  private adminId: string | null = null;

  constructor(
    private mcp: Mcp,
    private project: string,
  ) {}

  /** Runs `body` (which must return one column `r`) as the given user. */
  private async sql(uid: string | null, body: string): Promise<unknown[]> {
    const claims = uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '{}';
    const query = `select set_config('request.jwt.claims', ${lit(claims)}, true);\n${body}`;
    try {
      const res = await this.mcp.callTool(SERVER, 'execute_sql', { project_id: this.project, query }, { cache: false });
      return rowsOf(res).map((x) => x.r);
    } catch (e) {
      throw cleanError(e);
    }
  }
  private changed() {
    this.listeners.forEach((l) => l());
  }

  /** The device's test user (created the first time it's needed). */
  private async me(): Promise<string> {
    const saved = local.get(UID_KEY);
    if (saved && UUID.test(saved)) {
      const [ok] = await this.sql(null, `select exists(select 1 from auth.users where id = ${uuid(saved)}) as r`);
      if (ok) return saved;
    }
    const [r] = await this.sql(
      null,
      `insert into auth.users (instance_id, id, aud, role, is_anonymous, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
       values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', true,
               '{"provider":"anonymous","providers":["anonymous"]}', '{"caravan_test":true}', now(), now())
       returning id as r`,
    );
    local.set(UID_KEY, String(r));
    return String(r);
  }
  private async admin(): Promise<string> {
    if (local.get(ADMIN_KEY) !== '1') throw new Error('not allowed');
    if (!this.adminId) {
      const [id] = await this.sql(
        null,
        `select id as r from public.profiles where role in ('super_admin', 'platform_staff') and is_active
         order by (role = 'super_admin') desc limit 1`,
      );
      if (!id) throw new Error('not allowed');
      this.adminId = String(id);
    }
    return this.adminId;
  }

  /** First call: proves the connector works (and asks the viewer once). */
  async probe() {
    await this.sql(null, `select 1 as r`);
  }

  // ---- settings
  async loadSettings(): Promise<Partial<AppSettings> | null> {
    const [d] = await this.sql(null, `select data as r from public.cv_settings where id = 1`);
    return (d as Partial<AppSettings>) ?? null;
  }
  async saveSettings(next: AppSettings) {
    const uid = await this.admin();
    const [ok] = await this.sql(
      uid,
      `update public.cv_settings set data = ${json(next)}, updated_at = now(), updated_by = auth.uid()
       where id = 1 and public.is_platform() returning true as r`,
    );
    if (!ok) throw new Error('not allowed');
  }

  // ---- bookings
  private async list(uid: string | null, where: string, order: string): Promise<Booking[]> {
    const [r] = await this.sql(
      uid,
      `select coalesce(json_agg(b order by ${order}), '[]'::json) as r from public.cv_bookings b where ${where}`,
    );
    return ((r as Row[]) ?? []).map(fromRow);
  }
  async myBookings() {
    return this.list(await this.me(), 'customer_id = auth.uid()', 'created_at desc');
  }
  async getBooking(id: string) {
    if (!UUID.test(id)) return null;
    const [r] = await this.sql(await this.me(), `select row_to_json(b) as r from public.cv_bookings b where id = ${uuid(id)}`);
    return r ? fromRow(r as Row) : null;
  }
  async createBooking(input: Omit<Booking, 'id' | 'createdAt' | 'captain'>, ref: string) {
    const uid = await this.me();
    const { status, classId, pickupAt, ...data } = input;
    const [r] = await this.sql(
      uid,
      `select row_to_json(x) as r from public.cv_create_booking(${lit(ref)}, auth.uid(), ${lit(status)}, ${lit(classId)},
         ${pickupAt ? `${lit(pickupAt)}::timestamptz` : 'null'}, ${json(data)}) x`,
    );
    this.changed();
    return fromRow(r as Row);
  }
  async openRequests(classId: string) {
    return this.list(
      await this.me(),
      `status = 'searching' and class_id = ${lit(classId)} and public.cv_is_approved_captain(class_id)`,
      'pickup_at',
    );
  }
  async captainTrips() {
    return this.list(await this.me(), 'captain_id = auth.uid()', 'pickup_at');
  }
  async acceptBooking(id: string) {
    await this.sql(await this.me(), `select true as r from (select public.cv_accept_booking(${uuid(id)})) x`);
    this.changed();
  }
  async setStatus(id: string, status: BookingStatus) {
    await this.sql(await this.me(), `select true as r from (select public.cv_set_booking_status(${uuid(id)}, ${lit(status)})) x`);
    this.changed();
  }

  // ---- captains
  async getCaptain(): Promise<CaptainProfile | null> {
    const saved = local.get(UID_KEY);
    if (!saved) return null; // no test user yet = never registered
    const [r] = await this.sql(
      await this.me(),
      `select json_build_object('profile', profile, 'approval', approval, 'note', approval_note) as r
       from public.cv_captains where user_id = auth.uid()`,
    );
    if (!r) return null;
    const x = r as { profile: CaptainProfile; approval: ApprovalStatus; note: string | null };
    return { ...x.profile, approval: x.approval, approvalNote: x.note ?? undefined };
  }
  async saveCaptain(c: CaptainProfile | null) {
    if (!c) {
      local.set(UID_KEY, null); // "log out": next time is a new test user
      this.changed();
      return;
    }
    const { approval: _a, approvalNote: _n, ...profile } = c;
    await this.sql(
      await this.me(),
      `select true as r from (select public.cv_submit_captain(auth.uid(), ${lit(c.classId)}, ${json(profile)})) x`,
    );
    this.changed();
  }

  // ---- admin: the connector's owner already has full access to this database,
  // so the admin screens act as the platform's admin account.
  async isAdmin() {
    if (local.get(ADMIN_KEY) !== '1') return false;
    try {
      const uid = await this.admin();
      const [ok] = await this.sql(uid, `select public.cv_is_admin() as r`);
      return ok === true;
    } catch {
      return false;
    }
  }
  async adminSignIn() {
    local.set(ADMIN_KEY, '1');
    this.changed();
  }
  async adminSignOut() {
    local.set(ADMIN_KEY, null);
    this.changed();
  }
  async listCaptains(): Promise<CaptainRecord[]> {
    const [r] = await this.sql(
      await this.admin(),
      `select coalesce(json_agg(json_build_object('id', user_id, 'createdAt', created_at, 'profile', profile,
         'approval', approval, 'note', approval_note) order by created_at desc), '[]'::json) as r
       from public.cv_captains where public.is_platform()`,
    );
    return ((r as { id: string; createdAt: string; profile: CaptainProfile; approval: ApprovalStatus; note: string | null }[]) ?? []).map(
      (x) => ({ ...x.profile, id: x.id, createdAt: x.createdAt, approval: x.approval, approvalNote: x.note ?? undefined }),
    );
  }
  async reviewCaptain(id: string, approval: Exclude<ApprovalStatus, 'pending'>, note: string) {
    await this.sql(
      await this.admin(),
      `select true as r from (select public.cv_review_captain(${uuid(id)}, ${lit(approval)}, ${note ? lit(note) : 'null'})) x`,
    );
    this.changed();
  }

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}

/** Returns the connector store when this page runs in claude.ai with the Supabase connector. */
export async function connectorStore(): Promise<ConnectorStore | null> {
  const project = process.env.EXPO_PUBLIC_CONNECTOR_PROJECT;
  if (!project || typeof window === 'undefined') return null;
  type Host = { claude?: { use?: (n: string) => Promise<unknown> } };
  // The claude.ai viewer adds `window.claude`; give it a moment on slow loads.
  for (let i = 0; i < 10 && typeof (window as Host).claude?.use !== 'function'; i++) {
    await new Promise((r) => setTimeout(r, 150));
  }
  const claude = (window as Host).claude;
  if (typeof claude?.use !== 'function') return null;
  try {
    const mcp = (await claude.use('mcp')) as Mcp | null;
    if (!mcp) return null;
    const s = new ConnectorStore(mcp, project);
    await s.probe();
    return s;
  } catch {
    return null;
  }
}
