import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Notice, Row, Screen, SectionTitle, SourceInfo, T, useStationName } from '@/components/ui';
import { fares, getStation, lineStations } from '@/domain/data';
import { fareFor } from '@/domain/schedule';
import { colors, space } from '@/theme';

export default function Fares() {
  const { t } = useTranslation();
  const name = useStationName();

  // Stations in the fare chart, in line order.
  const ids = useMemo(() => {
    const inMatrix = new Set(fares.matrix.flatMap((e) => [e.from, e.to]));
    return lineStations('orange')
      .concat(lineStations('blue'))
      .map((s) => s.id)
      .filter((id, i, a) => inMatrix.has(id) && a.indexOf(id) === i);
  }, []);
  const [from, setFrom] = useState(ids[0]);

  if (fares.status !== 'PUBLISHED') {
    return (
      <Screen>
        <Notice>{t('common.notPublished')}</Notice>
      </Screen>
    );
  }

  const d = fares.discounts;
  return (
    <Screen>
      <Notice tone="warn">{t('fares.confirm')}</Notice>

      <SectionTitle>{t('fares.from')}</SectionTitle>
      <View style={styles.chips}>
        {ids.map((id) => {
          const active = id === from;
          return (
            <Pressable
              key={id}
              onPress={() => setFrom(id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.chip, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
            >
              <T size={14} weight="bold" color={active ? colors.primaryText : colors.text}>
                {name(getStation(id))}
              </T>
            </Pressable>
          );
        })}
      </View>

      <Card style={{ gap: 0, paddingVertical: space.sm }}>
        {ids
          .filter((id) => id !== from)
          .map((id) => {
            const f = fareFor(fares, from, id);
            return (
              <Row key={id} style={styles.fareRow}>
                <T size={16} style={{ flex: 1 }}>
                  {name(getStation(id))}
                </T>
                {f?.asymmetric && <Ionicons name="warning-outline" size={18} color={colors.warn} accessibilityLabel={t('plan.fareAsymmetric')} />}
                <T weight="bold" size={18}>
                  {f ? `₹${f.fareInr}` : t('common.notAvailable')}
                </T>
              </Row>
            );
          })}
      </Card>
      {fares.known_issues.some((i) => i.from === from || i.to === from) && <Notice tone="warn">{t('plan.fareAsymmetric')}</Notice>}
      <T size={13} color={colors.muted}>
        {t('fares.appliesTo', { who: fares.applies_to })}
      </T>
      <SourceInfo sources={[fares.source]} verifiedOn={fares.verified_on} />

      <Card>
        <SectionTitle>{t('fares.discounts')}</SectionTitle>
        <T>{t('fares.returnTicket', { pct: d.return_journey_ticket_pct })}</T>
        <T>{t('fares.groupTicket', { pct: d.group_ticket_pct })}</T>
        <T size={13} color={colors.muted}>
          {d.note}
        </T>
        <T weight="bold" style={{ marginTop: space.sm }}>
          {t('fares.wallet')}
        </T>
        {d.wallet_recharge_benefit.map((w) => (
          <T key={w.min_inr}>{t('fares.walletRow', { min: w.min_inr, max: w.max_inr, pct: w.benefit_pct })}</T>
        ))}
        <SourceInfo sources={[d.source]} verifiedOn={fares.verified_on} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  fareRow: { minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
