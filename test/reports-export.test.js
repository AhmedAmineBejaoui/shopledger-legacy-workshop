const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadExport(adminKey) {
  const handlers = new Map();
  let reads = 0;
  const snapshot = { fixture: 'synthetic' };
  const router = { get(route, handler) { handlers.set(route, handler); }, post() {} };
  const fakeRequire = (name) => {
    if (name === 'express') return { Router: () => router };
    if (name === 'node:crypto') return require('node:crypto');
    if (name === '../config') return { adminKey };
    if (name === '../lib/store') return { read() { reads++; return snapshot; } };
    return {};
  };
  vm.runInNewContext(readFileSync(path.join(__dirname, '../routes/reports.js'), 'utf8'), {
    require: fakeRequire, module: { exports: {} }
  });
  return { handler: handlers.get('/admin/export'), reads: () => reads };
}
function response() {
  return { code: 200, data: undefined, headers: {},
    set(name, value) { this.headers[name] = value; return this; },
    status(code) { this.code = code; return this; }, sendStatus(code) { this.code = code; return this; },
    json(data) { this.data = data; return this; } };
}
test('matching configured bearer exports the synthetic snapshot without caching', () => {
  const route = loadExport('test-fixture');
  const res = response();
  route.handler({ query: {}, get: () => 'Bearer test-fixture' }, res);
  assert.equal(res.code, 200);
  assert.equal(res.data.fixture, 'synthetic');
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.equal(route.reads(), 1);
});
test('wrong header credentials are denied without reading data', () => {
  const route = loadExport('test-fixture');
  const res = response();
  route.handler({ query: {}, get: () => 'Bearer wrong-fixture' }, res);
  assert.equal(res.code, 403);
  assert.equal(route.reads(), 0);
});

test('query credentials cannot authorize an export, even with a correct fixture', () => {
  for (const headers of [undefined, 'Bearer test-fixture']) {
    const route = loadExport('test-fixture');
    const res = response();
    route.handler({ query: { key: 'test-fixture' }, get: () => headers }, res);
    assert.equal(res.code, 400);
    assert.equal(route.reads(), 0);
  }
});

test('missing and malformed authentication headers are denied', () => {
  for (const header of [undefined, '', 'test-fixture', 'Basic test-fixture', 'Bearer', 'Bearer test-fixture extra']) {
    const route = loadExport('test-fixture');
    const res = response();
    route.handler({ query: {}, get: () => header }, res);
    assert.equal(res.code, 403);
    assert.equal(route.reads(), 0);
  }
});

test('unconfigured export fails closed without reading data', () => {
  for (const key of [undefined, '', ' ', 'contains whitespace']) {
    const route = loadExport(key);
    const res = response();
    route.handler({ query: {}, get: () => 'Bearer test-fixture' }, res);
    assert.equal(res.code, 503);
    assert.equal(route.reads(), 0);
    assert.equal(res.headers['Cache-Control'], 'no-store');
  }
});

test('configuration reads only the environment and has no fallback', () => {
  const source = readFileSync(path.join(__dirname, '../config.js'), 'utf8');
  for (const [env, expected] of [[{}, undefined], [{ SHOPLEDGER_ADMIN_KEY: 'synthetic-only' }, 'synthetic-only']]) {
    const module = { exports: {} };
    vm.runInNewContext(source, { module, process: { env } });
    assert.equal(module.exports.adminKey, expected);
  }
});
