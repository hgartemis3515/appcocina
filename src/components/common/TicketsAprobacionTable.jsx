import React, { useMemo, useState } from 'react';
import {
  FaCheck, FaTimes, FaPrint, FaExclamationTriangle, FaSyncAlt, FaSort, FaSortUp, FaSortDown,   FaEye, FaMoneyBill,
} from 'react-icons/fa';
import { getComandaDisplayLabel } from '../../utils/ticketComandaDisplay';
import { getDefaultSortDir, getMozoNombre, groupTicketsComoComandasHtml, ticketParaDetalleGrupo, totalVentasFilasTabla, fechaCreacionComandaDeTicket } from '../../utils/ticketSort';
import BadgeNombreMozo, { BadgesMozoDeTickets, NombreClienteResalte } from './BadgeNombreMozo';
import TotalCuentaCobro from './TotalCuentaCobro';
import DesgloseAdelantoTicket from './DesgloseAdelantoTicket';
import { desgloseAdelantoReserva, etiquetaBotonCobroTicket } from '../../utils/desgloseAdelantoReserva';
import {
  formatCurrency, formatDateTime, labelPagoTicket, tipoBadge, etiquetaMesaTicket,
  esTicketComanda, esPagoParcial,
  nombresClienteDeTicket, nombresClienteDeTickets,
  ticketPuedeAprobarse, ticketPuedeForzarPago, ticketsForzablesDeGrupo, ticketEsAltaSinPago, ticketEsReserva, ticketReservaAnulada,
  estadoEntregaComandaTicket, estadoVisibleTicket, estadoVisibleTickets, ticketTieneExtraLlevar,
} from '../../utils/ticketAprobacionUi';
import PlatoTicketItem from './PlatoTicketItem';
import { estiloCuerpoSegunReserva } from '../../utils/estiloTicketsTabla';
import TicketComandaDetalleModal from './TicketComandaDetalleModal';
import { platosTicketVisibles, totalesVistaTicket } from '../../utils/ticketTotales';
import BotonVerEntregaPlatos from './ModalPlatosEntrega';
import {
  clasesFilaTicketAvanzado,
  loadFilasTicketVerde,
  saveFilasTicketVerde,
  filaTicketResaltadaVerde,
  toggleFilaTicketVerde,
} from '../../utils/filaTicketResalteVerde';

const MOZO_VISTA_AVANZADA = { mozoNombreTamano: 20, mozoNombreColor: '#ffffff' };

