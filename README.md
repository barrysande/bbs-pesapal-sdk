# @barrysande/pesapal-sdk

A typed Node.js client for the [Pesapal API 3.0](https://developer.pesapal.com/) —
payments, recurring subscriptions, transaction status, IPN registration, refunds
and order cancellation.

- Zero dependencies. Uses the global `fetch` (Node 18+).
- Fully typed request/response shapes.
- Per-instance token caching (Pesapal tokens live ~5 minutes).
- One error type, `PesapalApiError`, that tells you whether the failure was the
  network, the request, or a business rejection.

## Install

Using pnpm:

```sh
pnpm add @barrysande/pesapal-sdk
```

Using npm:

```sh
npm install @barrysande/pesapal-sdk
```

Using Yarn:

```sh
yarn add @barrysande/pesapal-sdk
```

## Use without installing

Installing the package is recommended so that upgrades and fixes can be applied through
your package manager. If you prefer to keep the client directly in your codebase, copy
these three files into the same directory:

- [`src/client.ts`](src/client.ts)
- [`src/types.ts`](src/types.ts)
- [`src/errors.ts`](src/errors.ts)

For example, your project could contain:

```text
src/
└── lib/
    └── pesapal/
        ├── client.ts
        ├── errors.ts
        └── types.ts
```

Import the client from its local path instead of the package:

```ts
import { PesapalClient } from "./lib/pesapal/client.js";
```

The API and usage are otherwise identical to the examples below. Copied files are not
updated automatically, so check this repository's releases when upgrading or applying
fixes. When copying from GitHub, use files from a tagged release rather than the `main`
branch so that all three files come from the same version.

## Quick start

```ts
import { PesapalClient } from "@barrysande/pesapal-sdk";

const pesapal = new PesapalClient({
  consumerKey: process.env.PESAPAL_CONSUMER_KEY!,
  consumerSecret: process.env.PESAPAL_CONSUMER_SECRET!,
  environment: "sandbox", // or 'live'
});

// 1. Register an IPN once during setup, then load its persisted id at runtime.
const notificationId = process.env.PESAPAL_IPN_ID!;

// 2. Create a payment and redirect the customer.
const order = await pesapal.submitOrder({
  id: "ORDER-1001",
  amount: 1500,
  currency: "KES",
  description: "Order #1001",
  callbackUrl: "https://example.com/checkout/callback",
  notificationId,
  billing: { email_address: "customer@example.com" },
});

// 3. redirect the customer to order.redirect_url

// 4. Confirm the outcome after a callback or IPN.
const status = await pesapal.getTransactionStatus(order.order_tracking_id);
if (status.status_code === 1) {
  // 0 = INVALID, 1 = COMPLETED, 2 = FAILED, 3 = REVERSED
}
```

## Configuration

| Option           | Type                  | Description                                                       |
| ---------------- | --------------------- | ----------------------------------------------------------------- |
| `consumerKey`    | `string`              | Merchant consumer key.                                            |
| `consumerSecret` | `string`              | Merchant consumer secret.                                         |
| `environment`    | `'sandbox' \| 'live'` | Selects the Pesapal base URL. Ignored when `baseUrl` is provided. |
| `baseUrl`        | `string`              | Overrides the base URL (e.g. a proxy or a mock server in tests).  |

Provide either `environment` or `baseUrl`; the constructor throws if neither is set.

## Integration flow

```mermaid
sequenceDiagram
    participant App as Your application
    participant Pesa as Pesapal
    participant Customer

    App->>Pesa: Register IPN once during setup
    Pesa-->>App: ipn_id (persist in configuration)
    App->>Pesa: Submit order with notification_id
    Pesa-->>App: order_tracking_id + redirect_url
    App-->>Customer: Redirect to Pesapal checkout
    Customer->>Pesa: Attempt payment
    Pesa-->>Customer: Redirect to callback_url
    Pesa->>App: IPN status-change notification
    App->>Pesa: GetTransactionStatus(order_tracking_id)
    Pesa-->>App: Authoritative payment status
```

The callback and IPN indicate that something changed; neither is proof that payment
succeeded. Always call `getTransactionStatus()` before fulfilling an order.

> [!TIP]
> **Production recommendation:** Keep callback and IPN handlers fast. Instead of
> querying Pesapal and fulfilling the order inside the incoming HTTP request, enqueue
> the notification in a durable background queue and respond promptly. A worker can
> then call `getTransactionStatus()`, update the transaction, and fulfill a completed
> order. Make the worker idempotent, deduplicate repeated notifications, and retry
> transient Pesapal or database failures safely.

### 1. Register an IPN once

Register each environment's public IPN endpoint during deployment or merchant setup,
not during every application startup and never for every order:

```ts
const { ipn_id } = await pesapal.registerIpn(
  "https://example.com/webhooks/pesapal",
  "POST",
);

// Persist ipn_id in your deployment configuration or merchant record.
```

For a single-merchant application, environment-backed configuration is appropriate:

```env
PESAPAL_IPN_ID=fe078e53-78da-4a83-aa89-e7ded5c456e6
```

Keep separate IDs for sandbox and live environments. Multi-merchant systems should
store the ID against the corresponding merchant. `getIpnList()` can inspect existing
registrations when reconciling configuration.

### 2. Submit an order

`submitOrder()` accepts the following fields:

| SDK field         | Required | Pesapal field      | Notes                                                                                          |
| ----------------- | -------- | ------------------ | ---------------------------------------------------------------------------------------------- |
| `id`              | Yes      | `id`               | Unique merchant reference, maximum 50 characters. Use letters, numbers, `-`, `_`, `.`, or `:`. |
| `currency`        | Yes      | `currency`         | ISO 4217 code such as `KES`, `UGX`, `TZS`, or `USD`.                                           |
| `amount`          | Yes      | `amount`           | Amount Pesapal should process.                                                                 |
| `description`     | Yes      | `description`      | Payment description, maximum 100 characters.                                                   |
| `callbackUrl`     | Yes      | `callback_url`     | Where Pesapal redirects the customer after the payment attempt.                                |
| `redirectMode`    | No       | `redirect_mode`    | `TOP_WINDOW` or `PARENT_WINDOW`; Pesapal defaults to `TOP_WINDOW`.                             |
| `cancellationUrl` | No       | `cancellation_url` | Where the customer can return after cancelling on the payment page.                            |
| `notificationId`  | Yes      | `notification_id`  | Persisted `ipn_id` returned by `registerIpn()`.                                                |
| `branch`          | No       | `branch`           | Store or branch to credit with the payment.                                                    |
| `billing`         | Yes      | `billing_address`  | Customer billing details described below.                                                      |

At least one of `billing.email_address` and `billing.phone_number` must be provided.

> [!TIP]
> **`billing.phone_number`:** Send it in the 07xxxxxxxx format so that it prefills on the Pesapal payment iframe.

| Billing field   | Notes                                                |
| --------------- | ---------------------------------------------------- |
| `email_address` | Customer email address.                              |
| `phone_number`  | Customer phone number.                               |
| `country_code`  | Two-character ISO 3166-1 country code, such as `KE`. |
| `first_name`    | Customer first name.                                 |
| `middle_name`   | Customer middle name.                                |
| `last_name`     | Customer last name.                                  |
| `line_1`        | Primary address line.                                |
| `line_2`        | Secondary address line.                              |
| `city`          | Customer city.                                       |
| `state`         | State code, maximum three characters.                |
| `postal_code`   | Numeric postal code.                                 |
| `zip_code`      | Numeric ZIP code.                                    |

On success, persist `order_tracking_id` against your order and redirect the customer
to `redirect_url`. The SDK forwards Pesapal's response without treating order creation
as payment completion.

### 3. Handle callbacks and IPNs

Pesapal appends these values to the callback URL and sends them to the registered IPN:

| Pesapal field            | Meaning                                                     |
| ------------------------ | ----------------------------------------------------------- |
| `OrderTrackingId`        | Pesapal transaction identifier to query.                    |
| `OrderMerchantReference` | Your order ID, or the account number for recurring charges. |
| `OrderNotificationType`  | `CALLBACKURL`, `IPNCHANGE`, or `RECURRING`.                 |

Read these values using your web framework, then query the status:

```ts
const status = await pesapal.getTransactionStatus(orderTrackingId);

switch (status.status_code) {
  case 1:
    // COMPLETED: safely continue fulfillment.
    break;
  case 2:
    // FAILED
    break;
  case 3:
    // REVERSED
    break;
  default:
  // INVALID or not yet payable; do not fulfill.
}
```

Make fulfillment idempotent: the callback and IPN may both cause your application to
query and process the same completed transaction.

## Methods

| Method                                  | Pesapal endpoint                             |
| --------------------------------------- | -------------------------------------------- |
| `getToken()`                            | `POST /api/Auth/RequestToken`                |
| `registerIpn(url, type?)`               | `POST /api/URLSetup/RegisterIPN`             |
| `getIpnList()`                          | `GET /api/URLSetup/GetIpnList`               |
| `submitOrder(input)`                    | `POST /api/Transactions/SubmitOrderRequest`  |
| `submitSubscriptionOrder(input)`        | `POST /api/Transactions/SubmitOrderRequest`  |
| `getTransactionStatus(orderTrackingId)` | `GET /api/Transactions/GetTransactionStatus` |
| `cancelOrder(orderTrackingId)`          | `POST /api/Transactions/CancelOrder`         |
| `refundRequest(input)`                  | `POST /api/Transactions/RefundRequest`       |

You rarely call `getToken()` in isolation i.e every other method fetches and caches a
token automatically.

## Recurring payments

Recurring payments use the normal SubmitOrderRequest endpoint. The returned URL
still sends the customer to Pesapal, where they must approve the subscription.

Pass only an account number to let the customer choose the schedule in Pesapal's
checkout:

```ts
const subscription = await pesapal.submitSubscriptionOrder({
  id: "MEMBERSHIP-1001",
  amount: 1500,
  currency: "KES",
  description: "Monthly membership",
  callbackUrl: "https://example.com/checkout/callback",
  notificationId: process.env.PESAPAL_IPN_ID!,
  billing: { email_address: "customer@example.com" },
  accountNumber: "CUSTOMER-42",
});

// Redirect the customer to subscription.redirect_url.
```

To fix the schedule in your application, include `subscriptionDetails`:

```ts
const subscription = await pesapal.submitSubscriptionOrder({
  // The standard order fields shown above...
  id: "MEMBERSHIP-1002",
  amount: 1500,
  currency: "KES",
  description: "Monthly membership",
  callbackUrl: "https://example.com/checkout/callback",
  notificationId: process.env.PESAPAL_IPN_ID!,
  billing: { email_address: "customer@example.com" },
  accountNumber: "CUSTOMER-42",
  subscriptionDetails: {
    startDate: "24-07-2026", // dd-MM-yyyy
    endDate: "24-07-2027",
    frequency: "MONTHLY", // DAILY | WEEKLY | MONTHLY | YEARLY
  },
});
```

Pesapal sends subsequent payment notifications to your IPN with
`OrderNotificationType=RECURRING`. Pass its `OrderTrackingId` to
`getTransactionStatus()`; recurring responses may include
`subscription_transaction_info` with the account reference and correlation ID.

Recurring payments currently support Visa and Mastercard and still require the
customer to approve enrollment in Pesapal's checkout. A `RECURRING` IPN follows the
same security rule as any other IPN: query `getTransactionStatus()` before recording
the charge.

## Cancellation and refunds

Cancel an order only while it is still eligible for cancellation:

```ts
await pesapal.cancelOrder(orderTrackingId);
```

Refunds use the `confirmation_code` from a completed transaction status:

```ts
const status = await pesapal.getTransactionStatus(orderTrackingId);

if (status.status_code === 1 && status.confirmation_code) {
  await pesapal.refundRequest({
    confirmationCode: status.confirmation_code,
    amount: status.amount,
    username: "merchant-admin",
    remarks: "Customer refund",
  });
}
```

Pesapal can accept or reject cancellation and refund actions. Rejections are exposed
as `PesapalApiError` instances with `reason === "rejected"`.

## Error handling

Every failure throws a `PesapalApiError` with a `reason`:

- `transport` — `fetch` failed before a response arrived (network/DNS/TLS).
- `request_failed` — non-2xx response, unparseable body, or a populated Pesapal
  `error` object. `httpStatus` and `pesapalError` carry the detail.
- `rejected` — the API accepted the request but declined the action
  (`cancelOrder` / `refundRequest` answered `500`); `message` is Pesapal's reason.

```ts
import { PesapalApiError } from "@barrysande/pesapal-sdk";

try {
  await pesapal.cancelOrder(trackingId);
} catch (err) {
  if (err instanceof PesapalApiError) {
    console.error(err.reason, err.httpStatus, err.pesapalError);
  }
}
```

> Note: `getTransactionStatus` does **not** throw on a pending/unknown payment.
> Pesapal returns HTTP 200 with a body `error` in those cases, and the real
> outcome lives in `status_code`, so the SDK returns the response for you to branch on.

## License

MIT © Barry Sande
