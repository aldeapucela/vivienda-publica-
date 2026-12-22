// Peticiones HTTP del proyecto: sin dependencias, con tiempo máximo y unos
// pocos reintentos ante fallos de red (cortes de conexión, DNS, timeouts).
//
// No reintenta respuestas HTTP de error (4xx/5xx): si la fuente contesta eso,
// se cuenta tal cual y decide quien llama. La pausa entre peticiones a la
// misma fuente (PAUSA_MS = 2000) sigue en cada script; esto solo evita que un
// corte de red de diez segundos tire la actualización del día.

const INTENTOS = 3;
const ESPERA_MS = 5000;
const TIEMPO_MAXIMO_MS = 60000;

export async function pide(url, opciones = {}) {
  let ultimo;
  for (let intento = 1; intento <= INTENTOS; intento++) {
    try {
      return await fetch(url, {
        ...opciones,
        signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
      });
    } catch (e) {
      ultimo = e;
      if (intento < INTENTOS) {
        console.error(`  ⚠ ${url}: ${describeError(e)}; reintento ${intento}/${INTENTOS - 1} en ${ESPERA_MS / 1000} s`);
        await espera(ESPERA_MS);
      }
    }
  }
  throw new Error(`${describeError(ultimo)} al pedir ${url}`);
}

/** Explica el fallo de fetch con su causa real (UND_ERR_CONNECT_TIMEOUT, DNS…). */
export function describeError(e) {
  const causa = e?.cause;
  const detalle = causa ? [causa.code, causa.message].filter(Boolean).join(': ') : '';
  const mensaje = e?.message ?? String(e);
  return detalle ? `${mensaje} [${detalle}]` : mensaje;
}

function espera(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
