import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { createHash } from 'node:crypto';
import { ZodError, z } from 'zod';
import swaggerUi from 'swagger-ui-express';
import { auth, database } from './firebase.js';
import { auditLimitSchema, bootstrapPondSchema, controlSchema, keySchema, memberRoleSchema, pondInfoPatchSchema, scheduleSchema, thresholdPatchSchema, thresholdsSchema, timeRangeSchema, tokenSchema } from './validation.js';
import { openapi } from './openapi.js';
import { registerPushToken } from './push-token.js';
import { createGoogleOAuthRouter } from './google-oauth.js';

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;
const route = (fn: AsyncHandler) => (req: Request, res: Response, next: NextFunction) => { void fn(req, res, next).catch(next); };
class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const app = express();
const origins = new Set((process.env.CORS_ORIGINS || '').split(',').map(value => value.trim()).filter(Boolean));
app.disable('x-powered-by');
app.use(cors({ origin(origin, callback) { callback(null, !origin || origins.has(origin)); } }));
app.use(express.json({ limit: '16kb' }));
app.get('/', (_req, res) => {
  res.json({
    service: 'SmartPond API',
    status: 'running',
    health: '/health',
    documentation: '/api/docs',
  });
});
app.get('/health', (_req, res) => { res.json({ status: 'ok' }); });
app.get('/api/openapi.json', (_req, res) => { res.json(openapi); });
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
app.use('/api/v1/auth/google', createGoogleOAuthRouter());

const api = express.Router();
api.use(route(async (req, res, next) => {
  const match = /^Bearer (\S+)$/.exec(req.header('authorization') || '');
  if (!match) throw new HttpError(401, 'Missing Firebase ID token');
  try {
    const decoded = await auth.verifyIdToken(match[1], true);
    res.locals.uid = decoded.uid;
    res.locals.email = decoded.email || null;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code && ['auth/argument-error', 'auth/invalid-id-token', 'auth/id-token-expired', 'auth/id-token-revoked', 'auth/user-disabled', 'auth/user-not-found'].includes(code)) {
      throw new HttpError(401, 'Invalid or expired Firebase ID token');
    }
    throw error;
  }
  next();
}));

async function roleFor(pondId: string, uid: string): Promise<'owner' | 'viewer'> {
  const snapshot = await database.ref('pondMembers').child(pondId).child(uid).child('role').get();
  const role: unknown = snapshot.val();
  if (role !== 'owner' && role !== 'viewer') throw new HttpError(403, 'No access to this pond');
  return role;
}

api.get('/ponds', route(async (_req, res) => {
  const memberships = await database.ref('pondMembers').get();
  const ponds: Array<{ pondId: string; role: string; info: unknown }> = [];
  const ids: Array<{ pondId: string; role: string }> = [];
  memberships.forEach(child => {
    const role: unknown = child.child(res.locals.uid).child('role').val();
    if (child.key && (role === 'owner' || role === 'viewer')) ids.push({ pondId: child.key, role });
  });
  await Promise.all(ids.map(async ({ pondId, role }) => {
    const info = await database.ref('ponds').child(pondId).child('info').get();
    ponds.push({ pondId, role, info: info.val() });
  }));
  ponds.sort((a, b) => a.pondId.localeCompare(b.pondId));
  res.json({ ponds });
}));

api.post('/auth/bootstrap', route(async (req, res) => {
  const { pondId } = bootstrapPondSchema.parse(req.body ?? {});
  const infoSnap = await database.ref('ponds').child(pondId).child('info').get();
  if (!infoSnap.exists()) throw new HttpError(404, `Không tìm thấy ao nuôi "${pondId}"`);
  const memberRef = database.ref('pondMembers').child(pondId).child(res.locals.uid);
  const existing = (await memberRef.child('role').get()).val();
  if (existing === 'owner' || existing === 'viewer') {
    res.json({ pondId, role: existing, created: false });
    return;
  }
  await memberRef.set({ role: 'viewer', joinedAt: Date.now() });
  res.status(201).json({ pondId, role: 'viewer', created: true });
}));

api.use('/ponds/:pondId', route(async (req, res, next) => {
  const pondId = keySchema.parse(req.params.pondId);
  res.locals.pondId = pondId;
  res.locals.role = await roleFor(pondId, res.locals.uid);
  next();
}));

