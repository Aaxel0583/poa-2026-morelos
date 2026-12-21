// Manda un error de prueba a Sentry para comprobar que el DSN funciona.
// Uso: SENTRY_DSN=... npm run sentry:prueba   (o con SENTRY_DSN en .env)
const Sentry = require('../instrument');

(async () => {
  if (!process.env.SENTRY_DSN) {
    console.log('Falta SENTRY_DSN: no se envió nada.');
    process.exit(1);
  }
  const id = Sentry.captureException(new Error('Prueba de Sentry: si ves esto, la conexión funciona'));
  const enviado = await Sentry.flush(5000);
  console.log(enviado ? `Error de prueba enviado a Sentry (id ${id})` : 'No se pudo enviar a Sentry (revisa el DSN o la red)');
  process.exit(enviado ? 0 : 1);
})();
