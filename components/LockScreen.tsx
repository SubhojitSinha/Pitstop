import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View, Vibration } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTheme } from '@/hooks/useTheme';
import { verifyPin } from '@/lib/appLock';
import { useAppLock } from '@/lock/AppLockContext';
import { PinPad } from '@/components/PinPad';

const PIN_LENGTH = 4;
/** If the system biometric prompt never answers (interrupted/dismissed), give up so the button isn't stuck. */
const BIOMETRIC_TIMEOUT_MS = 15_000;

export function LockScreen() {
  const { colors } = useTheme();
  const { biometricEnabled, unlock } = useAppLock();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const attemptedAutoBiometric = useRef(false);
  const busyRef = useRef(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  async function tryBiometric() {
    if (busyRef.current) return; // a prompt is already showing — never stack a second one
    busyRef.current = true;
    setBiometricBusy(true);
    setMessage(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const hardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hardware || !enrolled) return;

      const timedOut = new Promise<'timeout'>((resolve) => {
        timer = setTimeout(() => resolve('timeout'), BIOMETRIC_TIMEOUT_MS);
      });
      const outcome = await Promise.race([
        LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Pitstop' }),
        timedOut,
      ]);
      if (outcome === 'timeout') {
        LocalAuthentication.cancelAuthenticate().catch(() => {});
        if (mounted.current) setMessage('Fingerprint check timed out. Use your PIN or try again.');
      } else if (outcome.success) {
        unlock();
      }
    } catch {
      if (mounted.current) setMessage('Fingerprint check failed. Use your PIN or try again.');
    } finally {
      if (timer) clearTimeout(timer);
      busyRef.current = false;
      if (mounted.current) setBiometricBusy(false);
    }
  }

  useEffect(() => {
    // Only auto-prompt while the app is actually in the foreground; a prompt shown from the background gets dismissed
    // by the OS and can leave the screen waiting on it.
    if (biometricEnabled && !attemptedAutoBiometric.current && AppState.currentState === 'active') {
      attemptedAutoBiometric.current = true;
      tryBiometric();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [biometricEnabled]);

  useEffect(() => {
    if (pin.length !== PIN_LENGTH) return;
    let cancelled = false;
    verifyPin(pin)
      .then((ok) => {
        if (cancelled) return;
        if (ok) {
          unlock();
          return;
        }
        failPin('Incorrect PIN');
      })
      .catch(() => {
        // Storage/crypto failed — clear the pad instead of leaving four dots stuck on screen.
        if (!cancelled) failPin("Couldn't check the PIN. Try again.");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  function failPin(text: string) {
    setError(true);
    setMessage(text);
    Vibration.vibrate(200);
    resetTimer.current = setTimeout(() => {
      if (!mounted.current) return;
      setPin('');
      setError(false);
      setMessage(null);
    }, 400);
  }

  function press(key: string) {
    if (key === '') return;
    if (key === 'back') {
      setPin((p) => p.slice(0, -1));
      return;
    }
    if (pin.length >= PIN_LENGTH) return;
    setPin((p) => p + key);
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.center}>
        <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '700', marginBottom: 4 }}>Enter PIN</Text>
        <Text style={{ color: error || message ? colors.danger : colors.inkSoft, fontSize: 13, marginBottom: 24 }}>
          {message ?? 'Unlock Pitstop to continue'}
        </Text>

        <PinPad length={PIN_LENGTH} value={pin} error={error} onPress={press} />

        {biometricEnabled ? (
          <Pressable onPress={tryBiometric} disabled={biometricBusy} style={styles.biometricButton} hitSlop={8}>
            <Ionicons name="finger-print-outline" size={20} color={colors.inkSoft} />
            <Text style={{ color: colors.inkSoft, fontSize: 13, fontWeight: '600' }}>Use Face ID / Fingerprint</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  biometricButton: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 28, padding: 8 },
});
