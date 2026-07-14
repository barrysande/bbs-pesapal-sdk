import { PesapalApiError } from "./errors.js";
import type {
  PesapalActionResponse,
  PesapalErrorBody,
  RefundRequestInput,
  RegisteredIpn,
  RegisterIpnResponse,
  SubmitOrderInput,
  SubmitOrderResponse,
  SubmitSubscriptionOrderInput,
  TokenResponse,
  TransactionStatus,
} from "./types.js";

const BASE_URLS = {
  sandbox: "https://cybqa.pesapal.com/pesapalv3",
  live: "https://pay.pesapal.com/v3",
} as const;

export type PesapalEnvironment = keyof typeof BASE_URLS;

export interface PesapalClientConfig {
  consumerKey: string;
  consumerSecret: string;
  /** Which Pesapal environment to call. Ignored when `baseUrl` is set. */
  environment?: PesapalEnvironment;
  /** Overrides the environment base URL — useful for a proxy or a mock server in tests. */
  baseUrl?: string;
}

/**
 * Thin client over the Pesapal API 3.0 (REST, JSON, Bearer auth). Uses the global
 * `fetch` (Node 18+). The access token lives ~5 minutes; it is cached per client
 * instance and refreshed on demand, so reuse one instance rather than constructing
 * a client per request.
 */
export class PesapalClient {
  private readonly baseUrl: string;
  private readonly consumerKey: string;
  private readonly consumerSecret: string;
  private tokenCache: { token: string; expiresAt: number } | null = null;

  constructor(config: PesapalClientConfig) {
    const baseUrl =
      config.baseUrl ?? (config.environment && BASE_URLS[config.environment]);
    if (!baseUrl) {
      throw new Error(
        'PesapalClient requires either `environment` ("sandbox" | "live") or an explicit `baseUrl`',
      );
    }
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.consumerKey = config.consumerKey;
    this.consumerSecret = config.consumerSecret;
  }

