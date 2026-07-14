import { getActiveTestOrFail } from '@japa/runner'

export interface MockReply {
  body?: unknown
  error?: Error
  rawBody?: string
  status?: number
}

export interface FetchCall {
  init?: RequestInit
  url: string
}

export function mockFetch(...replies: MockReply[]): FetchCall[] {
  const calls: FetchCall[] = []
  const originalFetch = globalThis.fetch

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input)
    calls.push({ url, init })

    const reply = replies.shift()
    if (!reply) throw new Error(`Unexpected fetch call to ${url}`)
    if (reply.error) throw reply.error

    const responseBody =
      reply.rawBody !== undefined
        ? reply.rawBody
        : reply.body === undefined
          ? undefined
          : JSON.stringify(reply.body)

    return new Response(responseBody, {
      status: reply.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  getActiveTestOrFail().cleanup(() => {
    globalThis.fetch = originalFetch
  })

  return calls
}

export function requestBody(call: FetchCall): Record<string, unknown> {
  return JSON.parse(String(call.init?.body)) as Record<string, unknown>
}

export function requestHeaders(call: FetchCall): Record<string, string> {
  return call.init?.headers as Record<string, string>
}

export async function captureError(operation: () => Promise<unknown>): Promise<unknown> {
  try {
    await operation()
  } catch (error) {
    return error
  }
  throw new Error('Expected operation to throw')
}
