import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Minus, Plus, X } from 'lucide-react-native';
import type { ThemePalette } from '../../constants/theme';

interface CustomDurationModalProps {
  visible: boolean;
  initialMinutes: number;
  palette: ThemePalette;
  onClose: () => void;
  onConfirm: (minutes: number) => void;
}

const QUICK_PICKS = [10, 20, 30, 50, 75, 120, 180];

export function CustomDurationModal({
  visible,
  initialMinutes,
  palette,
  onClose,
  onConfirm,
}: CustomDurationModalProps) {
  const [textValue, setTextValue] = useState(String(initialMinutes));

  useEffect(() => {
    if (visible) {
      setTextValue(String(initialMinutes));
    }
  }, [visible, initialMinutes]);

  const parsed = Math.max(1, Math.min(240, Number.parseInt(textValue, 10) || 1));

  const stepBy = (delta: number) => {
    const next = Math.max(1, Math.min(240, parsed + delta));
    setTextValue(String(next));
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.sheet,
            { backgroundColor: palette.card, borderColor: palette.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.textPrimary }]}>
              Custom Focus Duration
            </Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <X size={20} color={palette.textMuted} />
            </Pressable>
          </View>

          <Text style={[styles.subtitle, { color: palette.textMuted }]}>
            Choose any duration between 1 and 240 minutes
          </Text>

          <View style={styles.stepperRow}>
            <Pressable
              onPress={() => stepBy(-5)}
              style={[
                styles.stepBtn,
                { backgroundColor: palette.cardElevated, borderColor: palette.border },
              ]}
            >
              <Minus size={18} color={palette.textPrimary} />
              <Text style={[styles.stepLabel, { color: palette.textSecondary }]}>5m</Text>
            </Pressable>

            <View
              style={[
                styles.inputBox,
                { backgroundColor: palette.canvas, borderColor: palette.border },
              ]}
            >
              <TextInput
                value={textValue}
                onChangeText={(val) => setTextValue(val.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                maxLength={3}
                style={[styles.numInput, { color: palette.textPrimary }]}
              />
              <Text style={[styles.unitLabel, { color: palette.textMuted }]}>min</Text>
            </View>

            <Pressable
              onPress={() => stepBy(5)}
              style={[
                styles.stepBtn,
                { backgroundColor: palette.cardElevated, borderColor: palette.border },
              ]}
            >
              <Plus size={18} color={palette.textPrimary} />
              <Text style={[styles.stepLabel, { color: palette.textSecondary }]}>5m</Text>
            </Pressable>
          </View>

          <View style={styles.quickGrid}>
            {QUICK_PICKS.map((mins) => {
              const active = parsed === mins;
              return (
                <Pressable
                  key={mins}
                  onPress={() => setTextValue(String(mins))}
                  style={[
                    styles.quickChip,
                    {
                      backgroundColor: active
                        ? palette.accentSoft
                        : palette.cardElevated,
                      borderColor: active ? palette.accent : palette.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: active ? palette.accentText : palette.textSecondary,
                    }}
                  >
                    {mins}m
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => {
              onConfirm(parsed);
              onClose();
            }}
            style={[styles.confirmBtn, { backgroundColor: palette.accent }]}
          >
            <Text style={styles.confirmText}>Set {parsed} Minutes</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 4,
    marginBottom: 18,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  stepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  stepLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 4,
  },
  numInput: {
    fontSize: 28,
    fontWeight: '700',
    minWidth: 54,
    textAlign: 'center',
  },
  unitLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 18,
    marginBottom: 20,
  },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  confirmBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  confirmText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
