/**
 * useTablaAprobacion - Hook unificado para bandeja de aprobación en App Cocina.
 *
 * Combina tickets de comanda completa (TicketAprobacion) y pagos adelantados (TicketPagoAdelantado)
 * en una sola bandeja. Provee acciones de Aprobar, Reportar e Imprimir comanda.
 *
 * Endpoints:
 *   GET  /api/aprobacion/pendientes       → lista unificada
 *   PUT  /api/aprobacion/:id/aprobar      → aprueba comanda o PPA
 *   PUT  /api/aprobacion/:id/reportar      → reporta comanda con motivo obligatorio
 *   GET  /api/pago-adelantado/pendientes   → PPA pendientes (fallback)
 *
 * Socket events:
 *   ticket-aprobacion-nuevo  → refrescar lista
 *   comanda-aprobada         → quitar de lista
 *   mesa-reportada           → actualizar estado
 *   ticket-reportado         → actualizar lista
 *   ticket-ppa-nuevo         → refrescar PPA
 *   ticket-ppa-actualizado   → actualizar PPA
 *   ticket-eliminado         → quitar de lista (duplicado o anulado)
 *
 * PLAN_BUG_CONEXION_APROBACION_TICKETS_COCINA:
 * El hook ahora admite un `socket` externo (ej. el de useSocketCocina cuando el KDS
 * está abierto) para EVITAR abrir una segunda conexión /cocina. Si no se provee,
 * crea su propio socket (caso TicketsPpaPage standalone).
 * Además se aplica debounce a fetchItems para evitar la tormenta de peticiones HTTP
 * cuando llegan varios eventos de socket en ráfaga.
 */
import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import moment from 'moment-timezone';
import { getServerBaseUrl } from '../config/apiConfig';
import { apiGet, apiPut } from '../config/apiClient';
import { io } from 'socket.io-client';
import { imprimirComandaDesdeTicket } from '../utils/comandaPrint/comandaPrintWeb';
import { aplicarTotalNetoTicket } from '../utils/ticketTotales';
import { aplicarMarcasFactura, listarMarcasFacturadas } from '../utils/facturacionCobro';
import { clampRangoFechas, loadTicketsTablaPrefs } from '../utils/ticketAprobacionUi';

const TICKETS_REFRESH_INTERVAL = 30000;
const TICKETS_FAST_POLLING_INTERVAL = 10000; // cuando socket cae, refrescar más seguido
const FETCH_DEBOUNCE_MS = 400;
const ZONA = 'America/Lima';

/** Fecha operativa del restaurante (misma lógica que KDS y backend). */
const getFechaOperativa = () => {
  const m = moment().tz(ZONA);
  if (m.hour() < 4) m.subtract(1, 'day');
  return m.format('YYYY-MM-DD');
};

/** Normaliza tipo devuelto por API (COMANDA/ADELANTADO/PAGO_PARCIAL) al formato de la UI. */
const normalizeTicket = (ticket) => {
  if (!ticket) return ticket;
  const tipo = String(ticket.tipo || '').toUpperCase();
  let next = ticket;
  if (tipo === 'COMANDA' || tipo === 'COMANDA_COMPLETA') {
    next = { ...ticket, tipo: 'comanda_completa' };
  } else if (tipo === 'PAGO_PARCIAL') {
    next = { ...ticket, tipo: 'pago_parcial' };
  } else if (tipo === 'ADELANTADO' || tipo === 'PAGO_ADELANTADO') {
    next = { ...ticket, tipo: 'pago_adelantado' };
  }
  return aplicarTotalNetoTicket(next);
};

const tipoApiDeTicket = (ticket) => {
  const t = String(ticket?.tipo || '').toUpperCase();
  if (t === 'ADELANTADO' || t === 'PAGO_ADELANTADO') return 'ADELANTADO';
  return 'COMANDA';
};

/**
 * @param {Object} [options]
 * @param {import('socket.io-client').Socket} [options.socket] Socket /cocina externo.
 *        Si se provee, se reutiliza y NO se crea una segunda conexión (evita duplicados).
 * @param {string} [options.fechaDesde] YYYY-MM-DD — inicio del historial (vista página).
 * @param {string} [options.fechaHasta] YYYY-MM-DD — fin del historial.
 * @param {boolean} [options.incluirHistorial] Si true, carga aprobados/reportados del rango.
 *        El sidebar KDS deja esto en false (solo pendientes, de cualquier día).
 */