  /**
   * POST/GET helper. Throws a PesapalApiError on a transport failure, a non-2xx
   * response, or a populated Pesapal `error` object.
   *
   * `ignoreBodyError` skips the body-`error` check: GetTransactionStatus returns HTTP
   * 200 with a populated `error` (e.g. "payment_details_not_found") for legitimate
   * pending/invalid payments, where the real outcome is in `status_code` — the caller
   * branches on that, so a body error there is not a request failure.
   */
  private async request<T>(
    path: string,
    options: {
      method: "GET" | "POST";
      token?: string;
      body?: unknown;
      ignoreBodyError?: boolean;
    },
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": "application/json",
    };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method: options.method,
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
    } catch (error) {
      throw new PesapalApiError(
        "Pesapal request failed before reaching the API",
        {
          reason: "transport",
          path,
          cause: error,
        },
      );
    }

    const data = (await response.json().catch(() => null)) as
      | (T & { error?: PesapalErrorBody | null })
      | null;

    const hasBodyError = !options.ignoreBodyError && Boolean(data?.error?.code);
    if (!response.ok || !data || hasBodyError) {
      throw new PesapalApiError(
        data?.error?.message ||
          `Pesapal request failed with HTTP ${response.status}`,
        {
          reason: "request_failed",
          path,
          httpStatus: response.status,
          pesapalError: data?.error ?? null,
        },
      );
    }

    return data;
  }

  /**
   * Returns a valid access token, reusing the cached one until ~30s before it expires.
   * Called internally by every other method — you rarely need it directly.
   */
  async getToken(): Promise<string> {
    if (this.tokenCache && this.tokenCache.expiresAt > Date.now())
      return this.tokenCache.token;

    const data = await this.request<TokenResponse>("/api/Auth/RequestToken", {
      method: "POST",
      body: {
        consumer_key: this.consumerKey,
        consumer_secret: this.consumerSecret,
      },
    });

    const expiresAt = new Date(data.expiryDate).getTime() - 30_000;
    this.tokenCache = {
      token: data.token,

      expiresAt: Number.isNaN(expiresAt) ? Date.now() + 4 * 60_000 : expiresAt,
    };
    return data.token;
  }

  /**
   * Registers an IPN (webhook) URL and returns the `ipn_id` used as `notificationId`
   * on every order. Typically run once during setup; persist the id in your config.
   */
  async registerIpn(
    url: string,
    type: "GET" | "POST" = "GET",
  ): Promise<RegisterIpnResponse> {
    const token = await this.getToken();
    return this.request<RegisterIpnResponse>("/api/URLSetup/RegisterIPN", {
      method: "POST",
      token,
      body: { url, ipn_notification_type: type },
    });
  }

  /** Lists every IPN URL registered for the merchant account. */
  async getIpnList(): Promise<RegisteredIpn[]> {
    const token = await this.getToken();
    return this.request<RegisteredIpn[]>("/api/URLSetup/GetIpnList", {
      method: "GET",
      token,
    });
  }

  /**
   * Creates a payment request. Returns the redirect URL the customer is sent to and
   * the Pesapal order tracking id to persist against the order.
   */
  async submitOrder(input: SubmitOrderInput): Promise<SubmitOrderResponse> {
    return this.submitOrderRequest(input);
  }

  /**
   * Creates a payment request that offers recurring card payments. Pesapal still
   * redirects the customer to its checkout, where they must approve enrollment.
   */
  async submitSubscriptionOrder(
    input: SubmitSubscriptionOrderInput,
  ): Promise<SubmitOrderResponse> {
    return this.submitOrderRequest(input, {
      account_number: input.accountNumber,
      subscription_details: input.subscriptionDetails
        ? {
            start_date: input.subscriptionDetails.startDate,
            end_date: input.subscriptionDetails.endDate,
            frequency: input.subscriptionDetails.frequency,
          }
        : undefined,
    });
  }

  private async submitOrderRequest(
    input: SubmitOrderInput,
    subscription?: {
      account_number: string;
      subscription_details?: {
        start_date: string;
        end_date: string;
        frequency: string;
      };
    },
  ): Promise<SubmitOrderResponse> {
    const token = await this.getToken();
    return this.request<SubmitOrderResponse>(
      "/api/Transactions/SubmitOrderRequest",
      {
        method: "POST",
        token,
        body: {
          id: input.id,
          currency: input.currency,
          amount: input.amount,
        description: input.description,
        callback_url: input.callbackUrl,
        redirect_mode: input.redirectMode,
        cancellation_url: input.cancellationUrl,
        notification_id: input.notificationId,
        branch: input.branch,
        billing_address: input.billing,
          ...(subscription ?? {}),
        },
      },
    );
  }

  /**
   * Fetches the authoritative status of a transaction. The IPN/callback never carry
   * the status, so this is the only trustworthy source.
   */
  async getTransactionStatus(
    orderTrackingId: string,
  ): Promise<TransactionStatus> {
    const token = await this.getToken();
    return this.request<TransactionStatus>(
      `/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(orderTrackingId)}`,
      { method: "GET", token, ignoreBodyError: true },
    );
  }

  /**
   * Cancels a pending/failed order on Pesapal so the customer can no longer pay it.
   * Cancellation is not allowed once a payment has been processed.
   */
  async cancelOrder(orderTrackingId: string): Promise<PesapalActionResponse> {
    const path = "/api/Transactions/CancelOrder";
    const token = await this.getToken();
    const result = await this.request<PesapalActionResponse>(path, {
      method: "POST",
      token,
      body: { order_tracking_id: orderTrackingId },
    });
    // CancelOrder signals rejection via status "500" (not the `error` object).
    if (result.status !== "200") {
      throw new PesapalApiError(result.message, { reason: "rejected", path });
    }
    return result;
  }

  /**
   * Requests a refund for a COMPLETED payment, identified by its confirmation code.
   * Pesapal accepts the request (status 200) then settles it with the merchant; a
   * rejection comes back as status 500.
   */
  async refundRequest(
    input: RefundRequestInput,
  ): Promise<PesapalActionResponse> {
    const path = "/api/Transactions/RefundRequest";
    const token = await this.getToken();
    const result = await this.request<PesapalActionResponse>(path, {
      method: "POST",
      token,
      body: {
        confirmation_code: input.confirmationCode,
        amount: input.amount,
        username: input.username,
        remarks: input.remarks,
      },
    });
    if (result.status !== "200") {
      throw new PesapalApiError(result.message, { reason: "rejected", path });
    }
    return result;
  }
}
