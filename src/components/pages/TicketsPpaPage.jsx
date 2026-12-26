/**
 * TicketsPpaPage - Tablero unificado de Comandas y Pagos Adelantados
 * Renombrado: "Tabla de comandas y pagos adelantados"
 * Acceso desde el menú principal de App Cocina.
 */
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FaShoppingBag, FaCheck, FaTimes, FaClock, FaUtensils, FaUser,
  FaMoneyBill, FaArrowLeft, FaSyncAlt, FaFilter, FaExclamationTriangle, FaPrint, FaTrash, FaCog,
  FaCalendarDay, FaHistory, FaCalendarWeek, FaLayerGroup, FaSlidersH, FaSun, FaMoon, FaBookmark,
} from 'react-icons/fa';
import { useAuth } from '../../contexts/AuthContext';
import useTablaAprobacion from '../../hooks/useTablaAprobacion';
import SocketConnectionBadge from '../common/SocketConnectionBadge';
import { getComandaDisplayLabel, getCantidadComandas, getInfoTicketMismaComanda, getComandasNumbersFromTicket, getComandaIdsFromTicket } from '../../utils/ticketComandaDisplay';
import PlatoTicketItem from '../common/PlatoTicketItem';
import TicketSortBar from '../common/TicketSortBar';
import TicketsAprobacionTable from '../common/TicketsAprobacionTable';
import TicketsMozosPendientesGrid from '../common/TicketsMozosPendientesGrid';
import TicketsTablaConfigModal from '../common/TicketsTablaConfigModal';
import { sortTickets, filterTicketsByMozo, getMozosFromTickets, sortTicketsPendientesPrimero, groupTicketsComoComandasHtml, ticketParaDetalleGrupo, fechaCreacionComandaDeTicket } from '../../utils/ticketSort';
import BadgeNombreMozo, { BadgesMozoDeTickets, NombreClienteResalte } from '../common/BadgeNombreMozo';
import { nombresClienteDeTicket, nombresClienteDeTickets } from '../../utils/ticketAprobacionUi';
import { indexarCobroPorCantidad, idsOcultosCobro } from '../../utils/cobroPorCantidadVista';
import TotalCuentaCobro from '../common/TotalCuentaCobro';
import DesgloseAdelantoTicket from '../common/DesgloseAdelantoTicket';
import { desgloseAdelantoReserva, etiquetaBotonCobroTicket, ticketCuentaComoPendiente, ticketCuentaComoCobrado, ticketReservaSaldoPendiente } from '../../utils/desgloseAdelantoReserva';
import { useConfiguracionCocina } from '../../hooks/useConfiguracionCocina';
import {
  formatCurrency, formatTime, formatDate, labelPagoTicket, tipoBadge, etiquetaMesaTicket,
  getFechaOperativa, loadModoVistaTickets, saveModoVistaTickets,
  loadTicketsTablaPrefs, saveTicketsTablaPrefs,
  nombreClienteTicket, dniClienteTicket,
  ticketPuedeAprobarse, ticketPuedeForzarPago, ticketsForzablesDeGrupo, ticketEsAltaSinPago,
  rangoFechasDePeriodo, matchFechaRangoTicket, etiquetaPeriodoTickets,
  nextTurnosCierreState, PRESETS_PERIODO_TICKETS,
  estadoEntregaComandaTicket,
  estadoVisibleTicket,
  estadoVisibleTickets,
  ticketTieneExtraLlevar,
  rangoConsultaDesglose,
  ticketEsParaLlevar,
  ticketEsReserva,
  ticketReservaAnulada,
} from '../../utils/ticketAprobacionUi';
import { estiloCuerpoParaLlevarTickets, estiloCuerpoSegunReserva, estilosTextoTicketsTabla } from '../../utils/estiloTicketsTabla';
import { platosTicketVisibles, resumenKpisTickets, totalesVistaTicket } from '../../utils/ticketTotales';
import {
  resolverAperturaCobro,
  sincronizarModalCobroVivo,
  ticketEsCobrableEnModal,
  MENSAJE_SIN_MONTO_COBRO,
} from '../../utils/resolverTicketCobro';
import BotonVerEntregaPlatos from '../common/ModalPlatosEntrega';
import CobroFacturacionModal from '../common/CobroFacturacionModal';
import { emitirComprobanteTicket, idsTicketsCobro } from '../../utils/facturacionCobro';
import { apiGet, apiPost, apiPut } from '../../config/apiClient';
import { imprimirDatosTicketKds } from '../../utils/imprimirTicketCocinaKds';
import BotonCandadoCocina from '../common/BotonCandadoCocina';
import { letraRevisionTicket } from '../../utils/comandaPrint/ticketCocinaHtml';

