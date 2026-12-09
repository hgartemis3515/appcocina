import React, { useEffect, useRef, useState } from 'react';

const FILAS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ñ'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', '.', '-'],
];

function esBuscador(el) {
  if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) return false;
  if (el.readOnly || el.disabled || el.dataset.sinTeclado != null) return false;
  const tipo = String(el.type || 'text').toLowerCase();
  if (tipo === 'search') return true;
  if (tipo !== 'text' && tipo !== 'textarea') return false;
  const pista = `${el.placeholder || ''} ${el.getAttribute('aria-label') || ''}`.toLowerCase();
  return pista.includes('buscar') || el.getAttribute('role') === 'searchbox';
}

function ponerValor(input, value, cursor) {
  const proto = input.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement : window.HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(proto.prototype, 'value')?.set;
  if (setter) setter.call(input, value);
  else input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  const pos = Math.max(0, Math.min(cursor, value.length));
  requestAnimationFrame(() => {
    input.focus();
    try { input.setSelectionRange(pos, pos); } catch (error) { /* el tipo no admite cursor */ }
  });
}

function escribir(input, texto) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  ponerValor(input, input.value.slice(0, start) + texto + input.value.slice(end), start + texto.length);
}

function borrar(input) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  if (start !== end) {
    ponerValor(input, input.value.slice(0, start) + input.value.slice(end), start);
    return;
  }
  if (start <= 0) return;
  ponerValor(input, input.value.slice(0, start - 1) + input.value.slice(end), start - 1);
}

export default function TecladoBuscador() {
  const [activo, setActivo] = useState(null);
  const [mayus, setMayus] = useState(false);
  const tocando = useRef(false);

  useEffect(() => {
    const alEntrar = (event) => {
      if (!esBuscador(event.target)) return;
      setActivo(event.target);
      setTimeout(() => event.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
    };
    const alSalir = (event) => {
      if (tocando.current) return;
      const siguiente = event.relatedTarget;
      if (siguiente && siguiente.closest && siguiente.closest('[data-teclado-buscador]')) return;
      setActivo((actual) => (actual === event.target ? null : actual));
    };
    document.addEventListener('focusin', alEntrar);
    document.addEventListener('focusout', alSalir);
    return () => {
      document.removeEventListener('focusin', alEntrar);
      document.removeEventListener('focusout', alSalir);
    };
  }, []);

  if (!activo || !document.body.contains(activo)) return null;

  const tecla = (label, onPress, extra) => (
    <button
      key={label}
      type="button"
      onPointerDown={(event) => event.preventDefault()}
      onClick={onPress}
      style={{
        flex: extra ? extra : '1 1 0',
        minHeight: 52,
        border: 0,
        borderRadius: 10,
        background: '#1c1c2b',
        color: '#fff',
        fontSize: 20,
        fontWeight: 800,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );

  return (
    <div
      data-teclado-buscador
      onPointerDown={() => { tocando.current = true; }}
      onPointerUp={() => { tocando.current = false; }}
      onPointerCancel={() => { tocando.current = false; }}
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 400,
        background: '#0e0e16',
        borderTop: '1px solid #d4af37',
        padding: '10px 10px calc(10px + env(safe-area-inset-bottom))',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      {FILAS.map((fila) => (
        <div key={fila[0]} style={{ display: 'flex', gap: 6 }}>
          {fila.map((signo) => tecla(mayus ? signo.toUpperCase() : signo, () => escribir(activo, mayus ? signo.toUpperCase() : signo)))}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 6 }}>
        {tecla(mayus ? 'MAYÚS' : 'minús', () => setMayus((v) => !v), '1.2 1 0')}
        {tecla('espacio', () => escribir(activo, ' '), '3 1 0')}
        {tecla('borrar', () => borrar(activo), '1.4 1 0')}
        {tecla('limpiar', () => ponerValor(activo, '', 0), '1.4 1 0')}
        {tecla('cerrar', () => { activo.blur(); setActivo(null); }, '1.3 1 0')}
      </div>
    </div>
  );
}
