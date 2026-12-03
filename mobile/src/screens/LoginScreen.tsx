import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, hasFirebaseConfig } from '../firebase';
import { hasApiConfig } from '../api';
import { AppTheme } from '../theme';
import { ActionButton, Card, SmartPondLogo } from '../components/UiKit';

const ANDROID_TOP_INSET = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 28) : 0;

export function LoginScreen({ theme }: { theme: AppTheme }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const login = async () => {
    setBusy(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch {
      setError('Không đăng nhập được. Kiểm tra email, mật khẩu và cấu hình Firebase.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={[styles.hero, { backgroundColor: theme.hero }]}>
            <View style={styles.brandRow}>
              <SmartPondLogo size={46} />
              <View>
                <Text style={styles.brandName}>SMARTPOND</Text>
                <Text style={styles.brandSub}>Trang trại thủy sản thông minh</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>Kiểm soát ao nuôi{'\n'}chủ động 24/7.</Text>
            <Text style={styles.heroSub}>
              Giám sát 5 chỉ số nước theo thời gian thực, điều khiển thiết bị và nhận cảnh báo đẩy tức thì.
            </Text>
          </View>

          <View style={styles.formWrap}>
            <Card theme={theme} style={styles.card}>
              <Text style={[styles.cardTitle, { color: theme.ink }]}>Đăng nhập tài khoản</Text>
              <Text style={[styles.cardSub, { color: theme.muted }]}>
                Sử dụng tài khoản Firebase đã được cấp quyền vào ao nuôi.
              </Text>

              {!hasFirebaseConfig || !hasApiConfig ? (
                <View style={[styles.warnBox, { backgroundColor: theme.warnBg, borderColor: theme.warnBorder }]}>
                  <Text style={[styles.warnTxt, { color: theme.warn }]}>
                    Chưa cấu hình Firebase hoặc địa chỉ API. Kiểm tra file mobile/.env.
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

              <Text style={[styles.label, { color: theme.ink }]}>Mật khẩu</Text>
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

              <View style={{ marginTop: 14 }}>
                <ActionButton
                  theme={theme}
                  title={busy ? 'Đang đăng nhập...' : 'Đăng nhập vào hệ thống'}
                  icon="arrow-forward"
                  disabled={busy || !email.trim() || !password || !hasFirebaseConfig || !hasApiConfig}
                  onPress={() => void login()}
                />
              </View>
            </Card>

            <View style={[styles.roleNote, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color={theme.accent} />
              <Text style={[styles.roleText, { color: theme.ink }]}>
                Hỗ trợ phân quyền tự động: <Text style={{ fontWeight: '800' }}>Chủ ao</Text> (điều khiển &amp; đổi ngưỡng) và{' '}
                <Text style={{ fontWeight: '800' }}>Người xem</Text> (chỉ giám sát).
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 28 },
  hero: { paddingHorizontal: 24, paddingTop: ANDROID_TOP_INSET + 24, paddingBottom: 32, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brandName: { fontSize: 14, fontWeight: '800', letterSpacing: 1.4, color: '#9EF0E1' },
  brandSub: { fontSize: 11.5, color: '#CBEAE3', marginTop: 2 },
  heroTitle: { fontSize: 27, fontWeight: '800', color: '#FFFFFF', lineHeight: 34, marginTop: 22 },
  heroSub: { fontSize: 12.5, color: '#A7D5CC', lineHeight: 19, marginTop: 8 },
  formWrap: { padding: 18, gap: 14 },
  card: { padding: 18 },
  cardTitle: { fontSize: 18, fontWeight: '800' },
  cardSub: { fontSize: 12, marginTop: 4, marginBottom: 8 },
  warnBox: { borderRadius: 12, borderWidth: 1, padding: 10, marginVertical: 8 },
  warnTxt: { fontSize: 12, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 6 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, minHeight: 46 },
  input: { flex: 1, fontSize: 13.5, paddingVertical: 10 },
  error: { fontSize: 12, fontWeight: '600', marginTop: 10 },
  roleNote: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 15, borderWidth: 1, padding: 13 },
  roleText: { flex: 1, fontSize: 11.5, lineHeight: 17 },
});
