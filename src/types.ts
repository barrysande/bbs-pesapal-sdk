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
  first_name?: string
  last_name?: string
}

export interface SubmitOrderInput {
  /** Your unique merchant reference for the order, e.g. the order number. */
  id: string
  amount: number
  /** ISO 4217 code, e.g. "KES", "UGX", "TZS", "USD". */
  currency: string
  description: string
  /** URL Pesapal redirects the customer to after the payment attempt. */
  callbackUrl: string
  /** The `ipn_id` obtained from `registerIpn`. */
  notificationId: string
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
