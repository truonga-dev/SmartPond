import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { auth, database } from './firebase.js';
import { keySchema } from './validation.js';

type PendingState = { sessionId: string; pondId: string; expiresAt: number };
type SessionResult =
  | { status: 'ready'; customToken: string; email: string; expiresAt: number }
  | { status: 'error'; error: string; expiresAt: number };

const SESSION_RE = /^[a-f0-9]{16,64}$/;
const STATE_TTL_MS = 5 * 60 * 1000;
const RESULT_TTL_MS = 2 * 60 * 1000;

const pendingStates = new Map<string, PendingState>();
const sessionResults = new Map<string, SessionResult>();

function pruneExpired() {
  const now = Date.now();
  for (const [k, v] of pendingStates) if (v.expiresAt < now) pendingStates.delete(k);
  for (const [k, v] of sessionResults) if (v.expiresAt < now) sessionResults.delete(k);
}

function getOAuthConfig() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const port = process.env.PORT || '3000';
  const redirectUri = (process.env.GOOGLE_REDIRECT_URI || `http://localhost:${port}/api/v1/auth/google/callback`).trim();
  return { clientId, clientSecret, redirectUri, configured: Boolean(clientId && clientSecret) };
}

function renderResultPage(ok: boolean, title: string, detail: string): string {
  const accent = ok ? '#097C76' : '#C8372D';
  const badgeBg = ok ? '#E2F7EF' : '#FDECEB';
  const icon = ok ? '&#10003;' : '&#10005;';
  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — SmartPond</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F3F8F6;font-family:system-ui,-apple-system,sans-serif;color:#133036;padding:24px;}
    .card{max-width:380px;width:100%;background:#fff;border:1px solid #E2ECE8;border-radius:22px;padding:28px 24px;text-align:center;box-shadow:0 16px 40px rgba(9,124,118,0.08);}
    .ico{width:56px;height:56px;border-radius:99px;background:${badgeBg};color:${accent};font-size:28px;font-weight:800;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;}
    h1{margin:0 0 8px;font-size:19px;font-weight:800;}
    p{margin:0;font-size:13.5px;line-height:1.55;color:#647F83;}
    .hint{margin-top:18px;padding:11px 14px;border-radius:12px;background:#F3F8F6;font-size:12.5px;font-weight:700;color:${accent};}
  </style>
</head>
<body>
  <div class="card">
    <div class="ico">${icon}</div>
    <h1>${title}</h1>
    <p>${detail}</p>
    <div class="hint">${ok ? 'Bạn có thể quay lại ứng dụng SmartPond ngay bây giờ.' : 'Đóng trang này và thử lại trong ứng dụng SmartPond.'}</div>
  </div>
</body>
</html>`;
}

export function createGoogleOAuthRouter(): Router {
  const router = Router();

  router.get('/status', (_req, res) => {
    const cfg = getOAuthConfig();
    res.json({ configured: cfg.configured, redirectUri: cfg.redirectUri });
  });

  router.get('/start', (req, res) => {
    pruneExpired();
    const cfg = getOAuthConfig();
    if (!cfg.configured) {
      res.status(503).type('html').send(
        renderResultPage(false, 'Chưa cấu hình Google OAuth', 'Thiếu GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trong backend/.env.'),
      );
      return;
    }

    const sessionId = typeof req.query.session === 'string' ? req.query.session.trim() : '';
    if (!SESSION_RE.test(sessionId)) {
      res.status(400).type('html').send(renderResultPage(false, 'Phiên đăng nhập không hợp lệ', 'Vui lòng mở lại từ ứng dụng SmartPond.'));
      return;
    }

    const rawPond = typeof req.query.pondId === 'string' && req.query.pondId.trim() ? req.query.pondId.trim() : 'pond01';
    const parsedPond = keySchema.safeParse(rawPond);
    const pondId = parsedPond.success ? parsedPond.data : 'pond01';

    const state = randomBytes(24).toString('hex');
    pendingStates.set(state, { sessionId, pondId, expiresAt: Date.now() + STATE_TTL_MS });

    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: cfg.redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      prompt: 'select_account',
      state,
    });
    res.redirect(302, `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  router.get('/callback', async (req, res) => {
    pruneExpired();
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const oauthErr = typeof req.query.error === 'string' ? req.query.error : '';

    const pending = pendingStates.get(state);
    pendingStates.delete(state);
    if (!pending) {
      res.status(400).type('html').send(renderResultPage(false, 'Phiên đã hết hạn', 'Yêu cầu đăng nhập đã quá thời gian hoặc không hợp lệ.'));
      return;
    }

    if (oauthErr || !code) {
      sessionResults.set(pending.sessionId, {
        status: 'error',
        error: oauthErr === 'access_denied' ? 'Bạn đã hủy đăng nhập Google.' : 'Không nhận được mã xác thực từ Google.',
        expiresAt: Date.now() + RESULT_TTL_MS,
      });
      res.status(200).type('html').send(renderResultPage(false, 'Đã hủy đăng nhập', 'Bạn đã hủy quá trình xác thực Google.'));
      return;
    }

    try {
      const cfg = getOAuthConfig();
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: cfg.redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
        signal: AbortSignal.timeout(15000),
      });
      const tokenJson: any = await tokenRes.json();
      if (!tokenRes.ok || typeof tokenJson.access_token !== 'string') {
        throw new Error(tokenJson.error_description || 'Không đổi được mã xác thực Google');
      }

      const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        signal: AbortSignal.timeout(15000),
      });
      const profile: any = await infoRes.json();
      if (!infoRes.ok || typeof profile.email !== 'string' || profile.email_verified !== true) {
        throw new Error('Tài khoản Google chưa xác minh email');
      }

      const email = profile.email.trim().toLowerCase();
      const displayName = typeof profile.name === 'string' && profile.name.trim() ? profile.name.trim() : undefined;

      let userRecord;
      try {
        userRecord = await auth.getUserByEmail(email);
      } catch (err: any) {
        if (err?.code === 'auth/user-not-found') {
          userRecord = await auth.createUser({ email, emailVerified: true, displayName });
        } else {
          throw err;
        }
      }

      // Grant viewer role on the target pond if user has no membership yet (never downgrade an owner).
      const pondInfoSnap = await database.ref('ponds').child(pending.pondId).child('info').get();
      if (pondInfoSnap.exists()) {
        const memberRef = database.ref('pondMembers').child(pending.pondId).child(userRecord.uid);
        const existingRole = (await memberRef.child('role').get()).val();
        if (existingRole !== 'owner' && existingRole !== 'viewer') {
          await memberRef.set({ role: 'viewer', joinedAt: Date.now() });
        }
      }

      const customToken = await auth.createCustomToken(userRecord.uid);
      sessionResults.set(pending.sessionId, {
        status: 'ready',
        customToken,
        email,
        expiresAt: Date.now() + RESULT_TTL_MS,
      });

      res.status(200).type('html').send(
        renderResultPage(true, 'Đăng nhập thành công', `Đã xác thực tài khoản ${email}.`),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Xác thực Google thất bại';
      sessionResults.set(pending.sessionId, {
        status: 'error',
        error: msg,
        expiresAt: Date.now() + RESULT_TTL_MS,
      });
      res.status(500).type('html').send(renderResultPage(false, 'Đăng nhập thất bại', msg));
    }
  });

  router.get('/result', (req, res) => {
    pruneExpired();
    const sessionId = typeof req.query.session === 'string' ? req.query.session.trim() : '';
    if (!SESSION_RE.test(sessionId)) {
      res.status(400).json({ error: 'Invalid session' });
      return;
    }
    const found = sessionResults.get(sessionId);
    if (!found) {
      res.json({ status: 'pending' });
      return;
    }
    sessionResults.delete(sessionId);
    if (found.status === 'ready') {
      res.json({ status: 'ready', customToken: found.customToken, email: found.email });
    } else {
      res.json({ status: 'error', error: found.error });
    }
  });

  return router;
}
