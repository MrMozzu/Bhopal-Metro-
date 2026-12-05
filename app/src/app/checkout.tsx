import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';
import { Button, Notice, T, useStationName } from '@/components/ui';
import type { TicketType } from '@/domain/booking';
import { getStation } from '@/domain/data';
import { verifyPayment } from '@/services/payments';
import { useTickets } from '@/state/tickets';
import { colors, space } from '@/theme';

type Msg =
  | { type: 'success'; razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
  | { type: 'failed'; error?: { description?: string } }
  | { type: 'dismissed' };

/** Razorpay Standard Checkout (TEST mode) inside a WebView, so it runs in Expo Go. */
export default function Checkout() {
  const { t } = useTranslation();
  const name = useStationName();
  const p = useLocalSearchParams<{ orderId: string; amountPaise: string; keyId: string; from: string; to: string; type: TicketType }>();
  const add = useTickets((s) => s.add);
  const [phase, setPhase] = useState<'paying' | 'verifying' | 'failed'>('paying');
  const [error, setError] = useState<string | null>(null);
  const handled = useRef(false);

  const html = useMemo(() => {
    const options = {
      key: p.keyId,
      amount: p.amountPaise,
      currency: 'INR',
      name: 'Bhopal Metro (DEMO)',
      description: `DEMO ${p.type} ticket: ${name(getStation(p.from))} to ${name(getStation(p.to))}`,
      order_id: p.orderId,
      theme: { color: '#0D3B78' },
      notes: { demo: 'true' },
    };
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://checkout.razorpay.com/v1/checkout.js"></script></head>
<body style="margin:0;background:#0D3B78;color:#fff;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh">
<p>Opening Razorpay (test mode)…</p>
<script>
  function send(o){ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
  var o = ${JSON.stringify(options)};
  o.handler = function(r){ send({ type:'success', razorpay_payment_id:r.razorpay_payment_id, razorpay_order_id:r.razorpay_order_id, razorpay_signature:r.razorpay_signature }); };
  o.modal = { ondismiss: function(){ send({ type:'dismissed' }); }, confirm_close: true };
  var rzp = new Razorpay(o);
  rzp.on('payment.failed', function(r){ send({ type:'failed', error:{ description: r.error && r.error.description } }); });
  rzp.open();
</script></body></html>`;
  }, [p.keyId, p.amountPaise, p.orderId, p.type, p.from, p.to, name]);

  const onMessage = async (e: WebViewMessageEvent) => {
    let msg: Msg;
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === 'dismissed') {
      if (!handled.current) router.back();
      return;
    }
    if (msg.type === 'failed') {
      // Razorpay lets the user retry inside the sheet; we only record the reason.
      setError(msg.error?.description ?? t('checkout.failed'));
      return;
    }
    if (msg.type === 'success' && !handled.current) {
      handled.current = true;
      setPhase('verifying');
      try {
        // The server verifies the signature against ITS order id before issuing a ticket.
        const ticket = await verifyPayment(p.orderId, msg.razorpay_payment_id, msg.razorpay_signature);
        add(ticket);
        router.replace({ pathname: '/ticket/[id]', params: { id: ticket.id } });
      } catch (err) {
        setPhase('failed');
        setError((err as Error).message === 'unreachable' ? t('checkout.verifyUnreachable') : t('checkout.verifyFailed'));
      }
    }
  };

  if (phase !== 'paying') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: space.lg, gap: space.md, justifyContent: 'center' }}>
        {phase === 'verifying' ? (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <T style={{ textAlign: 'center' }}>{t('checkout.verifying')}</T>
          </>
        ) : (
          <>
            <Notice tone="warn">{error}</Notice>
            <Button label={t('checkout.back')} onPress={() => router.back()} />
          </>
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#0D3B78' }}>
      <WebView
        source={{ html, baseUrl: 'https://checkout.razorpay.com' }}
        originWhitelist={['*']}
        onMessage={onMessage}
        javaScriptEnabled
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(req: WebViewNavigation) => {
          // Bank/UPI apps (upi://, intent://) open outside the WebView.
          if (/^(https?:|about:|data:|blob:)/.test(req.url)) return true;
          Linking.openURL(req.url).catch(() => {});
          return false;
        }}
        startInLoadingState
        renderLoading={() => <ActivityIndicator style={{ flex: 1 }} color="#fff" />}
      />
      {error && (
        <View style={{ padding: space.md, backgroundColor: colors.card }}>
          <T size={13} color={colors.danger}>
            {error}
          </T>
        </View>
      )}
    </View>
  );
}
