function homeFor(role) {
    if (role === 'ADMIN') return 'admin.html';
    if (role === 'LIBRARIAN') return 'librarian.html';
    return 'index.html';
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-btn');
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    btn.disabled = true;
    try {
        const data = await api('/auth/login', { method: 'POST', body: { email: email, password: password } });
        location.href = homeFor(data.user.role);
    } catch (err) {
        showMessage(err.message, true);
        btn.disabled = false;
    }
});

async function start() {
    const user = await loadNav();
    if (user) location.href = homeFor(user.role);
}

start();