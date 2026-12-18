import React, { useMemo, useState } from 'react';
import { useStockOperativo } from './useStockOperativo';
import { estadoBase } from './estadoStock';
import { FormaStock } from './StockChip';
import { estiloStockPantalla } from './StockInventarioFranja';
import './stockChip.css';

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function textoFila(it) {
  const e = estadoBase(it);
  if (e === 'sinDato') return 'SIN DATO hoy';
  if (e === 'agotado') return 'AGOTADO';
  return `${it.texto || ''} ${it.unidad || ''}${e === 'bajo' ? ' · BAJO' : ''}`.trim();
}

function CuadroPropio({ nombre, look, boton, sec, acento, onPatch, onQuitar }) {
  const paso = (campo, valor, delta, min, maximo) => onPatch({ [campo]: Math.min(maximo, Math.max(min, valor + delta)) });
  return (
    <div style={{ margin: '0 0 12px', padding: 12, borderRadius: 12, border: `1px solid ${acento}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <strong style={{ flex: 1, fontSize: 15 }}>Solo {nombre}</strong>
        <button type="button" className="stk-btn" onClick={onQuitar} style={{ ...boton, padding: '0 12px' }}>Igual que todos</button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {[
          ['Tamaño', 'tam', look.tam, 14, 48],
          ['Letra', 'letra', look.letra, 12, 40],
          ['Número', 'numero', look.numero, 14, 56],
          ['Grosor', 'grosor', look.grosor, 1, 8],
          ['AGOTADO', 'agotadoTam', look.agotadoTam, 10, 48],
        ].map(([etiqueta, campo, valor, min, maximo]) => (
          <div key={campo} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 72, fontSize: 14, fontWeight: 700 }}>{etiqueta}</span>
            <button type="button" className="stk-btn" aria-label={`Bajar ${etiqueta} de ${nombre}`} onClick={() => paso(campo, valor, -1, min, maximo)} style={boton}>−</button>
            <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 800 }}>{valor}</span>
            <button type="button" className="stk-btn" aria-label={`Subir ${etiqueta} de ${nombre}`} onClick={() => paso(campo, valor, 1, min, maximo)} style={boton}>+</button>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
        {[
          ['Letra', 'colorLetra', look.colorLetra],
          ['Fondo', 'colorFondo', look.colorFondo],
          ['Borde', 'colorBorde', look.colorBorde],
          ['AGOTADO', 'agotadoColor', look.agotadoColor],
        ].map(([etiqueta, campo, valor]) => (
          <label key={campo} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700 }}>
            {etiqueta}
            <input type="color" value={valor} aria-label={`${etiqueta} de ${nombre}`} onChange={(e) => onPatch({ [campo]: e.target.value })} style={{ width: 44, height: 36, padding: 0, border: 0, background: 'transparent' }} />
          </label>
        ))}
      </div>
      <p style={{ margin: 0, color: sec, fontSize: 13 }}>
        {look.propio ? 'Este cuadro tiene estilo propio.' : 'Todavía usa el estilo de todos. El primer cambio lo separa.'}
      </p>
    </div>
  );
}

/**
 * «Elige tus productos». Lo usan el monitor (perfil de la cocinera) y el KDS («mi stock»).
 * `max` corta la selección con aviso; `catalogo` (lista del admin) acota lo elegible; `stock` comparte la instancia del modal.
 */
export default function StockInventarioSelector({
  configVisual,
  guardar,
  getToken,
  colorFondo,
  colorTexto,
  colorSec,
  colorAcento,
  stock: stockCompartido,
  max = 40,
  catalogo = null,
  conInterruptor = true,
  aspectoPantalla = false,
  error = '',
}) {
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState('todas');
  const [ajusteClave, setAjusteClave] = useState('');
  const propio = useStockOperativo({ activo: !stockCompartido, claves: null, getToken });
  const stock = stockCompartido || propio;
  const texto = colorTexto || '#fff';
  const sec = colorSec || '#9ca3af';
  const acento = colorAcento || '#d4af37';
  const activo = configVisual.stockInventarioActivo === true;
  const elegidas = Array.isArray(configVisual.stockInventarioClaves) ? configVisual.stockInventarioClaves : [];
  const lleno = elegidas.length >= max;
  const look = estiloStockPantalla(configVisual);
  const cuadros = configVisual.stockCuadros && typeof configVisual.stockCuadros === 'object' ? configVisual.stockCuadros : {};
  const paso = (clave, valor, delta, min, maximo) => guardar({ [clave]: Math.min(maximo, Math.max(min, valor + delta)) });
  const ponerCuadro = (claveProducto, patch) => {
    const prev = cuadros[claveProducto] && typeof cuadros[claveProducto] === 'object' ? cuadros[claveProducto] : {};
    guardar({ stockCuadros: { ...cuadros, [claveProducto]: { ...prev, ...patch } } });
  };
  const quitarCuadro = (claveProducto) => {
    const next = { ...cuadros };
    delete next[claveProducto];
    guardar({ stockCuadros: next });
    setAjusteClave('');
  };

  // Catálogo del admin (vacío o ausente = todo). Lo del catálogo que hoy no trae stock se ve como «sin dato» y se puede elegir.
  const todos = useMemo(() => {
    const items = stock.items || [];
    if (!Array.isArray(catalogo) || !catalogo.length) return items;
    const porClave = {};
    items.forEach((it) => { porClave[it.clave] = it; });
    return catalogo.map((c) => porClave[c.clave] || { ...c, disponible: false, texto: '' });
  }, [stock.items, catalogo]);
  const porClave = useMemo(() => {
    const map = {};
    todos.forEach((it) => { map[it.clave] = it; });
    return map;
  }, [todos]);
  const familias = useMemo(() => {
    const vistas = new Set(todos.map((it) => it.familiaId));
    return (stock.familias || []).filter((f) => vistas.has(f.id));
  }, [todos, stock.familias]);
  const lista = useMemo(() => {
    const q = norm(busqueda);
    return todos.filter((it) => {
      if (familia !== 'todas' && it.familiaId !== familia) return false;
      if (!q) return true;
      return norm(it.nombre).includes(q) || norm(it.familia).includes(q);
    });
  }, [todos, busqueda, familia]);

  const alternar = (clave) => {
    if (elegidas.includes(clave)) {
      guardar({ stockInventarioClaves: elegidas.filter((c) => c !== clave) });
    } else if (!lleno) {
      guardar({ stockInventarioClaves: elegidas.concat(clave) });
    }
  };

  const mover = (clave, dir) => {
    const i = elegidas.indexOf(clave);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= elegidas.length) return;
    const next = elegidas.slice();
    next[i] = next[j];
    next[j] = clave;
    guardar({ stockInventarioClaves: next });
  };

  const inp = {
    background: colorFondo || '#0a0a0f',
    color: texto,
    border: `1px solid ${acento}55`,
    borderRadius: 10,
    padding: '0 12px',
    minHeight: 44,
    fontSize: 16,
  };
  const boton = { minWidth: 44, minHeight: 44, borderRadius: 10, border: `1px solid ${acento}44`, background: 'transparent', color: texto, fontSize: 16, fontWeight: 700, cursor: 'pointer' };
  const chipFam = (on) => ({ ...boton, padding: '0 14px', flexShrink: 0, background: on ? acento : 'transparent', color: on ? '#1a1200' : texto, border: on ? `2px solid ${acento}` : boton.border });

  return (
    <div style={{ width: '100%', color: texto }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 18, flex: 1 }}>Mi stock en pantalla</strong>
        {conInterruptor ? (
          <button
            type="button"
            role="switch"
            aria-checked={activo}
            className="stk-btn"
            onClick={() => guardar({ stockInventarioActivo: !activo })}
            style={{ ...boton, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '0 14px', borderColor: activo ? acento : `${acento}44` }}
          >
            <span aria-hidden="true" style={{ width: 40, height: 24, borderRadius: 999, background: activo ? acento : '#3a3a52', position: 'relative', flexShrink: 0 }}>
              <span style={{ position: 'absolute', top: 3, left: 3, width: 18, height: 18, borderRadius: 999, background: '#fff', transform: activo ? 'translateX(16px)' : 'none', transition: 'transform 200ms cubic-bezier(0.23, 1, 0.32, 1)' }} />
            </span>
            Mostrar mi stock en la pantalla
          </button>
        ) : null}
      </div>

      {aspectoPantalla ? (
      <div style={{ margin: '4px 0 14px', padding: 12, borderRadius: 12, border: '1px solid #26263a', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <strong style={{ fontSize: 16 }}>Cuadro en pantalla</strong>
        <p style={{ margin: 0, color: sec, fontSize: 14, lineHeight: 1.35 }}>
          En Ver cocina y en Distribuir los cuadros van pegados, con esquinas redondas.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ minWidth: 72, fontSize: 14, fontWeight: 700 }}>Lugar</span>
          {[
            ['arriba', 'Arriba'],
            ['abajo', 'Abajo'],
          ].map(([valor, etiqueta]) => {
            const on = (configVisual.stockPosicion === 'abajo' ? 'abajo' : 'arriba') === valor;
            return (
              <button
                key={valor}
                type="button"
                className="stk-btn"
                aria-pressed={on}
                onClick={() => guardar({ stockPosicion: valor })}
                style={chipFam(on)}
              >
                {etiqueta}
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {[
            ['Tamaño', 'stockCuadroTam', look.tam, 14, 48],
            ['Letra', 'stockLetraTam', look.letra, 12, 40],
            ['Número', 'stockNumeroTam', look.numero, 14, 56],
            ['Grosor', 'stockGrosor', look.grosor, 1, 8],
            ['AGOTADO', 'stockAgotadoTam', look.agotadoTam, 10, 48],
          ].map(([etiqueta, clave, valor, min, maximo]) => (
            <div key={clave} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ minWidth: 72, fontSize: 14, fontWeight: 700 }}>{etiqueta}</span>
              <button type="button" className="stk-btn" aria-label={`Bajar ${etiqueta}`} onClick={() => paso(clave, valor, -1, min, maximo)} style={boton}>−</button>
              <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 800 }}>{valor}</span>
              <button type="button" className="stk-btn" aria-label={`Subir ${etiqueta}`} onClick={() => paso(clave, valor, 1, min, maximo)} style={boton}>+</button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          {[
            ['Letra', 'stockColorLetra', look.colorLetra],
            ['Fondo', 'stockColorFondo', look.colorFondo],
            ['Borde', 'stockColorBorde', look.colorBorde],
            ['AGOTADO', 'stockAgotadoColor', look.agotadoColor],
          ].map(([etiqueta, clave, valor]) => (
            <label key={clave} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700 }}>
              {etiqueta}
              <input type="color" value={valor} aria-label={`Color de ${etiqueta}`} onChange={(e) => guardar({ [clave]: e.target.value })} style={{ width: 44, height: 36, padding: 0, border: 0, background: 'transparent' }} />
            </label>
          ))}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={look.alerta}
          className="stk-btn"
          onClick={() => guardar({ stockAlertaActiva: !look.alerta })}
          style={{ ...boton, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '0 14px', alignSelf: 'flex-start', borderColor: look.alerta ? acento : `${acento}44` }}
        >
          <span aria-hidden="true" style={{ width: 40, height: 24, borderRadius: 999, background: look.alerta ? acento : '#3a3a52', position: 'relative', flexShrink: 0 }}>
            <span style={{ position: 'absolute', top: 3, left: 3, width: 18, height: 18, borderRadius: 999, background: '#fff', transform: look.alerta ? 'translateX(16px)' : 'none', transition: 'transform 200ms cubic-bezier(0.23, 1, 0.32, 1)' }} />
          </span>
          Alerta cuando queda poco
        </button>
        {look.alerta ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 72, fontSize: 14, fontWeight: 700 }}>Mínimo</span>
            <button type="button" className="stk-btn" aria-label="Bajar mínimo de alerta" onClick={() => paso('stockAlertaMin', look.alertaMin, -1, 0, 99)} style={boton}>−</button>
            <span style={{ minWidth: 28, textAlign: 'center', fontWeight: 800 }}>{look.alertaMin}</span>
            <button type="button" className="stk-btn" aria-label="Subir mínimo de alerta" onClick={() => paso('stockAlertaMin', look.alertaMin, 1, 0, 99)} style={boton}>+</button>
            <span style={{ color: sec, fontSize: 13 }}>Parpadea si el stock es este número o menos.</span>
          </div>
        ) : null}
      </div>
      ) : null}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '0 0 8px' }}>
        <p style={{ margin: 0, fontSize: 16, fontWeight: 700, flex: 1 }}>Elegidos ({elegidas.length} de {max})</p>
        {elegidas.length ? (
          <button
            type="button"
            className="stk-btn"
            onClick={() => guardar(conInterruptor ? { stockInventarioClaves: [], stockInventarioActivo: false } : { stockInventarioClaves: [] })}
            style={{ ...boton, padding: '0 12px' }}
          >
            Limpiar
          </button>
        ) : null}
      </div>
      {lleno ? (
        <p role="status" style={{ margin: '0 0 8px', fontSize: 15, color: '#facc15' }}>
          Llegaste al máximo de {max}. Quita uno para agregar otro.
        </p>
      ) : null}
      {error ? <p role="alert" style={{ margin: '0 0 8px', fontSize: 15, color: '#fda4af' }}>{error}</p> : null}
      {!elegidas.length ? (
        <p style={{ margin: '0 0 10px', color: sec, fontSize: 15 }}>
          Aún no eliges productos. Marca los que quieres ver mientras cocinas.
        </p>
      ) : (
        <ol style={{ listStyle: 'none', margin: '0 0 12px', padding: 0, border: '1px solid #26263a', borderRadius: 10 }}>
          {elegidas.map((clave, idx) => {
            const it = porClave[clave] || { clave, nombre: clave, disponible: false };
            const e = estadoBase(it);
            return (
              <li key={clave} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '2px 8px', borderBottom: '1px solid #26263a', fontSize: 16, opacity: idx >= max ? 0.5 : 1 }}>
                <span style={{ width: 24, color: sec, fontVariantNumeric: 'tabular-nums' }}>{idx + 1}</span>
                <span className={`stk-tono--${e}`} style={{ display: 'inline-flex' }}><FormaStock estado={e} /></span>
                <span style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>{it.nombre}</span>
                <span style={{ color: sec, fontVariantNumeric: 'tabular-nums' }}>{textoFila(it)}</span>
                <button type="button" className="stk-btn" aria-label={`Subir ${it.nombre}`} onClick={() => mover(clave, -1)} disabled={idx === 0} style={{ ...boton, opacity: idx === 0 ? 0.35 : 1 }}>↑</button>
                <button type="button" className="stk-btn" aria-label={`Bajar ${it.nombre}`} onClick={() => mover(clave, 1)} disabled={idx === elegidas.length - 1} style={{ ...boton, opacity: idx === elegidas.length - 1 ? 0.35 : 1 }}>↓</button>
                <button type="button" className="stk-btn" onClick={() => alternar(clave)} style={{ ...boton, padding: '0 12px', color: '#fda4af' }}>Quitar</button>
                {aspectoPantalla ? (
                  <button type="button" className="stk-btn" onClick={() => setAjusteClave(ajusteClave === clave ? '' : clave)} style={{ ...boton, padding: '0 12px', background: ajusteClave === clave ? acento : 'transparent', color: ajusteClave === clave ? '#1a1200' : texto }}>
                    Este cuadro
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
      {aspectoPantalla && ajusteClave && elegidas.includes(ajusteClave) ? (
        <CuadroPropio
          nombre={(porClave[ajusteClave] && porClave[ajusteClave].nombre) || ajusteClave}
          look={estiloStockPantalla(configVisual, ajusteClave)}
          boton={boton}
          sec={sec}
          acento={acento}
          onPatch={(patch) => ponerCuadro(ajusteClave, patch)}
          onQuitar={() => quitarCuadro(ajusteClave)}
        />
      ) : null}

      <input
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar producto"
        aria-label="Buscar producto"
        style={{ ...inp, width: '100%', boxSizing: 'border-box', marginBottom: 8 }}
      />
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 8 }}>
        <button type="button" className="stk-btn" onClick={() => setFamilia('todas')} style={chipFam(familia === 'todas')}>Todas</button>
        {familias.map((f) => (
          <button key={f.id} type="button" className="stk-btn" onClick={() => setFamilia(f.id)} style={chipFam(familia === f.id)}>{f.nombre}</button>
        ))}
      </div>
      {!stock.conectado ? (
        <p style={{ color: '#fbbf24', fontSize: 15, margin: '0 0 6px' }}>Sin conexión, no se puede cargar la lista nueva.</p>
      ) : null}
      <div style={{ maxHeight: 300, overflow: 'auto', border: '1px solid #26263a', borderRadius: 10, opacity: stock.conectado ? 1 : 0.55 }}>
        {stock.listo && !lista.length ? (
          <p style={{ color: sec, fontSize: 15, padding: 12, margin: 0 }}>
            {busqueda ? `No hay productos con "${busqueda}". Revisa la familia elegida.` : 'No hay productos para elegir.'}
          </p>
        ) : null}
        {lista.map((it) => {
          const marcado = elegidas.includes(it.clave);
          const apagado = !marcado && lleno;
          const e = estadoBase(it);
          return (
            <label key={it.clave} style={{ display: 'flex', gap: 12, alignItems: 'center', minHeight: 48, padding: '0 12px', fontSize: 16, borderBottom: '1px solid #26263a', cursor: apagado ? 'not-allowed' : 'pointer', opacity: apagado ? 0.45 : 1 }}>
              <input type="checkbox" checked={marcado} disabled={apagado} onChange={() => alternar(it.clave)} style={{ width: 24, height: 24, accentColor: acento, flexShrink: 0 }} />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 700 }}>{it.nombre}</span>
              <span style={{ color: sec, fontSize: 14 }}>{it.familia}</span>
              <span className={`stk-tono--${e}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontVariantNumeric: 'tabular-nums' }}>
                <FormaStock estado={e} />
                <span className="stk-num" style={{ fontSize: 16 }}>{textoFila(it)}</span>
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
