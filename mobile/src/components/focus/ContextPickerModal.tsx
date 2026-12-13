import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Check, X } from 'lucide-react-native';
import type { ThemePalette } from '../../constants/theme';
import type { SubjectRecord, TaskRecord } from '../../db/schema';

interface ContextPickerModalProps {
  visible: boolean;
  subjects: SubjectRecord[];
  tasks: TaskRecord[];
  selectedSubjectId: string | null;
  selectedTaskId: string | null;
  palette: ThemePalette;
  onSelectSubject: (subjectId: string) => void;
  onSelectTask: (taskId: string | null) => void;
  onClose: () => void;
}

export function ContextPickerModal({
  visible,
  subjects,
  tasks,
  selectedSubjectId,
  selectedTaskId,
  palette,
  onSelectSubject,
  onSelectTask,
  onClose,
}: ContextPickerModalProps) {
  const openTasks = tasks.filter((t) => !t.isCompleted);
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              Subject & Focus Task
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={22} color={palette.textMuted} />
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
            <Text style={[styles.sectionLabel, { color: palette.textMuted }]}>
              SUBJECT
            </Text>
            <View style={styles.subjectGrid}>
              {subjects.map((subj) => {
                const active = subj.id === selectedSubjectId;
                return (
                  <Pressable
                    key={subj.id}
                    onPress={() => onSelectSubject(subj.id)}
                    style={[
                      styles.subjectChip,
                      {
                        backgroundColor: active
                          ? `${subj.colorHex}20`
                          : palette.cardElevated,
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
                        fontWeight: '600',
                        color: active ? subj.colorHex : palette.textPrimary,
                      }}
                    >
                      {subj.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text
              style={[
                styles.sectionLabel,
                { color: palette.textMuted, marginTop: 18 },
              ]}
            >
              ATTACH TASK (OPTIONAL)
            </Text>

            <Pressable
              onPress={() => {
                onSelectTask(null);
                onClose();
              }}
              style={[
                styles.taskRow,
                {
                  backgroundColor:
                    selectedTaskId === null
                      ? palette.accentSoft
                      : palette.cardElevated,
                  borderColor:
                    selectedTaskId === null ? palette.accent : palette.border,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '600',
                  color:
                    selectedTaskId === null
                      ? palette.accentText
                      : palette.textSecondary,
                }}
              >
                No task attached (General study)
              </Text>
              {selectedTaskId === null && (
                <Check size={18} color={palette.accent} />
              )}
            </Pressable>

            {openTasks.map((task) => {
              const subj = subjectMap.get(task.subjectId);
              const active = task.id === selectedTaskId;
              return (
                <Pressable
                  key={task.id}
                  onPress={() => {
                    onSelectTask(task.id);
                    onClose();
                  }}
                  style={[
                    styles.taskRow,
                    {
                      backgroundColor: active
                        ? palette.accentSoft
                        : palette.cardElevated,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text
                      numberOfLines={1}
                      style={{
                        fontSize: 14,
                        fontWeight: '600',
                        color: palette.textPrimary,
                      }}
                    >
                      {task.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: palette.textMuted,
                        marginTop: 2,
                      }}
                    >
                      {subj?.name ?? 'Study'} • {task.completedSessions}/
                      {task.estimatedSessions} sessions
                    </Text>
                  </View>
                  {active && <Check size={18} color={palette.accent} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  subjectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subjectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
});
