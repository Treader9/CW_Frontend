function niceLabel(key) {
    const words = key.split('_').join(' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
}

async function loadDashboard() {
    document.getElementById('overdue-list').innerHTML = loadingRow(4, 'Loading...');
    document.getElementById('lowstock-list').innerHTML = loadingRow(3, 'Loading...');

    try {
        const data = await api('/librarian/dashboard');

        let stats = '';
        for (const key in data.counts) {
            let value = data.counts[key];
            if (value === null) value = 0;
            if (key === 'unpaid_total') value = Number(value).toFixed(2) + ' EGP';
            stats += `<div><strong>${esc(value)}</strong><span>${esc(niceLabel(key))}</span></div>`;
        }
        document.getElementById('stats').innerHTML = stats;

        let overdue = '';
        for (const l of data.overdue_loans) {
            overdue += `
                <tr data-overdue="yes">
                    <td>${esc(l.full_name)}<br><small>${esc(l.email)}</small></td>
                    <td>${esc(l.title)}</td>
                    <td>${fmtDate(l.due_at)}</td>
                    <td>${esc(l.days_overdue)}</td>
                </tr>`;
        }
        document.getElementById('overdue-list').innerHTML = overdue || emptyRow(4, 'Nothing overdue.');

        let low = '';
        for (const b of data.low_stock_books) {
            low += `
                <tr>
                    <td>${esc(b.title)}</td>
                    <td>${esc(b.author)}</td>
                    <td>${esc(b.available_copies)} / ${esc(b.total_copies)}</td>
                </tr>`;
        }
        document.getElementById('lowstock-list').innerHTML = low || emptyRow(3, 'All books are well stocked.');
    } catch (err) {
        showMessage(err.message, true);
    }
}

async function loadLoans() {
    const tbody = document.getElementById('loan-list');
    tbody.innerHTML = loadingRow(7, 'Loading loans...');
    const status = document.getElementById('loan-status').value;

    let path = '/loans';
    if (status) path += `?status=${status}`;

    try {
        const data = await api(path);
        if (data.loans.length === 0) {
            tbody.innerHTML = emptyRow(7, 'No loans here.');
            return;
        }

        let html = '';
        for (const l of data.loans) {
            let action = '';
            if (l.status === 'REQUESTED') action = `<button type="button" data-pickup="${l.id}">Confirm pickup</button>`;
            if (l.status === 'ACTIVE') action = `<button type="button" data-return="${l.id}">Confirm return</button>`;
            html += `
                <tr data-overdue="${l.is_overdue ? 'yes' : 'no'}">
                    <td>${esc(l.id)}</td>
                    <td>${esc(l.full_name)}<br><small>${esc(l.email)}</small></td>
                    <td>${esc(l.title)}</td>
                    <td>${esc(l.status)}</td>
                    <td>${fmtDate(l.requested_at)}</td>
                    <td>${fmtDate(l.due_at)}</td>
                    <td>${action}</td>
                </tr>`;
        }
        tbody.innerHTML = html;
    } catch (err) {
        tbody.innerHTML = '';
        showMessage(err.message, true);
    }
}

document.getElementById('loan-status').addEventListener('change', loadLoans);

document.getElementById('loan-list').addEventListener('click', async (e) => {
    const pickupId = e.target.dataset.pickup;
    const returnId = e.target.dataset.return;
    if (!pickupId && !returnId) return;

    e.target.disabled = true;
    try {
        if (pickupId) {
            await api(`/loans/${pickupId}/pickup`, { method: 'PATCH' });
            showMessage(`Loan #${pickupId} picked up. Due in 14 days.`);
        } else {
            const data = await api(`/loans/${returnId}/return`, { method: 'PATCH' });
            if (data.fine) {
                showMessage(`Loan #${returnId} returned ${data.fine.days_late} day(s) late. Fine: ${Number(data.fine.amount).toFixed(2)} EGP.`);
            } else {
                showMessage(`Loan #${returnId} returned on time.`);
            }
        }
        loadLoans();
    } catch (err) {
        showMessage(err.message, true);
        e.target.disabled = false;
    }
});

async function loadFines() {
    const tbody = document.getElementById('fine-list');
    tbody.innerHTML = loadingRow(7, 'Loading fines...');
    const status = document.getElementById('fine-status').value;

    let path = '/fines';
    if (status) path += `?status=${status}`;

    try {
        const data = await api(path);
        if (data.fines.length === 0) {
            tbody.innerHTML = emptyRow(7, 'No fines here.');
            return;
        }

        let html = '';
        for (const f of data.fines) {
            let action = `Paid ${fmtDate(f.paid_at)}`;
            if (f.status === 'UNPAID') action = `<button type="button" data-paid="${f.id}">Mark paid</button>`;
            html += `
                <tr>
                    <td>${esc(f.id)}</td>
                    <td>${esc(f.full_name)}<br><small>${esc(f.email)}</small></td>
                    <td>${esc(f.title)}</td>
                    <td>${esc(Number(f.amount).toFixed(2))} EGP</td>
                    <td>${esc(f.status)}</td>
                    <td>${fmtDate(f.created_at)}</td>
                    <td>${action}</td>
                </tr>`;
        }
        tbody.innerHTML = html;
    } catch (err) {
        tbody.innerHTML = '';
        showMessage(err.message, true);
    }
}

document.getElementById('fine-status').addEventListener('change', loadFines);

document.getElementById('fine-list').addEventListener('click', async (e) => {
    const id = e.target.dataset.paid;
    if (!id) return;
    if (!confirm(`Confirm cash received for fine #${id}?`)) return;

    e.target.disabled = true;
    try {
        await api(`/fines/${id}/paid`, { method: 'PATCH' });
        showMessage(`Fine #${id} marked as paid.`);
        loadFines();
    } catch (err) {
        showMessage(err.message, true);
        e.target.disabled = false;
    }
});

document.getElementById('book-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('b-title').value.trim();
    const author = document.getElementById('b-author').value.trim();
    const genre = document.getElementById('b-genre').value.trim();
    const isbn = document.getElementById('b-isbn').value.trim();
    const year = document.getElementById('b-year').value.trim();
    const copies = document.getElementById('b-copies').value.trim();
    const description = document.getElementById('b-description').value.trim();

    const body = { title: title, author: author, copies: Number(copies) };
    if (genre) body.genre = genre;
    if (isbn) body.isbn = isbn;
    if (year) body.published_year = Number(year);
    if (description) body.description = description;

    const btn = document.getElementById('book-btn');
    btn.disabled = true;
    try {
        await api('/books', { method: 'POST', body: body });
        showMessage(`"${title}" was added to the catalogue.`);
        e.target.reset();
    } catch (err) {
        showMessage(err.message, true);
    }
    btn.disabled = false;
});

