import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Minus, Plus, Settings2, Trash2, X } from 'lucide-react-native';
import { SubjectManagerModal } from '../../components/tasks/SubjectManagerModal';
import { useThemePalette } from '../../hooks/useThemePalette';
import { useAppStore } from '../../store/useAppStore';
import { addDaysLocal, toLocalDateKey } from '../../utils/time';

export default function TaskEditorModal() {
  const palette = useThemePalette();
  const router = useRouter();
  const { taskId } = useLocalSearchParams<{ taskId?: string }>();

  const subjects = useAppStore((s) => s.subjects);
  const tasks = useAppStore((s) => s.tasks);
  const addTask = useAppStore((s) => s.addTask);
  const editTask = useAppStore((s) => s.editTask);
  const removeTask = useAppStore((s) => s.removeTask);
  const addSubject = useAppStore((s) => s.addSubject);
  const removeSubject = useAppStore((s) => s.removeSubject);

  const existing = useMemo(
    () => (taskId ? tasks.find((t) => t.id === taskId) : undefined),
    [taskId, tasks]
  );

  const [title, setTitle] = useState(existing?.title ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [subjectId, setSubjectId] = useState(
    existing?.subjectId ?? subjects[0]?.id ?? ''
  );
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>(
    existing?.priority ?? 'medium'
  );
  const [dueDate, setDueDate] = useState<string>(
    existing?.dueDate ?? toLocalDateKey(Date.now())
  );
  const [estimatedSessions, setEstimatedSessions] = useState(
    existing?.estimatedSessions ?? 2
  );
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);

  const todayKey = toLocalDateKey(Date.now());
  const tomorrowKey = toLocalDateKey(addDaysLocal(new Date(), 1));
  const plus3Key = toLocalDateKey(addDaysLocal(new Date(), 3));

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Title Required', 'Please enter a task title.');
      return;
    }
    const targetSubjectId = subjectId || subjects[0]?.id;
    if (!targetSubjectId) return;

    if (existing) {
      await editTask(existing.id, {
        title: title.trim(),
        notes: notes.trim() ? notes.trim() : null,
        subjectId: targetSubjectId,
        priority,
        dueDate: dueDate.trim() ? dueDate.trim() : null,
        estimatedSessions,
      });
    } else {
      await addTask({
        title: title.trim(),
        notes: notes.trim() ? notes.trim() : null,
        subjectId: targetSubjectId,
        priority,
        dueDate: dueDate.trim() ? dueDate.trim() : null,
        estimatedSessions,
      });
    }
    router.back();
  };

  const handleDelete = () => {
    if (!existing) return;
    Alert.alert('Delete Task?', `Remove "${existing.title}" from your backlog?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await removeTask(existing.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.safeArea, { backgroundColor: palette.canvas }]}
    >
      <View
        style={[
          styles.header,
          { borderBottomColor: palette.border, backgroundColor: palette.card },
        ]}
      >
        <Text style={[styles.headerTitle, { color: palette.textPrimary }]}>
          {existing ? 'Edit Task' : 'New Study Task'}
        </Text>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <X size={22} color={palette.textMuted} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Task Title
          </Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="e.g., Implement Local SQLite Schema"
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
                color: palette.textPrimary,
              },
            ]}
          />

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Notes (Optional)
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            placeholder="Key chapters, problems, or acceptance goals..."
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: palette.card,
                borderColor: palette.border,
                color: palette.textPrimary,
                minHeight: 80,
                textAlignVertical: 'top',
              },
            ]}
          />

          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.label, { color: palette.textSecondary, marginTop: 0 }]}>
              Subject
            </Text>
            <Pressable
              onPress={() => setSubjectModalOpen(true)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Settings2 size={14} color={palette.accent} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: palette.accent }}>
                Manage Subjects
              </Text>
            </Pressable>
          </View>

          <View style={styles.chipWrap}>
            {subjects.map((subj) => {
              const active = subjectId === subj.id;
              return (
                <Pressable
                  key={subj.id}
                  onPress={() => setSubjectId(subj.id)}
                  style={[
                    styles.chip,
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
                      fontSize: 13,
                      fontWeight: '700',
                      color: active ? subj.colorHex : palette.textPrimary,
                    }}
                  >
                    {subj.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Priority
          </Text>
          <View style={styles.priorityRow}>
            {(['low', 'medium', 'high'] as const).map((p) => {
              const active = priority === p;
              return (
                <Pressable
                  key={p}
                  onPress={() => setPriority(p)}
                  style={[
                    styles.priorityBtn,
                    {
                      backgroundColor: active ? palette.accent : palette.card,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: active ? '#FFFFFF' : palette.textSecondary,
                      textTransform: 'capitalize',
                    }}
                  >
                    {p}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            Due Date (YYYY-MM-DD)
          </Text>
          <View style={styles.chipWrap}>
            {[
              { label: 'Today', value: todayKey },
              { label: 'Tomorrow', value: tomorrowKey },
              { label: '+3 Days', value: plus3Key },
              { label: 'No Due Date', value: '' },
            ].map((opt) => {
              const active = dueDate === opt.value;
              return (
                <Pressable
                  key={opt.label}
                  onPress={() => setDueDate(opt.value)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active
                        ? palette.accentSoft
                        : palette.card,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: active ? palette.accentText : palette.textSecondary,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <TextInput
            value={dueDate}
            onChangeText={setDueDate}
            placeholder="YYYY-MM-DD (leave blank for none)"
            placeholderTextColor={palette.textMuted}
            style={[
              styles.input,
              {
                marginTop: 8,
                backgroundColor: palette.card,
                borderColor: palette.border,
                color: palette.textPrimary,
              },
            ]}
          />

          <View style={styles.stepperCard}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: palette.textPrimary }}>
              Estimated Focus Sessions
            </Text>
            <View style={styles.stepperControls}>
              <Pressable
                onPress={() =>
                  setEstimatedSessions((v) => Math.max(1, v - 1))
                }
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Minus size={16} color={palette.textPrimary} />
              </Pressable>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: '800',
                  color: palette.textPrimary,
                  minWidth: 28,
                  textAlign: 'center',
                }}
              >
                {estimatedSessions}
              </Text>
              <Pressable
                onPress={() =>
                  setEstimatedSessions((v) => Math.min(20, v + 1))
                }
                style={[
                  styles.stepBtn,
                  {
                    backgroundColor: palette.card,
                    borderColor: palette.border,
                  },
                ]}
              >
                <Plus size={16} color={palette.textPrimary} />
              </Pressable>
            </View>
          </View>

          <Pressable
            onPress={() => void handleSave()}
            style={[styles.saveBtn, { backgroundColor: palette.accent }]}
          >
            <Text style={styles.saveBtnText}>
              {existing ? 'Save Changes' : 'Create Task'}
            </Text>
          </Pressable>

          {existing && (
            <Pressable
              onPress={handleDelete}
              style={[
                styles.deleteBtn,
                {
                  borderColor: palette.danger,
                  backgroundColor: palette.dangerSoft,
                },
              ]}
            >
              <Trash2 size={16} color={palette.danger} />
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '700',
                  color: palette.danger,
                }}
              >
                Delete Task
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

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
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 14,
    marginBottom: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  priorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  priorityBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    marginTop: 24,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  deleteBtn: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
