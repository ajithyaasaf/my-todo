import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Pencil, Plus, Trash2, X } from 'lucide-react-native';
import type { FocusSessionRecord } from '../../db/schema';
import { useThemePalette } from '../../hooks/useThemePalette';
import { useAppStore } from '../../store/useAppStore';
import {
  formatDisplayDate,
  formatSecondsShort,
  formatTimeOfDay,
  toLocalDateKey,
} from '../../utils/time';

export default function SessionHistoryModal() {
  const palette = useThemePalette();
  const router = useRouter();

  const subjects = useAppStore((s) => s.subjects);
  const tasks = useAppStore((s) => s.tasks);
  const focusSessions = useAppStore((s) => s.focusSessions);
  const logManualSession = useAppStore((s) => s.logManualSession);
  const editFocusSession = useAppStore((s) => s.editFocusSession);
  const removeFocusSession = useAppStore((s) => s.removeFocusSession);

  const [formOpen, setFormOpen] = useState(false);
  const [editingSession, setEditingSession] =
    useState<FocusSessionRecord | null>(null);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '');
  const [durationText, setDurationText] = useState('30');
  const [dayOffset, setDayOffset] = useState<0 | 1>(0);
  const [note, setNote] = useState('');

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );
  const taskMap = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const openCreateForm = () => {
    setEditingSession(null);
    setSubjectId(subjects[0]?.id ?? '');
    setDurationText('30');
    setDayOffset(0);
    setNote('');
    setFormOpen(true);
  };

  const openEditForm = (sess: FocusSessionRecord) => {
    setEditingSession(sess);
    setSubjectId(sess.subjectId);
    setDurationText(String(Math.max(1, Math.round(sess.actualSeconds / 60))));
    setDayOffset(0);
    setNote(sess.note ?? '');
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    const mins = Math.max(1, Math.min(480, Number.parseInt(durationText, 10) || 25));
    const targetSubj = subjectId || subjects[0]?.id;
    if (!targetSubj) return;

    if (editingSession) {
      await editFocusSession(editingSession.id, {
        subjectId: targetSubj,
        durationMinutes: mins,
        note: note.trim() ? note.trim() : null,
      });
    } else {
      const startMs = Date.now() - dayOffset * 86_400_000 - mins * 60_000;
      await logManualSession({
        subjectId: targetSubj,
        durationMinutes: mins,
        startedAtMs: startMs,
        note: note.trim() ? note.trim() : null,
      });
    }
    setFormOpen(false);
  };

  const handleDelete = (sess: FocusSessionRecord) => {
    Alert.alert('Delete Session?', 'Remove this focus session from history?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void removeFocusSession(sess.id);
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
          Session History
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            onPress={openCreateForm}
            style={[styles.logBtn, { backgroundColor: palette.accent }]}
          >
            <Plus size={15} color="#FFFFFF" />
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>
              Log Entry
            </Text>
          </Pressable>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <X size={22} color={palette.textMuted} />
          </Pressable>
        </View>
      </View>

      <FlatList
        data={focusSessions}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Text style={{ fontSize: 15, fontWeight: '700', color: palette.textPrimary }}>
              No sessions recorded yet
            </Text>
            <Text style={{ fontSize: 13, color: palette.textMuted, marginTop: 4 }}>
              Start a focus timer or tap Log Entry to add offline study time.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const subj = subjectMap.get(item.subjectId);
          const task = item.taskId ? taskMap.get(item.taskId) : null;
          const dateKey = toLocalDateKey(item.startedAt);
          return (
            <View
              style={[
                styles.sessionCard,
                { backgroundColor: palette.card, borderColor: palette.border },
              ]}
            >
              <View
                style={[
                  styles.colorBar,
                  { backgroundColor: subj?.colorHex ?? palette.accent },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 14,
                    fontWeight: '700',
                    color: palette.textPrimary,
                  }}
                >
                  {task ? task.title : subj?.name ?? 'Study Session'}
                </Text>
                <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 2 }}>
                  {subj?.name ?? 'Study'} • {formatDisplayDate(dateKey)}{' '}
                  {formatTimeOfDay(item.startedAt)}
                </Text>
                {item.note ? (
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 11,
                      color: palette.textSecondary,
                      marginTop: 3,
                    }}
                  >
                    {item.note}
                  </Text>
                ) : null}
              </View>

              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '800',
                  color: palette.accent,
                  marginRight: 8,
                }}
              >
                {formatSecondsShort(item.actualSeconds)}
              </Text>

              <Pressable
                onPress={() => openEditForm(item)}
                hitSlop={8}
                style={{ padding: 4 }}
              >
                <Pencil size={15} color={palette.textMuted} />
              </Pressable>
              <Pressable
                onPress={() => handleDelete(item)}
                hitSlop={8}
                style={{ padding: 4 }}
              >
                <Trash2 size={15} color={palette.danger} />
              </Pressable>
            </View>
          );
        }}
      />

      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFormOpen(false)}
      >
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: palette.textPrimary }}>
                {editingSession ? 'Edit Focus Session' : 'Manual Offline Entry'}
              </Text>
              <Pressable onPress={() => setFormOpen(false)} hitSlop={10}>
                <X size={20} color={palette.textMuted} />
              </Pressable>
            </View>

            <Text style={[styles.label, { color: palette.textSecondary }]}>
              Subject
            </Text>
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
                          : palette.cardElevated,
                        borderColor: active ? subj.colorHex : palette.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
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
              Duration (minutes)
            </Text>
            <TextInput
              value={durationText}
              onChangeText={(v) => setDurationText(v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              maxLength={3}
              style={[
                styles.input,
                {
                  backgroundColor: palette.canvas,
                  borderColor: palette.border,
                  color: palette.textPrimary,
                },
              ]}
            />

            {!editingSession && (
              <>
                <Text style={[styles.label, { color: palette.textSecondary }]}>
                  Day
                </Text>
                <View style={styles.chipWrap}>
                  {[
                    { label: 'Today', val: 0 as const },
                    { label: 'Yesterday', val: 1 as const },
                  ].map((opt) => {
                    const active = dayOffset === opt.val;
                    return (
                      <Pressable
                        key={opt.label}
                        onPress={() => setDayOffset(opt.val)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? palette.accentSoft
                              : palette.cardElevated,
                            borderColor: active
                              ? palette.accent
                              : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: active
                              ? palette.accentText
                              : palette.textSecondary,
                          }}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={[styles.label, { color: palette.textSecondary }]}>
              Note (Optional)
            </Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="What did you study?"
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
              onPress={() => void handleSubmit()}
              style={[styles.saveBtn, { backgroundColor: palette.accent }]}
            >
              <Text style={styles.saveBtnText}>
                {editingSession ? 'Save Session' : 'Log Study Time'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  logBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  listContent: {
    padding: 18,
    gap: 10,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 26,
    alignItems: 'center',
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  colorBar: {
    width: 4,
    height: 36,
    borderRadius: 999,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 34,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 12,
    marginBottom: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  saveBtn: {
    marginTop: 20,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