let owner = null;
let members = [];
let lastResults = [];

function showChosen() {
    const ownerBox = document.getElementById('chosen-owner');
    if (owner) {
        ownerBox.innerHTML = `${esc(owner.full_name)} (${esc(owner.email)})
            <button type="button" data-clear-owner="yes" data-variant="danger">Remove</button>`;
    } else {
        ownerBox.textContent = 'None chosen yet.';
    }

    let html = '';
    for (const m of members) {
        html += `<li>${esc(m.full_name)} (${esc(m.email)})
            <button type="button" data-remove="${m.id}" data-variant="danger">Remove</button></li>`;
    }
    if (html === '') html = '<li>None yet.</li>';
    document.getElementById('chosen-members').innerHTML = html;
}

function findReader(id) {
    for (const u of lastResults) {
        if (u.id === Number(id)) return u;
    }
    return null;
}

function isMember(id) {
    for (const m of members) {
        if (m.id === id) return true;
    }
    return false;
}

async function searchReaders() {
    const tbody = document.getElementById('reader-results');
    tbody.innerHTML = loadingRow(3, 'Searching...');
    const q = document.getElementById('reader-q').value.trim();

    let path = '/admin/users?role=USER';
    if (q) path += `&q=${encodeURIComponent(q)}`;

    try {
        const data = await api(path);
        lastResults = data.users;
        if (lastResults.length === 0) {
            tbody.innerHTML = emptyRow(3, 'No readers found.');
            return;
        }

        let html = '';
        for (const u of lastResults) {
            html += `
                <tr>
                    <td>${esc(u.full_name)}</td>
                    <td>${esc(u.email)}</td>
                    <td>
                        <button type="button" data-owner="${u.id}">Make owner</button>
                        <button type="button" data-member="${u.id}">Add member</button>
                    </td>
                </tr>`;
        }
        tbody.innerHTML = html;
    } catch (err) {
        tbody.innerHTML = '';
        showMessage(err.message, true);
    }
}

document.getElementById('reader-search-btn').addEventListener('click', searchReaders);

document.getElementById('reader-q').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        searchReaders();
    }
});

document.getElementById('reader-results').addEventListener('click', (e) => {
    const ownerId = e.target.dataset.owner;
    const memberId = e.target.dataset.member;

    if (ownerId) {
        owner = findReader(ownerId);
        const kept = [];
        for (const m of members) {
            if (m.id !== owner.id) kept.push(m);
        }
        members = kept;
    }

    if (memberId) {
        const reader = findReader(memberId);
        if (owner && owner.id === reader.id) {
            showMessage('That reader is already the owner.', true);
            return;
        }
        if (isMember(reader.id)) {
            showMessage('That reader is already added.', true);
            return;
        }
        members.push(reader);
    }

    showMessage('');
    showChosen();
});

document.getElementById('club-form').addEventListener('click', (e) => {
    if (e.target.dataset.clearOwner) {
        owner = null;
        showChosen();
    }
    const removeId = e.target.dataset.remove;
    if (removeId) {
        const kept = [];
        for (const m of members) {
            if (m.id !== Number(removeId)) kept.push(m);
        }
        members = kept;
        showChosen();
    }
});

document.getElementById('club-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!owner) {
        showMessage('Choose an owner.', true);
        return;
    }
    if (members.length < 3) {
        showMessage('Add at least 3 members.', true);
        return;
    }

    const memberIds = [];
    for (const m of members) {
        memberIds.push(m.id);
    }

    const btn = document.getElementById('club-btn');
    btn.disabled = true;
    try {
        await api('/clubs', {
            method: 'POST',
            body: {
                name: document.getElementById('c-name').value.trim(),
                description: document.getElementById('c-description').value.trim(),
                owner_id: owner.id,
                member_ids: memberIds
            }
        });
        showMessage('Club created.');
        e.target.reset();
        owner = null;
        members = [];
        lastResults = [];
        document.getElementById('reader-results').innerHTML = '';
        showChosen();
    } catch (err) {
        showMessage(err.message, true);
    }
    btn.disabled = false;
});

function onTab(name) {
    if (name === 'dashboard') loadDashboard();
    if (name === 'loans') loadLoans();
    if (name === 'fines') loadFines();
}

async function start() {
    const user = await requireRole(['LIBRARIAN', 'ADMIN']);
    if (!user) return;
    setupTabs(onTab);
    showChosen();
    openTab('dashboard', onTab);
}

start();