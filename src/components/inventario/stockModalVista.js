const CLAVE = 'kdsStockModalVista';
const CLAVE_OCULTOS = 'kdsStockModalOcultos';
const CLAVE_RE = /^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/;

export const EVENTO_VISTA_STOCK = 'kds-stock-vista';
export const MAX_NUBE = 24;
export const GROSORES_NUBE = [1, 2, 3, 4, 6];
export const TAM_NUBE_MIN = 12;
export const TAM_NUBE_MAX = 40;
export const TAMS_NUBE = Array.from({ length: TAM_NUBE_MAX - TAM_NUBE_MIN + 1 }, (_, i) => TAM_NUBE_MIN + i);

export const TAMS_LETRA = [16, 18, 22, 26, 32];
export const TAMS_NUMERO = [20, 28, 36, 48];

export const FONDOS = [
  { id: 'noche', valor: '#14141f', nombre: 'Noche' },
  { id: 'bosque', valor: '#14352c', nombre: 'Bosque' },
  { id: 'cobre', valor: '#3a2a16', nombre: 'Cobre' },
  { id: 'vino', valor: '#3a1d28', nombre: 'Vino' },
  { id: 'azul', valor: '#1a2744', nombre: 'Azul' },
  { id: 'oro', valor: '#3a3010', nombre: 'Oro' },
  { id: 'crema', valor: '#efe6d4', nombre: 'Crema' },
];

export const TINTAS = [
  { id: 'crema', valor: '#f4f1ea', nombre: 'Crema' },
  { id: 'oro', valor: '#f3e2a8', nombre: 'Oro' },
  { id: 'menta', valor: '#8ee4d4', nombre: 'Menta' },
  { id: 'ambar', valor: '#f5d76e', nombre: 'Ámbar' },
  { id: 'rosa', valor: '#f3b4bc', nombre: 'Rosa' },
  { id: 'oscuro', valor: '#1a1200', nombre: 'Oscuro' },
];

export const FONDOS_NUBE = [
  { id: 'amarillo', valor: '#facc15', nombre: 'Amarillo' },
  ...FONDOS,
];

export const BORDES_NUBE = [
  { id: 'amarillo', valor: '#facc15', nombre: 'Amarillo' },
  ...TINTAS,
];

export const LETRAS_NUBE = BORDES_NUBE;

export function nubeEstiloVacio() {
  return {
    tam: 18,
    grosor: 2,
    colorFondo: '#facc15',
    colorBorde: '#1a1200',
    colorLetra: '#1a1200',
  };
}

export function tamNubeNumero(valor) {
  const n = Number(valor);
  if (n === 0) return 14;
  if (n === 1) return 18;
  if (n === 2) return 26;
  if (!Number.isFinite(n)) return 18;
  return Math.min(TAM_NUBE_MAX, Math.max(TAM_NUBE_MIN, Math.round(n)));
}

export function medidasNube(tam) {
  const n = tamNubeNumero(tam);
  return {
    max: Math.round(n * 13),
    padX: Math.max(12, Math.round(n * 0.7)),
    padY: Math.max(10, Math.round(n * 0.5)),
    titulo: n,
    nombre: Math.max(12, n - 1),
    numero: n,
    boton: Math.max(28, Math.round(n * 1.35)),
    radio: Math.min(28, Math.max(16, Math.round(n * 0.85))),
  };
}

function sanearNubeEstilo(raw) {
  const base = nubeEstiloVacio();
  const src = raw && typeof raw === 'object' ? raw : {};
  base.tam = tamNubeNumero(src.tam == null ? base.tam : src.tam);
  const grosor = Number(src.grosor);
  base.grosor = GROSORES_NUBE.includes(grosor) ? grosor : 2;
  base.colorFondo = colorHex(src.colorFondo) || base.colorFondo;
  base.colorBorde = colorHex(src.colorBorde) || base.colorBorde;
  base.colorLetra = colorHex(src.colorLetra) || base.colorLetra;
  return base;
}

