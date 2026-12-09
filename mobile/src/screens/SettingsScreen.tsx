import React, { useState } from 'react';
import { Alert, Platform, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { FeedingSchedule, Latest, Pond, PondMember, Thresholds } from '../api';
import { AppTheme, DEFAULT_THRESHOLDS, ThemeMode } from '../theme';
import { ActionButton, Card, Pill } from '../components/UiKit';

const PAIR_FIELDS: Array<{
  group: string;
  left: { key: keyof Thresholds; label: string };
  right: { key: keyof Thresholds; label: string };
}> = [
  { group: 'Nhiệt độ (°C)', left: { key: 'tempMin', label: 'Thấp nhất' }, right: { key: 'tempMax', label: 'Cao nhất' } },
  { group: 'Độ pH', left: { key: 'phMin', label: 'Thấp nhất' }, right: { key: 'phMax', label: 'Cao nhất' } },
  { group: 'Oxy hòa tan DO (mg/L)', left: { key: 'doOn', label: 'Bật quạt' }, right: { key: 'doOff', label: 'Tắt quạt' } },
  { group: 'Mực nước (%)', left: { key: 'levelLow', label: 'Bật bơm' }, right: { key: 'levelHigh', label: 'Tắt bơm' } },
];

function validateEdit(edit: Record<string, string>): string | null {
  const keys: Array<keyof Thresholds> = ['tempMin', 'tempMax', 'phMin', 'phMax', 'doOn', 'doOff', 'turbMax', 'levelLow', 'levelHigh'];
  const vals: Record<string, number> = {};
  for (const k of keys) {
    const raw = edit[k]?.trim();
    if (!raw || !Number.isFinite(Number(raw))) return 'Vui lòng nhập số hợp lệ cho đủ 9 ngưỡng.';
    vals[k] = Number(raw);
  }
  if (vals.tempMin >= vals.tempMax) return 'Nhiệt độ thấp nhất phải nhỏ hơn nhiệt độ cao nhất.';
  if (vals.phMin >= vals.phMax) return 'pH thấp nhất phải nhỏ hơn pH cao nhất.';
  if (vals.doOn >= vals.doOff) return 'Oxy bật quạt phải nhỏ hơn Oxy tắt quạt (hysteresis).';
  if (vals.levelLow >= vals.levelHigh) return 'Mực nước bật bơm phải nhỏ hơn mực nước tắt bơm.';
  return null;
}

export function SettingsScreen({
  theme,
  themeMode,
  currentUid,
  userDisplayName,
  userEmail,
  owner,
  pond,
  latest,
  lastRead,
  members,
  schedule,
  thresholds,
  edit,
  pushMessage,
  pushBusy,
  busy,
  message,
  onToggleTheme,
  onUpdateDisplayName,
  onSendPasswordReset,
  onChangeMemberRole,
  onRemoveMember,
  onEnablePush,
  onTestPush,
  onSaveSchedule,
  onChangeEdit,
  onResetDefaults,
  onSaveThresholds,
  onLogout,
}: {
  theme: AppTheme;
  themeMode: ThemeMode;
  currentUid: string;
  userDisplayName: string;
  userEmail: string;
  owner: boolean;
  pond: Pond | undefined;
  latest: Latest | null;
  lastRead: number | null;
  members: PondMember[];
  schedule: FeedingSchedule;
  thresholds: Thresholds | null;
  edit: Record<string, string>;
  pushMessage: string;
  pushBusy: boolean;
  busy: boolean;
  message: string;
  onToggleTheme: () => void;
  onUpdateDisplayName: (nextName: string) => void;
  onSendPasswordReset: () => void;
  onChangeMemberRole: (memberUid: string, nextRole: 'owner' | 'viewer') => void;
  onRemoveMember: (memberUid: string) => void;
  onEnablePush: () => void;
  onTestPush: () => void;
  onSaveSchedule: (next: { enabled: boolean; times: string[] }) => void;
  onChangeEdit: (key: string, val: string) => void;
  onResetDefaults: () => void;
  onSaveThresholds: () => void;
  onLogout: () => void;
}) {
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(userDisplayName);
  const [showMembers, setShowMembers] = useState(true);
  const [thExpanded, setThExpanded] = useState(true);
  const [newTime, setNewTime] = useState('');

  const validationError = thresholds ? validateEdit(edit) : null;
  const initials = (userDisplayName || userEmail || 'SP')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('') || 'SP';

  const saveProfileName = () => {
    const cleaned = nameDraft.trim();
    if (cleaned.length < 2) {
      Alert.alert('Tên chưa hợp lệ', 'Vui lòng nhập họ và tên tối thiểu 2 ký tự.');
      return;
    }
    onUpdateDisplayName(cleaned);
    setEditingName(false);
  };

  const confirmRoleChange = (m: PondMember) => {
    const nextRole: 'owner' | 'viewer' = m.role === 'owner' ? 'viewer' : 'owner';
    const targetName = m.displayName || m.email || m.uid;
    const msg = `Chuyển quyền của ${targetName} thành ${nextRole === 'owner' ? 'Chủ ao' : 'Người xem'}?`;
    if (Platform.OS === 'web') {
      if (globalThis.confirm(msg)) onChangeMemberRole(m.uid, nextRole);
      return;
    }
    Alert.alert('Phân quyền thành viên', msg, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xác nhận', onPress: () => onChangeMemberRole(m.uid, nextRole) },
    ]);
  };

  const confirmRemoveMember = (m: PondMember) => {
    const targetName = m.displayName || m.email || m.uid;
    const msg = `Gỡ ${targetName} khỏi danh sách truy cập ao này?`;
    if (Platform.OS === 'web') {
      if (globalThis.confirm(msg)) onRemoveMember(m.uid);
      return;
    }
    Alert.alert('Gỡ thành viên', msg, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Gỡ bỏ', style: 'destructive', onPress: () => onRemoveMember(m.uid) },
    ]);
  };

  const addScheduleTime = () => {
    const clean = newTime.trim();
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clean)) {
      Alert.alert('Định dạng giờ chưa đúng', 'Hãy nhập giờ theo dạng HH:mm (ví dụ 07:00 hoặc 17:30).');
      return;
    }
    if (schedule.times.includes(clean)) return;
    onSaveSchedule({ enabled: schedule.enabled, times: [...schedule.times, clean].sort() });
    setNewTime('');
  };

  const confirmLogout = () => {
    if (Platform.OS === 'web') {
      if (globalThis.confirm('Đăng xuất khỏi SmartPond?')) onLogout();
      return;
    }
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi tài khoản này?', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: onLogout },
    ]);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.ink }]}>Cài đặt</Text>
        <Pill label={owner ? 'Chủ ao' : 'Người xem'} bg={owner ? theme.accentSoft : theme.warnBg} fg={owner ? theme.accent : theme.warn} />
      </View>

      {message ? (
        <View style={[styles.msgBox, { backgroundColor: theme.accentSoft, borderColor: theme.accentBorder }]}>
          <Text style={[styles.msgTxt, { color: theme.accent }]}>{message}</Text>
        </View>
      ) : null}

      {/* SECTION 0: PROFILE */}
      <Text style={[styles.groupLabel, { color: theme.muted }]}>HỒ SƠ CÁ NHÂN</Text>
      <Card theme={theme} style={{ gap: 12 }}>
        <View style={styles.profileHead}>
          <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
            <Text style={styles.avatarTxt}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: theme.ink }]} numberOfLines={1}>
              {userDisplayName || 'Người dùng SmartPond'}
            </Text>
            <Text style={[styles.sub, { color: theme.muted }]} numberOfLines={1}>
              {userEmail}
            </Text>
          </View>
          <Pill label={owner ? 'Chủ ao' : 'Người xem'} bg={owner ? theme.accentSoft : theme.warnBg} fg={owner ? theme.accent : theme.warn} />
        </View>

        {editingName ? (
          <View style={styles.addTimeRow}>
            <TextInput
              style={[styles.timeInput, { backgroundColor: theme.input, borderColor: theme.border, color: theme.ink }]}
              placeholder="Nhập họ và tên"
              placeholderTextColor={theme.muted}
              value={nameDraft}
              onChangeText={setNameDraft}
            />
            <ActionButton theme={theme} title="Lưu" compact disabled={busy} onPress={saveProfileName} />
            <ActionButton theme={theme} title="Hủy" variant="outline" compact onPress={() => setEditingName(false)} />
          </View>
        ) : (
          <View style={styles.pushBtnRow}>
            <View style={{ flex: 1 }}>
              <ActionButton
                theme={theme}
                title="Đổi tên hiển thị"
                icon="create-outline"
                variant="outline"
                compact
                disabled={busy}
                onPress={() => {
                  setNameDraft(userDisplayName);
                  setEditingName(true);
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                theme={theme}
                title="Đổi mật khẩu"
                icon="key-outline"
                variant="outline"
                compact
                disabled={busy}
                onPress={onSendPasswordReset}
              />
            </View>
          </View>
        )}
      </Card>

      {/* SECTION 1: PUSH NOTIFICATIONS (PROMINENT) */}
      <Text style={[styles.groupLabel, { color: theme.muted }]}>THÔNG BÁO &amp; KẾT NỐI</Text>
      <View style={[styles.pushCard, { backgroundColor: theme.accentTint, borderColor: theme.accentBorder }]}>
        <View style={styles.pushHead}>
          <View style={[styles.pushIco, { backgroundColor: theme.accentSoft }]}>
            <Ionicons name="notifications-outline" size={20} color={theme.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.ink }]}>Thông báo đẩy (Push FCM V1)</Text>
            <Text style={[styles.sub, { color: theme.muted }]}>{pushMessage}</Text>
          </View>
        </View>
        <View style={styles.pushBtnRow}>
          <View style={{ flex: 1.2 }}>
            <ActionButton
              theme={theme}
              title={pushBusy ? 'Đang xử lý...' : 'Bật / Đăng ký lại'}
              icon="notifications-circle-outline"
              disabled={pushBusy}
              compact
              onPress={onEnablePush}
            />
          </View>
          <View style={{ flex: 1 }}>
            <ActionButton
              theme={theme}
              title="Thử thông báo"
              icon="paper-plane-outline"
              variant="outline"
              disabled={pushBusy}
              compact
              onPress={onTestPush}
            />
          </View>
        </View>
      </View>

      {/* SECTION 2: POND, DEVICE, MEMBERS & THEME */}
      <Text style={[styles.groupLabel, { color: theme.muted }]}>AO NUÔI &amp; THIẾT BỊ</Text>
      <Card theme={theme} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.ink }]}>
              {pond?.info?.name || pond?.pondId || 'Ao nuôi'} · {pond?.info?.location || '--'}
            </Text>
            <Text style={[styles.sub, { color: theme.muted }]}>
              {userEmail} · {owner ? 'Chủ ao' : 'Người xem'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setShowMembers(v => !v)} hitSlop={8}>
            <Pill label={`${members.length || 1} thành viên ${showMembers ? '▴' : '▾'}`} bg={theme.accentSoft} fg={theme.accent} />
          </TouchableOpacity>
        </View>

        {showMembers ? (
          <View style={[styles.membersBox, { backgroundColor: theme.input, borderColor: theme.border }]}>
            {members.length ? (
              members.map(m => {
                const isSelf = m.uid === currentUid;
                const isOwnerRole = m.role === 'owner';
                return (
                  <View key={m.uid} style={[styles.memberRow, { borderBottomColor: theme.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.memberName, { color: theme.ink }]} numberOfLines={1}>
                        {m.displayName || m.email || m.uid}
                        {isSelf ? ' (Bạn)' : ''}
                      </Text>
                      {m.displayName && m.email ? (
                        <Text style={[styles.memberEmail, { color: theme.muted }]} numberOfLines={1}>
                          {m.email}
                        </Text>
                      ) : null}
                    </View>

                    <View style={styles.memberActions}>
                      <Pill
                        label={isOwnerRole ? 'Chủ ao' : 'Người xem'}
                        bg={isOwnerRole ? theme.accentSoft : theme.warnBg}
                        fg={isOwnerRole ? theme.accent : theme.warn}
                      />
                      {owner && !isSelf ? (
                        <>
                          <TouchableOpacity
                            disabled={busy}
                            onPress={() => confirmRoleChange(m)}
                            style={[styles.roleToggleBtn, { borderColor: theme.accentBorder, backgroundColor: theme.surface }]}
                            hitSlop={6}
                          >
                            <Ionicons name="swap-horizontal-outline" size={14} color={theme.accent} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            disabled={busy}
                            onPress={() => confirmRemoveMember(m)}
                            style={[styles.roleToggleBtn, { borderColor: theme.dangerBorder, backgroundColor: theme.dangerBg }]}
                            hitSlop={6}
                          >
                            <Ionicons name="trash-outline" size={14} color={theme.danger} />
                          </TouchableOpacity>
                        </>
                      ) : null}
                    </View>
                  </View>
                );
              })
            ) : (
              <Text style={[styles.sub, { color: theme.muted }]}>Chưa tải được danh sách thành viên.</Text>
            )}
          </View>
        ) : null}

        <View style={[styles.infoBar, { backgroundColor: theme.input }]}>
          <Text style={[styles.infoBarTxt, { color: theme.muted }]}>
            ESP32 FW {pond?.info?.firmware || '--'} · RSSI {latest?.rssi ?? '--'} dBm
          </Text>
          <Text style={[styles.infoBarTxt, { color: theme.muted }]}>
            API: {lastRead ? new Date(lastRead).toLocaleTimeString('vi-VN') : '--'}
          </Text>
        </View>

        <View style={[styles.rowBetween, { paddingTop: 6, borderTopWidth: 1, borderTopColor: theme.border }]}>
          <Text style={[styles.switchLabel, { color: theme.ink }]}>Chế độ tối (Dark Mode)</Text>
          <Switch
            value={themeMode === 'dark'}
            onValueChange={onToggleTheme}
            trackColor={{ false: theme.borderStrong, true: theme.accent }}
            thumbColor="#FFFFFF"
          />
        </View>
      </Card>

      {/* SECTION 3: AUTOMATION & THRESHOLDS */}
      <Text style={[styles.groupLabel, { color: theme.muted }]}>TỰ ĐỘNG HÓA &amp; NGƯỠNG</Text>
      <Card theme={theme} style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: theme.ink }]}>Lập lịch cho ăn tự động</Text>
            <Text style={[styles.sub, { color: theme.muted }]}>
              {owner ? 'Lưu các khung giờ cho ăn (HH:mm)' : 'Chỉ xem'}
            </Text>
          </View>
          <Switch
            disabled={!owner || busy}
            value={schedule.enabled}
            onValueChange={enabled => onSaveSchedule({ enabled, times: schedule.times })}
            trackColor={{ false: theme.borderStrong, true: theme.accent }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={styles.timeChips}>
          {schedule.times.map(t => (
            <TouchableOpacity
              key={t}
              disabled={!owner || busy}
              onPress={() => onSaveSchedule({ enabled: schedule.enabled, times: schedule.times.filter(x => x !== t) })}
              style={[styles.timeChip, { backgroundColor: theme.accentSoft }]}
            >
              <Text style={[styles.timeChipTxt, { color: theme.accent }]}>
                {t} {owner ? '×' : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {owner ? (
          <View style={styles.addTimeRow}>
            <TextInput
              style={[styles.timeInput, { backgroundColor: theme.input, borderColor: theme.border, color: theme.ink }]}
              placeholder="Thêm giờ (vd 18:30)"
              placeholderTextColor={theme.muted}
              value={newTime}
              onChangeText={setNewTime}
              maxLength={5}
            />
            <ActionButton theme={theme} title="+ Thêm" variant="outline" compact disabled={busy || !newTime.trim()} onPress={addScheduleTime} />
          </View>
        ) : null}
      </Card>

      {/* Collapsible 9-Threshold Accordion */}
      <Card theme={theme} style={{ gap: 10 }}>
        <TouchableOpacity onPress={() => setThExpanded(v => !v)} style={styles.rowBetween}>
          <View>
            <Text style={[styles.cardTitle, { color: theme.ink }]}>Ngưỡng cảnh báo (9 thông số)</Text>
            <Text style={[styles.sub, { color: theme.muted }]}>
              {owner ? 'Bấm để thu gọn / mở rộng' : 'Chế độ chỉ xem'}
            </Text>
          </View>
          <Pill label={thExpanded ? 'Thu gọn ▴' : 'Mở rộng ▾'} bg={theme.accentSoft} fg={theme.accent} />
        </TouchableOpacity>

        {thExpanded ? (
          thresholds ? (
            <View style={{ gap: 10 }}>
              {PAIR_FIELDS.map(pair => (
                <View key={pair.group} style={{ gap: 5 }}>
                  <Text style={[styles.fieldGroup, { color: theme.ink }]}>{pair.group}</Text>
                  <View style={styles.pairRow}>
                    {[pair.left, pair.right].map(item => (
                      <View key={item.key} style={[styles.pairBox, { backgroundColor: theme.input, borderColor: theme.border }]}>
                        <Text style={[styles.pairLbl, { color: theme.muted }]}>{item.label}</Text>
                        <TextInput
                          style={[styles.pairInput, { color: theme.ink }]}
                          editable={owner && !busy}
                          keyboardType="decimal-pad"
                          value={edit[item.key] || ''}
                          onChangeText={val => onChangeEdit(item.key, val)}
                        />
                      </View>
                    ))}
                  </View>
                </View>
              ))}

              <View style={{ gap: 5 }}>
                <Text style={[styles.fieldGroup, { color: theme.ink }]}>Độ đục tối đa (NTU)</Text>
                <View style={[styles.pairBox, { backgroundColor: theme.input, borderColor: theme.border }]}>
                  <Text style={[styles.pairLbl, { color: theme.muted }]}>Tối đa</Text>
                  <TextInput
                    style={[styles.pairInput, { color: theme.ink }]}
                    editable={owner && !busy}
                    keyboardType="decimal-pad"
                    value={edit.turbMax || ''}
                    onChangeText={val => onChangeEdit('turbMax', val)}
                  />
                </View>
              </View>

              <View style={styles.rowBetween}>
                <Text style={[styles.validTxt, { color: validationError ? theme.danger : theme.safe }]}>
                  {validationError ? `⚠ ${validationError}` : '✓ Hợp lệ (đạt chuẩn hysteresis)'}
                </Text>
                {owner ? (
                  <TouchableOpacity onPress={onResetDefaults} hitSlop={8}>
                    <Text style={[styles.resetTxt, { color: theme.accent }]}>Mặc định ↺</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {owner ? (
                <ActionButton
                  theme={theme}
                  title={busy ? 'Đang lưu...' : 'Lưu cấu hình ngưỡng'}
                  icon="save-outline"
                  disabled={busy || Boolean(validationError)}
                  onPress={onSaveThresholds}
                />
              ) : null}
            </View>
          ) : (
            <Text style={[styles.sub, { color: theme.muted }]}>
              Chưa có ngưỡng từ thiết bị. (Mặc định: {DEFAULT_THRESHOLDS.tempMin}–{DEFAULT_THRESHOLDS.tempMax}°C)
            </Text>
          )
        ) : null}
      </Card>

      {/* Safe Bottom Logout */}
      <ActionButton
        theme={theme}
        title="Đăng xuất khỏi tài khoản"
        icon="log-out-outline"
        variant="danger"
        disabled={pushBusy}
        onPress={confirmLogout}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 11.5, marginTop: 2, lineHeight: 16 },
  groupLabel: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8, marginTop: 4, paddingLeft: 4 },
  msgBox: { borderRadius: 12, borderWidth: 1, padding: 11 },
  msgTxt: { fontSize: 12, fontWeight: '600' },
  pushCard: { borderRadius: 20, borderWidth: 1.5, padding: 15, gap: 12 },
  pushHead: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  pushIco: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  pushBtnRow: { flexDirection: 'row', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '800' },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  avatar: { width: 44, height: 44, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  profileName: { fontSize: 15, fontWeight: '800' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  membersBox: { borderRadius: 12, borderWidth: 1, padding: 10, gap: 8 },
  memberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 4 },
  memberName: { fontSize: 12.5, fontWeight: '700' },
  memberEmail: { fontSize: 10.5, marginTop: 1 },
  memberActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  roleToggleBtn: { width: 30, height: 30, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  infoBar: { flexDirection: 'row', justifyContent: 'space-between', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  infoBarTxt: { fontSize: 10.5, fontWeight: '600' },
  switchLabel: { fontSize: 12.5, fontWeight: '700' },
  timeChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  timeChip: { minHeight: 36, paddingHorizontal: 12, borderRadius: 10, justifyContent: 'center' },
  timeChipTxt: { fontSize: 12, fontWeight: '700' },
  addTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeInput: { flex: 1, minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, fontSize: 12.5 },
  fieldGroup: { fontSize: 11.5, fontWeight: '700' },
  pairRow: { flexDirection: 'row', gap: 8 },
  pairBox: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, minHeight: 42 },
  pairLbl: { fontSize: 10.5, fontWeight: '600' },
  pairInput: { fontSize: 13, fontWeight: '800', textAlign: 'right', minWidth: 48, paddingVertical: 6 },
  validTxt: { flex: 1, fontSize: 11, fontWeight: '700' },
  resetTxt: { fontSize: 11.5, fontWeight: '800' },
});
