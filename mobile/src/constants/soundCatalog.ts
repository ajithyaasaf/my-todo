export interface SoundOption {
  key: 'bell' | 'chime' | 'soft_ding' | 'zen_gong' | 'classic_alarm';
  label: string;
  description: string;
  fileName: string;
  channelId: string;
}

export const SOUND_OPTIONS: readonly SoundOption[] = [
  {
    key: 'bell',
    label: 'Bell',
    description: 'Warm acoustic bell',
    fileName: 'bell.wav',
    channelId: 'focus-bell',
  },
  {
    key: 'chime',
    label: 'Chime',
    description: 'Harmonic rising triad',
    fileName: 'chime.wav',
    channelId: 'focus-chime',
  },
  {
    key: 'soft_ding',
    label: 'Soft Ding',
    description: 'Minimal desk tone',
    fileName: 'soft_ding.wav',
    channelId: 'focus-soft-ding',
  },
  {
    key: 'zen_gong',
    label: 'Zen Gong',
    description: 'Deep singing bowl',
    fileName: 'zen_gong.wav',
    channelId: 'focus-zen-gong',
  },
  {
    key: 'classic_alarm',
    label: 'Classic Alarm',
    description: 'Crisp study pulse',
    fileName: 'classic_alarm.wav',
    channelId: 'focus-classic-alarm',
  },
] as const;

export type SoundKey = SoundOption['key'];

export function getSoundOption(key: string): SoundOption {
  const found = SOUND_OPTIONS.find((item) => item.key === key);
  return found ?? SOUND_OPTIONS[0]!;
}

export function getSilentChannelId(channelId: string): string {
  return `${channelId}-silent`;
}

export function formatNotificationText(
  template: string,
  variables: { durationMinutes: number; subjectName: string }
): string {
  const durationStr = `${variables.durationMinutes}m`;
  return template
    .replace(/\{duration\}/gi, durationStr)
    .replace(/\{subject\}/gi, variables.subjectName);
}
