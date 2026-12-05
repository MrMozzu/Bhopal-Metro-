import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { DemoBanner } from '@/components/DemoBanner';
import { StationPicker } from '@/components/StationPicker';
import { Button, Card, Notice, Row, Screen, Segmented, SectionTitle, SourceInfo, T } from '@/components/ui';
import { formatInr, pricePaise, type TicketType } from '@/domain/booking';
import { fares, getStation } from '@/domain/data';
import { createOrder, PAYMENT_API_URL } from '@/services/payments';
import { useApp } from '@/state/store';
import { colors, space } from '@/theme';

export default function Book() {
  const { t } = useTranslation();
  const { from, to, setFrom, setTo } = useApp();
  const [type, setType] = useState<TicketType>('single');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const price = from && to ? pricePaise(fares, from, to, type) : null;
  const single = from && to ? pricePaise(fares, from, to, 'single') : null;
  const closed = [from, to].map((id) => (id ? getStation(id) : undefined)).find((s) => s && s.status !== 'OPERATIONAL');

  const pay = async () => {
    if (!from || !to || price === null) return;
    setBusy(true);
    setError(null);
    try {
      const order = await createOrder(from, to, type);
      router.push({
        pathname: '/checkout',
        params: { orderId: order.orderId, amountPaise: String(order.amountPaise), keyId: order.keyId, from, to, type },
      });
    } catch (e) {
      const m = (e as Error).message;
      setError(m === 'not_configured' ? t('book.notConfigured') : m === 'unreachable' ? t('book.unreachable', { url: PAYMENT_API_URL }) : m);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <DemoBanner />

      <Card>
        <StationPicker label={t('home.from')} value={from} onChange={setFrom} />
        <StationPicker label={t('home.to')} value={to} onChange={setTo} />
      </Card>

      <SectionTitle>{t('book.ticketType')}</SectionTitle>
      <Segmented
        value={type}
        onChange={setType}
        options={[
          { value: 'single', label: t('book.single') },
          { value: 'return', label: t('book.return') },
        ]}
      />

      {closed && <Notice tone="warn">{t('book.closed')}</Notice>}
      {from && to && from === to && <Notice>{t('plan.same')}</Notice>}

      {price !== null && (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T size={15} color={colors.muted}>
              {t('book.total')}
            </T>
            <T weight="bold" size={28}>
              {formatInr(price)}
            </T>
          </Row>
          {type === 'return' && single !== null && (
            <T size={13} color={colors.muted}>
              {t('book.returnRule', { pct: fares.discounts.return_journey_ticket_pct })}
            </T>
          )}
          <T size={13} color={colors.muted}>
            {t('book.priceServer')}
          </T>
          <View style={{ marginTop: space.sm }}>
            {busy ? <ActivityIndicator color={colors.primary} /> : <Button icon="card-outline" label={t('book.pay', { amount: formatInr(price) })} onPress={pay} />}
          </View>
          {error && <Notice tone="warn">{error}</Notice>}
        </Card>
      )}

      <Card>
        <SectionTitle>{t('book.testCardTitle')}</SectionTitle>
        <T size={15}>{t('book.testCard')}</T>
        <T weight="bold" size={18} selectable>
          4100 2800 0000 1007
        </T>
        <T size={13} color={colors.muted}>
          {t('book.testCardNote')}
        </T>
      </Card>

      <SourceInfo sources={[fares.source, fares.discounts.source]} verifiedOn={fares.verified_on} />
    </Screen>
  );
}
