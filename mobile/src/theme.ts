import type { Entry, Latest, Thresholds } from './api';

export type ThemeMode = 'light' | 'dark';
export type TabId = 'overview' | 'history' | 'control' | 'alerts' | 'settings';
export type MetricKey = 'temp' | 'ph' | 'do' | 'turbidity' | 'waterLevel';

export const DEFAULT_THRESHOLDS: Thresholds = {
  tempMin: 25,
  tempMax: 32,
  phMin: 6.5,
  phMax: 8.5,
  doOn: 5.0,
  doOff: 6.5,
  turbMax: 100,
  levelLow: 30,
  levelHigh: 85,
};

export const LIGHT_THEME = {
  mode: 'light' as ThemeMode,
  bg: '#F3F8F6',
  surface: '#FFFFFF',
  surfaceAlt: '#F7FBF9',
  input: '#F3F8F6',
  border: '#E2ECE8',
  borderStrong: '#CBE0D9',
  ink: '#133036',
  muted: '#647F83',
  accent: '#097C76',
  accentDark: '#065E59',
  accentSoft: '#E3F5EE',
  accentTint: '#ECF8F3',
  accentBorder: '#9AD4C7',
  hero: '#0A2E36',
  heroSub: '#A7D5CC',
  safe: '#0B8F63',
  safeBg: '#E2F7EF',
  warn: '#C96A12',
  warnBg: '#FFF4E2',
  warnBorder: '#F2C78A',
  danger: '#C8372D',
  dangerBg: '#FDECEB',
  dangerBorder: '#F1AAA5',
  blue: '#0284C7',
  blueBg: '#E8F5FE',
  dockBg: '#FFFFFF',
  white: '#FFFFFF',
};

export const DARK_THEME: typeof LIGHT_THEME = {
  mode: 'dark',
  bg: '#081318',
  surface: '#10232C',
  surfaceAlt: '#152D38',
  input: '#0A181F',
  border: '#1C3540',
  borderStrong: '#274957',
  ink: '#F0FAF8',
  muted: '#84A6AA',
  accent: '#00D2B4',
  accentDark: '#009E8E',
  accentSoft: '#0E3439',
  accentTint: '#0D2E35',
  accentBorder: '#166E68',
  hero: '#0B2832',
  heroSub: '#9AD2C9',
  safe: '#10D48E',
  safeBg: '#0E332B',
  warn: '#F59E0B',
  warnBg: '#33260F',
  warnBorder: '#7A5416',
  danger: '#F87171',
  dangerBg: '#361A1D',
  dangerBorder: '#7D3036',
  blue: '#38BDF8',
  blueBg: '#0E2D3E',
  dockBg: '#0E2028',
  white: '#FFFFFF',
};

export type AppTheme = typeof LIGHT_THEME;
export const getTheme = (mode: ThemeMode): AppTheme => (mode === 'dark' ? DARK_THEME : LIGHT_THEME);

export type MetricMeta = {
  key: MetricKey;
  label: string;
  short: string;
  unit: string;
  icon: 'thermometer-outline' | 'water-outline' | 'leaf-outline' | 'contrast-outline' | 'analytics-outline';
  tint: string;
  tintBg: string;
};

export const METRICS: MetricMeta[] = [
  { key: 'temp', label: 'Nhiệt độ', short: 'Nhiệt độ', unit: '°C', icon: 'thermometer-outline', tint: '#E07B3C', tintBg: '#FFF1E8' },
  { key: 'ph', label: 'Độ pH', short: 'pH', unit: 'pH', icon: 'water-outline', tint: '#0284C7', tintBg: '#E8F5FE' },
  { key: 'do', label: 'Oxy hòa tan', short: 'Oxy DO', unit: 'mg/L', icon: 'leaf-outline', tint: '#0B8F63', tintBg: '#E2F7EF' },
  { key: 'turbidity', label: 'Độ đục', short: 'Độ đục', unit: 'NTU', icon: 'contrast-outline', tint: '#C96A12', tintBg: '#FFF4E2' },
  { key: 'waterLevel', label: 'Mực nước', short: 'Mực nước', unit: '%', icon: 'analytics-outline', tint: '#526ED8', tintBg: '#EEF1FD' },
];