function pondRef(res: Response) { return database.ref('ponds').child(res.locals.pondId); }
function requireOwner(res: Response) {
  if (res.locals.role !== 'owner') throw new HttpError(403, 'Owner role required');
}
async function appendAuditLog(res: Response, action: string, detail: string) {
  await pondRef(res).child('auditLogs').push({
    ts: Date.now(),
    uid: res.locals.uid,
    email: res.locals.email ?? null,
    role: res.locals.role,
    action,
    detail,
  });
}
function summarizeControl(patch: { mode?: string; pump?: boolean; aerator?: boolean; feedNow?: true }): string {
  const parts: string[] = [];
  if (patch.mode) parts.push(patch.mode === 'manual' ? 'Chuyển chế độ Thủ công' : 'Chuyển chế độ Tự động');
  if (patch.pump !== undefined) parts.push(patch.pump ? 'Bật máy bơm nước' : 'Tắt máy bơm nước');
  if (patch.aerator !== undefined) parts.push(patch.aerator ? 'Bật quạt sục oxy' : 'Tắt quạt sục oxy');
  if (patch.feedNow) parts.push('Gửi lệnh cho ăn');
  return parts.join(' · ') || 'Cập nhật điều khiển';
}

api.get('/ponds/:pondId/latest', route(async (_req, res) => {
  const result = await pondRef(res).child('latest').get();
  res.json({ latest: result.val() });
}));
api.get('/ponds/:pondId/info', route(async (_req, res) => {
  const result = await pondRef(res).child('info').get();
  res.json({ info: result.val() });
}));
api.patch('/ponds/:pondId/info', route(async (req, res) => {
  requireOwner(res);
  const patch = pondInfoPatchSchema.parse(req.body);
  const ref = pondRef(res).child('info');
  await ref.update(patch);
  const updated = (await ref.get()).val();
  await appendAuditLog(res, 'info', `Cập nhật thông tin ao (${Object.keys(patch).join(', ')})`);
  res.json({ info: updated });
}));
api.get('/ponds/:pondId/thresholds', route(async (_req, res) => {
  const result = await pondRef(res).child('thresholds').get();
  res.json({ thresholds: result.val() });
}));

api.patch('/ponds/:pondId/thresholds', route(async (req, res) => {
  requireOwner(res);
  const patch = thresholdPatchSchema.parse(req.body);
  const reference = pondRef(res).child('thresholds');
  let invalid = false;
  const result = await reference.transaction(current => {
    // Firebase may call the transaction first with an uncached null value.
    // Returning null lets the server retry with its authoritative value.
    if (current === null) return null;
    if (typeof current !== 'object' || Array.isArray(current)) { invalid = true; return; }
    const candidate = { ...current, ...patch };
    if (!thresholdsSchema.safeParse(candidate).success) { invalid = true; return; }
    invalid = false;
    return candidate;
  });
  if (!result.committed || invalid || !result.snapshot.exists()) throw new HttpError(422, 'Stored thresholds missing or resulting thresholds invalid');
  await appendAuditLog(res, 'thresholds', 'Cập nhật ngưỡng cảnh báo');
  res.json({ thresholds: result.snapshot.val() });
}));

api.patch('/ponds/:pondId/control', route(async (req, res) => {
  requireOwner(res);
  const patch = controlSchema.parse(req.body);
  const reference = pondRef(res).child('control');
  let conflict = '';
  const result = await reference.transaction(current => {
    if (current === null) return null;
    if (typeof current !== 'object' || Array.isArray(current)) { conflict = 'Control has not been initialized by the device'; return; }
    const nextMode = patch.mode ?? current.mode;
    if ((patch.pump !== undefined || patch.aerator !== undefined) && nextMode !== 'manual') {
      conflict = 'Pump and aerator commands require manual mode'; return;
    }
    if (patch.feedNow && current.feedNow === true) {
      conflict = 'A feeding request is already pending'; return;
    }
    conflict = '';
    return { ...current, ...patch };
  });
  if (!result.committed || !result.snapshot.exists()) throw new HttpError(409, conflict || 'Control has not been initialized by the device');
  await appendAuditLog(res, 'control', summarizeControl(patch));
  res.json({ control: result.snapshot.val(), message: 'Command stored; device execution is not yet confirmed' });
}));

api.get('/ponds/:pondId/audit-logs', route(async (req, res) => {
  const limit = auditLimitSchema.parse(req.query.limit);
  // Use orderByKey() so Firebase RTDB does not require a custom ".indexOn": ["ts"] rule;
  // Firebase push keys are strictly ordered chronologically.
  const snapshot = await pondRef(res).child('auditLogs').orderByKey().limitToLast(limit).get();
  const logs: Entry[] = [];
  snapshot.forEach(child => {
    const value: unknown = child.val();
    if (child.key && value && typeof value === 'object' && typeof (value as { ts?: unknown }).ts === 'number') {
      logs.push({ ...(value as Record<string, unknown>), id: child.key, ts: (value as { ts: number }).ts });
    }
  });
  logs.sort((a, b) => b.ts - a.ts || b.id.localeCompare(a.id));
  res.json({ logs });
}));

