import { useCallback, useEffect, useRef, useState } from 'react';
import { getServerBaseUrl } from '../../config/apiConfig';
import { tokenCocina } from './useStockOperativo';
import { suscribirCocina } from './socketCocina';

const MAX_POR_DEFECTO = { comandas: 20, monitor: 40 };

function inicial(superficie) {
  // Sin respuesta del backend nuevo = comportamiento de hoy: STOCK y franja habilitados.
  return { listo: false, soportado: false, habilitado: true, max: MAX_POR_DEFECTO[superficie] || 40, claves: [], catalogo: null, error: '' };
}

/**
 * «Mi stock» por superficie (`comandas` | `monitor`): si está habilitado, el máximo,
 * las claves elegidas y el catálogo permitido. Con 404 o sin red se queda en `inicial`.
 */
export function useStockMio({ superficie, getToken, conCatalogo = false }) {
  const [estado, setEstado] = useState(() => inicial(superficie));
  const gen = useRef(0);

  const cargar = useCallback(async () => {
    const token = tokenCocina(getToken);
    if (!token) return;
    const my = ++gen.current;
    try {
      const q = `superficie=${encodeURIComponent(superficie)}${conCatalogo ? '&catalogo=1' : ''}`;
      const res = await fetch(`${getServerBaseUrl()}/api/inventario/stock-mio?${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (my !== gen.current) return;
      if (!res.ok) {
        setEstado((s) => ({ ...s, listo: true }));
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (my !== gen.current || data.success === false) return;
      const max = Number(data.max);
      setEstado({
        listo: true,
        soportado: true,
        habilitado: data.habilitado !== false,
        max: Number.isFinite(max) && max > 0 ? max : MAX_POR_DEFECTO[superficie] || 40,
        claves: Array.isArray(data.claves) ? data.claves.map(String) : [],
        catalogo: Array.isArray(data.catalogo) ? data.catalogo : null,
        error: '',
      });
    } catch (error) {
      if (my === gen.current) setEstado((s) => ({ ...s, listo: true }));
    }
  }, [superficie, conCatalogo, getToken]);

  useEffect(() => {
    cargar();
    const token = tokenCocina(getToken);
    if (!token) return undefined;
    return suscribirCocina(token, { 'inventario:stock-visible': () => cargar() });
  }, [cargar, getToken]);

  const guardar = useCallback(async (claves) => {
    const token = tokenCocina(getToken);
    const lista = (claves || []).map(String);
    let previas = [];
    setEstado((s) => { previas = s.claves; return { ...s, claves: lista, error: '' }; });
    try {
      const res = await fetch(`${getServerBaseUrl()}/api/inventario/stock-mio`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ superficie, claves: lista }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        setEstado((s) => ({ ...s, claves: previas, error: data.error || data.message || 'No se pudo guardar tu selección' }));
        return false;
      }
      if (Array.isArray(data.claves)) setEstado((s) => ({ ...s, claves: data.claves.map(String) }));
      return true;
    } catch (error) {
      setEstado((s) => ({ ...s, claves: previas, error: 'Sin conexión, no se guardó tu selección' }));
      return false;
    }
  }, [superficie, getToken]);

  return { ...estado, guardar, recargar: cargar };
}

/** Claves que muestra la franja del monitor: perfil de la cocinera, cortado al máximo del admin, nada si está apagado. */
export function clavesFranjaMonitor(configVisual, mio) {
  if (!configVisual || configVisual.stockInventarioActivo !== true) return [];
  const claves = Array.isArray(configVisual.stockInventarioClaves) ? configVisual.stockInventarioClaves : [];
  if (mio && mio.habilitado === false) return [];
  return mio && mio.max ? claves.slice(0, mio.max) : claves;
}
