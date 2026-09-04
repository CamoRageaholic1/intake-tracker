/// <reference path="../worker-configuration.d.ts" />

/**
 * Intake Tracker API.
 *
 * One shared log, no accounts, no login. Every request reads and writes the
 * same `shared` row set in D1. The static front end is served by the ASSETS
 * binding; only /api/* reaches this code (run_worker_first in wrangler.jsonc).
 *
 * Because the log is public, the guards here are about shape and volume, not
 * identity: strict input validation, a daily row cap, and no fields that could
 * carry anything personal.
 */

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ENVIRONMENT?: string;
}

const LOG_KEY = 'shared';
const CATEGORIES = new Set(['energy', 'coffee', 'soda']);
const DAILY_ROW_CAP = 300;
const MAX_BODY_BYTES = 4096;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/* ---- response helpers ---------------------------------------------------- */

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  });
}

function fail(status: number, message: string): Response {
  return json({ error: message }, status);
}

/* ---- row shapes ----------------------------------------------------------- */

interface CatalogRow {
  id: string;
  brand: string;
  name: string;
  category: string;
  serving_oz: number;
  serving_ml: number;
  caffeine_mg: number;
  sugar_g: number;
  calories: number | null;
  is_estimated: number;
  is_popular: number;
  source_url: string;
  source_note: string;
  verified_on: string;
}

interface LogRow {
  id: string;
  catalog_id: string | null;
  brand: string | null;
  name: string;
  category: string;
  serving_label: string;
  caffeine_mg: number;
  sugar_g: number;
  consumed_date: string;
  consumed_time: string;
  created_at: string;
}

function catalogOut(r: CatalogRow) {
  return {
    id: r.id,
    brand: r.brand,
    name: r.name,
    category: r.category,
    servingOz: r.serving_oz,
    servingMl: r.serving_ml,
    caffeineMg: r.caffeine_mg,
    sugarG: r.sugar_g,
    calories: r.calories,
    isEstimated: r.is_estimated === 1,
    isPopular: r.is_popular === 1,
    sourceUrl: r.source_url,
    sourceNote: r.source_note,
    verifiedOn: r.verified_on,
  };
}

function logOut(r: LogRow) {
  return {
    id: r.id,
    catalogId: r.catalog_id,
    brand: r.brand,
    name: r.name,
    category: r.category,
    servingLabel: r.serving_label,
    caffeineMg: r.caffeine_mg,
    sugarG: r.sugar_g,
    consumedDate: r.consumed_date,
    consumedTime: r.consumed_time,
    createdAt: r.created_at,
  };
}

/* ---- validation ----------------------------------------------------------- */

function str(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (t.length === 0 || t.length > max) return null;
  return t;
}

function num(v: unknown, min: number, max: number): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return Math.round(n * 10) / 10;
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const len = Number(request.headers.get('content-length') ?? '0');
  if (len > MAX_BODY_BYTES) return null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return null;
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/* ---- handlers ------------------------------------------------------------- */

