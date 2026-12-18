const API = '/api';
const $ = (s) => document.querySelector(s);
const fmtMoney = (n) => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = { page: 1, limit: 8, search: '', category: '', sort: 'id', order: 'desc', totalPages: 1 };

async function api(path, opts = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 204) return null;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || 'Lỗi không xác định');
    err.details = json.details;
    throw err;
  }
  return json;
}

function toast(msg, isErr = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show' + (isErr ? ' err' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.className = ''), 2600);
}

async function loadStats() {
  const { data } = await api('/stats');
  $('#stats').innerHTML = `
    <div class="stat"><span>Đầu sách</span><b>${data.totalBooks}</b></div>
    <div class="stat"><span>Tổng số lượng</span><b>${data.totalQuantity}</b></div>
    <div class="stat"><span>Giá trị tồn kho</span><b>${fmtMoney(data.inventoryValue)}</b></div>`;
}

async function loadCategories() {
  const { data } = await api('/categories');
  const cur = $('#category').value;
  $('#category').innerHTML =
    '<option value="">Tất cả thể loại</option>' +
    data.map((c) => `<option value="${esc(c.category)}">${esc(c.category)} (${c.count})</option>`).join('');
  $('#category').value = cur;
  $('#cat-list').innerHTML = data.map((c) => `<option value="${esc(c.category)}">`).join('');
}

async function loadBooks() {
  const q = new URLSearchParams({
    page: state.page, limit: state.limit, search: state.search,
    category: state.category, sort: state.sort, order: state.order,
  });
  const { data, meta } = await api('/books?' + q);
  state.totalPages = meta.totalPages || 1;
  $('#rows').innerHTML = data.map((b) => `
    <tr>
      <td>${b.id}</td>
      <td>${esc(b.title)}</td>
      <td>${esc(b.author)}</td>
      <td><span class="tag">${esc(b.category)}</span></td>
      <td>${b.year ?? '—'}</td>
      <td class="num">${fmtMoney(b.price)}</td>
      <td class="num">${b.quantity}</td>
      <td class="row-actions">
        <button data-edit="${b.id}">Sửa</button>
        <button class="danger" data-del="${b.id}" data-title="${esc(b.title)}">Xóa</button>
      </td>
    </tr>`).join('');
  $('#empty').hidden = data.length > 0;
  $('#page-info').textContent = `Trang ${meta.page}/${state.totalPages} · ${meta.total} sách`;
  $('#prev').disabled = state.page <= 1;
  $('#next').disabled = state.page >= state.totalPages;
}

async function refresh() {
  try { await Promise.all([loadBooks(), loadStats(), loadCategories()]); }
  catch (e) { toast('Không tải được dữ liệu: ' + e.message, true); }
}

// ----- Dialog thêm/sửa -----
const dlg = $('#dlg'), form = $('#form');

function openForm(book) {
  form.reset();
  $('#form-error').hidden = true;
  $('#dlg-title').textContent = book ? 'Sửa sách' : 'Thêm sách';
  form.id.value = book?.id ?? '';
  if (book) for (const k of ['title', 'author', 'category', 'year', 'price', 'quantity', 'description']) form[k].value = book[k] ?? '';
  dlg.showModal();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(form);
  const body = {
    title: f.get('title'), author: f.get('author'),
    category: f.get('category') || 'Khác',
    year: f.get('year') === '' ? null : Number(f.get('year')),
    price: Number(f.get('price') || 0),
    quantity: Number(f.get('quantity') || 0),
    description: f.get('description'),
  };
  const id = f.get('id');
  try {
    await api(id ? `/books/${id}` : '/books', { method: id ? 'PUT' : 'POST', body });
    dlg.close();
    toast(id ? 'Đã cập nhật sách' : 'Đã thêm sách');
    refresh();
  } catch (err) {
    const el = $('#form-error');
    el.textContent = [err.message, ...(err.details || [])].join(' – ');
    el.hidden = false;
  }
});

$('#cancel').onclick = () => dlg.close();
$('#btn-add').onclick = () => openForm();

$('#rows').addEventListener('click', async (e) => {
  const edit = e.target.closest('[data-edit]');
  const del = e.target.closest('[data-del]');
  try {
    if (edit) openForm((await api('/books/' + edit.dataset.edit)).data);
    if (del && confirm(`Xóa sách "${del.dataset.title}"?`)) {
      await api('/books/' + del.dataset.del, { method: 'DELETE' });
      toast('Đã xóa sách');
      if ($('#rows').children.length === 1 && state.page > 1) state.page--;
      refresh();
    }
  } catch (err) { toast(err.message, true); }
});

// ----- Bộ lọc -----
let timer;
$('#search').addEventListener('input', (e) => {
  clearTimeout(timer);
  timer = setTimeout(() => { state.search = e.target.value.trim(); state.page = 1; loadBooks(); }, 300);
});
$('#category').onchange = (e) => { state.category = e.target.value; state.page = 1; loadBooks(); };
$('#sort').onchange = (e) => { [state.sort, state.order] = e.target.value.split('|'); state.page = 1; loadBooks(); };
$('#prev').onclick = () => { state.page--; loadBooks(); };
$('#next').onclick = () => { state.page++; loadBooks(); };

refresh();
