/**
 * comandaPrintWeb.js — Orchestrator for web-based comanda printing.
 *
 * Provides two entry points:
 *   imprimirComandaWeb(opts)      — Full flow: fetch data → render HTML → print
 *   imprimirComandaDesdeTicket(ticket, opts) — Convenience for cocina/comandas.html
 *
 * Pure browser JS, NO React Native dependencies.
 * Works with injected fetchJson (for auth tokens) or plain fetch.
 */

import {
  generarHtmlComanda,
  aplicarComandaNumeroDisplay,
  formatComandasNumbersLabel,
} from './comandaHtml.js';
import { generarHtmlTicketCocina, filtrarDatosTicketCocina } from './ticketCocinaHtml.js';
import { etiquetaMozoTicket } from '../numeroComandaMozo';
import { getComandaIdsFromTicket, getComandasNumbersFromTicket } from '../ticketComandaDisplay';

/**
 * Default JSON fetch helper (no auth). Used when opts.fetchJson is not provided.
 */
async function defaultFetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Fetch failed: ${res.status} ${res.statusText} — ${url}`);
  }
  return res.json();
}

/** GET /comanda-plantilla devuelve { success, plantilla }. Acepta también el objeto plano. */
function unwrapPlantillaComanda(res) {
  if (!res || typeof res !== 'object') return null;
  if (res.configuracion?.comandaPlantilla) {
    return unwrapPlantillaComanda(res.configuracion.comandaPlantilla);
  }
  const inner = res.plantilla;
  if (inner && typeof inner === 'object' && (inner.bloques || inner.visibilidad || inner.restaurante || inner.espaciado)) {
    return inner;
  }
  if (res.bloques || res.visibilidad || res.restaurante || res.espaciado) {
    return res;
  }
  return inner || null;
}

async function obtenerPlantillaComandaViva(fetchJson, plantillaLocal, usarLocal) {
  if (usarLocal) {
    return unwrapPlantillaComanda(plantillaLocal) || plantillaLocal || null;
  }
  const stamp = Date.now();
  const urls = [
    `/api/configuracion/comanda-plantilla?_=${stamp}`,
    `/configuracion/comanda-plantilla?_=${stamp}`,
  ];
  for (const url of urls) {
    try {
      const res = await fetchJson(url);
      const fresh = unwrapPlantillaComanda(res);
      if (fresh) return fresh;
    } catch {
      /* siguiente url */
    }
  }
  return unwrapPlantillaComanda(plantillaLocal) || plantillaLocal || null;
}

async function obtenerConfigMonedaViva(fetchJson) {
  try {
    const res = await fetchJson(`/api/configuracion/moneda?_=${Date.now()}`);
    const cfg = (res?.configuracion && typeof res.configuracion === 'object')
      ? res.configuracion
      : res;
    const pct = Number(cfg?.igvPorcentaje);
    if (!Number.isFinite(pct)) return null;
    return {
      igvPorcentaje: pct,
      nombreImpuesto: cfg?.nombreImpuestoPrincipal || cfg?.nombreImpuesto || 'IGV',
    };
  } catch {
    return null;
  }
}

export function mergeDatosImprimibles(lista) {
  const items = (lista || []).filter(Boolean);
  if (!items.length) return null;
  if (items.length === 1) return items[0];
  const productos = [];
  const nums = new Set();
  let subtotal = 0;
  let total = 0;
  let montoDesc = 0;
  let tipoPago = items[0].tipoPago || 'Pendiente';
  for (const d of items) {
    for (const p of d.productos || []) productos.push(p);
    (d.comandasNumbers || []).forEach((n) => {
      const num = Number(n);
      if (!Number.isNaN(num)) nums.add(num);
    });
    subtotal += Number(d.subtotal) || 0;
    total += Number(d.total) || 0;
    montoDesc += Number(d.montoDescuento) || 0;
    if (d.tipoPago && d.tipoPago !== 'Pendiente') tipoPago = d.tipoPago;
  }
  const pagoForzado = items.some((d) => d.pagoForzado === true || d.origen === 'forzado');
  const comandasNumbers = [...nums].sort((a, b) => a - b);
  const base = items[0];
  return {
    ...base,
    productos,
    comandasNumbers,
    comandaNumero: comandasNumbers[0] ?? base.comandaNumero,
    cantidadComandas: comandasNumbers.length || items.length,
    subtotal: Number(subtotal.toFixed(2)),
    total: Number(total.toFixed(2)),
    montoDescuento: Number(montoDesc.toFixed(2)),
    totalSinDescuento: Number(subtotal.toFixed(2)),
    tipoPago,
    pagoForzado,
    reserva: items.some((d) => d.reserva === true),
    esPrueba: items.some((d) => d.esPrueba === true),
  };
}

function ticketEsReservaImpresion(ticket) {
  if (!ticket) return false;
  if (String(ticket.origen || '').toLowerCase() === 'reserva' || ticket.reserva) return true;
  return (ticket.comandas || []).some((c) => c && (
    c.origenCreacion === 'reserva' || c.origenReserva || c.programadaPorReserva === true
  ));
}

function conMarcaPagoCaja(datos, ticket) {
  if (!datos || !ticket) return datos;
  const forzado = ticket.pagoForzado === true || ticket.origen === 'forzado';
  const reserva = datos.reserva === true || ticketEsReservaImpresion(ticket);
  if (!forzado && !reserva) return datos;
  return { ...datos, pagoForzado: forzado || datos.pagoForzado === true, reserva };
}

async function fetchYFusionarComandas(ids, fetchJson) {
  const resultados = await Promise.all((ids || []).map(async (id) => {
    if (!id) return null;
    try {
      const res = await fetchJson(`/api/comanda/${id}/ticket-imprimible`);
      return res?.datos || (res?.success === false ? null : res);
    } catch {
      return null;
    }
  }));
  const seen = new Set();
  const unique = [];
  for (const d of resultados) {
    if (!d) continue;
    const key = d.ticketId
      ? `t:${d.ticketId}`
      : (d.comandaNumero != null ? `c:${d.comandaNumero}` : `local-${unique.length}`);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(d);
  }
  return mergeDatosImprimibles(unique);
}

async function fetchYFusionarTicketsAprobacion(tickets, fetchJson) {
  const resultados = await Promise.all((tickets || []).map(async (t) => {
    const id = t?._id || t?.ticketId;
    if (!id) return mapearTicketADatos(t);
    try {
      const res = await fetchJson(`/api/aprobacion/${id}/ticket-imprimible`);
      if (res?.success && res.datos) return conMarcaPagoCaja(res.datos, t);
    } catch {
      /* snapshot local */
    }
    return mapearTicketADatos(t);
  }));
  return mergeDatosImprimibles(resultados.filter(Boolean));
}

function idsComandaDeGrupo(ticket, ticketsGrupo = []) {
  const ids = [];
  const seen = new Set();
  const pushAll = (src) => {
    for (const id of getComandaIdsFromTicket(src)) {
      if (!seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
  };
  pushAll(ticket);
  for (const t of ticketsGrupo) pushAll(t);
  return ids;
}

/**
 * Print a comanda by ID or with pre-fetched data.
 *
 * @param {Object} opts
 * @param {string|null} [opts.comandaId] - ID to fetch ticket data from GET /api/comanda/:id/ticket-imprimible
 * @param {string[]|null} [opts.comandaIds] - Varias comandas del mismo pedido (mesa + extra para llevar)
 * @param {Object|null} [opts.datos] - Pre-fetched ticket data (skips the API call if provided)
 * @param {Object|null} [opts.plantilla] - Fallback si falla el GET; por defecto se recarga del servidor
 * @param {boolean} [opts.usarPlantillaLocal] - Si true, no pide al API (vista previa del editor)
 * @param {string} [opts.serverOrigin] - Origin for resolving logo URLs
 * @param {Function} [opts.fetchJson] - Optional fetch wrapper that handles auth tokens etc.
 * @param {Array<number|string>|null} [opts.comandasNumbersOverride] - Override comandasNumbers on the datos
 * @returns {Promise<true|null>} true on success, null on error
 */
/**
 * Ventana propia (no una pestaña de la tabla). El diálogo de impresión
 * no bloquea la tabla, y la ventana se cierra sola al terminar.
 */
export function abrirVentanaImpresion(existente) {
  if (existente && !existente.closed) return existente;
  const popupW = 368;
  const printWin = window.open(
    '',
    'gambusinasTicketPrint',
    `popup=yes,width=${popupW},height=700,left=24,top=24,scrollbars=yes`
  );
  if (!printWin) return null;
  try {
    printWin.document.open();
    printWin.document.write('<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Imprimiendo</title></head><body style="font-family:sans-serif;padding:16px">Preparando ticket…</body></html>');
    printWin.document.close();
  } catch {
    /* la ventana ya acepta el HTML final */
  }
  try { window.focus(); } catch { /* seguir en la tabla */ }
  return printWin;
}

function quienEliminoLinea(comanda, linea) {
  let usuario = String(linea?.eliminadoPorNombre || '').trim();
  if (!usuario && linea?.eliminadoPor && typeof linea.eliminadoPor === 'object') {
    usuario = String(linea.eliminadoPor.name || linea.eliminadoPor.nombre || '').trim();
  }
  const pid = linea?.platoId != null ? String(linea.platoId) : '';
  const hist = comanda?.historialPlatos || [];
  if (!usuario) {
    for (let i = hist.length - 1; i >= 0; i -= 1) {
      const h = hist[i];
      if (!h) continue;
      if (pid && h.platoId != null && String(h.platoId) !== pid) continue;
      usuario = String(h.usuarioNombre || h.usuario?.name || '').trim();
      if (usuario) break;
    }
  }
  return usuario || '—';
}

function docComanda(res) {
  if (!res || typeof res !== 'object') return null;
  if (Array.isArray(res.platos)) return res;
  if (res.comanda && Array.isArray(res.comanda.platos)) return res.comanda;
  if (res.data && Array.isArray(res.data.platos)) return res.data;
  return null;
}

/** Platos vivos de la comanda: los que siguen y los anulados, con el mismo formato del ticket automático. */
async function mezclarPlatosEliminados(datos, fetchJson, ids) {
  const vivos = [];
  const idsOk = new Set();
  for (const id of ids) {
    if (!id) continue;
    let c = null;
    try {
      c = docComanda(await fetchJson(`/api/comanda/${id}`));
    } catch {
      continue;
    }
    if (!c || !Array.isArray(c.platos) || !c.platos.length) continue;
    const num = c.numeroComandaDia ?? c.comandaNumber;
    const cid = String(c._id || id);
    idsOk.add(cid);
    c.platos.forEach((p, index) => {
      if (!p) return;
      const plato = p.plato && typeof p.plato === 'object' ? p.plato : null;
      const precio = Number(p.precioUnitario ?? p.precio ?? plato?.precio) || 0;
      const cantidad = Number(c.cantidades?.[index] || p.cantidad) || 1;
      const anulada = p.eliminado === true || p.anulado === true;
      vivos.push({
        nombre: p.nombreCocinaPedido || p.nombre || plato?.nombreCocina || plato?.nombre || 'Plato',
        cantidad,
        precio,
        subtotal: precio * cantidad,
        tipoServicio: p.tipoServicio || 'mesa',
        comandaNumber: num,
        comandaId: cid,
        platoLineaId: p._id ? String(p._id) : null,
        eliminado: anulada || undefined,
        lineaAnulada: anulada ? {
          usuario: quienEliminoLinea(c, p),
          motivo: p.eliminadoRazon || p.anuladoRazon || '',
        } : undefined,
        guarnicionesCambio: p.guarnicionesCambio || null,
      });
    });
  }
  if (!idsOk.size) return datos;
  const resto = (datos?.productos || []).filter((p) => p?.comandaId && !idsOk.has(String(p.comandaId)));
  const productos = ids.length === 1 ? vivos : [...resto, ...vivos];
  return { ...datos, productos };
}

export async function imprimirComandaWeb(opts = {}) {
  try {
    const fetchJson = opts.fetchJson || defaultFetchJson;
    const serverOrigin = opts.serverOrigin || (typeof window !== 'undefined' ? window.location.origin : '');

    // 1. Get datos — either provided or fetched
    let datos = opts.datos || null;
    const idsGrupo = Array.isArray(opts.comandaIds)
      ? [...new Set(opts.comandaIds.filter(Boolean).map(String))]
      : [];
    if (!datos && idsGrupo.length > 1) {
      datos = await fetchYFusionarComandas(idsGrupo, fetchJson);
    }
    if (!datos && opts.comandaId) {
      const res = await fetchJson(`/api/comanda/${opts.comandaId}/ticket-imprimible`);
      if (res && res.success && res.datos) {
        datos = res.datos;
      } else if (res && res.datos) {
        datos = res.datos;
      }
    }
    if (!datos) {
      console.error('[comandaPrintWeb] No datos provided and no comandaId to fetch');
      try { opts.printWin?.close(); } catch { /* sin ventana */ }
      return null;
    }

    // 2. Plantilla + IGV vivos del servidor (sin caché). Vista previa puede pasar usarPlantillaLocal.
    const [plantilla, monedaViva] = await Promise.all([
      obtenerPlantillaComandaViva(
        fetchJson,
        opts.plantilla || null,
        opts.usarPlantillaLocal === true
      ),
      obtenerConfigMonedaViva(fetchJson),
    ]);

    // 3. Forzar "Pago: Pendiente" si se imprime sin aprobar desde la tabla
    if (opts.ticketEstado === 'pendiente_aprobacion') {
      datos = { ...datos, tipoPago: 'Pendiente' };
    }

    // 4. Apply comandaNumeroDisplay
    const letreroPrevio = datos.comandaNumeroDisplay;
    datos = aplicarComandaNumeroDisplay(datos);

    // 5. Merge comandasNumbersOverride if provided
    if (opts.comandasNumbersOverride) {
      datos = { ...datos, comandasNumbers: opts.comandasNumbersOverride };
      datos = aplicarComandaNumeroDisplay(datos);
    }

    if (letreroPrevio && /[a-zA-Z]/.test(String(letreroPrevio))) {
      datos = { ...datos, comandaNumeroDisplay: letreroPrevio };
    }

    const termico = opts.ticketCocina === true || opts.ticketCaja === true;
    if (termico) {
      const idsTermico = [...new Set([
        opts.filtrarComandaId,
        opts.comandaId,
        ...(Array.isArray(opts.comandaIds) ? opts.comandaIds : []),
      ].filter(Boolean).map(String))];
      if (idsTermico.length) {
        datos = await mezclarPlatosEliminados(datos, fetchJson, idsTermico);
      }
      datos = filtrarDatosTicketCocina(datos, {
        filtrarComandaNumero: opts.filtrarComandaNumero,
        filtrarComandaId: opts.filtrarComandaId,
        revisionTicket: opts.revisionTicket,
      });
      if (!(datos.productos || []).length) {
        try { opts.printWin?.close(); } catch { /* sin ventana */ }
        alert('No hay platos para imprimir en esa comanda.');
        return null;
      }
    }

    if (monedaViva?.igvPorcentaje != null) {
      datos = {
        ...datos,
        igvPorcentaje: monedaViva.igvPorcentaje,
        nombreImpuesto: monedaViva.nombreImpuesto || datos.nombreImpuesto || 'IGV',
      };
    }

    // 6. Generate full HTML
    const generated = termico
      ? generarHtmlTicketCocina({ datos, cocina: opts.ticketCaja !== true })
      : generarHtmlComanda({
        datos,
        plantilla,
        serverOrigin,
        omitirGuarniciones: opts.omitirGuarniciones === true,
      });
    const { html } = generated;

    // 7. Ventana aparte, abierta en el clic si ya viene en opts.
    const printWin = abrirVentanaImpresion(opts.printWin);
    if (!printWin) {
      console.error('[comandaPrintWeb] Could not open print window (popup blocked?)');
      alert('No se pudo abrir la ventana de impresión. Permite ventanas emergentes para este sitio.');
      return null;
    }

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    try { window.focus(); } catch { /* la tabla sigue al frente */ }

    // La impresión la dispara el script embebido en el HTML (tras layout + imágenes).
    return true;
  } catch (err) {
    console.error('[comandaPrintWeb] Error printing comanda:', err);
    try { opts.printWin?.close(); } catch { /* sin ventana */ }
    return null;
  }
}

/** Si el ticket no fue aprobado en cocina, el ticket impreso debe decir "Pago: Pendiente". */
function resolverTipoPagoImpresion(ticket, tipoPagoFallback = 'Pendiente') {
  if (ticket?.estado === 'pendiente_aprobacion') {
    return 'Pendiente';
  }
  return ticket?.metodoPago || ticket?.tipoPago || tipoPagoFallback || 'Pendiente';
}

function resolverTotalesTicketImpresion(ticket, productos) {
  const sumaPlatos = (productos || []).reduce((s, p) => s + (Number(p.subtotal) || 0), 0);
  const haySnapshot = Array.isArray(ticket?.platos) && ticket.platos.length > 0;
  if (haySnapshot) {
    const pct = Number(ticket?.descuentos?.[0]?.porcentaje) || 0;
    let desc = Number(ticket?.montoDescuento) || 0;
    if (pct > 0) desc = Number((sumaPlatos * pct / 100).toFixed(2));
    else if (desc > sumaPlatos) desc = sumaPlatos;
    return {
      subtotal: sumaPlatos,
      total: Number(Math.max(0, sumaPlatos - desc).toFixed(2)),
    };
  }
  const esReserva = ticket?.origen === 'reserva';
  const totalGuardado = Number(ticket?.total);
  const subtotalGuardado = Number(ticket?.subtotal);
  if ((esReserva || !Number.isFinite(totalGuardado) || totalGuardado === 0) && sumaPlatos > 0) {
    return { subtotal: sumaPlatos, total: sumaPlatos };
  }
  return {
    subtotal: Number.isFinite(subtotalGuardado) && subtotalGuardado > 0 ? subtotalGuardado : (sumaPlatos || 0),
    total: Number.isFinite(totalGuardado) ? totalGuardado : 0,
  };
}

/**
 * Maps a ticket object (from aprobacion/PPA) to datos format for printing.
 * Handles flat structure from backend and nested objects from populate.
 */
function mapearTicketADatos(ticket) {
  const comandasNumbers = getComandasNumbersFromTicket(ticket);

  const comandaNumeroDisplay = formatComandasNumbersLabel(comandasNumbers)
    || (ticket.ticketNumber ? `#${ticket.ticketNumber}` : '');

  const tipoLower = String(ticket.tipo || '').toLowerCase();

  const productos = (ticket.platos || []).filter(p => p && !p.eliminado && !p.anulado).map(p => {
    const precio = Number(p.precioUnitario ?? p.precio ?? p.plato?.precio) || 0;
    const cantidad = Number(p.cantidad) || 1;
    const subRaw = Number(p.subtotal);
    const tipoServicio = p.tipoServicio === 'extra_llevar'
      ? 'extra_llevar'
      : (p.tipoServicio === 'para_llevar' || p.paraLlevar === true
      ? 'para_llevar'
      : (p.tipoServicio || 'mesa'));
    return {
      nombre: p.plato?.nombre || p.nombre || 'Plato',
      nombreComercial: p.plato?.nombre,
      nombreCocina: p.plato?.nombreCocina,
      plato: p.plato,
      cantidad,
      precio,
      subtotal: Number.isFinite(subRaw) && subRaw > 0 ? subRaw : precio * cantidad,
      tipoServicio,
      complementos: (p.complementosSeleccionados || []).map(c => ({
        grupo: c.grupo || '',
        opcion: c.opcion || '',
        precio: c.precio || 0,
      })),
      guarnicionesCambio: p.guarnicionesCambio || null,
      notaEspecial: p.notaEspecial || '',
      paraLlevar: tipoServicio === 'para_llevar',
    };
  });
  const totales = resolverTotalesTicketImpresion(ticket, productos);
  const haySnapshot = Array.isArray(ticket.platos) && ticket.platos.length > 0;
  const montoDescuentoTicket = Number(ticket.montoDescuento ?? ticket.boucher?.montoDescuento ?? 0)
    || (Array.isArray(ticket.comandas)
      ? ticket.comandas.reduce((s, c) => s + (Number(c?.montoDescuento) || 0), 0)
      : 0);
  const sinBruto = Number(ticket.totalSinDescuento ?? ticket.boucher?.totalSinDescuento);
  const sumaProductos = (productos || []).reduce((s, p) => s + (Number(p.subtotal) || 0), 0);
  const bruto = haySnapshot
    ? sumaProductos
    : (Math.max(
      Number.isFinite(sinBruto) && sinBruto > 0 ? sinBruto : 0,
      Number(totales.subtotal) || 0,
      sumaProductos || 0
    ) || (totales.subtotal || totales.total));
  const montoDescuento = haySnapshot
    ? Number(Math.max(0, bruto - Number(totales.total || 0)).toFixed(2))
    : montoDescuentoTicket;
  const totalNeto = haySnapshot
    ? Number(totales.total || 0)
    : (montoDescuento > 0
      ? Number(Math.max(0, bruto - montoDescuento).toFixed(2))
      : totales.total);

  return {
    ticketId: ticket._id || ticket.ticketId || null,
    ticketNumber: ticket.ticketNumber || null,
    tipo: tipoLower || null,
    comandaNumero: comandasNumbers[0] ?? ticket.comandaNumero ?? null,
    comandasNumbers,
    comandaNumeroDisplay,
    cantidadComandas: comandasNumbers.filter((n) => n != null).length || 1,
    fechaPedido: ticket.createdAt || ticket.fechaPedido || null,
    mesa: ticket.numMesa || ticket.mesaNumero
      || (typeof ticket.mesa === 'object' ? ticket.mesa?.nummesa : ticket.mesa)
      || '?',
    mozo: etiquetaMozoTicket(ticket)
      || ticket.nombreMozo || ticket.mozoNombre
      || (typeof ticket.mozo === 'object' ? ticket.mozo?.name : ticket.mozo)
      || '—',
    area: ticket.area || ticket.mesa?.area?.nombre || '',
    sinMesa: ticket.sinMesa === true,
    moneda: ticket.moneda === 'USD' ? 'USD' : 'PEN',
    tipoPago: resolverTipoPagoImpresion(ticket),
    pagoForzado: ticket.pagoForzado === true || ticket.origen === 'forzado',
    esPrueba: ticket.esPrueba === true || (Array.isArray(ticket.comandas) && ticket.comandas.some((c) => c?.esPrueba === true)),
    reserva: ticketEsReservaImpresion(ticket),
    observaciones: ticket.observaciones || '',
    productos,
    subtotal: montoDescuento > 0 || haySnapshot ? bruto : totales.subtotal,
    igv: ticket.igv || 0,
    igvPorcentaje: ticket.igvPorcentaje,
    nombreImpuesto: ticket.nombreImpuesto,
    total: totalNeto,
    montoCobrado: ticket.montoCobrado != null ? Number(ticket.montoCobrado) : null,
    adelanto: ticket.montoCobrado != null ? Number(ticket.montoCobrado) : null,
    origen: ticket.origen || null,
    montoDescuento: Number(montoDescuento) || 0,
    totalSinDescuento: montoDescuento > 0 || haySnapshot ? bruto : (ticket.totalSinDescuento ?? ticket.boucher?.totalSinDescuento ?? null),
    descuentos: ticket.descuentos?.length ? ticket.descuentos : (ticket.boucher?.descuentos || []),
    cliente: {
      nombre: ticket.cliente?.nombre || ticket.nombreCliente || ticket.clienteNombre || 'Cliente',
      dni: ticket.cliente?.dni || ticket.dniCliente || ticket.clienteDni || '',
    },
    voucherId: ticket.voucherId || ticket.boucher?.voucherId || null,
    montoRecibido: ticket.montoRecibido ?? ticket.boucher?.montoRecibido ?? null,
    vuelto: ticket.vuelto ?? ticket.boucher?.vuelto ?? null,
  };
}

