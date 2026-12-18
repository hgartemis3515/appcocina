import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { horaStock, useStockOperativo } from './useStockOperativo';
import { estadoBase, estadoStock, itemsDeClaves } from './estadoStock';
import StockChip, { FormaStock } from './StockChip';

const MAX_ANIMADOS = 5; // más cambios juntos (reconexión, cierre de día) se aplican sin animar

function numEntre(valor, min, max, fallback) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function colorHex(valor, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(String(valor || '')) ? String(valor).toLowerCase() : fallback;
}

/** Aspecto de los cuadros en Ver cocina y Distribuir. */
export function estiloStockPantalla(config, clave) {
  const c = config || {};
  const tamBase = numEntre(c.stockCuadroTam, 14, 48, 22);
  const base = {
    tam: tamBase,
    letra: numEntre(c.stockLetraTam, 12, 40, 16),
    numero: numEntre(c.stockNumeroTam, 14, 56, 28),
    colorLetra: colorHex(c.stockColorLetra, '#f4f1ea'),
    colorFondo: colorHex(c.stockColorFondo, '#14141f'),
    colorBorde: colorHex(c.stockColorBorde, '#d4af37'),
    grosor: numEntre(c.stockGrosor, 1, 8, 2),
    alerta: c.stockAlertaActiva === true,
    alertaMin: numEntre(c.stockAlertaMin, 0, 99, 2),
    agotadoTam: numEntre(c.stockAgotadoTam, 10, 48, 22),
    agotadoColor: colorHex(c.stockAgotadoColor, '#ffd6d6'),
  };
  const propio = clave && c.stockCuadros && c.stockCuadros[clave];
  const src = propio && typeof propio === 'object' ? propio : null;
  const tam = src && src.tam != null ? numEntre(src.tam, 14, 48, base.tam) : base.tam;
  const estilo = src ? {
    tam,
    letra: src.letra != null ? numEntre(src.letra, 12, 40, base.letra) : base.letra,
    numero: src.numero != null ? numEntre(src.numero, 14, 56, base.numero) : base.numero,
    colorLetra: src.colorLetra ? colorHex(src.colorLetra, base.colorLetra) : base.colorLetra,
    colorFondo: src.colorFondo ? colorHex(src.colorFondo, base.colorFondo) : base.colorFondo,
    colorBorde: src.colorBorde ? colorHex(src.colorBorde, base.colorBorde) : base.colorBorde,
    grosor: src.grosor != null ? numEntre(src.grosor, 1, 8, base.grosor) : base.grosor,
    alerta: src.alerta != null ? src.alerta === true : base.alerta,
    alertaMin: src.alertaMin != null ? numEntre(src.alertaMin, 0, 99, base.alertaMin) : base.alertaMin,
    agotadoTam: src.agotadoTam != null ? numEntre(src.agotadoTam, 10, 48, base.agotadoTam) : base.agotadoTam,
    agotadoColor: src.agotadoColor ? colorHex(src.agotadoColor, base.agotadoColor) : base.agotadoColor,
  } : { ...base, tam };
  estilo.radio = Math.min(22, Math.max(12, Math.round(estilo.tam * 0.55)));
  estilo.propio = !!src;
  return estilo;
}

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
  estilo,
  configVisual,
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
      <div ref={filaRef} className={(estilo || configVisual) ? 'stk-fila stk-fila--pegada' : 'stk-fila'}>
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
              estilo={configVisual ? estiloStockPantalla(configVisual, it.clave) : estilo}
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
      {acciones}
      <span className="stk-solo-lector" role="status" aria-live="polite">{anuncio}</span>
    </div>
  );
}
