/**
 * PpaSidebar - Sidebar de Comandas y Pagos Adelantados
 * Renombrado: "Comandas y adelantados" (anteriormente "Tickets PPA")
 * Ahora incluye: Aprobar, Reportar (comandas), Imprimir
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaCheck, FaTimes, FaClock, FaUtensils, FaShoppingBag, FaUser, FaMoneyBill, FaPrint, FaExclamationTriangle } from 'react-icons/fa';
import BotonVerEntregaPlatos from '../common/ModalPlatosEntrega';
import useTablaAprobacion from '../../hooks/useTablaAprobacion';
import { useAuth } from '../../contexts/AuthContext';
import SocketConnectionBadge from '../common/SocketConnectionBadge';
import { getComandaDisplayLabel, getCantidadComandas, getInfoTicketMismaComanda } from '../../utils/ticketComandaDisplay';
import PlatoTicketItem from '../common/PlatoTicketItem';
import { platosTicketVisibles, totalesVistaTicket } from '../../utils/ticketTotales';
import DesgloseAdelantoTicket from '../common/DesgloseAdelantoTicket';
import { desgloseAdelantoReserva, etiquetaBotonCobroTicket } from '../../utils/desgloseAdelantoReserva';
import CobroFacturacionModal from '../common/CobroFacturacionModal';
import { emitirComprobanteTicket, idsTicketsCobro } from '../../utils/facturacionCobro';
import BadgeNombreMozo from '../common/BadgeNombreMozo';
import { ticketPuedeAprobarse, ticketPuedeForzarPago, ticketEsAltaSinPago } from '../../utils/ticketAprobacionUi';
import {
  resolverAperturaCobro,
  sincronizarModalCobroVivo,
  ticketEsCobrableEnModal,
  MENSAJE_SIN_MONTO_COBRO,
} from '../../utils/resolverTicketCobro';
import BotonCandadoCocina from '../common/BotonCandadoCocina';

const formatCurrency = (amount) => `S/. ${Number(amount || 0).toFixed(2)}`;
const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
};

const tipoBadge = (tipo, origen) => {
  if (origen === 'reserva') return { label: 'RESERVA', bg: 'bg-purple-500/30 text-purple-300' };
  const t = String(tipo || '').toLowerCase();
  if (t === 'comanda_completa' || t === 'comanda') return { label: 'COMANDA', bg: 'bg-blue-500/30 text-blue-300' };
  if (t === 'pago_parcial') return { label: 'PAGO PARCIAL', bg: 'bg-amber-500/30 text-amber-300' };
  return { label: 'Adelanto', bg: 'bg-black text-white border border-white/30' };
};

const labelPagoTicket = (ticket) => {
  if (ticket.estado === 'pendiente_aprobacion') return 'Pago: Pendiente';
  if (ticket.metodoPago) return ticket.metodoPago;
  return 'Pago: Pendiente';
};

export default function PpaSidebar({ socket, onClose }) {
  const { user } = useAuth();
  const puedeGestionarTickets = user?.rol === 'admin' || user?.rol === 'supervisor' || user?.rol === 'cajero';
  // PLAN_BUG_CONEXION_APROBACION_TICKETS_COCINA:
  // Reutilizar el socket del KDS (vía prop) para evitar una SEGUNDA conexión
  // /cocina simultánea que provocaba desconexiones y tormenta de eventos.
  const { items, loading, error, fetchItems, aprobarItem, reportarItem, rechazarItem, forzarPagoItem, anotarComprobante, imprimirComanda, cantidadPendientes, cantidadComandas, cantidadParciales, cantidadPPA, connectionStatus, authError } = useTablaAprobacion({ socket });
  const [aprobarLoading, setAprobarLoading] = useState({});
  const [reportarLoading, setReportarLoading] = useState({});
  const [rechazarLoading, setRechazarLoading] = useState({});
  const [reportarMotivo, setReportarMotivo] = useState({});
  const [rechazarMotivo, setRechazarMotivo] = useState({});
  const [showReportarModal, setShowReportarModal] = useState(null);
  const [showRechazarModal, setShowRechazarModal] = useState(null);
  const [cobroModal, setCobroModal] = useState(null);
  const emitidoCobroRef = useRef(null);
  const [forzarPagoLoading, setForzarPagoLoading] = useState({});

  const nombreCaja = () => localStorage.getItem('userName') || localStorage.getItem('cocineroName') || user?.name || 'Cocina';
  const idCaja = () => localStorage.getItem('userId') || localStorage.getItem('cocineroId') || user?._id || user?.id || '';

  const abrirCobro = (ticket, mode = 'cobrar') => {
    if (!ticket) return;
    const resuelto = resolverAperturaCobro({ ticket, mode, items });
    if (!resuelto.ok) {
      alert(resuelto.aviso || MENSAJE_SIN_MONTO_COBRO);
      return;
    }
    emitidoCobroRef.current = null;
    setCobroModal({ ticket: resuelto.ticket, mode: resuelto.mode });
  };

  useEffect(() => {
    if (!cobroModal) return;
    const next = sincronizarModalCobroVivo({ cobroModal, items });
    if (next.accion === 'igual') return;
    if (next.accion === 'cerrar') {
      setCobroModal(null);
      return;
    }
    if (next.accion === 'actualizar' && next.ticket) {
      setCobroModal({ ticket: next.ticket, mode: next.mode || cobroModal.mode });
    }
  }, [cobroModal, items]);

  const handleConfirmCobro = async (payload) => {
    const ticket = cobroModal?.ticket;
    if (!ticket) return;
    if (!ticketEsCobrableEnModal(ticket)) {
      alert(MENSAJE_SIN_MONTO_COBRO);
      setCobroModal(null);
      return;
    }
    const ids = idsTicketsCobro(ticket);
    const on = (v) => {
      if (payload.mode === 'forzar') setForzarPagoLoading((prev) => ({ ...prev, [ticket._id]: v }));
      else setAprobarLoading((prev) => ({ ...prev, [ticket._id]: v }));
    };
    on(true);
    try {
      let marca = emitidoCobroRef.current;
      if (!marca && payload.sincronizarFacturacion && payload.tipoComprobante !== 'ninguno') {
        marca = await emitirComprobanteTicket(ticket, payload, nombreCaja(), payload.pinSupervisor, payload.totalFiscal);
        emitidoCobroRef.current = marca;
        anotarComprobante(ids, marca);
      }
      const pago = {
        metodoPago: payload.metodoPago,
        montoRecibido: payload.montoRecibido,
        vuelto: payload.vuelto,
        motivo: payload.referenciaPago || null,
      };
      try {
        if (payload.mode === 'forzar') {
          await forzarPagoItem(ticket._id, pago, idCaja(), nombreCaja());
        } else {
          const ticketTipo = (ticket.tipo === 'pago_adelantado' || ticket.origen === 'reserva') ? 'ADELANTADO' : 'COMANDA';
          await aprobarItem(ticket._id, ticketTipo, idCaja(), nombreCaja());
        }
      } catch (err) {
        const msg = err.userMessage || err.message;
        if (marca?.serieNumero) {
          const e = new Error(`El comprobante ${marca.serieNumero} ya se emitió. El cobro de caja no se cerró: ${msg}`);
          e.marca = marca;
          throw e;
        }
        throw err;
      }
      setCobroModal(null);
    } finally {
      on(false);
    }
  };

  const handleReportar = async (ticketId) => {
    const motivo = (reportarMotivo[ticketId] || '').trim();
    if (motivo.length < 3) {
      alert('El motivo es obligatorio y debe tener al menos 3 caracteres.');
      return;
    }
    setReportarLoading(prev => ({ ...prev, [ticketId]: true }));
    try {
      const userId = localStorage.getItem('userId') || localStorage.getItem('cocineroId') || '';
      const userName = localStorage.getItem('userName') || localStorage.getItem('cocineroName') || 'Cocina';
      await reportarItem(ticketId, motivo, userId, userName);
      setShowReportarModal(null);
    } catch (err) {
      console.error('Error al reportar:', err);
      alert('Error al reportar: ' + (err.userMessage || err.message));
    } finally {
      setReportarLoading(prev => ({ ...prev, [ticketId]: false }));
    }
  };

  const handleRechazar = async (ticketId) => {
    const motivo = (rechazarMotivo[ticketId] || '').trim();
    if (motivo.length < 3) {
      alert('Debes escribir un motivo de rechazo (mínimo 3 caracteres).');
      return;
    }
    setRechazarLoading(prev => ({ ...prev, [ticketId]: true }));
    try {
      const userId = localStorage.getItem('userId') || localStorage.getItem('cocineroId') || '';
      const userName = localStorage.getItem('userName') || localStorage.getItem('cocineroName') || 'Cocina';
      await rechazarItem(ticketId, motivo, userId, userName);
      setShowRechazarModal(null);
    } catch (err) {
      console.error('Error al rechazar:', err);
      alert('Error al rechazar el ticket: ' + (err.userMessage || err.message));
    } finally {
      setRechazarLoading(prev => ({ ...prev, [ticketId]: false }));
    }
  };

  const pendientes = items.filter((t) => {
    if (t.estado === 'pendiente_aprobacion') return true;
    const origen = String(t?.origen || '').toLowerCase();
    const esReserva = origen === 'reserva' || !!t?.reserva;
    if (!esReserva || t.estado !== 'aprobado' || t.saldoReservaCobrado === true) return false;
    return (Number(t.total) || 0) - (Number(t.montoCobrado) || 0) > 0.009;
  });

  return (
    <div className="w-80 h-full bg-gray-900 border-l border-gray-700 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-4 bg-gray-800 border-b border-gray-700 flex items-center justify-between">
        <div className="flex items-center gap-2 flex-wrap">
          <FaShoppingBag className="text-violet-400" />
          <h3 className="text-white font-bold text-sm">Comandas y Adelantados</h3>
          {cantidadPendientes > 0 && (
            <span className="bg-violet-500 text-white text-xs px-2 py-0.5 rounded-full" title="Total pendientes">
              {cantidadPendientes}
            </span>
          )}
          {cantidadComandas > 0 && (
            <span className="bg-blue-500/80 text-white text-[10px] px-1.5 py-0.5 rounded-full" title="Comandas por aprobar">
              {cantidadComandas} com.
            </span>
          )}
          {cantidadParciales > 0 && (
            <span className="bg-amber-500/80 text-white text-[10px] px-1.5 py-0.5 rounded-full" title="Pagos parciales por aprobar">
              {cantidadParciales} parc.
            </span>
          )}
          {cantidadPPA > 0 && (
            <span className="bg-violet-500/80 text-white text-[10px] px-1.5 py-0.5 rounded-full" title="Pagos adelantados por aprobar">
              {cantidadPPA} PPA
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <BotonCandadoCocina compact className="inline-flex items-center justify-center min-h-[36px] min-w-[44px] px-2 py-1 rounded bg-gray-700 hover:bg-amber-700 text-white" />
          <SocketConnectionBadge connectionStatus={connectionStatus} authError={authError} />
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors p-1"
          >
            <FaTimes />
          </button>
        </div>
      </div>

      {/* Lista de tickets */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {loading && pendientes.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <FaClock className="text-2xl mx-auto mb-2 animate-pulse" />
            <p className="text-sm">Cargando tickets...</p>
          </div>
        )}

        {!loading && pendientes.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <FaCheck className="text-2xl mx-auto mb-2 text-green-500" />
            <p className="text-sm">Sin tickets pendientes</p>
          </div>
        )}

        <AnimatePresence>
          {pendientes.map((ticket) => {
            const esReserva = ticket.origen === 'reserva';
            const badge = tipoBadge(ticket.tipo, ticket.origen);
            const isComanda = !esReserva && (ticket.tipo === 'comanda_completa' || String(ticket.tipo || '').toUpperCase() === 'COMANDA');
            const isPagoParcial = ticket.tipo === 'pago_parcial';
            const comandaLabel = getComandaDisplayLabel(ticket);
            const cantidadComandasTicket = getCantidadComandas(ticket);
            const infoMismaComanda = getInfoTicketMismaComanda(ticket, items);
            const platosVis = platosTicketVisibles(ticket);
            const { bruto, neto, montoDesc } = totalesVistaTicket(ticket);
            return (
              <motion.div
                key={ticket._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden"
              >
                {/* Info del ticket */}
                <div className="p-3 border-b border-gray-700">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-mono font-bold text-yellow-300">
                      Comanda: {comandaLabel}
                      {ticket.ticketNumber != null && (
                        <span className="text-amber-200/90 font-normal"> · T#{ticket.ticketNumber}</span>
                      )}
                    </span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${badge.bg}`}>
                      {badge.label}
                    </span>
                  </div>
                  {cantidadComandasTicket > 1 && (
                    <p className="text-[10px] text-yellow-400/80 font-medium mb-1">
                      {cantidadComandasTicket} comandas · {comandaLabel}
                    </p>
                  )}
                  {infoMismaComanda && (
                    <p className="text-[10px] text-amber-300 font-medium mb-1 px-1">
                      Ticket {infoMismaComanda.indice} de {infoMismaComanda.total} · misma comanda {infoMismaComanda.comandaLabel}
                    </p>
                  )}
                  {isPagoParcial && !infoMismaComanda && (
                    <p className="text-[10px] text-amber-400/90 mb-1">
                      Pago parcial — {platosVis.length} plato{platosVis.length !== 1 ? 's' : ''}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mb-1">
                    <FaUtensils className="text-gray-400 text-xs" />
                    <span className="text-gray-300 text-xs font-medium">
                      Mesa {ticket.numMesa || '?'}
                    </span>
                  </div>
                  {esReserva && ticket.clienteNombre && (
                    <div className="flex items-center gap-2 mb-1">
                      <FaUser className="text-gray-400 text-xs" />
                      <span className="text-purple-300 text-xs">
                        Cliente: {ticket.clienteNombre}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <FaUser className="text-gray-400 text-xs" />
                    <BadgeNombreMozo ticket={ticket} />
                  </div>
                </div>

                {/* Platos */}
                <div className="p-3 border-b border-gray-700 max-h-40 overflow-y-auto">
                  {platosVis.map((plato, i) => (
                    <PlatoTicketItem key={plato.platoLineaId || plato._id || i} plato={plato} size="xs" />
                  ))}
                </div>

                {/* Total y voucher */}
                <div className="p-3 border-b border-gray-700">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <FaMoneyBill className="text-green-400 text-xs" />
                      <span className="text-white text-sm font-bold">
                        {desgloseAdelantoReserva(ticket).mostrar
                          ? formatCurrency(desgloseAdelantoReserva(ticket).pendiente)
                          : (esReserva && !(neto > 0) && !(montoDesc > 0)
                          ? 'Sin adelanto'
                          : formatCurrency(neto))}
                      </span>
                    </div>
                    {ticket.voucherId && (
                      <span className="text-[10px] text-gray-500">
                        Voucher: {ticket.voucherId}
                      </span>
                    )}
                    <span className={`text-[10px] uppercase ${ticket.estado === 'pendiente_aprobacion' ? 'text-yellow-400 font-medium' : 'text-gray-500'}`}>
                      {ticket.moneda || 'Soles'} · {labelPagoTicket(ticket)}
                    </span>
                  </div>
                  {montoDesc > 0 && (
                    <div className="mt-1 space-y-0.5 text-[11px]">
                      <div className="flex justify-between text-gray-400">
                        <span>Subtotal</span>
                        <span>{formatCurrency(bruto)}</span>
                      </div>
                      <div className="text-red-400">
                        Descuento: -{formatCurrency(montoDesc)}
                        {ticket.descuentos?.[0]?.motivo ? ` · ${ticket.descuentos[0].motivo}` : ''}
                      </div>
                      <div className="flex justify-between text-white font-semibold">
                        <span>TOTAL</span>
                        <span>{formatCurrency(neto)}</span>
                      </div>
                    </div>
                  )}
                  <DesgloseAdelantoTicket ticket={ticket} compact />
                  <div className="mt-2 flex justify-end">
                    <BotonVerEntregaPlatos
                      tickets={[ticket]}
                      titulo={comandaLabel}
                      mesa={ticket.numMesa != null ? `Mesa ${ticket.numMesa}` : 'Mesa'}
                    />
                  </div>
                </div>

                {/* Acciones */}
                <div className="p-2 flex gap-2 flex-wrap">
                  <button
                    onClick={() => imprimirComanda(ticket)}
                    className="flex items-center justify-center gap-1 bg-gray-600 hover:bg-gray-500
                      text-white text-xs py-1.5 px-2 rounded-lg transition-colors"
                    title="Imprimir comanda"
                  >
                    <FaPrint className="text-[10px]" />
                  </button>
                  {!puedeGestionarTickets && (
                    <span className="flex-1 text-center text-[10px] font-semibold text-gray-300 bg-gray-700/80 py-1.5 rounded-lg">Solo lectura</span>
                  )}
                  {puedeGestionarTickets && ticketPuedeAprobarse(ticket) && (
                  <button
                    onClick={() => abrirCobro(ticket)}
                    disabled={aprobarLoading[ticket._id]}
                    className={`flex-1 flex items-center justify-center gap-1
                      disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-xs py-1.5 rounded-lg
                      transition-colors font-medium ${
                        etiquetaBotonCobroTicket(ticket).tono === 'adelanto'
                          ? 'bg-violet-600 hover:bg-violet-500'
                          : 'bg-green-600 hover:bg-green-500'
                      }`}
                  >
                    <FaCheck className="text-xs" />
                    {aprobarLoading[ticket._id] ? '...' : etiquetaBotonCobroTicket(ticket).texto}
                  </button>
                  )}
                  {puedeGestionarTickets && ticketPuedeForzarPago(ticket) && !ticket.boucher && (
                  <button
                    onClick={() => abrirCobro(ticket, 'forzar')}
                    disabled={forzarPagoLoading[ticket._id]}
                    className="flex-1 flex items-center justify-center gap-1 bg-amber-600 hover:bg-amber-500
                      disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-xs py-1.5 rounded-lg
                      transition-colors font-medium"
                    title="Forzar cobro"
                  >
                    <FaMoneyBill className="text-[10px]" />
                    Forzar
                  </button>
                  )}
                  {puedeGestionarTickets && isComanda && !ticketEsAltaSinPago(ticket) ? (
                    <button
                      onClick={() => {
                        setShowReportarModal(ticket._id);
                        setReportarMotivo(prev => ({ ...prev, [ticket._id]: '' }));
                      }}
                      disabled={reportarLoading[ticket._id]}
                      className="flex items-center justify-center gap-1 bg-red-600 hover:bg-red-500
                        disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-xs py-1.5 px-2 rounded-lg
                        transition-colors font-medium"
                      title="Reportar comanda"
                    >
                      <FaExclamationTriangle className="text-[10px]" />
                    </button>
                  ) : puedeGestionarTickets && !isComanda ? (
                    <button
                      onClick={() => {
                        setShowRechazarModal(ticket._id);
                        setRechazarMotivo(prev => ({ ...prev, [ticket._id]: '' }));
                      }}
                      disabled={rechazarLoading[ticket._id]}
                      className="flex items-center justify-center gap-1 bg-red-600 hover:bg-red-500
                        disabled:bg-gray-600 disabled:cursor-not-allowed text-white text-xs py-1.5 px-2 rounded-lg
                        transition-colors font-medium"
                      title="Rechazar PPA"
                    >
                      <FaTimes className="text-[10px]" />
                    </button>
                  ) : null}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Modal de reportar (comandas) */}
      <AnimatePresence>
        {showReportarModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setShowReportarModal(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-gray-800 rounded-xl p-4 max-w-sm w-full border border-gray-600"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 mb-2">
                <FaExclamationTriangle className="text-red-400" />
                <h4 className="text-white font-bold">Reportar Comanda</h4>
              </div>
              <p className="text-gray-400 text-xs mb-2">
                El mozo será notificado. Motivo obligatorio.
              </p>
              <textarea
                value={reportarMotivo[showReportarModal] || ''}
                onChange={e => setReportarMotivo(prev => ({ ...prev, [showReportarModal]: e.target.value }))}
                placeholder="Motivo del reporte (mínimo 3 caracteres)..."
                className="w-full bg-gray-700 text-white rounded p-2 text-sm h-20 resize-none border border-gray-600
                  focus:border-red-500 focus:outline-none"
                autoFocus
              />
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => setShowReportarModal(null)}
                  className="flex-1 py-2 bg-gray-700 text-gray-300 rounded-lg text-sm hover:bg-gray-600"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleReportar(showReportarModal)}
                  disabled={(reportarMotivo[showReportarModal] || '').trim().length < 3 || reportarLoading[showReportarModal]}
                  className="flex-1 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-500
                    disabled:bg-gray-600 disabled:cursor-not-allowed"
                >
                  {reportarLoading[showReportarModal] ? 'Reportando...' : 'Reportar'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de rechazo (PPA) */}
      <AnimatePresence>
        {showRechazarModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setShowRechazarModal(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-gray-800 rounded-xl p-4 max-w-sm w-full border border-gray-600"
              onClick={e => e.stopPropagation()}
            >
              <h4 className="text-white font-bold mb-1">Motivo de rechazo</h4>
              <p className="text-gray-400 text-xs mb-2">
                {items.find((t) => t._id === showRechazarModal)?.origen === 'reserva'
                  ? 'La reserva se anula y la mesa vuelve a libre.'
                  : 'Obligatorio. La comanda se eliminará y quedará registrada en auditoría.'}
              </p>
              <textarea
                value={rechazarMotivo[showRechazarModal] || ''}
                onChange={e => setRechazarMotivo(prev => ({ ...prev, [showRechazarModal]: e.target.value }))}
                placeholder="Escribe el motivo (mínimo 3 caracteres)..."
                className="w-full bg-gray-700 text-white rounded p-2 text-sm h-20 resize-none border border-gray-600
                  focus:border-violet-500 focus:outline-none"
                autoFocus
              />
              <div className="flex gap-2 mt-3">
                <button
                  onClick={() => setShowRechazarModal(null)}
                  className="flex-1 py-2 bg-gray-700 text-gray-300 rounded-lg text-sm hover:bg-gray-600"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleRechazar(showRechazarModal)}
                  disabled={(rechazarMotivo[showRechazarModal] || '').trim().length < 3 || rechazarLoading[showRechazarModal]}
                  className="flex-1 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-500
                    disabled:bg-gray-600 disabled:cursor-not-allowed"
                >
                  {rechazarLoading[showRechazarModal] ? 'Rechazando...' : 'Rechazar'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {cobroModal && (
        <CobroFacturacionModal
          ticket={cobroModal.ticket}
          mode={cobroModal.mode}
          loading={cobroModal.mode === 'forzar' ? !!forzarPagoLoading[cobroModal.ticket._id] : !!aprobarLoading[cobroModal.ticket._id]}
          onClose={() => setCobroModal(null)}
          onConfirm={handleConfirmCobro}
        />
      )}
    </div>
  );
}