function vistaVacia() {
  return {
    orden: [],
    ocultos: [],
    modal: {
      tamNombre: 18,
      tamNumero: 28,
      colorLetra: '#f4f1ea',
      colorCuadro: '#14141f',
      colorNumero: '',
      columnas: 0,
    },
    cuadros: {},
    nube: [],
    nubeEstilo: nubeEstiloVacio(),
  };
}

function sanearNube(raw) {
  const vistos = new Set();
  const out = [];
  (Array.isArray(raw) ? raw : []).forEach((item) => {
    const clave = String(item || '').trim().toLowerCase();
    if (!CLAVE_RE.test(clave) || vistos.has(clave) || out.length >= MAX_NUBE) return;
    vistos.add(clave);
    out.push(clave);
  });
  return out;
}

function colorHex(valor) {
  const s = String(valor || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : '';
}

function tamDe(lista, valor, fallback) {
  const n = Number(valor);
  return lista.includes(n) ? n : fallback;
}

function sanearCapa(raw, base) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  if (src.tamNombre != null) out.tamNombre = tamDe(TAMS_LETRA, src.tamNombre, base.tamNombre);
  if (src.tamNumero != null) out.tamNumero = tamDe(TAMS_NUMERO, src.tamNumero, base.tamNumero);
  if (src.colorLetra != null) out.colorLetra = colorHex(src.colorLetra) || base.colorLetra;
  if (src.colorCuadro != null) out.colorCuadro = colorHex(src.colorCuadro) || base.colorCuadro;
  if (src.colorNumero != null) out.colorNumero = colorHex(src.colorNumero);
  if (src.columnas != null) {
    const n = Number(src.columnas);
    out.columnas = n === 2 || n === 3 || n === 4 ? n : 0;
  }
  return out;
}

export function esClaro(hex) {
  const s = colorHex(hex);
  if (!s) return false;
  const n = parseInt(s.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 160;
}

export function tintaLegible(fondo, letra) {
  if (esClaro(fondo) && esClaro(letra)) return '#1a1200';
  if (!esClaro(fondo) && !esClaro(letra)) return '#f4f1ea';
  return letra;
}

export function sanearVista(raw) {
  const base = vistaVacia();
  const src = raw && typeof raw === 'object' ? raw : {};
  base.orden = Array.isArray(src.orden) ? src.orden.map(String).filter(Boolean) : [];
  base.ocultos = Array.isArray(src.ocultos) ? src.ocultos.map(String).filter(Boolean) : [];
  base.modal = { ...base.modal, ...sanearCapa(src.modal, base.modal) };
  const cuadros = {};
  const srcCuadros = src.cuadros && typeof src.cuadros === 'object' ? src.cuadros : {};
  Object.keys(srcCuadros).forEach((clave) => {
    const capa = sanearCapa(srcCuadros[clave], base.modal);
    if (Object.keys(capa).length) cuadros[String(clave)] = capa;
  });
  base.cuadros = cuadros;
  base.nube = sanearNube(src.nube);
  base.nubeEstilo = sanearNubeEstilo(src.nubeEstilo);
  return base;
}

export function vistaTieneCambios(vista) {
  const v = sanearVista(vista);
  const d = vistaVacia();
  if (v.orden.length || v.ocultos.length || v.nube.length || Object.keys(v.cuadros).length) return true;
  const estilo = v.nubeEstilo;
  const baseEstilo = d.nubeEstilo;
  if (
    estilo.tam !== baseEstilo.tam
    || estilo.grosor !== baseEstilo.grosor
    || estilo.colorFondo !== baseEstilo.colorFondo
    || estilo.colorBorde !== baseEstilo.colorBorde
    || estilo.colorLetra !== baseEstilo.colorLetra
  ) return true;
  return (
    v.modal.tamNombre !== d.modal.tamNombre
    || v.modal.tamNumero !== d.modal.tamNumero
    || v.modal.colorLetra !== d.modal.colorLetra
    || v.modal.colorCuadro !== d.modal.colorCuadro
    || v.modal.colorNumero !== d.modal.colorNumero
    || v.modal.columnas !== d.modal.columnas
  );
}

export function leerVista() {
  let guardada = false;
  let base = vistaVacia();
  try {
    const raw = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (raw && typeof raw === 'object') {
      guardada = true;
      base = sanearVista(raw);
    }
  } catch (error) {
    guardada = false;
  }
  if (!guardada) {
    try {
      const viejos = JSON.parse(localStorage.getItem(CLAVE_OCULTOS) || '[]');
      if (Array.isArray(viejos)) base.ocultos = viejos.map(String).filter(Boolean);
    } catch (error) {
      base.ocultos = [];
    }
  }
  return base;
}

export function guardarVista(vista) {
  const limpia = sanearVista(vista);
  localStorage.setItem(CLAVE, JSON.stringify(limpia));
  localStorage.setItem(CLAVE_OCULTOS, JSON.stringify(limpia.ocultos));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENTO_VISTA_STOCK, { detail: limpia }));
  }
  return limpia;
}

