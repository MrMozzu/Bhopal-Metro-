# Demo payment server (Razorpay TEST mode)

Issues **demo tickets only, not valid for travel**. It refuses live Razorpay keys.

## Why a server is needed

| Job | Why it can't be in the app |
|---|---|
| Hold the Razorpay **key secret** | Anything shipped in an app can be extracted. |
| **Calculate the price** from `data/fares.json` | A modified app could otherwise ask to pay ₹1. |
| **Verify the payment signature** (`HMAC_SHA256(order_id + "|" + payment_id, secret)`) | This is the only proof the payment really happened. |
| **Sign the ticket** for the QR code | A gate reader can then detect edited tickets. |

## Setup (about 10 minutes, once)

1. **Get free Razorpay test keys:** sign up at razorpay.com, switch the dashboard to **Test Mode**, then go to *Account & Settings → API Keys → Generate Test Key*. Test mode needs no KYC.
2. Create the server's env file:
   ```
   cd payment-server
   copy .env.example .env
   ```
   Paste your `rzp_test_...` key ID and secret into `.env`. **Never commit `.env`.** It's already ignored by git.
3. Start the server:
   ```
   npm start
   ```
   It prints a line like `EXPO_PUBLIC_PAYMENT_API_URL=http://192.168.1.5:4000`.
4. Create `app/.env` containing that line, then restart Expo with `npx expo start --clear`.
5. The phone and the laptop must be on the **same Wi-Fi**. If the phone can't connect, allow Node through Windows Firewall when it asks.

## Testing a payment

On the payment screen, pay by card with **4100 2800 0000 1007**, any future expiry date and any CVV. This card comes from Razorpay's test-card docs. No money moves. The payment then appears under *Transactions* in your Razorpay **test** dashboard, which is useful to show evaluators.

## API

- `GET /health`
- `POST /orders` `{from, to, type: "single"|"return"}` → `{orderId, amountPaise, keyId}`
- `POST /verify` `{orderId, paymentId, signature}` → `{verified, ticket}`

Orders are kept in memory, so a restart forgets unpaid orders. That's fine for a demo. A production system would use a database, Razorpay webhooks, and MPMRCL's ticketing backend.

`npm test` checks the pricing rules against the real fare chart.
