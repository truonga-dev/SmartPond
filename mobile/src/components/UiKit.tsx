import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { Entry, Thresholds } from '../api';
import { AppTheme, DEFAULT_THRESHOLDS, extractEntryMetric, MetricKey, MetricMeta, MetricStatus, TabId } from '../theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function FadeSlideView({
  children,
  delay = 0,
  offsetY = 12,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  offsetY?: number;
  style?: object;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 280,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 300,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

export function BrandSplashLoader({
  theme,
  label = 'Đang khởi động SmartPond...',
}: {
  theme: AppTheme;
  label?: string;
}) {
  const ripple1 = useRef(new Animated.Value(0)).current;
  const ripple2 = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const bar = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loopRipple = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(val, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      );

    const a1 = loopRipple(ripple1, 0);
    const a2 = loopRipple(ripple2, 800);
    const aPulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    const aBar = Animated.loop(
      Animated.sequence([
        Animated.timing(bar, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(bar, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );

    a1.start();
    a2.start();
    aPulse.start();
    aBar.start();
    return () => {
      a1.stop();
      a2.stop();
      aPulse.stop();
      aBar.stop();
    };
  }, [bar, pulse, ripple1, ripple2]);

  const ringStyle = (val: Animated.Value) => ({
    opacity: val.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.45, 0.15, 0] }),
    transform: [{ scale: val.interpolate({ inputRange: [0, 1], outputRange: [1, 2.05] }) }],
  });

  return (
    <View style={[styles.splashRoot, { backgroundColor: theme.bg }]}>
      <View style={styles.splashRings}>
        <Animated.View style={[styles.splashRing, { borderColor: theme.accent }, ringStyle(ripple1)]} />
        <Animated.View style={[styles.splashRing, { borderColor: theme.accent }, ringStyle(ripple2)]} />
        <Animated.View style={{ transform: [{ scale: pulse }] }}>
          <SmartPondLogo size={68} />
        </Animated.View>
      </View>

      <Text style={[styles.splashBrand, { color: theme.ink }]}>SMARTPOND</Text>
      <Text style={[styles.splashLabel, { color: theme.muted }]}>{label}</Text>

      <View style={[styles.splashTrack, { backgroundColor: theme.border }]}>
        <Animated.View
          style={[
            styles.splashThumb,
            {
              backgroundColor: theme.accent,
              transform: [{ translateX: bar.interpolate({ inputRange: [0, 1], outputRange: [-30, 110] }) }],
            },
          ]}
        />
      </View>
    </View>
  );
}

export function DashboardSkeleton({ theme }: { theme: AppTheme }) {
  const shimmer = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 0.95, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0.45, duration: 750, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [shimmer]);

  const blockBg = theme.mode === 'dark' ? '#17323E' : '#DCECE6';

  return (
    <Animated.View style={{ gap: 12, opacity: shimmer }}>
      <View style={[styles.skelHero, { backgroundColor: blockBg }]} />
      <View style={styles.skelGrid}>
        <View style={[styles.skelTile, { backgroundColor: blockBg }]} />
        <View style={[styles.skelTile, { backgroundColor: blockBg }]} />
        <View style={[styles.skelTile, { backgroundColor: blockBg }]} />
        <View style={[styles.skelTile, { backgroundColor: blockBg }]} />
      </View>
      <View style={[styles.skelBar, { backgroundColor: blockBg }]} />
    </Animated.View>
  );
}

export function SmartPondLogo({ size = 38 }: { size?: number }) {
  const radius = Math.round(size * 0.3);
  return (
    <View style={[styles.logo, { width: size, height: size, borderRadius: radius }]}>
      <Ionicons name="fish" size={Math.round(size * 0.54)} color="#FFFFFF" />
      <View style={[styles.logoWave, { width: Math.round(size * 0.48), bottom: Math.round(size * 0.14) }]} />
    </View>
  );
}

