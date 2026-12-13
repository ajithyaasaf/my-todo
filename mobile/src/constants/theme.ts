export interface ThemePalette {
  mode: 'light' | 'dark';
  canvas: string;
  card: string;
  cardElevated: string;
  border: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  ringTrack: string;
  tabBarBg: string;
  heatmapLevels: readonly [string, string, string, string, string];
}

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  canvas: '#F8FAFC',
  card: '#FFFFFF',
  cardElevated: '#F1F5F9',
  border: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  accent: '#4F46E5',
  accentSoft: '#EEF2FF',
  accentText: '#4338CA',
  success: '#10B981',
  successSoft: '#ECFDF5',
  warning: '#F59E0B',
  warningSoft: '#FFFBEB',
  danger: '#EF4444',
  dangerSoft: '#FEF2F2',
  ringTrack: '#E2E8F0',
  tabBarBg: '#FFFFFF',
  heatmapLevels: ['#E2E8F0', '#C7D2FE', '#818CF8', '#6366F1', '#4338CA'],
};

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  canvas: '#0B1120',
  card: '#111A2E',
  cardElevated: '#1A2540',
  border: '#1E293B',
  borderSubtle: '#172033',
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  accent: '#6366F1',
  accentSoft: '#1E1B4B',
  accentText: '#A5B4FC',
  success: '#10B981',
  successSoft: '#064E3B',
  warning: '#F59E0B',
  warningSoft: '#451A03',
  danger: '#F87171',
  dangerSoft: '#450A0A',
  ringTrack: '#1E293B',
  tabBarBg: '#0F172A',
  heatmapLevels: ['#1E293B', '#312E81', '#4338CA', '#6366F1', '#38BDF8'],
};

export const SUBJECT_COLOR_PRESETS = [
  '#4F46E5',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#EF4444',
  '#14B8A6',
] as const;
