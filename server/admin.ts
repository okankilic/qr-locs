// Admin API (/api/admin/*), used by the web-only admin panel (admin.html → src/admin/).
// Every route verifies the caller's Supabase JWT and staff role with the service-role client;
// the browser never gets elevated database access.
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { DEFAULT_FLAVOR, FLAVOR_KEYS, qrMatchKey } from '../src/lib/qrMatch';
import type { AppRole, VenueStatus } from '../src/types/dining';

type StaffRole = Exclude<AppRole, 'user'>;
interface Staff {
  id: string;
  email: string;
  role: StaffRole;
}
type StaffRequest = Request & { staff: Staff };

const ROLE_RANK: Record<AppRole, number> = { user: 0, moderator: 1, admin: 2 };
const VENUE_TYPES = ['restaurant', 'bar', 'cafe', 'bistro'];
const PRICE_TIERS = ['$', '$$', '$$$', '$$$$'];
const STATUSES: VenueStatus[] = ['approved', 'pending', 'rejected'];
const PAGE_SIZE = 25;

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Wrap async handlers so thrown HttpErrors (and anything else) become JSON responses. */
const handle =
  (fn: (req: StaffRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response) => {
    fn(req as StaffRequest, res).catch((err: unknown) => {
      if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
      console.error('Admin API error:', err);
      res.status(500).json({ error: 'Internal error' });
    });
  };

/** Strip characters that would break a PostgREST `or()` filter. */
const searchTerm = (q: unknown) =>
  typeof q === 'string' ? q.replace(/[,()%*\\]/g, ' ').trim().slice(0, 100) : '';

const pageParam = (p: unknown) => Math.max(1, Math.min(10_000, Number.parseInt(String(p ?? '1'), 10) || 1));

const str = (v: unknown, max: number, fallback = '') =>
  typeof v === 'string' ? v.trim().slice(0, max) : fallback;

/** Validate and normalize venue fields from a request body. `partial` = only touch fields present. */
function venueFields(body: any, partial: boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const has = (k: string) => body && Object.prototype.hasOwnProperty.call(body, k);

  if (!partial || has('qr_payload')) {
    const payload = str(body?.qr_payload, 2048);
    if (!payload) throw new HttpError(400, 'QR payload is required');
    out.qr_payload = payload;
    out.match_key = qrMatchKey(payload);
  }
  if (!partial || has('name')) {
    const name = str(body?.name, 200);
    if (!name) throw new HttpError(400, 'Name is required');
    out.name = name;
  }
  if (!partial || has('type')) {
    const type = body?.type ?? 'restaurant';
    if (!VENUE_TYPES.includes(type)) throw new HttpError(400, 'Invalid venue type');
    out.type = type;
  }
  if (!partial || has('price_tier')) {
    const tier = body?.price_tier ?? '$$';
    if (!PRICE_TIERS.includes(tier)) throw new HttpError(400, 'Invalid price tier');
    out.price_tier = tier;
  }
  if (!partial || has('cuisine')) out.cuisine = str(body?.cuisine, 200);
  if (!partial || has('menu_url')) {
    const url = str(body?.menu_url, 2048);
    if (url && !/^https?:\/\//i.test(url)) throw new HttpError(400, 'Menu URL must start with http(s)://');
    out.menu_url = url;
  }
  if (!partial || has('vibe')) out.vibe = str(body?.vibe, 500);
  if (!partial || has('hero_image')) {
    const img = str(body?.hero_image, 2048);
    if (img && !/^https?:\/\//i.test(img)) throw new HttpError(400, 'Hero image must be an http(s) URL');
    out.hero_image = img || null;
  }
  if (!partial || has('featured')) out.featured = Boolean(body?.featured);
  if (!partial || has('signature_items')) {
    const items = Array.isArray(body?.signature_items) ? body.signature_items : [];
    out.signature_items = items
      .map((i: unknown) => str(i, 200))
      .filter(Boolean)
      .slice(0, 8);
  }
  if (!partial || has('location')) {
    const l = body?.location ?? {};
    // Strict: a missing/blank coordinate must not silently become 0,0 (user submissions carry none).
    const lat = typeof l.lat === 'number' ? l.lat : NaN;
    const lng = typeof l.lng === 'number' ? l.lng : NaN;
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new HttpError(400, 'Set a latitude between -90 and 90');
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw new HttpError(400, 'Set a longitude between -180 and 180');
    out.location = {
      lat,
      lng,
      address: str(l.address, 300),
      district: str(l.district, 200),
      city: str(l.city, 200),
    };
  }
  if (!partial || has('flavor_profile')) {
    const f = body?.flavor_profile ?? {};
    const flavor: Record<string, number> = {};
    for (const key of FLAVOR_KEYS) {
      const v = Math.round(Number(f[key] ?? DEFAULT_FLAVOR[key]));
      if (!Number.isFinite(v) || v < 0 || v > 100) throw new HttpError(400, `Flavor "${key}" must be 0–100`);
      flavor[key] = v;
    }
    out.flavor_profile = flavor;
  }
  return out;
}

export function registerAdminRoutes(app: Express, getAdmin: () => SupabaseClient | null) {
  const router = express.Router();

  const db = () => {
    const admin = getAdmin();
    if (!admin) throw new HttpError(503, 'Admin API is not configured on the server (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)');
    return admin;
  };

  async function roleOf(userId: string): Promise<AppRole> {
    const { data, error } = await db().from('user_roles').select('role').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return (data?.role as AppRole | undefined) ?? 'user';
  }

  /** Authenticate the bearer token and require at least `minRole`. */
  const requireStaff =
    (minRole: StaffRole) =>
    (req: Request, res: Response, next: NextFunction) => {
      handle(async (r) => {
        const admin = db();
        const header = r.headers.authorization || '';
        const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
        if (!token) throw new HttpError(401, 'Missing bearer token');
        const { data, error } = await admin.auth.getUser(token);
        if (error || !data.user) throw new HttpError(401, 'Invalid or expired session');
        const role = await roleOf(data.user.id);
        if (ROLE_RANK[role] < ROLE_RANK[minRole]) throw new HttpError(403, 'You do not have access to this');
        r.staff = { id: data.user.id, email: data.user.email ?? '', role: role as StaffRole };
        next();
      })(req, res);
    };

  async function audit(staff: Staff, action: string, targetType: string, targetId: string | null, details: object = {}) {
    const { error } = await db()
      .from('admin_audit_log')
      .insert({ actor_id: staff.id, actor_email: staff.email, action, target_type: targetType, target_id: targetId, details });
    if (error) console.error('Audit log write failed:', error);
  }

  // Ids are uuids; anything else is simply not found (instead of a Postgres cast error → 500).
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  router.param('id', (_req, res, next, id) => {
    if (!UUID_RE.test(String(id))) return res.status(404).json({ error: 'Not found' });
    next();
  });

  const mod = requireStaff('moderator');
  const adminOnly = requireStaff('admin');

  // --- Session -------------------------------------------------------------
  router.get('/me', mod, handle(async (req, res) => res.json(req.staff)));

  // --- Venues --------------------------------------------------------------
  router.get(
    '/venues/counts',
    mod,
    handle(async (_req, res) => {
      const counts: Record<string, number> = {};
      await Promise.all(
        STATUSES.map(async (s) => {
          const { count, error } = await db().from('venues').select('id', { count: 'exact', head: true }).eq('status', s);
          if (error) throw error;
          counts[s] = count ?? 0;
        })
      );
      res.json(counts);
    })
  );

  router.get(
    '/venues',
    mod,
    handle(async (req, res) => {
      const page = pageParam(req.query.page);
      const q = searchTerm(req.query.q);
      const status = req.query.status as VenueStatus | undefined;
      let query = db().from('venues').select('*', { count: 'exact' });
      if (status && STATUSES.includes(status)) query = query.eq('status', status);
      if (q) query = query.or(`name.ilike.%${q}%,cuisine.ilike.%${q}%,match_key.ilike.%${q}%`);
      query =
        status === 'pending'
          ? query.order('submission_count', { ascending: false }).order('created_at', { ascending: false })
          : query.order('updated_at', { ascending: false });
      const from = (page - 1) * PAGE_SIZE;
      const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      res.json({ items: data ?? [], total: count ?? 0, page, pageSize: PAGE_SIZE });
    })
  );

  /** Insert/update, translating a duplicate match_key into a readable 409. */
  async function saveVenue(op: 'insert' | 'update', fields: Record<string, unknown>, id?: string) {
    const table = db().from('venues');
    const result =
      op === 'insert'
        ? await table.insert(fields).select('*').single()
        : await table.update(fields).eq('id', id!).select('*').maybeSingle();
    if (result.error) {
      if (result.error.code === '23505') throw new HttpError(409, 'Another place already uses this QR code');
      throw result.error;
    }
    if (!result.data) throw new HttpError(404, 'Place not found');
    return result.data;
  }

  router.post(
    '/venues',
    mod,
    handle(async (req, res) => {
      const fields = venueFields(req.body, false);
      const status = STATUSES.includes(req.body?.status) ? req.body.status : 'approved';
      const row = await saveVenue('insert', {
        ...fields,
        status,
        submitted_by: req.staff.id,
        ...(status !== 'pending' ? { reviewed_by: req.staff.id, reviewed_at: new Date().toISOString() } : {}),
      });
      await audit(req.staff, 'venue.create', 'venue', row.id, { name: row.name, status });
      res.status(201).json(row);
    })
  );

  router.patch(
    '/venues/:id',
    mod,
    handle(async (req, res) => {
      const fields = venueFields(req.body, true);
      const row = await saveVenue('update', fields, req.params.id);
      await audit(req.staff, 'venue.update', 'venue', row.id, { name: row.name, fields: Object.keys(fields) });
      res.json(row);
    })
  );

  router.post(
    '/venues/:id/review',
    mod,
    handle(async (req, res) => {
      const decision = req.body?.decision;
      if (decision !== 'approve' && decision !== 'reject') throw new HttpError(400, 'decision must be approve or reject');
      // Submissions come from users (any client can call submit_venue), so approving re-validates
      // the whole merged row and re-derives match_key from qr_payload on the server.
      const { data: current, error: loadErr } = await db().from('venues').select('*').eq('id', req.params.id).maybeSingle();
      if (loadErr) throw loadErr;
      if (!current) throw new HttpError(404, 'Place not found');
      const rawEdits = req.body?.edits && typeof req.body.edits === 'object' ? req.body.edits : {};
      const edits =
        decision === 'approve' ? venueFields({ ...current, ...rawEdits }, false) : venueFields(rawEdits, true);
      const row = await saveVenue(
        'update',
        {
          ...edits,
          status: decision === 'approve' ? 'approved' : 'rejected',
          reviewed_by: req.staff.id,
          reviewed_at: new Date().toISOString(),
        },
        req.params.id
      );
      await audit(req.staff, `venue.${decision}`, 'venue', row.id, { name: row.name, edited: Object.keys(rawEdits) });
      res.json(row);
    })
  );

  router.delete(
    '/venues/:id',
    mod,
    handle(async (req, res) => {
      const { data, error } = await db().from('venues').delete().eq('id', req.params.id).select('id, name').maybeSingle();
      if (error) throw error;
      if (!data) throw new HttpError(404, 'Place not found');
      await audit(req.staff, 'venue.delete', 'venue', data.id, { name: data.name });
      res.sendStatus(204);
    })
  );

  // --- Users ---------------------------------------------------------------
  /**
   * All auth users. The admin API has no server-side search, so this pages through
   * listUsers and filters here: fine for thousands of users, revisit beyond that.
   */
  async function allUsers(): Promise<User[]> {
    const users: User[] = [];
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await db().auth.admin.listUsers({ page, perPage: 1000 });
      if (error) throw error;
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }
    return users;
  }

  const isBanned = (u: User) => Boolean(u.banned_until && new Date(u.banned_until).getTime() > Date.now());

  router.get(
    '/users',
    mod,
    handle(async (req, res) => {
      const page = pageParam(req.query.page);
      const q = searchTerm(req.query.q).toLowerCase();
      const roleFilter = req.query.role as AppRole | undefined;

      const [users, rolesRes] = await Promise.all([allUsers(), db().from('user_roles').select('user_id, role')]);
      if (rolesRes.error) throw rolesRes.error;
      const roles = new Map<string, AppRole>(rolesRes.data.map((r) => [r.user_id, r.role as AppRole]));

      let filtered = users
        .map((u) => ({ u, role: roles.get(u.id) ?? ('user' as AppRole) }))
        .filter(({ u }) => {
          if (!q) return true;
          const name = String(u.user_metadata?.display_name ?? '').toLowerCase();
          return (u.email ?? '').toLowerCase().includes(q) || name.includes(q) || u.id === q;
        });
      if (roleFilter && roleFilter in ROLE_RANK) filtered = filtered.filter((x) => x.role === roleFilter);
      filtered.sort((a, b) => (b.u.created_at ?? '').localeCompare(a.u.created_at ?? ''));

      const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
      const ids = pageItems.map(({ u }) => u.id);
      const stats = new Map<string, { venues: number; visits: number }>();
      if (ids.length) {
        const { data, error } = await db().from('user_data').select('user_id, venues, visit_logs').in('user_id', ids);
        if (error) throw error;
        for (const row of data ?? []) {
          stats.set(row.user_id, {
            venues: Array.isArray(row.venues) ? row.venues.length : 0,
            visits: Array.isArray(row.visit_logs) ? row.visit_logs.length : 0,
          });
        }
      }

      res.json({
        items: pageItems.map(({ u, role }) => ({
          id: u.id,
          email: u.email ?? '',
          displayName: (u.user_metadata?.display_name as string | undefined) ?? '',
          role,
          createdAt: u.created_at,
          lastSignInAt: u.last_sign_in_at ?? null,
          emailConfirmed: Boolean(u.email_confirmed_at),
          suspended: isBanned(u),
          venues: stats.get(u.id)?.venues ?? 0,
          visits: stats.get(u.id)?.visits ?? 0,
        })),
        total: filtered.length,
        page,
        pageSize: PAGE_SIZE,
      });
    })
  );

  router.patch(
    '/users/:id/role',
    adminOnly,
    handle(async (req, res) => {
      const target = req.params.id;
      const role = req.body?.role as AppRole;
      if (!(role in ROLE_RANK)) throw new HttpError(400, 'Invalid role');

      const { data: userData, error: userErr } = await db().auth.admin.getUserById(target);
      if (userErr || !userData.user) throw new HttpError(404, 'User not found');

      const current = await roleOf(target);
      if (current === role) return res.json({ id: target, role });

      if (current === 'admin') {
        const { count, error } = await db().from('user_roles').select('user_id', { count: 'exact', head: true }).eq('role', 'admin');
        if (error) throw error;
        if ((count ?? 0) <= 1) throw new HttpError(409, 'Cannot remove the last admin');
      }

      const { error } =
        role === 'user'
          ? await db().from('user_roles').delete().eq('user_id', target)
          : await db()
              .from('user_roles')
              .upsert({ user_id: target, role, granted_by: req.staff.id, granted_at: new Date().toISOString() });
      if (error) throw error;

      await audit(req.staff, 'user.role', 'user', target, { email: userData.user.email, from: current, to: role });
      res.json({ id: target, role });
    })
  );

  router.post(
    '/users/:id/suspend',
    mod,
    handle(async (req, res) => {
      const target = req.params.id;
      const suspended = Boolean(req.body?.suspended);
      if (target === req.staff.id) throw new HttpError(400, "You can't suspend yourself");

      const targetRole = await roleOf(target);
      if (req.staff.role !== 'admin' && targetRole !== 'user') {
        throw new HttpError(403, 'Moderators can only suspend regular users');
      }
      if (targetRole === 'admin' && suspended) throw new HttpError(409, 'Demote this admin before suspending them');

      // ~100 years = indefinitely; 'none' lifts the ban. Existing access tokens expire within an hour.
      const { data, error } = await db().auth.admin.updateUserById(target, {
        ban_duration: suspended ? '876000h' : 'none',
      });
      if (error) {
        if (error.status === 404) throw new HttpError(404, 'User not found');
        throw error;
      }
      await audit(req.staff, suspended ? 'user.suspend' : 'user.unsuspend', 'user', target, { email: data.user?.email });
      res.json({ id: target, suspended });
    })
  );

  // --- Audit log -----------------------------------------------------------
  router.get(
    '/audit',
    adminOnly,
    handle(async (req, res) => {
      const page = pageParam(req.query.page);
      const from = (page - 1) * PAGE_SIZE;
      const { data, count, error } = await db()
        .from('admin_audit_log')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw error;
      res.json({ items: data ?? [], total: count ?? 0, page, pageSize: PAGE_SIZE });
    })
  );

  app.use('/api/admin', router);
}
