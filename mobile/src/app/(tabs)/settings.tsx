import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { useRouter } from 'expo-router';
import {
  BellRing,
  ChevronRight,
  Cloud,
  Database,
  History,
  Moon,
  RefreshCw,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react-native';
import {
  formatNotificationText,
  SOUND_OPTIONS,
  type SoundKey,
} from '../../constants/soundCatalog';
import { useThemePalette } from '../../hooks/useThemePalette';
import { previewSound, stopPreviewSound } from '../../services/audioPreview';
import { sendTestNotificationIn3Seconds } from '../../services/notifications';
import { checkAndApplyOtaUpdate, getOtaInfo } from '../../services/ota';
import { useAppStore } from '../../store/useAppStore';

export default function SettingsScreen() {
  const palette = useThemePalette();
  const router = useRouter();

  const settings = useAppStore((s) => s.settings);
  const subjects = useAppStore((s) => s.subjects);
  const focusSessions = useAppStore((s) => s.focusSessions);
  const pendingSyncCount = useAppStore((s) => s.pendingSyncCount);
  const apiUrl = useAppStore((s) => s.apiUrl);
  const apiKey = useAppStore((s) => s.apiKey);
  const lastSyncedAt = useAppStore((s) => s.lastSyncedAt);
  const isSyncing = useAppStore((s) => s.isSyncing);
  const lastSyncMessage = useAppStore((s) => s.lastSyncMessage);

  const updateSettings = useAppStore((s) => s.updateSettings);
  const saveSyncCredentials = useAppStore((s) => s.saveSyncCredentials);
  const syncNow = useAppStore((s) => s.syncNow);
  const seedSampleData = useAppStore((s) => s.seedSampleData);
  const clearSampleDataAction = useAppStore((s) => s.clearSampleDataAction);

  const [isOnline, setIsOnline] = useState(true);
  const [notifTitleDraft, setNotifTitleDraft] = useState(settings.customNotifTitle);
  const [notifBodyDraft, setNotifBodyDraft] = useState(settings.customNotifBody);
  const [apiUrlDraft, setApiUrlDraft] = useState(apiUrl);
  const [apiKeyDraft, setApiKeyDraft] = useState(apiKey);
  const [otaMessage, setOtaMessage] = useState<string | null>(null);
  const [otaChecking, setOtaChecking] = useState(false);
  const [testNoticeStatus, setTestNoticeStatus] = useState<string | null>(null);

  useEffect(() => {
    setNotifTitleDraft(settings.customNotifTitle);
    setNotifBodyDraft(settings.customNotifBody);
  }, [settings.customNotifTitle, settings.customNotifBody]);

  useEffect(() => {
    setApiUrlDraft(apiUrl);
    setApiKeyDraft(apiKey);
  }, [apiUrl, apiKey]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setIsOnline(Boolean(state.isConnected ?? true));
    });
    return () => {
      unsub();
      stopPreviewSound();
    };
  }, []);

  const otaInfo = useMemo(() => getOtaInfo(), []);

  const previewNotif = useMemo(() => {
    const subjName = subjects[0]?.name ?? 'Coding';
    return {
      title: formatNotificationText(notifTitleDraft, {
        durationMinutes: settings.defaultFocusMin,
        subjectName: subjName,
      }),
      body: formatNotificationText(notifBodyDraft, {
        durationMinutes: settings.defaultFocusMin,
        subjectName: subjName,
      }),
    };
  }, [notifTitleDraft, notifBodyDraft, settings.defaultFocusMin, subjects]);

  const handleSaveNotifTemplates = async () => {
    await updateSettings({
      customNotifTitle: notifTitleDraft.trim() || 'Focus Session Complete!',
      customNotifBody:
        notifBodyDraft.trim() || 'Great work! Time to take a short break.',
    });
  };

  const handleSendTestNotification = async () => {
    await handleSaveNotifTemplates();
    const res = await sendTestNotificationIn3Seconds({
      soundKey: settings.soundKey,
      vibrationEnabled: settings.vibrationEnabled,
      titleTemplate: notifTitleDraft,
      bodyTemplate: notifBodyDraft,
      durationMinutes: settings.defaultFocusMin,
      subjectName: subjects[0]?.name ?? 'Core Study',
    });
    if (res.ok) {
      setTestNoticeStatus('Scheduled! Check your notification tray in 3 seconds.');
    } else {
      setTestNoticeStatus(res.error ?? 'Failed to schedule notification.');
    }
  };

  const handleSyncPress = async () => {
    await saveSyncCredentials(apiUrlDraft, apiKeyDraft);
    await syncNow();
  };

  const handleCheckOta = async () => {
    setOtaChecking(true);
    setOtaMessage(null);
    const res = await checkAndApplyOtaUpdate();
    setOtaChecking(false);
    setOtaMessage(res.message);
  };

  const stepFocusPref = (
    field: 'defaultFocusMin' | 'shortBreakMin' | 'longBreakMin' | 'dailyGoalMin',
    delta: number,
    min: number,
    max: number
  ) => {
    const next = Math.max(min, Math.min(max, settings[field] + delta));
    void updateSettings({ [field]: next });
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: palette.canvas }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.pageTitle, { color: palette.textPrimary }]}>
          Settings & Studio
        </Text>

        {/* Appearance / Theme */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
            Appearance
          </Text>
          <View
            style={[
              styles.segmentRow,
              {
                backgroundColor: palette.cardElevated,
                borderColor: palette.border,
              },
            ]}
          >
            {(['light', 'dark', 'system'] as const).map((mode) => {
              const active = settings.themeMode === mode;
              return (
                <Pressable
                  key={mode}
                  onPress={() => void updateSettings({ themeMode: mode })}
                  style={[
                    styles.segmentBtn,
                    active && { backgroundColor: palette.accent },
                  ]}
                >
                  {mode === 'light' ? (
                    <Sun
                      size={14}
                      color={active ? '#FFFFFF' : palette.textSecondary}
                    />
                  ) : mode === 'dark' ? (
                    <Moon
                      size={14}
                      color={active ? '#FFFFFF' : palette.textSecondary}
                    />
                  ) : (
                    <Smartphone
                      size={14}
                      color={active ? '#FFFFFF' : palette.textSecondary}
                    />
                  )}
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: active ? '#FFFFFF' : palette.textSecondary,
                      textTransform: 'capitalize',
                    }}
                  >
                    {mode}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Focus Preferences */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
            Focus Preferences
          </Text>

          {[
            {
              label: 'Default Focus',
              field: 'defaultFocusMin' as const,
              step: 5,
              min: 5,
              max: 240,
            },
            {
              label: 'Short Break',
              field: 'shortBreakMin' as const,
              step: 1,
              min: 1,
              max: 30,
            },
            {
              label: 'Long Break',
              field: 'longBreakMin' as const,
              step: 5,
              min: 5,
              max: 60,
            },
            {
              label: 'Daily Study Goal',
              field: 'dailyGoalMin' as const,
              step: 15,
              min: 15,
              max: 720,
            },
          ].map((row) => (
            <View
              key={row.field}
              style={[styles.prefRow, { borderColor: palette.borderSubtle }]}
            >
              <Text style={[styles.prefLabel, { color: palette.textPrimary }]}>
                {row.label}
              </Text>
              <View style={styles.stepperGroup}>
                <Pressable
                  onPress={() =>
                    stepFocusPref(row.field, -row.step, row.min, row.max)
                  }
                  style={[
                    styles.stepBtn,
                    {
                      backgroundColor: palette.cardElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
                    -
                  </Text>
                </Pressable>
                <Text
                  style={[
                    styles.prefValue,
                    { color: palette.textPrimary },
                  ]}
                >
                  {settings[row.field]}m
                </Text>
                <Pressable
                  onPress={() =>
                    stepFocusPref(row.field, row.step, row.min, row.max)
                  }
                  style={[
                    styles.stepBtn,
                    {
                      backgroundColor: palette.cardElevated,
                      borderColor: palette.border,
                    },
                  ]}
                >
                  <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
                    +
                  </Text>
                </Pressable>
              </View>
            </View>
          ))}

          <View style={[styles.prefRow, { borderColor: 'transparent', paddingBottom: 0 }]}>
            <Text style={[styles.prefLabel, { color: palette.textPrimary }]}>
              Auto-start Breaks
            </Text>
            <Switch
              value={settings.autoStartBreak}
              onValueChange={(val) => void updateSettings({ autoStartBreak: val })}
              trackColor={{ false: palette.border, true: palette.accent }}
            />
          </View>
        </View>

        {/* Custom Notification Studio */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.titleIconRow}>
            <BellRing size={18} color={palette.accent} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary, marginBottom: 0 }]}>
              Custom Notification Studio
            </Text>
          </View>
          <Text style={[styles.helperText, { color: palette.textMuted }]}>
            Bundled native .wav sounds & Android notification channels
          </Text>

          <View style={{ gap: 8, marginTop: 12 }}>
            {SOUND_OPTIONS.map((sound) => {
              const selected = settings.soundKey === sound.key;
              return (
                <Pressable
                  key={sound.key}
                  onPress={() => void updateSettings({ soundKey: sound.key })}
                  style={[
                    styles.soundRow,
                    {
                      backgroundColor: selected
                        ? palette.accentSoft
                        : palette.cardElevated,
                      borderColor: selected ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: '700',
                        color: selected
                          ? palette.accentText
                          : palette.textPrimary,
                      }}
                    >
                      {sound.label}
                    </Text>
                    <Text style={{ fontSize: 11, color: palette.textMuted }}>
                      {sound.description} • {sound.fileName}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => void previewSound(sound.key as SoundKey)}
                    style={[
                      styles.previewBtn,
                      {
                        backgroundColor: palette.card,
                        borderColor: palette.border,
                      },
                    ]}
                  >
                    <Volume2 size={14} color={palette.accent} />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: palette.accent,
                      }}
                    >
                      Preview
                    </Text>
                  </Pressable>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            Notification Title
          </Text>
          <TextInput
            value={notifTitleDraft}
            onChangeText={setNotifTitleDraft}
            onBlur={() => void handleSaveNotifTemplates()}
            placeholder="Focus Session Complete!"
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: palette.canvas,
                borderColor: palette.border,
                color: palette.textPrimary,
              },
            ]}
          />

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            Notification Body (supports {'{duration}'} & {'{subject}'})
          </Text>
          <TextInput
            value={notifBodyDraft}
            onChangeText={setNotifBodyDraft}
            onBlur={() => void handleSaveNotifTemplates()}
            multiline
            numberOfLines={2}
            placeholder="Great work! Finished {duration} of {subject}."
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: palette.canvas,
                borderColor: palette.border,
                color: palette.textPrimary,
                minHeight: 62,
                textAlignVertical: 'top',
              },
            ]}
          />

          <View
            style={[
              styles.previewBox,
              {
                backgroundColor: palette.cardElevated,
                borderColor: palette.border,
              },
            ]}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: palette.textMuted }}>
              LIVE PREVIEW
            </Text>
            <Text
              style={{
                fontSize: 13,
                fontWeight: '700',
                color: palette.textPrimary,
                marginTop: 2,
              }}
            >
              {previewNotif.title}
            </Text>
            <Text style={{ fontSize: 12, color: palette.textSecondary }}>
              {previewNotif.body}
            </Text>
          </View>

          <View style={[styles.prefRow, { borderColor: 'transparent', marginTop: 6 }]}>
            <Text style={[styles.prefLabel, { color: palette.textPrimary }]}>
              Vibration Enabled
            </Text>
            <Switch
              value={settings.vibrationEnabled}
              onValueChange={(val) =>
                void updateSettings({ vibrationEnabled: val })
              }
              trackColor={{ false: palette.border, true: palette.accent }}
            />
          </View>

          <Pressable
            onPress={() => void handleSendTestNotification()}
            style={[styles.primaryBtn, { backgroundColor: palette.accent }]}
          >
            <BellRing size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>
              Send Test Notification (in 3s)
            </Text>
          </Pressable>

          {testNoticeStatus && (
            <Text
              style={{
                fontSize: 12,
                color: palette.accentText,
                fontWeight: '600',
                marginTop: 8,
              }}
            >
              {testNoticeStatus}
            </Text>
          )}
        </View>

        {/* Session History & Manual Entry */}
        <Pressable
          onPress={() => router.push('/modals/session-history')}
          style={[
            styles.navCard,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.titleIconRow}>
            <History size={18} color={palette.accent} />
            <View>
              <Text style={{ fontSize: 15, fontWeight: '700', color: palette.textPrimary }}>
                Session History & Manual Entry
              </Text>
              <Text style={{ fontSize: 12, color: palette.textMuted }}>
                {focusSessions.length} logged study sessions • Edit or log offline
              </Text>
            </View>
          </View>
          <ChevronRight size={20} color={palette.textMuted} />
        </Pressable>

        {/* Cloud Sync (Neon PostgreSQL) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.syncHeader}>
            <View style={styles.titleIconRow}>
              <Cloud size={18} color={palette.accent} />
              <Text
                style={[
                  styles.sectionTitle,
                  { color: palette.textPrimary, marginBottom: 0 },
                ]}
              >
                Cloud Sync (Neon PostgreSQL)
              </Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: isOnline
                    ? palette.successSoft
                    : palette.dangerSoft,
                },
              ]}
            >
              {isOnline ? (
                <Wifi size={12} color={palette.success} />
              ) : (
                <WifiOff size={12} color={palette.danger} />
              )}
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: isOnline ? palette.success : palette.danger,
                }}
              >
                {isOnline ? 'Online' : 'Offline'}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              Auto-syncs automatically on changes, launch & reconnect
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              Pending unsynced:{' '}
              <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
                {pendingSyncCount}
              </Text>
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              Last sync:{' '}
              <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
                {lastSyncedAt
                  ? new Date(lastSyncedAt).toLocaleString()
                  : 'Never'}
              </Text>
            </Text>
          </View>

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            Sync API Base URL
          </Text>
          <TextInput
            value={apiUrlDraft}
            onChangeText={setApiUrlDraft}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="https://your-api.vercel.app"
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: palette.canvas,
                borderColor: palette.border,
                color: palette.textPrimary,
              },
            ]}
          />

          <Text style={[styles.fieldLabel, { color: palette.textSecondary }]}>
            Secret API Key (x-api-key)
          </Text>
          <TextInput
            value={apiKeyDraft}
            onChangeText={setApiKeyDraft}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            placeholder="SYNC_API_KEY"
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: palette.canvas,
                borderColor: palette.border,
                color: palette.textPrimary,
              },
            ]}
          />

          <Pressable
            onPress={() => void handleSyncPress()}
            disabled={isSyncing}
            style={[
              styles.primaryBtn,
              { backgroundColor: palette.accent, marginTop: 12 },
            ]}
          >
            {isSyncing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <RefreshCw size={16} color="#FFFFFF" />
            )}
            <Text style={styles.primaryBtnText}>
              {isSyncing ? 'Syncing...' : 'Sync Now'}
            </Text>
          </Pressable>

          {lastSyncMessage && (
            <Text
              style={{
                fontSize: 12,
                color: palette.textSecondary,
                fontWeight: '600',
                marginTop: 8,
              }}
            >
              {lastSyncMessage}
            </Text>
          )}
        </View>

        {/* App Updates (OTA) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.titleIconRow}>
            <Sparkles size={18} color={palette.accent} />
            <Text
              style={[
                styles.sectionTitle,
                { color: palette.textPrimary, marginBottom: 0 },
              ]}
            >
              App Updates (OTA)
            </Text>
          </View>

          <View style={styles.otaGrid}>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              App Version:{' '}
              <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
                {otaInfo.appVersion}
              </Text>
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              Runtime:{' '}
              <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
                {otaInfo.runtimeVersion}
              </Text>
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              Channel:{' '}
              <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
                {otaInfo.channel}
              </Text>
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              Update ID:{' '}
              <Text style={{ fontWeight: '700', color: palette.textPrimary }}>
                {otaInfo.updateId}
              </Text>
            </Text>
          </View>

          <Pressable
            onPress={() => void handleCheckOta()}
            disabled={otaChecking}
            style={[
              styles.outlineBtn,
              {
                borderColor: palette.accent,
                backgroundColor: palette.accentSoft,
              },
            ]}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: palette.accentText }}>
              {otaChecking ? 'Checking...' : 'Check for OTA Update'}
            </Text>
          </Pressable>

          {otaMessage && (
            <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 8 }}>
              {otaMessage}
            </Text>
          )}
        </View>

        {/* Developer Utility */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.titleIconRow}>
            <Database size={18} color={palette.accent} />
            <Text
              style={[
                styles.sectionTitle,
                { color: palette.textPrimary, marginBottom: 0 },
              ]}
            >
              Developer Utility
            </Text>
          </View>
          <Text style={[styles.helperText, { color: palette.textMuted }]}>
            Populate 90 days of sample focus sessions to verify Daily, Weekly,
            Monthly & Yearly charts immediately.
          </Text>

          <View style={styles.devBtnRow}>
            <Pressable
              onPress={async () => {
                await seedSampleData();
                Alert.alert(
                  'Sample Data Seeded',
                  '90 days of study sessions and tasks have been added.'
                );
              }}
              style={[
                styles.outlineBtn,
                {
                  flex: 1,
                  borderColor: palette.accent,
                  backgroundColor: palette.accentSoft,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: palette.accentText,
                }}
              >
                Seed Sample 90-Day Study Data
              </Text>
            </Pressable>

            <Pressable
              onPress={async () => {
                await clearSampleDataAction();
                Alert.alert(
                  'Sample Data Cleared',
                  'Only seeded sample rows were removed.'
                );
              }}
              style={[
                styles.outlineBtn,
                {
                  borderColor: palette.danger,
                  backgroundColor: palette.dangerSoft,
                  paddingHorizontal: 14,
                },
              ]}
            >
              <Trash2 size={15} color={palette.danger} />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: palette.danger,
                }}
              >
                Clear Sample Data
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 36,
    gap: 14,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  titleIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  helperText: {
    fontSize: 12,
    marginTop: 4,
  },
  segmentRow: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 9,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  prefLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  stepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefValue: {
    fontSize: 14,
    fontWeight: '700',
    minWidth: 42,
    textAlign: 'center',
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
  },
  previewBox: {
    marginTop: 10,
    borderRadius: 11,
    borderWidth: 1,
    padding: 10,
    gap: 2,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 13,
    marginTop: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  navCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  syncHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metaRow: {
    gap: 4,
    marginBottom: 4,
  },
  otaGrid: {
    marginTop: 10,
    marginBottom: 12,
    gap: 5,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  devBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
});
