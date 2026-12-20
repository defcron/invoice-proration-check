# Invoice Proration Check

A stateless API for checking day-weighted subscription prices against an invoice. It uses exact integer minor units and rounds the total half up. Dates are UTC calendar days and the end is exclusive. Prices represent the full period at each rate. Taxes, discounts and usage charges are outside the calculation.

## Use

Visit the live service at https://invoice-proration-check.pages.dev/ and inspect `/example` for a sample request and response. POST JSON to `/v1/check`. The API quotes 0.10 USDC on Base using x402 V2. Check the amount and recipient before authorizing a payment. Payment metadata is at `/.well-known/paycheck.json`.

For a scoped invoice reconciliation review, email [jeremy@jeremycarter.ca](mailto:jeremy@jeremycarter.ca). The C$300 offer covers up to three sanitized exports, a discrepancy report and one follow-up check. Confirm scope and timing before work begins.

## Development

Run `npm ci`, `npm test` and `npm run build`. The build writes the Cloudflare Pages worker to `dist/_worker.js`.
