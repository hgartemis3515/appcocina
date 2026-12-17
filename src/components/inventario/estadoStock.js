// Única regla de estado del stock en cocina (antes copiada en franja y modal; P0: el 0 salía turquesa).
export const UMBRAL_BAJO = 2;
const EPS = 0.0004;

function numero(v) {
  if (v === null || v === undefined || v === '') return NaN;
  return Number(v);
}

/** Estado base de un producto, sin mirar la conexión: suficiente | bajo | agotado | sinDato. */
export function estadoBase(it) {
  if (!it || it.disponible === false) return 'sinDato';
  if (/^\s*no hay stock/i.test(String(it.texto || ''))) return 'agotado';
  const q = numero(it.queda);
  if (!Number.isFinite(q)) return it.texto ? 'suficiente' : 'sinDato';
  if (q <= EPS) return 'agotado';
  if (it.stockBajo === true || q <= UMBRAL_BAJO + EPS) return 'bajo';
  return 'suficiente';
}

/** La cara del chip: el estado base, o «desconectado» si el dato ya no es confiable. */
export function estadoStock(it, { conectado = true } = {}) {
  return conectado === false ? 'desconectado' : estadoBase(it);
}

/** Ordena los items según las claves elegidas; una clave sin dato queda en su lugar como «sin dato». */
export function itemsDeClaves(items, claves) {
  if (!Array.isArray(claves)) return items || [];
  const porClave = {};
  (items || []).forEach((it) => { if (it && it.clave) porClave[it.clave] = it; });
  return claves.map((clave) => porClave[clave] || { clave, nombre: clave, disponible: false, texto: '' });
}

/** Cuántos agotados y bajos hay en una lista (resumen del botón STOCK). */
export function resumenEstados(items) {
  const r = { agotado: 0, bajo: 0 };
  (items || []).forEach((it) => {
    const e = estadoBase(it);
    if (e === 'agotado' || e === 'bajo') r[e] += 1;
  });
  return r;
}

/** Separa «crudo X · cocido Y» en dos números y extrae «faltan n» de «No hay stock (n)». */
export function partesTexto(texto) {
  const t = String(texto || '');
  const dos = t.match(/crudo\s+(-?[\d.,]+)\s*·\s*cocido\s+(-?[\d.,]+)/i);
  if (dos) return { pares: [['crudo', dos[1]], ['cocido', dos[2]]] };
  const falta = t.match(/no hay stock\s*\((-?[\d.,]+)\)/i);
  return { valor: t, faltan: falta ? falta[1] : '' };
}
