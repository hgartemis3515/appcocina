/**
 * Elige el ticket que el modal de cobro debe mostrar.
 * No inventa montos: solo reabre un ticket vivo de `items` que el backend sí puede cobrar.
 * Precios con IGV incluido: el total visible es la suma de platos no eliminados.
 */
import { totalesVistaTicket } from './ticketTotales';
import { desgloseAdelantoReserva, ticketReservaSaldoPendiente } from './desgloseAdelantoReserva';
import { ticketPuedeAprobarse, ticketPuedeForzarPago } from './ticketAprobacionUi';
import { ticketParaDetalleGrupo, pedidoIdDeTicket } from './ticketSort';
import { getComandaIdsFromTicket } from './ticketComandaDisplay';
import { idsTicketsCobro } from './facturacionCobro';

export const MENSAJE_SIN_MONTO_COBRO = 'No hay monto por cobrar. El plato fue eliminado o la comanda ya tiene otro cobro.';
export const MENSAJE_SIN_COBRO = 'Este ticket aún no tiene cobro. Use Forzar cobro o espere la solicitud del mozo.';
export const MENSAJE_GRUPO_SIN_FORZAR = 'Ninguna comanda del grupo se puede forzar.';

const EPS = 0.009;

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function montoVisibleCobro(ticket) {
  if (!ticket) return 0;
  const desglose = desgloseAdelantoReserva(ticket);
  if (desglose.mostrar && desglose.esTicketSena) return round2(desglose.montoCaja);
  const { bruto, neto } = totalesVistaTicket(ticket);
  return round2(neto > 0 ? neto : bruto);
}

export function ticketEsCobrableEnModal(ticket) {
  if (!ticket) return false;
  if (ticket.esPrueba === true) return true;
  if (ticket._cobrarSaldoReserva) {
    return montoVisibleCobro(ticket) > EPS || ticketReservaSaldoPendiente(ticket);
  }
  return montoVisibleCobro(ticket) > EPS;
}

function idDe(ticket) {
  return ticket && ticket._id != null ? String(ticket._id) : '';
}

function indexarItems(items) {
  const map = new Map();
  (items || []).forEach((t) => {
    const id = idDe(t);
    if (id) map.set(id, t);
  });
  return map;
}

function vivoDe(ticket, porId) {
  const id = idDe(ticket);
  if (id && porId.has(id)) return porId.get(id);
  return ticket || null;
}

function idsComandaDe(ticket) {
  const ids = new Set(getComandaIdsFromTicket(ticket));
  (ticket?._grupoTickets || []).forEach((t) => {
    getComandaIdsFromTicket(t).forEach((id) => ids.add(id));
  });
  return ids;
}

export function hermanosDeTicketCobro(ticket, items) {
  if (!ticket) return [];
  const pedido = pedidoIdDeTicket(ticket);
  const comandas = idsComandaDe(ticket);
  return (items || []).filter((t) => {
    if (!t) return false;
    const p = pedidoIdDeTicket(t);
    if (pedido && p && pedido === p) return true;
    return getComandaIdsFromTicket(t).some((id) => comandas.has(id));
  });
}

function poolDeTickets(ticket, items) {
  const porId = indexarItems(items);
  const map = new Map();
  const push = (t) => {
    const vivo = vivoDe(t, porId);
    const id = idDe(vivo);
    if (id) map.set(id, vivo);
  };
  push(ticket);
  (ticket?._grupoTickets || []).forEach(push);
  hermanosDeTicketCobro(ticket, items).forEach(push);
  idsTicketsCobro(ticket).forEach((id) => {
    if (porId.has(String(id))) push(porId.get(String(id)));
  });
  return [...map.values()];
}

function pendientesCobrables(lista) {
  return (lista || []).filter((t) => {
    if (!ticketEsCobrableEnModal(t)) return false;
    const est = String(t.estado || '').toLowerCase();
    if (t.esPrueba === true) return est === 'pendiente_aprobacion' || est === '';
    if (ticketReservaSaldoPendiente(t)) return true;
    return est === 'pendiente_aprobacion';
  });
}

function armarDestino(lista, mode) {
  if (!lista.length) return null;
  if (lista.length === 1) return { ticket: lista[0], mode };
  return { ticket: ticketParaDetalleGrupo(lista), mode };
}

function elegirDesdePool(pool, modePedido) {
  const cobrables = pendientesCobrables(pool);
  const aprobables = cobrables.filter((t) => ticketPuedeAprobarse(t) || ticketReservaSaldoPendiente(t));
  if (aprobables.length) return armarDestino(aprobables, 'cobrar');
  const forzables = cobrables.filter((t) => ticketPuedeForzarPago(t) && !t.boucher);
  if (forzables.length) return armarDestino(forzables, modePedido === 'cobrar' ? 'forzar' : (modePedido || 'forzar'));
  return null;
}

