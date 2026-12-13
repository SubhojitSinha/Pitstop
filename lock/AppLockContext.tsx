import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, AppStateStatus, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { hasPinSet, isBiometricEnabled } from '@/lib/appLock';

type Phase = 'checking' | 'locked' | 'unlocked' | 'error';

/** The app only re-locks if it was in the background for longer than this. Short trips (system sheets) don't lock. */
const LOCK_GRACE_MS = 15_000;

interface AppLockContextValue {
  locked: boolean;
  pinEnabled: boolean;
  biometricEnabled: boolean;
  unlock: () => void;
  /** Re-reads the PIN/biometric flags from storage without forcing a (re)lock — call after changing them in Settings. */
  refresh: () => Promise<void>;
  /**
   * Runs a task that deliberately leaves the app (share sheet, file picker) without re-locking when the user
   * comes back, however long they take.
   */
  runWithoutLock: <T>(task: () => Promise<T>) => Promise<T>;
}

const AppLockContext = createContext<AppLockContextValue | null>(null);

export function AppLockProvider({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('checking');
  const [pinEnabled, setPinEnabled] = useState(false);
  const [biometricEnabled, setBiometricEnabledState] = useState(false);
  const appState = useRef(AppState.currentState);
  const backgroundedAt = useRef<number | null>(null);
  const suspendCount = useRef(0);

  const refreshFlags = useCallback(async (): Promise<boolean> => {
    const [pin, biometric] = await Promise.all([hasPinSet(), isBiometricEnabled()]);
    setPinEnabled(pin);
    setBiometricEnabledState(biometric);
    return pin;
  }, []);

  const startup = useCallback(() => {
    setPhase('checking');
    refreshFlags().then(
      (pin) => setPhase(pin ? 'locked' : 'unlocked'),
      // Storage failed to answer. Never fall through to "unlocked" here — that would skip a PIN the user set —
      // show a retry screen instead of leaving a blank, frozen app.
      () => setPhase('error')
    );
  }, [refreshFlags]);

  useEffect(() => {
    startup();
  }, [startup]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next: AppStateStatus) => {
      // 'inactive' is transient (iOS notification shade, Face ID sheet, call banners) — only a real
      // background trip counts, and only if it lasted longer than the grace period.
      if (next === 'background') {
        if (backgroundedAt.current === null) backgroundedAt.current = Date.now();
      } else if (next === 'active') {
        const left = backgroundedAt.current;
        backgroundedAt.current = null;
        if (left !== null && pinEnabled && suspendCount.current === 0 && Date.now() - left > LOCK_GRACE_MS) {
          setPhase('locked');
        }
      }
      appState.current = next;
    });
    return () => subscription.remove();
  }, [pinEnabled]);

  const runWithoutLock = useCallback(async <T,>(task: () => Promise<T>): Promise<T> => {
    suspendCount.current += 1;
    try {
      return await task();
    } finally {
      // Release on the next tick so the 'active' event from returning to the app is still treated as suspended.
      setTimeout(() => {
        suspendCount.current = Math.max(0, suspendCount.current - 1);
      }, 1000);
    }
  }, []);

  const value = useMemo<AppLockContextValue>(
    () => ({
      locked: phase === 'locked',
      pinEnabled,
      biometricEnabled,
      unlock: () => setPhase('unlocked'),
      refresh: async () => {
        await refreshFlags();
      },
      runWithoutLock,
    }),
    [phase, pinEnabled, biometricEnabled, refreshFlags, runWithoutLock]
  );

  // Render nothing for one tick while the stored PIN/biometric flags load, to
  // avoid a flash of the unlocked app before we know whether to lock it.
  if (phase === 'checking') return null;
  if (phase === 'error') return <StartupError onRetry={startup} />;

  return <AppLockContext.Provider value={value}>{children}</AppLockContext.Provider>;
}

function StartupError({ onRetry }: { onRetry: () => void }) {
  const { colors, radius } = useTheme();
  return (
    <View style={[styles.errorWrap, { backgroundColor: colors.bg }]}>
      <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '700', marginBottom: 6 }}>Couldn’t open Pitstop</Text>
      <Text style={{ color: colors.inkSoft, fontSize: 13, textAlign: 'center', marginBottom: 20 }}>
        Secure storage didn’t respond, so the app lock couldn’t be checked. Your data is safe.
      </Text>
      <Pressable
        onPress={onRetry}
        style={[styles.retry, { backgroundColor: colors.ink, borderRadius: radius.control }]}
      >
        <Text style={{ color: colors.bg, fontWeight: '700', fontSize: 14 }}>Try again</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  errorWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  retry: { paddingVertical: 12, paddingHorizontal: 28 },
});

export function useAppLock(): AppLockContextValue {
  const ctx = useContext(AppLockContext);
  if (!ctx) {
    throw new Error('useAppLock must be used within an AppLockProvider');
  }
  return ctx;
}