// Cuenta cuántos tickets pendientes hay por mesa (para avisar a cocina que aún faltan)
const countTicketsPendientesByMesa = (items) => {
  const map = new Map();
  for (const t of items) {
    if (t.estado !== 'pendiente_aprobacion') continue;
    const key = String(t.mesa?._id || t.mesa || '');
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
};

function textoMesaDeTicket(t) {
  return etiquetaMesaTicket(t).toLowerCase();
}

function letreroNumerosTicket(t) {
  const nums = getComandasNumbersFromTicket(t).map(String);
  const partes = (t?.comandas || []).map((c) => {
    const n = c?.numeroComandaDia ?? c?.numComanda ?? c?.comandaNumber;
    if (n == null || n === '') return '';
    return `${n}${letraRevisionTicket(c?.revisionTicket)}`;
  }).filter(Boolean);
  return `${getComandaDisplayLabel(t)} ${partes.join(' ')} ${nums.join(' ')}`.toLowerCase();
}

function ticketPasaFiltroDetalle(t, filtro) {
  const numQ = String(filtro?.numero || '').trim().toLowerCase();
  const mesaQ = String(filtro?.mesa || '').trim().toLowerCase();
  if (!numQ && !mesaQ) return true;
  if (numQ) {
    const tokens = numQ.split(/[\s,+]+/).map((s) => s.replace(/#/g, '')).filter(Boolean);
    const letrero = letreroNumerosTicket(t);
    const nums = getComandasNumbersFromTicket(t).map(String);
    const ok = tokens.every((tok) => {
      const m = tok.match(/^(\d+)([a-z]+)?$/);
      if (!m) return letrero.includes(tok);
      if (!nums.includes(m[1]) && !letrero.includes(m[1])) return false;
      if (m[2] && !letrero.includes(`${m[1]}${m[2]}`)) return false;
      return true;
    });
    if (!ok) return false;
  }
  if (mesaQ) {
    const mesa = textoMesaDeTicket(t).toLowerCase();
    const q = mesaQ.replace(/^mesa\s+/, '').replace(/^m(?=\d)/, '');
    if (q.includes('sin') || q.includes('llevar')) {
      if (!t?.sinMesa) return false;
    } else if (!mesa.includes(q)) return false;
  }
  return true;
}

function opcionesComandasTicketCocina(tickets) {
  const seen = new Map();
  for (const t of tickets || []) {
    const nums = getComandasNumbersFromTicket(t);
    const ids = getComandaIdsFromTicket(t);
    const mesa = t.numMesa ?? t.mesa?.nummesa ?? '';
    const mozo = t.nombreMozo || t.mozoNombre || t.mozo?.name || '';
    const docs = Array.isArray(t.comandas) ? t.comandas : [];
    if (nums.length) {
      nums.forEach((n) => {
        const key = `n:${n}`;
        if (seen.has(key)) return;
        const doc = docs.find((c) => Number(c?.numeroComandaDia ?? c?.comandaNumber) === n);
        const rawId = doc?._id || doc?.id || ids[0] || null;
        const rev = Number(doc?.revisionTicket) || 0;
        seen.set(key, {
          key,
          ticket: t,
          numero: n,
          comandaId: rawId ? String(rawId) : null,
          revisionTicket: rev,
          mesa,
          mozo,
          label: `#${n}${letraRevisionTicket(rev)}`,
        });
      });
      continue;
    }
    ids.forEach((id) => {
      const key = `id:${id}`;
      if (seen.has(key)) return;
      seen.set(key, {
        key,
        ticket: t,
        numero: null,
        comandaId: id,
        revisionTicket: 0,
        mesa,
        mozo,
        label: getComandaDisplayLabel(t) || 'Comanda',
      });
    });
  }
  return [...seen.values()].sort((a, b) => Number(a.numero || 0) - Number(b.numero || 0));
}

function opcionImpresionComanda(c, key) {
  const n = c.numero != null && c.numero !== '' ? Number(c.numero) : null;
  const rev = Number(c.revisionTicket) || 0;
  const id = String(c._id);
  return {
    key,
    ticket: { comandaId: id },
    numero: Number.isFinite(n) ? n : null,
    comandaId: id,
    revisionTicket: rev,
    mesa: c.mesa,
    mozo: c.mozo,
    anulada: c.eliminada === true,
    label: Number.isFinite(n) ? `#${n}${letraRevisionTicket(rev)}` : 'Comanda',
  };
}

function FilaComandaImpresion({ o, imprimiendo, claseFila, claseMeta, onImprimir, onImprimirLetra, mostrarHistorial = true }) {
  const [abierto, setAbierto] = useState(false);
  const [letras, setLetras] = useState(null);
  const [cargando, setCargando] = useState(false);

  const toggle = async (e) => {
    e.stopPropagation();
    if (abierto) {
      setAbierto(false);
      return;
    }
    setAbierto(true);
    if (letras || !o.comandaId) return;
    setCargando(true);
    try {
      const data = await apiGet(`/api/comanda/${o.comandaId}/historial-letras`);
      setLetras(Array.isArray(data?.letras) ? data.letras : []);
    } catch {
      setLetras([]);
    } finally {
      setCargando(false);
    }
  };

  const items = letras == null
    ? []
    : (letras.length ? letras : [{ letrero: o.label, sinFoto: true }]);

  return (
    <div>
      <div className={`w-full rounded-lg text-white text-sm flex items-stretch ${claseFila}`}>
        <button
          type="button"
          disabled={imprimiendo}
          onClick={() => onImprimir(o)}
          className="flex-1 min-w-0 text-left px-3 py-2.5 flex items-center justify-between gap-2 disabled:opacity-50"
        >
          <span className="font-bold tabular-nums">{o.label}{o.anulada ? ' · anulada' : ''}</span>
          <span className={`text-xs truncate ${claseMeta}`}>
            Mesa {o.mesa || '—'} · {o.mozo || '—'}
          </span>
        </button>
        {mostrarHistorial && (
        <button
          type="button"
          disabled={imprimiendo || !o.comandaId}
          onClick={toggle}
          title="Historial de letras"
          className="shrink-0 w-10 my-1 mr-1 rounded-lg bg-black/30 text-white font-bold text-lg leading-none disabled:opacity-40"
        >
          {abierto ? '−' : '+'}
        </button>
        )}
      </div>
      {mostrarHistorial && abierto && (
        <div className="ml-3 mb-1 mt-1 space-y-1">
          {cargando && <p className="text-xs text-gray-400 px-2 py-1">Cargando letras…</p>}
          {!cargando && items.map((letra) => (
            <button
              key={`${o.key}-${letra.letrero}`}
              type="button"
              disabled={imprimiendo}
              onClick={() => (letra.sinFoto || !letra.datos ? onImprimir(o) : onImprimirLetra(letra))}
              className="w-full text-left px-3 py-1.5 rounded-lg bg-black/25 hover:bg-black/40 text-white text-xs font-bold tabular-nums disabled:opacity-50"
            >
              {letra.letrero}{letra.tipo === 'eliminados' ? ' · eliminados' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function unirOpcionesImpresion(base, comandas) {
  const seen = new Map((base || []).map((o) => [o.key, o]));
  for (const c of comandas || []) {
    if (!c?._id) continue;
    const anulada = c.eliminada === true;
    const n = c.numero != null && c.numero !== '' ? Number(c.numero) : null;
    const keyNum = Number.isFinite(n) ? `n:${n}` : `id:${c._id}`;
    if (anulada) {
      const previa = seen.get(keyNum);
      if (previa && String(previa.comandaId) === String(c._id)) {
        previa.anulada = true;
        continue;
      }
      const key = `anulada:${c._id}`;
      if (!seen.has(key)) seen.set(key, opcionImpresionComanda(c, key));
      continue;
    }
    if (seen.has(keyNum)) continue;
    seen.set(keyNum, opcionImpresionComanda(c, keyNum));
  }
  return [...seen.values()].sort((a, b) => Number(a.numero || 0) - Number(b.numero || 0));
}

function VistaModoToggle({ modo, onChange }) {
  const opts = [
    { id: 'basico', label: 'Básico' },
    { id: 'avanzado', label: 'Avanzado' },
    { id: 'mozos', label: 'Mozos pendientes' },
  ];
  return (
    <div className="flex items-center gap-1 bg-[#0B0F17] rounded-xl p-1 border border-slate-800">
      {opts.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap
            ${modo === o.id ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function KpiChip({ label, value, valueClass, ocultable = false, visible = true, onToggle }) {
  const mostrar = !ocultable || visible;
  return (
    <button
      type="button"
      disabled={!ocultable}
      onClick={ocultable ? onToggle : undefined}
      className={`bg-[#0B0F17] border border-slate-800 rounded-lg px-3 py-1.5 min-w-[7.2rem] text-left ${
        ocultable ? 'cursor-pointer hover:border-amber-400/40' : 'cursor-default'
      }`}
      title={ocultable ? (mostrar ? 'Ocultar montos' : 'Mostrar montos') : undefined}
      aria-pressed={ocultable ? mostrar : undefined}
    >
      <p className="text-[11px] text-slate-400 leading-tight">{label}</p>
      <p className={`text-sm font-mono font-bold tabular-nums leading-tight ${mostrar ? valueClass : 'text-slate-600 tracking-widest'}`}>
        {mostrar ? value : '####'}
      </p>
    </button>
  );
}

export default function TicketsPpaPage({ onGoToMenu }) {
  const { user } = useAuth();
  const puedeGestionarTickets = user?.rol === 'admin' || user?.rol === 'supervisor' || user?.rol === 'cajero';
  const { cobroPorCantidad, ticketsBajaPlatoLetras } = useConfiguracionCocina();
  const hoyOp = getFechaOperativa();
  const [filtroPeriodo, setFiltroPeriodo] = useState('hoy');
  const [fechaDesde, setFechaDesde] = useState(hoyOp);
  const [fechaHasta, setFechaHasta] = useState(hoyOp);
  const [showTurnoDiaNoche, setShowTurnoDiaNoche] = useState(false);
  const [primerCierreHoyAt, setPrimerCierreHoyAt] = useState(null);
  const [turnosMeta, setTurnosMeta] = useState({
    turnosLimaYMD: hoyOp,
    _turnosAutoNocheHecho: false,
  });
  const { items, loading, error, fetchItems, aprobarItem, reportarItem, rechazarItem, quitarDuplicadoItem, forzarPagoItem, forzarPagoGrupo, anotarComprobante, imprimirComanda, connectionStatus, authError } = useTablaAprobacion({
    fechaDesde,
    fechaHasta,
    incluirHistorial: true,
  });
  const [filtro, setFiltro] = useState('pendientes'); // pendientes, todos, aprobados, reportados
  const [kpisVisibles, setKpisVisibles] = useState(false);
  const [aprobarLoading, setAprobarLoading] = useState({});
  const [reportarLoading, setReportarLoading] = useState({});
  const [rechazarLoading, setRechazarLoading] = useState({});
  const [reportarMotivo, setReportarMotivo] = useState({});
  const [showReportarModal, setShowReportarModal] = useState(null);
  const [showRechazarModal, setShowRechazarModal] = useState(null);
  const [modoVista, setModoVista] = useState(loadModoVistaTickets);
  const [gruposAbiertosBasico, setGruposAbiertosBasico] = useState(() => new Set());
  const [tablaPrefs, setTablaPrefs] = useState(loadTicketsTablaPrefs);
  const estilosTxtTabla = useMemo(() => estilosTextoTicketsTabla(tablaPrefs), [tablaPrefs]);
  const letraFiltro = Math.min(22, Math.max(12, Number(tablaPrefs.filtroTamano) || 14));
  const [showTablaConfig, setShowTablaConfig] = useState(false);
  const [showModalTicketCocina, setShowModalTicketCocina] = useState(false);
  const [showModalTicketCaja, setShowModalTicketCaja] = useState(false);
  const [busquedaCaja, setBusquedaCaja] = useState('');
  const [comandasPeriodo, setComandasPeriodo] = useState([]);
  const [pagoPartesFila, setPagoPartesFila] = useState(null);
  const [pagoPartesModo, setPagoPartesModo] = useState('monto');
  const [pagoPartesMonto, setPagoPartesMonto] = useState('');
  const [pagoPartesIds, setPagoPartesIds] = useState([]);
  const [pagoPartesPlatos, setPagoPartesPlatos] = useState([]);
  const [pagoPartesMetodo, setPagoPartesMetodo] = useState('efectivo');
  const [pagoPartesEnviando, setPagoPartesEnviando] = useState(false);
  const [partesCuenta, setPartesCuenta] = useState([]);
  const [busquedaTicketCocina, setBusquedaTicketCocina] = useState('');
  const [imprimiendoTicketCocina, setImprimiendoTicketCocina] = useState(false);
  const [sortBy, setSortBy] = useState('fecha');
  const [sortDir, setSortDir] = useState('desc');
  const [filtroMozo, setFiltroMozo] = useState(null);
  const [filtroDetalle, setFiltroDetalle] = useState({ numero: '', mesa: '' });
  const [filtroDetalleDraft, setFiltroDetalleDraft] = useState({ numero: '', mesa: '' });
  const [showFiltroDetalle, setShowFiltroDetalle] = useState(false);
  const [forzarPagoLoading, setForzarPagoLoading] = useState({});
  const [cobroModal, setCobroModal] = useState(null);
  const emitidoCobroRef = useRef(null);
  const [modoEliminar, setModoEliminar] = useState(false);
  const [idsEliminar, setIdsEliminar] = useState([]);
  const [motivoEliminarLote, setMotivoEliminarLote] = useState('Ticket duplicado');
  const [showEliminarLoteModal, setShowEliminarLoteModal] = useState(false);
  const [eliminandoLote, setEliminandoLote] = useState(false);
  const [kpisCierre, setKpisCierre] = useState(null);
  const filtroPeriodoRef = useRef(filtroPeriodo);
  const turnosMetaRef = useRef(turnosMeta);
  filtroPeriodoRef.current = filtroPeriodo;
  turnosMetaRef.current = turnosMeta;

  const aplicarTurnos = (data) => {
    const next = nextTurnosCierreState(
      {
        filtroPeriodo: filtroPeriodoRef.current,
        turnosLimaYMD: turnosMetaRef.current.turnosLimaYMD,
        _turnosAutoNocheHecho: turnosMetaRef.current._turnosAutoNocheHecho,
        _periodoActivoVisto: turnosMetaRef.current._periodoActivoVisto,
      },
      data
    );
    setShowTurnoDiaNoche(next.showTurnoDiaNoche);
    setPrimerCierreHoyAt(next.primerCierreHoyAt);
    setTurnosMeta({
      turnosLimaYMD: next.turnosLimaYMD,
      _turnosAutoNocheHecho: next._turnosAutoNocheHecho,
      _periodoActivoVisto: next._periodoActivoVisto,
      segmentos: next.segmentos || [],
    });
    if (next.filtroPeriodo !== filtroPeriodoRef.current) {
      setFiltroPeriodo(next.filtroPeriodo);
      const r = rangoFechasDePeriodo(next.filtroPeriodo, fechaDesde, fechaHasta);
      setFechaDesde(r.desde);
      setFechaHasta(r.hasta);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const data = await apiGet('/api/aprobacion/turnos-dia');
        if (!cancelled) aplicarTurnos(data);
      } catch (_) { /* sin cierre de caja */ }
    };
    refresh();
    const id = setInterval(refresh, 45000);
    const onVis = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
    // Solo al montar: aplicarTurnos lee el periodo actual al responder.
  }, []);

  useEffect(() => {
    let cancelled = false;
    const rango = rangoConsultaDesglose(filtroPeriodo, {
      primerCierreHoyAt,
      fechaDesde,
      fechaHasta,
    });
    apiGet('/api/aprobacion/desglose-ventas', {
      fechaInicio: rango.fechaInicio,
      fechaFin: rango.fechaFin,
    }).then((data) => {
      if (cancelled || !data?.success) return;
      setKpisCierre({
        totalVentas: Number(data.totalVentas) || 0,
        pendiente: Number(data.ventasPendientes) || 0,
        aprobados: Number(data.ventasAprobadas) || 0,
      });
    }).catch(() => {
      if (!cancelled) setKpisCierre(null);
    });
    return () => { cancelled = true; };
  }, [filtroPeriodo, primerCierreHoyAt, fechaDesde, fechaHasta, items]);

  const setPeriodo = (id) => {
    setFiltroPeriodo(id);
    const r = rangoFechasDePeriodo(id, fechaDesde, fechaHasta);
    setFechaDesde(r.desde);
    setFechaHasta(r.hasta);
  };

  const handleModoVista = (modo) => {
    setModoVista(modo);
    saveModoVistaTickets(modo);
  };

  const handleTablaPrefs = (patch) => {
    setTablaPrefs((prev) => saveTicketsTablaPrefs({ ...prev, ...patch }));
  };

  const handleReportar = async (ticketId) => {
    const motivo = (reportarMotivo[ticketId] || '').trim();
    if (motivo.length < 3) {
      alert('El motivo es obligatorio y debe tener al menos 3 caracteres.');
      return;
    }
    setReportarLoading(prev => ({ ...prev, [ticketId]: true }));
    try {
      await reportarItem(ticketId, motivo, user?._id || user?.id, user?.name || 'Cocina');
      setShowReportarModal(null);
    } catch (err) {
      alert('Error al reportar: ' + (err.userMessage || err.message));
    } finally {
      setReportarLoading(prev => ({ ...prev, [ticketId]: false }));
    }
  };

  const handleRechazar = async (ticketId) => {
    const motivo = (rechazarLoading[ticketId + '_motivo'] || '').trim();
    if (motivo.length < 3) {
      alert('El motivo es obligatorio y debe tener al menos 3 caracteres.');
      return;
    }
    setRechazarLoading(prev => ({ ...prev, [ticketId]: true }));
    try {
      await rechazarItem(ticketId, motivo, user?._id || user?.id, user?.name || 'Cocina');
      setShowRechazarModal(null);
    } catch (err) {
      alert('Error al rechazar: ' + (err.userMessage || err.message));
    } finally {
      setRechazarLoading(prev => ({ ...prev, [ticketId]: false }));
    }
  };

  const toggleSeleccionTickets = (ticketOrList) => {
    const list = Array.isArray(ticketOrList) ? ticketOrList : [ticketOrList];
    const ids = list.map((t) => String(t?._id || t || '')).filter(Boolean);
    if (!ids.length) return;
    setIdsEliminar((prev) => {
      const set = new Set(prev.map(String));
      const allOn = ids.every((id) => set.has(id));
      if (allOn) ids.forEach((id) => set.delete(id));
      else ids.forEach((id) => set.add(id));
      return [...set];
    });
  };

  const salirModoEliminar = () => {
    setModoEliminar(false);
    setIdsEliminar([]);
    setShowEliminarLoteModal(false);
  };

  const handleEliminarSeleccionados = async () => {
    const motivo = (motivoEliminarLote || '').trim();
    if (motivo.length < 3) {
      alert('El motivo es obligatorio y debe tener al menos 3 caracteres.');
      return;
    }
    if (!idsEliminar.length) return;
    setEliminandoLote(true);
    const errores = [];
    for (const id of idsEliminar) {
      const ticket = items.find((t) => String(t._id) === String(id)) || { _id: id };
      try {
        await quitarDuplicadoItem(ticket, motivo, user?._id || user?.id, user?.name || 'Cocina');
      } catch (err) {
        errores.push(`#${ticket.ticketNumber || id}: ${err.userMessage || err.message}`);
      }
    }
    setEliminandoLote(false);
    salirModoEliminar();
    setMotivoEliminarLote('Ticket duplicado');
    if (errores.length) {
      alert('Algunos tickets no se pudieron quitar:\n' + errores.join('\n'));
    }
  };

  const handleImprimir = async (ticket) => {
    try {
      await imprimirComanda(ticket);
    } catch (err) {
      alert('Error al imprimir comanda: ' + (err.userMessage || err.message));
    }
  };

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

  const abrirForzarPago = (ticket) => abrirCobro(ticket, 'forzar');

  const abrirCobroPendienteReserva = (ticket) => {
    const ids = new Set(
      (Array.isArray(ticket?.comandas) ? ticket.comandas : [])
        .map((c) => String(c?._id || c || ''))
        .filter(Boolean)
    );
    if (ticket?.comandaId) ids.add(String(ticket.comandaId));
    const pendiente = (items || []).find((t) => {
      if (!t || String(t._id) === String(ticket._id)) return false;
      if (t.estado !== 'pendiente_aprobacion') return false;
      if (!ticketPuedeAprobarse(t)) return false;
      const otros = (Array.isArray(t.comandas) ? t.comandas : []).map((c) => String(c?._id || c || ''));
      if (t.comandaId) otros.push(String(t.comandaId));
      return otros.some((id) => ids.has(id));
    });
    if (pendiente) {
      abrirCobro(pendiente);
      return;
    }
    setCobroModal({ ticket: { ...ticket, _cobrarSaldoReserva: true }, mode: 'cobrar' });
  };

  const handleConfirmCobro = async (payload) => {
    const ticket = cobroModal?.ticket;
    if (!ticket) return;
    if (!ticketEsCobrableEnModal(ticket)) {
      alert(MENSAJE_SIN_MONTO_COBRO);
      setCobroModal(null);
      return;
    }
    const ids = idsTicketsCobro(ticket);
    const loadingIds = ids.length ? ids : [ticket._id];
    const marcarCarga = (on) => {
      if (payload.mode === 'forzar') {
        setForzarPagoLoading((prev) => {
          const next = { ...prev };
          loadingIds.forEach((id) => { next[id] = on; });
          return next;
        });
      } else {
        setAprobarLoading((prev) => {
          const next = { ...prev };
          loadingIds.forEach((id) => { next[id] = on; });
          return next;
        });
      }
    };
    marcarCarga(true);
    const cajero = user?.name || 'Cocina';
    const usuarioId = user?._id || user?.id;
    try {
      let marca = emitidoCobroRef.current;
      if (!marca && payload.sincronizarFacturacion && payload.tipoComprobante !== 'ninguno') {
        marca = await emitirComprobanteTicket(ticket, payload, cajero, payload.pinSupervisor, payload.totalFiscal);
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
          if (ids.length > 1) await forzarPagoGrupo(ids, pago, usuarioId, cajero);
          else await forzarPagoItem(ticket._id, pago, usuarioId, cajero);
        } else if (ticket._cobrarSaldoReserva || ticketReservaSaldoPendiente(ticket)) {
          await apiPut(`/api/pago-adelantado/${ticket._id}/cobrar-saldo`, {
            metodoPago: pago.metodoPago,
            montoRecibido: pago.montoRecibido,
            vuelto: pago.vuelto,
            usuarioId,
            usuarioNombre: cajero,
          });
          await fetchItems();
        } else {
          const ticketTipo = (ticket.tipo === 'pago_adelantado' || ticket.tipo === 'ADELANTADO') ? 'ADELANTADO' : 'COMANDA';
          await aprobarItem(ticket._id, ticketTipo, usuarioId, cajero);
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
      marcarCarga(false);
    }
  };

  const turnosSegmentos = turnosMeta.segmentos || [];
  const itemsEnPeriodo = useMemo(() => items.filter((t) => matchFechaRangoTicket(t.createdAt, {
    periodo: filtroPeriodo,
    primerCierreHoyAt,
    desde: fechaDesde,
    hasta: fechaHasta,
    segmentos: turnosSegmentos,
  })), [items, filtroPeriodo, primerCierreHoyAt, fechaDesde, fechaHasta, turnosSegmentos]);

  const kpisPeriodo = useMemo(() => resumenKpisTickets(itemsEnPeriodo), [itemsEnPeriodo]);
  const kpisHeader = kpisCierre || {
    totalVentas: kpisPeriodo.totalVenta,
    pendiente: kpisPeriodo.pendiente,
    aprobados: kpisPeriodo.aprobados,
  };

  const itemsPorEstado = useMemo(() => {
    if (filtro === 'reservas') return itemsEnPeriodo.filter(ticketEsReserva);
    const vigentes = itemsEnPeriodo.filter((t) => !ticketReservaAnulada(t));
    if (filtro === 'pendientes') return vigentes.filter(ticketCuentaComoPendiente);
    if (filtro === 'aprobados') return vigentes.filter(ticketCuentaComoCobrado);
    if (filtro === 'reportados') return vigentes.filter(t => t.estado === 'reportado');
    if (filtro === 'comandas') return vigentes.filter(t => t.tipo === 'comanda_completa');
    if (filtro === 'adelantados') return vigentes.filter(t => t.tipo === 'pago_adelantado');
    if (filtro === 'parciales') return vigentes.filter(t => t.tipo === 'pago_parcial');
    return vigentes;
  }, [itemsEnPeriodo, filtro]);

  const mozosDisponibles = useMemo(
    () => getMozosFromTickets(itemsPorEstado),
    [itemsPorEstado]
  );

  const vistaCobroPeriodo = useMemo(
    () => (cobroPorCantidad ? indexarCobroPorCantidad(itemsEnPeriodo) : new Map()),
    [cobroPorCantidad, itemsEnPeriodo]
  );

  const itemsFiltrados = useMemo(() => {
    const porMozo = filterTicketsByMozo(itemsPorEstado, filtroMozo);
    const porDetalle = porMozo.filter((t) => ticketPasaFiltroDetalle(t, filtroDetalle));
    const ocultos = cobroPorCantidad ? idsOcultosCobro(vistaCobroPeriodo, porDetalle) : new Set();
    const visibles = ocultos.size ? porDetalle.filter((t) => !ocultos.has(String(t._id))) : porDetalle;
    if (filtro === 'todos' && sortBy !== 'fecha') {
      return sortTicketsPendientesPrimero(visibles, sortBy, sortDir);
    }
    return sortTickets(visibles, sortBy, sortDir);
  }, [itemsPorEstado, filtroMozo, filtroDetalle, sortBy, sortDir, filtro, cobroPorCantidad, vistaCobroPeriodo]);

  const filasBasico = useMemo(
    () => groupTicketsComoComandasHtml(itemsFiltrados, { sortBy, sortDir }),
    [itemsFiltrados, sortBy, sortDir],
  );

  const opcionesTicketCocina = useMemo(
    () => unirOpcionesImpresion(opcionesComandasTicketCocina(itemsEnPeriodo), comandasPeriodo),
    [itemsEnPeriodo, comandasPeriodo],
  );

  const opcionesTicketCocinaFiltradas = useMemo(() => {
    const q = busquedaTicketCocina.trim().toLowerCase();
    if (!q) return opcionesTicketCocina;
    return opcionesTicketCocina.filter((o) =>
      `${o.label} ${o.mesa} ${o.mozo}`.toLowerCase().includes(q)
    );
  }, [opcionesTicketCocina, busquedaTicketCocina]);

  const cargarComandasPeriodo = async () => {
    try {
      const data = await apiGet('/api/aprobacion/comandas-imprimibles', {
        desde: fechaDesde,
        hasta: fechaHasta,
      });
      const lista = Array.isArray(data?.comandas) ? data.comandas : [];
      const delPeriodo = lista.filter((c) => matchFechaRangoTicket(c.createdAt, {
        periodo: filtroPeriodo,
        primerCierreHoyAt,
        desde: fechaDesde,
        hasta: fechaHasta,
        segmentos: turnosSegmentos,
      }));
      setComandasPeriodo(delPeriodo);
      return delPeriodo;
    } catch {
      return comandasPeriodo;
    }
  };

  const abrirSelectorTicketCocina = async () => {
    const extra = await cargarComandasPeriodo();
    const lista = unirOpcionesImpresion(opcionesComandasTicketCocina(itemsEnPeriodo), extra);
    if (!lista.length) {
      alert('No hay comandas en este período para imprimir.');
      return;
    }
    setBusquedaTicketCocina('');
    setShowModalTicketCocina(true);
  };

  const abrirSelectorTicketCaja = async () => {
    const extra = await cargarComandasPeriodo();
    const lista = unirOpcionesImpresion(opcionesComandasTicketCocina(itemsEnPeriodo), extra);
    if (!lista.length) {
      alert('No hay comandas en este período para imprimir.');
      return;
    }
    setBusquedaCaja('');
    setShowModalTicketCaja(true);
  };

  const ticketParaImprimir = (opcion) => (
    opcion?.ticket?._id ? opcion.ticket : { comandaId: opcion?.comandaId }
  );

  const imprimirTicketCaja = async (opcion) => {
    if (!opcion?.ticket?._id && !opcion?.comandaId) return;
    try {
      await imprimirComanda(ticketParaImprimir(opcion), {
        ticketCaja: true,
        filtrarComandaNumero: opcion.numero,
        filtrarComandaId: opcion.comandaId,
        revisionTicket: opcion.revisionTicket,
      });
      setShowModalTicketCaja(false);
    } catch (err) {
      alert('Error al imprimir ticket de caja: ' + (err.userMessage || err.message));
    }
  };

  const imprimirLetraCaja = async (letra) => {
    if (!letra?.datos) return;
    try {
      await imprimirDatosTicketKds(letra.datos, { cocina: false, caja: true });
      setShowModalTicketCaja(false);
    } catch (err) {
      alert('Error al imprimir ticket de caja: ' + (err.userMessage || err.message));
    }
  };

  const comandasDeFila = (fila) => {
    const map = new Map();
    (fila?.tickets || []).forEach((t) => {
      const ids = getComandaIdsFromTicket(t);
      const nums = getComandasNumbersFromTicket(t);
      ids.forEach((id, i) => {
        if (!map.has(String(id))) {
          map.set(String(id), { id: String(id), numero: nums[i] || nums[0] || id });
        }
      });
      if (!ids.length && t._id) map.set(String(t._id), { id: String(t._id), numero: nums[0] || t.ticketNumber });
    });
    return [...map.values()];
  };

  const platosDeFila = (fila, ids) => {
    const set = new Set(ids.map(String));
    const out = [];
    (fila?.tickets || []).forEach((t) => {
      (t.platos || []).forEach((p) => {
        const cid = String(p.comandaId || '');
        if (cid && !set.has(cid)) return;
        if (!p.platoLineaId) return;
        out.push(p);
      });
    });
    return out;
  };

  const platosCuentaPartes = () => (
    pagoPartesFila ? platosDeFila(pagoPartesFila, pagoPartesIds).filter((p) => p.platoLineaId) : []
  );
  const saldoCuentaPartes = () => {
    if (!pagoPartesFila || !pagoPartesIds.length) return 0;
    const ids = new Set(pagoPartesIds.map(String));
    const porComanda = new Map();
    let ok = false;
    (pagoPartesFila.tickets || []).forEach((t) => {
      (t.comandas || []).forEach((c) => {
        if (!c || typeof c !== 'object') return;
        const id = String(c._id || c.id || '');
        if (id && !ids.has(id)) return;
        const n = Number(c.pendienteCobro);
        if (!Number.isFinite(n)) return;
        ok = true;
        const key = id || String(c.numeroComandaDia || c.comandaNumber || porComanda.size);
        porComanda.set(key, Math.max(porComanda.get(key) || 0, Math.max(0, n)));
      });
    });
    if (ok) {
      let sum = 0;
      porComanda.forEach((v) => { sum += v; });
      return Number(sum.toFixed(2));
    }
    return Number(platosCuentaPartes().filter((p) => String(p.estado || '').toLowerCase() !== 'pagado').reduce((s, p) => s + (Number(p.subtotal) || 0), 0).toFixed(2));
  };
  const nuevaParteCuenta = (extra = {}) => ({
    id: `${Date.now()}-${Math.random()}`,
    nombre: '',
    metodoPago: 'efectivo',
    modo: 'monto',
    monto: '',
    platoLineaIds: [],
    ...extra,
  });
  const proponerPartesPorNombre = () => {
    const grupos = new Map();
    platosCuentaPartes().forEach((p) => {
      const nombre = String(p.clienteNombreLinea || '').trim();
      const key = nombre || 'sin-nombre';
      if (!grupos.has(key)) grupos.set(key, { nombre, ids: [] });
      grupos.get(key).ids.push(String(p.platoLineaId));
    });
    const partes = [...grupos.values()].filter((g) => g.nombre).map((g) => nuevaParteCuenta({
      nombre: g.nombre, modo: 'platos', platoLineaIds: g.ids,
    }));
    const sueltos = grupos.get('sin-nombre');
    if (sueltos?.ids?.length) {
      partes.push(nuevaParteCuenta({ modo: 'platos', platoLineaIds: sueltos.ids }));
    }
    setPartesCuenta(partes.length ? partes : [nuevaParteCuenta(), nuevaParteCuenta()]);
  };
  const repartirEnIguales = (n) => {
    const cant = Math.max(2, Math.min(12, Number(n) || 2));
    const cents = Math.round(saldoCuentaPartes() * 100);
    const base = Math.floor(cents / cant);
    const resto = cents - base * cant;
    setPartesCuenta(Array.from({ length: cant }, (_, i) => nuevaParteCuenta({
      modo: 'monto',
      monto: ((base + (i === cant - 1 ? resto : 0)) / 100).toFixed(2),
    })));
  };

  const abrirPagoEnPartes = (fila) => {
    const comandas = comandasDeFila(fila);
    const ids = comandas.map((c) => c.id);
    setPagoPartesFila(fila);
    setPagoPartesIds(ids);
    setPartesCuenta([nuevaParteCuenta(), nuevaParteCuenta()]);
  };

  const enviarPagoEnPartes = async () => {
    if (!pagoPartesIds.length) {
      alert('Marca las comandas de la mesa');
      return;
    }
    if (!partesCuenta.length) {
      alert('Agrega al menos una parte');
      return;
    }
    setPagoPartesEnviando(true);
    try {
      await apiPost('/api/aprobacion/pago-en-partes', {
        comandaIds: pagoPartesIds,
        partes: partesCuenta.map((p) => ({
          nombre: p.nombre,
          metodoPago: p.metodoPago,
          modo: p.modo,
          monto: Number(p.monto),
          platoLineaIds: p.platoLineaIds,
        })),
      });
      setPagoPartesFila(null);
      fetchItems();
    } catch (err) {
      alert(err?.response?.data?.message || err?.userMessage || err?.message || 'No se pudo crear el pago');
    } finally {
      setPagoPartesEnviando(false);
    }
  };

  const handleImprimirTicketCocina = async (opcion) => {
    if (!opcion?.ticket?._id && !opcion?.comandaId) return;
    setImprimiendoTicketCocina(true);
    try {
      await imprimirComanda(ticketParaImprimir(opcion), {
        ticketCocina: true,
        filtrarComandaNumero: opcion.numero,
        filtrarComandaId: opcion.comandaId,
        revisionTicket: opcion.revisionTicket,
      });
      setShowModalTicketCocina(false);
    } catch (err) {
      alert('Error al imprimir ticket de cocina: ' + (err.userMessage || err.message));
    } finally {
      setImprimiendoTicketCocina(false);
    }
  };

  const imprimirLetraCocina = async (letra) => {
    if (!letra?.datos) return;
    setImprimiendoTicketCocina(true);
    try {
      await imprimirDatosTicketKds(letra.datos, { cocina: true, caja: false });
      setShowModalTicketCocina(false);
    } catch (err) {
      alert('Error al imprimir ticket de cocina: ' + (err.userMessage || err.message));
    } finally {
      setImprimiendoTicketCocina(false);
    }
  };

  const handleSortChange = (field, dir) => {
    setSortBy(field);
    setSortDir(dir);
  };

  // Limpiar filtro de mozo si ya no hay tickets de ese mozo en la pestaña actual
  useEffect(() => {
    if (filtroMozo && !mozosDisponibles.some((m) => m.key === filtroMozo)) {
      setFiltroMozo(null);
    }
  }, [filtroMozo, mozosDisponibles]);

  // BUG_PAGOS_PARCIALES_APROBACION_COCINA (Fase 6): mapa de tickets pendientes por mesa
  const ticketsPendientesPorMesa = countTicketsPendientesByMesa(items);

  const renderTarjetaBasica = (ticket) => {
                const badge = tipoBadge(ticket.tipo);
                const isComanda = ticket.tipo === 'comanda_completa' || String(ticket.tipo || '').toUpperCase() === 'COMANDA';
                const isPagoParcial = ticket.tipo === 'pago_parcial';
                const comandaLabel = getComandaDisplayLabel(ticket);
                const cantidadComandasTicket = getCantidadComandas(ticket);
                // BUG_PAGOS_PARCIALES_APROBACION_COCINA (Fase 6): mostrar si quedan más tickets
                // pendientes de esta misma mesa para que cocina sepa que no debe liberar aún.
                const infoMismaComanda = getInfoTicketMismaComanda(ticket, items);
                const mesaId = String(ticket.mesa?._id || ticket.mesa || '');
                const ticketsPendientesMismaMesa = ticketsPendientesPorMesa.get(mesaId) || 0;
                const quedanMasTickets = ticketsPendientesMismaMesa > 1;
                const platosVis = platosTicketVisibles(ticket);
                const { bruto, neto, montoDesc } = totalesVistaTicket(ticket);
                const estadoComanda = estadoEntregaComandaTicket(ticket);
                const selEliminar = modoEliminar && idsEliminar.includes(String(ticket._id));
                const esReserva = ticketEsReserva(ticket);
                const esAnulada = ticketReservaAnulada(ticket);
                const esParaLlevar = !esReserva && ticketEsParaLlevar(ticket);
                const estiloCuerpoPL = estiloCuerpoSegunReserva({ anulada: esAnulada, reserva: esReserva })
                  || (esParaLlevar ? estiloCuerpoParaLlevarTickets(tablaPrefs) : undefined);
                const bordeSeccion = esParaLlevar ? 'border-white/25' : 'border-slate-800/80';
                return (
                  <motion.div
                    key={ticket._id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    onClick={() => { if (modoEliminar) toggleSeleccionTickets(ticket); }}
                    className={`bg-[#111827] flex flex-col ${tablaPrefs.aprovechador ? 'rounded-none shadow-none' : 'rounded-xl'} border overflow-hidden ${
                      selEliminar ? 'border-rose-500 ring-2 ring-rose-500/40' : esAnulada ? 'border-rose-500' : 'border-slate-800'
                    } ${modoEliminar ? 'cursor-pointer' : ''}`}
                  >
                    {/* Header del card */}
                    <div className={`px-3.5 py-3 border-b ${
                      esAnulada ? 'bg-rose-950/50 border-rose-400' : 'bg-[#0B101B] border-slate-800'
                    }`}>
                      <div className={`flex items-center justify-between ${tablaPrefs.aprovechador ? 'flex-nowrap gap-1' : ''}`}>
                        <span className={`text-yellow-300 text-sm font-mono font-bold flex items-center gap-2 ${tablaPrefs.aprovechador ? 'flex-shrink-0 whitespace-nowrap' : ''}`}>
                          {modoEliminar && (
                            <span className={`w-5 h-5 rounded border flex items-center justify-center text-[10px] font-bold ${
                              selEliminar ? 'bg-rose-600 border-rose-400 text-white' : 'border-gray-500 bg-gray-900'
                            }`}>{selEliminar ? '✓' : ''}</span>
                          )}
                          NC:{comandaLabel}
                        </span>
                        <div className={`flex items-center gap-2 ${tablaPrefs.aprovechador ? 'min-w-0 overflow-hidden' : 'flex-shrink-0'}`}>
                          {ticket.esPrueba && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-violet-600 text-white border border-violet-400">
                              PRUEBA
                            </span>
                          )}
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${badge.bg}`}>
                            {badge.label}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-extrabold tracking-wide ${estadoVisibleTicket(ticket, estadoComanda).bg}`}>
                            {estadoVisibleTicket(ticket, estadoComanda).label}
                          </span>
                        </div>
                      </div>
                      {cantidadComandasTicket > 1 && (
                        <div className="text-yellow-400/80 text-[11px] font-medium mt-0.5">
                          {cantidadComandasTicket} comandas agrupadas · {comandaLabel}
                        </div>
                      )}
                      <div className="flex items-center gap-3 mt-1">
                        <div className="flex items-center gap-1 text-gray-300 text-xs">
                          <FaUtensils className="text-gray-400" />
                          <span>{etiquetaMesaTicket(ticket)}</span>
                        </div>
                        <div className="flex items-center gap-1 text-gray-400 text-xs min-w-0">
                          <FaUser className="text-gray-500" />
                          <BadgeNombreMozo ticket={ticket} configVista={tablaPrefs} />
                          <NombreClienteResalte nombres={nombresClienteDeTicket(ticket)} />
                        </div>
                      </div>
                      <div className="mt-1">
                        <span className="inline-block bg-black text-white text-sm font-bold px-2 py-0.5 rounded">
                          {formatDate(fechaCreacionComandaDeTicket(ticket))} {formatTime(fechaCreacionComandaDeTicket(ticket))}
                        </span>
                        {ticket.observaciones && (
                          <span className="block text-gray-400 text-[10px] mt-0.5 truncate" title={ticket.observaciones}>
                            Obs: {ticket.observaciones}
                          </span>
                        )}
                      </div>
                      {/* BUG_PAGOS_PARCIALES_APROBACION_COCINA (Fase 6): aviso de tickets pendientes de la misma mesa */}
                      {infoMismaComanda && (
                        <div className="mt-1 px-2 py-1 bg-amber-600/25 border border-amber-500/40 rounded text-[10px] text-amber-200 font-medium">
                          {infoMismaComanda.indice != null
                            ? `Ticket ${infoMismaComanda.indice} de ${infoMismaComanda.total} de la misma comanda ${infoMismaComanda.comandaLabel}`
                            : `${infoMismaComanda.total} tickets de la misma comanda ${infoMismaComanda.comandaLabel} — apruebe cada envío por separado`}
                        </div>
                      )}
                      {isPagoParcial && !infoMismaComanda && (
                        <div className="mt-1 px-2 py-1 bg-amber-500/20 border border-amber-500/30 rounded text-[10px] text-amber-300">
                          Pago parcial — {platosVis.length} plato{platosVis.length !== 1 ? 's' : ''} en este envío
                        </div>
                      )}
                      {quedanMasTickets && ticket.estado === 'pendiente_aprobacion' && (
                        <div className="mt-1 px-2 py-1 bg-yellow-600/20 border border-yellow-500/30 rounded text-[10px] text-yellow-400">
                          Esta mesa tiene {ticketsPendientesMismaMesa} ticket{ticketsPendientesMismaMesa > 1 ? 's' : ''} pendiente{ticketsPendientesMismaMesa > 1 ? 's' : ''} — apruebe todos para liberar la mesa
                        </div>
                      )}
                    </div>

                    <div style={estiloCuerpoPL}>
                    {/* Platos */}
                    <div className={`p-3 max-h-48 overflow-y-auto border-b ${bordeSeccion}`}>
                      {platosVis.map((plato, i) => (
                        <PlatoTicketItem
                          key={plato.platoLineaId || plato._id || i}
                          plato={plato}
                          size="sm"
                          ocultarGuarniciones={tablaPrefs.ocultarGuarniciones}
                          estiloNombre={estilosTxtTabla.platos}
                          estiloMeta={estilosTxtTabla.platosMeta}
                        />
                      ))}
                    </div>

                    {/* Total & Pago */}
                    <div className={`p-3 border-b ${bordeSeccion}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <FaMoneyBill className="text-green-400" />
                          {desgloseAdelantoReserva(ticket).mostrar ? (
                            <span className="text-white font-bold">{formatCurrency(desgloseAdelantoReserva(ticket).pendiente)}</span>
                          ) : (
                            <TotalCuentaCobro vista={cobroPorCantidad ? (vistaCobroPeriodo.get(String(ticket._id)) || null) : null} neto={neto} montoDesc={montoDesc} />
                          )}
                        </div>
                        <div className="text-gray-500 text-xs flex items-center gap-2">
                          {ticket.voucherId && <span style={estilosTxtTabla.resto}>V: {ticket.voucherId}</span>}
                          <span className="uppercase" style={estilosTxtTabla.resto}>{ticket.moneda || 'Soles'}</span>
                          <span className={ticket.estado === 'pendiente_aprobacion' ? 'text-yellow-400 font-medium' : ''} style={ticket.estado === 'pendiente_aprobacion' ? undefined : estilosTxtTabla.resto}>
                            · {labelPagoTicket(ticket)}
                          </span>
                        </div>
                      </div>
                      {montoDesc > 0 && (
                        <div className="mt-1.5 space-y-0.5 text-xs">
                          <div className="flex justify-between text-gray-400" style={estilosTxtTabla.resto}>
                            <span>Subtotal</span>
                            <span>{formatCurrency(bruto)}</span>
                          </div>
                          <div className="text-red-400">
                            Descuento: -{formatCurrency(montoDesc)}
                            {ticket.descuentos?.[0]?.motivo ? ` · ${ticket.descuentos[0].motivo}` : ''}
                            {ticket.descuentos?.[0]?.porcentaje ? ` (${Number(ticket.descuentos[0].porcentaje)}%)` : ''}
                          </div>
                          <div className="flex justify-between text-white font-semibold" style={estilosTxtTabla.total}>
                            <span>TOTAL</span>
                            <span>{formatCurrency(neto)}</span>
                          </div>
                        </div>
                      )}
                      <DesgloseAdelantoTicket ticket={ticket} />
                      <div className="mt-2 flex justify-end" onClick={(e) => e.stopPropagation()}>
                        <BotonVerEntregaPlatos
                          tickets={[ticket]}
                          titulo={comandaLabel}
                          mesa={etiquetaMesaTicket(ticket)}
                        />
                      </div>
                      {(ticket.metodoPago === 'efectivo' || String(ticket.tipoPago || '').toLowerCase() === 'efectivo') &&
                        (ticket.montoRecibido != null || ticket.vuelto != null) && (
                        <div className="mt-2 flex items-center justify-between text-xs bg-gray-900/50 rounded px-2 py-1.5">
                          <span className="text-gray-400" style={estilosTxtTabla.resto}>
                            Recibido: <span className="text-gray-200 font-medium">{formatCurrency(ticket.montoRecibido)}</span>
                          </span>
                          <span className="text-green-400 font-bold">
                            Vuelto: {formatCurrency(ticket.vuelto)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Cliente */}
                    {(nombreClienteTicket(ticket) || dniClienteTicket(ticket)) && (
                      <div className={`px-3 py-1 border-b ${bordeSeccion} text-xs text-gray-400`} style={estilosTxtTabla.resto}>
                        <FaUser className="inline mr-1" />
                        {nombreClienteTicket(ticket) || 'Cliente'}
                        {dniClienteTicket(ticket) && (
                          <span className="ml-2" style={estilosTxtTabla.resto}>DNI: {dniClienteTicket(ticket)}</span>
                        )}
                      </div>
                    )}

                    {/* Acciones según estado del ticket */}
                    {(ticket.estado === 'pendiente_aprobacion' || ticketReservaSaldoPendiente(ticket)) && (
                      <div className="grid grid-cols-3" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleImprimir(ticket)}
                          className="min-h-[60px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 text-white text-[13px] font-extrabold leading-tight"
                        >
                          <FaPrint className="text-sm" />
                          Imprimir
                        </button>
                        {!puedeGestionarTickets && (
                          <span className="flex-1 text-center text-xs font-semibold text-gray-300 bg-gray-700/80 py-2 rounded-lg">
                            Solo lectura
                          </span>
                        )}
                        {puedeGestionarTickets && (ticketPuedeAprobarse(ticket) || ticketReservaSaldoPendiente(ticket)) && (
                        <button
                          onClick={() => (ticketReservaSaldoPendiente(ticket) ? abrirCobroPendienteReserva(ticket) : abrirCobro(ticket))}
                          disabled={aprobarLoading[ticket._id]}
                          className={`min-h-[60px] py-2.5 px-1 flex flex-col items-center justify-center gap-1
                            disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-[12px] font-extrabold leading-tight ${
                              etiquetaBotonCobroTicket(ticket).tono === 'adelanto'
                                ? 'bg-violet-600 hover:bg-violet-500'
                                : 'bg-emerald-600 hover:bg-emerald-500'
                            }`}
                        >
                          <FaCheck />
                          {aprobarLoading[ticket._id] ? 'Cobrando...' : etiquetaBotonCobroTicket(ticket).texto}
                        </button>
                        )}
                        {puedeGestionarTickets && ticketPuedeForzarPago(ticket) && !ticket.boucher && (
                        <button
                          onClick={() => abrirForzarPago(ticket)}
                          disabled={forzarPagoLoading[ticket._id]}
                          className="min-h-[60px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 bg-amber-600 hover:bg-amber-500
                            disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-[13px] font-extrabold leading-tight"
                        >
                          <FaMoneyBill className="text-xs" />
                          Forzar cobro
                        </button>
                        )}
                        {puedeGestionarTickets && isComanda && !ticketEsAltaSinPago(ticket) ? (
                          <button
                            onClick={() => {
                              setShowReportarModal(ticket._id);
                              setReportarMotivo(prev => ({ ...prev, [ticket._id]: '' }));
                            }}
                            disabled={reportarLoading[ticket._id]}
                            className="min-h-[60px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 bg-rose-600 hover:bg-rose-500
                              disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-[13px] font-extrabold leading-tight"
                          >
                            <FaExclamationTriangle className="text-sm" />
                            Reportar
                          </button>
                        ) : puedeGestionarTickets && !isComanda ? (
                          <button
                            onClick={() => {
                              setShowRechazarModal(ticket._id);
                              setRechazarLoading(prev => ({ ...prev, [ticket._id + '_motivo']: '' }));
                            }}
                            disabled={rechazarLoading[ticket._id]}
                            className="min-h-[60px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 bg-rose-600 hover:bg-rose-500
                              disabled:bg-slate-700 disabled:cursor-not-allowed text-white text-[13px] font-extrabold leading-tight"
                          >
                            <FaTimes className="text-sm" />
                            Rechazar
                          </button>
                        ) : null}
                      </div>
                    )}

                    {/* Aprobados: imprimir */}
                    {ticket.estado === 'aprobado' && !ticketReservaSaldoPendiente(ticket) && (
                      <div onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => handleImprimir(ticket)}
                          className="w-full min-h-[50px] flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-600
                            text-white text-sm font-extrabold"
                        >
                          <FaPrint className="text-sm" />
                          Imprimir copia
                        </button>
                      </div>
                    )}

                    {/* Info de reporte */}
                    {ticket.estado === 'reportado' && ticket.motivoReporte && (
                      <div className="p-3 bg-red-900/20">
                        <p className="text-red-400 text-xs">
                          <strong>Motivo:</strong> {ticket.motivoReporte}
                        </p>
                        {ticket.reportadoPorNombre && (
                          <p className="text-gray-500 text-[10px] mt-1">
                            Reportado por: {ticket.reportadoPorNombre}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Info de rechazo (PPA) */}
                    {ticket.estado === 'rechazado' && ticket.motivoRechazo && (
                      <div className="p-3 bg-red-900/20">
                        <p className="text-red-400 text-xs">
                          <strong>Motivo:</strong> {ticket.motivoRechazo}
                        </p>
                      </div>
                    )}

                    {/* Info de aprobación */}
                    {ticket.estado === 'aprobado' && ticket.aprobadoPorNombre && (
                      <div className="p-2 bg-green-900/20">
                        <p className="text-green-400 text-xs">
                          Cobrado por: {ticket.aprobadoPorNombre} — {formatTime(ticket.fechaAprobacion)}
                        </p>
                      </div>
                    )}

                    {/* Imprimir para rechazados u otros estados no pendientes */}
                    {(ticket.estado === 'rechazado') && (
                      <div className="p-2">
                        <button
                          onClick={() => handleImprimir(ticket)}
                          className="w-full flex items-center justify-center gap-1.5 bg-gray-700 hover:bg-gray-600
                            text-white py-1.5 rounded-lg transition-colors text-sm"
                        >
                          <FaPrint className="text-xs" />
                          Reimprimir
                        </button>
                      </div>
                    )}
                    </div>
                  </motion.div>
                );
  };

  return (
    <div className="tickets-caja h-screen flex flex-col overflow-hidden bg-[#0B0F17]">
      {/* Header */}
      <header className="flex-shrink-0 bg-[#0B101B]/95 backdrop-blur-md border-b border-slate-800/90 z-50">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={onGoToMenu}
              className="text-gray-400 hover:text-white transition-colors p-2"
            >
              <FaArrowLeft className="text-lg" />
            </button>
            <div className="w-9 h-9 bg-amber-500/15 border border-amber-500/35 rounded-xl flex items-center justify-center flex-shrink-0 text-amber-400">
              <FaShoppingBag />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-white truncate tracking-tight">Caja & Tickets Cocina</h1>
              <p className="text-slate-500 text-[11px]">Tickets y pagos adelantados</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <KpiChip
                label="Total ventas"
                value={formatCurrency(kpisHeader.totalVentas)}
                valueClass="text-amber-300"
                ocultable
                visible={kpisVisibles}
                onToggle={() => setKpisVisibles((v) => !v)}
              />
              <KpiChip
                label="Ventas pendientes"
                value={formatCurrency(kpisHeader.pendiente)}
                valueClass="text-[#f59e0b]"
                ocultable
                visible={kpisVisibles}
                onToggle={() => setKpisVisibles((v) => !v)}
              />
              <KpiChip
                label="Ventas pagadas"
                value={formatCurrency(kpisHeader.aprobados)}
                valueClass="text-[#2ecc71]"
                ocultable
                visible={kpisVisibles}
                onToggle={() => setKpisVisibles((v) => !v)}
              />
              {kpisPeriodo.descuento > 0 && (
                <KpiChip
                  label="Descuentos"
                  value={`-${formatCurrency(kpisPeriodo.descuento)}`}
                  valueClass="text-[#e74c3c]"
                />
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap justify-end">
            <button
              type="button"
              onClick={abrirSelectorTicketCaja}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-semibold"
              title="Imprimir ticket de caja"
            >
              <FaPrint />
              <span>Caja</span>
            </button>
            <button
              type="button"
              onClick={abrirSelectorTicketCocina}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold"
              title="Imprimir ticket de cocina"
            >
              <FaPrint />
              <span>Cocina</span>
            </button>
            <VistaModoToggle modo={modoVista} onChange={handleModoVista} />
            <button
              type="button"
              onClick={() => setShowTablaConfig(true)}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white"
              title="Personalizar tabla"
            >
              <FaCog className="text-sm" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (modoEliminar) salirModoEliminar();
                else setModoEliminar(true);
              }}
              className={`p-2 rounded-lg border transition-colors ${
                modoEliminar
                  ? 'bg-rose-700 border-rose-400 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Eliminar tickets de la tabla (marcar comandas)"
            >
              <FaTrash className="text-sm" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!itemsFiltrados.length) {
                  alert('No hay tickets en la vista para cobrar en partes.');
                  return;
                }
                setPagoPartesFila({ tickets: itemsFiltrados });
                setPagoPartesIds([]);
                setPartesCuenta([
                  { id: 'a', nombre: '', metodoPago: 'efectivo', modo: 'monto', monto: '', platoLineaIds: [] },
                  { id: 'b', nombre: '', metodoPago: 'efectivo', modo: 'monto', monto: '', platoLineaIds: [] },
                ]);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold"
              title="Pago en partes: elegir tickets"
            >
              En partes
            </button>
            <SocketConnectionBadge connectionStatus={connectionStatus} authError={authError} />
            <BotonCandadoCocina compact />
            <button
              onClick={fetchItems}
              className="text-gray-400 hover:text-white p-2 transition-colors"
              title="Actualizar"
            >
              <FaSyncAlt className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </header>

      {modoEliminar && (
        <div className="flex-shrink-0 z-40 bg-rose-950/90 border-b border-rose-700/50">
          <div className="max-w-7xl w-full mx-auto px-4 py-2 flex flex-wrap items-center gap-3">
            <p className="text-rose-100 text-sm">
              Marca las comandas a quitar de la tabla
              {idsEliminar.length > 0 ? ` · ${idsEliminar.length} seleccionada${idsEliminar.length !== 1 ? 's' : ''}` : ''}
            </p>
            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={salirModoEliminar}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-700 text-gray-200 hover:bg-gray-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!idsEliminar.length}
                onClick={() => setShowEliminarLoteModal(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Eliminar{idsEliminar.length ? ` (${idsEliminar.length})` : ''}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-shrink-0 z-40 bg-[#111827]/75 border-b border-slate-800/90">
        <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-4 py-2.5 space-y-2">
          <div className="flex flex-wrap gap-2 items-center">
            {[
              { key: 'pendientes', label: 'Pendientes', icon: FaClock },
              { key: 'aprobados', label: 'Cobrados', icon: FaCheck },
              { key: 'reportados', label: 'Reportados', icon: FaExclamationTriangle },
              { key: 'todos', label: 'Todos', icon: FaFilter },
              { key: 'comandas', label: 'Comandas', icon: FaUtensils },
              { key: 'reservas', label: 'Reserva', icon: FaBookmark },
              { key: 'parciales', label: 'Parciales', icon: FaShoppingBag },
              { key: 'adelantados', label: 'Adelantados', icon: FaMoneyBill },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setFiltro(key)}
                style={{ fontSize: `${letraFiltro}px` }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold transition-colors border
                  ${filtro === key
                    ? (key === 'reservas'
                      ? 'bg-pink-600 text-white border-pink-400'
                      : 'bg-amber-600 text-white border-amber-400')
                    : (key === 'reservas'
                      ? 'bg-pink-950/70 text-pink-100 hover:bg-pink-800 hover:text-white border-pink-700'
                      : 'bg-[#0B0F17] text-slate-300 hover:border-slate-600 hover:text-white border-slate-800')}`}
              >
                <Icon size={Math.max(16, letraFiltro)} />
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setFiltroDetalleDraft(filtroDetalle);
                setShowFiltroDetalle(true);
              }}
              style={{ fontSize: `${letraFiltro}px` }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold transition-colors border
                ${(filtroDetalle.numero || filtroDetalle.mesa)
                  ? 'bg-sky-600 text-white border-sky-400'
                  : 'bg-[#0B0F17] text-slate-300 hover:border-slate-600 hover:text-white border-slate-800'}`}
            >
              <FaSlidersH size={Math.max(16, letraFiltro)} />
              Filtro
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {showTurnoDiaNoche && (
              <button
                type="button"
                onClick={() => setPeriodo('dia')}
                style={{ fontSize: `${letraFiltro}px` }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold border ${
                  filtroPeriodo === 'dia'
                    ? 'bg-amber-600 text-white border-amber-400'
                    : 'bg-[#0B0F17] text-slate-300 hover:text-white border-slate-800'
                }`}
              >
                <FaSun size={Math.max(16, letraFiltro)} />
                Día
              </button>
            )}
            {turnosSegmentos.filter((s) => String(s.id).startsWith('caja-')).map((seg) => (
              <button
                key={seg.id}
                type="button"
                onClick={() => setPeriodo(seg.id)}
                style={{ fontSize: `${letraFiltro}px` }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold border ${
                  filtroPeriodo === seg.id
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-[#0B0F17] text-slate-300 hover:text-white border-slate-800'
                }`}
              >
                {seg.label}
              </button>
            ))}
            {showTurnoDiaNoche && (
              <button
                type="button"
                onClick={() => setPeriodo('noche')}
                style={{ fontSize: `${letraFiltro}px` }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold border ${
                  filtroPeriodo === 'noche'
                    ? 'bg-amber-600 text-white border-amber-400'
                    : 'bg-[#0B0F17] text-slate-300 hover:text-white border-slate-800'
                }`}
              >
                <FaMoon size={Math.max(16, letraFiltro)} />
                Noche
              </button>
            )}
            {PRESETS_PERIODO_TICKETS.map(({ id, label }) => {
              const iconos = {
                hoy: FaCalendarDay,
                ayer: FaHistory,
                '7dias': FaCalendarWeek,
                todos: FaLayerGroup,
                custom: FaSlidersH,
              };
              const Icono = iconos[id] || FaCalendarDay;
              const on = filtroPeriodo === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPeriodo(id)}
                  style={{ fontSize: `${letraFiltro}px` }}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold border ${
                    on
                    ? 'bg-amber-600 text-white border-amber-400'
                    : 'bg-[#0B0F17] text-slate-300 hover:text-white border-slate-800'
                  }`}
                >
                  <Icono size={Math.max(16, letraFiltro)} />
                  {label}
                </button>
              );
            })}
            {filtroPeriodo === 'custom' && (
              <div className="inline-flex flex-wrap items-center gap-2 px-2 py-1.5 rounded-xl border border-violet-500/40 bg-gray-800/80">
                <label className="inline-flex items-center gap-1.5 text-gray-300" style={{ fontSize: `${letraFiltro}px` }}>
                  Desde
                  <input
                    type="date"
                    value={fechaDesde}
                    max={fechaHasta}
                    onChange={(e) => setFechaDesde(e.target.value)}
                    style={{ fontSize: `${letraFiltro}px` }}
                    className="bg-gray-900 border border-gray-600 rounded-lg px-2 py-1.5 text-gray-100"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 text-gray-300" style={{ fontSize: `${letraFiltro}px` }}>
                  Hasta
                  <input
                    type="date"
                    value={fechaHasta}
                    min={fechaDesde}
                    max={getFechaOperativa()}
                    onChange={(e) => setFechaHasta(e.target.value)}
                    style={{ fontSize: `${letraFiltro}px` }}
                    className="bg-gray-900 border border-gray-600 rounded-lg px-2 py-1.5 text-gray-100"
                  />
                </label>
              </div>
            )}
            <span className="text-gray-500 font-mono px-1" style={{ fontSize: `${Math.max(11, letraFiltro - 2)}px` }}>
              {etiquetaPeriodoTickets(filtroPeriodo, primerCierreHoyAt)
                || (filtroPeriodo === 'todos' ? 'Todas' : `${fechaDesde}${fechaDesde !== fechaHasta ? ` → ${fechaHasta}` : ''}`)}
            </span>
            <TicketSortBar
              sortBy={sortBy}
              sortDir={sortDir}
              onChange={handleSortChange}
              mozoFilter={filtroMozo}
              mozosDisponibles={mozosDisponibles}
              onMozoFilterChange={setFiltroMozo}
              letraPx={letraFiltro}
            />
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex-shrink-0 max-w-7xl w-full mx-auto px-4 py-2">
          <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-red-300 text-sm">
            {error}
          </div>
        </div>
      )}

      {/* Contenido con scroll independiente */}
      <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
        <div className={`${modoVista === 'basico' ? 'max-w-none' : 'max-w-[1600px]'} mx-auto px-3 py-3`}>
        {modoVista === 'avanzado' ? (
          <TicketsAprobacionTable
            tickets={itemsFiltrados}
            loading={loading}
            emptyLabel={
              filtroMozo
                ? `Sin tickets del mozo "${mozosDisponibles.find((m) => m.key === filtroMozo)?.nombre || filtroMozo}"`
                : `Sin tickets ${filtro === 'aprobados' ? 'cobrados' : filtro === 'reservas' ? 'de reserva' : filtro}`
            }
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
            onImprimir={handleImprimir}
            onAprobar={puedeGestionarTickets ? ((t) => (ticketReservaSaldoPendiente(t) ? abrirCobroPendienteReserva(t) : abrirCobro(t))) : undefined}
            onReportar={puedeGestionarTickets ? (ticket) => {
              setShowReportarModal(ticket._id);
              setReportarMotivo((prev) => ({ ...prev, [ticket._id]: '' }));
            } : undefined}
            onRechazar={puedeGestionarTickets ? (ticket) => {
              setShowRechazarModal(ticket._id);
              setRechazarLoading((prev) => ({ ...prev, [ticket._id + '_motivo']: '' }));
            } : undefined}
            onForzarPago={puedeGestionarTickets ? abrirForzarPago : undefined}
            aprobarLoading={aprobarLoading}
            reportarLoading={reportarLoading}
            rechazarLoading={rechazarLoading}
            forzarPagoLoading={forzarPagoLoading}
            seleccionActiva={modoEliminar}
            idsSeleccionados={idsEliminar}
            onToggleSeleccion={toggleSeleccionTickets}
            ocultarGuarniciones={tablaPrefs.ocultarGuarniciones}
            verNumerosMozo={tablaPrefs.verNumerosMozo === true}
            tamanoFecha={letraFiltro}
            vistaPorTicket={cobroPorCantidad ? vistaCobroPeriodo : null}
          />
        ) : modoVista === 'mozos' ? (
          <TicketsMozosPendientesGrid
            tickets={itemsFiltrados}
            loading={loading}
            emptyLabel={
              filtroMozo
                ? `Sin tickets del mozo "${mozosDisponibles.find((m) => m.key === filtroMozo)?.nombre || filtroMozo}"`
                : `Sin tickets ${filtro === 'aprobados' ? 'cobrados' : filtro === 'reservas' ? 'de reserva' : filtro}`
            }
            mozoFilter={filtroMozo}
            mozosDisponibles={mozosDisponibles}
            onMozoFilterChange={setFiltroMozo}
            onImprimir={handleImprimir}
            onAprobar={puedeGestionarTickets ? ((t) => (ticketReservaSaldoPendiente(t) ? abrirCobroPendienteReserva(t) : abrirCobro(t))) : undefined}
            onReportar={puedeGestionarTickets ? (ticket) => {
              setShowReportarModal(ticket._id);
              setReportarMotivo((prev) => ({ ...prev, [ticket._id]: '' }));
            } : undefined}
            onRechazar={puedeGestionarTickets ? (ticket) => {
              setShowRechazarModal(ticket._id);
              setRechazarLoading((prev) => ({ ...prev, [ticket._id + '_motivo']: '' }));
            } : undefined}
            onForzarPago={puedeGestionarTickets ? abrirForzarPago : undefined}
            seleccionActiva={modoEliminar}
            idsSeleccionados={idsEliminar}
            onToggleSeleccion={toggleSeleccionTickets}
            aprobarLoading={aprobarLoading}
            reportarLoading={reportarLoading}
            rechazarLoading={rechazarLoading}
            forzarPagoLoading={forzarPagoLoading}
            ocultarGuarniciones={tablaPrefs.ocultarGuarniciones}
            verNumerosMozo={tablaPrefs.verNumerosMozo === true}
          />
        ) : loading && itemsFiltrados.length === 0 ? (
          <div className="text-center py-16">
            <FaSyncAlt className="text-4xl text-violet-500 mx-auto mb-4 animate-spin" />
            <p className="text-gray-400">Cargando tickets...</p>
          </div>
        ) : itemsFiltrados.length === 0 ? (
          <div className="text-center py-16">
            <FaCheck className="text-4xl text-green-500 mx-auto mb-4" />
            <p className="text-gray-400 text-lg">
              {filtroMozo
                ? `Sin tickets del mozo "${mozosDisponibles.find((m) => m.key === filtroMozo)?.nombre || filtroMozo}"`
                : `Sin tickets ${filtro === 'aprobados' ? 'cobrados' : filtro === 'reservas' ? 'de reserva' : filtro}`}
            </p>
          </div>
        ) : (
          <div className={`grid ${tablaPrefs.aprovechador ? 'gap-0' : 'gap-2.5'}`} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
            <AnimatePresence>
              {filasBasico.map((fila) => {
                if (fila.tipo === 'grupo') {
                  const abierto = gruposAbiertosBasico.has(fila.id);
                  const grupoTicket = ticketParaDetalleGrupo(fila.tickets);
                  const platosGrupo = platosTicketVisibles(grupoTicket);
                  const { bruto, neto, montoDesc } = totalesVistaTicket(grupoTicket);
                  const estadoGrupo = estadoVisibleTickets(fila.tickets);
                  const primero = fila.tickets[0];
                  const grupoSel = modoEliminar && fila.tickets.every((t) => idsEliminar.includes(String(t._id)));
                  const extraLlevar = fila.tickets.some(ticketTieneExtraLlevar);
                  const grupoReserva = fila.tickets.some(ticketEsReserva);
                  const grupoAnulado = fila.tickets.length > 0 && fila.tickets.every(ticketReservaAnulada);
                  const estiloGrupo = estiloCuerpoSegunReserva({ anulada: grupoAnulado, reserva: grupoReserva })
                    || (fila.tickets.some(ticketEsParaLlevar) ? estiloCuerpoParaLlevarTickets(tablaPrefs) : undefined);
                  const forzablesGrupo = ticketsForzablesDeGrupo(fila.tickets);
                  const solicitudesGrupo = fila.tickets.filter((t) => {
                    if (!ticketPuedeAprobarse(t)) return false;
                    const tipo = String(t.tipo || '').toLowerCase();
                    return tipo === 'pago_parcial' || tipo === 'pago_adelantado' || tipo === 'adelantado';
                  });
                  const botonesAdelanto = solicitudesGrupo.map((sol) => {
                    const netoSol = totalesVistaTicket(sol).neto;
                    const esParcial = String(sol.tipo || '').toLowerCase() === 'pago_parcial';
                    const etiquetaSol = etiquetaBotonCobroTicket(sol);
                    return (
                      <button
                        key={sol._id}
                        type="button"
                        disabled={aprobarLoading[sol._id]}
                        onClick={(e) => { e.stopPropagation(); abrirCobro(sol); }}
                        className={`text-[11px] px-2 py-1 rounded-md font-semibold border inline-flex items-center justify-center gap-1 ${
                          etiquetaSol.tono === 'adelanto'
                            ? 'bg-violet-600 text-white border-violet-400 hover:bg-violet-500'
                            : esParcial
                            ? 'bg-amber-500/30 text-amber-200 border-amber-500/40 hover:bg-amber-500/50'
                            : 'bg-black text-white border-white/40 hover:bg-neutral-900'
                        }`}
                      >
                        <FaMoneyBill className="text-[10px]" />
                        {aprobarLoading[sol._id]
                          ? 'Cobrando…'
                          : (etiquetaSol.tono === 'adelanto' ? etiquetaSol.texto : `Cobrar AD (${formatCurrency(netoSol)})`)}
                      </button>
                    );
                  });
                  const cargandoGrupo = fila.tickets.some((t) => forzarPagoLoading[t._id]);
                  return (
                    <motion.div
                      key={fila.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      onClick={() => { if (modoEliminar) toggleSeleccionTickets(fila.tickets); }}
                      className={`bg-[#111827] rounded-xl border overflow-hidden flex flex-col ${
                        grupoSel ? 'border-rose-500 ring-2 ring-rose-500/40' : 'border-amber-500/50'
                      } ${modoEliminar ? 'cursor-pointer' : ''}`}
                    >
                      <div className={`px-3.5 py-3 border-b ${grupoAnulado ? 'bg-rose-950/50 border-rose-400' : 'bg-amber-500/10 border-amber-500/25'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setGruposAbiertosBasico((prev) => {
                                const next = new Set(prev);
                                if (next.has(fila.id)) next.delete(fila.id);
                                else next.add(fila.id);
                                return next;
                              });
                            }}
                            className="text-left text-amber-200 text-sm font-mono font-bold"
                          >
                            <span className="inline-block w-3 text-[10px]">{abierto ? '▼' : '▶'}</span>
                            {' '}GRUPO {fila.label || ''}
                            {extraLlevar ? (
                              <span className="ml-1.5 inline-flex align-middle text-[9px] px-1.5 py-0.5 rounded-full font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                                EXTRA LLEVAR
                              </span>
                            ) : null}
                          </button>
                          <div className="flex items-center gap-2 shrink-0">
                            {forzablesGrupo.length > 0 && (
                              <button
                                type="button"
                                disabled={cargandoGrupo}
                                onClick={(e) => { e.stopPropagation(); abrirForzarPago(grupoTicket); }}
                                className="text-[11px] px-2 py-1 rounded-md bg-amber-600 hover:bg-amber-500 disabled:bg-gray-600 text-white font-semibold"
                              >
                                {cargandoGrupo ? 'Cobrando…' : 'Cobrar todo'}
                              </button>
                            )}
                            {abierto ? botonesAdelanto : null}
                            {fila.tickets.some((t) => t.esPrueba) && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-extrabold bg-violet-600 text-white border border-violet-400">
                                PRUEBA
                              </span>
                            )}
                            <span className={`text-xs px-2 py-0.5 rounded-full font-extrabold tracking-wide ${estadoGrupo.bg}`}>
                              {estadoGrupo.label}
                            </span>
                          </div>
                        </div>
                        <div className="text-amber-200/80 text-[11px] font-medium mt-0.5">
                          {modoEliminar && (
                            <span className={`mr-2 inline-flex w-5 h-5 rounded border items-center justify-center text-[10px] font-bold ${
                              grupoSel ? 'bg-rose-600 border-rose-400 text-white' : 'border-gray-500 bg-gray-900'
                            }`}>{grupoSel ? '✓' : ''}</span>
                          )}
                          {fila.tickets.length} comandas agrupadas
                          {fila.clienteNombre ? ` · ${fila.clienteNombre}` : ''}
                        </div>
                        <div className="flex items-center gap-3 mt-1">
                          <div className="flex items-center gap-1 text-gray-300 text-xs">
                            <FaUtensils className="text-gray-400" />
                            <span>{etiquetaMesaTicket(primero)}</span>
                          </div>
                          <div className="flex items-center gap-1 text-gray-400 text-xs min-w-0">
                            <FaUser className="text-gray-500" />
                            <BadgesMozoDeTickets tickets={fila.tickets} configVista={tablaPrefs} />
                            <NombreClienteResalte nombres={nombresClienteDeTickets(fila.tickets)} />
                          </div>
                        </div>
                      </div>
                      {abierto ? (
                        <div className="p-2 space-y-3 bg-black/25" onClick={(e) => e.stopPropagation()}>
                          {fila.tickets.map((ticket) => renderTarjetaBasica(ticket))}
                        </div>
                      ) : (
                        <div style={estiloGrupo}>
                          <div className="p-3 max-h-48 overflow-y-auto border-b border-amber-500/20">
                            {platosGrupo.map((plato, i) => (
                              <PlatoTicketItem
                                key={plato.platoLineaId || plato._id || i}
                                plato={plato}
                                size="sm"
                                ocultarGuarniciones={tablaPrefs.ocultarGuarniciones}
                                estiloNombre={estilosTxtTabla.platos}
                                estiloMeta={estilosTxtTabla.platosMeta}
                              />
                            ))}
                          </div>
                          <div className="p-3 border-b border-amber-500/20">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1">
                                <FaMoneyBill className="text-green-400" />
                                <TotalCuentaCobro vista={fila.tickets.map((t) => vistaCobroPeriodo.get(String(t._id))).find(Boolean) || null} neto={neto} montoDesc={montoDesc} />
                              </div>
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-medium border bg-amber-500/15 text-amber-200 border-amber-500/40">
                                Grupo
                              </span>
                            </div>
                            <div className="mt-2 flex justify-end" onClick={(e) => e.stopPropagation()}>
                              <BotonVerEntregaPlatos
                                tickets={fila.tickets}
                                titulo={`GRUPO ${fila.label || ''}`.trim()}
                                mesa={etiquetaMesaTicket(primero)}
                              />
                            </div>
                            {montoDesc > 0 && (
                              <div className="mt-1.5 space-y-0.5 text-xs">
                                <div className="flex justify-between text-gray-400">
                                  <span>Subtotal</span>
                                  <span>{formatCurrency(bruto)}</span>
                                </div>
                                <div className="text-red-400">Descuento: -{formatCurrency(montoDesc)}</div>
                                <div className="flex justify-between text-white font-semibold">
                                  <span>TOTAL</span>
                                  <span>{formatCurrency(neto)}</span>
                                </div>
                              </div>
                            )}
                          </div>
                          <div className="grid grid-cols-3" onClick={(e) => e.stopPropagation()}>
                            {forzablesGrupo.length > 0 && (
                              <button
                                type="button"
                                disabled={cargandoGrupo}
                                onClick={() => abrirForzarPago(grupoTicket)}
                                className="min-h-[60px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-700 text-white text-[13px] font-extrabold leading-tight"
                              >
                                <FaMoneyBill className="text-sm" />
                                {cargandoGrupo ? 'Cobrando…' : 'Forzar cobro'}
                              </button>
                            )}
                            {botonesAdelanto}
                            <button
                              type="button"
                              onClick={() => handleImprimir(grupoTicket)}
                              className="min-h-[60px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 text-white text-[13px] font-extrabold leading-tight"
                            >
                              <FaPrint className="text-xs" />
                              Imprimir
                            </button>
                            <button
                              type="button"
                              onClick={() => setGruposAbiertosBasico((prev) => {
                                const next = new Set(prev);
                                next.add(fila.id);
                                return next;
                              })}
                              className="min-h-[60px] py-2.5 px-1 flex flex-col items-center justify-center gap-1 bg-amber-700 hover:bg-amber-600 text-white text-[13px] font-extrabold leading-tight"
                            >
                              Ver {fila.tickets.length} comandas
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  );
                }
                return renderTarjetaBasica(fila.tickets[0]);
              })}
            </AnimatePresence>
          </div>
        )}
        </div>
      </main>

      {cobroModal && (
        <CobroFacturacionModal
          ticket={cobroModal.ticket}
          mode={cobroModal.mode}
          ocultarGuarniciones={tablaPrefs.ocultarGuarniciones}
          loading={cobroModal.mode === 'forzar'
            ? !!(forzarPagoLoading[cobroModal.ticket._id] || idsTicketsCobro(cobroModal.ticket).some((id) => forzarPagoLoading[id]))
            : !!aprobarLoading[cobroModal.ticket._id]}
          onClose={() => setCobroModal(null)}
          onConfirm={handleConfirmCobro}
        />
      )}

      {/* Modal de reportar (comandas) */}
      <AnimatePresence>
        {showReportarModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setShowReportarModal(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-gray-800 rounded-xl p-6 max-w-md w-full border border-gray-600"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 mb-3">
                <FaExclamationTriangle className="text-red-400 text-lg" />
                <h4 className="text-white font-bold text-lg">Reportar Comanda</h4>
              </div>
              <p className="text-gray-400 text-sm mb-3">
                ¿Reportar un problema con esta comanda? El mozo será notificado.
              </p>
              <textarea
                value={reportarMotivo[showReportarModal] || ''}
                onChange={e => setReportarMotivo(prev => ({ ...prev, [showReportarModal]: e.target.value }))}
                placeholder="Describe el motivo del reporte (mínimo 3 caracteres)..."
                className="w-full bg-gray-700 text-white rounded-lg p-3 text-sm h-24 resize-none border border-gray-600
                  focus:border-red-500 focus:outline-none"
              />
              <div className="flex gap-3 mt-4">
                <button
                  onClick={() => setShowReportarModal(null)}
                  className="flex-1 py-2.5 bg-gray-700 text-gray-300 rounded-lg text-sm hover:bg-gray-600 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleReportar(showReportarModal)}
                  disabled={(reportarMotivo[showReportarModal] || '').trim().length < 3 || reportarLoading[showReportarModal]}
                  className="flex-1 py-2.5 bg-red-600 text-white rounded-lg text-sm hover:bg-red-500 transition-colors font-medium
                    disabled:bg-gray-600 disabled:cursor-not-allowed"
                >
                  {reportarLoading[showReportarModal] ? 'Reportando...' : 'Reportar Comanda'}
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
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setShowRechazarModal(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-gray-800 rounded-xl p-6 max-w-md w-full border border-gray-600"
              onClick={e => e.stopPropagation()}
            >
              <h4 className="text-white font-bold text-lg mb-3">Motivo de rechazo</h4>
              <textarea
                value={rechazarLoading[showRechazarModal + '_motivo'] || ''}
                onChange={e => setRechazarLoading(prev => ({ ...prev, [showRechazarModal + '_motivo']: e.target.value }))}
                placeholder="Describe el motivo del rechazo..."
                className="w-full bg-gray-700 text-white rounded-lg p-3 text-sm h-24 resize-none border border-gray-600
                  focus:border-violet-500 focus:outline-none"
              />
              <div className="flex gap-3 mt-4">
                <button
                  onClick={() => setShowRechazarModal(null)}
                  className="flex-1 py-2.5 bg-gray-700 text-gray-300 rounded-lg text-sm hover:bg-gray-600 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleRechazar(showRechazarModal)}
                  disabled={(rechazarLoading[showRechazarModal + '_motivo'] || '').trim().length < 3 || rechazarLoading[showRechazarModal]}
                  className="flex-1 py-2.5 bg-red-600 text-white rounded-lg text-sm hover:bg-red-500 transition-colors font-medium
                    disabled:bg-gray-600 disabled:cursor-not-allowed"
                >
                  {rechazarLoading[showRechazarModal] ? 'Rechazando...' : 'Rechazar Ticket'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal eliminar tickets seleccionados */}
      <AnimatePresence>
        {showEliminarLoteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => !eliminandoLote && setShowEliminarLoteModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-gray-800 rounded-xl p-6 max-w-md w-full border border-gray-600"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-2 mb-3">
                <FaTrash className="text-rose-400 text-lg" />
                <h4 className="text-white font-bold text-lg">Quitar de la tabla</h4>
              </div>
              <p className="text-gray-400 text-sm mb-3">
                {idsEliminar.length} ticket{idsEliminar.length !== 1 ? 's' : ''} saldrán de la tabla y de los totales.
                No cambia platos ni el boucher. Queda registrado en auditoría.
              </p>
              <textarea
                value={motivoEliminarLote}
                onChange={e => setMotivoEliminarLote(e.target.value)}
                placeholder="Motivo (mínimo 3 caracteres)..."
                className="w-full bg-gray-700 text-white rounded-lg p-3 text-sm h-24 resize-none border border-gray-600
                  focus:border-rose-500 focus:outline-none"
              />
              <div className="flex gap-3 mt-4">
                <button
                  onClick={() => setShowEliminarLoteModal(false)}
                  disabled={eliminandoLote}
                  className="flex-1 py-2.5 bg-gray-700 text-gray-300 rounded-lg text-sm hover:bg-gray-600 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleEliminarSeleccionados}
                  disabled={(motivoEliminarLote || '').trim().length < 3 || eliminandoLote}
                  className="flex-1 py-2.5 bg-rose-700 text-white rounded-lg text-sm hover:bg-rose-600 transition-colors font-medium
                    disabled:bg-gray-600 disabled:cursor-not-allowed"
                >
                  {eliminandoLote ? 'Quitando...' : 'Eliminar'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showModalTicketCaja && (
          <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4" onClick={() => setShowModalTicketCaja(false)}>
            <div className="bg-gray-900 border border-emerald-500/40 rounded-2xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <h2 className="text-white font-bold">Ticket de caja</h2>
                <button type="button" className="text-white" onClick={() => setShowModalTicketCaja(false)}>Cerrar</button>
              </div>
              <input
                className="m-3 bg-gray-800 text-white rounded-lg px-3 py-2 text-sm"
                placeholder="Buscar número, mesa o mozo"
                value={busquedaCaja}
                onChange={(e) => setBusquedaCaja(e.target.value)}
              />
              <div className="overflow-y-auto px-3 pb-4 space-y-1">
                {opcionesTicketCocina.filter((o) => {
                  const q = busquedaCaja.trim().toLowerCase();
                  if (!q) return true;
                  return `${o.label} ${o.mesa} ${o.mozo}`.toLowerCase().includes(q);
                }).map((o) => (
                  <FilaComandaImpresion
                    key={String(o.key)}
                    o={o}
                    claseFila="bg-emerald-800"
                    claseMeta="text-emerald-100"
                    mostrarHistorial={ticketsBajaPlatoLetras !== false}
                    onImprimir={imprimirTicketCaja}
                    onImprimirLetra={imprimirLetraCaja}
                  />
                ))}
              </div>
            </div>
          </div>
        )}
        {pagoPartesFila && (
          <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4" onClick={() => !pagoPartesEnviando && setPagoPartesFila(null)}>
            <div className="bg-gray-900 border border-violet-500/40 rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
              <h2 className="text-white font-bold mb-1">Pago en partes de la mesa</h2>
              <p className="text-white/80 text-xs mb-2">Marca las comandas de esta cuenta. Las partes se arman sobre el saldo pendiente por cobrar: S/ {saldoCuentaPartes().toFixed(2)}</p>
              <div className="flex flex-wrap gap-2 mb-3">
                {comandasDeFila(pagoPartesFila).map((c) => (
                  <label key={c.id} className={`px-2 py-2 rounded text-white text-xs font-bold cursor-pointer ${pagoPartesIds.includes(c.id) ? 'bg-violet-600 ring-2 ring-white' : 'bg-gray-700'}`}>
                    <input
                      type="checkbox"
                      className="mr-1"
                      checked={pagoPartesIds.includes(c.id)}
                      onChange={() => setPagoPartesIds((prev) => prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id])}
                    />
                    #{c.numero}
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                <button type="button" className="px-3 py-2 rounded bg-amber-700 text-white text-xs font-bold" onClick={() => repartirEnIguales(partesCuenta.length || 2)}>Repartir en iguales</button>
                <button type="button" className="px-3 py-2 rounded bg-sky-700 text-white text-xs font-bold" onClick={proponerPartesPorNombre}>Proponer por nombre</button>
                <button type="button" className="px-3 py-2 rounded bg-gray-700 text-white text-xs font-bold" onClick={() => {
                  const suma = partesCuenta.reduce((s, parte) => {
                    if (parte.modo === 'platos') {
                      return s + platosCuentaPartes().filter((p) => parte.platoLineaIds.includes(String(p.platoLineaId))).reduce((a, p) => a + (Number(p.subtotal) || 0), 0);
                    }
                    return s + (Number(parte.monto) || 0);
                  }, 0);
                  const queda = Math.max(0, Number((saldoCuentaPartes() - suma).toFixed(2)));
                  setPartesCuenta((prev) => [...prev, { id: `${Date.now()}`, nombre: '', metodoPago: 'efectivo', modo: 'monto', monto: queda.toFixed(2), platoLineaIds: [] }]);
                }}>Agregar parte del saldo</button>
              </div>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 mb-3">
                {partesCuenta.map((parte, idx) => {
                  const totalParte = parte.modo === 'platos'
                    ? platosCuentaPartes().filter((p) => parte.platoLineaIds.includes(String(p.platoLineaId))).reduce((s, p) => s + (Number(p.subtotal) || 0), 0)
                    : Number(parte.monto) || 0;
                  return (
                    <div key={parte.id} className="rounded-xl border border-white/15 p-3 bg-gray-800">
                      <div className="flex justify-between items-center mb-2">
                        <p className="text-white font-bold text-sm">Parte {idx + 1}</p>
                        <button type="button" className="text-rose-300 text-xs" onClick={() => setPartesCuenta((prev) => prev.filter((x) => x.id !== parte.id))}>Quitar</button>
                      </div>
                      <input className="w-full mb-2 bg-gray-900 text-white rounded px-2 py-2 text-sm" placeholder="Nombre de quien paga" value={parte.nombre} onChange={(e) => setPartesCuenta((prev) => prev.map((x) => x.id === parte.id ? { ...x, nombre: e.target.value } : x))} />
                      <div className="flex gap-1 mb-2">
                        <button type="button" className={`flex-1 py-1 rounded text-white text-xs font-bold ${parte.modo === 'monto' ? 'bg-amber-600' : 'bg-gray-700'}`} onClick={() => setPartesCuenta((prev) => prev.map((x) => x.id === parte.id ? { ...x, modo: 'monto' } : x))}>Monto</button>
                        <button type="button" className={`flex-1 py-1 rounded text-white text-xs font-bold ${parte.modo === 'platos' ? 'bg-amber-600' : 'bg-gray-700'}`} onClick={() => setPartesCuenta((prev) => prev.map((x) => x.id === parte.id ? { ...x, modo: 'platos' } : x))}>Platos</button>
                      </div>
                      {parte.modo === 'monto' ? (
                        <input className="w-full mb-2 bg-gray-900 text-white rounded px-2 py-2" inputMode="decimal" placeholder="Monto" value={parte.monto} onChange={(e) => setPartesCuenta((prev) => prev.map((x) => x.id === parte.id ? { ...x, monto: e.target.value } : x))} />
                      ) : (
                        <div className="max-h-28 overflow-y-auto mb-2 space-y-1">
                          {platosCuentaPartes().map((p) => {
                            const id = String(p.platoLineaId);
                            const on = parte.platoLineaIds.includes(id);
                            return (
                              <label key={id} className={`block px-2 py-1 rounded text-white text-[11px] ${on ? 'bg-emerald-700' : 'bg-gray-900'}`}>
                                <input type="checkbox" className="mr-1" checked={on} onChange={() => setPartesCuenta((prev) => prev.map((x) => {
                                  const sin = x.platoLineaIds.filter((n) => n !== id);
                                  if (x.id !== parte.id) return { ...x, platoLineaIds: sin };
                                  return { ...x, platoLineaIds: on ? sin : [...sin, id] };
                                }))} />
                                {p.nombre} · S/ {Number(p.subtotal || 0).toFixed(2)}{p.clienteNombreLinea ? ` · ${p.clienteNombreLinea}` : ''}
                              </label>
                            );
                          })}
                        </div>
                      )}
                      <select className="w-full bg-gray-900 text-white rounded px-2 py-2 text-sm mb-2" value={parte.metodoPago} onChange={(e) => setPartesCuenta((prev) => prev.map((x) => x.id === parte.id ? { ...x, metodoPago: e.target.value } : x))}>
                        <option value="efectivo">Efectivo</option>
                        <option value="digital">Digital</option>
                        <option value="tarjeta">Tarjeta</option>
                      </select>
                      <p className="text-white font-bold text-sm">S/ {totalParte.toFixed(2)}</p>
                    </div>
                  );
                })}
              </div>
              {(() => {
                const suma = partesCuenta.reduce((s, parte) => {
                  if (parte.modo === 'platos') {
                    return s + platosCuentaPartes().filter((p) => parte.platoLineaIds.includes(String(p.platoLineaId))).reduce((a, p) => a + (Number(p.subtotal) || 0), 0);
                  }
                  return s + (Number(parte.monto) || 0);
                }, 0);
                const falta = saldoCuentaPartes() - suma;
                return <p className={`text-sm font-bold mb-3 ${Math.abs(falta) < 0.02 ? 'text-emerald-300' : 'text-amber-300'}`}>Suma S/ {suma.toFixed(2)} · {Math.abs(falta) < 0.02 ? 'Cuadra con el saldo' : `Falta S/ ${falta.toFixed(2)}`}</p>;
              })()}
              <div className="flex gap-2">
                <button type="button" className="flex-1 py-2 rounded bg-gray-700 text-white font-bold" onClick={() => setPagoPartesFila(null)} disabled={pagoPartesEnviando}>Cerrar</button>
                <button type="button" className="flex-1 py-2 rounded bg-violet-600 text-white font-bold disabled:opacity-50" onClick={enviarPagoEnPartes} disabled={pagoPartesEnviando}>
                  {pagoPartesEnviando ? 'Creando…' : 'Crear partes'}
                </button>
              </div>
            </div>
          </div>
        )}
        {showModalTicketCocina && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => !imprimiendoTicketCocina && setShowModalTicketCocina(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              className="bg-gray-800 rounded-xl p-5 max-w-md w-full border border-gray-600 max-h-[80vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <h4 className="text-white font-bold text-lg mb-1">Ticket de cocina 🍳</h4>
              <p className="text-gray-400 text-xs mb-3">Elige la comanda a imprimir (cuadrados para marcar platos).</p>
              <input
                type="search"
                value={busquedaTicketCocina}
                onChange={(e) => setBusquedaTicketCocina(e.target.value)}
                placeholder="Buscar #, mesa o mozo"
                className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 text-sm border border-gray-600 focus:border-violet-500 focus:outline-none mb-3"
              />
              <div className="overflow-y-auto space-y-1 flex-1 min-h-0">
                {opcionesTicketCocinaFiltradas.length === 0 && (
                  <p className="text-gray-500 text-sm py-4 text-center">Sin coincidencias.</p>
                )}
                {opcionesTicketCocinaFiltradas.map((o) => (
                  <FilaComandaImpresion
                    key={o.key}
                    o={o}
                    imprimiendo={imprimiendoTicketCocina}
                    claseFila="bg-gray-700/80"
                    claseMeta="text-gray-300"
                    mostrarHistorial={ticketsBajaPlatoLetras !== false}
                    onImprimir={handleImprimirTicketCocina}
                    onImprimirLetra={imprimirLetraCocina}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowModalTicketCocina(false)}
                disabled={imprimiendoTicketCocina}
                className="mt-4 w-full py-2.5 bg-gray-700 text-gray-300 rounded-lg text-sm hover:bg-gray-600"
              >
                {imprimiendoTicketCocina ? 'Imprimiendo...' : 'Cerrar'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showFiltroDetalle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4"
            onClick={() => setShowFiltroDetalle(false)}
          >
            <motion.div
              initial={{ scale: 0.96 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.96 }}
              className="bg-gray-800 rounded-xl p-5 max-w-md w-full border border-gray-600"
              onClick={(e) => e.stopPropagation()}
            >
              <h4 className="text-white font-bold text-lg mb-1">Filtro de la tabla</h4>
              <p className="text-gray-400 text-xs mb-4">
                Número de comanda, con letra si la tiene (7b, 11+10). Mesa por número o “sin mesa”.
              </p>
              <label className="block text-sm text-gray-300 mb-1">Número de comanda</label>
              <input
                value={filtroDetalleDraft.numero}
                onChange={(e) => setFiltroDetalleDraft((p) => ({ ...p, numero: e.target.value }))}
                placeholder="7, 12b o 11+10"
                className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 text-sm border border-gray-600 focus:border-violet-500 focus:outline-none mb-3"
              />
              <label className="block text-sm text-gray-300 mb-1">Mesa</label>
              <input
                value={filtroDetalleDraft.mesa}
                onChange={(e) => setFiltroDetalleDraft((p) => ({ ...p, mesa: e.target.value }))}
                placeholder="12 o sin mesa"
                className="w-full bg-gray-700 text-white rounded-lg px-3 py-2 text-sm border border-gray-600 focus:border-violet-500 focus:outline-none"
              />
              <div className="flex gap-3 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setFiltroDetalle({ numero: '', mesa: '' });
                    setFiltroDetalleDraft({ numero: '', mesa: '' });
                    setShowFiltroDetalle(false);
                  }}
                  className="flex-1 py-2.5 bg-gray-700 text-gray-300 rounded-lg text-sm"
                >
                  Limpiar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFiltroDetalle(filtroDetalleDraft);
                    setShowFiltroDetalle(false);
                  }}
                  className="flex-1 py-2.5 bg-violet-600 text-white rounded-lg text-sm font-semibold"
                >
                  Aplicar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showTablaConfig && (
          <TicketsTablaConfigModal
            prefs={tablaPrefs}
            onChange={handleTablaPrefs}
            onClose={() => setShowTablaConfig(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}