import { test } from '@japa/runner'
import { createClient, tokenResponse } from './helpers/fixtures.js'
import { mockFetch, requestBody, requestHeaders } from './helpers/mock-fetch.js'

test.group('PesapalClient.getToken', () => {
  test('sends credentials and returns the token', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse('issued-token') })

    const token = await createClient().getToken()

    expect(token).toBe('issued-token')
    expect(calls[0].init?.method).toBe('POST')
    expect(requestHeaders(calls[0])).toMatchObject({
      Accept: 'application/json',
      'Content-Type': 'application/json',
    })
    expect(requestBody(calls[0])).toEqual({
      consumer_key: 'consumer-key',
      consumer_secret: 'consumer-secret',
    })
  })

  test('caches a token that is not near expiry', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse('cached-token') })
    const client = createClient()

    expect(await client.getToken()).toBe('cached-token')
    expect(await client.getToken()).toBe('cached-token')
    expect(calls).toHaveLength(1)
  })

  test('refreshes an expired token', async ({ expect }) => {
    const calls = mockFetch(
      { body: tokenResponse('expired-token', '2000-01-01T00:00:00.000Z') },
      { body: tokenResponse('fresh-token') }
    )
    const client = createClient()

    expect(await client.getToken()).toBe('expired-token')
    expect(await client.getToken()).toBe('fresh-token')
    expect(calls).toHaveLength(2)
  })

  test('safely caches a token with a malformed expiry date', async ({ expect }) => {
    const calls = mockFetch({ body: tokenResponse('fallback-token', 'not-a-date') })
    const client = createClient()

    expect(await client.getToken()).toBe('fallback-token')
    expect(await client.getToken()).toBe('fallback-token')
    expect(calls).toHaveLength(1)
  })
})
