const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const dbFile = process.env.DB_PATH || path.join(__dirname, 'data', 'books.db');
if (dbFile !== ':memory:') fs.mkdirSync(path.dirname(dbFile), { recursive: true });

const db = new DatabaseSync(dbFile);
db.exec(`
  CREATE TABLE IF NOT EXISTS books (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT    NOT NULL,
    author     TEXT    NOT NULL,
    category   TEXT    NOT NULL DEFAULT 'Khác',
    year       INTEGER,
    price      REAL    NOT NULL DEFAULT 0,
    quantity   INTEGER NOT NULL DEFAULT 0,
    description TEXT    NOT NULL DEFAULT '',
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

// Dữ liệu mẫu cho lần chạy đầu tiên
const { n } = db.prepare('SELECT COUNT(*) AS n FROM books').get();
if (n === 0 && process.env.SEED !== 'false') {
  const ins = db.prepare(
    'INSERT INTO books (title, author, category, year, price, quantity, description) VALUES (?,?,?,?,?,?,?)'
  );
  const seed = [
    ['Dế Mèn Phiêu Lưu Ký', 'Tô Hoài', 'Thiếu nhi', 1941, 65000, 20, 'Cuộc phiêu lưu của chú dế mèn.'],
    ['Truyện Kiều', 'Nguyễn Du', 'Văn học', 1820, 90000, 15, 'Kiệt tác thơ lục bát của văn học Việt Nam.'],
    ['Số Đỏ', 'Vũ Trọng Phụng', 'Văn học', 1936, 78000, 8, 'Tiểu thuyết trào phúng nổi tiếng.'],
    ['Clean Code', 'Robert C. Martin', 'Lập trình', 2008, 450000, 5, 'Nghệ thuật viết mã sạch.'],
    ['The Pragmatic Programmer', 'Andrew Hunt', 'Lập trình', 1999, 420000, 7, 'Hành trình trở thành lập trình viên thực dụng.'],
    ['Sapiens', 'Yuval Noah Harari', 'Lịch sử', 2011, 220000, 12, 'Lược sử loài người.'],
    ['Nhà Giả Kim', 'Paulo Coelho', 'Tiểu thuyết', 1988, 79000, 25, 'Hành trình theo đuổi vận mệnh.'],
  ];
  for (const s of seed) ins.run(...s);
}

module.exports = db;