function CuadroMesaAvanzado({ texto, paraLlevar = false }) {
  if (!texto) return null;
  const tono = paraLlevar
    ? 'bg-violet-500/20 text-violet-200 border-violet-400/40'
    : 'bg-sky-500/15 text-sky-200 border-sky-400/40';
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-lg border font-bold text-xs whitespace-nowrap ${tono}`}>
      {texto}
    </span>
  );
}

function SortIcon({ active, dir }) {
  if (!active) return <FaSort className="inline text-[9px] opacity-40 ml-1" />;
  return dir === 'asc'
    ? <FaSortUp className="inline text-[9px] ml-1" />
    : <FaSortDown className="inline text-[9px] ml-1" />;
}

export function AccionesTicket({
  ticket, onImprimir, onAprobar, onReportar, onRechazar, onForzarPago,
  aprobarLoading, reportarLoading, rechazarLoading, forzarPagoLoading,
  compact = false,
}) {
  const isComanda = esTicketComanda(ticket);
  const esComandaOParcial = isComanda || esPagoParcial(ticket);
  const pendiente = ticket.estado === 'pendiente_aprobacion' || etiquetaBotonCobroTicket(ticket).tono === 'pendiente';
  const puedeAprobar = ticketPuedeAprobarse(ticket) || etiquetaBotonCobroTicket(ticket).tono === 'pendiente';
  const forzablesGrupo = ticket?._esGrupoComandas
    ? ticketsForzablesDeGrupo(ticket._grupoTickets)
    : [];
  const puedeForzar = forzablesGrupo.length > 0
    || (!ticket?._esGrupoComandas && ticketPuedeForzarPago(ticket) && !ticket.boucher);
  const puedeReportar = esComandaOParcial && pendiente && !ticketEsAltaSinPago(ticket);
  const btnPad = compact
    ? 'w-6 h-6 rounded-md'
    : 'w-8 h-8 rounded-lg';
  const iconCls = compact ? 'text-[11px]' : 'text-sm';

  return (
    <div className={`flex items-center gap-1 flex-nowrap whitespace-nowrap ${compact ? 'justify-center' : 'justify-end'}`}>
      <button
        type="button"
        onClick={() => onImprimir(ticket)}
        className={`${btnPad} inline-flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700`}
        title="Imprimir"
      >
        <FaPrint className={iconCls} />
      </button>
      {(pendiente || puedeForzar) && (
        <>
          {pendiente && puedeAprobar && onAprobar && (
            <button
              type="button"
              onClick={() => onAprobar(ticket)}
              disabled={aprobarLoading}
              className={`${btnPad} inline-flex items-center justify-center disabled:bg-slate-700 text-white shadow-sm ${
                etiquetaBotonCobroTicket(ticket).tono === 'adelanto'
                  ? 'bg-violet-600 hover:bg-violet-500'
                  : etiquetaBotonCobroTicket(ticket).tono === 'pendiente'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
              title={etiquetaBotonCobroTicket(ticket).texto}
            >
              <FaCheck className={iconCls} />
            </button>
          )}
          {puedeForzar && onForzarPago && (
            <button
              type="button"
              onClick={() => onForzarPago(ticket)}
              disabled={forzarPagoLoading}
              className={`${btnPad} inline-flex items-center justify-center bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 text-white shadow-sm`}
              title={ticket?._esGrupoComandas ? 'Forzar cobro del grupo' : 'Forzar cobro'}
            >
              <FaMoneyBill className={iconCls} />
            </button>
          )}
          {puedeReportar && onReportar ? (
            <button
              type="button"
              onClick={() => onReportar(ticket)}
              disabled={reportarLoading}
              className={`${btnPad} inline-flex items-center justify-center bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 text-white`}
              title="Reportar"
            >
              <FaExclamationTriangle className={iconCls} />
            </button>
          ) : !esComandaOParcial && pendiente && onRechazar ? (
            <button
              type="button"
              onClick={() => onRechazar(ticket)}
              disabled={rechazarLoading}
              className={`${btnPad} inline-flex items-center justify-center bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 text-white`}
              title="Rechazar"
            >
              <FaTimes className={iconCls} />
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}

function CheckSel({ checked, onToggle }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      className={`w-5 h-5 rounded border flex items-center justify-center flex-shrink-0 ${
        checked ? 'bg-rose-600 border-rose-400 text-white text-[10px] font-bold' : 'border-gray-500 bg-gray-800'
      }`}
      title={checked ? 'Quitar de la selección' : 'Marcar para eliminar'}
    >
      {checked ? '✓' : ''}
    </button>
  );
}

function CeldaHorario({ fecha, ocultarHorario = false, pintado = false, onTogglePintar, tamano = 14 }) {
  const px = Math.min(22, Math.max(12, Number(tamano) || 14));
  return (
    <td className="px-3 py-2 text-gray-300 whitespace-nowrap align-top" style={{ fontSize: `${px}px` }}>
      {ocultarHorario ? null : <div>{formatDateTime(fecha)}</div>}
      {typeof onTogglePintar === 'function' ? (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onTogglePintar(); }}
          className={`mt-1 w-5 h-5 rounded border flex-shrink-0 ${
            pintado
              ? 'bg-emerald-500 border-emerald-200'
              : 'border-gray-500 bg-gray-800 hover:border-emerald-400'
          }`}
          title={pintado ? 'Quitar pintura de la fila' : 'Pintar fila'}
          aria-label={pintado ? 'Quitar pintura de la fila' : 'Pintar fila'}
        />
      ) : null}
    </td>
  );
}

