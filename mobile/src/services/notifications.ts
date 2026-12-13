import * as Notifications from 'expo-notifications';
import { Linking, Platform, Vibration } from 'react-native';
import {
  formatNotificationText,
  getSilentChannelId,
  getSoundOption,
  SOUND_OPTIONS,
  type SoundKey,
} from '../constants/soundCatalog';
import { previewSound } from './audioPreview';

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

export async function getNotificationPermissionState(): Promise<{
  granted: boolean;
  canAskAgain: boolean;
  exactAlarmGranted: boolean;
}> {
  try {
    const perm = await Notifications.getPermissionsAsync();
    let exactAlarmGranted = true;
    if (Platform.OS === 'android') {
      try {
        const exact = await Notifications.getExactAlarmPermissionsAsync();
        exactAlarmGranted = exact.granted;
      } catch {
        exactAlarmGranted = true;
      }
    }
    return {
      granted: perm.status === 'granted',
      canAskAgain: perm.canAskAgain ?? true,
      exactAlarmGranted,
    };
  } catch {
    return { granted: false, canAskAgain: true, exactAlarmGranted: false };
  }
}

export async function ensureExactAlarmPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const current = await Notifications.getExactAlarmPermissionsAsync();
    if (current.granted) return true;
    const requested = await Notifications.requestExactAlarmPermissionsAsync();
    return requested.granted;
  } catch {
    return false;
  }
}

export async function ensureNotificationPermissions(): Promise<{
  granted: boolean;
  canAskAgain: boolean;
}> {
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') {
      return { granted: true, canAskAgain: true };
    }
    const requested = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
    return {
      granted: requested.status === 'granted',
      canAskAgain: requested.canAskAgain ?? false,
    };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

export async function openAppNotificationSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Ignore if OS settings intent cannot open
  }
}

export async function setupNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  const audioAttributes = {
    usage: Notifications.AndroidAudioUsage.NOTIFICATION,
    contentType: Notifications.AndroidAudioContentType.SONIFICATION,
  };

  for (const sound of SOUND_OPTIONS) {
    await Notifications.setNotificationChannelAsync(sound.channelId, {
      name: `Focus Complete (${sound.label})`,
      importance: Notifications.AndroidImportance.MAX,
      sound: sound.fileName,
      audioAttributes,
      vibrationPattern: [0, 300, 200, 300],
      enableVibrate: true,
      enableLights: true,
      lightColor: '#4F46E5',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });

    await Notifications.setNotificationChannelAsync(
      getSilentChannelId(sound.channelId),
      {
        name: `Focus Complete (${sound.label}, No Vibrate)`,
        importance: Notifications.AndroidImportance.MAX,
        sound: sound.fileName,
        audioAttributes,
        enableVibrate: false,
        vibrationPattern: [0],
        enableLights: true,
        lightColor: '#4F46E5',
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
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
}): Promise<{ id: string | null; error?: string }> {
  const perm = await ensureNotificationPermissions();
  if (!perm.granted) {
    return {
      id: null,
      error: perm.canAskAgain
        ? 'Notification permission was denied. Tap to grant permission.'
        : 'Notifications are blocked in Android Settings. Tap to open Settings and enable Notifications.',
    };
  }

  const fullState = await getNotificationPermissionState();
  const exactWarning = !fullState.exactAlarmGranted
    ? 'Exact Alarm permission is off. Tap here to allow "Alarms & reminders" so background timer alerts fire on time.'
    : undefined;

  await setupNotificationChannels();

  if (params.targetEndTimeMs <= Date.now() + 1000) {
    return { id: null, error: exactWarning };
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
        vibrate: params.vibrationEnabled ? [0, 300, 200, 300] : undefined,
        priority: Notifications.AndroidNotificationPriority.MAX,
        autoDismiss: true,
        data: { type: 'focus_complete', soundKey: sound.key },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(params.targetEndTimeMs),
        channelId,
        delivery: fullState.exactAlarmGranted ? 'alarmClock' : 'bestEffort',
      },
    });
    return { id, error: exactWarning };
  } catch (err) {
    return {
      id: null,
      error:
        err instanceof Error
          ? `Could not schedule focus alarm: ${err.message}`
          : 'Could not schedule focus alarm.',
    };
  }
}

export async function triggerForegroundCompletionAlert(params: {
  soundKey: string;
  vibrationEnabled: boolean;
  titleTemplate: string;
  bodyTemplate: string;
  durationMinutes: number;
  subjectName: string;
}): Promise<void> {
  const sound = getSoundOption(params.soundKey);
  if (params.vibrationEnabled && Platform.OS !== 'web') {
    Vibration.vibrate([0, 300, 200, 300]);
  }
  await previewSound(sound.key as SoundKey);

  try {
    const perm = await getNotificationPermissionState();
    if (!perm.granted) return;
    await setupNotificationChannels();
    const channelId = resolveChannelId(params.soundKey, params.vibrationEnabled);
    const title = formatNotificationText(params.titleTemplate, {
      durationMinutes: params.durationMinutes,
      subjectName: params.subjectName,
    });
    const body = formatNotificationText(params.bodyTemplate, {
      durationMinutes: params.durationMinutes,
      subjectName: params.subjectName,
    });
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: sound.fileName,
        vibrate: params.vibrationEnabled ? [0, 300, 200, 300] : undefined,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'focus_complete_fg', soundKey: sound.key },
      },
      trigger: Platform.OS === 'android' ? { channelId } : null,
    });
  } catch {
    // Sound + vibration already fired in foreground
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
  const perm = await ensureNotificationPermissions();
  if (!perm.granted) {
    return {
      ok: false,
      error: 'Notification permission is denied. Enable Notifications in Android Settings.',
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
        vibrate: params.vibrationEnabled ? [0, 300, 200, 300] : undefined,
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'focus_test', soundKey: sound.key },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + 3500),
        channelId,
        delivery: 'alarmClock',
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
