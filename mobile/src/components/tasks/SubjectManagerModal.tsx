import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Plus, Trash2, X } from 'lucide-react-native';
import { SUBJECT_COLOR_PRESETS, type ThemePalette } from '../../constants/theme';
import type { SubjectRecord } from '../../db/schema';

interface SubjectManagerModalProps {
  visible: boolean;
  subjects: SubjectRecord[];
  palette: ThemePalette;
  onAdd: (input: { name: string; colorHex: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

export function SubjectManagerModal({
  visible,
  subjects,
  palette,
  onAdd,
  onDelete,
  onClose,
}: SubjectManagerModalProps) {
  const [name, setName] = useState('');
  const [colorHex, setColorHex] = useState<string>(SUBJECT_COLOR_PRESETS[0]);
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async () => {
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onAdd({ name: name.trim(), colorHex });
      setName('');
    } finally {
      setSubmitting(false);
    }
  };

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
              Manage Subjects
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={22} color={palette.textMuted} />
            </Pressable>
          </View>

          <View
            style={[
              styles.createBox,
              {
                backgroundColor: palette.cardElevated,
                borderColor: palette.border,
              },
            ]}
          >
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="New subject name (e.g., Mathematics)"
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

            <View style={styles.colorRow}>
              {SUBJECT_COLOR_PRESETS.map((hex) => {
                const selected = colorHex === hex;
                return (
                  <Pressable
                    key={hex}
                    onPress={() => setColorHex(hex)}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: hex,
                        borderColor: selected ? palette.textPrimary : 'transparent',
                        borderWidth: selected ? 2.5 : 0,
                      },
                    ]}
                  />
                );
              })}
            </View>

            <Pressable
              onPress={handleCreate}
              disabled={!name.trim() || submitting}
              style={[
                styles.addBtn,
                {
                  backgroundColor: name.trim() ? palette.accent : palette.border,
                },
              ]}
            >
              <Plus size={16} color="#FFFFFF" />
              <Text style={styles.addBtnText}>Add Subject</Text>
            </Pressable>
          </View>

          <ScrollView style={{ maxHeight: 260, marginTop: 14 }}>
            {subjects.map((subj) => (
              <View
                key={subj.id}
                style={[
                  styles.subjectItem,
                  {
                    borderColor: palette.border,
                    backgroundColor: palette.canvas,
                  },
                ]}
              >
                <View style={styles.subjectLeft}>
                  <View
                    style={[styles.dot, { backgroundColor: subj.colorHex }]}
                  />
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '600',
                      color: palette.textPrimary,
                    }}
                  >
                    {subj.name}
                  </Text>
                </View>

                {subjects.length > 1 && (
                  <Pressable
                    onPress={() => onDelete(subj.id)}
                    hitSlop={8}
                    style={{ padding: 4 }}
                  >
                    <Trash2 size={17} color={palette.danger} />
                  </Pressable>
                )}
              </View>
            ))}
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
  createBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  colorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 999,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  subjectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  subjectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 999,
  },
});
