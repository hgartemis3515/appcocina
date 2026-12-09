import React, { useMemo, useState } from 'react';
import { useStockOperativo } from './useStockOperativo';

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export default function StockInventarioSelector({
  configVisual,
  guardar,
  getToken,
  colorFondo,
  colorTexto,
  colorSec,
  colorAcento,
}) {
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState('todas');
  const stock = useStockOperativo({ activo: true, claves: null, getToken });
  const activo = configVisual.stockInventarioActivo === true;
  const elegidas = Array.isArray(configVisual.stockInventarioClaves) ? configVisual.stockInventarioClaves : [];
  const porClave = useMemo(() => {
    const map = {};
    (stock.items || []).forEach((it) => { map[it.clave] = it; });
    return map;
  }, [stock.items]);
  const lista = useMemo(() => {
    const q = norm(busqueda);
    return (stock.items || []).filter((it) => {
      if (it.disponible === false) return false;
      if (familia !== 'todas' && it.familiaId !== familia) return false;
      if (!q) return true;
      return norm(it.nombre).includes(q) || norm(it.familia).includes(q);
    });
  }, [stock.items, busqueda, familia]);

  const alternar = (clave) => {
    const tiene = elegidas.includes(clave);
    const next = tiene ? elegidas.filter((c) => c !== clave) : elegidas.concat(clave).slice(0, 40);
    guardar({ stockInventarioClaves: next });
  };

  const mover = (clave, dir) => {
    const i = elegidas.indexOf(clave);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= elegidas.length) return;
    const next = elegidas.slice();
    const tmp = next[i];
    next[i] = next[j];
    next[j] = tmp;
    guardar({ stockInventarioClaves: next });
  };

  const inp = {
    background: colorFondo || '#0a0a0f',
    color: colorTexto || '#fff',
    border: `1px solid ${colorAcento || '#d4af37'}55`,
    borderRadius: 8,
    padding: '6px 8px',
    fontSize: 13,
  };

  return (
    <div style={{ width: '100%' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: colorAcento, letterSpacing: '0.08em', marginBottom: 8 }}>
        STOCK INVENTARIO
      </div>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: colorTexto, fontSize: 13, marginBottom: 8 }}>
        <input
          type="checkbox"
          checked={activo}
          onChange={(e) => guardar({ stockInventarioActivo: e.target.checked })}
        />
        Mostrar la franja con la selección
      </label>
      <p style={{ margin: '0 0 8px', color: colorSec, fontSize: 12 }}>
        La franja sigue oculta hasta activarla con al menos un producto. La búsqueda de platos no cambia.
      </p>
      {elegidas.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {elegidas.map((clave, idx) => {
            const it = porClave[clave];
            return (
              <span key={clave} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, border: `1px solid ${colorAcento}55`, borderRadius: 999, padding: '2px 8px', color: colorTexto, fontSize: 12 }}>
                <button type="button" onClick={() => mover(clave, -1)} disabled={idx === 0} style={{ background: 'transparent', color: colorTexto, border: 0, cursor: 'pointer' }}>↑</button>
                <button type="button" onClick={() => mover(clave, 1)} disabled={idx === elegidas.length - 1} style={{ background: 'transparent', color: colorTexto, border: 0, cursor: 'pointer' }}>↓</button>
                {it ? it.nombre : clave}
                <button type="button" onClick={() => alternar(clave)} style={{ background: 'transparent', color: '#fda4af', border: 0, cursor: 'pointer' }}>✕</button>
              </span>
            );
          })}
          <button type="button" onClick={() => guardar({ stockInventarioClaves: [], stockInventarioActivo: false })} style={{ ...inp, cursor: 'pointer' }}>
            Limpiar
          </button>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar producto" style={{ ...inp, flex: '1 1 160px' }} />
        <select value={familia} onChange={(e) => setFamilia(e.target.value)} style={inp}>
          <option value="todas">Todas las familias</option>
          {(stock.familias || []).map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
        </select>
      </div>
      {!stock.conectado && (
        <p style={{ color: '#fbbf24', fontSize: 12, margin: '0 0 6px' }}>Sin conexión</p>
      )}
      <div style={{ maxHeight: 220, overflow: 'auto', border: '1px solid #26263a', borderRadius: 8 }}>
        {lista.map((it) => {
          const marcado = elegidas.includes(it.clave);
          return (
            <label key={it.clave} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 8px', color: colorTexto, fontSize: 13, borderBottom: '1px solid #26263a' }}>
              <input type="checkbox" checked={marcado} onChange={() => alternar(it.clave)} />
              <span style={{ flex: 1 }}>{it.nombre}</span>
              <span style={{ color: colorSec, fontSize: 12 }}>{it.familia}</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{it.texto} {it.unidad}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
