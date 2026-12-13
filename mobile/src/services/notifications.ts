import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  formatNotificationText,
  getSilentChannelId,
  getSoundOption,
  SOUND_OPTIONS,
} from '../constants/soundCatalog';

let handlerConfigured = false;

export function configureNotificationHandler() {
  if (handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureNotificationPermissions(): Promise<boolean> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function setupNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  for (const sound of SOUND_OPTIONS) {
    await Notifications.setNotificationChannelAsync(sound.channelId, {
      name: `Focus Complete (${sound.label})`,
      importance: Notifications.AndroidImportance.MAX,
      sound: sound.fileName,
      vibrationPattern: [0, 250, 200, 250],
      enableVibrate: true,
      lightColor: '#4F46E5',
    });

    await Notifications.setNotificationChannelAsync(
      getSilentChannelId(sound.channelId),
      {
        name: `Focus Complete (${sound.label}, No Vibrate)`,
        importance: Notifications.AndroidImportance.MAX,
        sound: sound.fileName,
        enableVibrate: false,
        vibrationPattern: [0],
        lightColor: '#4F46E5',
      }
    );
  }
}

export function resolveChannelId(soundKey: string, vibrationEnabled: boolean): string {
  const sound = getSoundOption(soundKey);
  return vibrationEnabled ? sound.channelId : getSilentChannelId(sound.channelId);
}

export async function cancelScheduledNotification(
  notificationId: string | null | undefined
): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {
    // Ignore if notification already fired or was dismissed
  }
}

export async function scheduleFocusEndNotification(params: {
  targetEndTimeMs: number;
  soundKey: string;
  vibrationEnabled: boolean;
  titleTemplate: string;
  bodyTemplate: string;
  durationMinutes: number;
  subjectName: string;
}): Promise<string | null> {
  const granted = await ensureNotificationPermissions();
  if (!granted) return null;

  if (params.targetEndTimeMs <= Date.now() + 1000) {
    return null;
  }

  const sound = getSoundOption(params.soundKey);
  const channelId = resolveChannelId(params.soundKey, params.vibrationEnabled);
  const title = formatNotificationText(params.titleTemplate, {
    durationMinutes: params.durationMinutes,
    subjectName: params.subjectName,
  });
  const body = formatNotificationText(params.bodyTemplate, {
    durationMinutes: params.durationMinutes,
    subjectName: params.subjectName,
  });

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: sound.fileName,
        vibrate: params.vibrationEnabled ? [0, 250, 200, 250] : undefined,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'focus_complete', soundKey: sound.key },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(params.targetEndTimeMs),
        channelId,
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function sendTestNotificationIn3Seconds(params: {
  soundKey: string;
  vibrationEnabled: boolean;
  titleTemplate: string;
  bodyTemplate: string;
  durationMinutes: number;
  subjectName: string;
}): Promise<{ ok: boolean; error?: string }> {
  const granted = await ensureNotificationPermissions();
  if (!granted) {
    return {
      ok: false,
      error: 'Notification permission is denied. Please enable notifications in OS settings.',
    };
  }

  await setupNotificationChannels();

  const sound = getSoundOption(params.soundKey);
  const channelId = resolveChannelId(params.soundKey, params.vibrationEnabled);
  const title = formatNotificationText(params.titleTemplate, {
    durationMinutes: params.durationMinutes,
    subjectName: params.subjectName,
  });
  const body = formatNotificationText(params.bodyTemplate, {
    durationMinutes: params.durationMinutes,
    subjectName: params.subjectName,
  });

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: sound.fileName,
        vibrate: params.vibrationEnabled ? [0, 250, 200, 250] : undefined,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'focus_test', soundKey: sound.key },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 3,
        repeats: false,
        channelId,
      },
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to schedule notification',
    };
  }
}
