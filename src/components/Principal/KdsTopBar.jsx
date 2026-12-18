import React, { useState, useRef, useEffect } from "react";
import {
  FaEye,
  FaShoppingBag,
  FaArrowLeft,
  FaSearch,
  FaUndo,
  FaCog,
  FaExpand,
  FaCompress,
  FaHistory,
  FaEllipsisV,
  FaTrash,
  FaCalendarAlt,
  FaBoxes,
} from "react-icons/fa";
import StockInventarioModal from "../inventario/StockInventarioModal";
import StockInventarioFranja from "../inventario/StockInventarioFranja";
import { FormaStock } from "../inventario/StockChip";
import { useStockMio } from "../inventario/useStockMio";
import { useStockOperativo } from "../inventario/useStockOperativo";
import { itemsDeClaves, resumenEstados } from "../inventario/estadoStock";
import NubeStockCocina from "../inventario/NubeStockCocina";
import BotonCandadoCocina from "../common/BotonCandadoCocina";
import ChatFabCocina from "../Chat/ChatFabCocina";

const CLAVE_TIRA_OCULTA = "kdsStockTiraOculta";

/**
 * KdsTopBar — Barra superior compartida por las 3 vistas KDS
 * (General, Personalizada, Supervisor).
 *
 * Plan: PLAN_KDS_BARRA_HISTORIAL_VISTA_RESPONSIVE.md (Fase F0)
 *
 * Objetivos:
 *  - Jerarquía clara: estado operativo (hora/pendientes/socket) | acciones.
 *  - Responsive automático (sin scroll horizontal en 360–412 px).
 *  - Overflow `⋮` en móvil para acciones secundarias.
 *  - PPA siempre visible en la fila primaria; badge si hay pendientes.
 *  - Botón Historial presente (F0: handler opcional; F1: abre HistorialModal).
 *
 * No contiene lógica de negocio: solo recibe props y renderiza.
 */

const VISTA_CONFIG = {
  general: { label: "Vista General", short: "G", color: "bg-blue-600" },
  personalizada: { label: "Vista Personalizada", short: "P", color: "bg-green-600" },
  supervisor: { label: "Supervisor", short: "S", color: "bg-purple-600" },
};

const SOCKET_CONFIG = {
  conectado: { color: "bg-green-600", text: "Realtime" },
  desconectado: { color: "bg-red-600", text: "Desconectado" },
  auth_error: { color: "bg-orange-600", text: "Error Auth" },
};

