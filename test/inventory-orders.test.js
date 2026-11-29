'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('REGRESSION: exact remaining sellable stock can be sold', function () {
  const products = [{ id: 7, name: 'Rice', stock: 3, reserved: 0 }];
  const items = [{ id: 7, qty: 3 }];

  assert.equal(inventory.getSellableStock(products[0]), 3);
  assert.deepEqual(inventory.check(products, items), { ok: true });
  inventory.reserve(products, items);
  assert.equal(products[0].stock, 0);
  assert.equal(inventory.getSellableStock(products[0]), 0);
});

test('REGRESSION: selling exact remaining stock leaves reserved units protected', function () {
  const products = [{ id: 7, name: 'Rice', stock: 5, reserved: 2 }];
  const items = [{ id: 7, qty: 3 }];

  assert.equal(inventory.getSellableStock(products[0]), 3);
  assert.deepEqual(inventory.check(products, items), { ok: true });
  inventory.reserve(products, items);
  assert.equal(products[0].stock, 2);
  assert.equal(products[0].reserved, 2);
  assert.equal(inventory.getSellableStock(products[0]), 0);
});

test('CURRENT BEHAVIOUR: quantity above remaining sellable stock is rejected', function () {
  const products = [{ id: 7, name: 'Rice', stock: 5, reserved: 2 }];
  const items = [{ id: 7, qty: 4 }];

  assert.deepEqual(inventory.check(products, items), {
    ok: false,
    msg: 'Rice is out of stock (3 sellable available)'
  });
});

test('REGRESSION: duplicate rows totaling more than sellable stock are rejected', function () {
  const products = [{ id: 7, name: 'Rice', stock: 3, reserved: 0 }];
  const items = [{ id: 7, qty: 3 }, { id: 7, qty: 1 }];

  assert.deepEqual(inventory.check(products, items), {
    ok: false,
    msg: 'Rice is out of stock (3 sellable available)'
  });
});

test('REGRESSION: duplicate rows totaling exactly sellable stock are accepted', function () {
  const products = [{ id: 7, name: 'Rice', stock: 3, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [
    { id: 7, qty: 2 },
    { id: 7, qty: 1 }
  ]), { ok: true });
});

test('REGRESSION: duplicate rows below sellable stock are accepted', function () {
  const products = [{ id: 7, name: 'Rice', stock: 3, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [
    { id: 7, qty: 1 },
    { id: 7, qty: 1 }
  ]), { ok: true });
});

test('REGRESSION: duplicate rows cannot consume reserved stock', function () {
  const products = [{ id: 7, name: 'Rice', stock: 5, reserved: 2 }];

  assert.deepEqual(inventory.check(products, [
    { id: 7, qty: 2 },
    { id: 7, qty: 2 }
  ]), {
    ok: false,
    msg: 'Rice is out of stock (3 sellable available)'
  });
});

test('REGRESSION: cancelling an order restores stock exactly once', function () {
  const product = { id: 7, name: 'Rice', stock: 3, reserved: 1 };
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      status: 'completed',
      paymentMode: 'cash',
      items: [{ id: 7, qty: 2 }]
    }]
  };

  const result = orders.cancel(db, 1001, 'Customer changed mind');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(product.stock, 5);
  assert.equal(product.reserved, 1);

  const secondResult = orders.cancel(db, 1001, 'Repeated cancellation');
  assert.equal(secondResult.ok, false);
  assert.equal(product.stock, 5);
  assert.equal(product.reserved, 1);
});

test('REGRESSION: cancelling duplicate product rows restores their stock exactly once', function () {
  const product = { id: 7, name: 'Rice', stock: 2, reserved: 1 };
  const db = {
    products: [product],
    orders: [{
      id: 1002,
      status: 'completed',
      paymentMode: 'cash',
      items: [{ id: 7, qty: 1 }, { id: 7, qty: 2 }]
    }]
  };

  const result = orders.cancel(db, 1002, 'Customer changed mind');

  assert.equal(result.ok, true);
  assert.equal(product.stock, 5);
  assert.equal(product.reserved, 1);

  const secondResult = orders.cancel(db, 1002, 'Repeated cancellation');
  assert.equal(secondResult.ok, false);
  assert.equal(product.stock, 5);
  assert.equal(product.reserved, 1);
});
