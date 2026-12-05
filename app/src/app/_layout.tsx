import '@/i18n';
import { NotoSansDevanagari_400Regular, NotoSansDevanagari_700Bold, useFonts } from '@expo-google-fonts/noto-sans-devanagari';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { T } from '@/components/ui';
import { useApp } from '@/state/store';
import { colors } from '@/theme';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  const [loaded, error] = useFonts({ NotoSansDevanagari_400Regular, NotoSansDevanagari_700Bold });
  const { t } = useTranslation();
  useApp((s) => s.lang); // re-render headers when the language changes

  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.card },
          headerTintColor: colors.primary,
          headerTitle: ({ children }) => (
            <T weight="bold" size={18}>
              {children}
            </T>
          ),
          contentStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="station/[id]" options={{ title: '' }} />
        <Stack.Screen name="timetable" options={{ title: t('timetable.title') }} />
        <Stack.Screen name="fares" options={{ title: t('fares.title') }} />
        <Stack.Screen name="notices" options={{ title: t('notices.title') }} />
        <Stack.Screen name="geo-map" options={{ title: t('geo.title') }} />
        <Stack.Screen name="about" options={{ title: t('about.title') }} />
        <Stack.Screen name="book" options={{ title: t('book.title') }} />
        <Stack.Screen name="checkout" options={{ title: 'Razorpay (TEST)', gestureEnabled: false }} />
        <Stack.Screen name="tickets" options={{ title: t('tickets.title') }} />
        <Stack.Screen name="ticket/[id]" options={{ title: t('tickets.title') }} />
      </Stack>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
