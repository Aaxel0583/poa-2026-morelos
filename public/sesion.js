// Si la sesión del servidor vence o no existe, cualquier llamada a la API
// responde 401: en ese caso se limpia el usuario guardado y se vuelve al login.
(function () {
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = async function (...args) {
        const resp = await fetchOriginal(...args);
        if (resp.status === 401) {
            localStorage.removeItem('usuarioPOA');
            window.location.href = 'login.html';
        }
        return resp;
    };
})();

async function cerrarSesionServidor() {
    try { await fetch('/api/logout', { method: 'POST' }); } catch (e) { /* sin red: igual salimos */ }
    localStorage.removeItem('usuarioPOA');
    window.location.href = 'login.html';
}
