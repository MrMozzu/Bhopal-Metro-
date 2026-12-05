import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { Pressable, View, type ColorValue } from 'react-native';
import { Logo } from '@/components/Logo';
import { T } from '@/components/ui';
import { useApp } from '@/state/store';
import { colors } from '@/theme';

function LangToggle() {
  const lang = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);
  const next = lang === 'en' ? 'hi' : 'en';
  return (
    <Pressable
      onPress={() => setLang(next)}
      accessibilityRole="button"
      accessibilityLabel={next === 'hi' ? 'हिन्दी में बदलें' : 'Switch to English'}
      style={{ minWidth: 48, minHeight: 44, marginRight: 8, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderColor: colors.primary }}
    >
      <T weight="bold" size={15} color={colors.primary}>
        {next === 'hi' ? 'हिन्दी' : 'English'}
      </T>
    </Pressable>
  );
}

type IconName = keyof typeof Ionicons.glyphMap;
const icon = (name: IconName) => ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

export default function TabsLayout() {
  const { t } = useTranslation();
  useApp((s) => s.lang);
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTitle: ({ children }) => (
          <T weight="bold" size={19}>
            {children}
          </T>
        ),
        headerRight: () => <LangToggle />,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('appName'),
          tabBarLabel: t('tabs.home'),
          tabBarIcon: icon('home-outline'),
          headerLeft: () => (
            <View style={{ marginLeft: 16 }}>
              <Logo size={32} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="map" options={{ title: t('tabs.map'), tabBarIcon: icon('git-network-outline') }} />
      <Tabs.Screen name="stations" options={{ title: t('tabs.stations'), tabBarIcon: icon('list-outline') }} />
      <Tabs.Screen name="plan" options={{ title: t('plan.title'), tabBarLabel: t('tabs.plan'), tabBarIcon: icon('navigate-outline') }} />
      <Tabs.Screen name="more" options={{ title: t('more.title'), tabBarIcon: icon('ellipsis-horizontal-circle-outline') }} />
    </Tabs>
  );
}
