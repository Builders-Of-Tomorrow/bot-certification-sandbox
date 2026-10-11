# BOT First-Sale Billing — Recommendation (DRAFT, read-only)

**Prepared:** 2026-09-30. **Not an approved billing setup.** No provider activated, no charge run.

## Current state (verified read-only)

- **No checkout, Stripe, or payment page exists** in BOT Commander. `@stripe/react-stripe-js` and `@stripe/stripe-js` are installed but unused for BOT's own billing.
- **No payment provider is connected** for BOT's own services.
- The `Invoice` entity / Money Desk is a generic invoicing tool for the *Customer's* business, not BOT's own billing.
- Available provider in this region (CA): **Stripe**. Base44 Payments / Wix Payments is NOT available in CA.

## Recommended smallest first-sale process (no hosted checkout required)

A hosted checkout is not mandatory. The smallest reliable path:

1. **Owner approves the price** (setup fee + monthly fee) and the founding rule (if any). Until then, do not quote.
2. **Send a manual invoice** (Stripe Invoicing or a simple PDF) for the setup fee + first month, with Ontario HST (13%) added and stated.
3. **Customer pays the invoice** by bank transfer or card via the Stripe Invoice payment link.
4. **Reconcile** the payment against the invoice record (mark `Invoice.status = paid` in BOT, or keep a simple external ledger for the first sale).
5. **Monthly**: send a recurring Stripe Invoice (or manual invoice) for the monthly fee; reconcile on receipt.

This avoids building a checkout page for the first sale while still having a verified, reconcilable payment. A hosted checkout can be added later for scale.

## What must happen before any charge

- Owner approves price, founding rule, tax treatment, and payment terms.
- A Stripe account is created and connected (Stripe is the only available provider in CA). Do **not** activate it as part of this audit.
- The draft Agreement/SOW is signed by the Customer.
- The first invoice is sent only after the Customer signs.

## What was NOT done here

- No payment provider was activated.
- No real charge was run.
- No checkout page was built.
- BOT's own billing is not yet wired. This document is a recommendation only.

## Smallest implementation when approved

- Create a `BotInvoice` entity (or reuse `Invoice` with a `is_bot_billing` flag) to record setup + monthly fees, HST, and payment status.
- Use Stripe Invoicing (API or dashboard) to issue and track payment; reconcile via webhook or manual status update.
- Add a private admin page to create and send a BOT invoice. No customer-facing checkout is required for the first sale.