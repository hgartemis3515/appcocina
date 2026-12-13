import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaEye, FaTimes } from 'react-icons/fa';
import { formatCurrency } from '../../utils/ticketAprobacionUi';
import { resumenEntregaDeTickets } from '../../utils/platosEntregaVista';

function ListaPlatos({ lineas, vacio }) {
  if (!lineas.length) {
    return <p className="px-3 py-3 text-xs text-gray-500">{vacio}</p>;
  }
  return (
    <ul>
      {lineas.map((linea) => (
        <li key={linea.key} className="flex items-start justify-between gap-3 px-3 py-2 border-t border-white/5">
          <div className="min-w-0">
            <p className="text-sm text-white leading-snug">
              {linea.cantidad}x {linea.nombre}
            </p>
            <p className="text-[11px] text-gray-400">
              {linea.numeroDia != null ? `#${linea.numeroDia} · ` : ''}
              {linea.etiquetaEstado}
            </p>
          </div>
          <p className="text-sm font-semibold text-white whitespace-nowrap">
            {linea.subtotal == null ? '—' : formatCurrency(linea.subtotal)}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Seccion({ titulo, total, tono, children }) {
  const cabeza = tono === 'entregado'
    ? 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30'
    : 'bg-amber-500/15 text-amber-200 border-amber-500/30';
  return (
    <section className="border border-white/10 rounded-xl overflow-hidden">
      <div className={`flex items-center justify-between gap-3 px-3 py-2 border-b ${cabeza}`}>
        <h3 className="text-sm font-bold">{titulo}</h3>
        <span className="text-sm font-bold tabular-nums">{formatCurrency(total)}</span>
      </div>
      {children}
    </section>
  );
}

export function ModalPlatosEntrega({ titulo, mesa, resumen, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const cuenta = (Number(resumen.totalEntregados) || 0) + (Number(resumen.totalPendientes) || 0);

  return createPortal(
    <div
      className="fixed inset-0 z-[90] bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-entrega-platos"
        className="w-full max-w-md max-h-[85vh] overflow-y-auto bg-[#111827] border border-amber-500/40 rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-start justify-between gap-3 px-4 py-3 bg-[#0B101B] border-b border-amber-500/25">
          <div className="min-w-0">
            <h2 id="titulo-entrega-platos" className="text-amber-200 font-bold text-base truncate">
              {titulo || 'Comanda'}
            </h2>
            <p className="text-xs text-gray-400">{mesa || 'Mesa'}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-300 hover:bg-white/10"
            aria-label="Cerrar"
          >
            <FaTimes />
          </button>
        </div>
        <div className="p-4 space-y-3">
          {!resumen.tieneDatos ? (
            <p className="text-sm text-gray-400">No hay platos de la comanda para mostrar.</p>
          ) : (
            <>
              <Seccion titulo="Entregados" total={resumen.totalEntregados} tono="entregado">
                <ListaPlatos lineas={resumen.entregados} vacio="Ningún plato entregado." />
              </Seccion>
              <Seccion titulo="Pendientes de entrega" total={resumen.totalPendientes} tono="pendiente">
                <ListaPlatos lineas={resumen.pendientes} vacio="Ningún plato pendiente." />
              </Seccion>
              <div className="flex items-center justify-between px-1 text-sm">
                <span className="text-gray-300">Total de los platos</span>
                <span className="text-white font-bold tabular-nums">{formatCurrency(cuenta)}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Ojo que abre el detalle de platos entregados y pendientes. */
export default function BotonVerEntregaPlatos({ tickets, titulo, mesa, compact = false }) {
  const [abierto, setAbierto] = useState(false);
  const resumen = useMemo(
    () => (abierto ? resumenEntregaDeTickets(tickets) : null),
    [abierto, tickets]
  );
  const tam = compact ? 'w-7 h-7' : 'w-9 h-9';
  return (
    <>
      <button
        type="button"
        title="Ver platos entregados y pendientes"
        aria-label="Ver platos entregados y pendientes"
        onClick={(e) => { e.stopPropagation(); setAbierto(true); }}
        className={`${tam} inline-flex items-center justify-center rounded-lg bg-amber-900/50 border border-amber-500/40 text-amber-200 hover:bg-amber-800/70`}
      >
        <FaEye className={compact ? 'text-[11px]' : 'text-sm'} />
      </button>
      {abierto && resumen && (
        <ModalPlatosEntrega
          titulo={titulo}
          mesa={mesa}
          resumen={resumen}
          onClose={() => setAbierto(false)}
        />
      )}
    </>
  );
}
