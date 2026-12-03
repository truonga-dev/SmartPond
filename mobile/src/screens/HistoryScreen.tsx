import React from 'react';
import { ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Entry, Thresholds } from '../api';
import { AppTheme, extractEntryMetric, MetricKey, METRICS } from '../theme';
import { ActionButton, Card, EmptyState, SafeZoneChart } from '../components/UiKit';

export type HistoryRange = '1h' | '24h' | '7d';

export function HistoryScreen({
  theme,
  pondId,
  metric,
  range,
  entries,
  loading,
  error,
  thresholds,
  onSelectMetric,
  onSelectRange,
  onRefresh,
}: {
  theme: AppTheme;
  pondId: string;
  metric: MetricKey;
  range: HistoryRange;
  entries: Entry[];
  loading: boolean;
  error: string;
  thresholds: Thresholds | null;
  onSelectMetric: (m: MetricKey) => void;
  onSelectRange: (r: HistoryRange) => void;
  onRefresh: () => void;
}) {
  const currentMeta = METRICS.find(m => m.key === metric) || METRICS[0];

  const exportCsv = async () => {
    const header = 'ThoiGian,NhietDo(C),pH,DO(mg/L),DoDuc(NTU),MucNuoc(%)';
    const rows = entries.slice(-200).map(e => {
      const t = new Date(e.ts).toISOString();
      const vals = METRICS.map(m => {
        const v = extractEntryMetric(e, m.key);
        return v === null ? '' : v.toFixed(2);
      });
      return [t, ...vals].join(',');
    });
    const csv = [header, ...rows].join('\n');
    await Share.share({
      title: `SmartPond_${pondId}_${range}.csv`,
      message: csv,
    });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: theme.ink }]}>Lịch sử môi trường</Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            {range === '1h' ? 'Dữ liệu chi tiết (raw)' : range === '24h' ? 'Trung bình theo giờ (UTC)' : 'Trung bình theo ngày (UTC)'}
          </Text>
        </View>
        <ActionButton
          theme={theme}
          title="Xuất CSV"
          icon="download-outline"
          variant="outline"
          compact
          disabled={!entries.length}
          onPress={() => void exportCsv()}
        />
      </View>

      {error ? (
        <View style={[styles.errorBox, { backgroundColor: theme.dangerBg, borderColor: theme.dangerBorder }]}>
          <Text style={[styles.errorTxt, { color: theme.danger }]}>{error}</Text>
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {METRICS.map(m => {
          const active = m.key === metric;
          return (
            <TouchableOpacity
              key={m.key}
              onPress={() => onSelectMetric(m.key)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? theme.accent : theme.surface,
                  borderColor: active ? theme.accent : theme.border,
                },
              ]}
            >
              <Text style={[styles.chipTxt, { color: active ? (theme.mode === 'dark' ? '#041A1D' : '#FFFFFF') : theme.muted }]}>
                {m.short}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={[styles.segWrap, { backgroundColor: theme.input, borderColor: theme.border }]}>
        {([
          ['1h', '1 giờ · raw'],
          ['24h', '24 giờ · giờ'],
          ['7d', '7 ngày · ngày'],
        ] as const).map(([id, label]) => {
          const active = range === id;
          return (
            <TouchableOpacity
              key={id}
              onPress={() => onSelectRange(id)}
              style={[styles.segBtn, active && { backgroundColor: theme.accent }]}
            >
              <Text style={[styles.segTxt, { color: active ? (theme.mode === 'dark' ? '#041A1D' : '#FFFFFF') : theme.muted }]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {entries.length > 0 ? (
        <>
          <Card theme={theme}>
            <Text style={[styles.cardTitle, { color: theme.ink }]}>
              {currentMeta.label} ({currentMeta.unit})
            </Text>
            <SafeZoneChart
              theme={theme}
              entries={entries}
              metric={metric}
              unit={currentMeta.unit}
              thresholds={thresholds}
            />
          </Card>

          <Card theme={theme}>
            <Text style={[styles.cardTitle, { color: theme.ink, marginBottom: 6 }]}>Bản ghi gần nhất</Text>
            {entries.slice(-20).reverse().map((item, idx) => {
              const val = extractEntryMetric(item, metric);
              return (
                <View key={item.id || `${item.ts}-${idx}`} style={[styles.listRow, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.rowTime, { color: theme.muted }]}>
                    {new Date(item.ts).toLocaleString('vi-VN')}
                  </Text>
                  <Text style={[styles.rowVal, { color: theme.ink }]}>
                    {val !== null ? `${val.toFixed(1)} ${currentMeta.unit}` : '--'}
                  </Text>
                </View>
              );
            })}
          </Card>
        </>
      ) : (
        <EmptyState
          theme={theme}
          icon="stats-chart-outline"
          title={loading ? 'Đang tải dữ liệu lịch sử...' : 'Chưa có dữ liệu lịch sử'}
          description="Thử chọn khoảng thời gian rộng hơn (24 giờ hoặc 7 ngày) hoặc kiểm tra Wokwi đang gửi dữ liệu."
          actionLabel="Làm mới"
          onAction={onRefresh}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 11.5, marginTop: 2 },
  errorBox: { borderRadius: 12, borderWidth: 1, padding: 11 },
  errorTxt: { fontSize: 12, fontWeight: '600' },
  chips: { gap: 7, paddingVertical: 2 },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1, justifyContent: 'center' },
  chipTxt: { fontSize: 12, fontWeight: '700' },
  segWrap: { flexDirection: 'row', borderRadius: 13, padding: 4, gap: 4, borderWidth: 1 },
  segBtn: { flex: 1, minHeight: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  segTxt: { fontSize: 11, fontWeight: '700' },
  cardTitle: { fontSize: 14, fontWeight: '800', marginBottom: 8 },
  listRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  rowTime: { fontSize: 11.5 },
  rowVal: { fontSize: 13, fontWeight: '700' },
});