export type MetricStatus = {
  level: 'safe' | 'warn' | 'danger' | 'unknown';
  badge: string;
  rangeHint: string;
};

export function evaluateMetricStatus(key: MetricKey, value: number | undefined, th: Thresholds | null): MetricStatus {
  const t = th || DEFAULT_THRESHOLDS;
  const hints: Record<MetricKey, string> = {
    temp: `${t.tempMin}–${t.tempMax}°C`,
    ph: `${t.phMin}–${t.phMax}`,
    do: `≥ ${t.doOn} mg/L`,
    turbidity: `≤ ${t.turbMax} NTU`,
    waterLevel: `${t.levelLow}–${t.levelHigh}%`,
  };
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { level: 'unknown', badge: 'Chưa có', rangeHint: hints[key] };
  }
  if (key === 'temp') {
    if (value < t.tempMin) return { level: 'danger', badge: 'Thấp', rangeHint: hints[key] };
    if (value > t.tempMax) return { level: 'danger', badge: 'Cao', rangeHint: hints[key] };
    const margin = (t.tempMax - t.tempMin) * 0.12;
    if (value <= t.tempMin + margin || value >= t.tempMax - margin) return { level: 'warn', badge: 'Cận ngưỡng', rangeHint: hints[key] };
    return { level: 'safe', badge: 'An toàn', rangeHint: hints[key] };
  }
  if (key === 'ph') {
    if (value < t.phMin) return { level: 'danger', badge: 'Thấp', rangeHint: hints[key] };
    if (value > t.phMax) return { level: 'danger', badge: 'Cao', rangeHint: hints[key] };
    const margin = (t.phMax - t.phMin) * 0.12;
    if (value <= t.phMin + margin || value >= t.phMax - margin) return { level: 'warn', badge: 'Cận ngưỡng', rangeHint: hints[key] };
    return { level: 'safe', badge: 'An toàn', rangeHint: hints[key] };
  }
  if (key === 'do') {
    if (value < t.doOn - 1) return { level: 'danger', badge: 'Nguy hiểm', rangeHint: hints[key] };
    if (value < t.doOn) return { level: 'warn', badge: 'Thấp', rangeHint: hints[key] };
    return { level: 'safe', badge: 'An toàn', rangeHint: hints[key] };
  }
  if (key === 'turbidity') {
    if (value > t.turbMax) return { level: 'danger', badge: 'Đục cao', rangeHint: hints[key] };
    if (value >= t.turbMax * 0.8) return { level: 'warn', badge: 'Cận ngưỡng', rangeHint: hints[key] };
    return { level: 'safe', badge: 'An toàn', rangeHint: hints[key] };
  }
  // waterLevel
  if (value < t.levelLow) return { level: 'danger', badge: 'Thấp', rangeHint: hints[key] };
  if (value > t.levelHigh) return { level: 'warn', badge: 'Gần tràn', rangeHint: hints[key] };
  return { level: 'safe', badge: 'Ổn định', rangeHint: hints[key] };
}

export function computePondHealth(latest: Latest | null, th: Thresholds | null): { score: number; label: string; okCount: number } {
  if (!latest) return { score: 0, label: 'Chưa có số liệu', okCount: 0 };
  let score = 100;
  let okCount = 0;
  for (const m of METRICS) {
    const st = evaluateMetricStatus(m.key, latest[m.key], th);
    if (st.level === 'safe') okCount++;
    else if (st.level === 'warn') score -= 10;
    else if (st.level === 'danger') score -= m.key === 'do' ? 24 : 18;
    else score -= 8;
  }
  score = Math.max(0, Math.min(100, score));
  const label = score >= 88 ? 'Rất tốt' : score >= 70 ? 'Khá ổn định' : score >= 50 ? 'Cần chú ý' : 'Nguy hiểm';
  return { score, label, okCount };
}

