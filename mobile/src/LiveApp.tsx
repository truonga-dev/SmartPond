import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onAuthStateChanged, sendPasswordResetEmail, signOut, updateProfile, User } from 'firebase/auth';
import { auth } from './firebase';
import { api, AuditLog, Entry, FeedingSchedule, Latest, Pond, PondMember, pondPath, PushTestResult, Thresholds } from './api';
import { enableNotifications, removeNotificationRegistration, subscribeNotificationTap } from './notifications';
import { AppTheme, DEFAULT_THRESHOLDS, evaluateMetricStatus, formatRelativeAge, getTheme, MetricKey, METRICS, TabId, ThemeMode } from './theme';
import { BrandSplashLoader, DashboardSkeleton, FadeSlideView, FloatingDock, Pill, SmartPondLogo } from './components/UiKit';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { LoginScreen } from './screens/LoginScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { OverviewScreen } from './screens/OverviewScreen';
import { HistoryRange, HistoryScreen } from './screens/HistoryScreen';
import { CommandStatus, ControlScreen } from './screens/ControlScreen';
import { AlertsScreen } from './screens/AlertsScreen';
import { SettingsScreen } from './screens/SettingsScreen';

const THEME_KEY = 'smartpond:theme';
const DEFAULT_SCHEDULE: FeedingSchedule = { enabled: false, times: ['07:00', '11:30', '17:00'] };
const ANDROID_TOP_INSET = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 28) : 0;
const COMMAND_CONFIRM_TIMEOUT_MS = 30000;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Không thể kết nối. Vui lòng thử lại.';
}