const KdsTopBar = ({
  vista = "general",
  horaActual,
  fechaActual,
  totalComandas = 0,
  socketConnectionStatus = "desconectado",
  socketAuthError,
  isFullscreen = false,
  ppaCount = 0,
  reservadasCount = 0,
  nightMode = true,
  onToggleSearch,
  onEliminarPlato,
  mostrarEliminarPlato = false,
  eliminarPlatoLabel = "Eliminar",
  eliminarPlatoEstilo,
  eliminarPlatoCamuflado = false,
  onShowConfig,
  onShowRevertir,
  onShowHistorial,
  onToggleFullscreen,
  onGoToMenu,
  onTogglePpa,
  onToggleReserva,
  onShowReservadas,
  onOpenSos,
  sosActivo = false,
}) => {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [stockAbierto, setStockAbierto] = useState(false);
  const overflowRef = useRef(null);

  // Stock (F3): habilitado por el admin; una sola instancia de useStockOperativo para tira, modal y selector.
  const mio = useStockMio({ superficie: "comandas" });
  const [tiraVisible, setTiraVisible] = useState(() => {
    try { return localStorage.getItem(CLAVE_TIRA_OCULTA) !== "1"; } catch { return true; }
  });
  const cambiarTira = (v) => {
    setTiraVisible(v);
    try { localStorage.setItem(CLAVE_TIRA_OCULTA, v ? "0" : "1"); } catch { /* noop */ }
  };
  const misClaves = mio.soportado ? mio.claves : [];
  const tiraOn = mio.habilitado && misClaves.length > 0 && tiraVisible;
  const stock = useStockOperativo({ activo: true, claves: null });
  const resumen = misClaves.length && stock.listo ? resumenEstados(itemsDeClaves(stock.items, misClaves)) : null;

  // Cerrar el menú overflow al hacer click fuera
  useEffect(() => {
    if (!overflowOpen) return undefined;
    const handleClickOutside = (e) => {
      if (overflowRef.current && !overflowRef.current.contains(e.target)) {
        setOverflowOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [overflowOpen]);

  // Clases de tema (espejo de comandastyle.jsx)
  const bgHeader = nightMode ? "bg-black" : "bg-white";
  const textMain = nightMode ? "text-white" : "text-gray-900";
  const textSecondary = nightMode ? "text-gray-400" : "text-gray-600";
  const borderMain = nightMode ? "border-gray-700" : "border-gray-300";
  const bgButton = nightMode ? "bg-gray-800" : "bg-gray-200";
  const bgButtonHover = nightMode ? "hover:bg-gray-700" : "hover:bg-gray-300";
  const textButton = nightMode ? "text-white" : "text-gray-900";
  const bgOverflowMenu = nightMode ? "bg-gray-900" : "bg-white";
  const borderOverflow = nightMode ? "border-gray-700" : "border-gray-300";

  const vistaCfg = VISTA_CONFIG[vista] || VISTA_CONFIG.general;
  const socketCfg = SOCKET_CONFIG[socketConnectionStatus] || SOCKET_CONFIG.desconectado;

  // Formateo defensivo (horaActual/fechaActual son moment)
  const horaStr =
    horaActual && typeof horaActual.format === "function"
      ? horaActual.format("HH:mm")
      : "--:--";
  const fechaStr =
    fechaActual && typeof fechaActual.format === "function"
      ? fechaActual.format("DD/MM/YYYY")
      : "";

  // Clases base para botones de acción
  const actionBtn =
    `inline-flex items-center justify-center gap-1.5 rounded text-xs font-medium ` +
    `transition-all duration-150 shadow-sm hover:shadow-md min-h-[44px] min-w-[44px] ` +
    `px-3 py-2 ${bgButton} ${bgButtonHover} ${textButton} ` +
    `active:${nightMode ? "bg-gray-600" : "bg-gray-400"}`;

  const primaryBtn =
    `inline-flex items-center justify-center gap-1.5 rounded text-xs font-medium ` +
    `transition-all duration-150 shadow-sm hover:shadow-md min-h-[44px] min-w-[44px] ` +
    `px-3 py-2 ${bgButton} ${bgButtonHover} ${textButton} ` +
    `active:${nightMode ? "bg-gray-600" : "bg-gray-400"}`;

  const closeOverflow = () => setOverflowOpen(false);

  const run = (fn) => () => {
    closeOverflow();
    if (typeof fn === "function") fn();
  };

  return (
    <>
    <header
      className={`${bgHeader} ${textMain} border-b-2 ${borderMain} flex items-center gap-2 px-3 xs:px-4 sm:px-6 flex-shrink-0 z-50 relative shadow-lg`}
      style={{
        minHeight: "56px",
        paddingTop: "env(safe-area-inset-top)",
      }}
    >
      {/* === IZQUIERDA: hora + fecha + badge vista === */}
      <div className="flex items-center gap-2 xs:gap-3 flex-shrink-0 min-w-0">
        <div className="flex flex-col items-start leading-tight">
          <span
            className={`text-lg sm:text-2xl font-bold ${textMain}`}
            style={{ fontFamily: "Arial, sans-serif" }}
          >
            {horaStr}
          </span>
          <span className={`text-[10px] sm:text-xs ${textSecondary}`}>{fechaStr}</span>
        </div>
        <ChatFabCocina />

        {/* Badge de vista: compacto en móvil, completo en sm+ */}
        <div
          className={`flex items-center gap-1 px-2 py-1 rounded ${vistaCfg.color} text-white text-[10px] sm:text-xs font-semibold flex-shrink-0`}
          title={vistaCfg.label}
        >
          <FaEye className="text-[10px]" />
          <span className="hidden sm:inline">{vistaCfg.label}</span>
          <span className="sm:hidden">{vistaCfg.short}</span>
        </div>
      </div>

      {/* === CENTRO: título en flujo (truncate, sin absolute) === */}
      <div className="hidden lg:flex flex-1 min-w-0 justify-center px-2">
        <h1
          className="text-xl xl:text-2xl font-bold tracking-wide truncate max-w-full"
          style={{ fontFamily: "Arial, sans-serif", letterSpacing: "1px" }}
        >
          SAN BENITO
        </h1>
      </div>

      {/* === DERECHA: métricas + acciones === */}
      <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0 min-w-0">
        {/* Contador pendientes (compacto) */}
        <div className="flex items-center gap-1.5 flex-shrink-0" title="Comandas pendientes">
          <span
            className="text-yellow-400 text-lg sm:text-2xl font-bold"
            style={{ fontFamily: "Arial, sans-serif" }}
          >
            {totalComandas}
          </span>
          <span className={`hidden md:inline text-xs ${textSecondary}`}>pendientes</span>
        </div>

        {/* Socket: punto de color + texto solo en md+ */}
        <div
          className={`flex items-center gap-1 px-2 py-1 rounded ${socketCfg.color} text-white text-[10px] sm:text-xs font-semibold flex-shrink-0`}
          title={socketConnectionStatus === "auth_error" ? socketAuthError : socketCfg.text}
        >
          <span>●</span>
          <span className="hidden md:inline">{socketCfg.text}</span>
        </div>

        {/* --- Acciones PRIMARIAS (siempre visibles) --- */}

        <BotonCandadoCocina compact />

        <button
          onClick={onToggleFullscreen}
          className={primaryBtn}
          title={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
          aria-label={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
        >
          {isFullscreen ? <FaCompress /> : <FaExpand />}
        </button>

        {mio.habilitado ? (
          <button
            onClick={() => setStockAbierto(true)}
            className={primaryBtn}
            title={resumen && (resumen.agotado || resumen.bajo) ? `Stock: ${resumen.agotado} agotados, ${resumen.bajo} bajos` : "Stock"}
            aria-label="Stock"
          >
            <FaBoxes />
            <span className="hidden sm:inline">STOCK</span>
            {resumen && resumen.agotado ? (
              <span className="stk-tono--agotado inline-flex items-center gap-0.5 font-bold" aria-hidden="true">
                <FormaStock estado="agotado" />{resumen.agotado}
              </span>
            ) : null}
            {resumen && resumen.bajo ? (
              <span className="stk-tono--bajo inline-flex items-center gap-0.5 font-bold" aria-hidden="true">
                <FormaStock estado="bajo" />{resumen.bajo}
              </span>
            ) : null}
          </button>
        ) : null}

        {/* Buscar */}
        <button
          onClick={onToggleSearch}
          className={primaryBtn}
          title="Buscar"
          aria-label="Buscar"
        >
          <FaSearch />
          <span className="hidden sm:inline">Buscar</span>
        </button>

        {/* Historial (F0: handler opcional; F1: abre modal) */}
        <button
          onClick={onShowHistorial}
          className={primaryBtn}
          title={typeof onShowHistorial === "function" ? "Historial de comandas" : "Historial (próximamente)"}
          aria-label="Historial"
          disabled={typeof onShowHistorial !== "function"}
          style={typeof onShowHistorial !== "function" ? { opacity: 0.6, cursor: "not-allowed" } : undefined}
        >
          <FaHistory />
          <span className="hidden sm:inline">Historial</span>
        </button>

        {typeof onOpenSos === "function" && (
          <button
            onClick={onOpenSos}
            className={`inline-flex items-center justify-center rounded text-white text-xs font-black tracking-[0.2em] transition-all duration-150 shadow-sm hover:shadow-md min-h-[44px] min-w-[52px] px-3 py-2 bg-red-600 hover:bg-red-500 active:bg-red-800 ${sosActivo ? "ring-2 ring-red-300" : ""}`}
            title="SOS — resumen de platos y modo cantidades"
            aria-label="SOS — resumen de platos y modo cantidades"
            aria-pressed={sosActivo}
          >
            SOS
          </button>
        )}

        {/* PPA: siempre visible en la barra primaria (badge solo si hay pendientes) */}
        <button
          onClick={onTogglePpa}
          className="inline-flex items-center justify-center gap-1.5 rounded text-white text-xs font-medium transition-all duration-150 shadow-sm hover:shadow-md min-h-[44px] min-w-[44px] px-3 py-2 bg-violet-600 hover:bg-violet-500 active:bg-violet-800 relative"
          title="Tickets de Pagos Adelantados / Aprobaciones"
          aria-label="Pagos adelantados"
        >
          <FaShoppingBag className="text-xs" />
          <span className="hidden sm:inline">PPA</span>
          {ppaCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
              {ppaCount > 99 ? "99+" : ppaCount}
            </span>
          )}
        </button>

        <button
          onClick={onToggleReserva || onShowReservadas}
          className={`inline-flex items-center justify-center gap-1.5 rounded text-white text-xs font-medium shadow-sm hover:shadow-md min-h-[44px] min-w-[44px] px-3 py-2 bg-pink-500 hover:bg-pink-400 active:bg-pink-700 relative ${reservadasCount > 0 ? "kds-reserva-parpadeo" : "transition-all duration-150"}`}
          title={reservadasCount > 0 ? "Hay reservas con comanda disponible. Aún no entraron a cocina." : "Reservas programadas (horario de habilitación KDS)"}
          aria-label="Reserva"
        >
          <FaCalendarAlt className="text-xs" />
          <span className="hidden sm:inline">Reserva</span>
          {reservadasCount > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
              {reservadasCount > 99 ? "99+" : reservadasCount}
            </span>
          )}
        </button>

        {/* --- Acciones SECUNDARIAS: visibles en md+, overflow en móvil --- */}
        <div className="hidden md:flex items-center gap-2">
          {mostrarEliminarPlato ? (
            <button
              onClick={onEliminarPlato}
              className={actionBtn}
              style={eliminarPlatoEstilo}
              title={eliminarPlatoLabel}
              aria-label={eliminarPlatoLabel}
            >
              {!eliminarPlatoCamuflado && <FaTrash />}
              <span className={eliminarPlatoCamuflado ? undefined : 'hidden lg:inline'}>{eliminarPlatoLabel}</span>
            </button>
          ) : null}
          <button onClick={onShowRevertir} className={actionBtn} title="Revertir" aria-label="Revertir">
            <FaUndo />
            <span className="hidden lg:inline">Revertir</span>
          </button>
          <button onClick={onShowConfig} className={actionBtn} title="Configuración" aria-label="Configuración">
            <FaCog />
            <span className="hidden lg:inline">Config</span>
          </button>
          <button
            onClick={onGoToMenu}
            className="inline-flex items-center justify-center gap-1.5 rounded text-white text-xs font-medium transition-all duration-150 shadow-sm hover:shadow-md min-h-[44px] min-w-[44px] px-3 py-2 bg-orange-600 hover:bg-orange-700 active:bg-orange-800"
            title="Volver al Menú Principal"
            aria-label="Menú"
          >
            <FaArrowLeft />
            <span className="hidden lg:inline">Menú</span>
          </button>
        </div>

        {/* --- Overflow `⋮` en móvil (< md) --- */}
        <div className="md:hidden relative" ref={overflowRef}>
          <button
            onClick={() => setOverflowOpen((v) => !v)}
            className={actionBtn}
            title="Más acciones"
            aria-label="Más acciones"
            aria-expanded={overflowOpen}
          >
            <FaEllipsisV />
          </button>

          {overflowOpen && (
            <div
              className={`absolute right-0 top-full mt-1 ${bgOverflowMenu} border ${borderOverflow} rounded-lg shadow-2xl py-1 min-w-[200px] z-50`}
              role="menu"
            >
              {mostrarEliminarPlato ? (
                <OverflowItem
                  onClick={run(onEliminarPlato)}
                  icon={eliminarPlatoCamuflado ? null : <FaTrash />}
                  label={eliminarPlatoLabel}
                />
              ) : null}
              <OverflowItem onClick={run(onShowRevertir)} icon={<FaUndo />} label="Revertir" />
              <OverflowItem onClick={run(onShowConfig)} icon={<FaCog />} label="Configuración" />
              <OverflowItem
                onClick={run(onGoToMenu)}
                icon={<FaArrowLeft />}
                label="Volver al Menú"
              />
            </div>
          )}
        </div>
      </div>
      {stockAbierto && mio.habilitado ? (
        <StockInventarioModal
          onClose={() => setStockAbierto(false)}
          stock={stock}
          mio={mio}
          tiraVisible={tiraVisible}
          onTiraVisible={cambiarTira}
        />
      ) : null}
      <NubeStockCocina stock={stock} />
    </header>
    {tiraOn ? (
      <div
        className="flex-shrink-0"
        style={{ background: "#0a0a0f", borderBottom: "1px solid #26263a", padding: "10px 12px 6px", minHeight: 56, display: "flex", alignItems: "center" }}
      >
        <StockInventarioFranja
          claves={misClaves.slice(0, mio.max)}
          stock={stock}
          tamano="kds"
          filas={1}
          onMas={() => setStockAbierto(true)}
          acciones={(
            <button
              type="button"
              className="stk-btn"
              onClick={() => cambiarTira(false)}
              aria-label="Ocultar mi stock de la barra"
              title="Ocultar mi stock de la barra"
              style={{ flexShrink: 0, minWidth: 44, minHeight: 40, borderRadius: 10, border: "1px solid #3a3a52", background: "#1c1c2b", color: "#9ca3af", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
            >
              <svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M8 1.5v6M4.4 3.6a5.5 5.5 0 1 0 7.2 0" />
              </svg>
            </button>
          )}
        />
      </div>
    ) : null}
    </>
  );
};

/**
 * Ítem del menú overflow móvil.
 */
const OverflowItem = ({ onClick, icon, label }) => (
  <button
    onClick={onClick}
    role="menuitem"
    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-left hover:bg-gray-700/50 min-h-[44px]"
  >
    <span className="w-5 flex justify-center">{icon}</span>
    <span>{label}</span>
  </button>
);

export default KdsTopBar;
