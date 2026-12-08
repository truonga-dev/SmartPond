import { Linking, Platform } from 'react-native';
import { GoogleAuthProvider, signInWithCustomToken, signInWithPopup, User } from 'firebase/auth';
import { auth } from './firebase';
import { api } from './api';

const API_BASE = (process.env.EXPO_PUBLIC_API_BASE_URL || '').replace(/\/$/, '');
const GOOGLE_BROWSER_BASE = (process.env.EXPO_PUBLIC_GOOGLE_OAUTH_BASE_URL || 'http://localhost:3000/api/v1').replace(/\/$/, '');

export function mapAuthError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code?: unknown }).code) : '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Địa chỉ email không hợp lệ.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email hoặc mật khẩu không chính xác.';
    case 'auth/email-already-in-use':
      return 'Email này đã được đăng ký. Vui lòng đăng nhập.';
    case 'auth/weak-password':
      return 'Mật khẩu quá yếu. Vui lòng nhập tối thiểu 6 ký tự.';
    case 'auth/too-many-requests':
      return 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.';
    case 'auth/popup-closed-by-user':
      return 'Đã hủy đăng nhập bằng Google.';
    case 'auth/operation-not-allowed':
      return 'Phương thức đăng nhập này chưa được bật trên hệ thống.';
    default:
      return error instanceof Error && error.message ? error.message : 'Không thể xử lý yêu cầu. Vui lòng thử lại.';
  }
}

export async function bootstrapUserPond(user: User, pondId = 'pond01'): Promise<void> {
  const cleaned = pondId.trim() || 'pond01';
  await api(user, '/auth/bootstrap', { method: 'POST', body: { pondId: cleaned } });
}

function randomHex(len = 32): string {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * 16)];
  return out;
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function signInWithGoogle(pondId = 'pond01'): Promise<void> {
  const cleanPond = pondId.trim() || 'pond01';

  if (Platform.OS === 'web') {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    try {
      await bootstrapUserPond(cred.user, cleanPond);
    } catch {
      // Existing owners or ponds without bootstrap still proceed to Dashboard.
    }
    return;
  }

  if (!API_BASE) {
    throw new Error('Chưa cấu hình địa chỉ máy chủ API.');
  }

  // Check if backend Google OAuth is configured before opening browser.
  const statusRes = await fetch(`${API_BASE}/auth/google/status`);
  if (!statusRes.ok) throw new Error('Không thể kết nối máy chủ xác thực Google.');
  const statusJson = (await statusRes.json()) as { configured?: boolean };
  if (!statusJson.configured) {
    throw new Error('Backend chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trong backend/.env.');
  }

  const session = randomHex(32);
  const startUrl = `${GOOGLE_BROWSER_BASE}/auth/google/start?session=${session}&pondId=${encodeURIComponent(cleanPond)}`;
  await Linking.openURL(startUrl);

  // Poll backend for the one-time Firebase Custom Token (up to 90s while user completes Google sign-in in browser).
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    await wait(1500);
    try {
      const res = await fetch(`${API_BASE}/auth/google/result?session=${session}`);
      if (!res.ok) continue;
      const body = (await res.json()) as { status?: string; customToken?: string; error?: string };
      if (body.status === 'ready' && body.customToken) {
        await signInWithCustomToken(auth, body.customToken);
        return;
      }
      if (body.status === 'error') {
        throw new Error(body.error || 'Đăng nhập Google thất bại.');
      }
    } catch (e) {
      if (e instanceof Error && e.message && !e.message.includes('Network request failed')) {
        throw e;
      }
    }
  }

  throw new Error('Hết thời gian chờ xác thực Google. Vui lòng thử lại.');
}
