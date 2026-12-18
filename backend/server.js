const app = require('./app');

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Book API chạy tại http://localhost:${PORT}`);
  console.log(`Giao diện web:    http://localhost:${PORT}/`);
  console.log(`Swagger UI:       http://localhost:${PORT}/docs`);
});
