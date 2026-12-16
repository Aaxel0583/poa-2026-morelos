// Meses del reporte mensual (funciones puras, sin base de datos). Ver test-meses.js.
//
// Regla: cada proyecto (actividad) reporta cada mes UNA sola vez.
//  - Un mes ya reportado no se puede volver a reportar (si hubo error, el SuperAdmin lo corrige o lo borra).
//  - Los meses pasados sin reporte se pueden capturar, pero quedan marcados como atrasados.
//  - Un mes que todavía no empieza no se puede reportar (fecha de la Ciudad de México y ejercicio del municipio).

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// Índice 0-11 de un mes escrito a mano ("enero", " Enero ", "ENERO"); -1 si no se reconoce
function indiceMes(nombre) {
    const limpio = String(nombre ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    return MESES.findIndex(m => m.toLowerCase() === limpio);
}

// Cuántos meses del ejercicio ya empezaron (0 a 12) y si el ejercicio sigue en curso,
// con la fecha de la Ciudad de México. En diciembre de 2026 con ejercicio 2027: 0.
function calendario(fecha = new Date(), ejercicio) {
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: 'numeric' })
        .formatToParts(fecha);
    const anio = Number(partes.find(p => p.type === 'year').value);
    const mes = Number(partes.find(p => p.type === 'month').value);
    const ej = Number(ejercicio) || anio;
    if (anio < ej) return { abiertos: 0, enCurso: false };
    if (anio > ej) return { abiertos: 12, enCurso: false };
    return { abiertos: mes, enCurso: true };
}
const mesesAbiertos = (fecha, ejercicio) => calendario(fecha, ejercicio).abiertos;

// Estado de los 12 meses para un proyecto.
// reportados: nombres de mes ya guardados para esa actividad (pueden venir repetidos o con otra escritura).
// Devuelve [{ mes, estado, motivo }] con estado:
//   'reportado' (bloqueado) | 'futuro' (bloqueado) | 'actual' (el mes en curso) | 'atrasado' (pasado, sin reporte)
function estadoMeses(reportados, { fecha = new Date(), ejercicio } = {}) {
    const hechos = new Set((reportados || []).map(indiceMes).filter(i => i >= 0));
    const { abiertos, enCurso } = calendario(fecha, ejercicio);
    return MESES.map((mes, i) => {
        if (hechos.has(i)) return { mes, estado: 'reportado', motivo: `${mes} ya fue reportado para este proyecto. Si hay un error, pide a la administración que lo corrija.` };
        if (i >= abiertos) return { mes, estado: 'futuro', motivo: `${mes} todavía no empieza; no se puede reportar por adelantado.` };
        if (enCurso && i === abiertos - 1) return { mes, estado: 'actual', motivo: '' };
        return { mes, estado: 'atrasado', motivo: '' };
    });
}

const SE_PUEDE = ['actual', 'atrasado'];

// ¿Se puede reportar este mes? { ok, mes, atrasado, motivo } (mes con la escritura oficial)
function revisarMes(nombre, reportados, opciones) {
    const i = indiceMes(nombre);
    if (i < 0) return { ok: false, mes: null, atrasado: false, motivo: 'El mes no es válido.' };
    const e = estadoMeses(reportados, opciones)[i];
    return { ok: SE_PUEDE.includes(e.estado), mes: e.mes, atrasado: e.estado === 'atrasado', motivo: e.motivo };
}

// "Enero, Marzo a Junio y Agosto": junta meses seguidos (3 o más) en un rango para que se lea corto
function textoMeses(nombres) {
    const idx = [...new Set(nombres.map(indiceMes).filter(i => i >= 0))].sort((a, b) => a - b);
    const partes = [];
    for (let k = 0; k < idx.length;) {
        let fin = k;
        while (fin + 1 < idx.length && idx[fin + 1] === idx[fin] + 1) fin++;
        if (fin - k >= 2) partes.push(`${MESES[idx[k]]} a ${MESES[idx[fin]]}`);
        else for (let x = k; x <= fin; x++) partes.push(MESES[idx[x]]);
        k = fin + 1;
    }
    return partes.length <= 1 ? (partes[0] || '') : partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1];
}

// Semáforo de puntualidad de un grupo de proyectos (un departamento).
// proyectos: [{ meses_reportados: [...], terminado: bool }]. Los proyectos terminados (100% físico) no cuentan.
// verde: nadie debe meses · amarillo: el que más debe, debe 1 · rojo: alguno debe 2 o más.
function puntualidad(proyectos, opciones) {
    const activos = proyectos.filter(p => !p.terminado);
    const deudas = activos.map(p => estadoMeses(p.meses_reportados, opciones).filter(m => m.estado === 'atrasado').map(m => m.mes));
    const peor = deudas.reduce((max, d) => Math.max(max, d.length), 0);
    const pendientes = [...new Set(deudas.flat())].sort((a, b) => indiceMes(a) - indiceMes(b));
    const conAtraso = deudas.filter(d => d.length).length;
    if (!activos.length) return { color: 'gris', mensaje: 'Sin proyectos activos', proyectos_con_atraso: 0, meses_pendientes: [], texto_pendientes: '' };
    const color = peor === 0 ? 'verde' : peor === 1 ? 'amarillo' : 'rojo';
    const mensaje = peor === 0 ? 'Al día' : `${conAtraso} de ${activos.length} ${activos.length === 1 ? 'proyecto' : 'proyectos'} con meses sin reportar`;
    return { color, mensaje, proyectos_con_atraso: conAtraso, meses_pendientes: pendientes, texto_pendientes: textoMeses(pendientes) };
}

module.exports = { MESES, indiceMes, mesesAbiertos, estadoMeses, revisarMes, puntualidad, textoMeses };