/**
 * Convenience function for cocina/comandas.html dashboard and App Cocina.
 * Resolves comandaId from a ticket object and delegates to imprimirComandaWeb.
 * Works with both TicketAprobacion (comanda_completa) and TicketPagoAdelantado (pago_adelantado).
 *
 * @param {Object} ticket - Ticket object from the cocina dashboard
 * @param {Object} opts - Same options as imprimirComandaWeb
 * @returns {Promise<true|null>}
 */
export async function imprimirComandaDesdeTicket(ticket, opts = {}) {
  const printWin = abrirVentanaImpresion(opts.printWin);
  if (!printWin) {
    alert('No se pudo abrir la ventana de impresión. Permite ventanas emergentes para este sitio.');
    return null;
  }
  const datosFromTicket = mapearTicketADatos(ticket);
  const ticketId = ticket._id || ticket.ticketId || null;
  const tieneSnapshot = Array.isArray(ticket.platos) && ticket.platos.length > 0;
  const ticketsGrupo = Array.isArray(ticket._grupoTickets)
    ? ticket._grupoTickets.filter(Boolean)
    : [];
  const idsGrupo = idsComandaDeGrupo(ticket, ticketsGrupo);
  const numsDia = getComandasNumbersFromTicket(ticket);

  const printOpts = {
    ...opts,
    printWin,
    ticketEstado: ticket.estado,
    comandasNumbersOverride: numsDia.length ? numsDia : (opts.comandasNumbersOverride || null),
  };

  // Grupo de comandas: misma lógica que comandas.html (fusionar todas, no solo la primera).
  if (ticketsGrupo.length > 1) {
    const fetchJson = opts.fetchJson || defaultFetchJson;
    const datos = await fetchYFusionarTicketsAprobacion(ticketsGrupo, fetchJson);
    return imprimirComandaWeb({
      ...printOpts,
      comandaId: null,
      comandaIds: idsGrupo.length > 1 ? idsGrupo : null,
      datos,
    });
  }
  if (idsGrupo.length > 1) {
    return imprimirComandaWeb({
      ...printOpts,
      comandaId: null,
      datos: null,
      comandaIds: idsGrupo,
    });
  }

  // Pagos parciales: varios TicketAprobacion comparten la misma comanda.
  // Imprimir siempre el snapshot de ESTE ticket, no GET /comanda/:id/ticket-imprimible
  // (ese endpoint devuelve un solo ticket por comanda, normalmente el primero).
  if (ticketId && tieneSnapshot) {
    const fetchJson = opts.fetchJson || defaultFetchJson;
    try {
      const res = await fetchJson(`/api/aprobacion/${ticketId}/ticket-imprimible`);
      if (res?.success && res.datos) {
        return imprimirComandaWeb({
          ...printOpts,
          comandaId: null,
          datos: conMarcaPagoCaja(res.datos, ticket),
        });
      }
    } catch {
      // Usar snapshot local
    }
    return imprimirComandaWeb({
      ...printOpts,
      comandaId: null,
      datos: datosFromTicket,
    });
  }

  // Legacy: impresión desde comanda sin ticket de aprobación
  const comandaId = idsGrupo[0]
    || ticket.comandaId
    || (ticket.comanda?._id)
    || null;

  if (!comandaId) {
    return imprimirComandaWeb({
      ...printOpts,
      comandaId: null,
      datos: datosFromTicket,
    });
  }

  try {
    const fetchJson = opts.fetchJson || defaultFetchJson;
    const url = ticketId
      ? `/api/comanda/${comandaId}/ticket-imprimible?ticketId=${ticketId}`
      : `/api/comanda/${comandaId}/ticket-imprimible`;
    const res = await fetchJson(url);
    if (res?.success && res.datos) {
      return imprimirComandaWeb({
        ...printOpts,
        comandaId: null,
        datos: conMarcaPagoCaja(res.datos, ticket),
      });
    }
  } catch (err) {
    console.warn('[comandaPrintWeb] Failed to fetch ticket-imprimible, using ticket data:', err);
  }

  return imprimirComandaWeb({
    ...printOpts,
    comandaId: null,
    datos: datosFromTicket,
  });
}