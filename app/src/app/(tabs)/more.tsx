import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Card, ListRow, Screen, Segmented, SectionTitle, T } from '@/components/ui';
import { useApp } from '@/state/store';
import { colors } from '@/theme';

export default function More() {
  const { t } = useTranslation();
  const { lang, setLang } = useApp();
  const items: { label: string; icon: keyof typeof Ionicons.glyphMap; href: Href }[] = [
    { label: t('more.tickets'), icon: 'qr-code-outline', href: '/tickets' },
    { label: t('more.timetable'), icon: 'time-outline', href: '/timetable' },
    { label: t('more.fares'), icon: 'cash-outline', href: '/fares' },
    { label: t('more.notices'), icon: 'megaphone-outline', href: '/notices' },
    { label: t('more.geoMap'), icon: 'map-outline', href: '/geo-map' },
    { label: t('more.about'), icon: 'shield-checkmark-outline', href: '/about' },
  ];
  return (
    <Screen>
      <Card>
        <SectionTitle>{t('common.language')}</SectionTitle>
        <Segmented
          value={lang}
          onChange={setLang}
          options={[
            { value: 'en', label: 'English' },
            { value: 'hi', label: 'हिन्दी' },
          ]}
        />
      </Card>
      <View style={styles.list}>
        {items.map((it, i) => (
          <View key={it.label}>
            {i > 0 && <View style={styles.sep} />}
            <ListRow onPress={() => router.push(it.href)}>
              <Ionicons name={it.icon} size={22} color={colors.primary} />
              <T size={17} style={{ flex: 1 }}>
                {it.label}
              </T>
            </ListRow>
          </View>
        ))}
      </View>
      <T size={13} color={colors.muted}>
        {t('about.disclaimer')}
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: 10, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 52 },
});
