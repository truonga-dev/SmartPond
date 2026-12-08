import React, { useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppTheme } from '../theme';
import { ActionButton, FadeSlideView, SmartPondLogo } from '../components/UiKit';

const ANDROID_TOP_INSET = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 28) : 0;

type SlideDef = {
  key: string;
  tag: string;
  title: string;
  desc: string;
};

const SLIDES: SlideDef[] = [
  {
    key: 'monitor',
    tag: 'Bước 1 / 3 · Giám sát IoT',
    title: 'Theo dõi 5 chỉ số nước theo thời gian thực',
    desc: 'Đọc dữ liệu liên tục từ cảm biến ESP32 (Nhiệt độ, pH, Oxy DO, Độ đục, Mực nước), chấm điểm sức khỏe ao và vẽ biểu đồ vùng an toàn.',
  },
  {
    key: 'control',
    tag: 'Bước 2 / 3 · Điều khiển hai chiều',
    title: 'Vận hành thiết bị từ xa & ghi nhật ký thao tác',
    desc: 'Chuyển chế độ AUTO / MANUAL, bật tắt Máy bơm, Quạt oxy, hẹn lịch cho ăn. Hệ thống tự đối chiếu xác nhận từ ESP32 và lưu Audit Log.',
  },
  {
    key: 'alerts',
    tag: 'Bước 3 / 3 · Cảnh báo tức thì',
    title: 'Thông báo đẩy FCM V1 ngay cả khi thoát app',
    desc: 'Phát hiện sự cố nhiệt độ, pH, oxy thấp trong vài giây, đẩy thông báo lên màn hình khóa kèm khuyến nghị xử lý để bảo vệ ao nuôi kịp thời.',
  },
];