export function Pill({
  label,
  bg,
  fg,
  dotColor,
}: {
  label: string;
  bg: string;
  fg: string;
  dotColor?: string;
}) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      <Text style={[styles.pillText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function Card({
  theme,
  children,
  style,
}: {
  theme: AppTheme;
  children: React.ReactNode;
  style?: object;
}) {
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }, style]}>
      {children}
    </View>
  );
}

export function ActionButton({
  theme,
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  icon,
  compact = false,
}: {
  theme: AppTheme;
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'outline' | 'danger';
  icon?: IconName;
  compact?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const bg = variant === 'primary' ? theme.accent : variant === 'danger' ? theme.dangerBg : theme.accentSoft;
  const fg = variant === 'primary' ? (theme.mode === 'dark' ? '#041A1D' : '#FFFFFF') : variant === 'danger' ? theme.danger : theme.accent;
  const borderColor = variant === 'danger' ? theme.dangerBorder : variant === 'outline' ? theme.accentBorder : 'transparent';
  const isDisabled = disabled || loading;

  const animateTo = (toValue: number) => {
    Animated.spring(scale, { toValue, useNativeDriver: true, speed: 36, bounciness: 6 }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <TouchableOpacity
        accessibilityRole="button"
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={() => animateTo(0.97)}
        onPressOut={() => animateTo(1)}
        activeOpacity={0.85}
        style={[
          styles.button,
          compact && styles.buttonCompact,
          { backgroundColor: bg, borderColor, borderWidth: variant === 'primary' ? 0 : 1 },
          isDisabled && styles.disabled,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="small" color={fg} />
        ) : icon ? (
          <Ionicons name={icon} size={compact ? 14 : 16} color={fg} />
        ) : null}
        <Text style={[styles.buttonText, compact && styles.buttonTextCompact, { color: fg }]}>{title}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export function SegmentedControl<T extends string>({
  theme,
  options,
  value,
  onChange,
  disabled = false,
}: {
  theme: AppTheme;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <View style={[styles.segWrap, { backgroundColor: theme.input, borderColor: theme.border }, disabled && styles.disabled]}>
      {options.map(opt => {
        const active = opt.value === value;
        return (
          <TouchableOpacity
            key={opt.value}
            disabled={disabled}
            onPress={() => onChange(opt.value)}
            style={[styles.segBtn, active && { backgroundColor: theme.accent }]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.segText,
                { color: active ? (theme.mode === 'dark' ? '#041A1D' : '#FFFFFF') : theme.muted },
              ]}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function EmptyState({
  theme,
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  theme: AppTheme;
  icon: IconName;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={[styles.empty, { backgroundColor: theme.surface, borderColor: theme.borderStrong }]}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.accentSoft }]}>
        <Ionicons name={icon} size={22} color={theme.accent} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.ink }]}>{title}</Text>
      <Text style={[styles.emptyDesc, { color: theme.muted }]}>{description}</Text>
      {actionLabel && onAction ? (
        <View style={{ marginTop: 8 }}>
          <ActionButton theme={theme} title={actionLabel} onPress={onAction} variant="outline" compact />
        </View>
      ) : null}
    </View>
  );
}

export function MetricTile({
  theme,
  meta,
  value,
  status,
  sparkValues,
  onPress,
}: {
  theme: AppTheme;
  meta: MetricMeta;
  value: number | undefined;
  status: MetricStatus;
  sparkValues: number[];
  onPress?: () => void;
}) {
  const isDanger = status.level === 'danger';
  const isWarn = status.level === 'warn';
  const borderColor = isDanger ? theme.dangerBorder : isWarn ? theme.warnBorder : theme.border;
  const bg = isDanger ? theme.dangerBg : isWarn ? theme.warnBg : theme.surface;
  const badgeBg = isDanger ? theme.dangerBg : isWarn ? theme.warnBg : status.level === 'safe' ? theme.safeBg : theme.input;
  const badgeFg = isDanger ? theme.danger : isWarn ? theme.warn : status.level === 'safe' ? theme.safe : theme.muted;
  const valColor = isDanger ? theme.danger : isWarn ? theme.warn : theme.ink;
  const sparkColor = isDanger ? theme.danger : isWarn ? theme.warn : theme.accent;

  const series = sparkValues.slice(-10);
  const min = series.length ? Math.min(...series) : 0;
  const max = series.length ? Math.max(...series) : 1;
  const span = max - min || 1;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.metricTile,
        {
          backgroundColor: theme.mode === 'dark' ? theme.surface : bg,
          borderColor,
          borderWidth: isDanger || isWarn ? 1.5 : 1,
        },
      ]}
    >
      <View style={styles.metricTop}>
        <View style={[styles.metricIco, { backgroundColor: theme.mode === 'dark' ? theme.surfaceAlt : meta.tintBg }]}>
          <Ionicons name={meta.icon} size={16} color={meta.tint} />
        </View>
        <Pill label={status.badge} bg={badgeBg} fg={badgeFg} />
      </View>

      <Text style={[styles.metricLabel, { color: theme.muted }]} numberOfLines={1}>
        {meta.label} · {status.rangeHint}
      </Text>

      <View style={styles.metricValRow}>
        <Text style={[styles.metricVal, { color: valColor }]}>
          {typeof value === 'number' && Number.isFinite(value) ? String(value) : '--'}
        </Text>
        <Text style={[styles.metricUnit, { color: theme.muted }]}>{meta.unit}</Text>
      </View>

      <View style={styles.sparkRow}>
        {series.length >= 2 ? (
          series.map((pt, i) => (
            <View
              key={i}
              style={[
                styles.sparkBar,
                {
                  height: `${Math.max(18, Math.round(18 + ((pt - min) / span) * 82))}%`,
                  backgroundColor: sparkColor,
                  opacity: i === series.length - 1 ? 1 : 0.45,
                },
              ]}
            />
          ))
        ) : (
          <View style={[styles.sparkFlat, { backgroundColor: theme.border }]} />
        )}
      </View>
    </TouchableOpacity>
  );
}

