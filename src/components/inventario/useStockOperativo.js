import { useCallback, useEffect, useRef, useState } from 'react';
import { getServerBaseUrl } from '../../config/apiConfig';
import { itemsDeClaves } from './estadoStock';
import { socketCocinaConectado, suscribirCocina } from './socketCocina';

export function tokenCocina(getToken) {
  if (typeof getToken === 'function') {
    const directo = getToken();
    if (directo) return directo;
  }
  try {
    const raw = localStorage.getItem('cocinaAuth');
    if (!raw) return '';
    return JSON.parse(raw).token || '';
  } catch (error) {
    return '';
  }
}

export function horaStock(iso) {
  if (!iso) return '';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  return fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
}

export function useStockOperativo({ activo, claves, getToken }) {
  const [estado, setEstado] = useState({
    items: [],
    familias: [],
    modal: null,
    modalGuardado: false,
    conectado: true,
    actualizado: '',
    dia: '',
    error: '',
    listo: false,
  });
  const gen = useRef(0);
  const revSocket = useRef(0);
  const clavesKey = Array.isArray(claves) ? claves.join(',') : '';

  const cargar = useCallback(async () => {
    const token = tokenCocina(getToken);
    if (!token) {
      setEstado((s) => ({ ...s, conectado: false, error: 'Sin sesión' }));
      return;
    }
    const my = ++gen.current;
    const visto = revSocket.current;
    const q = clavesKey ? `?claves=${encodeURIComponent(clavesKey)}` : '';
    try {
      const res = await fetch(`${getServerBaseUrl()}/api/inventario/stock-cocina${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (my !== gen.current) return;
      if (!res.ok || data.success === false) {
        setEstado((s) => ({
          ...s,
          error: data.error || 'No se pudo leer el stock',
        }));
        return;
      }
      if (revSocket.current !== visto) return cargar();
      const items = clavesKey ? itemsDeClaves(data.items, clavesKey.split(',')) : (data.items || []);
      setEstado({
        items,
        familias: data.familias || [],
        modal: data.modal || null,
        modalGuardado: data.modalGuardado === true,
        conectado: true,
        actualizado: data.actualizado || '',
        dia: data.dia || '',
        error: '',
        listo: true,
      });
    } catch (error) {
      if (my !== gen.current) return;
      setEstado((s) => ({ ...s, conectado: false }));
    }
  }, [clavesKey, getToken]);

  useEffect(() => {
    if (!activo) return undefined;
    cargar();
    const token = tokenCocina(getToken);
    if (!token) return undefined;
    let yaConecto = false;
    const soltar = suscribirCocina(token, {
      connect: () => {
        setEstado((s) => ({ ...s, conectado: true }));
        if (yaConecto) cargar();
        yaConecto = true;
      },
      disconnect: () => {
        setEstado((s) => ({ ...s, conectado: false }));
      },
      'inventario:stock-actualizado': (payload) => {
        if (payload && payload.revision) revSocket.current = payload.revision;
        cargar();
      },
    });
    yaConecto = socketCocinaConectado(token);
    return soltar;
  }, [activo, cargar, getToken]);

  return { ...estado, refrescar: cargar };
}
