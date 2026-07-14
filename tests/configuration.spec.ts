import { test } from '@japa/runner'
import { PesapalClient } from '../src/index.js'
import { tokenResponse } from './helpers/fixtures.js'
import { mockFetch } from './helpers/mock-fetch.js'

test.group('PesapalClient configuration', () => {
  test('requires an environment or base URL', ({ expect }) => {
    expect(
      () => new PesapalClient({ consumerKey: 'key', consumerSecret: 'secret' })
    ).toThrow(/requires either `environment`/)
  })

  test('selects the sandbox URL', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse() })
    const client = new PesapalClient({
      consumerKey: 'key',
      consumerSecret: 'secret',
      environment: 'sandbox',
    })

    await client.getToken()

    expect(calls[0].url).toBe('https://cybqa.pesapal.com/pesapalv3/api/Auth/RequestToken')
  })

  test('selects the live URL', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse() })
    const client = new PesapalClient({
      consumerKey: 'key',
      consumerSecret: 'secret',
      environment: 'live',
    })

    await client.getToken()

    expect(calls[0].url).toBe('https://pay.pesapal.com/v3/api/Auth/RequestToken')
  })

  test('prefers and normalizes a custom base URL', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse() })
    const client = new PesapalClient({
      consumerKey: 'key',
      consumerSecret: 'secret',
      environment: 'live',
      baseUrl: 'https://proxy.example.test////',
    })

    await client.getToken()

    expect(calls[0].url).toBe('https://proxy.example.test/api/Auth/RequestToken')
  })
})
