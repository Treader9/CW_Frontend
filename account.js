async function loadLoans() {
    const tbody = document.getElementById('loan-list');
    tbody.innerHTML = loadingRow(5, 'Loading loans...');

    const data = await api('/loans/me');
    if (data.loans.length === 0) {
        tbody.innerHTML = emptyRow(5, 'No loans yet. Borrow from the catalogue.');
        return;
    }

    let html = '';
    for (const l of data.loans) {
        let status = l.status;
        let overdue = 'no';
        if (l.is_overdue) {
            status = 'OVERDUE';
            overdue = 'yes';
        }
        html += `
            <tr data-overdue="${overdue}">
                <td>${esc(l.title)}</td>
                <td>${esc(status)}</td>
                <td>${fmtDate(l.requested_at)}</td>
                <td>${fmtDate(l.due_at)}</td>
                <td>${fmtDate(l.returned_at)}</td>
            </tr>`;
    }
    tbody.innerHTML = html;
}

async function loadFines() {
    const tbody = document.getElementById('fine-list');
    tbody.innerHTML = loadingRow(5, 'Loading fines...');

    const data = await api('/fines/me');
    const owed = Number(data.unpaid_total);
    const total = document.getElementById('fine-total');
    if (owed > 0) {
        total.textContent = `You owe ${owed.toFixed(2)} EGP. You can't borrow until it's paid.`;
    } else {
        total.textContent = 'You owe nothing.';
    }

    if (data.fines.length === 0) {
        tbody.innerHTML = emptyRow(5, 'No fines.');
        return;
    }

    let html = '';
    for (const f of data.fines) {
        html += `
            <tr>
                <td>${esc(f.title)}</td>
                <td>${esc(Number(f.amount).toFixed(2))} EGP</td>
                <td>${esc(f.status)}</td>
                <td>${fmtDate(f.created_at)}</td>
                <td>${fmtDate(f.paid_at)}</td>
            </tr>`;
    }
    tbody.innerHTML = html;
}

document.getElementById('delete-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!confirm('Send a request to delete your account? This cannot be undone once approved.')) return;

    const btn = document.getElementById('delete-btn');
    const password = document.getElementById('password').value;
    const reason = document.getElementById('reason').value.trim();

    const body = { password: password };
    if (reason) body.reason = reason;

    btn.disabled = true;
    try {
        await api('/users/me/deletion-request', { method: 'POST', body: body });
        showMessage('Request sent. An admin will review it.');
        e.target.reset();
    } catch (err) {
        showMessage(err.message, true);
    }
    btn.disabled = false;
});

async function start() {
    const user = await requireRole(['USER']);
    if (!user) return;
    document.getElementById('welcome').textContent = `Hello, ${user.full_name}`;
    try {
        await loadLoans();
        await loadFines();
    } catch (err) {
        showMessage(err.message, true);
    }
}

start();