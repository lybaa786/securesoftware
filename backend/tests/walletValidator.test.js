const test = require('node:test');
const assert = require('node:assert/strict');

const {
  toPence,
  penceToString,
  topUpSchema,
  purchaseSchema,
  parseId
} = require('../src/validators/walletValidator');

test('toPence converts valid amounts exactly', () => {
  assert.equal(toPence('10'), 1000);
  assert.equal(toPence('10.5'), 1050);
  assert.equal(toPence('10.05'), 1005);
  assert.equal(toPence(12.5), 1250);
  assert.equal(toPence(' 0.99 '), 99);
});

test('toPence rejects malformed or dangerous amounts', () => {
  for (const bad of [
    '-5', '1e3', '10.999', 'abc', '', '.5', '10.',
    '1,000', 'NaN', 'Infinity', '0x10', null, undefined,
    {}, [], true, 0.1 + 0.2, -1
  ]) {
    assert.equal(toPence(bad), null, `should reject ${String(bad)}`);
  }
});

test('penceToString formats two decimal places', () => {
  assert.equal(penceToString(1050), '10.50');
  assert.equal(penceToString(5), '0.05');
});

test('top-up enforces £1 - £200 range', () => {
  assert.equal(topUpSchema.safeParse({ amount: '20' }).data.amount, 2000);
  assert.equal(topUpSchema.safeParse({ amount: '200.00' }).success, true);
  assert.equal(topUpSchema.safeParse({ amount: '0.99' }).success, false);
  assert.equal(topUpSchema.safeParse({ amount: '200.01' }).success, false);
  assert.equal(topUpSchema.safeParse({ amount: '-50' }).success, false);
});

test('top-up rejects extra fields such as userId', () => {
  const result = topUpSchema.safeParse({ amount: '10', userId: 2 });
  assert.equal(result.success, false);
});

test('purchase requires a positive expected price', () => {
  assert.equal(purchaseSchema.safeParse({ expectedPrice: '25.00' }).data.expectedPrice, 2500);
  assert.equal(purchaseSchema.safeParse({ expectedPrice: '0' }).success, false);
  assert.equal(purchaseSchema.safeParse({}).success, false);
  assert.equal(purchaseSchema.safeParse({ expectedPrice: '1', price: '0.01' }).success, false);
});

test('parseId only accepts positive 32-bit integers', () => {
  assert.equal(parseId('7'), 7);
  assert.equal(parseId('2147483647'), 2147483647);
  for (const bad of ['0', '-1', '1.5', '2147483648', '07', 'abc', '1 OR 1=1']) {
    assert.equal(parseId(bad), null, `should reject ${bad}`);
  }
});