function SlideVisual({ index }: { index: number }) {
  if (index === 0) {
    return (
      <View style={styles.miniStage}>
        <View style={styles.miniHeroCard}>
          <View style={{ flex: 1 }}>
            <View style={[styles.miniBadge, { backgroundColor: 'rgba(16, 212, 142, 0.2)' }]}>
              <View style={[styles.miniDot, { backgroundColor: '#6EE7B7' }]} />
              <Text style={[styles.miniBadgeTxt, { color: '#6EE7B7' }]}>Online · 3s trước</Text>
            </View>
            <Text style={styles.miniPondName}>Ao nuôi số 1</Text>
            <Text style={styles.miniPondSub}>5/5 chỉ số trong ngưỡng an toàn</Text>
          </View>
          <View style={styles.miniScore}>
            <Text style={styles.miniScoreVal}>96</Text>
            <Text style={styles.miniScoreLbl}>ĐIỂM AO</Text>
          </View>
        </View>

        <View style={styles.miniGrid}>
          <View style={styles.miniTile}>
            <View style={styles.miniTileHead}>
              <Text style={styles.miniTileK}>Nhiệt độ</Text>
              <Text style={[styles.miniTileSt, { color: '#6EE7B7' }]}>Ổn định</Text>
            </View>
            <Text style={styles.miniTileV}>
              28.4 <Text style={styles.miniTileU}>°C</Text>
            </Text>
          </View>
          <View style={styles.miniTile}>
            <View style={styles.miniTileHead}>
              <Text style={styles.miniTileK}>Oxy hòa tan</Text>
              <Text style={[styles.miniTileSt, { color: '#6EE7B7' }]}>Tốt</Text>
            </View>
            <Text style={styles.miniTileV}>
              6.5 <Text style={styles.miniTileU}>mg/L</Text>
            </Text>
          </View>
          <View style={styles.miniTile}>
            <View style={styles.miniTileHead}>
              <Text style={styles.miniTileK}>Độ pH</Text>
              <Text style={[styles.miniTileSt, { color: '#6EE7B7' }]}>Ổn định</Text>
            </View>
            <Text style={styles.miniTileV}>
              7.4 <Text style={styles.miniTileU}>pH</Text>
            </Text>
          </View>
          <View style={styles.miniTile}>
            <View style={styles.miniTileHead}>
              <Text style={styles.miniTileK}>Mực nước</Text>
              <Text style={[styles.miniTileSt, { color: '#7DD3FC' }]}>76%</Text>
            </View>
            <Text style={styles.miniTileV}>
              76 <Text style={styles.miniTileU}>%</Text>
            </Text>
          </View>
        </View>
      </View>
    );
  }

  if (index === 1) {
    return (
      <View style={styles.miniStage}>
        <View style={styles.miniGrid}>
          <View style={[styles.miniTile, { backgroundColor: 'rgba(14,165,233,0.16)', borderColor: 'rgba(56,189,248,0.5)' }]}>
            <View style={styles.miniTileHead}>
              <View style={[styles.miniBadge, { backgroundColor: 'rgba(56,189,248,0.22)' }]}>
                <Text style={[styles.miniBadgeTxt, { color: '#7DD3FC' }]}>MANUAL</Text>
              </View>
              <View style={[styles.miniPower, { backgroundColor: '#0284C7' }]}>
                <Ionicons name="power" size={12} color="#FFFFFF" />
              </View>
            </View>
            <Text style={styles.miniDevTitle}>Máy bơm</Text>
            <Text style={[styles.miniDevSub, { color: '#7DD3FC' }]}>Đang bật · 76%</Text>
          </View>

          <View style={[styles.miniTile, { backgroundColor: 'rgba(16,212,142,0.15)', borderColor: 'rgba(16,212,142,0.5)' }]}>
            <View style={styles.miniTileHead}>
              <View style={[styles.miniBadge, { backgroundColor: 'rgba(16,212,142,0.2)' }]}>
                <Text style={[styles.miniBadgeTxt, { color: '#6EE7B7' }]}>AUTO</Text>
              </View>
              <View style={[styles.miniPower, { backgroundColor: '#0B8F63' }]}>
                <Ionicons name="power" size={12} color="#FFFFFF" />
              </View>
            </View>
            <Text style={styles.miniDevTitle}>Quạt oxy</Text>
            <Text style={[styles.miniDevSub, { color: '#6EE7B7' }]}>Đang bật · DO 6.5</Text>
          </View>
        </View>

        <View style={[styles.miniHeroCard, { paddingVertical: 12 }]}>
          <View style={styles.miniConfirmRow}>
            <View style={styles.miniCheckCircle}>
              <Ionicons name="checkmark" size={15} color="#6EE7B7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.miniConfirmTitle}>ESP32 đã xác nhận thực thi</Text>
              <Text style={styles.miniPondSub}>Audit Log · Bật máy bơm · 17:42:10</Text>
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.miniStage}>
      <View style={styles.miniNotif}>
        <View style={styles.miniNotifIco}>
          <Ionicons name="notifications-outline" size={18} color="#C8372D" />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.miniTileHead}>
            <Text style={styles.miniNotifTitle}>SmartPond · Cảnh báo ao nuôi</Text>
            <Text style={styles.miniNotifTime}>vừa xong</Text>
          </View>
          <Text style={styles.miniNotifBody}>Oxy hòa tan thấp (DO = 3.2 mg/L)</Text>
          <Text style={styles.miniNotifHint}>Chạm để mở thẳng tab Cảnh báo</Text>
        </View>
      </View>

      <View style={styles.miniAdvice}>
        <Text style={styles.miniAdviceTag}>KHUYẾN NGHỊ XỬ LÝ</Text>
        <Text style={styles.miniAdviceTxt}>
          Bật ngay quạt sục oxy, tạm ngưng cho ăn và kiểm tra độ đục nước ao. Ngưỡng an toàn: DO ≥ 5.0 mg/L.
        </Text>
      </View>
    </View>
  );
}

