// Pruebas de la regla de meses (meses.js). Se corren con: npm test
const test = require('node:test');
const assert = require('node:assert');
const { indiceMes, estadoMeses, revisarMes, puntualidad, textoMeses } = require('../meses');

// 16 de junio de 2026 a mediodía en la Ciudad de México
const junio = { fecha: new Date('2026-06-16T18:00:00Z'), ejercicio: 2026 };

test('reconoce el mes aunque venga con mayúsculas, espacios o acentos', () => {
    assert.equal(indiceMes(' ENERO '), 0);
    assert.equal(indiceMes('diciembre'), 11);
    assert.equal(indiceMes('Juniio'), -1);
});

test('el mes en curso se puede reportar y no cuenta como atrasado', () => {
    const r = revisarMes('Junio', [], junio);
    assert.equal(r.ok, true);
    assert.equal(r.atrasado, false);
});

test('un mes pasado sin reporte se acepta como atrasado', () => {
    const r = revisarMes('marzo', ['Enero', 'Febrero'], junio);
    assert.deepEqual([r.ok, r.atrasado, r.mes], [true, true, 'Marzo']);
});

test('un mes ya reportado no se puede repetir', () => {
    assert.equal(revisarMes('Mayo', ['mayo'], junio).ok, false);
});

test('un mes futuro no se puede reportar', () => {
    assert.equal(revisarMes('Julio', [], junio).ok, false);
});

test('con ejercicio del año siguiente todo está bloqueado', () => {
    const e = estadoMeses([], { fecha: junio.fecha, ejercicio: 2027 });
    assert.ok(e.every(m => m.estado === 'futuro'));
});

test('el cambio de año no se basa en UTC: el 31 de dic a las 11 pm de México sigue siendo diciembre', () => {
    const e = estadoMeses([], { fecha: new Date('2027-01-01T05:00:00Z'), ejercicio: 2026 });
    assert.equal(e[11].estado, 'actual');
});

test('semáforo: verde al día, amarillo si debe 1 mes, rojo si debe 2 o más', () => {
    const alDia = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo'];
    assert.equal(puntualidad([{ meses_reportados: alDia }], junio).color, 'verde');
    assert.equal(puntualidad([{ meses_reportados: alDia.slice(0, 4) }], junio).color, 'amarillo');
    assert.equal(puntualidad([{ meses_reportados: alDia.slice(0, 3) }], junio).color, 'rojo');
});

test('semáforo: los proyectos terminados no cuentan', () => {
    assert.equal(puntualidad([{ meses_reportados: [], terminado: true }], junio).color, 'gris');
});

test('junta meses seguidos en un rango', () => {
    assert.equal(textoMeses(['Enero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Agosto']), 'Enero, Marzo a Junio y Agosto');
});
