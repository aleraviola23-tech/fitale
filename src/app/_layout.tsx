import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Inter_800ExtraBold } from '@expo-google-fonts/inter/800ExtraBold';
import { RussoOne_400Regular } from '@expo-google-fonts/russo-one/400Regular';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Background } from '@/components/Background';
import { RestWatcher } from '@/components/RestWatcher';
import { SafeAreaFix } from '@/components/SafeAreaFix';
import { Splash } from '@/components/Splash';
import { SummarySheet } from '@/components/SummarySheet';
import { BG, LIME } from '@/components/theme';
import { useAutoUpdate } from '@/lib/autoUpdate';
import { DataProvider, useStore } from '@/lib/store';
import { UIContext } from '@/lib/ui-state';

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent', primary: LIME },
};

function Shell() {
  const { ready, data, flush } = useStore();
  useAutoUpdate(ready, flush);
  const [summaryId, setSummaryId] = useState<string | null>(null);
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    RussoOne_400Regular,
  });
  const [splash, setSplash] = useState(true);
  const hideSplash = useCallback(() => setSplash(false), []);
  const ui = useMemo(() => ({ showSplash: () => setSplash(true), showSummary: (id: string) => setSummaryId(id) }), []);
  const summary = summaryId ? data.history.find((h) => h.id === summaryId) : undefined;
  const loaded = fontsLoaded && ready;

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  if (!loaded) return <View style={styles.root} />;

  return (
    <UIContext.Provider value={ui}>
      <View style={styles.root}>
        <Background />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'none' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="exercise/[id]" />
          <Stack.Screen name="history/index" />
          <Stack.Screen name="history/[id]" />
          <Stack.Screen name="edit/workout/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="edit/exercise/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
        <RestWatcher />
        {summary && <SummarySheet session={summary} onClose={() => setSummaryId(null)} />}
        {splash && <Splash onDone={hideSplash} />}
      </View>
    </UIContext.Provider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SafeAreaFix>
        <ThemeProvider value={theme}>
          <DataProvider>
            <StatusBar style="light" />
            <Shell />
          </DataProvider>
        </ThemeProvider>
      </SafeAreaFix>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
});
