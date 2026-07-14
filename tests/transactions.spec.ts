import { test } from '@japa/runner'
import { PesapalApiError } from '../src/index.js'
import { createClient, tokenResponse, transactionResponse } from './helpers/fixtures.js'
import { captureError, mockFetch, requestBody } from './helpers/mock-fetch.js'

test.group('PesapalClient.getTransactionStatus', () => {
  test('encodes the tracking ID and returns transaction status', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse() }, { body: transactionResponse })

    const result = await createClient().getTransactionStatus('track/id?with spaces')

    expect(result).toEqual(transactionResponse)
    expect(calls[1].url).toBe(
      'https://mock.pesapal.test/api/Transactions/GetTransactionStatus?orderTrackingId=track%2Fid%3Fwith%20spaces'
    )
    expect(calls[1].init?.method).toBe('GET')
  })

  test('returns recurring transaction information', async ({ expect }) => {
    const subscriptionInfo = {
      account_reference: 'ACCOUNT-555',
      amount: 100,
      first_name: 'Ada',
      last_name: 'Lovelace',
      correlation_id: 'recurring-123',
    }
    const response = {
      ...transactionResponse,
      subscription_transaction_info: subscriptionInfo,
    }
    mockFetch({ body: tokenResponse() }, { body: response })

    const result = await createClient().getTransactionStatus('tracking-123')

    expect(result.subscription_transaction_info).toEqual(subscriptionInfo)
  })

  test('returns status responses that include a Pesapal body error', async ({ expect }) => {
    const response = {
      ...transactionResponse,
      status_code: 0,
      payment_status_description: null,
      error: {
        error_type: 'payment',
        code: 'payment_details_not_found',
        message: 'Payment details not found',
      },
    }
    mockFetch({ body: tokenResponse() }, { body: response })

    const result = await createClient().getTransactionStatus('unknown-tracking-id')

    expect(result).toEqual(response)
  })
})

test.group('PesapalClient actions', () => {
  test('cancels an order', async ({ expect }) => {
    const response = { status: '200', message: 'Order canceled successfully' }
    const calls = mockFetch({ body: tokenResponse() }, { body: response })

    const result = await createClient().cancelOrder('tracking-123')

    expect(result).toEqual(response)
    expect(calls[1].url).toBe('https://mock.pesapal.test/api/Transactions/CancelOrder')
    expect(requestBody(calls[1])).toEqual({ order_tracking_id: 'tracking-123' })
  })

  test('throws a rejected error when cancellation is declined', async ({ expect }) => {
    mockFetch(
      { body: tokenResponse() },
      { body: { status: '500', message: 'Processed orders cannot be canceled' } }
    )

    const error = await captureError(() => createClient().cancelOrder('tracking-123'))

    expect(error).toBeInstanceOf(PesapalApiError)
    expect(error).toMatchObject({
      message: 'Processed orders cannot be canceled',
      reason: 'rejected',
      path: '/api/Transactions/CancelOrder',
    })
  })

  test('requests a refund', async ({ expect }) => {
    const response = { status: '200', message: 'Refund request submitted' }
    const calls = mockFetch({ body: tokenResponse() }, { body: response })

    const result = await createClient().refundRequest({
      confirmationCode: 'CONFIRM-123',
      amount: 75,
      username: 'merchant-admin',
      remarks: 'Customer returned item',
    })

    expect(result).toEqual(response)
    expect(calls[1].url).toBe('https://mock.pesapal.test/api/Transactions/RefundRequest')
    expect(requestBody(calls[1])).toEqual({
      confirmation_code: 'CONFIRM-123',
      amount: 75,
      username: 'merchant-admin',
      remarks: 'Customer returned item',
    })
  })

  test('throws a rejected error when a refund is declined', async ({ expect }) => {
    mockFetch(
      { body: tokenResponse() },
      { body: { status: '500', message: 'Refund amount is invalid' } }
    )

    const error = await captureError(() =>
      createClient().refundRequest({
        confirmationCode: 'CONFIRM-123',
        amount: 150,
        username: 'merchant-admin',
        remarks: 'Invalid amount',
      })
    )

    expect(error).toBeInstanceOf(PesapalApiError)
    expect(error).toMatchObject({
      message: 'Refund amount is invalid',
      reason: 'rejected',
      path: '/api/Transactions/RefundRequest',
    })
  })
})
