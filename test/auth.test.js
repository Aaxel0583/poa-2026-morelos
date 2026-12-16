// Pruebas de la sesión firmada (auth.js). Se corren con: npm test
process.env.SESSION_SECRET = 'secreto-de-prueba';
const test = require('node:test');
const assert = require('node:assert');
const { crearToken, leerToken, exigirSesion, protegerPaginas } = require('../auth');

const usuario = { id_usuario: 7, rol: 'DEPENDENCIA', id_dependencia: 3 };

function respuestaFalsa() {
    return {
        codigo: 200, cuerpo: null, destino: null,
        status(c) { this.codigo = c; return this; },
        json(b) { this.cuerpo = b; return this; },
        redirect(d) { this.destino = d; return this; }
    };
}
const conCookie = (token, path = '/api/algo') => ({ path, headers: { cookie: token ? `sesion_poa=${encodeURIComponent(token)}` : '' } });

test('un token recién creado se lee con el mismo usuario y rol', () => {
    const s = leerToken(crearToken(usuario));
    assert.equal(s.id, 7);
    assert.equal(s.rol, 'DEPENDENCIA');
    assert.equal(s.dep, 3);
});

test('un token alterado se rechaza', () => {
    const [cuerpo, firma] = crearToken(usuario).split('.');
    const falso = Buffer.from(JSON.stringify({ id: 7, rol: 'SUPERADMIN', exp: Date.now() + 1e6 })).toString('base64url');
    assert.equal(leerToken(`${falso}.${firma}`), null);
    assert.equal(leerToken(`${cuerpo}.x${firma.slice(1)}`), null);
});

test('basura, vacío o sin firma se rechaza', () => {
    for (const t of [undefined, null, '', 'abc', 'abc.', '.abc', 42]) assert.equal(leerToken(t), null);
});

test('la API responde 401 sin sesión', () => {
    const res = respuestaFalsa(); let siguio = false;
    exigirSesion()(conCookie(null), res, () => { siguio = true; });
    assert.equal(res.codigo, 401);
    assert.equal(siguio, false);
});

test('la API responde 403 con un rol que no alcanza', () => {
    const res = respuestaFalsa(); let siguio = false;
    exigirSesion('SUPERADMIN')(conCookie(crearToken(usuario)), res, () => { siguio = true; });
    assert.equal(res.codigo, 403);
    assert.equal(siguio, false);
});

test('la API deja pasar con el rol correcto y guarda la sesión', () => {
    const res = respuestaFalsa(); const req = conCookie(crearToken({ ...usuario, rol: 'SUPERADMIN' }));
    let siguio = false;
    exigirSesion('SUPERADMIN')(req, res, () => { siguio = true; });
    assert.equal(siguio, true);
    assert.equal(req.sesion.rol, 'SUPERADMIN');
});

test('el panel de superadmin manda al login a una dependencia, aunque la ruta venga codificada', () => {
    for (const ruta of ['/superadmin.html', '/SuperAdmin.html', '/super%61dmin.html', '/./superadmin.html']) {
        const res = respuestaFalsa(); let siguio = false;
        protegerPaginas(conCookie(crearToken(usuario), ruta), res, () => { siguio = true; });
        assert.equal(siguio, false, ruta);
        assert.equal(res.destino, '/login.html', ruta);
    }
});

test('el login y la captura siguen abiertos para quien tiene sesión', () => {
    let siguio = false;
    protegerPaginas(conCookie(null, '/login.html'), respuestaFalsa(), () => { siguio = true; });
    assert.equal(siguio, true);
    siguio = false;
    protegerPaginas(conCookie(crearToken(usuario), '/captura.html'), respuestaFalsa(), () => { siguio = true; });
    assert.equal(siguio, true);
});