export function huellaTicketCobro(ticket) {
  if (!ticket) return '';
  const ids = idsTicketsCobro(ticket).map(String).sort().join(',');
  const platos = (ticket.platos || []).map((p) => {
    const id = p?.platoLineaId || p?._id || p?.nombre || '';
    return `${id}:${p?.eliminado ? 1 : 0}:${p?.anulado ? 1 : 0}:${Number(p?.subtotal) || 0}`;
  }).join('|');
  return [
    ids || idDe(ticket),
    ticket.estado || '',
    ticket.boucher ? '1' : '0',
    ticket.esPrueba ? '1' : '0',
    montoVisibleCobro(ticket).toFixed(2),
    platos,
  ].join('#');
}

/**
 * @returns {{ ok: boolean, ticket: object|null, mode: string, aviso: string|null }}
 */
export function resolverAperturaCobro({ ticket, mode = 'cobrar', items = [] } = {}) {
  if (!ticket) {
    return { ok: false, ticket: null, mode, aviso: MENSAJE_SIN_MONTO_COBRO };
  }

  const porId = indexarItems(items);
  const vivo = ticket._esGrupoComandas ? ticket : vivoDe(ticket, porId);
  const pool = poolDeTickets(vivo, items);

  if (mode === 'cobrar' && !vivo._esGrupoComandas) {
    if (!ticketPuedeAprobarse(vivo) && !ticketReservaSaldoPendiente(vivo) && vivo.esPrueba !== true) {
      const elegido = elegirDesdePool(pool, 'forzar');
      if (elegido && ticketEsCobrableEnModal(elegido.ticket) && ticketPuedeForzarPago(elegido.ticket)) {
        return { ok: true, ticket: elegido.ticket, mode: 'forzar', aviso: null };
      }
      return { ok: false, ticket: null, mode, aviso: MENSAJE_SIN_COBRO };
    }
  }

  if (ticketEsCobrableEnModal(vivo) && !vivo._esGrupoComandas) {
    const aprobableHermano = pendientesCobrables(pool).filter((t) => (
      ticketPuedeAprobarse(t) || ticketReservaSaldoPendiente(t)
    ));
    if (mode === 'forzar' && aprobableHermano.length && !ticketPuedeAprobarse(vivo)) {
      const dest = armarDestino(aprobableHermano, 'cobrar');
      return { ok: true, ticket: dest.ticket, mode: dest.mode, aviso: null };
    }
    if (mode === 'forzar' && !(ticketPuedeForzarPago(vivo) && !vivo.boucher) && vivo.esPrueba !== true) {
      const elegido = elegirDesdePool(pool, 'forzar');
      if (elegido) return { ok: true, ticket: elegido.ticket, mode: elegido.mode, aviso: null };
    }
    return { ok: true, ticket: vivo, mode, aviso: null };
  }

  const elegido = elegirDesdePool(pool, mode);
  if (elegido && ticketEsCobrableEnModal(elegido.ticket)) {
    return { ok: true, ticket: elegido.ticket, mode: elegido.mode, aviso: null };
  }

  const aviso = (mode === 'forzar' && (vivo._esGrupoComandas || ticket._esGrupoComandas))
    ? MENSAJE_GRUPO_SIN_FORZAR
    : MENSAJE_SIN_MONTO_COBRO;
  return { ok: false, ticket: null, mode, aviso };
}

export function sincronizarModalCobroVivo({ cobroModal, items = [] } = {}) {
  const ticket = cobroModal?.ticket;
  const mode = cobroModal?.mode || 'cobrar';
  if (!ticket) return { accion: 'igual' };
  if ((!items || items.length === 0) && ticketEsCobrableEnModal(ticket)) {
    return { accion: 'igual' };
  }

  const resuelto = resolverAperturaCobro({ ticket, mode, items });
  if (!resuelto.ok) {
    return { accion: 'cerrar', aviso: resuelto.aviso || MENSAJE_SIN_MONTO_COBRO };
  }
  const mismaHuella = huellaTicketCobro(resuelto.ticket) === huellaTicketCobro(ticket);
  const mismoModo = resuelto.mode === mode;
  const mismoId = idDe(resuelto.ticket) === idDe(ticket)
    && !!resuelto.ticket._esGrupoComandas === !!ticket._esGrupoComandas;
  if (mismaHuella && mismoModo && mismoId) return { accion: 'igual' };
  return {
    accion: 'actualizar',
    ticket: resuelto.ticket,
    mode: resuelto.mode,
    aviso: null,
  };
}
