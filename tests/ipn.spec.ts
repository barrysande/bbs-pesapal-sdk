import { test } from '@japa/runner'
import { createClient, tokenResponse } from './helpers/fixtures.js'
import { mockFetch, requestBody, requestHeaders } from './helpers/mock-fetch.js'

test.group('PesapalClient IPN methods', () => {
  test('registers a GET IPN by default', async ({ expect }) => {
    const response = {
      url: 'https://merchant.example.test/ipn',
      ipn_id: 'ipn-123',
      ipn_status_description: 'Active',
      error: null,
      status: '200',
    }
    const calls = mockFetch({ body: tokenResponse() }, { body: response })

    const result = await createClient().registerIpn(response.url)

    expect(result).toEqual(response)
    expect(calls[1].url).toBe('https://mock.pesapal.test/api/URLSetup/RegisterIPN')
    expect(calls[1].init?.method).toBe('POST')
    expect(requestHeaders(calls[1]).Authorization).toBe('Bearer test-token')
    expect(requestBody(calls[1])).toEqual({
      url: response.url,
      ipn_notification_type: 'GET',
    })
  })

  test('registers a POST IPN when requested', async ({ expect }) => {
    const calls = mockFetch(
      { body: tokenResponse() },
      {
        body: {
          url: 'https://merchant.example.test/ipn',
          ipn_id: 'ipn-123',
          ipn_status_description: 'Active',
          error: null,
          status: '200',
        },
      }
    )

    await createClient().registerIpn('https://merchant.example.test/ipn', 'POST')

    expect(requestBody(calls[1])).toMatchObject({ ipn_notification_type: 'POST' })
  })

  test('lists registered IPNs', async ({ expect }) => {
    const response = [
      {
        url: 'https://merchant.example.test/ipn',
        created_date: '2026-07-14T10:00:00Z',
        ipn_id: 'ipn-123',
        error: null,
        status: '200',
      },
    ]
    const calls = mockFetch({ body: tokenResponse() }, { body: response })

    const result = await createClient().getIpnList()

    expect(result).toEqual(response)
    expect(calls[1].url).toBe('https://mock.pesapal.test/api/URLSetup/GetIpnList')
    expect(calls[1].init?.method).toBe('GET')
    expect(requestHeaders(calls[1]).Authorization).toBe('Bearer test-token')
    expect(calls[1].init?.body).toBeUndefined()
  })
})
