const { z } = require('zod');

// ============================================
// WALLET LIMITS
// ============================================

// Demo wallet limits. Keeping them small limits
// the damage if an account is ever taken over.
const MIN_TOP_UP_PENCE = 100;        // £1.00
const MAX_TOP_UP_PENCE = 20000;      // £200.00 per top-up
const MAX_BALANCE_PENCE = 100000;    // £1,000.00 wallet cap

// ============================================
// MONEY PARSING
// ============================================

// Money is handled as whole pence (integers) in
// JavaScript so there are no floating point errors
// such as 0.1 + 0.2 = 0.30000000000000004.
//
// Accepts "12", "12.5", "12.50" or the numbers 12 / 12.5.
// Rejects negatives, exponents ("1e3"), more than two
// decimal places, and anything that is not a plain amount.

const MONEY_PATTERN = /^\d{1,6}(\.\d{1,2})?$/;

function toPence(value) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return null;
  }

  const text = String(value).trim();

  if (!MONEY_PATTERN.test(text)) {
    return null;
  }

  const [pounds, fraction = ''] = text.split('.');
  const pence =
    Number(pounds) * 100 +
    Number(fraction.padEnd(2, '0'));

  return Number.isSafeInteger(pence) ? pence : null;
}

function penceToString(pence) {
  return (pence / 100).toFixed(2);
}

// ============================================
// REQUEST SCHEMAS
// ============================================

// strictObject rejects unknown fields, so a client
// cannot slip in extra values such as userId.

const topUpSchema = z.strictObject({
  amount: z.union([z.string().max(12), z.number()])
    .transform((value, ctx) => {
      const pence = toPence(value);

      if (
        pence === null ||
        pence < MIN_TOP_UP_PENCE ||
        pence > MAX_TOP_UP_PENCE
      ) {
        ctx.addIssue({
          code: 'custom',
          message: 'Top-up must be between £1.00 and £200.00'
        });
        return z.NEVER;
      }

      return pence;
    })
});

// The buyer sends the price they were shown. The
// server still charges the price stored in the
// database, but refuses the purchase if the two
// differ (e.g. the seller changed the price after
// the page loaded).

const purchaseSchema = z.strictObject({
  expectedPrice: z.union([z.string().max(12), z.number()])
    .transform((value, ctx) => {
      const pence = toPence(value);

      if (pence === null || pence <= 0) {
        ctx.addIssue({
          code: 'custom',
          message: 'Invalid price'
        });
        return z.NEVER;
      }

      return pence;
    })
});

// Same rule as profileRoutes: positive 32-bit integer.
function parseId(value) {
  if (!/^[1-9]\d{0,9}$/.test(String(value))) {
    return null;
  }

  const id = Number(value);

  return id <= 2147483647 ? id : null;
}

module.exports = {
  MIN_TOP_UP_PENCE,
  MAX_TOP_UP_PENCE,
  MAX_BALANCE_PENCE,
  toPence,
  penceToString,
  topUpSchema,
  purchaseSchema,
  parseId
};