export function WaterTankCard({
  theme,
  levelPct,
  status,
  pumpOn,
  aeratorOn,
  feedCount,
}: {
  theme: AppTheme;
  levelPct: number | undefined;
  status: MetricStatus;
  pumpOn: boolean | undefined;
  aeratorOn: boolean | undefined;
  feedCount: number | undefined;
}) {
  const pct = typeof levelPct === 'number' && Number.isFinite(levelPct) ? Math.max(0, Math.min(100, levelPct)) : 0;
  const hasVal = typeof levelPct === 'number' && Number.isFinite(levelPct);
  const badgeBg = status.level === 'danger' ? theme.dangerBg : status.level === 'warn' ? theme.warnBg : theme.safeBg;
  const badgeFg = status.level === 'danger' ? theme.danger : status.level === 'warn' ? theme.warn : theme.safe;

  return (
    <Card theme={theme} style={styles.tankCard}>
      <View style={[styles.tankBox, { backgroundColor: theme.input, borderColor: theme.borderStrong }]}>
        <View style={[styles.tankWater, { height: `${Math.max(8, pct)}%`, backgroundColor: theme.accent }]} />
        <Text style={styles.tankPct}>{hasVal ? `${Math.round(pct)}%` : '--'}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <View style={styles.tankHeader}>
          <Text style={[styles.tankTitle, { color: theme.ink }]}>Mực nước ao</Text>
          <Pill label={status.badge} bg={badgeBg} fg={badgeFg} />
        </View>
        <Text style={[styles.tankSub, { color: theme.muted }]}>Ngưỡng bơm: {status.rangeHint} (chống tràn)</Text>
        <View style={styles.tankPills}>
          <Pill
            label={pumpOn == null ? 'Bơm: --' : pumpOn ? 'Bơm: BẬT' : 'Bơm: TẮT'}
            bg={pumpOn ? theme.blueBg : theme.input}
            fg={pumpOn ? theme.blue : theme.muted}
          />
          <Pill
            label={aeratorOn == null ? 'Oxy: --' : aeratorOn ? 'Oxy: BẬT' : 'Oxy: TẮT'}
            bg={aeratorOn ? theme.safeBg : theme.input}
            fg={aeratorOn ? theme.safe : theme.muted}
          />
          <Pill label={`Ăn: ${feedCount ?? '--'} lần`} bg={theme.accentSoft} fg={theme.accent} />
        </View>
      </View>
    </Card>
  );
}

