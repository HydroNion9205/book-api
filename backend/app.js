const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const db = require('./db');
const openapi = require('./openapi.json');

const app = express();
app.use(cors());
app.use(express.json());

// ---------- Validate ----------
function validate(body, partial = false) {
  const errors = [];
  const has = (k) => body[k] !== undefined;
  const str = (k, req) => {
    if (!has(k)) { if (req && !partial) errors.push(`${k} là bắt buộc`); return; }
    if (typeof body[k] !== 'string' || (req && !body[k].trim())) errors.push(`${k} phải là chuỗi không rỗng`);
  };
  const num = (k, { int = false, min = 0, max } = {}) => {
    if (!has(k) || body[k] === null) return;
    const v = body[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || (int && !Number.isInteger(v)) || v < min || (max && v > max))
      errors.push(`${k} phải là ${int ? 'số nguyên' : 'số'} >= ${min}${max ? ` và <= ${max}` : ''}`);
  };
  str('title', true);
  str('author', true);
  str('category');
  str('description');
  num('year', { int: true, min: 0, max: new Date().getFullYear() + 1 });
  num('price');
  num('quantity', { int: true });
  return errors;
}

const FIELDS = ['title', 'author', 'category', 'year', 'price', 'quantity', 'description'];

// ---------- Routes ----------
const router = express.Router();

router.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// GET /books?search=&category=&sort=&order=&page=&limit=
router.get('/books', (req, res) => {
  const { search = '', category = '' } = req.query;
  const sortable = ['id', 'title', 'author', 'year', 'price', 'quantity', 'created_at'];
  const sort = sortable.includes(req.query.sort) ? req.query.sort : 'id';
  const order = String(req.query.order).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));

  const where = [];
  const params = [];
  if (search) {
    where.push('(title LIKE ? OR author LIKE ? OR description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (category) { where.push('category = ?'); params.push(category); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const { total } = db.prepare(`SELECT COUNT(*) AS total FROM books ${w}`).get(...params);
  const data = db
    .prepare(`SELECT * FROM books ${w} ORDER BY ${sort} ${order} LIMIT ? OFFSET ?`)
    .all(...params, limit, (page - 1) * limit);

  res.json({ data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } });
});

router.get('/categories', (_req, res) => {
  const rows = db.prepare('SELECT category, COUNT(*) AS count FROM books GROUP BY category ORDER BY category').all();
  res.json({ data: rows });
});

router.get('/stats', (_req, res) => {
  const s = db
    .prepare('SELECT COUNT(*) AS totalBooks, COALESCE(SUM(quantity),0) AS totalQuantity, COALESCE(SUM(price*quantity),0) AS inventoryValue FROM books')
    .get();
  res.json({ data: s });
});

router.get('/books/:id', (req, res) => {
  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
  if (!book) return res.status(404).json({ error: 'Không tìm thấy sách' });
  res.json({ data: book });
});

router.post('/books', (req, res) => {
  const errors = validate(req.body || {});
  if (errors.length) return res.status(400).json({ error: 'Dữ liệu không hợp lệ', details: errors });
  const b = req.body;
  const r = db
    .prepare('INSERT INTO books (title, author, category, year, price, quantity, description) VALUES (?,?,?,?,?,?,?)')
    .run(b.title.trim(), b.author.trim(), (b.category || 'Khác').trim(), b.year ?? null, b.price ?? 0, b.quantity ?? 0, b.description ?? '');
  const book = db.prepare('SELECT * FROM books WHERE id = ?').get(r.lastInsertRowid);
  res.status(201).location(`/api/books/${book.id}`).json({ data: book });
});

function update(req, res, partial) {
  const existing = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Không tìm thấy sách' });
  const errors = validate(req.body || {}, partial);
  if (errors.length) return res.status(400).json({ error: 'Dữ liệu không hợp lệ', details: errors });
  const merged = { ...existing };
  for (const f of FIELDS) {
    if (req.body[f] !== undefined) merged[f] = typeof req.body[f] === 'string' ? req.body[f].trim() : req.body[f];
    else if (!partial) merged[f] = f === 'category' ? 'Khác' : f === 'price' || f === 'quantity' ? 0 : f === 'description' ? '' : f === 'year' ? null : merged[f];
  }
  db.prepare(
    "UPDATE books SET title=?, author=?, category=?, year=?, price=?, quantity=?, description=?, updated_at=datetime('now') WHERE id=?"
  ).run(merged.title, merged.author, merged.category, merged.year, merged.price, merged.quantity, merged.description, existing.id);
  res.json({ data: db.prepare('SELECT * FROM books WHERE id = ?').get(existing.id) });
}
router.put('/books/:id', (req, res) => update(req, res, false));
router.patch('/books/:id', (req, res) => update(req, res, true));

router.delete('/books/:id', (req, res) => {
  const r = db.prepare('DELETE FROM books WHERE id = ?').run(req.params.id);
  if (!r.changes) return res.status(404).json({ error: 'Không tìm thấy sách' });
  res.status(204).end();
});

app.use('/api', router);

// ---------- Giao diện riêng cho API (Swagger UI) ----------
app.get('/openapi.json', (_req, res) => res.json(openapi));
app.use(
  '/docs',
  swaggerUi.serve,
  swaggerUi.setup(openapi, { customSiteTitle: 'Book API - Tài liệu & Thử nghiệm', swaggerOptions: { persistAuthorization: true } })
);

// Chạy không cần Docker/nginx: nếu có thư mục ../frontend thì backend phục vụ luôn giao diện web
const frontendDir = path.join(__dirname, '..', 'frontend');
if (fs.existsSync(path.join(frontendDir, 'index.html'))) app.use(express.static(frontendDir));
else app.get('/', (_req, res) => res.redirect('/docs'));

// ---------- Error handling ----------
app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint không tồn tại' }));
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON không hợp lệ' });
  console.error(err);
  res.status(500).json({ error: 'Lỗi máy chủ' });
});

module.exports = app;
