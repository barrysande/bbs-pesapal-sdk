import type { PesapalErrorBody } from './types.js'

/**
 * Which contract broke:
 * - `transport` — fetch itself failed (network/DNS/TLS); no HTTP response was received.
 * - `request_failed` — non-2xx response, unparseable body, or a populated body `error`.
 * - `rejected` — the API accepted the request but declined the action (CancelOrder /
 *   RefundRequest answered status "500"); `message` carries Pesapal's own reason text.
 */
export type PesapalApiErrorReason = 'transport' | 'request_failed' | 'rejected'

/** Raised for every failed Pesapal call. Carries enough context to log usefully. */
export class PesapalApiError extends Error {
  readonly reason: PesapalApiErrorReason
  /** API path that failed, e.g. `/api/Transactions/SubmitOrderRequest`. */
  readonly path: string
  /** HTTP status of the response, absent on transport failures. */
  readonly httpStatus?: number
  /** Pesapal's body `error` object, when one was returned. */
  readonly pesapalError?: PesapalErrorBody | null

  constructor(
    message: string,
    options: {
      reason: PesapalApiErrorReason
      path: string
      httpStatus?: number
      pesapalError?: PesapalErrorBody | null
      cause?: unknown
    }
  ) {
    super(message, { cause: options.cause })
    this.name = 'PesapalApiError'
    this.reason = options.reason
    this.path = options.path
    this.httpStatus = options.httpStatus
    this.pesapalError = options.pesapalError
  }
}