export default function useTablaAprobacion({
  socket: externalSocket,
  fechaDesde,
  fechaHasta,
  incluirHistorial = false,
} = {}) {
  const { user } = useAuth();
  const rolGestionTickets = user?.rol;
  const puedeGestionarTickets = rolGestionTickets === 'admin' || rolGestionTickets === 'supervisor' || rolGestionTickets === 'cajero';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('desconectado');
  const [authError, setAuthError] = useState(null);
  const socketRef = useRef(null);
  const ownsSocketRef = useRef(true); // true si el hook creó el socket y debe destruirlo
  const approvingRef = useRef(new Set());
  const fetchDebounceRef = useRef(null);
  const lastFetchAtRef = useRef(0);
  const pollingAdjustRef = useRef(null);

  const isAlreadyApprovedError = (err) => {
    const backendMsg = String(err?.response?.data?.message || '').toLowerCase();
    return err?.response?.status === 400 && backendMsg.includes('ya fue aprobado');
  };

  const fetchItems = useCallback(async () => {
    setLoading(true);
    lastFetchAtRef.current = Date.now();
    try {
      // Pendientes de cualquier día (como comandas.html: no se pierden tickets de jornadas previas).
      const data = await apiGet('/api/aprobacion/pendientes');
      let pendientes = [];
      if (data?.success && Array.isArray(data.tickets)) {
        pendientes = data.tickets.map(normalizeTicket);
      } else if (Array.isArray(data)) {
        pendientes = data.map(normalizeTicket);
      }

      let historial = [];
      if (incluirHistorial) {
        const { desde, hasta } = clampRangoFechas(fechaDesde, fechaHasta);
        try {
          const todosData = await apiGet(`/api/aprobacion/fecha/${desde}`, { hasta, incluirReservasAnuladas: '1' });
          if (todosData?.success && Array.isArray(todosData.tickets)) {
            historial = todosData.tickets.map(normalizeTicket);
          }
        } catch (todosErr) {
          console.warn('[TablaAprobacion] Error cargando historial de tickets:', todosErr.message);
        }
      }

      const byId = new Map();
      for (const t of historial) {
        if (t?._id) byId.set(String(t._id), t);
      }
      for (const t of pendientes) {
        if (!t?._id) continue;
        const id = String(t._id);
        const prev = byId.get(id);
        if (!prev || t.estado === 'pendiente_aprobacion') {
          byId.set(id, t);
        }
      }

      let marcas = [];
      try {
        marcas = await listarMarcasFacturadas();
      } catch (marcaErr) {
        console.warn('[TablaAprobacion] No se leyeron comprobantes:', marcaErr.message);
      }

      setItems(aplicarMarcasFactura([...byId.values()], marcas));
      setError(null);

      try {
        const ppaData = await apiGet('/api/pago-adelantado/pendientes');
        if (ppaData?.success && Array.isArray(ppaData.tickets)) {
          setItems((prev) => {
            const existingIds = new Set(prev.map((t) => String(t._id)));
            const newPpaTickets = ppaData.tickets
              .map(normalizeTicket)
              .filter((t) => !existingIds.has(String(t._id)));
            return aplicarMarcasFactura([...prev, ...newPpaTickets], marcas);
          });
        }
      } catch (ppaErr) {
        console.warn('[TablaAprobacion] PPA fallback fetch failed:', ppaErr.message);
      }
    } catch (err) {
      console.error('Error fetching aprobación items:', err.message);
      setError(err.userMessage || err.message);
    } finally {
      setLoading(false);
    }
  }, [fechaDesde, fechaHasta, incluirHistorial]);

  /**
   * fetchItems con debounce: agrupa múltiples disparos de socket en una sola petición.
   * Si la última petición fue hace menos de FETCH_DEBOUNCE_MS, reprograma.
   */
  const fetchItemsDebounced = useCallback(() => {
    if (fetchDebounceRef.current) {
      clearTimeout(fetchDebounceRef.current);
    }
    fetchDebounceRef.current = setTimeout(() => {
      fetchDebounceRef.current = null;
      fetchItems();
    }, FETCH_DEBOUNCE_MS);
  }, [fetchItems]);

  // Limpieza del debounce al desmontar
  useEffect(() => {
    return () => {
      if (fetchDebounceRef.current) {
        clearTimeout(fetchDebounceRef.current);
        fetchDebounceRef.current = null;
      }
    };
  }, []);

  // Initial load + polling. El intervalo depende del estado de conexión:
  // si el socket está caído, refresca más rápido (fallback).
  useEffect(() => {
    fetchItems();
    let intervalId = setInterval(fetchItems, TICKETS_REFRESH_INTERVAL);

    // Reaccionar al estado de conexión para ajustar el polling
    const adjustPolling = (conectado) => {
      clearInterval(intervalId);
      const intervalMs = conectado ? TICKETS_REFRESH_INTERVAL : TICKETS_FAST_POLLING_INTERVAL;
      intervalId = setInterval(fetchItems, intervalMs);
    };

    // Exponer para que el effect de socket lo use (bind directo)
    pollingAdjustRef.current = adjustPolling;

    return () => clearInterval(intervalId);
  }, [fetchItems]);

  // ---------------------------------------------------------------------------
  // Socket setup: usa externalSocket si se proveyó; si no, crea el propio.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let activeSocket = null;

    const handleConnect = () => {
      console.log('[TablaAprobacion] Socket conectado');
      setSocketConnected(true);
      setConnectionStatus('conectado');
      setAuthError(null);
      const fechaHoy = getFechaOperativa();
      activeSocket.emit('join-fecha', fechaHoy);
      if (pollingAdjustRef.current) pollingAdjustRef.current(true);
    };

    const handleDisconnect = () => {
      console.log('[TablaAprobacion] Socket desconectado');
      setSocketConnected(false);
      setConnectionStatus('desconectado');
      if (pollingAdjustRef.current) pollingAdjustRef.current(false);
    };

    const handleConnectError = (err) => {
      const msg = String(err?.message || '').toLowerCase();
      console.warn('[TablaAprobacion] Socket error:', err?.message);
      setSocketConnected(false);
      if (msg.includes('auth') || msg.includes('token') || msg.includes('jwt') || msg.includes('unauthorized')) {
        setConnectionStatus('auth_error');
        setAuthError(err?.message || 'Error de autenticación');
      } else {
        setConnectionStatus('desconectado');
      }
      if (pollingAdjustRef.current) pollingAdjustRef.current(false);
    };

    // Handlers de eventos — todos usan fetchItemsDebounced para evitar ráfagas
    const handleNuevoTicket = () => {
      console.log('[TablaAprobacion] Nuevo ticket de aprobación');
      fetchItemsDebounced();
    };

    const handleComandaAprobada = (data) => {
      console.log('[TablaAprobacion] Comanda aprobada:', data?.ticketNumber);
      const id = data?.ticketId != null ? String(data.ticketId) : '';
      setItems(prev => prev.map(t =>
        id && String(t._id) === id
          ? { ...t, estado: 'aprobado', pagoForzado: data?.pagoForzado === true || t.pagoForzado, aprobadoPorNombre: data?.aprobadoPorNombre, fechaAprobacion: data?.fechaAprobacion || new Date().toISOString() }
          : t
      ));
      fetchItemsDebounced();
    };

    const handleMesaReportada = () => {
      console.log('[TablaAprobacion] Mesa reportada');
      fetchItemsDebounced();
    };

    const handleTicketReportado = (data) => {
      console.log('[TablaAprobacion] Ticket reportado:', data?.ticketId);
      setItems(prev => prev.map(t =>
        t._id === data?.ticketId ? { ...t, estado: 'reportado', motivoReporte: data?.motivo } : t
      ));
      fetchItemsDebounced();
    };

    const handlePpaNuevo = () => {
      console.log('[TablaAprobacion] Nuevo ticket PPA');
      fetchItemsDebounced();
    };

    const handlePpaActualizado = (data) => {
      console.log('[TablaAprobacion] Ticket PPA actualizado:', data?.ticketId, data?.estado);
      if (data?.ticketId) {
        setItems((prev) => prev.map((t) => (
          String(t._id) === String(data.ticketId)
            ? { ...t, ...(data.ticket || {}), estado: data.estado || data.ticket?.estado || t.estado }
            : t
        )));
      }
      fetchItemsDebounced();
    };

    const handlePpaAprobado = (data) => {
      console.log('[TablaAprobacion] Ticket PPA aprobado:', data?.ticketNumber);
      setItems((prev) => prev.map((t) => (
        String(t._id) === String(data?.ticketId)
          ? {
            ...t,
            estado: 'aprobado',
            aprobadoPorNombre: data?.aprobadoPorNombre,
            fechaAprobacion: data?.fechaAprobacion || new Date().toISOString(),
          }
          : t
      )));
      fetchItemsDebounced();
    };

    const handlePpaRechazado = (data) => {
      console.log('[TablaAprobacion] Ticket PPA rechazado:', data?.ticketNumber);
      setItems((prev) => prev.map((t) => (
        String(t._id) === String(data?.ticketId)
          ? { ...t, estado: 'rechazado', motivoRechazo: data?.motivo }
          : t
      )));
      fetchItemsDebounced();
    };

    const handleTicketActualizado = (data) => {
      if (data?.ticketId && data?.ticket) {
        setItems((prev) => prev.map((t) => (
          String(t._id) === String(data.ticketId) ? { ...t, ...data.ticket } : t
        )));
      }
      fetchItemsDebounced();
    };

    const handleTicketEliminado = (data) => {
      if (data?.ticketId) {
        setItems((prev) => prev.filter((t) => String(t._id) !== String(data.ticketId)));
      }
      fetchItemsDebounced();
    };

    if (externalSocket) {
      // Reutilizar socket externo (ej. del KDS). No lo creamos ni lo destruimos.
      activeSocket = externalSocket;
      ownsSocketRef.current = false;

      // Si ya estaba conectado, sincronizar estado inicial
      if (activeSocket.connected) {
        setSocketConnected(true);
        setConnectionStatus('conectado');
      } else {
        setSocketConnected(false);
        setConnectionStatus('desconectado');
      }

      activeSocket.on('connect', handleConnect);
      activeSocket.on('disconnect', handleDisconnect);
      activeSocket.on('connect_error', handleConnectError);
      activeSocket.on('ticket-aprobacion-nuevo', handleNuevoTicket);
      activeSocket.on('comanda-aprobada', handleComandaAprobada);
      activeSocket.on('mesa-reportada', handleMesaReportada);
      activeSocket.on('ticket-reportado', handleTicketReportado);
      activeSocket.on('ticket-ppa-nuevo', handlePpaNuevo);
      activeSocket.on('ticket-ppa-actualizado', handlePpaActualizado);
      activeSocket.on('ticket-ppa-aprobado', handlePpaAprobado);
      activeSocket.on('ticket-ppa-rechazado', handlePpaRechazado);
      activeSocket.on('ticket-actualizado', handleTicketActualizado);
      activeSocket.on('ticket-eliminado', handleTicketEliminado);
    } else {
      // Sin socket externo: crear uno propio (caso TicketsPpaPage standalone)
      const getStoredToken = () => {
        try {
          const storedAuth = localStorage.getItem('cocinaAuth');
          if (storedAuth) {
            const authData = JSON.parse(storedAuth);
            return authData.token || null;
          }
        } catch (e) {
          console.warn('[TablaAprobacion] Error parsing auth token:', e);
        }
        return null;
      };

      const authToken = getStoredToken();
      if (!authToken) {
        // Sin token: no podemos conectar; el polling sigue como fallback.
        return;
      }

      const serverUrl = getServerBaseUrl();
      const newSocket = io(`${serverUrl}/cocina`, {
        auth: { token: authToken },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 15,
        reconnectionDelay: 2000,
      });

      activeSocket = newSocket;
      ownsSocketRef.current = true;

      newSocket.on('connect', handleConnect);
      newSocket.on('disconnect', handleDisconnect);
      newSocket.on('connect_error', handleConnectError);
      newSocket.on('ticket-aprobacion-nuevo', handleNuevoTicket);
      newSocket.on('comanda-aprobada', handleComandaAprobada);
      newSocket.on('mesa-reportada', handleMesaReportada);
      newSocket.on('ticket-reportado', handleTicketReportado);
      newSocket.on('ticket-ppa-nuevo', handlePpaNuevo);
      newSocket.on('ticket-ppa-actualizado', handlePpaActualizado);
      newSocket.on('ticket-ppa-aprobado', handlePpaAprobado);
      newSocket.on('ticket-ppa-rechazado', handlePpaRechazado);
      newSocket.on('ticket-actualizado', handleTicketActualizado);
      newSocket.on('ticket-eliminado', handleTicketEliminado);
    }

    socketRef.current = activeSocket;

    return () => {
      const s = socketRef.current;
      if (!s) return;
      s.off('connect', handleConnect);
      s.off('disconnect', handleDisconnect);
      s.off('connect_error', handleConnectError);
      s.off('ticket-aprobacion-nuevo', handleNuevoTicket);
      s.off('comanda-aprobada', handleComandaAprobada);
      s.off('mesa-reportada', handleMesaReportada);
      s.off('ticket-reportado', handleTicketReportado);
      s.off('ticket-ppa-nuevo', handlePpaNuevo);
      s.off('ticket-ppa-actualizado', handlePpaActualizado);
      s.off('ticket-ppa-aprobado', handlePpaAprobado);
      s.off('ticket-ppa-rechazado', handlePpaRechazado);
      s.off('ticket-actualizado', handleTicketActualizado);
      s.off('ticket-eliminado', handleTicketEliminado);

      if (ownsSocketRef.current) {
        console.log('[TablaAprobacion] Desconectando socket propio');
        s.disconnect();
      }
      socketRef.current = null;
      ownsSocketRef.current = false;
    };
  }, [externalSocket, fetchItems, fetchItemsDebounced]);

  // Aprobar item (comanda o PPA)
  const aprobarItem = useCallback(async (ticketId, tipo, usuarioId, usuarioNombre) => {
    if (!puedeGestionarTickets) {
      throw new Error('Solo caja, supervisor o administrador pueden aprobar tickets');
    }
    const id = String(ticketId);
    if (approvingRef.current.has(id)) {
      return { success: true, skipped: true };
    }

    approvingRef.current.add(id);
    try {
      const data = await apiPut(`/api/aprobacion/${ticketId}/aprobar`, {
        tipo: tipo || 'COMANDA',
        usuarioId,
        usuarioNombre,
      });
      if (data?.success) {
        // Optimista: quitar de pendientes. El socket confirmará.
        setItems(prev => prev.filter(t => String(t._id) !== id));
        return data;
      }
      throw new Error(data?.error || data?.message || 'Error al aprobar');
    } catch (err) {
      if (isAlreadyApprovedError(err)) {
        setItems(prev => prev.filter(t => String(t._id) !== id));
        return { success: true, alreadyApproved: true };
      }
      console.error('Error al aprobar item:', err.message);
      throw err;
    } finally {
      approvingRef.current.delete(id);
    }
  }, [puedeGestionarTickets]);

  // Reportar item (comanda con motivo obligatorio)
  const reportarItem = useCallback(async (ticketId, motivo, usuarioId, usuarioNombre) => {
    if (!puedeGestionarTickets) {
      throw new Error('Solo caja, supervisor o administrador pueden reportar tickets');
    }
    if (!motivo || motivo.trim().length < 3) {
      throw new Error('El motivo es obligatorio y debe tener al menos 3 caracteres.');
    }
    try {
      const data = await apiPut(`/api/aprobacion/${ticketId}/reportar`, {
        motivo: motivo.trim(),
        usuarioId,
        usuarioNombre,
      });
      if (data?.success) {
        setItems(prev => prev.filter(t => t._id !== ticketId));
        return data;
      }
      throw new Error(data?.error || 'Error al reportar');
    } catch (err) {
      console.error('Error al reportar item:', err.message);
      throw err;
    }
  }, [puedeGestionarTickets]);

  // Rechazar item (PPA - backwards compatibility)
  const rechazarItem = useCallback(async (ticketId, motivo, usuarioId, usuarioNombre) => {
    if (!puedeGestionarTickets) {
      throw new Error('Solo caja, supervisor o administrador pueden rechazar tickets');
    }
    if (!motivo || motivo.trim().length < 3) {
      throw new Error('El motivo es obligatorio y debe tener al menos 3 caracteres.');
    }
    try {
      const data = await apiPut(`/api/pago-adelantado/${ticketId}/rechazar`, {
        motivo: motivo.trim(),
        usuarioId,
        usuarioNombre,
      });
      if (data?.success) {
        setItems(prev => prev.filter(t => t._id !== ticketId));
        return data;
      }
      throw new Error(data?.error || 'Error al rechazar');
    } catch (err) {
      console.error('Error al rechazar item:', err.message);
      throw err;
    }
  }, [puedeGestionarTickets]);

  const quitarDuplicadoItem = useCallback(async (ticket, motivo, usuarioId, usuarioNombre) => {
    const ticketId = ticket?._id || ticket;
    if (!motivo || String(motivo).trim().length < 3) {
      throw new Error('El motivo es obligatorio y debe tener al menos 3 caracteres.');
    }
    try {
      const data = await apiPut(`/api/aprobacion/${ticketId}/eliminar`, {
        tipo: tipoApiDeTicket(ticket),
        motivo: String(motivo).trim(),
        usuarioId,
        usuarioNombre,
        duplicado: true,
      });
      if (data?.success) {
        setItems((prev) => prev.filter((t) => String(t._id) !== String(ticketId)));
        return data;
      }
      throw new Error(data?.error || data?.message || 'Error al quitar duplicado');
    } catch (err) {
      console.error('Error al quitar duplicado:', err.message);
      throw err;
    }
  }, []);

  const forzarPagoItem = useCallback(async (ticketId, pagoOrMetodo, usuarioId, usuarioNombre) => {
    const id = String(ticketId);
    const pago = (pagoOrMetodo && typeof pagoOrMetodo === 'object')
      ? pagoOrMetodo
      : { metodoPago: pagoOrMetodo };
    const metodoPago = pago.metodoPago || 'efectivo';
    if (approvingRef.current.has(id)) {
      return { success: true, skipped: true };
    }
    approvingRef.current.add(id);
    try {
      const data = await apiPut(`/api/aprobacion/${ticketId}/forzar-pago`, {
        metodoPago,
        montoRecibido: pago.montoRecibido,
        vuelto: pago.vuelto,
        motivo: pago.motivo || null,
        usuarioId,
        usuarioNombre,
      });
      if (data?.success) {
        const ticketRes = data?.resultado?.ticket;
        setItems((prev) => prev.map((t) => (
          String(t._id) === id
            ? {
              ...t,
              ...(ticketRes || {}),
              estado: 'aprobado',
              pagoForzado: true,
              metodoPago,
              montoRecibido: pago.montoRecibido ?? t.montoRecibido,
              vuelto: pago.vuelto ?? t.vuelto,
            }
            : t
        )));
        return data;
      }
      throw new Error(data?.error || data?.message || 'Error al forzar pago');
    } catch (err) {
      console.error('Error al forzar pago:', err.message);
      throw err;
    } finally {
      approvingRef.current.delete(id);
    }
  }, []);

  const forzarPagoGrupo = useCallback(async (ticketIds, pagoOrMetodo, usuarioId, usuarioNombre) => {
    const ids = [...new Set((ticketIds || []).map((id) => String(id || '')).filter(Boolean))];
    if (!ids.length) throw new Error('El grupo no tiene comandas para cobrar');
    if (ids.some((id) => approvingRef.current.has(id))) {
      return { success: true, skipped: true };
    }
    const pago = (pagoOrMetodo && typeof pagoOrMetodo === 'object')
      ? pagoOrMetodo
      : { metodoPago: pagoOrMetodo };
    const metodoPago = pago.metodoPago || 'efectivo';
    ids.forEach((id) => approvingRef.current.add(id));
    try {
      const data = await apiPut('/api/aprobacion/grupo/forzar-pago', {
        ticketIds: ids,
        metodoPago,
        montoRecibido: pago.montoRecibido,
        vuelto: pago.vuelto,
        motivo: pago.motivo || null,
        usuarioId,
        usuarioNombre,
      });
      if (data?.success) {
        const byId = new Map();
        for (const item of data?.resultado?.resultados || []) {
          const t = item?.ticket;
          if (t?._id) byId.set(String(t._id), t);
        }
        setItems((prev) => prev.map((t) => {
          const upd = byId.get(String(t._id));
          if (!upd) return t;
          return {
            ...t,
            ...upd,
            estado: 'aprobado',
            pagoForzado: true,
            metodoPago,
            montoRecibido: upd.montoRecibido ?? pago.montoRecibido ?? t.montoRecibido,
            vuelto: upd.vuelto ?? t.vuelto,
          };
        }));
        return data;
      }
      throw new Error(data?.error || data?.message || 'Error al forzar pago del grupo');
    } catch (err) {
      console.error('Error al forzar pago del grupo:', err.message);
      throw err;
    } finally {
      ids.forEach((id) => approvingRef.current.delete(id));
    }
  }, []);

  // Imprimir comanda: delega en módulo compartido comandaPrintWeb
  const imprimirComanda = useCallback(async (ticket, extra = {}) => {
    try {
      const prefs = loadTicketsTablaPrefs();
      const omitirGuarniciones = extra.omitirGuarniciones != null
        ? extra.omitirGuarniciones === true
        : prefs.imprimirSinGuarniciones === true;
      await imprimirComandaDesdeTicket(ticket, {
        serverOrigin: getServerBaseUrl(),
        omitirGuarniciones,
        ticketCocina: extra.ticketCocina === true,
        ticketCaja: extra.ticketCaja === true,
        filtrarComandaNumero: extra.filtrarComandaNumero,
        filtrarComandaId: extra.filtrarComandaId,
        revisionTicket: extra.revisionTicket,
        fetchJson: async (url) => {
          const u = String(url);
          const qIdx = u.indexOf('?');
          const path = qIdx >= 0 ? u.slice(0, qIdx) : u;
          const params = {};
          if (qIdx >= 0) {
            new URLSearchParams(u.slice(qIdx + 1)).forEach((v, k) => { params[k] = v; });
          }
          try {
            return await apiGet(path, params);
          } catch {
            const alt = path.replace(/^\/api/, '') || path;
            return apiGet(alt.startsWith('/') ? alt : `/${alt}`, params);
          }
        },
      });
    } catch (err) {
      console.error('Error al imprimir comanda:', err.message);
      throw err;
    }
  }, []);

  const anotarComprobante = useCallback((ticketIds, marca) => {
    if (!marca?.serieNumero) return;
    const ids = new Set((ticketIds || []).map((id) => String(id)));
    setItems((prev) => prev.map((t) => (
      ids.has(String(t._id))
        ? { ...t, comprobanteSerieNumero: marca.serieNumero, comprobanteTipo: marca.tipo }
        : t
    )));
  }, []);

  const isPendiente = (t) => {
    if (t.estado === 'pendiente_aprobacion') return true;
    const origen = String(t?.origen || '').toLowerCase();
    const esReserva = origen === 'reserva' || !!t?.reserva;
    if (!esReserva || t.estado !== 'aprobado' || t.saldoReservaCobrado === true) return false;
    const total = Number(t.total) || 0;
    const cobrado = Number(t.montoCobrado) || 0;
    return total - cobrado > 0.009;
  };
  const cantidadPendientes = items.filter(isPendiente).length;
  const cantidadComandas = items.filter(t => t.tipo === 'comanda_completa' && isPendiente(t)).length;
  // BUG_PAGOS_PARCIALES_APROBACION_COCINA (Fase 6): contar parciales (viven en TicketAprobacion)
  const cantidadParciales = items.filter(t => t.tipo === 'pago_parcial' && isPendiente(t)).length;
  const cantidadPPA = items.filter(t => t.tipo === 'pago_adelantado' && isPendiente(t)).length;

  return {
    items,
    loading,
    error,
    socketConnected,
    connectionStatus,
    authError,
    fetchItems,
    aprobarItem,
    reportarItem,
    rechazarItem,
    quitarDuplicadoItem,
    forzarPagoItem,
    forzarPagoGrupo,
    anotarComprobante,
    imprimirComanda,
    cantidadPendientes,
    cantidadComandas,
    cantidadParciales,
    cantidadPPA,
  };
}
