import React, { useMemo, useState } from 'react';
import { horaStock, useStockOperativo } from './useStockOperativo';
import { estadoStock, itemsDeClaves } from './estadoStock';
import StockChip, { FormaStock } from './StockChip';
import StockInventarioSelector from './StockInventarioSelector';
import './stockChip.css';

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
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * Modal STOCK del KDS. «Todo» es lo de hoy (ocultos por equipo en localStorage, intactos).
 * «Mío» aparece cuando el backend responde `stock-mio` (`mio.soportado`): lo que elige la cuenta, en su orden.
 * `stock` es la instancia compartida con la tira y el selector (un solo socket).
 */
export default function StockInventarioModal({ onClose, getToken, stock: stockCompartido, mio, tiraVisible, onTiraVisible }) {
  const conMio = Boolean(mio && mio.soportado);
  const misClaves = conMio ? mio.claves : [];
  const [vista, setVista] = useState(conMio && misClaves.length ? 'mio' : 'todo');
  const [eligiendo, setEligiendo] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState('todas');
  const [personalizar, setPersonalizar] = useState(false);
  const [ocultos, setOcultos] = useState(leerOcultos);
  const propio = useStockOperativo({ activo: !stockCompartido, claves: null, getToken });
  const stock = stockCompartido || propio;
  const conectado = stock.conectado !== false;

  const lista = useMemo(() => {
    const q = norm(busqueda);
    const base = vista === 'mio' ? itemsDeClaves(stock.items, misClaves) : (stock.items || []);
    return base.filter((it) => {
      if (vista === 'todo' && !personalizar && ocultos.has(String(it.clave))) return false;
      if (familia !== 'todas' && it.familiaId !== familia) return false;
      if (!q) return true;
      return norm(it.nombre).includes(q) || norm(it.familia).includes(q);
    });
  }, [stock.items, misClaves, vista, busqueda, familia, ocultos, personalizar]);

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
    flexShrink: 0,
  });
  const btn = (on) => ({ minHeight: 56, padding: '0 16px', borderRadius: 14, border: 0, background: on ? '#d4af37' : '#1c1c2b', color: on ? '#1a1200' : '#fff', fontSize: 16, fontWeight: 800, cursor: 'pointer' });

  return (
    <div
      role="dialog"
      aria-label="Stock de inventario"
      style={{ position: 'fixed', inset: 0, zIndex: 80, background: '#0a0a0f', display: 'flex', flexDirection: 'column', color: '#fff' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px', borderBottom: '1px solid #26263a', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 28 }}>Stock</strong>
        {conMio && !eligiendo ? (
          <div role="tablist" aria-label="Vista de stock" style={{ display: 'inline-flex', gap: 6, padding: 4, borderRadius: 16, background: '#14141f' }}>
            <button type="button" role="tab" aria-selected={vista === 'mio'} className="stk-btn" onClick={() => { setVista('mio'); setPersonalizar(false); }} style={btn(vista === 'mio')}>Mío</button>
            <button type="button" role="tab" aria-selected={vista === 'todo'} className="stk-btn" onClick={() => setVista('todo')} style={btn(vista === 'todo')}>Todo</button>
          </div>
        ) : null}
        <span style={{ flex: 1 }} />
        {!conectado && (
          <span className="stk-aviso">
            <FormaStock estado="desconectado" />
            Sin conexión{stock.actualizado ? ` · ${horaStock(stock.actualizado)}` : ''}
          </span>
        )}
        {conMio && typeof onTiraVisible === 'function' && misClaves.length ? (
          <button type="button" role="switch" aria-checked={Boolean(tiraVisible)} className="stk-btn" onClick={() => onTiraVisible(!tiraVisible)} style={btn(false)}>
            Mostrar en barra: {tiraVisible ? 'Sí' : 'No'}
          </button>
        ) : null}
        {conMio && (vista === 'mio' || eligiendo) ? (
          <button type="button" className="stk-btn" onClick={() => setEligiendo((v) => !v)} style={btn(eligiendo)}>{eligiendo ? 'Listo' : 'Elegir productos'}</button>
        ) : null}
        {vista === 'todo' && !eligiendo ? (
          <button type="button" className="stk-btn" onClick={() => setPersonalizar((v) => !v)} style={btn(personalizar)}>{personalizar ? 'Listo' : 'Personalizar'}</button>
        ) : null}
        <button type="button" className="stk-btn" onClick={onClose} style={{ ...btn(true), minWidth: 72, fontSize: 18 }}>Cerrar</button>
      </div>

      {eligiendo ? (
        <div style={{ overflow: 'auto', flex: 1, padding: '16px 18px 24px' }}>
          <StockInventarioSelector
            configVisual={{ stockInventarioClaves: misClaves }}
            guardar={(p) => { if (p.stockInventarioClaves) mio.guardar(p.stockInventarioClaves); }}
            stock={stock}
            max={mio.max}
            catalogo={mio.catalogo}
            conInterruptor={false}
            error={mio.error}
          />
        </div>
      ) : (
        <>
          <div style={{ padding: '14px 18px 8px' }}>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre"
              aria-label="Buscar por nombre"
              style={{ width: '100%', boxSizing: 'border-box', minHeight: 56, background: '#14141f', color: '#fff', border: '1px solid #3a3a52', borderRadius: 14, padding: '0 16px', fontSize: 20 }}
            />
          </div>
          <div style={{ display: 'flex', gap: 10, padding: '8px 18px 14px', overflowX: 'auto' }}>
            <button type="button" onClick={() => setFamilia('todas')} style={chip(familia === 'todas')}>Todas</button>
            {(stock.familias || []).map((f) => (
              <button key={f.id} type="button" onClick={() => setFamilia(f.id)} style={chip(familia === f.id)}>{f.nombre}</button>
            ))}
          </div>
          {stock.error ? <p style={{ color: '#fda4af', padding: '0 18px', fontSize: 16 }}>{stock.error}</p> : null}
          <div style={{ overflow: 'auto', flex: 1, padding: '0 18px 24px' }}>
            {!stock.listo && !stock.error ? <p style={{ color: '#a0a0b8', fontSize: 18, padding: 12 }}>Cargando…</p> : null}
            {stock.listo && !lista.length ? (
              vista === 'mio' && !misClaves.length ? (
                <p style={{ color: '#a0a0b8', fontSize: 16, padding: 16 }}>Aún no eliges productos. Pulsa «Elegir productos» y marca los que quieres ver mientras cocinas.</p>
              ) : (
                <p style={{ color: '#a0a0b8', fontSize: 16, padding: 16 }}>
                  {vista === 'todo' ? 'No hay productos visibles. Pulsa Personalizar para elegirlos.' : 'No hay productos con ese filtro.'}
                </p>
              )
            ) : null}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
              {stock.listo && lista.map((it) => {
                const oculto = ocultos.has(String(it.clave));
                const tarjeta = (
                  <StockChip
                    item={it}
                    estado={estadoStock(it, { conectado })}
                    tamano="tv"
                    subtitulo={personalizar ? `${it.familia || ''} · ${oculto ? 'Oculto' : 'Visible'}` : it.familia}
                    style={{ width: '100%', minHeight: 96, opacity: personalizar && oculto ? 0.45 : undefined }}
                  />
                );
                return personalizar && vista === 'todo' ? (
                  <button key={it.clave} type="button" className="stk-btn" aria-pressed={!oculto} onClick={() => alternar(it.clave)} style={{ padding: 0, border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
                    {tarjeta}
                  </button>
                ) : <div key={it.clave}>{tarjeta}</div>;
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
