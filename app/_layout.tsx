import { Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider } from '@/theme/ThemeContext';
import { useTheme } from '@/hooks/useTheme';
import { useDatabaseReady } from '@/hooks/useDatabaseReady';
import { AppLockProvider, useAppLock } from '@/lock/AppLockContext';
import { LockScreen } from '@/components/LockScreen';

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AppLockProvider>
        <RootLayoutInner />
      </AppLockProvider>
    </ThemeProvider>
  );
}

function RootLayoutInner() {
  const { colors, scheme } = useTheme();
  const { ready, error } = useDatabaseReady();
  const { locked } = useAppLock();

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '700', marginBottom: 6 }}>
          Couldn't start the database
        </Text>
        <Text style={{ color: colors.inkSoft, fontSize: 13, textAlign: 'center' }}>
          {error.message}
        </Text>
      </View>
    );
  }

  if (!ready) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator color={colors.sale} />
      </View>
    );
  }

  // The navigator stays mounted while locked so an in-progress sale/purchase cart and the current screen survive a
  // lock; the lock screen is an opaque overlay on top, and the content underneath is blocked from touches and
  // screen readers.
  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View
        style={styles.fill}
        pointerEvents={locked ? 'none' : 'auto'}
        importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={locked}
      >
        <Stack screenOptions={{ headerShown: false }} />
      </View>
      {locked ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]}>
          <LockScreen />
        </View>
      ) : null}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
});
