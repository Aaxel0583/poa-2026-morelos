// Sesión del lado del servidor.
// Antes la sesión solo vivía en el localStorage del navegador, así que la API
// respondía a cualquiera. Ahora el login entrega una cookie firmada (HttpOnly)
// y el servidor la revisa en cada página protegida y en cada ruta de la API.
// No usa dependencias nuevas: solo el módulo crypto de Node.

const crypto = require('crypto');
const path = require('path');

const NOMBRE_COOKIE = 'sesion_poa';
const DURACION_MS = 8 * 60 * 60 * 1000; // 8 horas

let SECRETO = process.env.SESSION_SECRET;
if (!SECRETO) {
    // Sin SESSION_SECRET la app sigue protegida, pero las sesiones se pierden
    // cada vez que el servidor reinicia (en el plan gratis de Render, al despertar).
    SECRETO = crypto.randomBytes(32).toString('hex');
    console.warn('AVISO: falta SESSION_SECRET. Se usa un secreto temporal; las sesiones se cerrarán al reiniciar.');
}

function firmar(texto) {
    return crypto.createHmac('sha256', SECRETO).update(texto).digest('base64url');
}

function crearToken(usuario) {
    const datos = {
        id: usuario.id_usuario,
        rol: usuario.rol,
        dep: usuario.id_dependencia,
        exp: Date.now() + DURACION_MS
    };
    const cuerpo = Buffer.from(JSON.stringify(datos)).toString('base64url');
    return `${cuerpo}.${firmar(cuerpo)}`;
}

function leerToken(token) {
    if (typeof token !== 'string') return null;
    const [cuerpo, firma] = token.split('.');
    if (!cuerpo || !firma) return null;
    const esperada = Buffer.from(firmar(cuerpo));
    const recibida = Buffer.from(firma);
    if (esperada.length !== recibida.length || !crypto.timingSafeEqual(esperada, recibida)) return null;
    try {
        const datos = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8'));
        if (!datos.exp || datos.exp < Date.now()) return null;
        return datos;
    } catch {
        return null;
    }
}

function leerCookie(req, nombre) {
    const cabecera = req.headers.cookie || '';
    for (const parte of cabecera.split(';')) {
        const i = parte.indexOf('=');
        if (i === -1) continue;
        if (parte.slice(0, i).trim() === nombre) return decodeURIComponent(parte.slice(i + 1).trim());
    }
    return null;
}

function opcionesCookie() {
    return {
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production' || !!process.env.RENDER,
        maxAge: DURACION_MS,
        path: '/'
    };
}

function iniciarSesion(res, usuario) {
    res.cookie(NOMBRE_COOKIE, crearToken(usuario), opcionesCookie());
}

function cerrarSesion(res) {
    const { maxAge, ...resto } = opcionesCookie();
    res.clearCookie(NOMBRE_COOKIE, resto);
}

function sesionDe(req) {
    return leerToken(leerCookie(req, NOMBRE_COOKIE));
}

// Para la API: responde 401/403 en JSON.
function exigirSesion(...roles) {
    return (req, res, next) => {
        const sesion = sesionDe(req);
        if (!sesion) return res.status(401).json({ exito: false, mensaje: 'Inicia sesión para continuar.' });
        if (roles.length && !roles.includes(sesion.rol)) {
            return res.status(403).json({ exito: false, mensaje: 'No tienes permiso para esta acción.' });
        }
        req.sesion = sesion;
        next();
    };
}

// Para las páginas HTML: sin sesión o sin el rol, manda al login.
// Va antes de express.static para que el HTML ni siquiera se entregue.
const PAGINAS_PROTEGIDAS = {
    '/captura.html': [],                       // cualquier usuario con sesión
    '/index.html': ['ADMIN', 'SUPERADMIN'],
    '/presidencia.html': ['ADMIN', 'SUPERADMIN'],
    '/reporte.html': ['ADMIN', 'SUPERADMIN'],
    '/superadmin.html': ['SUPERADMIN']
};

function rutaNormalizada(req) {
    let ruta;
    try { ruta = decodeURIComponent(req.path); } catch { ruta = req.path; }
    return path.posix.normalize(ruta.replace(/\\/g, '/')).toLowerCase();
}

function protegerPaginas(req, res, next) {
    const roles = PAGINAS_PROTEGIDAS[rutaNormalizada(req)];
    if (!roles) return next();
    const sesion = sesionDe(req);
    if (!sesion || (roles.length && !roles.includes(sesion.rol))) {
        return res.redirect('/login.html');
    }
    next();
}

module.exports = { iniciarSesion, cerrarSesion, exigirSesion, protegerPaginas, crearToken, leerToken };
