import { useColorScheme } from 'react-native';
import { DARK_PALETTE, LIGHT_PALETTE, type ThemePalette } from '../constants/theme';
import { useAppStore } from '../store/useAppStore';

export function useThemePalette(): ThemePalette {
  const systemScheme = useColorScheme();
  const themeMode = useAppStore((state) => state.settings.themeMode);

  const resolved =
    themeMode === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : themeMode;

  return resolved === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}
