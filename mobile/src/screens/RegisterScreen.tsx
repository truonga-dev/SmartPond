import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth, hasFirebaseConfig } from '../firebase';
import { hasApiConfig } from '../api';
import { bootstrapUserPond, mapAuthError, signInWithGoogle } from '../googleAuth';
import { AppTheme } from '../theme';
import { ActionButton, Card, FadeSlideView, SmartPondLogo } from '../components/UiKit';

const ANDROID_TOP_INSET = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 28) : 0;

function computeStrength(pw: string): { score: number; label: string; colorKey: 'danger' | 'warn' | 'accent' | 'safe' } {
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  const lvl = Math.max(1, score);
  const labels = ['', 'Yếu', 'Trung bình', 'Khá tốt', 'Mạnh'];
  const keys: Array<'danger' | 'warn' | 'accent' | 'safe'> = ['danger', 'danger', 'warn', 'accent', 'safe'];
  return { score: lvl, label: labels[lvl], colorKey: keys[lvl] };
}

export function RegisterScreen({
  theme,
  onGoLogin,
}: {
  theme: AppTheme;
  onGoLogin: () => void;
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pondId, setPondId] = useState('pond01');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const strength = password.length > 0 ? computeStrength(password) : null;

  const register = async () => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPond = pondId.trim() || 'pond01';

    if (cleanName.length < 2) {
      setError('Vui lòng nhập họ và tên.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
      try {
        await bootstrapUserPond(cred.user, cleanPond);
      } catch {
        // Account is created; Dashboard will still open and show pond status if pondId was not found.
      }
    } catch (e) {
      setError(mapAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setGoogleBusy(true);
    setError('');
    try {
      await signInWithGoogle(pondId.trim() || 'pond01');
    } catch (e) {
      setError(mapAuthError(e));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={[styles.hero, { backgroundColor: theme.hero }]}>
            <View style={styles.topRow}>
              <View style={styles.brandRow}>
                <SmartPondLogo size={42} />
                <View>
                  <Text style={styles.brandName}>SMARTPOND</Text>
                  <Text style={styles.brandSub}>Tạo tài khoản mới</Text>
                </View>
              </View>
              <TouchableOpacity onPress={onGoLogin} style={styles.ghostBtn} activeOpacity={0.8}>
                <Text style={styles.ghostTxt}>Đăng nhập</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.heroTitle}>Bắt đầu quản lý ao nuôi</Text>
            <Text style={styles.heroSub}>
              Đăng ký để theo dõi chỉ số nước và nhận cảnh báo theo thời gian thực.
            </Text>
          </View>

          <FadeSlideView delay={50} offsetY={14} style={styles.formWrap}>
            <Card theme={theme} style={styles.card}>
              <Text style={[styles.label, { color: theme.ink, marginTop: 2 }]}>Họ và tên</Text>
              <View style={[styles.inputRow, { backgroundColor: theme.input, borderColor: theme.border }]}>
                <Ionicons name="person-outline" size={17} color={theme.accent} />
                <TextInput
                  style={[styles.input, { color: theme.ink }]}
                  placeholder="Ví dụ: Nguyễn Văn An"
                  placeholderTextColor={theme.muted}
                  value={fullName}
                  onChangeText={setFullName}
                />
              </View>

              <Text style={[styles.label, { color: theme.ink }]}>Email</Text>
              <View style={[styles.inputRow, { backgroundColor: theme.input, borderColor: theme.border }]}>
                <Ionicons name="mail-outline" size={17} color={theme.accent} />
                <TextInput
                  style={[styles.input, { color: theme.ink }]}
                  placeholder="name@example.com"
                  placeholderTextColor={theme.muted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <Text style={[styles.label, { color: theme.ink }]}>Mật khẩu</Text>
              <View style={[styles.inputRow, { backgroundColor: theme.input, borderColor: theme.border }]}>
                <Ionicons name="lock-closed-outline" size={17} color={theme.accent} />
                <TextInput
                  style={[styles.input, { color: theme.ink }]}
                  placeholder="Tối thiểu 6 ký tự"
                  placeholderTextColor={theme.muted}
                  secureTextEntry={!showPass}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity onPress={() => setShowPass(v => !v)} hitSlop={8}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={theme.muted} />
                </TouchableOpacity>
              </View>

              {strength ? (
                <View style={styles.strengthRow}>
                  <View style={styles.strengthBars}>
                    {[1, 2, 3, 4].map(n => (
                      <View
                        key={n}
                        style={[
                          styles.strengthBar,
                          { backgroundColor: n <= strength.score ? theme[strength.colorKey] : theme.border },
                        ]}
                      />
                    ))}
                  </View>
                  <Text style={[styles.strengthLbl, { color: theme[strength.colorKey] }]}>{strength.label}</Text>
                </View>
              ) : null}

              <Text style={[styles.label, { color: theme.ink }]}>Nhập lại mật khẩu</Text>
              <View style={[styles.inputRow, { backgroundColor: theme.input, borderColor: theme.border }]}>
                <Ionicons name="lock-closed-outline" size={17} color={theme.accent} />
                <TextInput
                  style={[styles.input, { color: theme.ink }]}
                  placeholder="Nhập lại mật khẩu"
                  placeholderTextColor={theme.muted}
                  secureTextEntry={!showPass}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
              </View>

              <Text style={[styles.label, { color: theme.ink }]}>Mã ao nuôi</Text>
              <View style={[styles.inputRow, { backgroundColor: theme.input, borderColor: theme.border }]}>
                <Ionicons name="water-outline" size={17} color={theme.accent} />
                <TextInput
                  style={[styles.input, { color: theme.ink }]}
                  placeholder="pond01"
                  placeholderTextColor={theme.muted}
                  autoCapitalize="none"
                  value={pondId}
                  onChangeText={setPondId}
                />
              </View>

              {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}

              <View style={{ marginTop: 16 }}>
                <ActionButton
                  theme={theme}
                  title={busy ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
                  icon="arrow-forward"
                  loading={busy}
                  disabled={googleBusy || !hasFirebaseConfig || !hasApiConfig}
                  onPress={() => void register()}
                />
              </View>

              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
                <Text style={[styles.dividerTxt, { color: theme.muted }]}>hoặc</Text>
                <View style={[styles.dividerLine, { backgroundColor: theme.border }]} />
              </View>

              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.82}
                disabled={busy || googleBusy}
                onPress={() => void handleGoogle()}
                style={[
                  styles.googleBtn,
                  { backgroundColor: theme.surfaceAlt, borderColor: theme.borderStrong },
                  (busy || googleBusy) && { opacity: 0.55 },
                ]}
              >
                {googleBusy ? (
                  <ActivityIndicator size="small" color={theme.accent} />
                ) : (
                  <Ionicons name="logo-google" size={17} color="#EA4335" />
                )}
                <Text style={[styles.googleTxt, { color: theme.ink }]}>Đăng ký với Google</Text>
              </TouchableOpacity>
            </Card>

            <View style={styles.switchRow}>
              <Text style={[styles.switchTxt, { color: theme.muted }]}>Đã có tài khoản? </Text>
              <TouchableOpacity onPress={onGoLogin} hitSlop={8}>
                <Text style={[styles.switchLink, { color: theme.accent }]}>Đăng nhập</Text>
              </TouchableOpacity>
            </View>
          </FadeSlideView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 28 },
  hero: {
    paddingHorizontal: 22,
    paddingTop: ANDROID_TOP_INSET + 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  brandName: { fontSize: 13.5, fontWeight: '800', letterSpacing: 1.4, color: '#9EF0E1' },
  brandSub: { fontSize: 11.5, color: '#CBEAE3', marginTop: 2 },
  ghostBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  ghostTxt: { color: '#EAF6F3', fontSize: 11.5, fontWeight: '700' },
  heroTitle: { fontSize: 23, fontWeight: '800', color: '#FFFFFF', lineHeight: 30, marginTop: 16 },
  heroSub: { fontSize: 12.5, color: '#A7D5CC', lineHeight: 19, marginTop: 6 },
  formWrap: { padding: 18, gap: 14 },
  card: { padding: 18 },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, minHeight: 46 },
  input: { flex: 1, fontSize: 13.5, paddingVertical: 10 },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  strengthBars: { flex: 1, flexDirection: 'row', gap: 4 },
  strengthBar: { flex: 1, height: 4, borderRadius: 99 },
  strengthLbl: { fontSize: 11, fontWeight: '700' },
  error: { fontSize: 12, fontWeight: '600', marginTop: 10, lineHeight: 17 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  dividerLine: { flex: 1, height: 1 },
  dividerTxt: { fontSize: 11.5, fontWeight: '600' },
  googleBtn: {
    minHeight: 46,
    borderRadius: 13,
    borderWidth: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  googleTxt: { fontSize: 13.5, fontWeight: '700' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  switchTxt: { fontSize: 13 },
  switchLink: { fontSize: 13, fontWeight: '800' },
});
