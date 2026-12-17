import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useDragControls, useMotionValue, useReducedMotion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { EVENTO_VISTA_STOCK, esClaro, leerVista, medidasNube, sanearVista, vistaDesdeServidor } from './stockModalVista';
import { useStockOperativo } from './useStockOperativo';

const POS_KEY = 'kdsNubeStockPos';
const CERRADA_KEY = 'kdsNubeStockCerrada';

function leerJson(clave, fallback) {
  try {
    const raw = JSON.parse(localStorage.getItem(clave) || 'null');
    return raw == null ? fallback : raw;
  } catch (error) {
    return fallback;
  }
}

function leerPos() {
  const pos = leerJson(POS_KEY, null);
  if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) return pos;
  return { x: 0, y: 0 };
}

function guardarLocal(clave, valor) {
  try {
    localStorage.setItem(clave, valor);
  } catch (error) {
    /* la cocina sigue usable si el navegador bloquea el almacenamiento */
  }
}

function esBajo(it) {
  if (!it || it.disponible === false) return false;
  if (it.stockBajo === true) return true;
  const queda = Number(it.queda);
  return Number.isFinite(queda) && queda > 0.0004 && queda <= 2.0004;
}

function estiloPastilla(arrastrando, estilo, medida) {
  return {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 2,
    width: 'max-content',
    maxWidth: medida.max,
    minHeight: 32,
    padding: `${medida.padY}px ${medida.padX}px`,
    borderRadius: 999,
    background: estilo.colorFondo,
    color: estilo.colorLetra,
    border: `${estilo.grosor}px solid ${estilo.colorBorde}`,
    boxShadow: arrastrando ? '0 8px 14px rgba(0,0,0,0.32)' : '0 3px 8px rgba(0,0,0,0.22)',
    touchAction: 'none',
    cursor: 'grab',
  };
}