function Dashboard({
  user,
  theme,
  themeMode,
  onToggleTheme,
}: {
  user: User;
  theme: AppTheme;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
}) {
  const [tab, setTab] = useState<TabId>('overview');
  const [ponds, setPonds] = useState<Pond[]>([]);
  const [pondId, setPondId] = useState('');
  const [latest, setLatest] = useState<Latest | null>(null);
  const [thresholds, setThresholds] = useState<Thresholds | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [recentHistory, setRecentHistory] = useState<Entry[]>([]);
  const [history, setHistory] = useState<Entry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [metric, setMetric] = useState<MetricKey>('temp');
  const [range, setRange] = useState<HistoryRange>('24h');
  const [alerts, setAlerts] = useState<Entry[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [schedule, setSchedule] = useState<FeedingSchedule>(DEFAULT_SCHEDULE);
  const [members, setMembers] = useState<PondMember[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [lastRead, setLastRead] = useState<number | null>(null);
  const [pushMessage, setPushMessage] = useState('Chưa kiểm tra đăng ký trên thiết bị này.');
  const [pushBusy, setPushBusy] = useState(false);
  const [commandStatus, setCommandStatus] = useState<CommandStatus>({ state: 'idle', text: '' });
  const [liveAlertBanner, setLiveAlertBanner] = useState<string>('');
  const [displayName, setDisplayName] = useState(user.displayName || '');
  const pendingExpectRef = useRef<{ expect: Partial<Latest>; sentAt: number } | null>(null);
  const seenAlertIdsRef = useRef<Set<string> | null>(null);

  const pond = ponds.find(p => p.pondId === pondId);
  const owner = pond?.role === 'owner';
  const stale = Boolean(error || !latest?.ts || Date.now() - latest.ts > 60000 || latest.ts - Date.now() > 30000);
  const conn = error ? { online: false, text: 'Lỗi API' } : formatRelativeAge(latest?.ts);

  // Deep-link push notification tap -> Alerts tab
  useEffect(() => subscribeNotificationTap(() => setTab('alerts')), []);

  // Load accessible ponds
  useEffect(() => {
    let active = true;
    setLoading(true);
    api<{ ponds: Pond[] }>(user, '/ponds')
      .then(res => {
        if (!active) return;
        setPonds(res.ponds);
        setPondId(res.ponds[0]?.pondId || '');
        setError('');
      })
      .catch(e => {
        if (active) setError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user]);

  const loadThresholds = useCallback(async () => {
    if (!pondId) return;
    const res = await api<{ thresholds: Thresholds | null }>(user, `${pondPath(pondId)}/thresholds`);
    setThresholds(res.thresholds);
    setEdit(res.thresholds ? Object.fromEntries(Object.entries(res.thresholds).map(([k, v]) => [k, String(v)])) : {});
  }, [pondId, user]);

  const fetchAlertsRealtime = useCallback(async (showSpinner = false) => {
    if (!pondId) return;
    if (showSpinner) setAlertsLoading(true);
    try {
      const now = Date.now();
      // Add +10m future buffer so Android emulator / device clock skew never hides brand-new alerts.
      const res = await api<{ alerts: Entry[] }>(
        user,
        `${pondPath(pondId)}/alerts?from=${now - 24 * 3600000}&to=${now + 10 * 60000}`,
      );
      setAlerts(res.alerts);
      const ids = new Set(res.alerts.map(a => a.id || String(a.ts)));
      if (seenAlertIdsRef.current === null) {
        seenAlertIdsRef.current = ids;
      } else {
        const newest = res.alerts.find(a => !seenAlertIdsRef.current?.has(a.id || String(a.ts)));
        if (newest) {
          const text =
            (Array.isArray(newest.types) && newest.types.length ? newest.types.map(String).join(', ') : '') ||
            (typeof newest.message === 'string' && newest.message) ||
            'Phát hiện cảnh báo mới từ ao nuôi!';
          const tsText = new Date(newest.ts || Date.now()).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          setLiveAlertBanner(`${tsText} · ${text}`);
        }
        seenAlertIdsRef.current = ids;
      }
    } catch {
      /* handled by manual tab refresh if needed */
    } finally {
      if (showSpinner) setAlertsLoading(false);
    }
  }, [pondId, user]);

  const loadExtras = useCallback(async () => {
    if (!pondId) return;
    const end = Date.now();
    await Promise.allSettled([
      loadThresholds(),
      api<{ entries: Entry[] }>(user, `${pondPath(pondId)}/history?from=${end - 3600000}&to=${end + 10 * 60000}&interval=raw`)
        .then(r => setRecentHistory(r.entries)),
      fetchAlertsRealtime(false),
      api<{ logs: AuditLog[] }>(user, `${pondPath(pondId)}/audit-logs?limit=20`)
        .then(r => setAuditLogs(r.logs)),
      api<{ schedule: FeedingSchedule }>(user, `${pondPath(pondId)}/schedule`)
        .then(r => setSchedule(r.schedule)),
      api<{ members: PondMember[] }>(user, `${pondPath(pondId)}/members`)
        .then(r => setMembers(r.members)),
    ]);
  }, [fetchAlertsRealtime, loadThresholds, pondId, user]);

  // Poll latest telemetry & alerts every 3.5s across all tabs for realtime updates
  useEffect(() => {
    if (!pondId) return;
    let active = true;
    let inFlight = false;
    seenAlertIdsRef.current = null;
    setLatest(null);
    setLastRead(null);
    setError('');
    void loadExtras();

    const refreshRealtime = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const res = await api<{ latest: Latest | null }>(user, `${pondPath(pondId)}/latest`);
        if (!active) return;
        setLatest(res.latest);
        setLastRead(Date.now());
        setError('');

        const pending = pendingExpectRef.current;
        if (pending && res.latest) {
          const matched = Object.entries(pending.expect).every(([k, v]) => (res.latest as Record<string, unknown>)[k] === v);
          if (matched) {
            pendingExpectRef.current = null;
            setCommandStatus({ state: 'confirmed', text: 'ESP32 đã xác nhận thực thi lệnh thành công.' });
          } else if (Date.now() - pending.sentAt > COMMAND_CONFIRM_TIMEOUT_MS) {
            pendingExpectRef.current = null;
            setCommandStatus({ state: 'error', text: 'Đã gửi lệnh nhưng quá 30s chưa thấy ESP32 cập nhật lại.' });
          }
        }
        await fetchAlertsRealtime(false);
      } catch (e) {
        if (active) setError(`Không cập nhật được dữ liệu: ${errorText(e)}`);
      } finally {
        inFlight = false;
      }
    };

    void refreshRealtime();
    const timer = setInterval(refreshRealtime, 3500);
    return () => { active = false; clearInterval(timer); };
  }, [fetchAlertsRealtime, loadExtras, pondId, user]);

  // Load tab-specific data
  const loadTabData = useCallback(async () => {
    if (!pondId) return;
    const end = Date.now();
    if (tab === 'history') {
      setHistoryLoading(true);
      setMessage('');
      try {
        const hours = range === '1h' ? 1 : range === '24h' ? 24 : 168;
        const interval = range === '1h' ? 'raw' : range === '24h' ? 'hour' : 'day';
        const res = await api<{ entries: Entry[] }>(
          user,
          `${pondPath(pondId)}/history?from=${end - hours * 3600000}&to=${end + 10 * 60000}&interval=${interval}`,
        );
        setHistory(res.entries);
      } catch (e) {
        setMessage(errorText(e));
      } finally {
        setHistoryLoading(false);
      }
    } else if (tab === 'alerts') {
      setMessage('');
      await fetchAlertsRealtime(true);
    } else if (tab === 'control') {
      try {
        const [logsRes, schRes] = await Promise.all([
          api<{ logs: AuditLog[] }>(user, `${pondPath(pondId)}/audit-logs?limit=20`),
          api<{ schedule: FeedingSchedule }>(user, `${pondPath(pondId)}/schedule`),
        ]);
        setAuditLogs(logsRes.logs);
        setSchedule(schRes.schedule);
      } catch { /* non-blocking */ }
    } else if (tab === 'settings') {
      try {
        await Promise.all([
          loadThresholds(),
          api<{ schedule: FeedingSchedule }>(user, `${pondPath(pondId)}/schedule`).then(r => setSchedule(r.schedule)),
          api<{ members: PondMember[] }>(user, `${pondPath(pondId)}/members`).then(r => setMembers(r.members)),
        ]);
      } catch (e) {
        setMessage(errorText(e));
      }
    }
  }, [loadThresholds, pondId, range, tab, user]);

  useEffect(() => {
    setMessage('');
    if (tab === 'alerts') setLiveAlertBanner('');
    void loadTabData();
  }, [loadTabData, tab]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadExtras(), loadTabData()]);
    } finally {
      setRefreshing(false);
    }
  };

  // Control commands
  const sendCommand = async (body: Record<string, unknown>, expect?: Partial<Latest>) => {
    if (!pondId || !owner || busy) return;
    if (stale) {
      setCommandStatus({ state: 'error', text: 'Không gửi lệnh vì dữ liệu thiết bị quá cũ (> 60s).' });
      return;
    }
    setBusy(true);
    setCommandStatus({ state: 'waiting', text: 'Đang gửi lệnh tới backend...' });
    try {
      await api(user, `${pondPath(pondId)}/control`, { method: 'PATCH', body });
      if (expect) {
        pendingExpectRef.current = { expect, sentAt: Date.now() };
        setCommandStatus({ state: 'waiting', text: 'Đã lưu lệnh — đang chờ ESP32 xác nhận thực thi...' });
      } else {
        setCommandStatus({ state: 'confirmed', text: 'Đã gửi lệnh cho ăn tới ESP32.' });
      }
      api<{ logs: AuditLog[] }>(user, `${pondPath(pondId)}/audit-logs?limit=20`).then(r => setAuditLogs(r.logs)).catch(() => {});
    } catch (e) {
      setCommandStatus({ state: 'error', text: `Gửi lệnh thất bại: ${errorText(e)}` });
    } finally {
      setBusy(false);
    }
  };

  const confirmSend = (description: string, body: Record<string, unknown>, expect?: Partial<Latest>) => {
    if (Platform.OS === 'web') {
      if (globalThis.confirm(description)) void sendCommand(body, expect);
    } else {
      Alert.alert('Xác nhận điều khiển', description, [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Gửi lệnh', onPress: () => void sendCommand(body, expect) },
      ]);
    }
  };

  // Push notifications
  const handleEnablePush = async () => {
    setPushBusy(true);
    try {
      await enableNotifications(user);
      setPushMessage('● Đã đăng ký thiết bị (FCM V1). Bấm "Thử thông báo" để kiểm tra ngay.');
    } catch (e) {
      setPushMessage(errorText(e));
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    if (!pondId) return;
    setPushBusy(true);
    try {
      const res = await api<PushTestResult>(user, `${pondPath(pondId)}/push-test`, { method: 'POST' });
      if (res.accepted > 0) {
        setPushMessage(`✓ Đã gửi thử thông báo thành công (${res.accepted}/${res.sent} thiết bị).`);
      } else {
        setPushMessage(`Không gửi được thông báo thử: ${res.errors.join(', ') || 'Chưa rõ lỗi'}`);
      }
    } catch (e) {
      setPushMessage(errorText(e));
    } finally {
      setPushBusy(false);
    }
  };

  // Schedule & Thresholds
  const handleSaveSchedule = async (next: { enabled: boolean; times: string[] }) => {
    if (!pondId || !owner || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const res = await api<{ schedule: FeedingSchedule }>(user, `${pondPath(pondId)}/schedule`, { method: 'PATCH', body: next });
      setSchedule(res.schedule);
      setMessage('Đã lưu lịch cho ăn tự động.');
    } catch (e) {
      setMessage(`Không lưu được lịch cho ăn: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveThresholds = async () => {
    if (!pondId || !owner || busy || !thresholds) return;
    const keys: Array<keyof Thresholds> = ['tempMin', 'tempMax', 'phMin', 'phMax', 'doOn', 'doOff', 'turbMax', 'levelLow', 'levelHigh'];
    const next: Record<string, number> = {};
    for (const k of keys) {
      const raw = edit[k]?.trim();
      if (!raw || !Number.isFinite(Number(raw))) {
        setMessage('Vui lòng nhập số hợp lệ cho đủ 9 ngưỡng.');
        return;
      }
      next[k] = Number(raw);
    }
    setBusy(true);
    setMessage('');
    try {
      await api(user, `${pondPath(pondId)}/thresholds`, { method: 'PATCH', body: next });
      await loadThresholds();
      setMessage('Đã lưu ngưỡng cảnh báo. ESP32 sẽ tự động đồng bộ.');
    } catch (e) {
      setMessage(`Không lưu được ngưỡng: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleResetDefaults = () => {
    setEdit(Object.fromEntries(Object.entries(DEFAULT_THRESHOLDS).map(([k, v]) => [k, String(v)])));
    setMessage('Đã điền ngưỡng mặc định — bấm "Lưu cấu hình ngưỡng" để áp dụng.');
  };

  const handleDeleteAlert = async (alertId: string) => {
    if (!pondId || !owner || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await api(user, `${pondPath(pondId)}/alerts/${encodeURIComponent(alertId)}`, { method: 'DELETE' });
      setAlerts(cur => cur.filter(a => a.id !== alertId));
    } catch (e) {
      setMessage(`Không xóa được cảnh báo: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleClearAllAlerts = async () => {
    if (!pondId || !owner || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await api(user, `${pondPath(pondId)}/alerts`, { method: 'DELETE' });
      setAlerts([]);
    } catch (e) {
      setMessage(`Không xóa được danh sách cảnh báo: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateDisplayName = async (nextName: string) => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await updateProfile(user, { displayName: nextName });
      setDisplayName(nextName);
      setMessage('Đã cập nhật tên hiển thị.');
      if (pondId) {
        api<{ members: PondMember[] }>(user, `${pondPath(pondId)}/members`).then(r => setMembers(r.members)).catch(() => {});
      }
    } catch (e) {
      setMessage(`Không cập nhật được tên: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!user.email || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await sendPasswordResetEmail(auth, user.email);
      setMessage(`Đã gửi liên kết đổi mật khẩu tới ${user.email}.`);
    } catch (e) {
      setMessage(`Không gửi được email đổi mật khẩu: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleChangeMemberRole = async (memberUid: string, nextRole: 'owner' | 'viewer') => {
    if (!pondId || !owner || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await api(user, `${pondPath(pondId)}/members/${encodeURIComponent(memberUid)}`, {
        method: 'PATCH',
        body: { role: nextRole },
      });
      const res = await api<{ members: PondMember[] }>(user, `${pondPath(pondId)}/members`);
      setMembers(res.members);
      setMessage(`Đã chuyển quyền thành viên thành ${nextRole === 'owner' ? 'Chủ ao' : 'Người xem'}.`);
    } catch (e) {
      setMessage(`Không đổi được quyền: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (memberUid: string) => {
    if (!pondId || !owner || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await api(user, `${pondPath(pondId)}/members/${encodeURIComponent(memberUid)}`, { method: 'DELETE' });
      setMembers(cur => cur.filter(m => m.uid !== memberUid));
      setMessage('Đã gỡ thành viên khỏi ao nuôi.');
    } catch (e) {
      setMessage(`Không gỡ được thành viên: ${errorText(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setPushBusy(true);
    try {
      await removeNotificationRegistration(user);
      await signOut(auth);
    } catch (e) {
      setPushMessage(`Không thể đăng xuất an toàn: ${errorText(e)}.`);
      setTab('settings');
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle={themeMode === 'dark' ? 'light-content' : 'dark-content'} />

      {/* App Header */}
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <View style={styles.brandRow}>
          <SmartPondLogo size={36} />
          <View>
            <Text style={[styles.brandName, { color: theme.ink }]}>SMARTPOND</Text>
            <Text style={[styles.pondSub, { color: theme.accent }]}>{pond?.info?.name || pondId || 'Đang tải...'}</Text>
          </View>
        </View>
        <Pill
          label={conn.text}
          bg={conn.online ? theme.safeBg : theme.dangerBg}
          fg={conn.online ? theme.safe : theme.danger}
          dotColor={conn.online ? theme.safe : theme.danger}
        />
      </View>

      {/* In-App Realtime Alert Toast Banner */}
      {liveAlertBanner ? (
        <View style={[styles.liveAlertBar, { backgroundColor: theme.danger }]}>
          <TouchableOpacity
            style={styles.liveAlertMain}
            activeOpacity={0.85}
            onPress={() => {
              setLiveAlertBanner('');
              setTab('alerts');
            }}
          >
            <Text style={styles.liveAlertTitle} numberOfLines={2}>
              🔔 Cảnh báo mới: {liveAlertBanner}
            </Text>
            <Text style={styles.liveAlertAction}>Xem ngay →</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setLiveAlertBanner('')} hitSlop={10} style={styles.liveAlertClose}>
            <Text style={styles.liveAlertCloseTxt}>✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Main Scrollable Area */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.contentInner}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={theme.accent} />}
      >
        {loading ? <DashboardSkeleton theme={theme} /> : null}
        {error && (!pondId || tab !== 'overview') ? (
          <View style={[styles.errBanner, { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder }]}>
            <Text style={[styles.errTxt, { color: theme.danger }]}>{error}</Text>
          </View>
        ) : null}
        {!loading && !ponds.length && !error ? (
          <View style={[styles.errBanner, { backgroundColor: theme.warnBg, borderColor: theme.warnBorder }]}>
            <Text style={[styles.errTxt, { color: theme.warn }]}>Tài khoản chưa được cấp quyền vào ao nào.</Text>
          </View>
        ) : null}

        {ponds.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pondChips}>
            {ponds.map(p => {
              const active = p.pondId === pondId;
              return (
                <TouchableOpacity
                  key={p.pondId}
                  onPress={() => setPondId(p.pondId)}
                  style={[
                    styles.pondChip,
                    { backgroundColor: active ? theme.accent : theme.surface, borderColor: active ? theme.accent : theme.border },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : theme.muted }}>
                    {p.info?.name || p.pondId}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {pondId ? (
          <FadeSlideView key={tab} offsetY={8}>
            {tab === 'overview' ? (
              <OverviewScreen
                theme={theme}
                pond={pond}
                pondId={pondId}
                latest={latest}
                thresholds={thresholds}
                recentHistory={recentHistory}
                error={error}
                onNavigate={setTab}
                onSelectMetricHistory={m => {
                  setMetric(m);
                  setTab('history');
                }}
              />
            ) : null}

            {tab === 'history' ? (
              <HistoryScreen
                theme={theme}
                pondId={pondId}
                metric={metric}
                range={range}
                entries={history}
                loading={historyLoading}
                error={message}
                thresholds={thresholds}
                onSelectMetric={setMetric}
                onSelectRange={setRange}
                onRefresh={() => void loadTabData()}
              />
            ) : null}

            {tab === 'control' ? (
              <ControlScreen
                theme={theme}
                owner={owner}
                latest={latest}
                thresholds={thresholds}
                schedule={schedule}
                auditLogs={auditLogs}
                busy={busy}
                stale={stale}
                commandStatus={commandStatus}
                onConfirmSend={confirmSend}
              />
            ) : null}

            {tab === 'alerts' ? (
              <AlertsScreen
                theme={theme}
                owner={owner}
                latest={latest}
                thresholds={thresholds}
                alerts={alerts}
                loading={alertsLoading}
                busy={busy}
                error={message}
                onNavigate={setTab}
                onRefresh={() => void loadTabData()}
                onDeleteAlert={id => void handleDeleteAlert(id)}
                onClearAllAlerts={() => void handleClearAllAlerts()}
              />
            ) : null}

            {tab === 'settings' ? (
              <SettingsScreen
                theme={theme}
                themeMode={themeMode}
                currentUid={user.uid}
                userDisplayName={displayName}
                userEmail={user.email || 'Tài khoản'}
                owner={owner}
                pond={pond}
                latest={latest}
                lastRead={lastRead}
                members={members}
                schedule={schedule}
                thresholds={thresholds}
                edit={edit}
                pushMessage={pushMessage}
                pushBusy={pushBusy}
                busy={busy}
                message={message}
                onToggleTheme={onToggleTheme}
                onUpdateDisplayName={next => void handleUpdateDisplayName(next)}
                onSendPasswordReset={() => void handleSendPasswordReset()}
                onChangeMemberRole={(uid, role) => void handleChangeMemberRole(uid, role)}
                onRemoveMember={uid => void handleRemoveMember(uid)}
                onEnablePush={() => void handleEnablePush()}
                onTestPush={() => void handleTestPush()}
                onSaveSchedule={next => void handleSaveSchedule(next)}
                onChangeEdit={(k, v) => setEdit(cur => ({ ...cur, [k]: v }))}
                onResetDefaults={handleResetDefaults}
                onSaveThresholds={() => void handleSaveThresholds()}
                onLogout={() => void handleLogout()}
              />
            ) : null}
          </FadeSlideView>
        ) : null}
      </ScrollView>

      {/* Floating Bottom Dock */}
      <FloatingDock
        theme={theme}
        activeTab={tab}
        alertCount={
          alerts.length +
          (latest
            ? METRICS.filter(m => evaluateMetricStatus(m.key, latest[m.key], thresholds).level !== 'safe').length
            : 0)
        }
        onSelect={setTab}
      />
    </SafeAreaView>
  );
}

export default function LiveApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [prefsReady, setPrefsReady] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [authScreen, setAuthScreen] = useState<'login' | 'register'>('login');
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then(savedTheme => {
        if (savedTheme === 'dark' || savedTheme === 'light') setThemeMode(savedTheme);
      })
      .catch(() => {})
      .finally(() => setPrefsReady(true));
  }, []);

  useEffect(() => onAuthStateChanged(auth, value => {
    setUser(value);
    if (!value) setOnboarded(false);
    setAuthReady(true);
  }), []);

  const toggleTheme = () => {
    setThemeMode(cur => {
      const next: ThemeMode = cur === 'light' ? 'dark' : 'light';
      void AsyncStorage.setItem(THEME_KEY, next);
      return next;
    });
  };

  const finishOnboarding = (target: 'login' | 'register') => {
    setOnboarded(true);
    setAuthScreen(target);
  };

  const theme = getTheme(themeMode);
  if (!authReady || !prefsReady) {
    return <BrandSplashLoader theme={theme} label="Đang kết nối SmartPond..." />;
  }
  if (user) {
    return <Dashboard user={user} theme={theme} themeMode={themeMode} onToggleTheme={toggleTheme} />;
  }
  if (!onboarded) {
    return <OnboardingScreen theme={theme} onFinish={finishOnboarding} />;
  }
  return authScreen === 'register' ? (
    <RegisterScreen theme={theme} onGoLogin={() => setAuthScreen('login')} />
  ) : (
    <LoginScreen theme={theme} onGoRegister={() => setAuthScreen('register')} />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    paddingTop: ANDROID_TOP_INSET + 10,
    paddingBottom: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandName: { fontSize: 13.5, fontWeight: '800', letterSpacing: 0.9 },
  pondSub: { fontSize: 11.5, fontWeight: '700', marginTop: 1 },
  contentInner: { padding: 16, paddingBottom: 24, gap: 12 },
  errBanner: { borderRadius: 12, borderWidth: 1, padding: 11 },
  errTxt: { fontSize: 12, fontWeight: '600' },
  liveAlertBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  liveAlertMain: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  liveAlertTitle: { flex: 1, color: '#FFFFFF', fontSize: 12, fontWeight: '800', lineHeight: 16 },
  liveAlertAction: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800', textDecorationLine: 'underline' },
  liveAlertClose: { paddingHorizontal: 4, paddingVertical: 2 },
  liveAlertCloseTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  pondChips: { gap: 8, paddingBottom: 4 },
  pondChip: { minHeight: 36, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1, justifyContent: 'center' },
});
