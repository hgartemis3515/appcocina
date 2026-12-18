import React, { useEffect, useMemo, useRef, useState } from 'react';
import { horaStock, tokenCocina, useStockOperativo } from './useStockOperativo';
import { getServerBaseUrl } from '../../config/apiConfig';
import {
  FONDOS,
  FONDOS_NUBE,
  BORDES_NUBE,
  LETRAS_NUBE,
  TAMS_LETRA,
  TAMS_NUMERO,
  TAMS_NUBE,
  GROSORES_NUBE,
  TINTAS,
  estiloDe,
  MAX_NUBE,
  guardarVista,
  leerVista,
  nubeEstiloVacio,
  ordenarItems,
  pasoTam,
  reordenarVisible,
  sanearVista,
  tintaLegible,
  vistaDesdeServidor,
  vistaTieneCambios,
} from './stockModalVista';
import { estadoStock, itemsDeClaves } from './estadoStock';
import StockChip from './StockChip';
import StockInventarioSelector from './StockInventarioSelector';
import './stockChip.css';

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function esStockBajo(it) {
  if (!it || it.disponible === false) return false;
  if (it.stockBajo === true) return true;
  const q = Number(it.queda);
  return Number.isFinite(q) && q > 0.0004 && q <= 2.0004;
}

function colorNumeroAuto(it) {
  if (!it || it.disponible === false) return '#fbbf24';
  if (esStockBajo(it) || String(it.texto) === '0' || String(it.texto).indexOf('No hay stock') === 0) return '#facc15';
  return '#8ee4d4';
}

function Muestras({ opciones, valor, onElegir, extra }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {extra}
      {opciones.map((op) => {
        const activo = String(valor || '').toLowerCase() === op.valor;
        return (
          <button
            key={op.id}
            type="button"
            aria-label={op.nombre}
            title={op.nombre}
            onClick={() => onElegir(op.valor)}
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: op.valor,
              border: activo ? '3px solid #d4af37' : '2px solid #5a5a72',
              boxShadow: activo ? '0 0 0 2px #1a1200 inset' : 'none',
              cursor: 'pointer',
            }}
          />
        );
      })}
    </div>
  );
}

function Paso({ etiqueta, valor, onMenos, onMas }) {
  const btn = {
    width: 48,
    height: 48,
    borderRadius: 12,
    border: 0,
    background: '#1c1c2b',
    color: '#f4f1ea',
    fontSize: 22,
    fontWeight: 800,
    cursor: 'pointer',
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ minWidth: 92, fontSize: 14, fontWeight: 800, color: '#c8c4b8' }}>{etiqueta}</span>
      <button type="button" aria-label={`Bajar ${etiqueta}`} onClick={onMenos} style={btn}>−</button>
      <span style={{ minWidth: 36, textAlign: 'center', fontSize: 18, fontWeight: 800 }}>{valor}</span>
      <button type="button" aria-label={`Subir ${etiqueta}`} onClick={onMas} style={btn}>+</button>
    </div>
  );
}

