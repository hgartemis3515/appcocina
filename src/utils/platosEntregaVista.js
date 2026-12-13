import { etiquetaEstadoPlato } from './ticketComandaDisplay';

const ESTADOS_ENTREGADOS = new Set(['entregado', 'pagado']);

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function idComanda(c) {
  if (!c || typeof c !== 'object') return '';
  return String(c._id || c.id || '');
}

function lineaDePlato(comanda, plato, index) {
  if (!plato || plato.eliminado === true || plato.anulado === true) return null;
  const nested = plato.plato && typeof plato.plato === 'object' ? plato.plato : null;
  const precioRaw = plato.precioUnitario ?? plato.precio ?? nested?.precio;
  const precioNum = Number(precioRaw);
  const precio = Number.isFinite(precioNum) ? precioNum : null;
  let cant = Number(plato.cantidad);
  if (!Number.isFinite(cant) || cant < 0) cant = Number(comanda?.cantidades?.[index]);
  if (!Number.isFinite(cant) || cant < 0) cant = 1;
  const dia = comanda?.numeroComandaDia ?? comanda?.numComanda;
  const numeroDia = dia == null || dia === '' || !Number.isFinite(Number(dia)) ? null : Number(dia);
  const estado = String(plato.estado || '').toLowerCase();
  return {
    key: String(plato._id || `${idComanda(comanda) || 'c'}-${index}`),
    nombre: plato.nombre || nested?.nombre || nested?.nombreCocina || 'Plato',
    cantidad: cant,
    subtotal: precio == null ? null : round2(precio * cant),
    estado,
    etiquetaEstado: etiquetaEstadoPlato(estado, false),
    numeroDia,
    entregado: ESTADOS_ENTREGADOS.has(estado),
  };
}

/**
 * Platos vivos de las comandas de uno o varios tickets (un grupo).
 * Una comanda que aparece en más de un ticket se cuenta una sola vez.
 * Entregado = ya se entregó a la mesa (entregado o pagado).
 * Pendiente = todavía no se entrega (pedido, en espera, recoger, salió, etc.).
 */
export function resumenEntregaDeTickets(tickets) {
  const seen = new Set();
  const entregados = [];
  const pendientes = [];
  (tickets || []).forEach((ticket, ticketIndex) => {
    const cmds = Array.isArray(ticket?.comandas) ? ticket.comandas : [];
    cmds.forEach((comanda, comandaIndex) => {
      if (!comanda || typeof comanda !== 'object' || !Array.isArray(comanda.platos)) return;
      const id = idComanda(comanda) || `t${ticketIndex}-c${comandaIndex}`;
      if (seen.has(id)) return;
      seen.add(id);
      comanda.platos.forEach((plato, index) => {
        const linea = lineaDePlato(comanda, plato, index);
        if (!linea) return;
        (linea.entregado ? entregados : pendientes).push(linea);
      });
    });
  });
  const sumar = (lineas) => round2(lineas.reduce((s, l) => s + (Number(l.subtotal) || 0), 0));
  return {
    entregados,
    pendientes,
    totalEntregados: sumar(entregados),
    totalPendientes: sumar(pendientes),
    tieneDatos: entregados.length + pendientes.length > 0,
  };
}
