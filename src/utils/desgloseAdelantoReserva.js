import { totalesVistaTicket } from './ticketTotales';
import { ticketEsReserva } from './ticketAprobacionUi';

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function adelantoDeTicket(ticket) {
  if (ticket?.saldoReservaCobrado === true) {
    const total = Number(ticket?.total);
    if (Number.isFinite(total) && total > 0) return round2(total);
  }
  if (ticket?.montoCobrado != null && Number.isFinite(Number(ticket.montoCobrado))) {
    return round2(ticket.montoCobrado);
  }
  const cmds = Array.isArray(ticket?.comandas) ? ticket.comandas : [];
  for (const c of cmds) {
    const n = Number(c?.origenReserva?.pagoAdelantado?.montoPagado);
    if (Number.isFinite(n) && n > 0) return round2(n);
  }
  return 0;
}

function estadoTicketReserva(ticket) {
  const cmds = Array.isArray(ticket?.comandas) ? ticket.comandas : [];
  for (const c of cmds) {
    const et = c?.origenReserva?.pagoAdelantado?.estadoTicket;
    if (et) return String(et).toLowerCase();
  }
  return String(ticket?.estado || '').toLowerCase();
}

/**
 * Desglose de una reserva: total de cuenta, adelanto y pendiente.
 * Solo aplica a tickets de reserva. El neto de ventas sigue siendo el total de platos.
 */
export function desgloseAdelantoReserva(ticket) {
  const { neto } = totalesVistaTicket(ticket);
  const totalCuenta = round2(neto);
  const esReserva = ticketEsReserva(ticket)
    || String(ticket?.origen || '').toLowerCase() === 'reserva'
    || !!ticket?.reserva;
  if (!esReserva) {
    return {
      esReserva: false,
      totalCuenta,
      adelanto: 0,
      pendiente: totalCuenta,
      montoCaja: totalCuenta,
      cobrado: false,
      mostrar: false,
    };
  }

  const estado = String(ticket?.estado || '').toLowerCase();
  const estadoReserva = estadoTicketReserva(ticket);
  const rechazado = estado === 'rechazado' || estadoReserva === 'rechazado';
  const adelantoBruto = adelantoDeTicket(ticket);
  const adelanto = rechazado ? 0 : adelantoBruto;
  const pendiente = round2(Math.max(0, totalCuenta - adelanto));
  const cobrado = estado === 'aprobado' || estadoReserva === 'aprobado';
  const esTicketSena = String(ticket?.origen || '').toLowerCase() === 'reserva'
    || String(ticket?.tipo || '').toLowerCase() === 'pago_adelantado'
    || String(ticket?.tipo || '').toLowerCase() === 'adelantado';
  const montoCaja = (!cobrado && esTicketSena && adelanto > 0) ? adelanto : (cobrado ? pendiente : totalCuenta);

  return {
    esReserva: true,
    totalCuenta,
    adelanto,
    pendiente,
    montoCaja: round2(montoCaja),
    cobrado,
    mostrar: adelanto > 0 && !rechazado,
    esTicketSena,
  };
}

export function ticketReservaSaldoPendiente(ticket) {
  const d = desgloseAdelantoReserva(ticket);
  if (!d.mostrar || d.pendiente <= 0.009) return false;
  if (ticket?.saldoReservaCobrado === true) return false;
  const estado = String(ticket?.estado || '').toLowerCase();
  return estado === 'aprobado' || (d.cobrado && d.esTicketSena);
}

export function ticketCuentaComoPendiente(ticket) {
  if (!ticket) return false;
  if (String(ticket.estado || '').toLowerCase() === 'pendiente_aprobacion') return true;
  return ticketReservaSaldoPendiente(ticket);
}

export function ticketCuentaComoCobrado(ticket) {
  if (!ticket) return false;
  if (String(ticket.estado || '').toLowerCase() !== 'aprobado') return false;
  return !ticketReservaSaldoPendiente(ticket);
}

export function etiquetaBotonCobroTicket(ticket) {
  const d = desgloseAdelantoReserva(ticket);
  const estado = String(ticket?.estado || '').toLowerCase();
  if (d.mostrar && d.esTicketSena && estado === 'pendiente_aprobacion' && d.adelanto > 0) {
    return {
      texto: `Cobrar adelanto -S/. ${d.adelanto.toFixed(2)}`,
      tono: 'adelanto',
    };
  }
  if (d.esReserva && estado === 'pendiente_aprobacion' && !d.esTicketSena) {
    return { texto: 'Cobrar pendiente', tono: 'pendiente' };
  }
  if (d.mostrar && d.cobrado && d.pendiente > 0.009) {
    return { texto: 'Cobrar pendiente', tono: 'pendiente' };
  }
  if (d.esReserva && d.mostrar === false && d.adelanto <= 0 && estado === 'pendiente_aprobacion') {
    return { texto: 'Cobrar', tono: 'normal' };
  }
  return { texto: 'Cobrar', tono: 'normal' };
}
