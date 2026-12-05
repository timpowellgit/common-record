# Conditional pledges: product boundary

The public site currently previews an amount. It does not save a pledge, ask
for card details, move money, set a campaign target, or file a request. Its
amount buttons are examples, including 1¢ and 50¢.

## Proposed campaign rule

1. Research and approve the request scope, cost estimate, funding target, and
   deadline before opening a real campaign.
2. Let a supporter choose an amount. Explain the exact payment method and
   amount before asking for confirmation.
3. Proceed only when confirmed payments actually cover the published target
   and an operator approves filing. A displayed pledge total alone is not
   enough.
4. If the goal is missed, do not charge supporters. If a future design collects
   funds up front instead, return each unsuccessful contribution in full and
   budget for fees that the payment provider does not return.
5. Publish what was raised, what was spent, what was filed, and any later fee
   changes without exposing supporters' private information.

## Penny amounts

Stripe's documented minimum CAD charge is 50¢. Its standard domestic card
price is 2.9% plus 30¢ per successful charge. A 1¢ pledge can therefore be a
signal or allocation, but not an individual 1¢ card charge through that
checkout. Even a 50¢ charge is expensive relative to its value.

Before enabling real penny pledges, choose and test a lawful grouping model
such as a supporter-approved combined payment. Do not silently raise a 1¢
pledge to a 50¢ charge. Long-lived card authorizations are not a substitute
for this decision: uncaptured Stripe PaymentIntents are cancelled after seven
days by default.

## Activation checklist

- Publish campaign-specific target, deadline, covered costs, and what happens
  if processing fees or records fees change.
- Make payment confirmation, cancellation, and any refund terms explicit.
- Reconcile provider events against an idempotent internal ledger before
  showing funded status or filing requests.
- Test missed goals, failed charges, duplicate webhooks, refunds, and the
  case where confirmed payments fall below the target.
- Complete legal, tax, privacy, and payment-provider review before collecting
  money.

Sources: [Stripe charge minimums](https://docs.stripe.com/currencies),
[Stripe Canada pricing](https://stripe.com/en-ca/pricing),
[Stripe capture window](https://docs.stripe.com/api/payment_intents/capture).