export function SafeZoneChart({
  theme,
  entries,
  metric,
  unit,
  thresholds,
}: {
  theme: AppTheme;
  entries: Entry[];
  metric: MetricKey;
  unit: string;
  thresholds: Thresholds | null;
}) {
  const points = entries
    .map(e => ({ ts: e.ts, val: extractEntryMetric(e, metric) }))
    .filter((p): p is { ts: number; val: number } => p.val !== null)
    .slice(-24);

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [plotWidth, setPlotWidth] = useState(260);
  if (!points.length) return null;

  const t = thresholds || DEFAULT_THRESHOLDS;
  const safeBounds: Record<MetricKey, { low: number; high: number }> = {
    temp: { low: t.tempMin, high: t.tempMax },
    ph: { low: t.phMin, high: t.phMax },
    do: { low: t.doOn, high: t.doOff },
    turbidity: { low: 0, high: t.turbMax },
    waterLevel: { low: t.levelLow, high: t.levelHigh },
  };
  const bounds = safeBounds[metric];
  const rawVals = points.map(p => p.val);
  const minVal = Math.min(...rawVals);
  const maxVal = Math.max(...rawVals);
  const avgVal = rawVals.reduce((s, v) => s + v, 0) / rawVals.length;
  const padBase = Math.max((Math.max(maxVal, bounds.high) - Math.min(minVal, bounds.low)) * 0.22, 1);
  const chartMin = Math.max(0, Math.min(minVal, bounds.low) - padBase);
  const chartMax = Math.max(maxVal, bounds.high) + padBase;
  const span = chartMax - chartMin || 1;

  const PLOT_H = 148;
  const PAD_X = 12;
  const innerW = Math.max(40, plotWidth - PAD_X * 2);
  const toY = (v: number) => Math.max(8, Math.min(PLOT_H - 8, PLOT_H - ((v - chartMin) / span) * (PLOT_H - 16) - 8));
  const toX = (i: number) => (points.length === 1 ? plotWidth / 2 : PAD_X + (i / (points.length - 1)) * innerW);

  const safeTopY = toY(bounds.high);
  const safeBotY = toY(bounds.low);
  const safeBandH = Math.max(8, safeBotY - safeTopY);

  const activeIdx = selectedIdx !== null && selectedIdx < points.length ? selectedIdx : points.length - 1;
  const activePoint = points[activeIdx];
  const activeOut = activePoint.val < bounds.low || activePoint.val > bounds.high;

  const coords = points.map((pt, idx) => ({
    ...pt,
    x: toX(idx),
    y: toY(pt.val),
    out: pt.val < bounds.low || pt.val > bounds.high,
  }));

  const fmtTime = (ts: number) => new Date(ts).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const xTickIndices = points.length <= 4
    ? points.map((_, i) => i)
    : [0, Math.floor((points.length - 1) / 3), Math.floor(((points.length - 1) * 2) / 3), points.length - 1];

  return (
    <View style={{ gap: 10 }}>
      <View style={styles.chartHead}>
        <Text style={[styles.chartHint, { color: theme.muted }]}>Chạm vào điểm để xem · vùng xanh là an toàn</Text>
        <Pill
          label={`${fmtTime(activePoint.ts)} · ${activePoint.val.toFixed(1)} ${unit}`}
          bg={activeOut ? theme.dangerBg : theme.accentSoft}
          fg={activeOut ? theme.danger : theme.accent}
        />
      </View>

      <View style={[styles.chartBox, { backgroundColor: theme.input, borderColor: theme.border }]}>
        <View style={styles.chartRow}>
          {/* Y-Axis threshold labels */}
          <View style={[styles.yAxis, { height: PLOT_H }]}>
            <Text style={[styles.yTick, { color: theme.safe, top: Math.max(0, safeTopY - 7) }]}>
              {bounds.high.toFixed(1)}
            </Text>
            {bounds.low > 0 ? (
              <Text style={[styles.yTick, { color: theme.danger, top: Math.min(PLOT_H - 14, Math.max(14, safeBotY - 7)) }]}>
                {bounds.low.toFixed(1)}
              </Text>
            ) : null}
            <Text style={[styles.yTick, { color: theme.muted, bottom: 2 }]}>{chartMin.toFixed(1)}</Text>
          </View>

          {/* Line Plot Area */}
          <View
            style={[styles.plotArea, { height: PLOT_H }]}
            onLayout={e => {
              const w = e.nativeEvent.layout.width;
              if (w > 40 && Math.abs(w - plotWidth) > 2) setPlotWidth(w);
            }}
          >
            {/* Shaded safe zone band */}
            <View
              pointerEvents="none"
              style={[
                styles.safeBand,
                {
                  top: safeTopY,
                  height: safeBandH,
                  backgroundColor: theme.safe,
                },
              ]}
            />
            {/* Dashed top safe bound */}
            <View pointerEvents="none" style={[styles.threshLine, { top: safeTopY, borderColor: theme.safe }]} />
            {/* Dashed bottom safe bound */}
            {bounds.low > 0 ? (
              <View pointerEvents="none" style={[styles.threshLine, { top: safeBotY, borderColor: theme.danger }]} />
            ) : null}

            {/* Active vertical guide line */}
            <View
              pointerEvents="none"
              style={[
                styles.cursorLine,
                {
                  left: coords[activeIdx].x - 0.5,
                  backgroundColor: activeOut ? theme.danger : theme.accent,
                },
              ]}
            />

            {/* Connecting line segments */}
            {coords.slice(0, -1).map((p1, idx) => {
              const p2 = coords[idx + 1];
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.sqrt(dx * dx + dy * dy);
              const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
              const midX = (p1.x + p2.x) / 2;
              const midY = (p1.y + p2.y) / 2;
              const segDanger = p1.out && p2.out;
              return (
                <View
                  key={`seg-${idx}`}
                  pointerEvents="none"
                  style={[
                    styles.lineSeg,
                    {
                      width: len,
                      left: midX - len / 2,
                      top: midY - 1.5,
                      backgroundColor: segDanger ? theme.danger : theme.accent,
                      transform: [{ rotate: `${angle}deg` }],
                    },
                  ]}
                />
              );
            })}

            {/* Interactive touchable data points */}
            {coords.map((pt, idx) => {
              const isSelected = idx === activeIdx;
              const dotSize = isSelected ? 12 : 7;
              return (
                <TouchableOpacity
                  key={`pt-${pt.ts}-${idx}`}
                  activeOpacity={0.8}
                  hitSlop={10}
                  onPress={() => setSelectedIdx(idx)}
                  style={[
                    styles.ptTouch,
                    {
                      left: pt.x - 14,
                      top: pt.y - 14,
                    },
                  ]}
                >
                  <View
                    style={{
                      width: dotSize,
                      height: dotSize,
                      borderRadius: 99,
                      backgroundColor: pt.out ? theme.danger : theme.accent,
                      borderWidth: isSelected ? 2.5 : 1.5,
                      borderColor: theme.surface,
                    }}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* X-Axis time labels */}
        <View style={styles.xAxis}>
          {xTickIndices.map((idx, i) => {
            const isLast = idx === points.length - 1;
            const isSel = idx === activeIdx;
            return (
              <Text
                key={`x-${idx}-${i}`}
                style={[
                  styles.xTick,
                  {
                    color: isSel ? (activeOut ? theme.danger : theme.accent) : theme.muted,
                    fontWeight: isSel ? '800' : '600',
                  },
                ]}
              >
                {isLast ? 'Bây giờ' : fmtTime(points[idx].ts)}
              </Text>
            );
          })}
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          <Text style={[styles.statK, { color: theme.muted }]}>Thấp nhất</Text>
          <Text style={[styles.statV, { color: theme.danger }]}>{minVal.toFixed(1)} {unit}</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          <Text style={[styles.statK, { color: theme.muted }]}>Trung bình</Text>
          <Text style={[styles.statV, { color: theme.accent }]}>{avgVal.toFixed(1)} {unit}</Text>
        </View>
        <View style={[styles.statBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
          <Text style={[styles.statK, { color: theme.muted }]}>Cao nhất</Text>
          <Text style={[styles.statV, { color: theme.safe }]}>{maxVal.toFixed(1)} {unit}</Text>
        </View>
      </View>
    </View>
  );
}

const DOCK_TABS: Array<{ id: TabId; label: string; icon: IconName }> = [
  { id: 'overview', label: 'Tổng quan', icon: 'grid-outline' },
  { id: 'history', label: 'Lịch sử', icon: 'stats-chart-outline' },
  { id: 'control', label: 'Điều khiển', icon: 'options-outline' },
  { id: 'alerts', label: 'Cảnh báo', icon: 'notifications-outline' },
  { id: 'settings', label: 'Cài đặt', icon: 'settings-outline' },
];

export function FloatingDock({
  theme,
  activeTab,
  alertCount,
  onSelect,
}: {
  theme: AppTheme;
  activeTab: TabId;
  alertCount: number;
  onSelect: (tab: TabId) => void;
}) {
  return (
    <View style={styles.dockOuter}>
      <View style={[styles.dock, { backgroundColor: theme.dockBg, borderColor: theme.borderStrong }]}>
        {DOCK_TABS.map(item => {
          const active = item.id === activeTab;
          return (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={() => onSelect(item.id)}
              style={[styles.dockItem, active && { backgroundColor: theme.accentSoft }]}
            >
              <View style={styles.dockIconWrap}>
                <Ionicons name={item.icon} size={20} color={active ? theme.accent : theme.muted} />
                {item.id === 'alerts' && alertCount > 0 ? (
                  <View style={[styles.dockBadge, { backgroundColor: theme.danger }]}>
                    <Text style={styles.dockBadgeTxt}>{alertCount > 9 ? '9+' : String(alertCount)}</Text>
                  </View>
                ) : null}
              </View>
              <Text numberOfLines={1} style={[styles.dockLabel, { color: active ? theme.accent : theme.muted, fontWeight: active ? '800' : '600' }]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { backgroundColor: '#097C76', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  logoWave: { position: 'absolute', height: 2.5, borderRadius: 99, backgroundColor: '#9EF0E1' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99 },
  pillText: { fontSize: 10.5, fontWeight: '700' },
  dot: { width: 6, height: 6, borderRadius: 99 },
  card: { borderRadius: 20, padding: 15, borderWidth: 1 },
  button: { minHeight: 44, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  buttonCompact: { minHeight: 36, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  buttonText: { fontSize: 13, fontWeight: '800' },
  buttonTextCompact: { fontSize: 11.5 },
  disabled: { opacity: 0.45 },
  segWrap: { flexDirection: 'row', borderRadius: 13, padding: 4, gap: 4, borderWidth: 1 },
  segBtn: { flex: 1, minHeight: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segText: { fontSize: 11.5, fontWeight: '700' },
  empty: { borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', padding: 24, alignItems: 'center', gap: 6 },
  emptyIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontSize: 14, fontWeight: '800' },
  emptyDesc: { fontSize: 12, textAlign: 'center', lineHeight: 18 },
  metricTile: { width: '48.2%', borderRadius: 19, padding: 13, gap: 6 },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  metricIco: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  metricLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  metricValRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  metricVal: { fontSize: 24, fontWeight: '800' },
  metricUnit: { fontSize: 11, fontWeight: '600' },
  sparkRow: { height: 26, flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginTop: 2 },
  sparkBar: { flex: 1, borderRadius: 3 },
  sparkFlat: { flex: 1, height: 2, borderRadius: 99, alignSelf: 'center' },
  tankCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  tankBox: { width: 58, height: 68, borderRadius: 14, borderWidth: 1.5, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  tankWater: { position: 'absolute', bottom: 0, left: 0, right: 0, opacity: 0.88 },
  tankPct: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  tankHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tankTitle: { fontSize: 13.5, fontWeight: '800' },
  tankSub: { fontSize: 11, marginTop: 3 },
  tankPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chartHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  chartHint: { fontSize: 11, fontWeight: '500' },
  chartBox: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 10, paddingTop: 10, paddingBottom: 8, gap: 6 },
  chartRow: { flexDirection: 'row', alignItems: 'stretch' },
  yAxis: { width: 34, position: 'relative', marginRight: 4 },
  yTick: { position: 'absolute', right: 2, fontSize: 10, fontWeight: '700' },
  plotArea: { flex: 1, position: 'relative', overflow: 'hidden', borderRadius: 10 },
  safeBand: { position: 'absolute', left: 0, right: 0, opacity: 0.14 },
  threshLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', opacity: 0.75 },
  cursorLine: { position: 'absolute', top: 0, bottom: 0, width: 1, opacity: 0.35 },
  lineSeg: { position: 'absolute', height: 3, borderRadius: 99 },
  ptTouch: { position: 'absolute', width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  xAxis: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 38, paddingRight: 4 },
  xTick: { fontSize: 10 },
  statsRow: { flexDirection: 'row', gap: 8 },
  statBox: { flex: 1, borderRadius: 13, borderWidth: 1, padding: 10, gap: 3 },
  statK: { fontSize: 10.5, fontWeight: '600' },
  statV: { fontSize: 14, fontWeight: '800' },
  dockOuter: { paddingHorizontal: 14, paddingBottom: 12, paddingTop: 6 },
  dock: { flexDirection: 'row', borderRadius: 22, borderWidth: 1, padding: 6, gap: 4, elevation: 6 },
  dockItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 7, borderRadius: 16, gap: 3 },
  dockIconWrap: { position: 'relative' },
  dockBadge: { position: 'absolute', top: -4, right: -10, minWidth: 16, height: 16, borderRadius: 99, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  dockBadgeTxt: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  dockLabel: { fontSize: 9.5 },
  splashRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  splashRings: { width: 120, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  splashRing: { position: 'absolute', width: 72, height: 72, borderRadius: 99, borderWidth: 2 },
  splashBrand: { fontSize: 18, fontWeight: '800', letterSpacing: 2.2 },
  splashLabel: { fontSize: 12.5, fontWeight: '600', marginTop: 6 },
  splashTrack: { width: 140, height: 4, borderRadius: 99, overflow: 'hidden', marginTop: 20 },
  splashThumb: { width: 60, height: 4, borderRadius: 99 },
  skelHero: { height: 158, borderRadius: 22 },
  skelGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
  skelTile: { width: '48.2%', height: 118, borderRadius: 19 },
  skelBar: { height: 96, borderRadius: 20 },
});
