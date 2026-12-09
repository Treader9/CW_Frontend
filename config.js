const API = `http://${window.location.hostname || '127.0.0.1'}:3000/api`;

function esc(value) {
    const d =document.createElement('div');
    d.textContent = value ?? '';
    return d.innerHTML;
}
