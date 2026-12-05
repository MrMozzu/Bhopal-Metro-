import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { DemoBanner } from '@/components/DemoBanner';
import { Button, ListRow, Notice, Screen, T, useStationName } from '@/components/ui';
import { formatInr } from '@/domain/booking';
import { getStation } from '@/domain/data';
import { useTickets } from '@/state/tickets';
import { colors } from '@/theme';

export default function Tickets() {
  const { t } = useTranslation();
  const name = useStationName();
  const tickets = useTickets((s) => s.tickets);

  return (
    <Screen>
      <DemoBanner />
      {tickets.length === 0 && <Notice>{t('tickets.empty')}</Notice>}
      {tickets.length > 0 && (
        <View style={styles.list}>
          {tickets.map((tk, i) => (
            <View key={tk.id}>
              {i > 0 && <View style={styles.sep} />}
              <ListRow onPress={() => router.push({ pathname: '/ticket/[id]', params: { id: tk.id } })}>
                <Ionicons name="qr-code-outline" size={26} color="#5B1A8C" />
                <View style={{ flex: 1 }}>
                  <T weight="bold">
                    {name(getStation(tk.from))} {tk.type === 'return' ? '⇄' : '→'} {name(getStation(tk.to))}
                  </T>
                  <T size={13} color={colors.muted}>
                    {formatInr(tk.amountPaise)} · {new Date(tk.issuedAt).toLocaleDateString()} · {t('tickets.watermarkShort')}
                  </T>
                </View>
              </ListRow>
            </View>
          ))}
        </View>
      )}
      <Button icon="add" label={t('tickets.buy')} onPress={() => router.push('/book')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: 10, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 52 },
});