export function OnboardingScreen({
  theme,
  onFinish,
}: {
  theme: AppTheme;
  onFinish: (target: 'login' | 'register') => void;
}) {
  const [pageWidth, setPageWidth] = useState(Dimensions.get('window').width);
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, pageWidth));
    setActiveIndex(Math.max(0, Math.min(SLIDES.length - 1, idx)));
  };

  const goNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      const next = activeIndex + 1;
      scrollRef.current?.scrollTo({ x: next * pageWidth, animated: true });
      setActiveIndex(next);
    } else {
      onFinish('login');
    }
  };

  const isLast = activeIndex === SLIDES.length - 1;

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: theme.bg }]}
      onLayout={e => {
        const w = e.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - pageWidth) > 2) setPageWidth(w);
      }}
    >
      <StatusBar barStyle="light-content" />

      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onMomentumScrollEnd={handleMomentumEnd}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
          useNativeDriver: false,
        })}
        style={{ flex: 1 }}
      >
        {SLIDES.map((slide, idx) => (
          <View key={slide.key} style={[styles.slidePage, { width: pageWidth }]}>
            <View style={[styles.hero, { backgroundColor: theme.hero }]}>
              <View style={styles.heroHeader}>
                <View style={styles.brandRow}>
                  <SmartPondLogo size={32} />
                  <Text style={styles.brandTxt}>SMARTPOND</Text>
                </View>
                {idx < SLIDES.length - 1 ? (
                  <TouchableOpacity onPress={() => onFinish('login')} style={styles.skipBtn} activeOpacity={0.8}>
                    <Text style={styles.skipTxt}>Bỏ qua</Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={styles.verTxt}>v2.1</Text>
                )}
              </View>

              <FadeSlideView delay={60} offsetY={10}>
                <SlideVisual index={idx} />
              </FadeSlideView>
            </View>

            <View style={styles.body}>
              <Text style={[styles.tag, { color: theme.accent }]}>{slide.tag}</Text>
              <Text style={[styles.title, { color: theme.ink }]}>{slide.title}</Text>
              <Text style={[styles.desc, { color: theme.muted }]}>{slide.desc}</Text>
            </View>
          </View>
        ))}
      </Animated.ScrollView>

      {/* Bottom Controls + Animated Pill Dots */}
      <View style={[styles.footer, { backgroundColor: theme.bg }]}>
        {isLast ? (
          <View style={{ gap: 12 }}>
            <View style={styles.dotsRow}>
              {SLIDES.map((s, i) => {
                const inputRange = [(i - 1) * pageWidth, i * pageWidth, (i + 1) * pageWidth];
                const width = scrollX.interpolate({
                  inputRange,
                  outputRange: [7, 26, 7],
                  extrapolate: 'clamp',
                });
                const opacity = scrollX.interpolate({
                  inputRange,
                  outputRange: [0.35, 1, 0.35],
                  extrapolate: 'clamp',
                });
                return <Animated.View key={s.key} style={[styles.dot, { width, opacity, backgroundColor: theme.accent }]} />;
              })}
            </View>
            <ActionButton theme={theme} title="Bắt đầu sử dụng" icon="arrow-forward" onPress={() => onFinish('login')} />
            <View style={styles.switchRow}>
              <Text style={[styles.switchTxt, { color: theme.muted }]}>Chưa có tài khoản? </Text>
              <TouchableOpacity onPress={() => onFinish('register')} hitSlop={8}>
                <Text style={[styles.switchLink, { color: theme.accent }]}>Đăng ký mới</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.navRow}>
            <View style={styles.dotsRow}>
              {SLIDES.map((s, i) => {
                const inputRange = [(i - 1) * pageWidth, i * pageWidth, (i + 1) * pageWidth];
                const width = scrollX.interpolate({
                  inputRange,
                  outputRange: [7, 26, 7],
                  extrapolate: 'clamp',
                });
                const opacity = scrollX.interpolate({
                  inputRange,
                  outputRange: [0.35, 1, 0.35],
                  extrapolate: 'clamp',
                });
                return <Animated.View key={s.key} style={[styles.dot, { width, opacity, backgroundColor: theme.accent }]} />;
              })}
            </View>
            <ActionButton theme={theme} title="Tiếp tục" icon="arrow-forward" compact onPress={goNext} />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  slidePage: { flex: 1 },
  hero: {
    paddingTop: ANDROID_TOP_INSET + 18,
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    minHeight: 370,
    justifyContent: 'space-between',
  },
  heroHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandTxt: { fontSize: 12.5, fontWeight: '800', letterSpacing: 1.4, color: '#9EF0E1' },
  skipBtn: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 99,
  },
  skipTxt: { color: '#EAF6F3', fontSize: 11.5, fontWeight: '700' },
  verTxt: { color: '#9EF0E1', fontSize: 11.5, fontWeight: '700' },

  miniStage: { gap: 10, marginTop: 18 },
  miniHeroCard: {
    backgroundColor: 'rgba(6, 24, 30, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(158, 240, 225, 0.22)',
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  miniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  miniDot: { width: 6, height: 6, borderRadius: 99 },
  miniBadgeTxt: { fontSize: 10, fontWeight: '700' },
  miniPondName: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', marginTop: 6 },
  miniPondSub: { color: '#9BBDBA', fontSize: 10.5, marginTop: 2 },
  miniScore: {
    width: 58,
    height: 58,
    borderRadius: 99,
    borderWidth: 4,
    borderColor: '#10D48E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniScoreVal: { color: '#FFFFFF', fontSize: 19, fontWeight: '800', lineHeight: 21 },
  miniScoreLbl: { color: '#9EF0E1', fontSize: 8, fontWeight: '700' },

  miniGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 9 },
  miniTile: {
    width: '48.2%',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 15,
    padding: 11,
  },
  miniTileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  miniTileK: { color: '#B4DCD5', fontSize: 10, fontWeight: '600' },
  miniTileSt: { fontSize: 10, fontWeight: '700' },
  miniTileV: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginTop: 4 },
  miniTileU: { color: '#9EF0E1', fontSize: 10.5, fontWeight: '600' },

  miniPower: { width: 24, height: 24, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  miniDevTitle: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800', marginTop: 12 },
  miniDevSub: { fontSize: 10.5, fontWeight: '600', marginTop: 2 },
  miniConfirmRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  miniCheckCircle: {
    width: 28,
    height: 28,
    borderRadius: 99,
    backgroundColor: 'rgba(16, 212, 142, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniConfirmTitle: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },

  miniNotif: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  miniNotifIco: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#FDECEB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniNotifTitle: { color: '#133036', fontSize: 11.5, fontWeight: '800' },
  miniNotifTime: { color: '#647F83', fontSize: 9.5, fontWeight: '600' },
  miniNotifBody: { color: '#C8372D', fontSize: 11, fontWeight: '700', marginTop: 3 },
  miniNotifHint: { color: '#647F83', fontSize: 10, marginTop: 2 },
  miniAdvice: {
    backgroundColor: 'rgba(16, 212, 142, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(158, 240, 225, 0.3)',
    borderRadius: 15,
    padding: 12,
  },
  miniAdviceTag: { color: '#6EE7B7', fontSize: 10, fontWeight: '800', letterSpacing: 0.6, marginBottom: 4 },
  miniAdviceTxt: { color: '#EAF6F3', fontSize: 11.5, lineHeight: 17 },

  body: { paddingHorizontal: 24, paddingTop: 24, gap: 8 },
  tag: { fontSize: 11, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  title: { fontSize: 22, fontWeight: '800', lineHeight: 29 },
  desc: { fontSize: 13.5, lineHeight: 21, marginTop: 2 },

  footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 26 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dotsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  dot: { height: 7, borderRadius: 99 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  switchTxt: { fontSize: 12.5 },
  switchLink: { fontSize: 12.5, fontWeight: '800' },
});
