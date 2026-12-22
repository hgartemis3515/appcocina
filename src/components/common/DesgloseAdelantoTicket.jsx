import React from 'react';
import { formatCurrency } from '../../utils/ticketAprobacionUi';
import { desgloseAdelantoReserva } from '../../utils/desgloseAdelantoReserva';

export default function DesgloseAdelantoTicket({ ticket, compact = false }) {
  const d = desgloseAdelantoReserva(ticket);
  if (!d.mostrar) return null;
  const txt = compact ? 'text-[11px]' : 'text-xs';
  return (
    <div className={`mt-1.5 space-y-0.5 ${txt}`}>
      <div className="flex justify-between text-gray-300">
        <span>Total cuenta</span>
        <span>{formatCurrency(d.totalCuenta)}</span>
      </div>
      <div className="flex justify-between text-violet-300 font-semibold">
        <span>Adelanto{d.cobrado ? ' cobrado' : ''}</span>
        <span>-{formatCurrency(d.adelanto)}</span>
      </div>
      <div className="flex justify-between text-amber-200 font-extrabold">
        <span>Pendiente</span>
        <span>{formatCurrency(d.pendiente)}</span>
      </div>
    </div>
  );
}