const DEFAULT_SCHEDULE = { enabled: false, times: ['07:00', '11:30', '17:00'] };
api.get('/ponds/:pondId/schedule', route(async (_req, res) => {
  const val = (await pondRef(res).child('schedule').get()).val();
  if (val && typeof val === 'object' && typeof val.enabled === 'boolean' && Array.isArray(val.times)) {
    res.json({ schedule: val });
    return;
  }
  res.json({ schedule: DEFAULT_SCHEDULE });
}));
api.patch('/ponds/:pondId/schedule', route(async (req, res) => {
  requireOwner(res);
  const parsed = scheduleSchema.parse(req.body);
  const schedule = { enabled: parsed.enabled, times: [...parsed.times].sort(), updatedAt: Date.now() };
  await pondRef(res).child('schedule').set(schedule);
  await appendAuditLog(res, 'schedule', schedule.enabled ? `Bật lịch cho ăn (${schedule.times.join(', ') || 'trống'})` : 'Tắt lịch cho ăn tự động');
  res.json({ schedule });
}));

api.get('/ponds/:pondId/members', route(async (_req, res) => {
  const snap = await database.ref('pondMembers').child(res.locals.pondId).get();
  const raw: Array<{ uid: string; role: 'owner' | 'viewer' }> = [];
  snap.forEach(child => {
    const role: unknown = child.child('role').val();
    if (child.key && (role === 'owner' || role === 'viewer')) raw.push({ uid: child.key, role });
  });
  const userMap = new Map<string, { email: string | null; displayName: string | null }>();
  if (raw.length) {
    try {
      const result = await auth.getUsers(raw.map(m => ({ uid: m.uid })));
      for (const user of result.users) {
        userMap.set(user.uid, { email: user.email || null, displayName: user.displayName || null });
      }
    } catch { /* fallback to null metadata if auth lookup is unavailable */ }
  }
  const members = raw
    .map(m => ({
      uid: m.uid,
      email: userMap.get(m.uid)?.email ?? null,
      displayName: userMap.get(m.uid)?.displayName ?? null,
      role: m.role,
    }))
    .sort((a, b) => (a.role === b.role ? a.uid.localeCompare(b.uid) : a.role === 'owner' ? -1 : 1));
  res.json({ members });
}));

api.patch('/ponds/:pondId/members/:memberUid', route(async (req, res) => {
  requireOwner(res);
  const memberUid = keySchema.parse(req.params.memberUid);
  if (memberUid === res.locals.uid) {
    throw new HttpError(400, 'Không thể tự thay đổi quyền của chính mình');
  }
  const { role } = memberRoleSchema.parse(req.body);
  const ref = database.ref('pondMembers').child(res.locals.pondId).child(memberUid);
  if (!(await ref.get()).exists()) {
    throw new HttpError(404, 'Không tìm thấy thành viên này trong ao');
  }
  await ref.update({ role, updatedAt: Date.now() });
  await appendAuditLog(res, 'members', `Đổi quyền thành viên thành ${role === 'owner' ? 'Chủ ao' : 'Người xem'}`);
  res.json({ uid: memberUid, role });
}));

api.delete('/ponds/:pondId/members/:memberUid', route(async (req, res) => {
  requireOwner(res);
  const memberUid = keySchema.parse(req.params.memberUid);
  if (memberUid === res.locals.uid) {
    throw new HttpError(400, 'Không thể tự gỡ tài khoản của chính mình khỏi ao');
  }
  const ref = database.ref('pondMembers').child(res.locals.pondId).child(memberUid);
  await ref.remove();
  await appendAuditLog(res, 'members', 'Gỡ một thành viên khỏi ao nuôi');
  res.status(204).end();
}));

api.post('/ponds/:pondId/push-test', route(async (_req, res) => {
  const snap = await database.ref('pushTokens').child(res.locals.uid).get();
  const tokens: string[] = [];
  snap.forEach(child => {
    const tok: unknown = child.child('expoPushToken').val();
    if (typeof tok === 'string' && tok.length) tokens.push(tok);
  });
  if (!tokens.length) throw new HttpError(400, 'Chưa có thiết bị nào đăng ký thông báo đẩy cho tài khoản này');
  let accepted = 0;
  const errors: string[] = [];
  for (const token of tokens) {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        to: token,
        title: 'SmartPond · Thử thông báo',
        body: `Kết nối thông báo đẩy cho ${res.locals.pondId} đang hoạt động bình thường.`,
        sound: 'default',
        priority: 'high',
        channelId: 'alerts',
        data: { pondId: res.locals.pondId, test: true },
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) { errors.push(`Expo HTTP ${response.status}`); continue; }
    const jsonBody: any = await response.json();
    const ticket = Array.isArray(jsonBody.data) ? jsonBody.data[0] : jsonBody.data;
    if (ticket?.status === 'ok') accepted++;
    else errors.push(ticket?.details?.error || ticket?.message || 'Expo rejected push test');
  }
  res.json({ sent: tokens.length, accepted, errors });
}));

