import Constants from 'expo-constants';
import * as Updates from 'expo-updates';

export interface OtaInfo {
  appVersion: string;
  runtimeVersion: string;
  channel: string;
  updateId: string;
  isEnabled: boolean;
  isEmbeddedLaunch: boolean;
}

export function getOtaInfo(): OtaInfo {
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  return {
    appVersion,
    runtimeVersion: Updates.runtimeVersion ?? appVersion,
    channel: Updates.channel ?? (__DEV__ ? 'development (local)' : 'default'),
    updateId: Updates.updateId ?? 'embedded',
    isEnabled: Updates.isEnabled,
    isEmbeddedLaunch: Updates.isEmbeddedLaunch,
  };
}

export async function silentCheckForOtaOnLaunch(): Promise<void> {
  if (__DEV__ || !Updates.isEnabled) return;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (check.isAvailable) {
      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    }
  } catch {
    // Non-blocking on launch when offline or update server unreachable
  }
}

export async function checkAndApplyOtaUpdate(): Promise<{
  status: 'updated' | 'up-to-date' | 'disabled' | 'error';
  message: string;
}> {
  if (__DEV__ || !Updates.isEnabled) {
    return {
      status: 'disabled',
      message:
        'OTA updates only run inside standalone preview/production EAS builds (disabled in local dev mode).',
    };
  }

  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) {
      return {
        status: 'up-to-date',
        message: 'You are already running the latest bundle.',
      };
    }

    const fetchResult = await Updates.fetchUpdateAsync();
    if (fetchResult.isNew) {
      await Updates.reloadAsync();
      return {
        status: 'updated',
        message: 'Update downloaded and reloading...',
      };
    }

    return {
      status: 'up-to-date',
      message: 'No newer bundle available.',
    };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Unable to check for updates.',
    };
  }
}