export function vistaDesdeServidor(modal) {
  const vista = sanearVista(modal);
  const crudo = modal && typeof modal === 'object' ? modal : null;
  if (!crudo || !Object.prototype.hasOwnProperty.call(crudo, 'nube')) {
    vista.nube = leerVista().nube;
  }
  if (!crudo || !Object.prototype.hasOwnProperty.call(crudo, 'nubeEstilo')) {
    vista.nubeEstilo = leerVista().nubeEstilo;
  }
  return vista;
}

export function ordenarItems(items, orden) {
  const lista = Array.isArray(items) ? items : [];
  const pos = new Map((orden || []).map((clave, i) => [String(clave), i]));
  return lista
    .map((it, i) => ({ it, i }))
    .sort((a, b) => {
      const ca = String(a.it && a.it.clave);
      const cb = String(b.it && b.it.clave);
      const ia = pos.has(ca) ? pos.get(ca) : (orden || []).length + a.i;
      const ib = pos.has(cb) ? pos.get(cb) : (orden || []).length + b.i;
      return ia - ib;
    })
    .map((fila) => fila.it);
}

export function reordenarVisible(clavesFull, visibles, clave, destino) {
  const full = (clavesFull || []).map(String);
  const vis = (visibles || []).map(String);
  const desde = vis.indexOf(String(clave));
  const hasta = vis.indexOf(String(destino));
  if (desde < 0 || hasta < 0 || desde === hasta) return full;
  const nextVis = vis.slice();
  nextVis.splice(desde, 1);
  nextVis.splice(hasta, 0, String(clave));
  const set = new Set(vis);
  let i = 0;
  return full.map((c) => {
    if (!set.has(c)) return c;
    const next = nextVis[i];
    i += 1;
    return next;
  });
}

export function pasoTam(lista, actual, delta) {
  const i = lista.indexOf(Number(actual));
  const desde = i < 0 ? 0 : i;
  const j = Math.min(lista.length - 1, Math.max(0, desde + delta));
  return lista[j];
}

export function estiloDe(vista, clave, semantico) {
  const modal = (vista && vista.modal) || vistaVacia().modal;
  const propio = (vista && vista.cuadros && vista.cuadros[String(clave)]) || {};
  const colorNumero = propio.colorNumero != null && propio.colorNumero !== ''
    ? propio.colorNumero
    : (propio.colorNumero === '' ? '' : modal.colorNumero);
  return {
    fondo: propio.colorCuadro || modal.colorCuadro,
    letra: propio.colorLetra || modal.colorLetra,
    tamNombre: propio.tamNombre || modal.tamNombre,
    tamNumero: propio.tamNumero || modal.tamNumero,
    colorNumero: colorNumero || semantico,
    propio: Object.keys(propio).length > 0,
  };
}
