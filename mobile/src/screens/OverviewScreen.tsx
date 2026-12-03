import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Entry, Latest, Pond, Thresholds } from '../api';
import {
  AppTheme,
  computePondHealth,
  evaluateMetricStatus,
  extractEntryMetric,
  formatRelativeAge,
  MetricKey,
  METRICS,
  TabId,
} from '../theme';
import { MetricTile, Pill, WaterTankCard } from '../components/UiKit';

export function OverviewScreen({
  theme,
  pond,
  pondId,
  latest,
  thresholds,
  recentHistory,
  error,
  onNavigate,
  onSelectMetricHistory,
}: {
  theme: AppTheme;
  pond: Pond | undefined;
  pondId: string;
  latest: Latest | null;
  thresholds: Thresholds | null;
  recentHistory: Entry[];
  error: string;
  onNavigate: (tab: TabId) => void;
  onSelectMetricHistory: (metric: MetricKey) => void;
}) {
  const health = computePondHealth(latest, thresholds);
  const conn = error ? { online: false, text: 'Lỗi kết nối API' } : formatRelativeAge(latest?.ts);
  const activeAlerts = Array.isArray(latest?.alerts) ? latest.alerts : [];
  const sampleTime = typeof latest?.ts === 'number' ? new Date(latest.ts).toLocaleTimeString('vi-VN') : '--';
  const modeLabel = latest?.mode === 'manual' ? 'THỦ CÔNG' : latest?.mode === 'auto' ? 'TỰ ĐỘNG' : 'CHƯA RÕ';
  const scoreColor = health.score >= 80 ? '#10D48E' : health.score >= 55 ? '#F59E0B' : '#F87171';

  const sparkFor = (key: MetricKey) =>
    recentHistory.map(e => extractEntryMetric(e, key)).filter((v): v is number => v !== null);

  const waterMeta = METRICS[4];
  const waterStatus = evaluateMetricStatus(waterMeta.key, latest?.waterLevel, thresholds);

  return (
    <View style={styles.wrap}>
      {/* Hero Card with Pond Health Ring */}
      <View style={[styles.hero, { backgroundColor: theme.hero }]}>
        <View style={styles.heroRow}>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={styles.heroBadges}>
              <Pill label={modeLabel} bg="rgba(255,255,255,0.14)" fg="#D9FAF3" />
              <Text style={styles.heroTime}>{sampleTime}</Text>
            </View>
            <Text style={styles.heroTitle}>{pond?.info?.name || pondId}</Text>
            <Text style={styles.heroSub}>
              {pond?.info?.location || 'Ao nuôi'} · {health.okCount}/5 chỉ số an toàn
            </Text>
          </View>

          <View style={[styles.scoreRing, { borderColor: scoreColor }]}>
            <Text style={styles.scoreNum}>{latest ? String(health.score) : '--'}</Text>
            <Text style={styles.scoreLabel}>ĐIỂM AO</Text>
          </View>
        </View>

        <View style={styles.heroFooter}>
          <Pill
            label={conn.text}
            bg={conn.online ? 'rgba(16,212,142,0.18)' : 'rgba(248,113,113,0.22)'}
            fg={conn.online ? '#A7F3D0' : '#FECACA'}
            dotColor={conn.online ? '#10D48E' : '#F87171'}
          />
          <Text style={styles.healthWord}>{health.label}</Text>
        </View>

        {activeAlerts.length > 0 ? (
          <TouchableOpacity activeOpacity={0.85} onPress={() => onNavigate('alerts')} style={styles.alertStrip}>
            <Ionicons name="warning-outline" size={16} color="#FFD6D3" />
            <Text style={styles.alertStripTxt} numberOfLines={2}>
              {activeAlerts.join(' · ')}
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Section Header */}
      <View style={styles.secHead}>
        <Text style={[styles.secTitle, { color: theme.ink }]}>Chất lượng nước</Text>
        <Text style={[styles.secSub, { color: theme.muted }]}>Cập nhật 5 giây · bấm thẻ xem biểu đồ</Text>
      </View>

      {/* 2x2 Bento Metric Tiles */}
      <View style={styles.grid}>
        {METRICS.slice(0, 4).map(meta => (
          <MetricTile
            key={meta.key}
            theme={theme}
            meta={meta}
            value={latest?.[meta.key]}
            status={evaluateMetricStatus(meta.key, latest?.[meta.key], thresholds)}
            sparkValues={sparkFor(meta.key)}
            onPress={() => onSelectMetricHistory(meta.key)}
          />
        ))}
      </View>

      {/* Water Level Tank + Quick Equipment Status */}
      <WaterTankCard
        theme={theme}
        levelPct={latest?.waterLevel}
        status={waterStatus}
        pumpOn={latest?.pump}
        aeratorOn={latest?.aerator}
        feedCount={latest?.feedCount}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  hero: { borderRadius: 22, padding: 17, gap: 12 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroBadges: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroTime: { fontSize: 11, color: '#9FD2C9', fontWeight: '600' },
  heroTitle: { fontSize: 21, fontWeight: '800', color: '#FFFFFF' },
  heroSub: { fontSize: 12, color: '#A7D5CC' },
  scoreRing: { width: 72, height: 72, borderRadius: 36, borderWidth: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' },
  scoreNum: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  scoreLabel: { fontSize: 8.5, fontWeight: '800', color: '#A7D5CC', letterSpacing: 0.5 },
  heroFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  healthWord: { fontSize: 12, fontWeight: '700', color: '#D9FAF3' },
  alertStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(200,55,45,0.28)', borderColor: 'rgba(241,170,165,0.45)', borderWidth: 1, borderRadius: 13, paddingHorizontal: 11, paddingVertical: 9 },
  alertStripTxt: { flex: 1, fontSize: 11.5, fontWeight: '700', color: '#FFD9D6' },
  secHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 2 },
  secTitle: { fontSize: 15, fontWeight: '800' },
  secSub: { fontSize: 11 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
});
