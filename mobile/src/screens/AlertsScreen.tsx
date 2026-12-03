import React, { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Entry, Latest, Thresholds } from '../api';
import { AlertCategory, AppTheme, classifyAlert, evaluateMetricStatus, formatRelativeAge, METRICS, MetricKey, TabId } from '../theme';
import { ActionButton, EmptyState, Pill } from '../components/UiKit';

const METRIC_TO_CATEGORY: Record<MetricKey, AlertCategory> = {
  temp: 'temp',
  ph: 'ph',
  do: 'do',
  turbidity: 'turb',
  waterLevel: 'lvl',
};

const FILTERS: Array<{ id: AlertCategory; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'do', label: 'Oxy DO' },
  { id: 'temp', label: 'Nhiệt độ' },
  { id: 'ph', label: 'pH' },
  { id: 'turb', label: 'Độ đục' },
  { id: 'lvl', label: 'Mực nước' },
];

export function AlertsScreen({
  theme,
  owner,
  latest,
  thresholds,
  alerts,
  loading,
  busy,
  error,
  onNavigate,
  onRefresh,
  onDeleteAlert,
  onClearAllAlerts,
}: {
  theme: AppTheme;
  owner: boolean;
  latest: Latest | null;
  thresholds: Thresholds | null;
  alerts: Entry[];
  loading: boolean;
  busy: boolean;
  error: string;
  onNavigate: (tab: TabId) => void;
  onRefresh: () => void;
  onDeleteAlert: (alertId: string) => void;
  onClearAllAlerts: () => void;
}) {
  const [filter, setFilter] = useState<AlertCategory>('all');
  const [dismissedLive, setDismissedLive] = useState<Record<string, boolean>>({});

  // Compute realtime active alerts directly from live ESP32 telemetry + thresholds
  const liveAlerts = latest
    ? METRICS.flatMap(m => {
        if (dismissedLive[m.key]) return [];
        const val = latest[m.key];
        const st = evaluateMetricStatus(m.key, val, thresholds);
        if (st.level === 'safe' || typeof val !== 'number') return [];
        const synthetic: Entry = {
          id: `live-${m.key}`,
          ts: latest.ts || Date.now(),
          message: `${m.label} ${st.badge.toLowerCase()} (${val.toFixed(1)} ${m.unit})`,
          types: [m.label],
          [m.key]: val,
        };
        const meta = classifyAlert(synthetic);
        return [{ key: m.key, label: m.label, val, unit: m.unit, status: st, category: METRIC_TO_CATEGORY[m.key], advice: meta.advice }];
      })
    : [];

  const filteredLive = filter === 'all' ? liveAlerts : liveAlerts.filter(a => a.category === filter);
  const enriched = alerts.map(item => ({ item, meta: classifyAlert(item) }));
  const critCount = enriched.filter(e => e.meta.severity === 'critical').length + liveAlerts.filter(a => a.status.level === 'danger').length;
  const warnCount = enriched.length - enriched.filter(e => e.meta.severity === 'critical').length + liveAlerts.filter(a => a.status.level === 'warn').length;
  const filtered = filter === 'all' ? enriched : enriched.filter(e => e.meta.category === filter);
  const totalCount = liveAlerts.length + enriched.length;

  const dismissOneLive = (key: MetricKey) => {
    setDismissedLive(cur => ({ ...cur, [key]: true }));
  };

  const clearAllVisible = () => {
    if (liveAlerts.length > 0) {
      setDismissedLive(cur => {
        const next = { ...cur };
        for (const a of liveAlerts) next[a.key] = true;
        return next;
      });
    }
    if (enriched.length > 0) onClearAllAlerts();
  };

  const confirmClearAll = () => {
    const msg = `Xóa toàn bộ ${totalCount} cảnh báo đang hiển thị?`;
    if (Platform.OS === 'web') {
      if (globalThis.confirm(msg)) clearAllVisible();
      return;
    }
    Alert.alert('Xóa cảnh báo', msg, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa tất cả', style: 'destructive', onPress: clearAllVisible },
    ]);
  };

  const confirmDeleteOne = (alertId: string) => {
    if (Platform.OS === 'web') {
      if (globalThis.confirm('Xóa cảnh báo này?')) onDeleteAlert(alertId);
      return;
    }
    Alert.alert('Xóa cảnh báo', 'Bạn muốn xóa cảnh báo này khỏi danh sách?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa', style: 'destructive', onPress: () => onDeleteAlert(alertId) },
    ]);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.ink }]}>Cảnh báo ao nuôi</Text>
          <Text style={[styles.sub, { color: theme.muted }]}>Realtime 3.5s · Push FCM V1</Text>
        </View>
        {owner && totalCount > 0 ? (
          <ActionButton
            theme={theme}
            title="Xóa tất cả"
            icon="trash-outline"
            variant="danger"
            compact
            disabled={busy}
            onPress={confirmClearAll}
          />
        ) : (
          <Pill
            label={totalCount ? `${critCount} nguy hiểm · ${warnCount} cảnh báo` : 'An toàn'}
            bg={critCount ? theme.dangerBg : warnCount ? theme.warnBg : theme.safeBg}
            fg={critCount ? theme.danger : warnCount ? theme.warn : theme.safe}
          />
        )}
      </View>

      {error ? (
        <View style={[styles.errorBox, { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder }]}>
          <Text style={[styles.errorTxt, { color: theme.danger }]}>{error}</Text>
        </View>
      ) : null}

      {/* Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FILTERS.map(f => {
          const active = f.id === filter;
          const count =
            f.id === 'all'
              ? totalCount
              : liveAlerts.filter(a => a.category === f.id).length + enriched.filter(e => e.meta.category === f.id).length;
          return (
            <TouchableOpacity
              key={f.id}
              onPress={() => setFilter(f.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? theme.accent : theme.surface,
                  borderColor: active ? theme.accent : theme.border,
                },
              ]}
            >
              <Text style={[styles.chipTxt, { color: active ? (theme.mode === 'dark' ? '#041A1D' : '#FFFFFF') : theme.muted }]}>
                {f.label} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Realtime Active Alerts (from live ESP32 telemetry) */}
      {filteredLive.length > 0 ? (
        <View style={{ gap: 10 }}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionLabel, { color: theme.danger }]}>● ĐANG DIỄN RA (REALTIME)</Text>
            {latest?.ts ? (
              <Text style={[styles.sectionTime, { color: theme.muted }]}>
                Cập nhật: {new Date(latest.ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} · {formatRelativeAge(latest.ts).text}
              </Text>
            ) : null}
          </View>
          {filteredLive.map(a => {
            const isCrit = a.status.level === 'danger';
            const stripeColor = isCrit ? theme.danger : theme.warn;
            const borderColor = isCrit ? theme.dangerBorder : theme.warnBorder;
            const liveTs = latest?.ts ? new Date(latest.ts).toLocaleString('vi-VN') : new Date().toLocaleString('vi-VN');
            return (
              <View
                key={`live-${a.key}`}
                style={[styles.alertCard, { backgroundColor: isCrit ? theme.dangerBg : theme.warnBg, borderColor }]}
              >
                <View style={[styles.stripe, { backgroundColor: stripeColor }]} />
                <View style={{ flex: 1, gap: 5 }}>
                  <View style={styles.cardTop}>
                    <Pill
                      label={isCrit ? 'ĐANG XẢY RA · NGUY HIỂM' : 'ĐANG XẢY RA · CẢNH BÁO'}
                      bg={theme.surface}
                      fg={isCrit ? theme.danger : theme.warn}
                      dotColor={stripeColor}
                    />
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text style={[styles.timeTxt, { color: theme.muted }]}>{liveTs}</Text>
                      {owner ? (
                        <TouchableOpacity disabled={busy} onPress={() => dismissOneLive(a.key)} hitSlop={8}>
                          <Ionicons name="trash-outline" size={16} color={theme.danger} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>
                  <Text style={[styles.alertTitle, { color: theme.ink }]}>
                    {a.label}: {a.val.toFixed(1)} {a.unit} ({a.status.badge})
                  </Text>
                  <Text style={[styles.valsTxt, { color: theme.muted }]}>
                    Ngưỡng an toàn: {a.status.rangeHint}
                  </Text>
                  <View style={[styles.adviceBox, { backgroundColor: theme.surface, borderColor: theme.border }]}>
                    <Ionicons name="bulb-outline" size={14} color={theme.accent} />
                    <Text style={[styles.adviceTxt, { color: theme.ink }]}>{a.advice}</Text>
                  </View>
                  <TouchableOpacity onPress={() => onNavigate('control')} style={{ alignSelf: 'flex-start', marginTop: 2 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: theme.accent }}>Mở điều khiển thiết bị →</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}
        </View>
      ) : null}

      {/* Historical Alert Log (24h from Firebase /alerts) */}
      {filtered.length > 0 ? (
        <View style={{ gap: 10 }}>
          <Text style={[styles.sectionLabel, { color: theme.muted }]}>NHẬT KÝ CẢNH BÁO (24 GIỜ QUA)</Text>
          {filtered.map(({ item, meta }, idx) => {
            const isCrit = meta.severity === 'critical';
            const stripeColor = isCrit ? theme.danger : theme.warn;
            const borderColor = isCrit ? theme.dangerBorder : theme.warnBorder;
            const displayTitle =
              (typeof item.message === 'string' && item.message.trim()) ||
              (Array.isArray(item.types) && item.types.length ? item.types.map(String).join(', ') : '') ||
              'Cảnh báo ao nuôi';
            return (
              <View
                key={item.id || `${item.ts}-${idx}`}
                style={[styles.alertCard, { backgroundColor: theme.surface, borderColor }]}
              >
                <View style={[styles.stripe, { backgroundColor: stripeColor }]} />
                <View style={{ flex: 1, gap: 5 }}>
                  <View style={styles.cardTop}>
                    <Pill
                      label={isCrit ? 'NGUY HIỂM' : 'CẢNH BÁO'}
                      bg={isCrit ? theme.dangerBg : theme.warnBg}
                      fg={isCrit ? theme.danger : theme.warn}
                    />
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text style={[styles.timeTxt, { color: theme.muted }]}>
                        {new Date(item.ts).toLocaleString('vi-VN')}
                      </Text>
                      {owner && item.id ? (
                        <TouchableOpacity disabled={busy} onPress={() => confirmDeleteOne(item.id!)} hitSlop={8}>
                          <Ionicons name="trash-outline" size={16} color={theme.danger} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </View>

                  <Text style={[styles.alertTitle, { color: theme.ink }]}>{displayTitle}</Text>

                  {/* Actionable Advice Box */}
                  <View style={[styles.adviceBox, { backgroundColor: theme.input, borderColor: theme.border }]}>
                    <View style={styles.adviceRow}>
                      <Ionicons name="bulb-outline" size={15} color={theme.accent} style={{ marginTop: 1 }} />
                      <Text style={[styles.adviceTxt, { color: theme.ink }]}>
                        <Text style={{ fontWeight: '800' }}>Khuyến nghị: </Text>
                        {meta.advice}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => onNavigate(meta.actionTab)}
                      hitSlop={6}
                      style={styles.adviceLink}
                    >
                      <Text style={[styles.adviceLinkTxt, { color: theme.accent }]}>{meta.actionLabel} ›</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ) : filteredLive.length === 0 ? (
        <EmptyState
          theme={theme}
          icon={loading ? 'time-outline' : 'checkmark-circle-outline'}
          title={loading ? 'Đang tải cảnh báo...' : 'Không có cảnh báo nào'}
          description={
            filter === 'all'
              ? 'Toàn bộ chỉ số ao nuôi đều ổn định trong 24 giờ qua.'
              : 'Không có cảnh báo thuộc nhóm chỉ số đang lọc.'
          }
          actionLabel={filter === 'all' ? 'Làm mới' : 'Xem tất cả'}
          onAction={() => {
            if (filter === 'all') {
              setDismissedLive({});
              onRefresh();
            } else {
              setFilter('all');
            }
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 11.5, marginTop: 2 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, marginTop: 2 },
  sectionTime: { fontSize: 11, fontWeight: '600' },
  valsTxt: { fontSize: 11.5, fontWeight: '600' },
  errorBox: { borderRadius: 12, borderWidth: 1, padding: 11 },
  errorTxt: { fontSize: 12, fontWeight: '600' },
  chips: { gap: 7, paddingVertical: 2 },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1, justifyContent: 'center' },
  chipTxt: { fontSize: 12, fontWeight: '700' },
  alertCard: { flexDirection: 'row', gap: 11, borderRadius: 18, borderWidth: 1.2, padding: 13 },
  stripe: { width: 4, borderRadius: 99 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  timeTxt: { fontSize: 10.5, fontWeight: '600' },
  alertTitle: { fontSize: 13.5, fontWeight: '800', lineHeight: 19 },
  adviceBox: { marginTop: 4, borderRadius: 12, borderWidth: 1, padding: 9, gap: 6 },
  adviceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  adviceTxt: { flex: 1, fontSize: 11.5, lineHeight: 17 },
  adviceLink: { alignSelf: 'flex-end' },
  adviceLinkTxt: { fontSize: 11.5, fontWeight: '800' },
});
