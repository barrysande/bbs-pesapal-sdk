import { test } from '@japa/runner'
import { createClient, orderResponse, tokenResponse } from './helpers/fixtures.js'
import { mockFetch, requestBody, requestHeaders } from './helpers/mock-fetch.js'

const input = {
  id: 'ORDER-123',
  amount: 100,
  currency: 'KES',
  description: 'Test order',
  callbackUrl: 'https://merchant.example.test/callback',
  notificationId: 'ipn-123',
  billing: {
    email_address: 'customer@example.test',
    phone_number: '0712345678',
    first_name: 'Ada',
    last_name: 'Lovelace',
  },
}

test.group('PesapalClient order submission', () => {
  test('submits a standard order using Pesapal field names', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse() }, { body: orderResponse })

    const result = await createClient().submitOrder(input)

    expect(result).toEqual(orderResponse)
    expect(calls[1].url).toBe(
      'https://mock.pesapal.test/api/Transactions/SubmitOrderRequest'
    )
    expect(calls[1].init?.method).toBe('POST')
    expect(requestHeaders(calls[1]).Authorization).toBe('Bearer test-token')
    expect(requestBody(calls[1])).toEqual({
      id: 'ORDER-123',
      currency: 'KES',
      amount: 100,
      description: 'Test order',
      callback_url: 'https://merchant.example.test/callback',
      notification_id: 'ipn-123',
      billing_address: input.billing,
    })
  })

  test('maps every optional order and billing field', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse() }, { body: orderResponse })
    const billing = {
      email_address: 'customer@example.test',
      phone_number: '0712345678',
      country_code: 'KE',
      first_name: 'Ada',
      middle_name: 'Byron',
      last_name: 'Lovelace',
      line_1: '1 Computing Avenue',
      line_2: 'Analytical District',
      city: 'Nairobi',
      state: 'NRB',
      postal_code: 100,
      zip_code: 100,
    }

    await createClient().submitOrder({
      ...input,
      redirectMode: 'PARENT_WINDOW',
      cancellationUrl: 'https://merchant.example.test/cancelled',
      branch: 'Nairobi HQ',
      billing,
    })

    expect(requestBody(calls[1])).toEqual({
      id: 'ORDER-123',
      currency: 'KES',
      amount: 100,
      description: 'Test order',
      callback_url: 'https://merchant.example.test/callback',
      redirect_mode: 'PARENT_WINDOW',
      cancellation_url: 'https://merchant.example.test/cancelled',
      notification_id: 'ipn-123',
      branch: 'Nairobi HQ',
      billing_address: billing,
    })
  })

  test('submits an account-only subscription order', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse() }, { body: orderResponse })

    const result = await createClient().submitSubscriptionOrder({
      ...input,
      accountNumber: 'ACCOUNT-555',
    })

    expect(result).toEqual(orderResponse)
    expect(requestBody(calls[1])).toEqual({
      id: 'ORDER-123',
      currency: 'KES',
      amount: 100,
      description: 'Test order',
      callback_url: 'https://merchant.example.test/callback',
      notification_id: 'ipn-123',
      billing_address: input.billing,
      account_number: 'ACCOUNT-555',
    })
  })

  test('submits a subscription order with a fixed schedule', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse() }, { body: orderResponse })

    await createClient().submitSubscriptionOrder({
      ...input,
      redirectMode: 'TOP_WINDOW',
      cancellationUrl: 'https://merchant.example.test/cancelled',
      branch: 'Subscriptions',
      accountNumber: 'ACCOUNT-555',
      subscriptionDetails: {
        startDate: '24-07-2026',
        endDate: '24-07-2027',
        frequency: 'MONTHLY',
      },
    })

    expect(requestBody(calls[1])).toMatchObject({
      redirect_mode: 'TOP_WINDOW',
      cancellation_url: 'https://merchant.example.test/cancelled',
      branch: 'Subscriptions',
      account_number: 'ACCOUNT-555',
      subscription_details: {
        start_date: '24-07-2026',
        end_date: '24-07-2027',
        frequency: 'MONTHLY',
      },
    })
  })
})
