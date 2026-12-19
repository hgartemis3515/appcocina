import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { estadoBase, partesTexto } from './estadoStock';
import './stockChip.css';

const PALABRA = { bajo: 'BAJO', agotado: 'AGOTADO', sinDato: 'SIN DATO', desconectado: 'SIN CONEXIÓN' };

/** Forma del estado (nunca solo color): ● suficiente, ▲ bajo, ✕ en cuadrado agotado, — sin dato, wifi tachado desconectado. */
export function FormaStock({ estado, className = 'stk-forma' }) {
  const p = { className, viewBox: '0 0 16 16', 'aria-hidden': true, focusable: 'false' };
  if (estado === 'bajo') return <svg {...p}><path d="M8 1.5 15 14.5H1z" fill="currentColor" /></svg>;
  if (estado === 'agotado') {
    return (
      <svg {...p}>
        <rect x="1" y="1" width="14" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (estado === 'sinDato') return <svg {...p}><path d="M2.5 8h11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>;
  if (estado === 'desconectado') {
    return (
      <svg {...p} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M1.5 6a10 10 0 0 1 13 0M4 8.8a6.3 6.3 0 0 1 8 0M6.4 11.4a2.6 2.6 0 0 1 3.2 0" />
        <path d="M2 2l12 12" />
      </svg>
    );
  }
  return <svg {...p}><circle cx="8" cy="8" r="6" fill="currentColor" /></svg>;
}

function formatoDelta(n) {
  const r = Math.round(n * 100) / 100;
  return `+${Number.isInteger(r) ? r : r.toFixed(2).replace(/0$/, '')}`;
}

/**
 * Chip de stock con cinco caras: suficiente, bajo, agotado, sin dato y desconectado.
 * `estado` es la cara (de `estadoStock`); el contenido sale del estado base para no perder el último dato.
 * Anima solo lo que cambió (número, pulso a bajo, anillo doble a agotado, «+N» al reponer) y solo si `animar`.
 */
export default function StockChip({ item, estado, tamano = 'kds', listo = true, animar = true, subtitulo, colorTexto, colorAcento, style, estilo }) {
  const reduced = useReducedMotion();
  const base = estadoBase(item);
  const cara = estado || base;
  const queda = Number(item && item.queda);
  const texto = String((item && item.texto) || '');
  const prev = useRef(null);
  const [anim, setAnim] = useState({ num: 0, pulso: 0, anillo: 0, mas: '' });

  useEffect(() => {
    const p = prev.current;
    prev.current = { base, queda, texto };
    if (!p || !animar || !listo) return undefined;
    const next = {};
    if (texto !== p.texto) next.num = true;
    if (base === 'agotado' && p.base !== 'agotado') next.anillo = true;
    else if (base === 'bajo' && p.base !== 'bajo') next.pulso = true;
    const delta = queda - p.queda;
    if (Number.isFinite(delta) && delta > 0.0004 && base !== 'sinDato') next.mas = formatoDelta(delta);
    if (!Object.keys(next).length) return undefined;
    setAnim((a) => ({
      num: next.num ? a.num + 1 : a.num,
      pulso: next.pulso ? a.pulso + 1 : a.pulso,
      anillo: next.anillo ? a.anillo + 1 : a.anillo,
      mas: next.mas || a.mas,
    }));
    if (!next.mas) return undefined;
    const t = setTimeout(() => setAnim((a) => ({ ...a, mas: '' })), 3000);
    return () => clearTimeout(t);
  }, [base, queda, texto, animar, listo]);

  const nombre = (item && (item.nombre || item.clave)) || '';
  const unidad = item && item.unidad ? <span className="stk-unidad">{item.unidad}</span> : null;
  const partes = partesTexto(texto);
  const claseNum = `stk-num${anim.num ? ' stk-num--entra' : ''}`;

  let valor;
  if (!listo) {
    valor = <span className="stk-vacio" />;
  } else if (base === 'agotado') {
    valor = (
      <span className="stk-valor">
        <span key={`n${anim.num}`} className={claseNum}>AGOTADO</span>
        {partes.faltan ? <span className="stk-faltan">faltan {partes.faltan}</span> : null}
      </span>
    );
  } else if (base === 'sinDato') {
    valor = <span className="stk-valor"><span className="stk-palabra">SIN DATO</span></span>;
  } else if (partes.pares) {
    valor = (
      <span key={`n${anim.num}`} className={`stk-valor stk-valor--pares${anim.num ? ' stk-num--entra' : ''}`}>
        {partes.pares.map(([etq, n]) => (
          <span key={etq} className="stk-par"><small>{etq}</small><span className="stk-num">{n}</span></span>
        ))}
        {unidad}
        {base === 'bajo' ? <span className="stk-palabra">BAJO</span> : null}
      </span>
    );
  } else {
    valor = (
      <span className="stk-valor">
        <span key={`n${anim.num}`} className={claseNum}>{texto}</span>
        {unidad}
        {base === 'bajo' ? <span className="stk-palabra">BAJO</span> : null}
      </span>
    );
  }

  const palabra = PALABRA[cara] || '';
  const etiqueta = [nombre, palabra, base === 'agotado' || base === 'sinDato' ? '' : `${texto} ${item && item.unidad ? item.unidad : ''}`.trim()]
    .filter(Boolean).join(', ');
  const quedaN = Number(item && item.queda);
  const enAlerta = !!(estilo && estilo.alerta && Number.isFinite(quedaN) && quedaN <= estilo.alertaMin);
  const caraAgotado = cara === 'agotado';
  const caja = estilo ? {
    '--stk-letra': `${estilo.letra}px`,
    '--stk-numero': `${estilo.numero}px`,
    '--stk-agotado': `${estilo.agotadoTam}px`,
    '--stk-agotado-color': estilo.agotadoColor,
    borderRadius: estilo.radio,
    borderWidth: estilo.grosor,
    borderStyle: 'solid',
    // El personalizar no puede tapar la cara agotado (rojo); si no, en el monitor se ve como stock normal.
    borderColor: (caraAgotado || enAlerta) ? '#ef4444' : estilo.colorBorde,
    background: caraAgotado ? '#3f1212' : estilo.colorFondo,
    color: caraAgotado ? (estilo.agotadoColor || '#ffd6d6') : estilo.colorLetra,
    padding: `${Math.max(4, Math.round(estilo.tam * 0.28))}px ${Math.max(8, Math.round(estilo.tam * 0.5))}px`,
    minHeight: Math.round(estilo.tam * 2.6),
    alignSelf: 'flex-start',
    height: 'auto',
    marginRight: -estilo.grosor,
    marginBottom: -estilo.grosor,
    flex: '0 0 auto',
    width: 'auto',
    maxWidth: '16rem',
    whiteSpace: 'normal',
  } : null;

  return (
    <motion.span
      key={`c${anim.pulso}`}
      className={`stk-chip stk-chip--${tamano} stk-chip--${cara}${estilo ? ' stk-chip--pegado' : ''}${anim.pulso ? ' stk-chip--pulso' : ''}${enAlerta ? ' stk-chip--alerta' : ''}`}
      style={{ color: (estilo && estilo.colorLetra) || colorTexto || '#fff', ...(cara === 'suficiente' && colorAcento && !estilo ? { borderColor: `${colorAcento}33` } : null), ...caja, ...style }}
      aria-label={etiqueta}
      data-estado={cara}
      animate={enAlerta && !reduced ? { opacity: [1, 0.4, 1] } : { opacity: 1 }}
      transition={enAlerta && !reduced ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
    >
      <FormaStock estado={cara === 'desconectado' ? base : cara} />
      <span className="stk-cuerpo">
        <span className="stk-nombre">
          {nombre}
          {subtitulo ? <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#9ca3af' }}>{subtitulo}</span> : null}
        </span>
        {valor}
      </span>
      {anim.anillo ? <span key={`a${anim.anillo}`} className="stk-anillo" aria-hidden="true" /> : null}
      {anim.mas ? <span className="stk-mas" aria-hidden="true">{anim.mas}</span> : null}
    </motion.span>
  );
}
