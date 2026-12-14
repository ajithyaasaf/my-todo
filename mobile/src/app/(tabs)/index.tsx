import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  EyeOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react-native';
import { ContextPickerModal } from '../../components/focus/ContextPickerModal';
import { CustomDurationModal } from '../../components/focus/CustomDurationModal';
import { FocusProgressRing } from '../../components/focus/FocusProgressRing';
import { useThemePalette } from '../../hooks/useThemePalette';
import { useAppStore } from '../../store/useAppStore';
import { formatMinutesLabel, toLocalDateKey } from '../../utils/time';

const PRESET_MINUTES = [15, 25, 45, 60, 90] as const;

export default function FocusScreen() {
  const palette = useThemePalette();
  const [contextModalVisible, setContextModalVisible] = useState(false);
  const [customModalVisible, setCustomModalVisible] = useState(false);

  const subjects = useAppStore((s) => s.subjects);
  const tasks = useAppStore((s) => s.tasks);
  const focusSessions = useAppStore((s) => s.focusSessions);
  const settings = useAppStore((s) => s.settings);
  const timerMode = useAppStore((s) => s.timerMode);
  const selectedMinutes = useAppStore((s) => s.selectedMinutes);
  const selectedSubjectId = useAppStore((s) => s.selectedSubjectId);
  const selectedTaskId = useAppStore((s) => s.selectedTaskId);
  const activeTimer = useAppStore((s) => s.activeTimer);
  const timerSnapshot = useAppStore((s) => s.timerSnapshot);
  const zenMode = useAppStore((s) => s.zenMode);
  const completionNotice = useAppStore((s) => s.completionNotice);
  const notificationWarning = useAppStore((s) => s.notificationWarning);
  const requestOrOpenNotificationSettings = useAppStore(
    (s) => s.requestOrOpenNotificationSettings
  );

  const setTimerMode = useAppStore((s) => s.setTimerMode);
  const setSelectedMinutes = useAppStore((s) => s.setSelectedMinutes);
  const setSelectedSubjectId = useAppStore((s) => s.setSelectedSubjectId);
  const setSelectedTaskId = useAppStore((s) => s.setSelectedTaskId);
  const setZenMode = useAppStore((s) => s.setZenMode);
  const dismissCompletionNotice = useAppStore((s) => s.dismissCompletionNotice);

  const startFocus = useAppStore((s) => s.startFocus);
  const pauseFocus = useAppStore((s) => s.pauseFocus);
  const resumeFocus = useAppStore((s) => s.resumeFocus);
  const extendFocusMinutes = useAppStore((s) => s.extendFocusMinutes);
  const finishFocusEarly = useAppStore((s) => s.finishFocusEarly);
  const discardFocus = useAppStore((s) => s.discardFocus);
  const reconcileOnForeground = useAppStore((s) => s.reconcileOnForeground);

  useFocusEffect(
    useCallback(() => {
      void reconcileOnForeground();
    }, [reconcileOnForeground])
  );

  const activeSubject = useMemo(
    () =>
      subjects.find((s) => s.id === (activeTimer?.subjectId ?? selectedSubjectId)) ??
      subjects[0] ?? {
        id: 'fallback',
        name: 'Core Study',
        colorHex: palette.accent,
      },
    [subjects, activeTimer?.subjectId, selectedSubjectId, palette.accent]
  );

  const activeTask = useMemo(() => {
    const id = activeTimer ? activeTimer.taskId : selectedTaskId;
    if (!id) return null;
    return tasks.find((t) => t.id === id) ?? null;
  }, [tasks, activeTimer, selectedTaskId]);

  const todayMinutes = useMemo(() => {
    const todayKey = toLocalDateKey(Date.now());
    const totalSec = focusSessions
      .filter((s) => !s.deletedAt && toLocalDateKey(s.startedAt) === todayKey)
      .reduce((acc, s) => acc + s.actualSeconds, 0);
    return Math.round(totalSec / 60);
  }, [focusSessions]);

  const dailyGoalMin = settings.dailyGoalMin;
  const goalPct = Math.min(1, todayMinutes / Math.max(1, dailyGoalMin));

  const effectiveMode = activeTimer?.mode ?? timerMode;
  const isCustomSelected = !PRESET_MINUTES.includes(
    selectedMinutes as (typeof PRESET_MINUTES)[number]
  );

  const statusLabel = useMemo(() => {
    if (!activeTimer) {
      if (effectiveMode === 'stopwatch') return 'Stopwatch Ready';
      if (activeTask) {
        return `Session ${activeTask.completedSessions + 1} of ${activeTask.estimatedSessions} • ${selectedMinutes}m`;
      }
      return `${selectedMinutes}m Focus Session`;
    }
    if (activeTimer.status === 'paused') return 'Paused';
    if (activeTimer.mode === 'stopwatch') return 'Counting Up';
    const plannedMin = Math.round(activeTimer.plannedSeconds / 60);
    return activeTask
      ? `Session ${activeTask.completedSessions + 1} of ${activeTask.estimatedSessions} • ${plannedMin}m`
      : `Focusing • ${plannedMin}m`;
  }, [activeTimer, effectiveMode, activeTask, selectedMinutes]);

  const handleStart = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await startFocus();
  };

  const handlePauseResume = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (activeTimer?.status === 'running') {
      await pauseFocus();
    } else {
      await resumeFocus();
    }
  };

  const handleDiscard = () => {
    if (timerSnapshot.elapsedSeconds >= 15) {
      Alert.alert(
        'Discard Focus Session?',
        'This elapsed study time will not be saved.',
        [
          { text: 'Keep Focusing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => {
              void discardFocus();
            },
          },
        ]
      );
      return;
    }
    void discardFocus();
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[
        styles.safeArea,
        { backgroundColor: zenMode ? '#090D16' : palette.canvas },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!zenMode && (
          <View
            style={[
              styles.goalCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.goalHeaderRow}>
              <Text style={[styles.goalLabel, { color: palette.textSecondary }]}>
                Today’s Study Goal
              </Text>
              <Text style={[styles.goalValue, { color: palette.textPrimary }]}>
                {formatMinutesLabel(todayMinutes)} /{' '}
                {formatMinutesLabel(dailyGoalMin)}
              </Text>
            </View>
            <View
              style={[
                styles.goalTrack,
                { backgroundColor: palette.cardElevated },
              ]}
            >
              <View
                style={[
                  styles.goalFill,
                  {
                    width: `${Math.round(goalPct * 100)}%`,
                    backgroundColor:
                      goalPct >= 1 ? palette.success : palette.accent,
                  },
                ]}
              />
            </View>
          </View>
        )}

        {notificationWarning && !zenMode && (
          <Pressable
            onPress={() => void requestOrOpenNotificationSettings()}
            style={[
              styles.noticeBanner,
              {
                backgroundColor: palette.warningSoft,
                borderColor: palette.warning,
              },
            ]}
          >
            <View style={[styles.noticeLeft, { flex: 1 }]}>
              <AlertTriangle size={18} color={palette.warning} />
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: palette.textPrimary,
                  flex: 1,
                }}
              >
                {notificationWarning}
              </Text>
            </View>
          </Pressable>
        )}

        {completionNotice && !zenMode && (
          <Pressable
            onPress={dismissCompletionNotice}
            style={[
              styles.noticeBanner,
              {
                backgroundColor: palette.successSoft,
                borderColor: palette.success,
              },
            ]}
          >
            <View style={styles.noticeLeft}>
              <CheckCircle2 size={18} color={palette.success} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: palette.textPrimary }}>
                {completionNotice}
              </Text>
            </View>
            <X size={16} color={palette.textMuted} />
          </Pressable>
        )}

        {!zenMode && (
          <View style={styles.topControlsRow}>
            <View
              style={[
                styles.modeSwitcher,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                },
              ]}
            >
              <Pressable
                onPress={() => setTimerMode('countdown')}
                disabled={Boolean(activeTimer)}
                style={[
                  styles.modeBtn,
                  effectiveMode === 'countdown' && {
                    backgroundColor: palette.accent,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color:
                      effectiveMode === 'countdown'
                        ? '#FFFFFF'
                        : palette.textSecondary,
                  }}
                >
                  Countdown
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setTimerMode('stopwatch')}
                disabled={Boolean(activeTimer)}
                style={[
                  styles.modeBtn,
                  effectiveMode === 'stopwatch' && {
                    backgroundColor: palette.accent,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color:
                      effectiveMode === 'stopwatch'
                        ? '#FFFFFF'
                        : palette.textSecondary,
                  }}
                >
                  Stopwatch
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => setContextModalVisible(true)}
              style={[
                styles.contextPill,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                },
              ]}
            >
              <View
                style={[
                  styles.contextDot,
                  { backgroundColor: activeSubject.colorHex },
                ]}
              />
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: palette.textPrimary,
                  maxWidth: 118,
                }}
              >
                {activeTask ? activeTask.title : activeSubject.name}
              </Text>
              <ChevronDown size={14} color={palette.textMuted} />
            </Pressable>
          </View>
        )}

        <View style={styles.ringSection}>
          <FocusProgressRing
            size={zenMode ? 286 : 262}
            progress={timerSnapshot.progress}
            displaySeconds={timerSnapshot.displaySeconds}
            subjectName={activeSubject.name}
            subjectColor={activeSubject.colorHex}
            taskTitle={activeTask?.title ?? null}
            statusLabel={statusLabel}
            palette={zenMode ? { ...palette, textPrimary: '#F8FAFC', ringTrack: '#1E293B', textMuted: '#94A3B8', textSecondary: '#CBD5E1' } : palette}
            zenMode={zenMode}
          />
        </View>

        {!zenMode && effectiveMode === 'countdown' && (
          <View style={styles.presetsRow}>
            {PRESET_MINUTES.map((mins) => {
              const selected = selectedMinutes === mins;
              return (
                <Pressable
                  key={mins}
                  onPress={() => setSelectedMinutes(mins)}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: selected
                        ? palette.accent
                        : palette.card,
                      borderColor: selected ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: selected ? '#FFFFFF' : palette.textSecondary,
                    }}
                  >
                    {mins}m
                  </Text>
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => setCustomModalVisible(true)}
              style={[
                styles.presetChip,
                {
                  backgroundColor: isCustomSelected
                    ? palette.accentSoft
                    : palette.card,
                  borderColor: isCustomSelected
                    ? palette.accent
                    : palette.border,
                },
              ]}
            >
              <SlidersHorizontal
                size={13}
                color={isCustomSelected ? palette.accentText : palette.textSecondary}
              />
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '700',
                  color: isCustomSelected
                    ? palette.accentText
                    : palette.textSecondary,
                }}
              >
                {isCustomSelected ? `${selectedMinutes}m` : 'Custom'}
              </Text>
            </Pressable>
          </View>
        )}

        <View style={styles.actionsSection}>
          {!activeTimer ? (
            <Pressable
              onPress={handleStart}
              style={[
                styles.primaryCta,
                { backgroundColor: palette.accent },
              ]}
            >
              <Play size={20} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.primaryCtaText}>Start Focus</Text>
            </Pressable>
          ) : (
            <View style={{ width: '100%', gap: 12 }}>
              <Pressable
                onPress={handlePauseResume}
                style={[
                  styles.primaryCta,
                  {
                    backgroundColor:
                      activeTimer.status === 'running'
                        ? palette.warning
                        : palette.accent,
                  },
                ]}
              >
                {activeTimer.status === 'running' ? (
                  <Pause size={20} color="#FFFFFF" fill="#FFFFFF" />
                ) : (
                  <Play size={20} color="#FFFFFF" fill="#FFFFFF" />
                )}
                <Text style={styles.primaryCtaText}>
                  {activeTimer.status === 'running' ? 'Pause' : 'Resume'}
                </Text>
              </Pressable>

              <View style={styles.secondaryRow}>
                {effectiveMode === 'countdown' && (
                  <Pressable
                    onPress={() => void extendFocusMinutes(5)}
                    style={[
                      styles.secondaryBtn,
                      {
                        backgroundColor: zenMode ? '#111A2E' : palette.card,
                        borderColor: zenMode ? '#1E293B' : palette.border,
                      },
                    ]}
                  >
                    <Plus
                      size={16}
                      color={zenMode ? '#E2E8F0' : palette.textPrimary}
                    />
                    <Text
                      style={[
                        styles.secondaryBtnText,
                        { color: zenMode ? '#E2E8F0' : palette.textPrimary },
                      ]}
                    >
                      +5 Min
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  onPress={() => void finishFocusEarly()}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: zenMode ? '#111A2E' : palette.card,
                      borderColor: zenMode ? '#1E293B' : palette.border,
                    },
                  ]}
                >
                  <Square size={15} color={palette.success} fill={palette.success} />
                  <Text
                    style={[
                      styles.secondaryBtnText,
                      { color: zenMode ? '#E2E8F0' : palette.textPrimary },
                    ]}
                  >
                    Finish Early
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleDiscard}
                  style={[
                    styles.secondaryBtn,
                    {
                      backgroundColor: zenMode ? '#111A2E' : palette.card,
                      borderColor: zenMode ? '#1E293B' : palette.border,
                    },
                  ]}
                >
                  <RotateCcw size={15} color={palette.danger} />
                  <Text
                    style={[styles.secondaryBtnText, { color: palette.danger }]}
                  >
                    Discard
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        <Pressable
          onPress={() => setZenMode(!zenMode)}
          style={[
            styles.zenToggle,
            {
              backgroundColor: zenMode ? '#1E293B' : palette.card,
              borderColor: zenMode ? '#334155' : palette.border,
            },
          ]}
        >
          <View style={styles.zenLeft}>
            {zenMode ? (
              <EyeOff size={16} color="#A5B4FC" />
            ) : (
              <Eye size={16} color={palette.textMuted} />
            )}
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: zenMode ? '#F8FAFC' : palette.textSecondary,
              }}
            >
              {zenMode ? 'Exit Zen Mode' : 'Zen Mode'}
            </Text>
          </View>
          <View style={styles.zenBadge}>
            <Clock size={12} color={zenMode ? '#A5B4FC' : palette.textMuted} />
            <Text
              style={{
                fontSize: 11,
                fontWeight: '600',
                color: zenMode ? '#A5B4FC' : palette.textMuted,
              }}
            >
              {zenMode ? 'Distraction-free ON' : 'Hide chrome'}
            </Text>
          </View>
        </Pressable>
      </ScrollView>

      <ContextPickerModal
        visible={contextModalVisible}
        subjects={subjects}
        tasks={tasks}
        selectedSubjectId={activeSubject.id}
        selectedTaskId={activeTask?.id ?? null}
        palette={palette}
        onSelectSubject={setSelectedSubjectId}
        onSelectTask={setSelectedTaskId}
        onClose={() => setContextModalVisible(false)}
      />

      <CustomDurationModal
        visible={customModalVisible}
        initialMinutes={selectedMinutes}
        palette={palette}
        onClose={() => setCustomModalVisible(false)}
        onConfirm={setSelectedMinutes}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 28,
    gap: 16,
  },
  goalCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  goalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  goalLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  goalValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  goalTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: 999,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noticeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modeSwitcher: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
  },
  modeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 175,
  },
  contextDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  ringSection: {
    paddingVertical: 6,
    alignItems: 'center',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  actionsSection: {
    marginTop: 4,
    alignItems: 'center',
  },
  primaryCta: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 16,
    shadowColor: '#4F46E5',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 12,
    borderRadius: 13,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  zenToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 4,
  },
  zenLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  zenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
