import React, { useEffect, useState } from 'react';
import { getServerBaseUrl } from '../../config/apiConfig';
import { suscribirCocina } from '../inventario/socketCocina';
import { FormaStock } from '../inventario/StockChip';

/**
 * Franja de inventario crítico en Ver Cocina Completo y Personalizado.
 * No resta stock: solo muestra lo que el panel ya marcó.
 * Mismo lenguaje que el chip «agotado» (✕ en cuadrado, fondo #3f1212, borde #ef4444): rojo con ✕ significa una sola cosa.
 */
export default function AlertaInventarioFranja({ getToken }) {
  const [alertas, setAlertas] = useState([]);

  useEffect(() => {
    let vivo = true;
    const token = typeof getToken === 'function' ? getToken() : null;
    if (!token) return undefined;
    const headers = { Authorization: `Bearer ${token}` };
    fetch(`${getServerBaseUrl()}/api/inventario/alertas`, { headers })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (vivo && data && Array.isArray(data.alertas)) setAlertas(data.alertas);
      })
      .catch(() => {});

    const soltar = suscribirCocina(token, {
      'inventario:alerta': (payload) => {
        if (payload && Array.isArray(payload.alertas)) setAlertas(payload.alertas);
      },
    });
    return () => {
      vivo = false;
      soltar();
    };
  }, [getToken]);

  if (!alertas.length) return null;

  return (
    <div
      style={{
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 16px',
        background: '#3f1212',
        color: '#ffd6d6',
        borderTop: '2px solid #ef4444',
        borderBottom: '2px solid #ef4444',
        fontSize: 18,
        fontWeight: 700,
        lineHeight: 1.4,
      }}
    >
      <span style={{ color: '#ef4444', display: 'inline-flex' }}>
        <FormaStock estado="agotado" className="stk-forma" />
      </span>
      <span>
        <strong style={{ fontWeight: 800, letterSpacing: '0.04em' }}>ALERTA CRÍTICA</strong>
        {' · '}
        {alertas.map((a) => `${a.nombre} ${a.tipoProducto} ${a.saldo}`).join('  ·  ')}
      </span>
    </div>
  );
}
