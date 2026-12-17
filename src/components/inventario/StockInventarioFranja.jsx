import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { horaStock, useStockOperativo } from './useStockOperativo';
import { estadoBase, estadoStock, itemsDeClaves } from './estadoStock';
import StockChip, { FormaStock } from './StockChip';

const MAX_ANIMADOS = 5; // más cambios juntos (reconexión, cierre de día) se aplican sin animar

/**
 * Franja de stock elegido. Orden estable (el de la persona), sin scroll horizontal:
 * hasta `filas` filas y lo que no entra se resume en «+N más».
 * `stock` permite compartir una sola instancia de useStockOperativo con el modal y el selector.
 */
export default function StockInventarioFranja({
  claves,
  getToken,
  colorTexto,
  colorAcento,
  stock: stockCompartido,
  tamano = 'tv',
  filas = 2,
  onMas,
  acciones,
}) {
  const propio = useStockOperativo({ activo: !stockCompartido, claves, getToken });
  const stock = stockCompartido || propio;
  const items = itemsDeClaves(stock.items, claves);
  const conectado = stock.conectado !== false;

  // Animar solo lo que cambió de verdad, y nada si cambió más de MAX_ANIMADOS.
  const previos = useRef({});
  let cambios = 0;
  items.forEach((it) => {
    const p = previos.current[it.clave];
    if (p !== undefined && p !== `${it.texto}|${estadoBase(it)}`) cambios += 1;
  });
  const animar = cambios <= MAX_ANIMADOS;
  const [anuncio, setAnuncio] = useState('');
  const firma = items.map((it) => `${it.clave}:${it.texto}:${estadoBase(it)}`).join('|');
  useEffect(() => {
    const mensajes = [];
    items.forEach((it) => {
      const p = previos.current[it.clave];
      const e = estadoBase(it);
      if (p !== undefined && !p.endsWith('|agotado') && e === 'agotado') mensajes.push(`${it.nombre} agotado`);
      if (p !== undefined && p.endsWith('|agotado') && (e === 'bajo' || e === 'suficiente')) mensajes.push(`${it.nombre} repuesto`);
    });
    const next = {};
    items.forEach((it) => { next[it.clave] = `${it.texto}|${estadoBase(it)}`; });
    previos.current = stock.listo ? next : {};
    if (mensajes.length) setAnuncio(mensajes.join('. '));
  }, [firma, stock.listo]);

  // «+N más»: medir cuántos chips entran en `filas` filas antes de pintar.
  const filaRef = useRef(null);
  const [corte, setCorte] = useState(null);
  useLayoutEffect(() => { setCorte(null); }, [firma, filas]);
  useLayoutEffect(() => {
    const fila = filaRef.current;
    if (!fila) return;
    const tops = Array.from(fila.children).map((h) => h.offsetTop);
    const unicos = Array.from(new Set(tops)).sort((a, b) => a - b);
    if (unicos.length <= filas) {
      if (corte === null) setCorte(items.length);
      return;
    }
    if (corte === null) {
      const primero = tops.findIndex((t) => t > unicos[filas - 1]);
      setCorte(Math.max(primero - 1, 0));
    } else if (corte > 0) {
      setCorte(corte - 1);
    }
  });
  useEffect(() => {
    const fila = filaRef.current;
    if (!fila || typeof ResizeObserver === 'undefined') return undefined;
    let ancho = fila.clientWidth;
    const ro = new ResizeObserver(() => {
      if (fila.clientWidth !== ancho) { ancho = fila.clientWidth; setCorte(null); }
    });
    ro.observe(fila);
    return () => ro.disconnect();
  }, []);

  if (!claves || !claves.length) return null;
  const visibles = corte === null ? items : items.slice(0, corte);
  const resto = items.length - visibles.length;
  const caida = !conectado || Boolean(stock.error);
  const hora = horaStock(stock.actualizado);

  return (
    <div className={`stk-tira stk-tira--${tamano}${caida ? ' stk-tira--caida' : ''}`} style={{ flex: '1 1 auto', width: '100%' }}>
      {!conectado ? (
        <span className="stk-aviso">
          <FormaStock estado="desconectado" className="stk-forma" />
          SIN CONEXIÓN{hora ? ` · dato de las ${hora}` : ''}
        </span>
      ) : stock.error ? (
        <span className="stk-aviso">No se pudo leer el stock · reintentando</span>
      ) : null}
      <div ref={filaRef} className="stk-fila">
        {stock.listo
          ? visibles.map((it) => (
            <StockChip
              key={it.clave}
              item={it}
              estado={estadoStock(it, { conectado })}
              tamano={tamano}
              animar={animar}
              colorTexto={colorTexto}
              colorAcento={colorAcento}
            />
          ))
          : visibles.map((it) => (
            <span key={it.clave} className={`stk-chip stk-chip--${tamano} stk-chip--sinDato`} aria-hidden="true">
              <span className="stk-vacio" style={{ width: '7ch' }} />
              <span className="stk-vacio" />
            </span>
          ))}
        {resto > 0 ? (
          onMas
            ? <button type="button" className="stk-mas-n" onClick={onMas}>+{resto} más</button>
            : <span className="stk-mas-n" style={{ cursor: 'default' }}>+{resto} más</span>
        ) : null}
      </div>
      {conectado && !stock.error && hora ? <span className="stk-hora">al {hora}</span> : null}
      {acciones}
      <span className="stk-solo-lector" role="status" aria-live="polite">{anuncio}</span>
    </div>
  );
}