export default function NubeStockCocina() {
  const reduced = useReducedMotion();
  const { getToken } = useAuth();
  const stock = useStockOperativo({ activo: true, claves: null, getToken });
  const inicial = leerVista();
  const [claves, setClaves] = useState(inicial.nube);
  const [estilo, setEstilo] = useState(inicial.nubeEstilo);
  const [cerrada, setCerrada] = useState(() => {
    try {
      return localStorage.getItem(CERRADA_KEY) === '1';
    } catch (error) {
      return false;
    }
  });
  const [arrastrando, setArrastrando] = useState(false);
  const marcoRef = useRef(null);
  const nodoRef = useRef(null);
  const arrastro = useRef(false);
  const inicio = leerPos();
  const x = useMotionValue(inicio.x);
  const y = useMotionValue(inicio.y);
  const controls = useDragControls();

  const aplicar = (vista) => {
    const limpia = sanearVista(vista);
    setClaves(limpia.nube);
    setEstilo(limpia.nubeEstilo);
  };

  useEffect(() => {
    if (stock.modal) aplicar(vistaDesdeServidor(stock.modal));
  }, [stock.modal]);

  useEffect(() => {
    const alCambiar = (event) => {
      if (event && event.detail) aplicar(event.detail);
    };
    window.addEventListener(EVENTO_VISTA_STOCK, alCambiar);
    return () => window.removeEventListener(EVENTO_VISTA_STOCK, alCambiar);
  }, []);

  const items = useMemo(() => {
    const por = new Map((stock.items || []).map((it) => [String(it.clave).toLowerCase(), it]));
    return claves.map((clave) => por.get(clave)).filter(Boolean);
  }, [stock.items, claves]);

  useLayoutEffect(() => {
    const ajustar = () => {
      const marco = marcoRef.current;
      const el = nodoRef.current;
      if (!marco || !el) return;
      const mb = marco.getBoundingClientRect();
      const eb = el.getBoundingClientRect();
      const nx = x.get();
      const ny = y.get();
      const layoutLeft = eb.left - nx;
      const layoutTop = eb.top - ny;
      const minX = mb.left - layoutLeft;
      const maxX = mb.right - eb.width - layoutLeft;
      const minY = mb.top - layoutTop;
      const maxY = mb.bottom - eb.height - layoutTop;
      const topeX = maxX < minX ? minX : Math.min(maxX, Math.max(minX, nx));
      const topeY = maxY < minY ? minY : Math.min(maxY, Math.max(minY, ny));
      if (topeX !== nx) x.set(topeX);
      if (topeY !== ny) y.set(topeY);
    };
    ajustar();
    window.addEventListener('resize', ajustar);
    return () => window.removeEventListener('resize', ajustar);
  }, [cerrada, items.length, estilo.tam, estilo.grosor, x, y]);

  const guardarPos = () => {
    guardarLocal(POS_KEY, JSON.stringify({ x: x.get(), y: y.get() }));
  };

  const alBajar = (event) => {
    if (event.button != null && event.button !== 0) return;
    controls.start(event);
  };

  const achicar = (event) => {
    event.stopPropagation();
    setCerrada(true);
    guardarLocal(CERRADA_KEY, '1');
  };

  const abrir = () => {
    if (arrastro.current) return;
    setCerrada(false);
    guardarLocal(CERRADA_KEY, '0');
  };

  const medida = medidasNube(estilo.tam);
  const pastilla = estiloPastilla(arrastrando, estilo, medida);
  const linea = esClaro(estilo.colorFondo) ? 'rgba(26, 18, 0, 0.16)' : 'rgba(255, 255, 255, 0.22)';
  const colorBajo = esClaro(estilo.colorFondo) ? '#9a3412' : '#fde68a';
  const flotar = reduced || arrastrando
    ? { y: 0 }
    : { y: [0, -8, 0] };

  const cuerpo = cerrada ? (
    <div
      role="button"
      tabIndex={0}
      aria-label="Stock. Arrástralo para moverlo. Toca para abrirlo."
      onPointerDown={alBajar}
      onClick={abrir}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          abrir();
        }
      }}
      style={{ ...pastilla, alignItems: 'center', justifyContent: 'center' }}
    >
      <strong style={{ fontSize: medida.titulo, lineHeight: 1, whiteSpace: 'nowrap' }}>
        {items.length ? `Stock ${items.length}` : 'Stock'}
      </strong>
    </div>
  ) : (
    <div
      role="region"
      aria-label="Stock flotante"
      onPointerDown={alBajar}
      onContextMenu={(event) => event.preventDefault()}
      style={pastilla}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: medida.boton }}>
        <strong style={{ flex: 1, fontSize: medida.titulo, lineHeight: 1, whiteSpace: 'nowrap' }}>
          {items.length ? 'Stock' : (stock.listo ? 'Elige en Stock' : 'Stock')}
        </strong>
        <button
          type="button"
          aria-label="Achicar stock"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={achicar}
          style={{
            width: medida.boton,
            height: medida.boton,
            flexShrink: 0,
            border: 0,
            borderRadius: 999,
            background: estilo.colorBorde,
            color: estilo.colorFondo,
            fontSize: Math.max(14, medida.boton - 6),
            fontWeight: 800,
            lineHeight: 1,
            cursor: 'pointer',
            padding: 0,
          }}
        >
          –
        </button>
      </div>
      {!stock.conectado ? (
        <div style={{ fontSize: 10, fontWeight: 800, color: '#7c2d12' }}>Sin conexión</div>
      ) : null}
      {items.length ? (
        <div
          onPointerDown={(event) => event.stopPropagation()}
          style={{ overflow: 'auto', maxHeight: medida.alto, touchAction: 'pan-y', marginTop: 2 }}
        >
          {items.map((it) => {
            const texto = String(it.texto || '');
            const bajo = esBajo(it) || texto === '0' || texto.indexOf('No hay stock') === 0;
            return (
              <div
                key={it.clave}
                style={{
                  display: 'flex',
                  gap: 6,
                  alignItems: 'baseline',
                  padding: '2px 0',
                  borderTop: `1px solid ${linea}`,
                }}
              >
                <span style={{ flex: '1 1 auto', minWidth: 0, fontWeight: 800, fontSize: medida.nombre, lineHeight: 1.2, overflowWrap: 'anywhere' }}>
                  {it.nombre}
                </span>
                <span style={{ flex: '0 0 auto', textAlign: 'right', fontWeight: 800, fontSize: medida.numero, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', color: bajo ? colorBajo : estilo.colorLetra }}>
                  {texto}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  return createPortal(
    <div
      ref={marcoRef}
      style={{
        position: 'fixed',
        top: 'calc(env(safe-area-inset-top, 0px) + 64px)',
        right: 8,
        bottom: 84,
        left: 8,
        zIndex: 45,
        pointerEvents: 'none',
      }}
    >
      <motion.div
        ref={nodoRef}
        drag
        dragControls={controls}
        dragListener={false}
        dragMomentum={false}
        dragElastic={0}
        dragConstraints={marcoRef}
        whileDrag={reduced ? undefined : { scale: 1.03 }}
        onDragStart={() => {
          arrastro.current = true;
          setArrastrando(true);
        }}
        onDragEnd={() => {
          setArrastrando(false);
          guardarPos();
          window.setTimeout(() => {
            arrastro.current = false;
          }, 80);
        }}
        style={{
          x,
          y,
          position: 'absolute',
          top: 2,
          right: 4,
          width: 'max-content',
          maxWidth: medida.max,
          maxHeight: '100%',
          pointerEvents: 'auto',
          userSelect: 'none',
          WebkitUserSelect: 'none',
        }}
      >
        <motion.div
          animate={flotar}
          transition={reduced || arrastrando ? { duration: 0 } : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          style={{ maxHeight: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          {cuerpo}
        </motion.div>
      </motion.div>
    </div>,
    document.body
  );
}
