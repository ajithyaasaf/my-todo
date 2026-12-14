import '../../global.css';
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, Text, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as Notifications from 'expo-notifications';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import migrations from '../../drizzle/migrations';
import { db } from '../db/client';
import { useThemePalette } from '../hooks/useThemePalette';
import { silentCheckForOtaOnLaunch } from '../services/ota';
import { useAppStore } from '../store/useAppStore';

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const palette = useThemePalette();

  const isHydrated = useAppStore((s) => s.isHydrated);
  const activeTimerStatus = useAppStore((s) => s.activeTimer?.status ?? null);
  const hydrateApp = useAppStore((s) => s.hydrateApp);
  const reconcileOnForeground = useAppStore((s) => s.reconcileOnForeground);
  const tickTimer = useAppStore((s) => s.tickTimer);
  const onNetworkReconnect = useAppStore((s) => s.onNetworkReconnect);

  const hydratedRef = useRef(false);
  const wasConnectedRef = useRef<boolean | null>(null);

  useEffect(() => {
    if (success && !hydratedRef.current) {
      hydratedRef.current = true;
      void hydrateApp();
      void silentCheckForOtaOnLaunch();
    }
  }, [success, hydrateApp]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void reconcileOnForeground();
      }
    });
    const notifSub = Notifications.addNotificationReceivedListener(() => {
      void reconcileOnForeground();
    });
    const responseSub = Notifications.addNotificationResponseReceivedListener(() => {
      void reconcileOnForeground();
    });
    return () => {
      subscription.remove();
      notifSub.remove();
      responseSub.remove();
    };
  }, [reconcileOnForeground]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      const connected = Boolean(
        state.isConnected && state.isInternetReachable !== false
      );
      if (connected && wasConnectedRef.current === false) {
        onNetworkReconnect();
      }
      wasConnectedRef.current = connected;
    });
    return () => unsub();
  }, [onNetworkReconnect]);

  useEffect(() => {
    if (activeTimerStatus !== 'running') return;
    const interval = setInterval(() => {
      void tickTimer();
    }, 300);
    return () => clearInterval(interval);
  }, [activeTimerStatus, tickTimer]);

  if (error) {
    return (
      <SafeAreaProvider>
        <View
          style={{
            flex: 1,
            backgroundColor: palette.canvas,
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <Text
            style={{
              color: palette.danger,
              fontSize: 16,
              fontWeight: '700',
              marginBottom: 8,
            }}
          >
            Database Initialization Error
          </Text>
          <Text style={{ color: palette.textSecondary, textAlign: 'center' }}>
            {error.message}
          </Text>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!success || !isHydrated) {
    return (
      <SafeAreaProvider>
        <View
          style={{
            flex: 1,
            backgroundColor: palette.canvas,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
          }}
        >
          <ActivityIndicator size="large" color={palette.accent} />
          <Text style={{ color: palette.textMuted, fontSize: 14, fontWeight: '600' }}>
            Preparing FocusFlow...
          </Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={palette.mode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: palette.canvas },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="modals/task-editor"
            options={{
              presentation: 'modal',
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="modals/session-history"
            options={{
              presentation: 'modal',
              headerShown: false,
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
