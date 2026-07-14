/**
 * Request/response shapes for the Pesapal API 3.0, as documented at
 * https://developer.pesapal.com/how-to-integrate/e-commerce/api-30-json/api-reference
 */

/** The `error` object Pesapal embeds in response bodies when a call fails. */
export interface PesapalErrorBody {
  error_type?: string | null
  code?: string | null
  message?: string | null
}

export interface TokenResponse {
  token: string
  /** UTC instant the token expires — tokens live ~5 minutes. */
  expiryDate: string
  error: PesapalErrorBody | null
  status: string
}

export interface RegisterIpnResponse {
  url: string
  /** Pass this as `notificationId` on every order you submit. */
  ipn_id: string
  ipn_status_description: string
  error: PesapalErrorBody | null
  status: string
}

/** One entry of the GetIpnList response. */
export interface RegisteredIpn {
  url: string
  created_date: string
  ipn_id: string
  error: PesapalErrorBody | null
  status: string
}

export interface BillingAddress {
  email_address?: string
  phone_number?: string
  /** Two-character ISO 3166-1 country code, e.g. "KE". */
  country_code?: string
  first_name?: string
  middle_name?: string
  last_name?: string
  line_1?: string
  line_2?: string
  city?: string
  /** Maximum 3 characters according to Pesapal. */
  state?: string
  postal_code?: number
  zip_code?: number
}

export type RedirectMode = 'TOP_WINDOW' | 'PARENT_WINDOW'

export interface SubmitOrderInput {
  /** Your unique merchant reference for the order, e.g. the order number. */
  id: string
  amount: number
  /** ISO 4217 code, e.g. "KES", "UGX", "TZS", "USD". */
  currency: string
  description: string
  /** URL Pesapal redirects the customer to after the payment attempt. */
  callbackUrl: string
  /** Where Pesapal loads the callback URL. Defaults to `TOP_WINDOW`. */
  redirectMode?: RedirectMode
  /** URL shown when the customer cancels from Pesapal's payment page. */
  cancellationUrl?: string
  /** The `ipn_id` obtained from `registerIpn`. */
  notificationId: string
  /** Store or branch to credit with the payment. */
  branch?: string
  billing: BillingAddress
}

export interface SubmitOrderResponse {
  order_tracking_id: string
  merchant_reference: string
  /** Send the customer here to complete payment. */
  redirect_url: string
  error: PesapalErrorBody | null
  status: string
}

/** Billing intervals accepted by Pesapal's recurring-payment API. */
export type SubscriptionFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'

export interface SubscriptionDetails {
  /** First charge date in `dd-MM-yyyy` format. */
  startDate: string
  /** Final charge date in `dd-MM-yyyy` format. */
  endDate: string
  frequency: SubscriptionFrequency
}

/**
 * Creates an order that offers recurring card payments in Pesapal's checkout.
 * When `subscriptionDetails` is omitted, the customer configures the schedule
 * in the Pesapal iframe. In both flows, the customer must approve enrollment.
 */
export interface SubmitSubscriptionOrderInput extends SubmitOrderInput {
  /** Customer account or invoice number known to the merchant. */
  accountNumber: string
  subscriptionDetails?: SubscriptionDetails
}

/** Extra status information returned for a recurring charge. */
export interface SubscriptionTransactionInfo {
  account_reference: string
  amount: number
  first_name: string
  last_name: string
  /** Pesapal's identifier for the recurring payment. */
  correlation_id: string
}

/**
 * GetTransactionStatus result. `status_code` is the authoritative payment outcome:
 * 0 = INVALID, 1 = COMPLETED, 2 = FAILED, 3 = REVERSED.
 */
export interface TransactionStatus {
  payment_method: string | null
  amount: number
  created_date: string | null
  confirmation_code: string | null
  payment_status_description: string | null
  status_code: number
  merchant_reference: string
  currency: string | null
  subscription_transaction_info?: SubscriptionTransactionInfo | null
  error: PesapalErrorBody | null
  status: string
}

export interface RefundRequestInput {
  /** The `confirmation_code` from the COMPLETED transaction's status. */
  confirmationCode: string
  amount: number
  /** Name of the person authorising the refund. */
  username: string
  remarks: string
}

/**
 * RefundRequest / CancelOrder both return `{ status, message }` where status is the
 * string "200" (accepted) or "500" (rejected). They do not use the `error` object.
 */
export interface PesapalActionResponse {
  status: string
  message: string
}
