process.env.DB_PATH = ':memory:';
const test = require('node:test');
const assert = require('node:assert');
const app = require('./app');

let server, base;
test.before(async () => {
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const call = async (method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
};

test('health', async () => {
  const r = await call('GET', '/api/health');
  assert.strictEqual(r.status, 200);
});

test('list + pagination + search', async () => {
  const r = await call('GET', '/api/books?limit=3');
  assert.strictEqual(r.body.data.length, 3);
  assert.ok(r.body.meta.total >= 7);
  const s = await call('GET', '/api/books?search=clean');
  assert.strictEqual(s.body.data.length, 1);
  const c = await call('GET', '/api/books?category=Lập trình&sort=price&order=desc');
  assert.strictEqual(c.body.data[0].title, 'Clean Code');
});

test('CRUD flow', async () => {
  const created = await call('POST', '/api/books', { title: 'Test', author: 'Me', price: 10, quantity: 2 });
  assert.strictEqual(created.status, 201);
  const id = created.body.data.id;

  assert.strictEqual((await call('GET', `/api/books/${id}`)).body.data.title, 'Test');

  const put = await call('PUT', `/api/books/${id}`, { title: 'Test 2', author: 'You' });
  assert.strictEqual(put.body.data.title, 'Test 2');
  assert.strictEqual(put.body.data.price, 0);

  const patch = await call('PATCH', `/api/books/${id}`, { price: 99 });
  assert.strictEqual(patch.body.data.price, 99);
  assert.strictEqual(patch.body.data.title, 'Test 2');

  assert.strictEqual((await call('DELETE', `/api/books/${id}`)).status, 204);
  assert.strictEqual((await call('GET', `/api/books/${id}`)).status, 404);
  assert.strictEqual((await call('DELETE', `/api/books/${id}`)).status, 404);
});

test('validation', async () => {
  const r = await call('POST', '/api/books', { title: '', price: -1, year: 'abc' });
  assert.strictEqual(r.status, 400);
  assert.ok(r.body.details.length >= 3);
});

test('stats, categories, docs', async () => {
  assert.ok((await call('GET', '/api/stats')).body.data.totalBooks >= 7);
  assert.ok((await call('GET', '/api/categories')).body.data.length > 0);
  assert.strictEqual((await fetch(base + '/openapi.json')).status, 200);
  assert.strictEqual((await fetch(base + '/docs/')).status, 200);
});