export default function StockInventarioModal({ onClose, getToken, stock: stockCompartido, mio, tiraVisible, onTiraVisible }) {
  const conMio = Boolean(mio && mio.soportado);
  const misClaves = conMio ? (mio.claves || []) : [];
  const [busqueda, setBusqueda] = useState('');
  const [familia, setFamilia] = useState('todas');
  const [personalizar, setPersonalizar] = useState(false);
  const [modo, setModo] = useState(conMio && misClaves.length ? 'mio' : 'todo');
  const [eligiendo, setEligiendo] = useState(false);
  const [vista, setVista] = useState(leerVista);
  const [ajusteClave, setAjusteClave] = useState('');
  const [familiaEdit, setFamiliaEdit] = useState(null);
  const [nuevaFamilia, setNuevaFamilia] = useState('');
  const [agregando, setAgregando] = useState('');
  const [busquedaSuelto, setBusquedaSuelto] = useState('');
  const [familiaError, setFamiliaError] = useState('');
  const [sobre, setSobre] = useState('');
  const [vistaError, setVistaError] = useState('');
  const arrastre = useRef('');
  const migradoRef = useRef(false);
  const secuenciaRef = useRef(0);
  const pendientesRef = useRef(0);
  const propio = useStockOperativo({ activo: !stockCompartido, claves: null, getToken });
  const stock = stockCompartido || propio;
  const conectado = stock.conectado !== false;

  const guardarVistaServidor = async (next) => {
    const limpia = guardarVista(next);
    const my = ++secuenciaRef.current;
    pendientesRef.current += 1;
    setVistaError('');
    try {
      const token = tokenCocina(getToken);
      const res = await fetch(`${getServerBaseUrl()}/api/inventario/stock-modal`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(limpia),
      });
      const data = await res.json().catch(() => ({}));
      if (my !== secuenciaRef.current) return;
      if (!res.ok || data.success === false) throw new Error(data.error || 'No se pudo guardar la vista');
      if (data.modal) guardarVista(vistaDesdeServidor(data.modal));
    } catch (error) {
      if (my !== secuenciaRef.current) return;
      setVistaError(error.message || 'No se pudo guardar la vista del Stock');
    } finally {
      pendientesRef.current = Math.max(0, pendientesRef.current - 1);
    }
  };

  const commit = (next) => {
    const limpia = sanearVista(next);
    setVista(limpia);
    guardarVistaServidor(limpia);
  };

  useEffect(() => {
    if (!stock.listo || pendientesRef.current > 0) return;
    if (stock.modalGuardado && stock.modal) {
      const remota = vistaDesdeServidor(stock.modal);
      setVista(remota);
      guardarVista(remota);
      return;
    }
    if (migradoRef.current) return;
    migradoRef.current = true;
    const local = leerVista();
    if (vistaTieneCambios(local)) {
      setVista(local);
      guardarVistaServidor(local);
    } else if (stock.modal) {
      setVista(vistaDesdeServidor(stock.modal));
    }
  }, [stock.listo, stock.modalGuardado, stock.modal]);

  const todos = useMemo(
    () => ordenarItems(stock.items || [], vista.orden),
    [stock.items, vista.orden]
  );
  const ocultos = useMemo(() => new Set(vista.ocultos || []), [vista.ocultos]);
  const nubeSet = useMemo(
    () => new Set((vista.nube || []).map((c) => String(c).toLowerCase())),
    [vista.nube]
  );
  const lista = useMemo(() => {
    const q = norm(busqueda);
    return todos.filter((it) => {
      if (!personalizar && ocultos.has(String(it.clave))) return false;
      if (familia !== 'todas' && it.familiaId !== familia) return false;
      if (!q) return true;
      return norm(it.nombre).includes(q) || norm(it.familia).includes(q);
    });
  }, [todos, busqueda, familia, ocultos, personalizar]);

  const listaMio = useMemo(() => {
    const q = norm(busqueda);
    return itemsDeClaves(stock.items || [], misClaves).filter((it) => {
      if (familia !== 'todas' && it.familiaId !== familia) return false;
      if (!q) return true;
      return norm(it.nombre).includes(q) || norm(it.familia).includes(q);
    });
  }, [stock.items, misClaves, busqueda, familia]);

  const sueltos = useMemo(() => {
    const q = norm(busquedaSuelto);
    return (stock.items || []).filter((it) => {
      if ((it.familiaId || 'suelto') !== 'suelto') return false;
      if (!q) return true;
      return norm(it.nombre).includes(q);
    });
  }, [stock.items, busquedaSuelto]);

  const secciones = useMemo(() => {
    const por = new Map();
    lista.forEach((it) => {
      const id = it.familiaId || 'suelto';
      if (!por.has(id)) por.set(id, []);
      por.get(id).push(it);
    });
    if (personalizar) {
      (stock.familias || []).forEach((f) => {
        if (f && f.propia && !por.has(f.id)) por.set(f.id, []);
      });
    }
    const ordenFam = (stock.familias || []).map((f) => f.id);
    const ids = ordenFam.filter((id) => por.has(id)).concat([...por.keys()].filter((id) => ordenFam.indexOf(id) === -1));
    return ids.map((id) => {
      const fam = (stock.familias || []).find((f) => f.id === id);
      return {
        id,
        nombre: fam ? fam.nombre : (id === 'suelto' ? 'Suelto' : id),
        propia: !!(fam && fam.propia),
        items: por.get(id) || [],
      };
    });
  }, [lista, stock.familias, personalizar]);

  const guardarFamilia = async (body) => {
    setFamiliaError('');
    try {
      const token = tokenCocina(getToken);
      const res = await fetch(`${getServerBaseUrl()}/api/inventario/stock-familias`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) throw new Error(data.error || 'No se pudo guardar la categoría');
      if (stock.refrescar) stock.refrescar();
    } catch (error) {
      setFamiliaError(error.message || 'No se pudo guardar la categoría');
    }
  };

  const mover = (clave, destino, visibles) => {
    const full = todos.map((it) => String(it.clave));
    const vis = (visibles || lista).map((it) => String(it.clave));
    const orden = reordenarVisible(full, vis, clave, destino);
    if (orden.join('|') === full.join('|')) return;
    commit({ ...vista, orden });
  };

  const paso = (clave, delta, hermanos) => {
    const visibles = (hermanos || lista).map((it) => String(it.clave));
    const i = visibles.indexOf(String(clave));
    const j = i + delta;
    if (i < 0 || j < 0 || j >= visibles.length) return;
    mover(clave, visibles[j], visibles);
  };

  const alternarOculto = (clave) => {
    const id = String(clave);
    const next = new Set(vista.ocultos || []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    commit({ ...vista, ocultos: Array.from(next) });
  };

  const alternarNube = (clave) => {
    const id = String(clave || '').trim().toLowerCase();
    const next = (vista.nube || []).map((c) => String(c).toLowerCase());
    const i = next.indexOf(id);
    if (i >= 0) next.splice(i, 1);
    else if (next.length >= MAX_NUBE) return;
    else next.push(id);
    commit({ ...vista, nube: next });
  };

  const ponerNube = (patch) => {
    const estilo = { ...estiloNube, ...patch };
    if (patch.colorFondo) estilo.colorLetra = tintaLegible(estilo.colorFondo, estilo.colorLetra);
    if (patch.colorLetra) estilo.colorLetra = tintaLegible(estilo.colorFondo, patch.colorLetra);
    commit({ ...vista, nubeEstilo: estilo });
  };

  const ponerModal = (patch) => {
    const modal = { ...vista.modal, ...patch };
    if (patch.colorCuadro) modal.colorLetra = tintaLegible(modal.colorCuadro, modal.colorLetra);
    if (patch.colorLetra) modal.colorLetra = tintaLegible(modal.colorCuadro, patch.colorLetra);
    commit({ ...vista, modal });
  };

  const ponerCuadro = (clave, patch) => {
    const id = String(clave);
    const previo = { ...(vista.cuadros[id] || {}) };
    const capa = { ...previo, ...patch };
    if (patch.colorCuadro) capa.colorLetra = tintaLegible(capa.colorCuadro || vista.modal.colorCuadro, capa.colorLetra || vista.modal.colorLetra);
    if (patch.colorLetra) capa.colorLetra = tintaLegible(capa.colorCuadro || vista.modal.colorCuadro, patch.colorLetra);
    Object.keys(capa).forEach((k) => {
      if (capa[k] == null) delete capa[k];
    });
    const cuadros = { ...vista.cuadros };
    if (Object.keys(capa).length) cuadros[id] = capa;
    else delete cuadros[id];
    commit({ ...vista, cuadros });
  };

  const quitarCuadro = (clave) => {
    const cuadros = { ...vista.cuadros };
    delete cuadros[String(clave)];
    commit({ ...vista, cuadros });
  };

  const restablecer = () => {
    commit({
      orden: [],
      ocultos: vista.ocultos || [],
      modal: {
        tamNombre: 18,
        tamNumero: 28,
        colorLetra: '#f4f1ea',
        colorCuadro: '#14141f',
        colorNumero: '',
        columnas: 0,
      },
      cuadros: {},
      nube: vista.nube || [],
      nubeEstilo: nubeEstiloVacio(),
    });
    setAjusteClave('');
  };

  const soltar = (event) => {
    const clave = arrastre.current;
    arrastre.current = '';
    setSobre('');
    if (!clave) return;
    const nodo = document.elementFromPoint(event.clientX, event.clientY);
    const card = nodo && nodo.closest ? nodo.closest('[data-clave]') : null;
    const destino = card && card.getAttribute('data-clave');
    if (destino) mover(clave, destino);
  };

  const pestana = (on) => ({
    minHeight: 56,
    padding: '0 16px',
    borderRadius: 14,
    border: 0,
    background: on ? '#d4af37' : '#1c1c2b',
    color: on ? '#1a1200' : '#f4f1ea',
    fontSize: 16,
    fontWeight: 800,
    cursor: 'pointer',
  });

  const chip = (activo) => ({
    minHeight: 48,
    padding: '0 16px',
    borderRadius: 14,
    border: activo ? '2px solid #d4af37' : '1px solid #3a3a52',
    background: activo ? '#d4af37' : '#1c1c2b',
    color: activo ? '#1a1200' : '#f4f1ea',
    fontSize: 15,
    fontWeight: 800,
    cursor: 'pointer',
  });

  const accion = {
    minHeight: 44,
    padding: '0 10px',
    borderRadius: 10,
    border: '1px solid #3a3a52',
    background: '#1c1c2b',
    color: '#f4f1ea',
    fontSize: 13,
    fontWeight: 800,
    cursor: 'pointer',
  };

  const columnas = Number(vista.modal.columnas) || 0;
  const estiloNube = vista.nubeEstilo || nubeEstiloVacio();

  const bloqueApariencia = (capa, cambiar) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#c8c4b8', marginBottom: 6 }}>Color del cuadro</div>
        <Muestras opciones={FONDOS} valor={capa.colorCuadro || ''} onElegir={(valor) => cambiar({ colorCuadro: valor })} />
      </div>
      <div>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#c8c4b8', marginBottom: 6 }}>Color de la letra</div>
        <Muestras opciones={TINTAS} valor={capa.colorLetra || ''} onElegir={(valor) => cambiar({ colorLetra: valor })} />
      </div>
      <div>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#c8c4b8', marginBottom: 6 }}>Color del número</div>
        <Muestras
          opciones={TINTAS}
          valor={capa.colorNumero || ''}
          onElegir={(valor) => cambiar({ colorNumero: valor })}
          extra={(
            <button
              type="button"
              onClick={() => cambiar({ colorNumero: '' })}
              style={{ ...chip(!capa.colorNumero), minHeight: 44 }}
            >
              Auto
            </button>
          )}
        />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        <Paso
          etiqueta="Letra"
          valor={capa.tamNombre || vista.modal.tamNombre}
          onMenos={() => cambiar({ tamNombre: pasoTam(TAMS_LETRA, capa.tamNombre || vista.modal.tamNombre, -1) })}
          onMas={() => cambiar({ tamNombre: pasoTam(TAMS_LETRA, capa.tamNombre || vista.modal.tamNombre, 1) })}
        />
        <Paso
          etiqueta="Número"
          valor={capa.tamNumero || vista.modal.tamNumero}
          onMenos={() => cambiar({ tamNumero: pasoTam(TAMS_NUMERO, capa.tamNumero || vista.modal.tamNumero, -1) })}
          onMas={() => cambiar({ tamNumero: pasoTam(TAMS_NUMERO, capa.tamNumero || vista.modal.tamNumero, 1) })}
        />
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-label="Stock de inventario"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 360,
        background: '#0a0a0f',
        display: 'flex',
        flexDirection: 'column',
        color: '#f4f1ea',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px', borderBottom: '1px solid #26263a', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 28 }}>Stock</strong>
        {conMio && !eligiendo ? (
          <div role="tablist" aria-label="Vista de stock" style={{ display: 'inline-flex', gap: 6, padding: 4, borderRadius: 16, background: '#14141f' }}>
            <button type="button" role="tab" aria-selected={modo === 'mio'} onClick={() => { setModo('mio'); setPersonalizar(false); }} style={pestana(modo === 'mio')}>Mío</button>
            <button type="button" role="tab" aria-selected={modo === 'todo'} onClick={() => setModo('todo')} style={pestana(modo === 'todo')}>Todo</button>
          </div>
        ) : null}
        <span style={{ flex: 1 }} />
        {!stock.conectado && (
          <span style={{ color: '#fbbf24', fontSize: 16, fontWeight: 700 }}>
            Sin conexión{stock.actualizado ? ` · ${horaStock(stock.actualizado)}` : ''}
          </span>
        )}
        {conMio && typeof onTiraVisible === 'function' && misClaves.length ? (
          <button type="button" role="switch" aria-checked={Boolean(tiraVisible)} onClick={() => onTiraVisible(!tiraVisible)} style={pestana(false)}>
            Mostrar en barra: {tiraVisible ? 'Sí' : 'No'}
          </button>
        ) : null}
        {conMio && (modo === 'mio' || eligiendo) ? (
          <button type="button" onClick={() => setEligiendo((v) => !v)} style={pestana(eligiendo)}>{eligiendo ? 'Listo' : 'Elegir productos'}</button>
        ) : null}
        {modo === 'todo' && !eligiendo ? (
          <button
            type="button"
            onClick={() => setPersonalizar((v) => !v)}
            style={{ minHeight: 56, padding: '0 16px', borderRadius: 14, border: 0, background: personalizar ? '#d4af37' : '#1c1c2b', color: personalizar ? '#1a1200' : '#f4f1ea', fontSize: 16, fontWeight: 800, cursor: 'pointer' }}
          >
            {personalizar ? 'Listo' : 'Personalizar'}
          </button>
        ) : null}
        <button type="button" onClick={onClose} style={{ minWidth: 72, minHeight: 56, borderRadius: 14, border: 0, background: '#d4af37', color: '#1a1200', fontSize: 18, fontWeight: 800, cursor: 'pointer' }}>Cerrar</button>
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
      ) : modo === 'mio' ? (
        <>
          <div style={{ padding: '14px 18px 8px' }}>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre"
              aria-label="Buscar por nombre"
              style={{ width: '100%', boxSizing: 'border-box', minHeight: 56, background: '#14141f', color: '#f4f1ea', border: '1px solid #3a3a52', borderRadius: 14, padding: '0 16px', fontSize: 20 }}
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
            {stock.listo && !listaMio.length ? (
              !misClaves.length ? (
                <p style={{ color: '#a0a0b8', fontSize: 16, padding: 16 }}>Aún no eliges productos. Pulsa «Elegir productos» y marca los que quieres ver mientras cocinas.</p>
              ) : (
                <p style={{ color: '#a0a0b8', fontSize: 16, padding: 16 }}>No hay productos con ese filtro.</p>
              )
            ) : null}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
              {stock.listo && listaMio.map((it) => (
                <div key={it.clave}>
                  <StockChip
                    item={it}
                    estado={estadoStock(it, { conectado })}
                    tamano="tv"
                    subtitulo={it.familia}
                    style={{ width: '100%', minHeight: 96 }}
                  />
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
      <>
      <div style={{ padding: '14px 18px 8px' }}>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre"
          style={{ width: '100%', boxSizing: 'border-box', minHeight: 56, background: '#14141f', color: '#f4f1ea', border: '1px solid #3a3a52', borderRadius: 14, padding: '0 16px', fontSize: 20 }}
        />
      </div>
      <div style={{ display: 'flex', gap: 10, padding: '8px 18px 14px', overflowX: 'auto' }}>
        <button type="button" onClick={() => setFamilia('todas')} style={chip(familia === 'todas')}>Todas</button>
        {(stock.familias || []).map((f) => (
          <button key={f.id} type="button" onClick={() => setFamilia(f.id)} style={{ ...chip(familia === f.id), flexShrink: 0 }}>{f.nombre}</button>
        ))}
      </div>
      {stock.error ? <p style={{ color: '#fda4af', padding: '0 18px', fontSize: 16 }}>{stock.error}</p> : null}
      {vistaError ? <p style={{ color: '#fda4af', padding: '0 18px', fontSize: 16 }}>{vistaError}</p> : null}
      <div style={{ overflow: 'auto', flex: 1, paddingBottom: 120 }}>
        {personalizar ? (
          <div style={{ margin: '0 18px 14px', padding: 14, borderRadius: 16, background: '#12121c', border: '1px solid #26263a', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800 }}>La nube</div>
                <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.35, color: '#c8c4b8' }}>
                  Lo que flota en Ver comandas. En cada producto toca «A la nube».
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {(vista.nube || []).map((clave) => {
                  const marcado = todos.find((row) => String(row.clave).toLowerCase() === clave);
                  return (
                    <button key={clave} type="button" onClick={() => alternarNube(clave)} style={chip(false)}>
                      {(marcado && marcado.nombre) || clave} · quitar
                    </button>
                  );
                })}
              </div>
              {!(vista.nube || []).length ? (
                <p style={{ margin: 0, fontSize: 14, color: '#8d8aa0' }}>Ninguno. Hasta {MAX_NUBE} productos.</p>
              ) : null}
              <Paso
                etiqueta="Tamaño"
                valor={estiloNube.tam}
                onMenos={() => ponerNube({ tam: pasoTam(TAMS_NUBE, estiloNube.tam, -1) })}
                onMas={() => ponerNube({ tam: pasoTam(TAMS_NUBE, estiloNube.tam, 1) })}
              />
              <Paso
                etiqueta="Grosor"
                valor={estiloNube.grosor}
                onMenos={() => ponerNube({ grosor: pasoTam(GROSORES_NUBE, estiloNube.grosor, -1) })}
                onMas={() => ponerNube({ grosor: pasoTam(GROSORES_NUBE, estiloNube.grosor, 1) })}
              />
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#c8c4b8', marginBottom: 6 }}>Color de la nube</div>
                <Muestras opciones={FONDOS_NUBE} valor={estiloNube.colorFondo} onElegir={(valor) => ponerNube({ colorFondo: valor })} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#c8c4b8', marginBottom: 6 }}>Color del borde</div>
                <Muestras opciones={BORDES_NUBE} valor={estiloNube.colorBorde} onElegir={(valor) => ponerNube({ colorBorde: valor })} />
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#c8c4b8', marginBottom: 6 }}>Color de la letra</div>
                <Muestras opciones={LETRAS_NUBE} valor={estiloNube.colorLetra} onElegir={(valor) => ponerNube({ colorLetra: valor })} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, borderTop: '1px solid #26263a', paddingTop: 14 }}>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800 }}>Los cuadros</div>
                <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: 1.35, color: '#c8c4b8' }}>
                  Cómo se ve esta pantalla. Arrastra el asa o usa Antes y Después.
                </p>
              </div>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#c8c4b8', marginBottom: 6 }}>Cuadros por fila</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {[{ id: 0, nombre: 'Auto' }, { id: 2, nombre: '2' }, { id: 3, nombre: '3' }, { id: 4, nombre: '4' }].map((op) => (
                    <button key={op.id} type="button" onClick={() => ponerModal({ columnas: op.id })} style={chip(columnas === op.id)}>{op.nombre}</button>
                  ))}
                </div>
              </div>
              {bloqueApariencia(vista.modal, ponerModal, false)}
              <p style={{ margin: 0, fontSize: 14, color: '#8d8aa0' }}>Toca «Este cuadro» en un producto para darle color y tamaño propios. Auto deja el número en menta, o en ámbar si queda poco.</p>
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const nombre = nuevaFamilia.trim();
                if (!nombre) return;
                guardarFamilia({ crear: { nombre } });
                setNuevaFamilia('');
              }}
              style={{ display: 'flex', gap: 8, flexWrap: 'wrap', borderTop: '1px solid #26263a', paddingTop: 14 }}
            >
              <input
                value={nuevaFamilia}
                onChange={(event) => setNuevaFamilia(event.target.value)}
                placeholder="Nueva categoría"
                aria-label="Nueva categoría"
                style={{ flex: '1 1 12rem', minHeight: 48, background: '#0a0a0f', color: '#f4f1ea', border: '1px solid #3a3a52', borderRadius: 12, padding: '0 12px', fontSize: 16 }}
              />
              <button type="submit" style={chip(true)}>Crear</button>
            </form>
            {familiaError ? <p style={{ margin: 0, color: '#fda4af', fontSize: 14 }}>{familiaError}</p> : null}
            <button type="button" onClick={restablecer} style={{ ...accion, alignSelf: 'flex-start', color: '#f3b4bc' }}>
              Restablecer estilo y orden
            </button>
          </div>
        ) : null}
        {!stock.listo && !stock.error ? <p style={{ color: '#a0a0b8', fontSize: 18, padding: 12 }}>Cargando…</p> : null}
        {stock.listo && !lista.length ? <p style={{ color: '#a0a0b8', fontSize: 16, padding: 16 }}>No hay productos visibles. Pulsa Personalizar para elegirlos.</p> : null}
        <div style={{
          display: 'grid',
          gridTemplateColumns: columnas > 0 ? `repeat(${columnas}, minmax(0, 1fr))` : 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: 0,
          borderTop: '1px solid #3a3a52',
          borderLeft: '1px solid #3a3a52',
        }}
        >
          {(personalizar ? secciones : [{ id: '_plano', plano: true, items: lista }]).map((sec) => (
            <React.Fragment key={sec.id}>
              {personalizar && !sec.plano ? (
                <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 12px', background: '#101018', borderRight: '1px solid #3a3a52', borderBottom: '1px solid #3a3a52' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    {familiaEdit && familiaEdit.id === sec.id ? (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault();
                          guardarFamilia({ renombrar: { id: sec.id, nombre: familiaEdit.nombre } });
                          setFamiliaEdit(null);
                        }}
                        style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}
                      >
                        <input
                          value={familiaEdit.nombre}
                          onChange={(event) => setFamiliaEdit({ id: sec.id, nombre: event.target.value })}
                          aria-label={'Nuevo nombre de ' + sec.nombre}
                          style={{ minHeight: 44, background: '#0a0a0f', color: '#f4f1ea', border: '1px solid #d4af37', borderRadius: 10, padding: '0 12px', fontSize: 16 }}
                        />
                        <button type="submit" style={chip(true)}>Guardar</button>
                      </form>
                    ) : (
                      <strong style={{ fontSize: 20 }}>{sec.nombre}</strong>
                    )}
                    <button type="button" onClick={() => setFamiliaEdit({ id: sec.id, nombre: sec.nombre })} style={accion}>Renombrar</button>
                    <button type="button" onClick={() => setAgregando(agregando === sec.id ? '' : sec.id)} style={{ ...accion, background: agregando === sec.id ? '#d4af37' : '#1c1c2b', color: agregando === sec.id ? '#1a1200' : '#f4f1ea' }}>
                      Agregar sueltos
                    </button>
                    {sec.propia ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('¿Eliminar ' + sec.nombre + '? Los productos vuelven a Suelto.')) guardarFamilia({ eliminar: sec.id });
                        }}
                        style={{ ...accion, color: '#f3b4bc' }}
                      >
                        Eliminar
                      </button>
                    ) : null}
                    <span style={{ color: '#8d8aa0', fontSize: 13 }}>{sec.items.length}</span>
                  </div>
                  {agregando === sec.id ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <input
                        value={busquedaSuelto}
                        onChange={(event) => setBusquedaSuelto(event.target.value)}
                        placeholder="Buscar suelto, por ejemplo Inca Kola"
                        style={{ minHeight: 48, background: '#0a0a0f', color: '#f4f1ea', border: '1px solid #3a3a52', borderRadius: 12, padding: '0 12px', fontSize: 16 }}
                      />
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {sueltos.map((it) => (
                          <button
                            key={it.clave}
                            type="button"
                            onClick={() => guardarFamilia({ poner: { claves: [it.clave], familiaId: sec.id } })}
                            style={accion}
                          >
                            {it.nombre}
                          </button>
                        ))}
                      </div>
                      {!sueltos.length ? <p style={{ margin: 0, color: '#8d8aa0', fontSize: 14 }}>No hay productos sueltos con ese nombre.</p> : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {sec.items.map((it) => {
            const id = String(it.clave);
            const oculto = ocultos.has(id);
            const look = estiloDe(vista, id, colorNumeroAuto(it));
            const texto = String(it.texto || '');
            const activo = ajusteClave === id;
            const recibiendo = sobre === id && arrastre.current && arrastre.current !== id;
            return (
              <div
                key={id}
                data-clave={id}
                style={{
                  minHeight: personalizar ? 148 : 96,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: '10px 12px',
                  background: look.fondo,
                  opacity: oculto ? 0.45 : 1,
                  border: 0,
                  borderRight: '1px solid #3a3a52',
                  borderBottom: '1px solid #3a3a52',
                  boxShadow: activo || recibiendo ? 'inset 0 0 0 3px #d4af37' : 'none',
                  minWidth: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  {personalizar ? (
                    <button
                      type="button"
                      aria-label={`Mover ${it.nombre}`}
                      title="Arrastra para cambiar de lugar"
                      onPointerDown={(event) => {
                        arrastre.current = id;
                        setSobre(id);
                        event.currentTarget.setPointerCapture(event.pointerId);
                      }}
                      onPointerMove={(event) => {
                        if (arrastre.current !== id) return;
                        const nodo = document.elementFromPoint(event.clientX, event.clientY);
                        const card = nodo && nodo.closest ? nodo.closest('[data-clave]') : null;
                        const destino = card ? card.getAttribute('data-clave') || '' : '';
                        setSobre((prev) => (prev === destino ? prev : destino));
                      }}
                      onPointerUp={soltar}
                      onPointerCancel={soltar}
                      style={{
                        width: 48,
                        height: 56,
                        flexShrink: 0,
                        borderRadius: 12,
                        border: '1px solid #5a5a72',
                        background: '#0a0a0f',
                        color: '#f4f1ea',
                        cursor: 'grab',
                        touchAction: 'none',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                      }}
                    >
                      <span style={{ width: 18, height: 2, background: '#f4f1ea', borderRadius: 2 }} />
                      <span style={{ width: 18, height: 2, background: '#f4f1ea', borderRadius: 2 }} />
                      <span style={{ width: 18, height: 2, background: '#f4f1ea', borderRadius: 2 }} />
                    </button>
                  ) : null}
                  <span style={{ minWidth: 0, flex: '1 1 auto' }}>
                    <span style={{ display: 'block', fontWeight: 800, fontSize: look.tamNombre, lineHeight: 1.2, color: look.letra, overflowWrap: 'anywhere' }}>{it.nombre}</span>
                    <span style={{ display: 'block', marginTop: 4, fontSize: 13, color: look.letra, opacity: 0.72 }}>
                      {it.familia}{personalizar ? (oculto ? ' · Oculto' : ' · Visible') : ''}{personalizar && nubeSet.has(id.toLowerCase()) ? ' · En la nube' : ''}{look.propio ? ' · Propio' : ''}
                    </span>
                  </span>
                  <span style={{ flex: '0 1 46%', minWidth: 0, textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontSize: texto.length > 6 ? Math.max(15, look.tamNumero - 8) : look.tamNumero, fontWeight: 800, lineHeight: 1.15, color: look.colorNumero, overflowWrap: 'anywhere' }}>
                    {texto}
                    {it.unidad ? <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: look.letra, opacity: 0.72 }}>{it.unidad}</span> : null}
                  </span>
                </div>
                {personalizar ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, position: 'relative', zIndex: 1 }}>
                    <button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => alternarOculto(id)} style={accion}>{oculto ? 'Mostrar' : 'Ocultar'}</button>
                    <button
                      type="button"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => alternarNube(id)}
                      disabled={!nubeSet.has(id.toLowerCase()) && (vista.nube || []).length >= MAX_NUBE}
                      style={{
                        ...accion,
                        background: nubeSet.has(id.toLowerCase()) ? '#d4af37' : '#1c1c2b',
                        color: nubeSet.has(id.toLowerCase()) ? '#1a1200' : '#f4f1ea',
                        border: nubeSet.has(id.toLowerCase()) ? '1px solid #d4af37' : accion.border,
                      }}
                    >
                      {nubeSet.has(id.toLowerCase()) ? 'En la nube' : 'A la nube'}
                    </button>
                    <button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => paso(id, -1, sec.items)} style={accion}>Antes</button>
                    <button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => paso(id, 1, sec.items)} style={accion}>Después</button>
                    <button type="button" onPointerDown={(event) => event.stopPropagation()} onClick={() => setAjusteClave(activo ? '' : id)} style={{ ...accion, background: activo ? '#d4af37' : '#1c1c2b', color: activo ? '#1a1200' : '#f4f1ea' }}>Este cuadro</button>
                  </div>
                ) : null}
                {personalizar && activo ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 10, borderRadius: 12, background: '#12121c', color: '#f4f1ea' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                      <strong style={{ fontSize: 14 }}>Solo este cuadro</strong>
                      <button type="button" onClick={() => { quitarCuadro(id); setAjusteClave(''); }} style={accion}>Igual que todos</button>
                    </div>
                    {bloqueApariencia(
                      {
                        colorCuadro: (vista.cuadros[id] && vista.cuadros[id].colorCuadro) || vista.modal.colorCuadro,
                        colorLetra: (vista.cuadros[id] && vista.cuadros[id].colorLetra) || vista.modal.colorLetra,
                        colorNumero: vista.cuadros[id] && vista.cuadros[id].colorNumero != null ? vista.cuadros[id].colorNumero : vista.modal.colorNumero,
                        tamNombre: (vista.cuadros[id] && vista.cuadros[id].tamNombre) || vista.modal.tamNombre,
                        tamNumero: (vista.cuadros[id] && vista.cuadros[id].tamNumero) || vista.modal.tamNumero,
                      },
                      (patch) => ponerCuadro(id, patch)
                    )}
                  </div>
                ) : null}
              </div>
            );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
      </>
      )}
    </div>
  );
}
