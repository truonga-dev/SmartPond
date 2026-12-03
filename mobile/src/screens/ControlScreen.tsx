import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AuditLog, FeedingSchedule, Latest, Thresholds } from '../api';
import { AppTheme, DEFAULT_THRESHOLDS } from '../theme';
import { ActionButton, Card, Pill, SegmentedControl } from '../components/UiKit';

export type CommandStatus = {
  state: 'idle' | 'waiting' | 'confirmed' | 'error';
  text: string;
};

export function ControlScreen({
  theme,
  owner,
  latest,
  thresholds,
  schedule,
  auditLogs,
  busy,
  stale,
  commandStatus,
  onConfirmSend,
}: {
  theme: AppTheme;
  owner: boolean;
  latest: Latest | null;
  thresholds: Thresholds | null;
  schedule: FeedingSchedule;
  auditLogs: AuditLog[];
  busy: boolean;
  stale: boolean;
  commandStatus: CommandStatus;
  onConfirmSend: (description: string, body: Record<string, unknown>, expect?: Partial<Latest>) => void;
}) {
  const mode: 'auto' | 'manual' = latest?.mode === 'manual' ? 'manual' : 'auto';
  const canControlDevices = owner && !busy && !stale && mode === 'manual' && latest !== null;
  const doLow = typeof latest?.do === 'number' && latest.do < (thresholds?.doOn ?? DEFAULT_THRESHOLDS.doOn) - 1;
  const pumpOn = Boolean(latest?.pump);
  const oxyOn = Boolean(latest?.aerator);

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: theme.ink }]}>Điều khiển thiết bị</Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            {owner ? 'Gửi lệnh tới ESP32 và đối chiếu xác nhận thực thi' : 'Tài khoản Người xem: chỉ theo dõi trạng thái'}
          </Text>
        </View>
        <Pill
          label={stale ? 'Mất tín hiệu' : owner ? 'Chủ ao' : 'Người xem'}
          bg={stale ? theme.dangerBg : owner ? theme.accentSoft : theme.warnBg}
          fg={stale ? theme.danger : owner ? theme.accent : theme.warn}
        />
      </View>

      {/* Mode Segmented Control */}
      <Card theme={theme} style={{ gap: 8 }}>
        <Text style={[styles.cardLabel, { color: theme.muted }]}>Chế độ vận hành</Text>
        <SegmentedControl
          theme={theme}
          disabled={!owner || busy || stale || !latest}
          value={mode}
          options={[
            { value: 'auto', label: 'Tự động (AUTO)' },
            { value: 'manual', label: 'Thủ công (MANUAL)' },
          ]}
          onChange={next => {
            if (next === mode) return;
            onConfirmSend(
              next === 'manual' ? 'Chuyển sang chế độ Thủ công (MANUAL)?' : 'Chuyển sang chế độ Tự động (AUTO)?',
              { mode: next },
              { mode: next },
            );
          }}
        />
      </Card>

      {/* Live Status / Confirmation Banner */}
      {stale ? (
        <View style={[styles.banner, { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder }]}>
          <Ionicons name="cloud-offline-outline" size={16} color={theme.danger} />
          <Text style={[styles.bannerTxt, { color: theme.danger }]}>
            Dữ liệu thiết bị quá cũ (&gt; 60s) — tạm khóa điều khiển để an toàn.
          </Text>
        </View>
      ) : !owner ? (
        <View style={[styles.banner, { backgroundColor: theme.warnBg, borderColor: theme.warnBorder }]}>
          <Ionicons name="eye-outline" size={16} color={theme.warn} />
          <Text style={[styles.bannerTxt, { color: theme.warn }]}>
            Tài khoản Người xem chỉ được theo dõi, không có quyền gửi lệnh điều khiển.
          </Text>
        </View>
      ) : commandStatus.state !== 'idle' ? (
        <View
          style={[
            styles.banner,
            {
              backgroundColor:
                commandStatus.state === 'confirmed'
                  ? theme.safeBg
                  : commandStatus.state === 'error'
                  ? theme.dangerBg
                  : theme.accentSoft,
              borderColor:
                commandStatus.state === 'confirmed'
                  ? theme.accentBorder
                  : commandStatus.state === 'error'
                  ? theme.dangerBorder
                  : theme.accentBorder,
            },
          ]}
        >
          <Ionicons
            name={
              commandStatus.state === 'confirmed'
                ? 'checkmark-circle-outline'
                : commandStatus.state === 'error'
                ? 'alert-circle-outline'
                : 'time-outline'
            }
            size={16}
            color={
              commandStatus.state === 'confirmed'
                ? theme.safe
                : commandStatus.state === 'error'
                ? theme.danger
                : theme.accent
            }
          />
          <Text
            style={[
              styles.bannerTxt,
              {
                color:
                  commandStatus.state === 'confirmed'
                    ? theme.safe
                    : commandStatus.state === 'error'
                    ? theme.danger
                    : theme.accent,
              },
            ]}
          >
            {commandStatus.text}
          </Text>
        </View>
      ) : mode === 'auto' ? (
        <View style={[styles.banner, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
          <Ionicons name="information-circle-outline" size={16} color={theme.accent} />
          <Text style={[styles.bannerTxt, { color: theme.accent }]}>
            Đang ở chế độ Tự động — chuyển sang Thủ công để bật/tắt Bơm và Quạt oxy.
          </Text>
        </View>
      ) : null}

      {/* 2-Column Tactile Smart Tiles */}
      <View style={styles.tileGrid}>
        <TouchableOpacity
          activeOpacity={0.8}
          disabled={!canControlDevices}
          onPress={() =>
            onConfirmSend(
              pumpOn ? 'Gửi lệnh TẮT máy bơm nước?' : 'Gửi lệnh BẬT máy bơm nước?',
              { pump: !pumpOn },
              { pump: !pumpOn },
            )
          }
          style={[
            styles.tile,
            {
              backgroundColor: pumpOn ? theme.blueBg : theme.surface,
              borderColor: pumpOn ? theme.blue : theme.border,
              borderWidth: pumpOn ? 1.5 : 1,
            },
            !canControlDevices && styles.disabled,
          ]}
        >
          <View style={styles.tileTop}>
            <View style={[styles.tileIcon, { backgroundColor: theme.blueBg }]}>
              <Ionicons name="water-outline" size={18} color={theme.blue} />
            </View>
            <View style={[styles.powerCircle, { backgroundColor: pumpOn ? theme.blue : theme.input, borderColor: theme.border }]}>
              <Ionicons name="power" size={15} color={pumpOn ? '#FFFFFF' : theme.muted} />
            </View>
          </View>
          <View>
            <Text style={[styles.tileTitle, { color: theme.ink }]}>Máy bơm</Text>
            <Text style={[styles.tileSub, { color: pumpOn ? theme.blue : theme.muted }]}>
              {latest?.pump == null ? 'Chưa có dữ liệu' : pumpOn ? 'Đang bật' : 'Đang tắt'} · {latest?.waterLevel ?? '--'}%
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          disabled={!canControlDevices}
          onPress={() =>
            onConfirmSend(
              oxyOn ? 'Gửi lệnh TẮT quạt sục oxy?' : 'Gửi lệnh BẬT quạt sục oxy?',
              { aerator: !oxyOn },
              { aerator: !oxyOn },
            )
          }
          style={[
            styles.tile,
            {
              backgroundColor: oxyOn ? theme.accentTint : theme.surface,
              borderColor: oxyOn ? theme.accentBorder : theme.border,
              borderWidth: oxyOn ? 1.5 : 1,
            },
            !canControlDevices && styles.disabled,
          ]}
        >
          <View style={styles.tileTop}>
            <View style={[styles.tileIcon, { backgroundColor: theme.accentSoft }]}>
              <Ionicons name="sync-outline" size={18} color={theme.accent} />
            </View>
            <View style={[styles.powerCircle, { backgroundColor: oxyOn ? theme.accent : theme.input, borderColor: theme.border }]}>
              <Ionicons name="power" size={15} color={oxyOn ? '#FFFFFF' : theme.muted} />
            </View>
          </View>
          <View>
            <Text style={[styles.tileTitle, { color: theme.ink }]}>Quạt oxy</Text>
            <Text style={[styles.tileSub, { color: oxyOn ? theme.accent : theme.muted }]}>
              {latest?.aerator == null ? 'Chưa có dữ liệu' : oxyOn ? 'Đang bật' : 'Đang tắt'} · DO {latest?.do ?? '--'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Feeding Servo Card */}
      <Card theme={theme} style={{ gap: 10 }}>
        <View style={styles.feedHead}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.tileTitle, { color: theme.ink }]}>Máy cho ăn (Servo)</Text>
            <Text style={[styles.sub, { color: theme.muted }]}>
              Thiết bị ghi nhận: {latest?.feedCount ?? '--'} lần ·{' '}
              {schedule.enabled && schedule.times.length ? `Lịch: ${schedule.times.join(', ')}` : 'Lịch tự động đang tắt'}
            </Text>
          </View>
          <Pill label="3 nhịp" bg={theme.accentSoft} fg={theme.accent} />
        </View>

        {doLow ? (
          <View style={[styles.banner, { backgroundColor: theme.warnBg, borderColor: theme.warnBorder }]}>
            <Ionicons name="warning-outline" size={16} color={theme.warn} />
            <Text style={[styles.bannerTxt, { color: theme.warn }]}>
              DO đang thấp ({latest?.do} mg/L) — ESP32 sẽ từ chối mở cửa thức ăn để bảo vệ vật nuôi.
            </Text>
          </View>
        ) : null}

        <ActionButton
          theme={theme}
          title="Gửi lệnh cho ăn ngay"
          icon="restaurant-outline"
          disabled={!owner || busy || stale || !latest}
          onPress={() =>
            onConfirmSend('Gửi lệnh cho ăn ngay? ESP32 sẽ từ chối nếu DO đang quá thấp.', { feedNow: true })
          }
        />
      </Card>

      {/* Operator Audit Log */}
      <Card theme={theme} style={{ gap: 6 }}>
        <Text style={[styles.tileTitle, { color: theme.ink, marginBottom: 2 }]}>Nhật ký thao tác (Audit Log)</Text>
        {auditLogs.length ? (
          auditLogs.slice(0, 8).map(log => (
            <View key={log.id} style={[styles.logRow, { borderBottomColor: theme.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.logDetail, { color: theme.ink }]}>{log.detail || log.action}</Text>
                <Text style={[styles.logMeta, { color: theme.muted }]}>
                  {log.role === 'owner' ? 'Chủ ao' : 'Thành viên'}
                  {log.email ? ` · ${log.email}` : ''}
                </Text>
              </View>
              <Text style={[styles.logTime, { color: theme.muted }]}>
                {new Date(log.ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          ))
        ) : (
          <Text style={[styles.sub, { color: theme.muted }]}>Chưa có thao tác điều khiển nào được ghi nhận.</Text>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 11.5, marginTop: 2, lineHeight: 16 },
  cardLabel: { fontSize: 11.5, fontWeight: '700' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 13, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  bannerTxt: { flex: 1, fontSize: 11.5, fontWeight: '600', lineHeight: 16 },
  tileGrid: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderRadius: 20, padding: 15, gap: 16 },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  powerCircle: { width: 34, height: 34, borderRadius: 99, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tileTitle: { fontSize: 14, fontWeight: '800' },
  tileSub: { fontSize: 11.5, fontWeight: '600', marginTop: 3 },
  disabled: { opacity: 0.45 },
  feedHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  logRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 9, borderBottomWidth: 1 },
  logDetail: { fontSize: 12.5, fontWeight: '700' },
  logMeta: { fontSize: 10.5, marginTop: 2 },
  logTime: { fontSize: 11, fontWeight: '700' },
});