function FilaTicketAvanzado({
  ticket,
  indent = false,
  onDetalle,
  onImprimir,
  onAprobar,
  onReportar,
  onRechazar,
  onForzarPago,
  aprobarLoading,
  reportarLoading,
  rechazarLoading,
  forzarPagoLoading,
  seleccionActiva = false,
  seleccionado = false,
  onToggleSeleccion,
  ocultarGuarniciones = false,
  vistaCobro = null,
  pintado = false,
  onTogglePintar,
  tamanoFecha = 14,
  verNumerosMozo = false,
}) {
  const badge = tipoBadge(ticket.tipo);
  const estadoComanda = estadoEntregaComandaTicket(ticket);
  const comandaLabel = getComandaDisplayLabel(ticket);
  const platosVis = platosTicketVisibles(ticket);
  const nPlatos = platosVis.length;
  const { neto, montoDesc } = totalesVistaTicket(ticket);
  return (
    <tr
      className={clasesFilaTicketAvanzado({
        indent,
        seleccionado,
        seleccionActiva,
        resaltadoVerde: pintado,
      })}
      style={estiloCuerpoSegunReserva({
        anulada: ticketReservaAnulada(ticket),
        reserva: ticketEsReserva(ticket),
      })}
      onClick={() => { if (seleccionActiva) onToggleSeleccion?.(ticket); }}
    >
      {seleccionActiva && (
        <td className="px-2 py-2 w-8">
          <CheckSel checked={seleccionado} onToggle={() => onToggleSeleccion?.(ticket)} />
        </td>
      )}
      <CeldaHorario
        fecha={fechaCreacionComandaDeTicket(ticket)}
        ocultarHorario={indent}
        pintado={pintado}
        onTogglePintar={onTogglePintar}
        tamano={tamanoFecha}
      />
      <td className={`px-3 py-2 min-w-[240px] max-w-[320px] ${indent ? 'pl-8' : ''}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-white font-semibold">
              {indent ? <span className="text-gray-600 mr-1">↳</span> : null}
              {comandaLabel}
              {ticketTieneExtraLlevar(ticket) ? (
                <span className="ml-1.5 inline-flex align-middle text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                  EXTRA LLEVAR
                </span>
              ) : null}
            </div>
            {ticket.ticketNumber != null && (
              <div className="text-[10px] text-amber-200/80">Ticket #{ticket.ticketNumber}</div>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onDetalle(ticket); }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex-shrink-0"
            title="Detalle de la comanda"
          >
            <FaEye className="text-xs" />
          </button>
        </div>
        <div className="mt-1 max-h-28 overflow-y-auto">
          {platosVis.map((plato, i) => (
            <PlatoTicketItem
              key={plato.platoLineaId || plato._id || i}
              plato={plato}
              size="xs"
              showSubtotal={false}
              ocultarGuarniciones={ocultarGuarniciones}
            />
          ))}
          {nPlatos === 0 && (
            <div className="text-[10px] text-gray-500">Sin platos en el ticket</div>
          )}
        </div>
      </td>
      <td className="px-3 py-2 whitespace-nowrap">
        {indent ? '' : (
          <CuadroMesaAvanzado
            paraLlevar={!!ticket.sinMesa}
            texto={etiquetaMesaTicket(ticket)}
          />
        )}
      </td>
      <td className="px-3 py-2 min-w-[160px]">
        {indent ? null : (
          <>
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              <BadgeNombreMozo ticket={ticket} nombre={getMozoNombre(ticket)} configVista={{ ...MOZO_VISTA_AVANZADA, verNumerosMozo }} />
              <NombreClienteResalte nombres={nombresClienteDeTicket(ticket)} />
            </div>
          </>
        )}
      </td>
      <td className="px-3 py-2">
        {ticket.esPrueba && (
          <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-violet-600 text-white border border-violet-400 mr-1">
            PRUEBA
          </span>
        )}
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${badge.bg}`}>
          {badge.label}
        </span>
      </td>
      <td className="px-3 py-2 text-right whitespace-nowrap">
        <div className="font-mono font-bold text-white text-sm">
          {desgloseAdelantoReserva(ticket).mostrar ? (
            <span>{formatCurrency(desgloseAdelantoReserva(ticket).totalCuenta)} − {formatCurrency(desgloseAdelantoReserva(ticket).adelanto)} = {formatCurrency(desgloseAdelantoReserva(ticket).pendiente)}</span>
          ) : (
            <TotalCuentaCobro vista={vistaCobro} neto={neto} montoDesc={montoDesc} />
          )}
        </div>
        {desgloseAdelantoReserva(ticket).mostrar && <DesgloseAdelantoTicket ticket={ticket} compact />}
        <div className="text-[11px] text-slate-400 font-normal">{nPlatos} plato{nPlatos !== 1 ? 's' : ''}</div>
        <div className="mt-1 flex justify-end">
          <BotonVerEntregaPlatos
            compact
            tickets={[ticket]}
            titulo={comandaLabel}
            mesa={etiquetaMesaTicket(ticket)}
          />
        </div>
      </td>
      <td className="px-3 py-2 text-xs text-slate-300 uppercase whitespace-nowrap">
        <div className="font-medium">{labelPagoTicket(ticket)}</div>
        {ticket.comprobanteSerieNumero ? (
          <div className="font-mono text-[11px] text-sky-300 normal-case mt-0.5">{ticket.comprobanteSerieNumero}</div>
        ) : null}
      </td>
      <td className="px-3 py-2">
        <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold tracking-wide ${estadoVisibleTicket(ticket, estadoComanda).bg}`}>
          {estadoVisibleTicket(ticket, estadoComanda).label}
        </span>
        {ticket.estado === 'pendiente_aprobacion' && !estadoComanda.entregado && (
          <div className="text-[9px] text-yellow-500/80 mt-0.5">Por aprobar</div>
        )}
      </td>
      <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
        <AccionesTicket
          ticket={ticket}
          onImprimir={onImprimir}
          onAprobar={onAprobar}
          onReportar={onReportar}
          onRechazar={onRechazar}
          onForzarPago={onForzarPago}
          aprobarLoading={!!aprobarLoading[ticket._id]}
          reportarLoading={!!reportarLoading[ticket._id]}
          rechazarLoading={!!rechazarLoading[ticket._id]}
          forzarPagoLoading={!!forzarPagoLoading[ticket._id]}
        />
      </td>
    </tr>
  );
}

/**
 * Vista avanzada: tabla formal de tickets de aprobación y pagos adelantados.
 */
export default function TicketsAprobacionTable({
  tickets,
  loading,
  emptyLabel,
  sortBy,
  sortDir,
  onSortChange,
  onImprimir,
  onAprobar,
  onReportar,
  onRechazar,
  onForzarPago,
  aprobarLoading = {},
  reportarLoading = {},
  rechazarLoading = {},
  forzarPagoLoading = {},
  seleccionActiva = false,
  idsSeleccionados = [],
  onToggleSeleccion,
  ocultarGuarniciones = false,
  verNumerosMozo = false,
  vistaPorTicket = null,
  tamanoFecha = 14,
}) {
  const [detalleTicket, setDetalleTicket] = useState(null);
  const [gruposAbiertos, setGruposAbiertos] = useState(() => new Set());
  const [filasPintadas, setFilasPintadas] = useState(() => loadFilasTicketVerde());
  const filas = useMemo(
    () => groupTicketsComoComandasHtml(tickets, { sortBy, sortDir }),
    [tickets, sortBy, sortDir]
  );
  const totalVentas = useMemo(() => totalVentasFilasTabla(filas), [filas]);
  const idSet = useMemo(() => new Set((idsSeleccionados || []).map(String)), [idsSeleccionados]);

  const toggleGrupo = (id) => {
    setGruposAbiertos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePintarFila = (clave) => {
    setFilasPintadas((prev) => {
      const next = toggleFilaTicketVerde(prev, clave);
      saveFilasTicketVerde(next);
      return next;
    });
  };

  const handleSort = (key) => {
    if (!onSortChange) return;
    if (sortBy === key) {
      onSortChange(key, sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      onSortChange(key, getDefaultSortDir(key));
    }
  };

  const colSortKey = {
    fecha: 'fecha',
    comanda: 'comanda',
    mesa: 'mesa',
    total: 'total',
    tipo: 'tipo',
  };

  if (loading && tickets.length === 0) {
    return (
      <div className="text-center py-16">
        <FaSyncAlt className="text-4xl text-violet-500 mx-auto mb-4 animate-spin" />
        <p className="text-slate-400">Cargando tickets...</p>
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <div className="text-center py-16">
        <FaCheck className="text-4xl text-green-500 mx-auto mb-4" />
        <p className="text-slate-300 font-medium text-base">{emptyLabel}</p>
      </div>
    );
  }

  return (
    <div className="bg-[#111827] border border-slate-800 rounded-xl overflow-hidden">
      {detalleTicket && (
        <TicketComandaDetalleModal
          ticket={detalleTicket}
          onClose={() => setDetalleTicket(null)}
          ocultarGuarniciones={ocultarGuarniciones}
          footer={
            <div className="flex justify-end pt-1">
              <AccionesTicket
                ticket={detalleTicket}
                onImprimir={onImprimir}
                onAprobar={onAprobar ? (t) => { onAprobar(t); setDetalleTicket(null); } : undefined}
                onReportar={onReportar}
                onRechazar={onRechazar}
                onForzarPago={(t) => { onForzarPago?.(t); setDetalleTicket(null); }}
                aprobarLoading={!!aprobarLoading[detalleTicket._id]}
                reportarLoading={!!reportarLoading[detalleTicket._id]}
                rechazarLoading={!!rechazarLoading[detalleTicket._id]}
                forzarPagoLoading={(detalleTicket._esGrupoComandas
                  ? (detalleTicket._grupoTickets || [])
                  : [detalleTicket]
                ).some((t) => !!forzarPagoLoading[t?._id])}
              />
            </div>
          }
        />
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[1080px]">
          <thead className="sticky top-0 z-10 bg-[#0B101B] border-b border-slate-800">
            <tr className="text-[11px] uppercase tracking-wider text-slate-400">
              {seleccionActiva && <th className="px-2 py-3 w-8" />}
              {[
                { key: 'fecha', label: 'Fecha', align: 'text-left' },
                { key: 'comanda', label: 'Comanda', align: 'text-left' },
                { key: 'mesa', label: 'Mesa', align: 'text-left' },
                { key: null, label: 'Mozo / Cliente', align: 'text-left' },
                { key: 'tipo', label: 'Tipo', align: 'text-left' },
                { key: 'total', label: 'Total', align: 'text-right' },
                { key: null, label: 'Pago / Factura', align: 'text-left' },
                { key: null, label: 'Estado', align: 'text-left' },
                { key: null, label: 'Acciones', align: 'text-right' },
              ].map((col, i) => {
                const sortable = Boolean(col.key && colSortKey[col.key]);
                const active = sortBy === col.key;
                return (
                  <th key={`${col.label}-${i}`} className={`px-3 py-3 font-semibold ${col.align}`}>
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`inline-flex items-center ${active ? 'text-amber-300' : 'hover:text-white'}`}
                      >
                        {col.label}
                        <SortIcon active={active} dir={sortDir} />
                      </button>
                    ) : col.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => {
              const propsFila = {
                onDetalle: setDetalleTicket,
                onImprimir,
                onAprobar,
                onReportar,
                onRechazar,
                onForzarPago,
                aprobarLoading,
                reportarLoading,
                rechazarLoading,
                forzarPagoLoading,
                seleccionActiva,
                onToggleSeleccion,
                ocultarGuarniciones,
                tamanoFecha,
                verNumerosMozo,
                vistaCobro: (vistaPorTicket && fila.tickets.map((t) => vistaPorTicket.get(String(t?._id))).find(Boolean)) || null,
              };
              if (fila.tipo !== 'grupo') {
                const ticket = fila.tickets[0];
                const clavePintar = String(ticket?._id || fila.id);
                return (
                  <FilaTicketAvanzado
                    key={fila.id}
                    ticket={ticket}
                    seleccionado={idSet.has(String(ticket?._id))}
                    pintado={filaTicketResaltadaVerde(filasPintadas, clavePintar)}
                    onTogglePintar={() => togglePintarFila(clavePintar)}
                    {...propsFila}
                  />
                );
              }
              const grupoTicket = ticketParaDetalleGrupo(fila.tickets);
              const expandido = gruposAbiertos.has(fila.id);
              const { neto, montoDesc } = totalesVistaTicket(grupoTicket);
              const nPlatos = platosTicketVisibles(grupoTicket).length;
              const first = fila.tickets[0];
              const estadoGrupo = estadoVisibleTickets(fila.tickets);
              const grupoSel = fila.tickets.length > 0 && fila.tickets.every((t) => idSet.has(String(t._id)));
              const grupoPintado = filaTicketResaltadaVerde(filasPintadas, fila.id);
              return (
                <React.Fragment key={fila.id}>
                  <tr
                    className={clasesFilaTicketAvanzado({
                      seleccionado: grupoSel,
                      seleccionActiva,
                      esGrupo: true,
                      resaltadoVerde: grupoPintado,
                    })}
                    style={estiloCuerpoSegunReserva({
                      anulada: fila.tickets.length > 0 && fila.tickets.every(ticketReservaAnulada),
                      reserva: fila.tickets.some(ticketEsReserva),
                    })}
                    onClick={() => { if (seleccionActiva) onToggleSeleccion?.(fila.tickets); }}
                  >
                    {seleccionActiva && (
                      <td className="px-2 py-2 w-8">
                        <CheckSel checked={grupoSel} onToggle={() => onToggleSeleccion?.(fila.tickets)} />
                      </td>
                    )}
                    <CeldaHorario
                      fecha={fechaCreacionComandaDeTicket(first)}
                      pintado={grupoPintado}
                      onTogglePintar={() => togglePintarFila(fila.id)}
                      tamano={tamanoFecha}
                    />
                    <td className="px-3 py-2 min-w-[240px] max-w-[320px]">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); toggleGrupo(fila.id); }}
                          className="min-w-0 text-left"
                        >
                          <div className="text-amber-300 font-bold">
                            <span className="inline-block w-3 text-[10px]">{expandido ? '▼' : '▶'}</span>
                            {' '}GRUPO {fila.label || ''}
                            {fila.tickets.some(ticketTieneExtraLlevar) ? (
                              <span className="ml-1.5 inline-flex align-middle text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                                EXTRA LLEVAR
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[10px] text-amber-200/80">
                            {fila.tickets.length} comandas
                            {fila.clienteNombre ? ` · ${fila.clienteNombre}` : ''}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setDetalleTicket(grupoTicket); }}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex-shrink-0"
                          title="Ver detalle del grupo"
                        >
                          <FaEye className="text-xs" />
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <CuadroMesaAvanzado
                        paraLlevar={!!first.sinMesa}
                        texto={etiquetaMesaTicket(first)}
                      />
                    </td>
                    <td className="px-3 py-2 min-w-[160px]">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <BadgesMozoDeTickets tickets={fila.tickets} configVista={{ ...MOZO_VISTA_AVANZADA, verNumerosMozo }} />
                        <NombreClienteResalte nombres={nombresClienteDeTickets(fila.tickets)} />
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium border bg-amber-500/15 text-amber-200 border-amber-500/40">
                        Grupo
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-amber-300 font-mono font-bold whitespace-nowrap">
                      <TotalCuentaCobro
                        vista={fila.tickets.map((t) => vistaPorTicket?.get(String(t?._id))).find(Boolean) || null}
                        neto={neto}
                        montoDesc={montoDesc}
                      />
                      <div className="text-[10px] text-gray-500 font-normal">{nPlatos} plato{nPlatos !== 1 ? 's' : ''}</div>
                      <div className="mt-1 flex justify-end">
                        <BotonVerEntregaPlatos
                          compact
                          tickets={fila.tickets}
                          titulo={`GRUPO ${fila.label || ''}`.trim()}
                          mesa={etiquetaMesaTicket(first)}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2 text-xs text-gray-400 uppercase">—</td>
                    <td className="px-3 py-2">
                      {fila.tickets.some((t) => t.esPrueba) && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-violet-600 text-white border border-violet-400 mr-1">
                          PRUEBA
                        </span>
                      )}
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold tracking-wide ${estadoGrupo.bg}`}>
                        {estadoGrupo.label}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onImprimir(grupoTicket); }}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700"
                          title="Imprimir grupo de comandas"
                        >
                          <FaPrint className="text-sm" />
                        </button>
                        {ticketsForzablesDeGrupo(fila.tickets).length > 0 && onForzarPago && (
                          <button
                            type="button"
                            disabled={fila.tickets.some((t) => forzarPagoLoading[t._id])}
                            onClick={(e) => { e.stopPropagation(); onForzarPago(grupoTicket); }}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 text-white"
                            title="Forzar cobro del grupo"
                          >
                            <FaMoneyBill className="text-sm" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {expandido && fila.tickets.map((ticket) => (
                    <FilaTicketAvanzado
                      key={ticket._id}
                      ticket={ticket}
                      indent
                      seleccionado={idSet.has(String(ticket._id))}
                      pintado={filaTicketResaltadaVerde(filasPintadas, ticket._id)}
                      onTogglePintar={() => togglePintarFila(ticket._id)}
                      {...propsFila}
                    />
                  ))}
                </React.Fragment>
              );
            })}
          </tbody>
          <tfoot className="sticky bottom-0 bg-[#0B101B] border-t-2 border-amber-500/40">
            <tr>
              <td colSpan={seleccionActiva ? 6 : 5} className="px-3 py-3 text-sm font-semibold text-gray-200">
                Total ventas
                <span className="ml-2 text-[11px] font-normal text-gray-500">
                  {filas.length} comanda{filas.length !== 1 ? 's' : ''} en esta vista
                </span>
              </td>
              <td className="px-3 py-3 text-right text-lg font-mono font-bold text-amber-300 tabular-nums whitespace-nowrap">
                {formatCurrency(totalVentas)}
              </td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
