async function api(path, options = {}) {
    let res;
    try {
        res = await fetch(API + path, {
            method: options.method || 'GET',
            credentials: 'include',
            headers: options.body ? { 'Content-Type': 'application/json' } : {},
            body: options.body ? JSON.stringify(options.body) : undefined
        });
    } catch {
        throw new Error('Cannot connect to the server. Is the backend running?');
    }
    let data = {};
        try {
            data = await res.json();
        } catch {
            data = {};
        }
    if (!res.ok) {
        throw new Error(data.error || data.message || `Request failed (${res.status})`);
    }
    return data;
}

function showMessage(text, isError = false) {
    const p = document.getElementById('message');
    if (!p) return;
    p.textContent = text;
    p.dataset.type = isError ? 'error' : 'ok';
}

function fmtDate(value) {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function loadingRow(columns, text) {
    return `<tr><td colspan="${columns}" data-loading>${text}</td></tr>`;
}

function emptyRow(columns, text) {
    return `<tr><td colspan="${columns}">${text}</td></tr>`;
}

async function currentUser() {
    try {
        const data = await api('/auth/me');
        return data.user;
    } catch {
        return null;
    }
}

async function loadTheme() {
    try {
        const data = await api('/preferences');
        document.documentElement.dataset.theme = data.theme;
    } catch {
        document.documentElement.dataset.theme = 'dark';
    }
}

async function toggleTheme() {
    let next = 'dark';
    if (document.documentElement.dataset.theme === 'dark') {
        next = 'light';
    }
    try {
        const data = await api('/preferences', { method: 'PUT', body: { theme: next } });
        document.documentElement.dataset.theme = data.theme;
    } catch (err) {
        showMessage(err.message, true);
    }
}

async function loadNav() {
    loadTheme();
    const nav = document.getElementById('main-nav');
    const user = await currentUser();

    const links = [['index.html', 'Catalogue'], ['clubs.html', 'Clubs']];
    if (!user) {
        links.push(['login.html', 'Log in']);
        links.push(['signup.html', 'Sign up']);
    } else {
        if (user.role === 'USER') links.push(['account.html', 'My account']);
        if (user.role === 'LIBRARIAN' || user.role === 'ADMIN') links.push(['librarian.html', 'Librarian desk']);
        if (user.role === 'ADMIN') links.push(['admin.html', 'Admin']);
    }

    let html = '';
    for (const link of links) {
        let here = '';
        if (location.pathname.endsWith(link[0])) here = ' aria-current="page"';
        html += `<a href="${link[0]}"${here}>${link[1]}</a>`;
    }
    nav.innerHTML = html;

    const themeBtn = document.createElement('button');
    themeBtn.type = 'button';
    themeBtn.id = 'theme-btn';
    themeBtn.textContent = 'Light / Dark';
    themeBtn.addEventListener('click', toggleTheme);
    nav.append(themeBtn);

    if (user) {
        const outBtn = document.createElement('button');
        outBtn.type = 'button';
        outBtn.id = 'logout-btn';
        outBtn.textContent = `Log out (${user.full_name})`;
        outBtn.addEventListener('click', async () => {
            try {
                await api('/auth/logout', { method: 'POST' });
            } finally {
                location.href = 'index.html';
            }
        });
        nav.append(outBtn);
    }
    return user;
}

async function requireRole(roles) {
    const user = await loadNav();
    if (!user || !roles.includes(user.role)) {
        location.href = 'login.html';
        return null;
    }
    return user;
}

function setupTabs(onOpen) {
    const tabs = document.getElementById('tabs');
    tabs.addEventListener('click', (e) => {
        const name = e.target.dataset.tab;
        if (name) openTab(name, onOpen);
    });
}

function openTab(name, onOpen) {
    const panels = document.querySelectorAll('[data-panel]');
    for (const panel of panels) {
        panel.hidden = panel.dataset.panel !== name;
    }
    const buttons = document.querySelectorAll('[data-tab]');
    for (const btn of buttons) {
        btn.setAttribute('aria-selected', btn.dataset.tab === name ? 'true' : 'false');
    }
    showMessage('');
    onOpen(name);
}