# bbs-pesapal-sdk

Typed Node.js client for the [Pesapal API 3.0](https://developer.pesapal.com/) —
payments, transaction status, IPN registration, refunds and order cancellation.

- Zero dependencies. Uses the global `fetch` (Node 18+).
- Fully typed request/response shapes.
- Per-instance token caching (Pesapal tokens live ~5 minutes).
- One error type, `PesapalApiError`, that tells you whether the failure was the
  network, the request, or a business rejection.

## Install

```sh
npm install bbs-pesapal-sdk
```

## Quick start

```ts
import { PesapalClient } from 'bbs-pesapal-sdk'

const pesapal = new PesapalClient({
  consumerKey: process.env.PESAPAL_CONSUMER_KEY!,
  consumerSecret: process.env.PESAPAL_CONSUMER_SECRET!,
  environment: 'sandbox', // or 'live'
})

// 1. Register your IPN URL once, then persist the id.
const { ipn_id } = await pesapal.registerIpn('https://example.com/ipn')

// 2. Create a payment and redirect the customer.
const order = await pesapal.submitOrder({
  id: 'ORDER-1001',
  amount: 1500,
  currency: 'KES',
  description: 'Order #1001',
  callbackUrl: 'https://example.com/checkout/callback',
  notificationId: ipn_id,
  billing: { email_address: 'customer@example.com' },
})
// → redirect the customer to order.redirect_url

// 3. Confirm the outcome (the IPN/callback never carry the status).
const status = await pesapal.getTransactionStatus(order.order_tracking_id)
if (status.status_code === 1) {
  // 0 = INVALID, 1 = COMPLETED, 2 = FAILED, 3 = REVERSED
}
```

## Configuration

| Option           | Type                     | Description                                                        |
| ---------------- | ------------------------ | ----------------------------------------------------------------- |
| `consumerKey`    | `string`                 | Merchant consumer key.                                            |
| `consumerSecret` | `string`                 | Merchant consumer secret.                                         |
| `environment`    | `'sandbox' \| 'live'`    | Selects the Pesapal base URL. Ignored when `baseUrl` is provided. |
| `baseUrl`        | `string`                 | Overrides the base URL (e.g. a proxy or a mock server in tests).  |

Provide either `environment` or `baseUrl`; the constructor throws if neither is set.

## Methods

| Method                                    | Pesapal endpoint                        |
| ----------------------------------------- | --------------------------------------- |
| `getToken()`                              | `POST /api/Auth/RequestToken`           |
| `registerIpn(url, type?)`                 | `POST /api/URLSetup/RegisterIPN`        |
| `getIpnList()`                            | `GET /api/URLSetup/GetIpnList`          |
| `submitOrder(input)`                      | `POST /api/Transactions/SubmitOrderRequest` |
| `getTransactionStatus(orderTrackingId)`   | `GET /api/Transactions/GetTransactionStatus` |
| `cancelOrder(orderTrackingId)`            | `POST /api/Transactions/CancelOrder`    |
| `refundRequest(input)`                    | `POST /api/Transactions/RefundRequest`  |

You rarely call `getToken()` yourself — every other method fetches and caches a
token automatically.

## Error handling

Every failure throws a `PesapalApiError` with a `reason`:

- `transport` — `fetch` failed before a response arrived (network/DNS/TLS).
- `request_failed` — non-2xx response, unparseable body, or a populated Pesapal
  `error` object. `httpStatus` and `pesapalError` carry the detail.
- `rejected` — the API accepted the request but declined the action
  (`cancelOrder` / `refundRequest` answered `500`); `message` is Pesapal's reason.

```ts
import { PesapalApiError } from 'bbs-pesapal-sdk'

try {
  await pesapal.cancelOrder(trackingId)
} catch (err) {
  if (err instanceof PesapalApiError) {
    console.error(err.reason, err.httpStatus, err.pesapalError)
  }
}
```

> Note: `getTransactionStatus` does **not** throw on a pending/unknown payment.
> Pesapal returns HTTP 200 with a body `error` in those cases, and the real
> outcome lives in `status_code`, so the SDK returns the response for you to branch on.

## License

MIT © Barry Sande
