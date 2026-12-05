import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { radius, space } from '@/theme';
import { T } from './ui';

/** Shown on every booking/ticket screen so the demo can never be mistaken for real ticketing. */
export function DemoBanner() {
  const { t } = useTranslation();
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start', backgroundColor: '#5B1A8C', padding: space.md, borderRadius: radius }}>
      <Ionicons name="flask-outline" size={20} color="#fff" />
      <View style={{ flex: 1, gap: 2 }}>
        <T weight="bold" color="#fff">
          {t('book.demoTitle')}
        </T>
        <T size={13} color="#fff">
          {t('book.demoBody')}
        </T>
      </View>
    </View>
  );
}
