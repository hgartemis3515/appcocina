import React from 'react';
import { horaStock, useStockOperativo } from './useStockOperativo';

function esStockBajo(it) {
  if (!it || it.disponible === false) return false;
  if (it.stockBajo === true) return true;
  const q = Number(it.queda);
  return Number.isFinite(q) && q > 0.0004 && q <= 2.0004;
}

export default function StockInventarioFranja({ claves, getToken, colorTexto, colorAcento }) {
  const stock = useStockOperativo({ activo: true, claves, getToken });
  const texto = colorTexto || '#fff';
  const acento = colorAcento || '#d4af37';

  return (
    <div style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ display: 'flex', gap: 8, overflow: 'auto', minWidth: 0, flex: 1 }}>
        {(stock.items || []).map((it) => {
          const bajo = esStockBajo(it);
          return (
          <span
            key={it.clave}
            style={{
              flexShrink: 0,
              display: 'inline-flex',
              alignItems: 'baseline',
              gap: 6,
              padding: '4px 10px',
              borderRadius: 999,
              border: bajo ? '1px solid rgba(250, 204, 21, 0.8)' : `1px solid ${acento}55`,
              color: texto,
              fontSize: 14,
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            <span>{it.nombre}</span>
            <span style={{ color: it.disponible === false ? '#fbbf24' : (bajo ? '#facc15' : '#5eead4'), fontVariantNumeric: 'tabular-nums' }}>
              {stock.listo ? it.texto : '…'}
            </span>
            {it.unidad ? <span style={{ fontWeight: 600, opacity: 0.8 }}>{it.unidad}</span> : null}
          </span>
          );
        })}
      </div>
      {!stock.conectado && (
        <span style={{ flexShrink: 0, color: '#fbbf24', fontSize: 12, fontWeight: 700 }}>
          Sin conexión{stock.actualizado ? ` · ${horaStock(stock.actualizado)}` : ''}
        </span>
      )}
    </div>
  );
}
