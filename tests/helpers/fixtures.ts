import { PesapalClient } from '../../src/index.js'

export const tokenResponse = (
  token = 'test-token',
  expiryDate = '2099-01-01T00:00:00.000Z'
) => ({
  token,
  expiryDate,
  error: null,
  status: '200',
})

export const orderResponse = {
  order_tracking_id: 'tracking-123',
  merchant_reference: 'ORDER-123',
  redirect_url: 'https://pay.example.test/checkout',
  error: null,
  status: '200',
}

export const transactionResponse = {
  payment_method: 'Visa',
  amount: 100,
  created_date: '2026-07-14T10:00:00Z',
  confirmation_code: 'CONFIRM-123',
  payment_status_description: 'Completed',
  status_code: 1,
  merchant_reference: 'ORDER-123',
  currency: 'KES',
  error: null,
  status: '200',
}

export function createClient(baseUrl = 'https://mock.pesapal.test///') {
  return new PesapalClient({
    consumerKey: 'consumer-key',
    consumerSecret: 'consumer-secret',
    baseUrl,
  })
}
