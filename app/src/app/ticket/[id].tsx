import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { DemoBanner } from '@/components/DemoBanner';
import { Button, Card, Notice, Row, Screen, T, useStationName } from '@/components/ui';
import { formatInr, ticketQrPayload } from '@/domain/booking';
import { getStation } from '@/domain/data';
import { useTickets } from '@/state/tickets';
import { colors, space } from '@/theme';

export default function TicketView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const name = useStationName();
  const ticket = useTickets((s) => s.tickets.find((x) => x.id === id));
  const remove = useTickets((s) => s.remove);

  if (!ticket) {
    return (
      <Screen>
        <Notice>{t('tickets.notFound')}</Notice>
      </Screen>
    );
  }

  return (
    <Screen>
      <DemoBanner />
      <Card style={{ alignItems: 'center', overflow: 'hidden' }}>
        <T weight="bold" size={20} style={{ textAlign: 'center' }}>
          {name(getStation(ticket.from))} {ticket.type === 'return' ? '⇄' : '→'} {name(getStation(ticket.to))}
        </T>
        <T color={colors.muted}>
          {ticket.type === 'return' ? t('book.return') : t('book.single')} · {formatInr(ticket.amountPaise)}
        </T>
        <View style={{ padding: space.md, backgroundColor: '#fff', marginVertical: space.sm }}>
          <QRCode value={ticketQrPayload(ticket)} size={220} color="#5B1A8C" />
        </View>
        {/* Watermark across the ticket */}
        <View pointerEvents="none" style={styles.watermarkWrap}>
          <T weight="bold" size={30} color="rgba(164,38,44,0.28)" style={styles.watermark}>
            {t('tickets.watermark')}
          </T>
        </View>
        <T weight="bold" color={colors.danger} style={{ textAlign: 'center' }}>
          {t('tickets.notValid')}
        </T>
      </Card>

      <Card>
        <Field label={t('tickets.issued')} value={new Date(ticket.issuedAt).toLocaleString()} />
        <Field label={t('tickets.order')} value={ticket.orderId} />
        <Field label={t('tickets.payment')} value={ticket.paymentId} />
        <Field label={t('tickets.signature')} value={ticket.sig} />
        <T size={13} color={colors.muted}>
          {t('tickets.signedNote')}
        </T>
      </Card>

      <Button
        variant="secondary"
        icon="trash-outline"
        label={t('tickets.delete')}
        onPress={() =>
          Alert.alert(t('tickets.delete'), t('tickets.deleteConfirm'), [
            { text: t('common.cancel'), style: 'cancel' },
            {
              text: t('tickets.delete'),
              style: 'destructive',
              onPress: () => {
                remove(ticket.id);
                router.back();
              },
            },
          ])
        }
      />
    </Screen>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <T size={13} color={colors.muted}>
        {label}
      </T>
      <T size={13} selectable style={{ flex: 1, textAlign: 'right', marginLeft: space.md }}>
        {value}
      </T>
    </Row>
  );
}

const styles = StyleSheet.create({
  watermarkWrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  watermark: { transform: [{ rotate: '-28deg' }], textAlign: 'center', width: 420 },
});