async function getCatalog(env: Env): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT id, brand, name, category, serving_oz, serving_ml, caffeine_mg, sugar_g,
            calories, is_estimated, is_popular, source_url, source_note, verified_on
       FROM catalog_drinks
      WHERE active = 1
      ORDER BY category, sort_order, brand, name`,
  ).all<CatalogRow>();
  return json(results.map(catalogOut), 200, {
    // The catalog changes by migration, not by users, so let it sit in cache.
    'cache-control': 'public, max-age=3600',
  });
}

async function getLogs(url: URL, env: Env): Promise<Response> {
  const date = url.searchParams.get('date');
  if (!date || !DATE_RE.test(date)) return fail(400, 'date=YYYY-MM-DD is required');
  const { results } = await env.DB.prepare(
    `SELECT id, catalog_id, brand, name, category, serving_label, caffeine_mg, sugar_g,
            consumed_date, consumed_time, created_at
       FROM drink_logs
      WHERE user_key = ?1 AND consumed_date = ?2
      ORDER BY consumed_time DESC, created_at DESC`,
  )
    .bind(LOG_KEY, date)
    .all<LogRow>();
  return json(results.map(logOut));
}

async function createLog(request: Request, env: Env): Promise<Response> {
  const body = await readBody(request);
  if (!body) return fail(400, 'Body must be a small JSON object');

  const category = str(body['category'], 16);
  if (!category || !CATEGORIES.has(category)) return fail(400, 'category must be energy, coffee, or soda');

  const consumedDate = str(body['consumedDate'], 10);
  const consumedTime = str(body['consumedTime'], 5);
  if (!consumedDate || !DATE_RE.test(consumedDate)) return fail(400, 'consumedDate must be YYYY-MM-DD');
  if (!consumedTime || !TIME_RE.test(consumedTime)) return fail(400, 'consumedTime must be HH:MM');

  const caffeineMg = num(body['caffeineMg'], 0, 2000);
  const sugarG = num(body['sugarG'], 0, 1000);
  if (caffeineMg === null) return fail(400, 'caffeineMg must be between 0 and 2000');
  if (sugarG === null) return fail(400, 'sugarG must be between 0 and 1000');

  let name = str(body['name'], 120);
  let brand = body['brand'] == null ? null : str(body['brand'], 80);
  const servingLabel = str(body['servingLabel'], 60);
  if (!servingLabel) return fail(400, 'servingLabel is required');

  // A catalog id, when given, has to be real. It also fills in brand and name
  // when the client did not send them, so the log stays consistent.
  let catalogId: string | null = null;
  if (body['catalogId'] != null) {
    const id = str(body['catalogId'], 80);
    if (!id) return fail(400, 'catalogId is malformed');
    const hit = await env.DB.prepare(
      'SELECT id, brand, name FROM catalog_drinks WHERE id = ?1 AND active = 1',
    )
      .bind(id)
      .first<{ id: string; brand: string; name: string }>();
    if (!hit) return fail(400, 'catalogId does not exist');
    catalogId = hit.id;
    name = name ?? hit.name;
    brand = brand ?? hit.brand;
  }
  if (!name) return fail(400, 'name is required');

  const cap = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM drink_logs WHERE user_key = ?1 AND consumed_date = ?2',
  )
    .bind(LOG_KEY, consumedDate)
    .first<{ n: number }>();
  if ((cap?.n ?? 0) >= DAILY_ROW_CAP) return fail(429, 'That day already has as many entries as the log allows');

  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO drink_logs
       (id, user_key, catalog_id, brand, name, category, serving_label,
        caffeine_mg, sugar_g, consumed_date, consumed_time)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
  )
    .bind(id, LOG_KEY, catalogId, brand, name, category, servingLabel, caffeineMg, sugarG, consumedDate, consumedTime)
    .run();

  const row = await env.DB.prepare(
    `SELECT id, catalog_id, brand, name, category, serving_label, caffeine_mg, sugar_g,
            consumed_date, consumed_time, created_at
       FROM drink_logs WHERE id = ?1`,
  )
    .bind(id)
    .first<LogRow>();
  return json(row ? logOut(row) : { id }, 201);
}

async function deleteLog(id: string, env: Env): Promise<Response> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(400, 'id is malformed');
  const res = await env.DB.prepare('DELETE FROM drink_logs WHERE id = ?1 AND user_key = ?2')
    .bind(id, LOG_KEY)
    .run();
  if ((res.meta?.changes ?? 0) === 0) return fail(404, 'No entry with that id');
  return new Response(null, { status: 204 });
}

async function getSettings(env: Env): Promise<Response> {
  const row = await env.DB.prepare(
    'SELECT caffeine_target_mg, sugar_target_g FROM user_settings WHERE user_key = ?1',
  )
    .bind(LOG_KEY)
    .first<{ caffeine_target_mg: number; sugar_target_g: number }>();
  return json({
    caffeineTargetMg: row?.caffeine_target_mg ?? 400,
    sugarTargetG: row?.sugar_target_g ?? 50,
  });
}

async function putSettings(request: Request, env: Env): Promise<Response> {
  const body = await readBody(request);
  if (!body) return fail(400, 'Body must be a small JSON object');
  const caffeine = num(body['caffeineTargetMg'], 1, 2000);
  const sugar = num(body['sugarTargetG'], 1, 1000);
  if (caffeine === null) return fail(400, 'caffeineTargetMg must be between 1 and 2000');
  if (sugar === null) return fail(400, 'sugarTargetG must be between 1 and 1000');
  await env.DB.prepare(
    `INSERT INTO user_settings (user_key, caffeine_target_mg, sugar_target_g, updated_at)
     VALUES (?1, ?2, ?3, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
     ON CONFLICT(user_key) DO UPDATE SET
       caffeine_target_mg = excluded.caffeine_target_mg,
       sugar_target_g = excluded.sugar_target_g,
       updated_at = excluded.updated_at`,
  )
    .bind(LOG_KEY, caffeine, sugar)
    .run();
  return json({ caffeineTargetMg: caffeine, sugarTargetG: sugar });
}

async function getSummary(url: URL, env: Env): Promise<Response> {
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  if (!from || !to || !DATE_RE.test(from) || !DATE_RE.test(to)) {
    return fail(400, 'from=YYYY-MM-DD and to=YYYY-MM-DD are required');
  }
  if (from > to) return fail(400, 'from must not be after to');
  const { results } = await env.DB.prepare(
    `SELECT consumed_date AS date,
            ROUND(SUM(caffeine_mg), 1) AS caffeine_mg,
            ROUND(SUM(sugar_g), 1) AS sugar_g,
            COUNT(*) AS count
       FROM drink_logs
      WHERE user_key = ?1 AND consumed_date BETWEEN ?2 AND ?3
      GROUP BY consumed_date
      ORDER BY consumed_date`,
  )
    .bind(LOG_KEY, from, to)
    .all<{ date: string; caffeine_mg: number; sugar_g: number; count: number }>();
  return json(
    results.map((r) => ({ date: r.date, caffeineMg: r.caffeine_mg, sugarG: r.sugar_g, count: r.count })),
  );
}

/* ---- router --------------------------------------------------------------- */

async function route(request: Request, url: URL, env: Env): Promise<Response> {
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();

  if (path === '/api/catalog' && method === 'GET') return getCatalog(env);
  if (path === '/api/logs' && method === 'GET') return getLogs(url, env);
  if (path === '/api/logs' && method === 'POST') return createLog(request, env);
  if (path.startsWith('/api/logs/') && method === 'DELETE') return deleteLog(path.slice('/api/logs/'.length), env);
  if (path === '/api/settings' && method === 'GET') return getSettings(env);
  if (path === '/api/settings' && method === 'PUT') return putSettings(request, env);
  if (path === '/api/summary' && method === 'GET') return getSummary(url, env);
  if (path === '/api/health' && method === 'GET') return json({ ok: true, environment: env.ENVIRONMENT ?? 'unknown' });

  return fail(404, 'No such endpoint');
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await route(request, url, env);
    } catch (err) {
      console.error('api error', err);
      return fail(500, 'Something went wrong on the server');
    }
  },
} satisfies ExportedHandler<Env>;
