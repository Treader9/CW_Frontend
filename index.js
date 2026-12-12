let page = 1;
const LIMIT = 10;
let me = null;

async function loadBooks() {
    const tbody = document.getElementById('book-list');
    tbody.innerHTML = loadingRow(5, 'Loading books...');

    const q = document.getElementById('q').value.trim();
    const available = document.getElementById('available').checked;

    let query = `?page=${page}&limit=${LIMIT}`;
    if (q) query += `&q=${encodeURIComponent(q)}`;
    if (available) query += '&available=true';

    try {
        const data = await api('/books' + query);
        showBooks(data.books);

        let pages = Math.ceil(data.total / LIMIT);
        if (pages < 1) pages = 1;
        document.getElementById('page-label').textContent = `Page ${page} of ${pages}`;
        document.getElementById('prev').disabled = page === 1;
        document.getElementById('next').disabled = page >= pages;
        showMessage('');
    } catch (err) {
        tbody.innerHTML = '';
        showMessage(err.message, true);
    }
}

function showBooks(books) {
    const tbody = document.getElementById('book-list');
    if (books.length === 0) {
        tbody.innerHTML = emptyRow(5, 'No books found.');
        return;
    }

    const canBorrow = me && me.role === 'USER';
    let html = '';
    for (const b of books) {
        let action = '';
        if (canBorrow && b.available_copies > 0) {
            action = `<button type="button" data-borrow="${b.id}">Borrow</button>`;
        }
        html += `
            <tr>
                <td>${esc(b.title)}</td>
                <td>${esc(b.author)}</td>
                <td>${esc(b.genre || '—')}</td>
                <td>${esc(b.available_copies)} / ${esc(b.total_copies)}</td>
                <td>${action}</td>
            </tr>`;
    }
    tbody.innerHTML = html;
}

document.getElementById('book-list').addEventListener('click', async (e) => {
    const id = e.target.dataset.borrow;
    if (!id) return;
    e.target.disabled = true;
    try {
        await api('/loans', { method: 'POST', body: { bookId: Number(id) } });
        showMessage('Reserved! Collect it from the front desk.');
        loadBooks();
    } catch (err) {
        showMessage(err.message, true);
        e.target.disabled = false;
    }
});

document.getElementById('search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    page = 1;
    loadBooks();
});

document.getElementById('prev').addEventListener('click', () => {
    page = page - 1;
    loadBooks();
});

document.getElementById('next').addEventListener('click', () => {
    page = page + 1;
    loadBooks();
});

async function start() {
    me = await loadNav();
    loadBooks();
}

start();