# Book API – Demo REST API quản lý sách

Backend (Node.js + Express + SQLite) · Frontend (HTML/JS thuần, nginx) · Giao diện API riêng (Swagger UI) · Docker Compose.

## Chạy

```bash
docker compose up --build
```

| Thành phần | URL |
|---|---|
| Giao diện web quản lý sách | http://localhost:8080 |
| Giao diện API (Swagger UI – thử API trực tiếp) | http://localhost:8080/docs hoặc http://localhost:3000/docs |
| REST API | http://localhost:8080/api/books (hoặc cổng 3000) |
| OpenAPI spec | http://localhost:3000/openapi.json |

Dữ liệu lưu trong volume `book-data`. Xóa sạch dữ liệu: `docker compose down -v`.

## Endpoints

| Method | Path | Mô tả |
|---|---|---|
| GET | `/api/books` | Danh sách; query: `search, category, sort, order, page, limit` |
| POST | `/api/books` | Thêm sách |
| GET | `/api/books/:id` | Chi tiết |
| PUT | `/api/books/:id` | Thay thế toàn bộ |
| PATCH | `/api/books/:id` | Cập nhật một phần |
| DELETE | `/api/books/:id` | Xóa |
| GET | `/api/categories` | Thể loại + số lượng |
| GET | `/api/stats` | Thống kê kho |
| GET | `/api/health` | Health check |

Ví dụ:

```bash
curl "http://localhost:8080/api/books?search=clean&sort=price&order=desc"

curl -X POST http://localhost:8080/api/books \
  -H "Content-Type: application/json" \
  -d '{"title":"Đắc Nhân Tâm","author":"Dale Carnegie","category":"Kỹ năng","year":1936,"price":86000,"quantity":10}'

curl -X PATCH http://localhost:8080/api/books/1 -H "Content-Type: application/json" -d '{"price":99000}'
curl -X DELETE http://localhost:8080/api/books/1
```

## Chạy không cần Docker

```bash
cd backend
npm install
npm start      # Giao diện web: http://localhost:3000/   ·   Swagger UI: http://localhost:3000/docs
npm test       # chạy test API
```
Khi chạy kiểu này, backend tự phục vụ luôn thư mục `frontend/` nên không cần nginx.
Cần Node.js >= 22.13 (dùng `node:sqlite` có sẵn, không cần biên dịch native).

## Cấu trúc

```
book-api/
├── docker-compose.yml
├── backend/    # Express API, SQLite, openapi.json, test.js, Dockerfile
└── frontend/   # index.html, style.css, app.js, nginx.conf, Dockerfile
```

## Chạy trên GitHub Codespaces (không cần cài gì)
1. Đưa toàn bộ thư mục này lên một repo GitHub (nhớ có `.devcontainer/`).
2. Nút **Code → Codespaces → Create codespace on main**.
3. Đợi dựng xong, server tự chạy. Mở tab **PORTS**, bấm biểu tượng quả địa cầu ở cổng 3000:
   `/` là giao diện web, `/docs` là Swagger UI.
Nếu server chưa tự chạy: `cd backend && npm start`. Nếu Node < 22.13: `nvm install 22 && nvm use 22`.
