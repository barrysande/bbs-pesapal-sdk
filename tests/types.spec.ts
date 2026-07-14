import { test } from '@japa/runner'
import {
  type PesapalClient,
  type RedirectMode,
  type SubmitOrderResponse,
  type SubmitSubscriptionOrderInput,
  type SubscriptionDetails,
  type SubscriptionFrequency,
  type SubscriptionTransactionInfo,
} from '../src/index.js'

test('exports order and recurring-payment types', ({ expectTypeOf }) => {
  expectTypeOf<RedirectMode>().toEqualTypeOf<'TOP_WINDOW' | 'PARENT_WINDOW'>()
  expectTypeOf<SubscriptionFrequency>().toEqualTypeOf<
    'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
  >()
  expectTypeOf<SubmitSubscriptionOrderInput['subscriptionDetails']>().toEqualTypeOf<
    SubscriptionDetails | undefined
  >()
  expectTypeOf<SubscriptionTransactionInfo['correlation_id']>().toEqualTypeOf<string>()
  expectTypeOf<PesapalClient['submitSubscriptionOrder']>().returns.toEqualTypeOf<
    Promise<SubmitOrderResponse>
  >()
})