type Entry = { id: string; ts: number; [key: string]: unknown };
async function readRange(res: Response, branch: 'history' | 'alerts', from: number, to: number): Promise<Entry[]> {
  const result: Entry[] = [];
  let cursor: { ts: number; id: string } | undefined;
  while (true) {
    const query = pondRef(res).child(branch).orderByChild('ts');
    const snapshot = await (cursor ? query.startAfter(cursor.ts, cursor.id) : query.startAt(from))
      .endAt(to).limitToFirst(2000).get();
    let count = 0;
    let last: { ts: number; id: string } | undefined;
    snapshot.forEach(child => {
      count++;
      const value: unknown = child.val();
      if (child.key && value && typeof value === 'object' && typeof (value as { ts?: unknown }).ts === 'number') {
        const entry = { ...(value as Record<string, unknown>), id: child.key, ts: (value as { ts: number }).ts };
        result.push(entry);
        last = { ts: entry.ts, id: entry.id };
      }
    });
    if (result.length > 150000) throw new HttpError(413, 'Too many records; request a shorter time range');
    if (count < 2000 || !last) break;
    cursor = last;
  }
  return result.sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id));
}

const metrics = ['temp', 'ph', 'do', 'turbidity', 'waterLevel', 'distance'] as const;
api.get('/ponds/:pondId/history', route(async (req, res) => {
  const { from, to } = timeRangeSchema.parse(req.query);
  const interval = z.enum(['raw', 'hour', 'day']).default('raw').parse(req.query.interval);
  const entries = await readRange(res, 'history', from, to);
  if (interval === 'raw') { res.json({ interval, entries }); return; }
  const duration = interval === 'hour' ? 3600000 : 86400000;
  const buckets = new Map<number, Entry[]>();
  for (const item of entries) {
    const start = Math.floor(item.ts / duration) * duration;
    const bucket = buckets.get(start) || [];
    bucket.push(item);
    buckets.set(start, bucket);
  }
  const data = [...buckets].map(([ts, items]) => {
    const averages: Record<string, number | null> = {};
    for (const metric of metrics) {
      const values = items.map(item => item[metric]).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
      averages[metric] = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    }
    return { ts, count: items.length, averages };
  });
  res.json({ interval, timeZone: 'UTC', entries: data });
}));

api.get('/ponds/:pondId/alerts', route(async (req, res) => {
  const { from, to } = timeRangeSchema.parse(req.query);
  const type = z.string().max(100).optional().parse(req.query.type);
  const entries = await readRange(res, 'alerts', from, to);
  res.json({ alerts: entries.filter(item => !type || (Array.isArray(item.types) && item.types.includes(type))).reverse() });
}));

api.delete('/ponds/:pondId/alerts/:alertId', route(async (req, res) => {
  requireOwner(res);
  const alertId = keySchema.parse(req.params.alertId);
  await pondRef(res).child('alerts').child(alertId).remove();
  await appendAuditLog(res, 'alerts', 'Xóa 1 cảnh báo cũ');
  res.status(204).end();
}));

api.delete('/ponds/:pondId/alerts', route(async (_req, res) => {
  requireOwner(res);
  await pondRef(res).child('alerts').remove();
  await appendAuditLog(res, 'alerts', 'Xóa toàn bộ cảnh báo cũ');
  res.status(204).end();
}));

api.post('/push-tokens', route(async (req, res) => {
  const { token } = tokenSchema.parse(req.body);
  const tokenId = createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  const reference = database.ref('pushTokens').child(res.locals.uid).child(tokenId);
  await reference.transaction(current => registerPushToken(current, token, now));
  res.status(201).json({ tokenId });
}));
api.delete('/push-tokens/:tokenId', route(async (req, res) => {
  const tokenId = z.string().regex(/^[a-f0-9]{64}$/).parse(req.params.tokenId);
  await database.ref('pushTokens').child(res.locals.uid).child(tokenId).remove();
  res.status(204).end();
}));

app.use('/api/v1', api);
app.use((_req, _res, next) => { next(new HttpError(404, 'Not found')); });
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof ZodError) { res.status(400).json({ error: 'Invalid request', details: error.issues }); return; }
  if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
  if ((error as { type?: string })?.type === 'entity.too.large') { res.status(413).json({ error: 'Request body too large' }); return; }
  if (error instanceof SyntaxError && 'body' in error) { res.status(400).json({ error: 'Invalid JSON' }); return; }
  console.error(error);
  res.status(500).json({ error: 'Internal server error' });
});
export { app };
