import React, { useMemo, useState } from 'react';
import { horaStock, useStockOperativo } from './useStockOperativo';

const CLAVE_OCULTOS = 'kdsStockModalOcultos';

function leerOcultos() {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE_OCULTOS) || '[]');
    return new Set(Array.isArray(lista) ? lista.map(String) : []);
  } catch (error) {
    return new Set();
  }
}

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function esStockBajo(it) {
  if (!it || it.disponible === false) return false;
  if (it.stockBajo === true) return true;
  const q = Number(it.queda);
  return Number.isFinite(q) && q > 0.0004 && q <= 2.0004;
}

export default function StockInventarioModal({ onClose, getToken }) {
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState('todas');
  const [personalizar, setPersonalizar] = useState(false);
  const [ocultos, setOcultos] = useState(leerOcultos);
  const stock = useStockOperativo({ activo: true, claves: null, getToken });
  const lista = useMemo(() => {
    const q = norm(busqueda);
    return (stock.items || []).filter((it) => {
      if (!personalizar && ocultos.has(String(it.clave))) return false;
      if (familia !== 'todas' && it.familiaId !== familia) return false;
      if (!q) return true;
      return norm(it.nombre).includes(q) || norm(it.familia).includes(q);
    });
  }, [stock.items, busqueda, familia, ocultos, personalizar]);

  const alternar = (clave) => {
    setOcultos((prev) => {
      const next = new Set(prev);
      const id = String(clave);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      localStorage.setItem(CLAVE_OCULTOS, JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const chip = (activo) => ({
    minHeight: 52,
    padding: '0 18px',
    borderRadius: 14,
    border: activo ? '2px solid #d4af37' : '1px solid #3a3a52',
    background: activo ? '#d4af37' : '#1c1c2b',
    color: activo ? '#1a1200' : '#fff',
    fontSize: 16,
    fontWeight: 800,
    cursor: 'pointer',
  });

  return (
    <div
      role="dialog"
      aria-label="Stock de inventario"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: '#0a0a0f',
        display: 'flex',
        flexDirection: 'column',
        color: '#fff',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px', borderBottom: '1px solid #26263a' }}>
        <strong style={{ fontSize: 28 }}>Stock</strong>
        <span style={{ flex: 1 }} />
        {!stock.conectado && (
          <span style={{ color: '#fbbf24', fontSize: 16, fontWeight: 700 }}>
            Sin conexión{stock.actualizado ? ` · ${horaStock(stock.actualizado)}` : ''}
          </span>
        )}
        <button type="button" onClick={() => setPersonalizar((v) => !v)} style={{ minHeight: 56, padding: '0 16px', borderRadius: 14, border: 0, background: personalizar ? '#d4af37' : '#1c1c2b', color: personalizar ? '#1a1200' : '#fff', fontSize: 16, fontWeight: 800, cursor: 'pointer' }}>{personalizar ? 'Listo' : 'Personalizar'}</button>
        <button type="button" onClick={onClose} style={{ minWidth: 72, minHeight: 56, borderRadius: 14, border: 0, background: '#d4af37', color: '#1a1200', fontSize: 18, fontWeight: 800, cursor: 'pointer' }}>Cerrar</button>
      </div>
      <div style={{ padding: '14px 18px 8px' }}>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre"
          style={{ width: '100%', boxSizing: 'border-box', minHeight: 56, background: '#14141f', color: '#fff', border: '1px solid #3a3a52', borderRadius: 14, padding: '0 16px', fontSize: 20 }}
        />
      </div>
      <div style={{ display: 'flex', gap: 10, padding: '8px 18px 14px', overflowX: 'auto' }}>
        <button type="button" onClick={() => setFamilia('todas')} style={chip(familia === 'todas')}>Todas</button>
        {(stock.familias || []).map((f) => (
          <button key={f.id} type="button" onClick={() => setFamilia(f.id)} style={{ ...chip(familia === f.id), flexShrink: 0 }}>{f.nombre}</button>
        ))}
      </div>
      {stock.error ? <p style={{ color: '#fda4af', padding: '0 18px', fontSize: 16 }}>{stock.error}</p> : null}
      <div style={{ overflow: 'auto', flex: 1, paddingBottom: 280 }}>
        {!stock.listo && !stock.error ? <p style={{ color: '#a0a0b8', fontSize: 18, padding: 12 }}>Cargando…</p> : null}
        {stock.listo && !lista.length ? <p style={{ color: '#a0a0b8', fontSize: 16, padding: 16 }}>No hay productos visibles. Pulsa Personalizar para elegirlos.</p> : null}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 0, borderTop: '1px solid #3a3a52', borderLeft: '1px solid #3a3a52' }}>
          {lista.map((it) => {
            const oculto = ocultos.has(String(it.clave));
            const texto = String(it.texto || '');
            const largo = texto.length > 6;
            return (
            <button
              key={it.clave}
              type="button"
              onClick={personalizar ? () => alternar(it.clave) : undefined}
              style={{
                minHeight: 96,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '10px 12px',
                margin: 0,
                background: oculto ? '#2a2416' : '#14141f',
                border: 0,
                borderRight: '1px solid #3a3a52',
                borderBottom: '1px solid #3a3a52',
                color: '#fff',
                textAlign: 'left',
                cursor: personalizar ? 'pointer' : 'default',
                minWidth: 0,
              }}
            >
              <span style={{ minWidth: 0, flex: '1 1 auto' }}>
                <span style={{ display: 'block', fontWeight: 800, fontSize: 18, lineHeight: 1.2, overflowWrap: 'anywhere' }}>{it.nombre}</span>
                <span style={{ display: 'block', color: '#a0a0b8', marginTop: 4, fontSize: 13 }}>{it.familia}{personalizar ? (oculto ? ' · Oculto' : ' · Visible') : ''}</span>
              </span>
              <span style={{ flex: '0 1 48%', minWidth: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontSize: largo ? 15 : 28, fontWeight: 800, lineHeight: 1.15, whiteSpace: 'normal', overflowWrap: 'anywhere', color: it.disponible === false ? '#fbbf24' : (esStockBajo(it) ? '#facc15' : '#5eead4') }}>
                {texto}
                {it.unidad ? <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#a0a0b8' }}>{it.unidad}</span> : null}
              </span>
            </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
