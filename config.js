// Local: the frontend runs on :5500 and the backend on :3000.
// Cloud: both are served from the same address
const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
const API = isLocal ? 'http://localhost:3000/api' : '/api';

// stops XSS
function esc(value) {
    const d = document.createElement('div');
    d.textContent = value ?? '';
    return d.innerHTML;
}