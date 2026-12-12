let me = null;
const ROLES = ['USER', 'LIBRARIAN', 'ADMIN'];
const ALERTS = ['LOGIN_FAILED', 'ACCESS_DENIED', 'INVALID_TOKEN', 'TOKEN_BINDING_FAILED', 'DELETED_USER_TOKEN', 'RATE_LIMITED'];

async function loadUsers() {
    const tbody = document.getElementById('user-list');
    tbody.innerHTML = loadingRow(6, 'Loading users...');

    const q = document.getElementById('user-q').value.trim();
    const role = document.getElementById('user-role').value;

    let path = '/admin/users';
    const parts = [];
    if (q) parts.push(`q=${encodeURIComponent(q)}`);
    if (role) parts.push(`role=${role}`);
    if (parts.length > 0) path += '?' + parts.join('&');

    try {
        const data = await api(path);
        if (data.users.length === 0) {
            tbody.innerHTML = emptyRow(6, 'No users found.');
            return;
        }

        let html = '';
        for (const u of data.users) {
            const isMe = u.id === me.id;

            let options = '';
            for (const r of ROLES) {
                const selected = r === u.role ? ' selected' : '';
                options += `<option value="${r}"${selected}>${r}</option>`;
            }

            let actions = '<small>You</small>';
            if (!isMe) {
                actions = `
                    <button type="button" data-save-role="${u.id}">Save role</button>
                    <button type="button" data-rename="${u.id}">Rename</button>`;
            }

            html += `
                <tr>
                    <td>${esc(u.id)}</td>
                    <td>${esc(u.full_name)}</td>
                    <td>${esc(u.email)}</td>
                    <td><select data-role-for="${u.id}" aria-label="Role"${isMe ? ' disabled' : ''}>${options}</select></td>
                    <td>${fmtDate(u.created_at)}</td>
                    <td>${actions}</td>
                </tr>`;
        }
        tbody.innerHTML = html;
    } catch (err) {
        tbody.innerHTML = '';
        showMessage(err.message, true);
    }
}

document.getElementById('user-filter').addEventListener('submit', (e) => {
    e.preventDefault();
    loadUsers();
});

document.getElementById('user-list').addEventListener('click', async (e) => {
    const saveId = e.target.dataset.saveRole;
    const renameId = e.target.dataset.rename;

    try {
        if (saveId) {
            const role = document.querySelector(`[data-role-for="${saveId}"]`).value;
            if (!confirm(`Change user #${saveId} to ${role}?`)) return;
            await api(`/admin/users/${saveId}/role`, { method: 'PATCH', body: { role: role } });
            showMessage(`User #${saveId} is now ${role}.`);
            loadUsers();
        }
        if (renameId) {
            const newName = prompt('New full name:');
            if (newName === null) return;
            await api(`/admin/users/${renameId}`, { method: 'PATCH', body: { full_Name: newName.trim() } });
            showMessage('Name updated.');
            loadUsers();
        }
    } catch (err) {
        showMessage(err.message, true);
    }
});

document.getElementById('librarian-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('librarian-btn');
    const body = {
        full_Name: document.getElementById('l-name').value.trim(),
        email: document.getElementById('l-email').value.trim(),
        password: document.getElementById('l-password').value
    };

    btn.disabled = true;
    try {
        await api('/admin/librarians', { method: 'POST', body: body });
        showMessage('Librarian account created.');
        e.target.reset();
    } catch (err) {
        showMessage(err.message, true);
    }
    btn.disabled = false;
});

async function loadDeletions() {
    const tbody = document.getElementById('deletion-list');
    tbody.innerHTML = loadingRow(6, 'Loading requests...');
    const status = document.getElementById('deletion-status').value;

    try {
        const data = await api(`/admin/deletion-requests?status=${status}`);
        if (data.requests.length === 0) {
            tbody.innerHTML = emptyRow(6, 'No requests here.');
            return;
        }

        let html = '';
        for (const r of data.requests) {
            let action = `Reviewed ${fmtDate(r.reviewed_at)}`;
            if (r.status === 'PENDING') {
                action = `
                    <button type="button" data-decide="APPROVE" data-id="${r.id}" data-variant="danger">Approve</button>
                    <button type="button" data-decide="REJECT" data-id="${r.id}">Reject</button>`;
            }
            html += `
                <tr>
                    <td>${esc(r.id)}</td>
                    <td>${esc(r.email)}</td>
                    <td>${esc(r.reason || '—')}</td>
                    <td>${esc(r.status)}</td>
                    <td>${fmtDate(r.created_at)}</td>
                    <td>${action}</td>
                </tr>`;
        }
        tbody.innerHTML = html;
    } catch (err) {
        tbody.innerHTML = '';
        showMessage(err.message, true);
    }
}

document.getElementById('deletion-status').addEventListener('change', loadDeletions);

document.getElementById('deletion-list').addEventListener('click', async (e) => {
    const decision = e.target.dataset.decide;
    const id = e.target.dataset.id;
    if (!decision) return;

    let question = `Reject request #${id}?`;
    if (decision === 'APPROVE') question = `Approve request #${id}? The account will be deleted. This cannot be undone.`;
    if (!confirm(question)) return;

    e.target.disabled = true;
    try {
        const data = await api(`/admin/deletion-requests/${id}`, { method: 'PATCH', body: { decision: decision } });
        showMessage(data.message);
        loadDeletions();
    } catch (err) {
        showMessage(err.message, true);
        e.target.disabled = false;
    }
});

async function loadLogs() {
    const tbody = document.getElementById('log-list');
    tbody.innerHTML = loadingRow(6, 'Loading logs...');
    const event = document.getElementById('log-event').value;

    let path = '/admin/logs';
    if (event) path += `?event=${encodeURIComponent(event)}`;

    try {
        const data = await api(path);
        if (data.logs.length === 0) {
            tbody.innerHTML = emptyRow(6, 'No events.');
            return;
        }

        let html = '';
        for (const l of data.logs) {
            const alert = ALERTS.includes(l.event) ? 'yes' : 'no';
            html += `
                <tr data-alert="${alert}">
                    <td>${esc(new Date(l.created_at).toLocaleString('en-GB'))}</td>
                    <td>${esc(l.event)}</td>
                    <td>${esc(l.user_id || '—')}</td>
                    <td>${esc(l.email || '—')}</td>
                    <td>${esc(l.ip || '—')}</td>
                    <td>${esc(l.details || '')}</td>
                </tr>`;
        }
        tbody.innerHTML = html;
    } catch (err) {
        tbody.innerHTML = '';
        showMessage(err.message, true);
    }
}

document.getElementById('log-event').addEventListener('change', loadLogs);

function onTab(name) {
    if (name === 'users') loadUsers();
    if (name === 'deletions') loadDeletions();
    if (name === 'logs') loadLogs();
}

async function start() {
    me = await requireRole(['ADMIN']);
    if (!me) return;
    setupTabs(onTab);
    openTab('users', onTab);
}

start();