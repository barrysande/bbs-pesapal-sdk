import { test } from '@japa/runner'
import { PesapalApiError } from '../src/index.js'
import { createClient, tokenResponse } from './helpers/fixtures.js'
import { captureError, mockFetch } from './helpers/mock-fetch.js'

test.group('PesapalClient request failures', () => {
  test('wraps transport failures', async ({ expect }) => {
    const cause = new Error('socket disconnected')
    mockFetch({ error: cause })

    const error = await captureError(() => createClient().getToken())

    expect(error).toBeInstanceOf(PesapalApiError)
    expect(error).toMatchObject({
      message: 'Pesapal request failed before reaching the API',
      reason: 'transport',
      path: '/api/Auth/RequestToken',
      cause,
    })
  })

  test('wraps non-successful HTTP responses', async ({ expect }) => {
    const pesapalError = {
      error_type: 'auth',
      code: 'invalid_consumer_key',
      message: 'Invalid consumer key',
    }
    mockFetch({ status: 401, body: { error: pesapalError, status: '401' } })

    const error = await captureError(() => createClient().getToken())

    expect(error).toBeInstanceOf(PesapalApiError)
    expect(error).toMatchObject({
      message: 'Invalid consumer key',
      reason: 'request_failed',
      path: '/api/Auth/RequestToken',
      httpStatus: 401,
      pesapalError,
    })
  })

  test('wraps an invalid JSON response', async ({ expect }) => {
    mockFetch({ status: 502, rawBody: '<html>Bad gateway</html>' })

    const error = await captureError(() => createClient().getToken())

    expect(error).toBeInstanceOf(PesapalApiError)
    expect(error).toMatchObject({
      message: 'Pesapal request failed with HTTP 502',
      reason: 'request_failed',
      path: '/api/Auth/RequestToken',
      httpStatus: 502,
      pesapalError: null,
    })
  })

  test('wraps a body-level Pesapal error on a successful HTTP response', async ({ expect }) => {
    const pesapalError = {
      error_type: 'ipn',
      code: 'invalid_ipn_url',
      message: 'Invalid IPN URL',
    }
    mockFetch(
      { body: tokenResponse() },
      { body: { error: pesapalError, status: '500' } }
    )

    const error = await captureError(() =>
      createClient().registerIpn('not-a-public-url')
    )

    expect(error).toBeInstanceOf(PesapalApiError)
    expect(error).toMatchObject({
      message: 'Invalid IPN URL',
      reason: 'request_failed',
      path: '/api/URLSetup/RegisterIPN',
      httpStatus: 200,
      pesapalError,
    })
  })
})
