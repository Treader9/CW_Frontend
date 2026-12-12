const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,72}$/;

document.getElementById('signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fullName = document.getElementById('full-name').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm').value;

    if (!strongPassword.test(password)) {
        showMessage('Password is not strong enough.', true);
        return;
    }
    if (password !== confirmPassword) {
        showMessage('Passwords do not match.', true);
        return;
    }

    const btn = document.getElementById('signup-btn');
    btn.disabled = true;
    try {
        await api('/auth/register', {
            method: 'POST',
            body: { email: email, password: password, full_Name: fullName }
        });
        location.href = 'index.html';
    } catch (err) {
        showMessage(err.message, true);
        btn.disabled = false;
    }
});

async function start() {
    const user = await loadNav();
    if (user) location.href = 'index.html';
}

start();