export type AlertCategory = 'all' | 'do' | 'temp' | 'ph' | 'turb' | 'lvl';

export function classifyAlert(item: Entry): {
  severity: 'critical' | 'warning';
  category: Exclude<AlertCategory, 'all'> | 'other';
  advice: string;
  actionLabel: string;
  actionTab: 'control' | 'history';
} {
  const text = `${item.message || ''} ${Array.isArray(item.types) ? item.types.join(' ') : ''}`.toLowerCase();
  if (text.includes('oxy') || text.includes('do')) {
    return {
      severity: 'critical',
      category: 'do',
      advice: 'Duy trì quạt sục oxy và tạm ngừng cho ăn đến khi DO đạt ngưỡng an toàn.',
      actionLabel: 'Đi tới Điều khiển',
      actionTab: 'control',
    };
  }
  if (text.includes('lỗi cảm biến') || text.includes('sensor')) {
    return {
      severity: 'critical',
      category: 'other',
      advice: 'Kiểm tra dây nối cảm biến DS18B20 / HC-SR04 và nguồn cấp thiết bị ESP32.',
      actionLabel: 'Xem Lịch sử',
      actionTab: 'history',
    };
  }
  if (text.includes('nhiệt độ') || text.includes('temp')) {
    return {
      severity: 'warning',
      category: 'temp',
      advice: 'Cấp thêm nước ổn định nhiệt, bật quạt đối lưu và điều chỉnh khẩu phần ăn.',
      actionLabel: 'Đi tới Điều khiển',
      actionTab: 'control',
    };
  }
  if (text.includes('ph')) {
    return {
      severity: 'warning',
      category: 'ph',
      advice: 'Kiểm tra lại độ kiềm, thay nước từng phần và theo dõi biến động pH sáng/chiều.',
      actionLabel: 'Xem Lịch sử',
      actionTab: 'history',
    };
  }
  if (text.includes('đục') || text.includes('turb')) {
    return {
      severity: 'warning',
      category: 'turb',
      advice: 'Hạn chế thức ăn dư, kiểm tra lọc tuần hoàn và thay nước từng phần.',
      actionLabel: 'Xem Lịch sử',
      actionTab: 'history',
    };
  }
  if (text.includes('mực nước') || text.includes('level')) {
    return {
      severity: 'warning',
      category: 'lvl',
      advice: 'Kiểm tra máy bơm cấp nước và đảm bảo ao không bị rò rỉ.',
      actionLabel: 'Đi tới Điều khiển',
      actionTab: 'control',
    };
  }
  return {
    severity: 'warning',
    category: 'other',
    advice: 'Theo dõi diễn biến thông số trong mục Lịch sử và kiểm tra thiết bị tại ao.',
    actionLabel: 'Xem Lịch sử',
    actionTab: 'history',
  };
}

export function extractEntryMetric(entry: Entry, key: MetricKey): number | null {
  const direct = entry[key];
  if (typeof direct === 'number' && Number.isFinite(direct)) return direct;
  const avg = entry.averages?.[key];
  if (typeof avg === 'number' && Number.isFinite(avg)) return avg;
  return null;
}

export function formatRelativeAge(ts: number | undefined): { online: boolean; text: string } {
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return { online: false, text: 'Chưa có dữ liệu' };
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec <= 60) return { online: true, text: diffSec < 5 ? 'Online · vừa xong' : `Online · ${diffSec}s trước` };
  const mins = Math.round(diffSec / 60);
  return { online: false, text: mins < 60 ? `Offline · ${mins} phút trước` : `Offline · ${Math.round(mins / 60)} giờ trước` };
}
