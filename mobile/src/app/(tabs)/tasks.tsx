import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Calendar,
  Check,
  Flame,
  FolderCog,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react-native';
import { SubjectManagerModal } from '../../components/tasks/SubjectManagerModal';
import type { TaskRecord } from '../../db/schema';
import { useThemePalette } from '../../hooks/useThemePalette';
import { useAppStore } from '../../store/useAppStore';
import { computeAnalyticsSnapshot } from '../../utils/analytics';
import { formatDisplayDate, toLocalDateKey } from '../../utils/time';

type TaskFilter = 'today' | 'upcoming' | 'all' | 'completed';

export default function TasksScreen() {
  const palette = useThemePalette();
  const router = useRouter();

  const [filter, setFilter] = useState<TaskFilter>('today');
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);

  const subjects = useAppStore((s) => s.subjects);
  const tasks = useAppStore((s) => s.tasks);
  const focusSessions = useAppStore((s) => s.focusSessions);
  const settings = useAppStore((s) => s.settings);

  const toggleTaskCompletion = useAppStore((s) => s.toggleTaskCompletion);
  const selectTaskAndPrepareFocus = useAppStore(
    (s) => s.selectTaskAndPrepareFocus
  );
  const addSubject = useAppStore((s) => s.addSubject);
  const removeSubject = useAppStore((s) => s.removeSubject);
  const reconcileOnForeground = useAppStore((s) => s.reconcileOnForeground);

  useFocusEffect(
    useCallback(() => {
      void reconcileOnForeground();
    }, [reconcileOnForeground])
  );

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const todayKey = toLocalDateKey(Date.now());

  const currentStreak = useMemo(() => {
    const snap = computeAnalyticsSnapshot({
      period: 'weekly',
      anchorDateKey: todayKey,
      dailyGoalMin: settings.dailyGoalMin,
      sessions: focusSessions,
      tasks,
      subjects,
    });
    return snap.currentStreakDays;
  }, [focusSessions, tasks, subjects, settings.dailyGoalMin, todayKey]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (subjectFilter && t.subjectId !== subjectFilter) return false;
      if (q) {
        const matchTitle = t.title.toLowerCase().includes(q);
        const matchNotes = t.notes?.toLowerCase().includes(q) ?? false;
        if (!matchTitle && !matchNotes) return false;
      }

      if (filter === 'completed') return t.isCompleted;
      if (t.isCompleted && filter !== 'all') return false;

      if (filter === 'today') {
        return !t.dueDate || t.dueDate <= todayKey;
      }
      if (filter === 'upcoming') {
        return Boolean(t.dueDate && t.dueDate > todayKey);
      }
      return true;
    });
  }, [tasks, filter, subjectFilter, searchQuery, todayKey]);

  const priorityColors = {
    high: { text: palette.danger, bg: palette.dangerSoft, label: 'High' },
    medium: { text: palette.warning, bg: palette.warningSoft, label: 'Medium' },
    low: { text: palette.success, bg: palette.successSoft, label: 'Low' },
  };

  const handlePlayTask = (task: TaskRecord) => {
    selectTaskAndPrepareFocus(task);
    router.navigate('/');
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: palette.canvas }]}
    >
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: palette.textPrimary }]}>
            Study Backlog
          </Text>
          <View style={styles.streakRow}>
            <Flame size={14} color={palette.warning} fill={palette.warning} />
            <Text style={{ fontSize: 12, fontWeight: '600', color: palette.textMuted }}>
              {currentStreak}-Day Study Streak
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => setSubjectModalOpen(true)}
          style={[
            styles.subjectsBtn,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <FolderCog size={16} color={palette.accent} />
          <Text style={{ fontSize: 12, fontWeight: '700', color: palette.textPrimary }}>
            Subjects
          </Text>
        </Pressable>
      </View>

      <View
        style={[
          styles.searchBox,
          { backgroundColor: palette.card, borderColor: palette.border },
        ]}
      >
        <Search size={16} color={palette.textMuted} />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search tasks..."
          placeholderTextColor={palette.textMuted}
          style={[styles.searchInput, { color: palette.textPrimary }]}
        />
        {searchQuery.length > 0 && (
          <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
            <X size={16} color={palette.textMuted} />
          </Pressable>
        )}
      </View>

      <View style={styles.filterGroup}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {(['today', 'upcoming', 'all', 'completed'] as const).map((tab) => {
            const active = filter === tab;
            const label = tab.charAt(0).toUpperCase() + tab.slice(1);
            return (
              <Pressable
                key={tab}
                onPress={() => setFilter(tab)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? palette.accent : palette.card,
                    borderColor: active ? palette.accent : palette.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: active ? '#FFFFFF' : palette.textSecondary,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <Pressable
            onPress={() => setSubjectFilter(null)}
            style={[
              styles.subjectPill,
              {
                backgroundColor:
                  subjectFilter === null ? palette.accentSoft : palette.card,
                borderColor:
                  subjectFilter === null ? palette.accent : palette.border,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '600',
                color:
                  subjectFilter === null
                    ? palette.accentText
                    : palette.textSecondary,
              }}
            >
              All Subjects
            </Text>
          </Pressable>

          {subjects.map((subj) => {
            const active = subjectFilter === subj.id;
            return (
              <Pressable
                key={subj.id}
                onPress={() =>
                  setSubjectFilter(active ? null : subj.id)
                }
                style={[
                  styles.subjectPill,
                  {
                    backgroundColor: active
                      ? `${subj.colorHex}20`
                      : palette.card,
                    borderColor: active ? subj.colorHex : palette.border,
                  },
                ]}
              >
                <View
                  style={[styles.dot, { backgroundColor: subj.colorHex }]}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: active ? subj.colorHex : palette.textSecondary,
                  }}
                >
                  {subj.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredTasks}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text
              style={{
                fontSize: 15,
                fontWeight: '700',
                color: palette.textPrimary,
                marginBottom: 4,
              }}
            >
              No tasks in this view
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: palette.textMuted,
                textAlign: 'center',
              }}
            >
              Tap + to add a study task and start tracking focus sessions.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const subj = subjectMap.get(item.subjectId);
          const subjColor = subj?.colorHex ?? palette.accent;
          const prio = priorityColors[item.priority];

          return (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/modals/task-editor',
                  params: { taskId: item.id },
                })
              }
              style={[
                styles.taskCard,
                {
                  backgroundColor: palette.card,
                  borderColor: palette.border,
                  opacity: item.isCompleted ? 0.72 : 1,
                },
              ]}
            >
              <Pressable
                onPress={() => void toggleTaskCompletion(item)}
                hitSlop={10}
                style={[
                  styles.checkbox,
                  {
                    borderColor: item.isCompleted
                      ? palette.success
                      : palette.textMuted,
                    backgroundColor: item.isCompleted
                      ? palette.success
                      : 'transparent',
                  },
                ]}
              >
                {item.isCompleted && (
                  <Check size={14} color="#FFFFFF" strokeWidth={3} />
                )}
              </Pressable>

              <View style={styles.taskBody}>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.taskTitle,
                    {
                      color: palette.textPrimary,
                      textDecorationLine: item.isCompleted
                        ? 'line-through'
                        : 'none',
                    },
                  ]}
                >
                  {item.title}
                </Text>

                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: prio.bg },
                    ]}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '700', color: prio.text }}>
                      {prio.label}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: `${subjColor}18` },
                    ]}
                  >
                    <View
                      style={[
                        styles.miniDot,
                        { backgroundColor: subjColor },
                      ]}
                    />
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color: subjColor,
                      }}
                    >
                      {subj?.name ?? 'Study'}
                    </Text>
                  </View>

                  {item.dueDate && (
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: palette.cardElevated },
                      ]}
                    >
                      <Calendar size={10} color={palette.textMuted} />
                      <Text
                        style={{
                          fontSize: 10,
                          fontWeight: '600',
                          color:
                            item.dueDate < todayKey && !item.isCompleted
                              ? palette.danger
                              : palette.textMuted,
                        }}
                      >
                        {item.dueDate === todayKey
                          ? 'Today'
                          : formatDisplayDate(item.dueDate)}
                      </Text>
                    </View>
                  )}
                </View>

                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '600',
                    color: palette.textMuted,
                    marginTop: 6,
                  }}
                >
                  {item.completedSessions} / {item.estimatedSessions} sessions
                </Text>
              </View>

              {!item.isCompleted && (
                <Pressable
                  onPress={() => handlePlayTask(item)}
                  hitSlop={8}
                  style={[
                    styles.playBtn,
                    { backgroundColor: subjColor },
                  ]}
                >
                  <Play size={16} color="#FFFFFF" fill="#FFFFFF" />
                </Pressable>
              )}
            </Pressable>
          );
        }}
      />

      <Pressable
        onPress={() => router.push('/modals/task-editor')}
        style={[styles.fab, { backgroundColor: palette.accent }]}
      >
        <Plus size={26} color="#FFFFFF" />
      </Pressable>

      <SubjectManagerModal
        visible={subjectModalOpen}
        subjects={subjects}
        palette={palette}
        onAdd={addSubject}
        onDelete={removeSubject}
        onClose={() => setSubjectModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  subjectsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 18,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  filterGroup: {
    gap: 8,
    marginTop: 12,
    marginBottom: 8,
  },
  chipRow: {
    paddingHorizontal: 18,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  subjectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 96,
    gap: 10,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    marginTop: 16,
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskBody: {
    flex: 1,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  miniDot: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#4F46E5',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});
