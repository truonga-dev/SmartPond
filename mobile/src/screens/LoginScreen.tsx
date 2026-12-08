import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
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
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { auth, hasFirebaseConfig } from '../firebase';
import { hasApiConfig } from '../api';
import { mapAuthError, signInWithGoogle } from '../googleAuth';
import { AppTheme } from '../theme';
import { ActionButton, Card, FadeSlideView, SmartPondLogo } from '../components/UiKit';

const ANDROID_TOP_INSET = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 28) : 0;

export function LoginScreen({
  theme,
  onGoRegister,
}: {
  theme: AppTheme;
  onGoRegister: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  const [resetErr, setResetErr] = useState('');

  const login = async () => {
    setBusy(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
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
      await signInWithGoogle();
    } catch (e) {
      setError(mapAuthError(e));
    } finally {
      setGoogleBusy(false);
    }
  };

  const openReset = () => {
    setResetEmail(email.trim());
    setResetMsg('');
    setResetErr('');
    setResetOpen(true);
  };

  const submitReset = async () => {
    const target = resetEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setResetErr('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    setResetBusy(true);
    setResetErr('');
    setResetMsg('');
    try {
      await sendPasswordResetEmail(auth, target);
      setResetMsg('Đã gửi liên kết đặt lại mật khẩu. Vui lòng kiểm tra hộp thư của bạn.');
    } catch (e) {
      setResetErr(mapAuthError(e));
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={[styles.hero, { backgroundColor: theme.hero }]}>
            <View style={styles.brandRow}>
              <SmartPondLogo size={42} />
              <View>
                <Text style={styles.brandName}>SMARTPOND</Text>
                <Text style={styles.brandSub}>Trang trại thủy sản thông minh</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>Kiểm soát ao nuôi{'\n'}chủ động 24/7.</Text>
            <Text style={styles.heroSub}>
              Giám sát 5 chỉ số nước theo thời gian thực, điều khiển thiết bị và nhận cảnh báo tức thì.
            </Text>
          </View>

          <FadeSlideView delay={50} offsetY={14} style={styles.formWrap}>
            <Card theme={theme} style={styles.card}>
              <Text style={[styles.cardTitle, { color: theme.ink }]}>Đăng nhập</Text>

              {!hasFirebaseConfig || !hasApiConfig ? (
                <View style={[styles.warnBox, { backgroundColor: theme.warnBg, borderColor: theme.warnBorder }]}>
                  <Text style={[styles.warnTxt, { color: theme.warn }]}>
                    Chưa cấu hình kết nối máy chủ. Kiểm tra tệp mobile/.env.
                  </Text>
                </View>
              ) : null}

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

              <View style={styles.labelRow}>
                <Text style={[styles.label, { color: theme.ink, marginTop: 0, marginBottom: 0 }]}>Mật khẩu</Text>
                <TouchableOpacity onPress={openReset} hitSlop={8}>
                  <Text style={[styles.forgotTxt, { color: theme.accent }]}>Quên mật khẩu?</Text>
                </TouchableOpacity>
              </View>
              <View style={[styles.inputRow, { backgroundColor: theme.input, borderColor: theme.border }]}>
                <Ionicons name="lock-closed-outline" size={17} color={theme.accent} />
                <TextInput
                  style={[styles.input, { color: theme.ink }]}
                  placeholder="Nhập mật khẩu"
                  placeholderTextColor={theme.muted}
                  secureTextEntry={!showPass}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity onPress={() => setShowPass(v => !v)} hitSlop={8}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={18} color={theme.muted} />
                </TouchableOpacity>
              </View>

              {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}

              <View style={{ marginTop: 16 }}>
                <ActionButton
                  theme={theme}
                  title={busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
                  icon="arrow-forward"
                  loading={busy}
                  disabled={googleBusy || !email.trim() || !password || !hasFirebaseConfig || !hasApiConfig}
                  onPress={() => void login()}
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
                <Text style={[styles.googleTxt, { color: theme.ink }]}>Tiếp tục với Google</Text>
              </TouchableOpacity>
            </Card>

            <View style={styles.switchRow}>
              <Text style={[styles.switchTxt, { color: theme.muted }]}>Chưa có tài khoản? </Text>
              <TouchableOpacity onPress={onGoRegister} hitSlop={8}>
                <Text style={[styles.switchLink, { color: theme.accent }]}>Đăng ký ngay</Text>
              </TouchableOpacity>
            </View>
          </FadeSlideView>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Forgot Password Modal */}
      <Modal visible={resetOpen} transparent animationType="fade" onRequestClose={() => setResetOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.surface, borderColor: theme.borderStrong }]}>
            <Text style={[styles.modalTitle, { color: theme.ink }]}>Đặt lại mật khẩu</Text>
            <Text style={[styles.modalSub, { color: theme.muted }]}>
              Nhập email của bạn để nhận liên kết đặt lại mật khẩu.
            </Text>

            <View style={[styles.inputRow, { backgroundColor: theme.input, borderColor: theme.border, marginTop: 12 }]}>
              <Ionicons name="mail-outline" size={17} color={theme.accent} />
              <TextInput
                style={[styles.input, { color: theme.ink }]}
                placeholder="name@example.com"
                placeholderTextColor={theme.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                value={resetEmail}
                onChangeText={setResetEmail}
              />
            </View>

            {resetErr ? <Text style={[styles.error, { color: theme.danger }]}>{resetErr}</Text> : null}
            {resetMsg ? <Text style={[styles.error, { color: theme.safe }]}>{resetMsg}</Text> : null}

            <View style={styles.modalActions}>
              <View style={{ flex: 1 }}>
                <ActionButton theme={theme} title="Đóng" variant="outline" compact onPress={() => setResetOpen(false)} />
              </View>
              <View style={{ flex: 1.3 }}>
                <ActionButton
                  theme={theme}
                  title={resetBusy ? 'Đang gửi...' : 'Gửi liên kết'}
                  loading={resetBusy}
                  compact
                  onPress={() => void submitReset()}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 28 },
  hero: {
    paddingHorizontal: 22,
    paddingTop: ANDROID_TOP_INSET + 20,
    paddingBottom: 28,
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
  heroTitle: { fontSize: 25, fontWeight: '800', color: '#FFFFFF', lineHeight: 32, marginTop: 20 },
  heroSub: { fontSize: 12.5, color: '#A7D5CC', lineHeight: 19, marginTop: 7 },
  formWrap: { padding: 18, gap: 14 },
  card: { padding: 18 },
  cardTitle: { fontSize: 18, fontWeight: '800', marginBottom: 4 },
  warnBox: { borderRadius: 12, borderWidth: 1, padding: 10, marginVertical: 8 },
  warnTxt: { fontSize: 12, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 6 },
  forgotTxt: { fontSize: 12, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, minHeight: 46 },
  input: { flex: 1, fontSize: 13.5, paddingVertical: 10 },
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(4, 12, 16, 0.62)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { borderRadius: 22, borderWidth: 1, padding: 20 },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalSub: { fontSize: 12.5, lineHeight: 18, marginTop: 4 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
});
