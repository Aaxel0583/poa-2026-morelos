// Sentry: se carga antes que Express para poder instrumentarlo (errores, trazas y logs).
// Sin SENTRY_DSN no se activa, así que en local y en las pruebas no envía nada.
require('dotenv').config();
const Sentry = require('@sentry/node');

if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
    // Render pone el commit desplegado; así cada error dice de qué versión viene
    release: process.env.RENDER_GIT_COMMIT,
    // Porción de peticiones que se trazan (0.2 = 20 %). Se ajusta sin tocar código.
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.2),
    integrations: [
      // Las rutas atrapan sus errores con console.error y responden 500;
      // esto los manda a Sentry como incidencias para que no se pierdan.
      Sentry.captureConsoleIntegration({ levels: ['error'] }),
      // Copia los console.log / warn / error a Logs de Sentry, ligados a la traza
      Sentry.consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] })
    ],
    // Datos de ayuntamientos: no enviar cuerpos de peticiones, cookies ni datos del usuario
    dataCollection: { userInfo: false, cookies: false, httpBodies: [] }
  });
}

module.exports = Sentry;
