import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import StockChip from '../StockChip';
import StockInventarioFranja from '../StockInventarioFranja';
import StockInventarioModal from '../StockInventarioModal';
import StockInventarioSelector from '../StockInventarioSelector';
import { clavesFranjaMonitor, useStockMio } from '../useStockMio';
import KdsTopBar from '../../Principal/KdsTopBar';

jest.mock('../../../config/apiConfig', () => ({ getServerBaseUrl: () => 'http://srv' }));
jest.mock('../../../contexts/AuthContext', () => ({ useAuth: () => ({ getToken: () => 't' }) }));
jest.mock('../../common/BotonCandadoCocina', () => () => null);
jest.mock('../../Chat/ChatFabCocina', () => () => null);
jest.mock('socket.io-client', () => {
  const handlers = {};
  const socket = {
    connected: false,
    on: (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); },
    off: (ev, fn) => { handlers[ev] = (handlers[ev] || []).filter((f) => f !== fn); },
    disconnect: () => {},
  };
  return { io: () => socket, __emit: (ev, p) => (handlers[ev] || []).forEach((f) => f(p)) };
});
const { __emit } = require('socket.io-client');

global.IS_REACT_ACT_ENVIRONMENT = true;

let cont;
let root;
beforeEach(() => {
  cont = document.createElement('div');
  document.body.appendChild(cont);
  root = createRoot(cont);
  localStorage.setItem('cocinaAuth', JSON.stringify({ token: 't' }));
  localStorage.removeItem('kdsStockTiraOculta');
});
afterEach(() => {
  act(() => root.unmount());
  cont.remove();
  delete global.fetch;
});

const flush = async () => { await act(async () => { for (let i = 0; i < 5; i += 1) await Promise.resolve(); }); };
const render = async (el) => { await act(async () => { root.render(el); }); await flush(); };

const respuesta = (status, body) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });
function mockFetch(rutas) {
  global.fetch = jest.fn((url) => {
    const r = rutas.find(([patron]) => url.includes(patron));
    return r ? respuesta(r[1], r[2]) : respuesta(404, {});
  });
}

const ITEMS = [
  { clave: 'lomo', nombre: 'Lomo', texto: '12', queda: 12, unidad: 'unid', familiaId: 'c', familia: 'Carnes' },
  { clave: 'pollo', nombre: 'Pollo', texto: '2', queda: 2, unidad: 'unid', familiaId: 'c', familia: 'Carnes' },
  { clave: 'pulpo', nombre: 'Pulpo', texto: '0', queda: 0, unidad: 'unid', familiaId: 'm', familia: 'Mariscos' },
];
const STOCK = { items: ITEMS, familias: [], conectado: true, listo: true, error: '', actualizado: '' };

describe('P0: chip de stock', () => {
  test('un producto en 0 se ve agotado (rojo + palabra), no turquesa', async () => {
    await render(<StockChip item={ITEMS[2]} />);
    const chip = cont.querySelector('.stk-chip');
    expect(chip.getAttribute('data-estado')).toBe('agotado');
    expect(chip.className).toContain('stk-chip--agotado');
    expect(chip.className).not.toContain('stk-chip--suficiente');
    expect(chip.textContent).toContain('AGOTADO');
  });

  test('la franja deja «sin dato» en su lugar y conserva el orden elegido', async () => {
    await render(<StockInventarioFranja claves={['pulpo', 'nada', 'lomo']} stock={STOCK} />);
    const estados = Array.from(cont.querySelectorAll('.stk-chip')).map((c) => c.getAttribute('data-estado'));
    expect(estados).toEqual(['agotado', 'sinDato', 'suficiente']);
  });

  test('desconectado: aviso al inicio y chips en la cara desconectado', async () => {
    await render(<StockInventarioFranja claves={['lomo']} stock={{ ...STOCK, conectado: false, actualizado: '2026-12-17T14:32:00Z' }} />);
    expect(cont.textContent).toContain('SIN CONEXIÓN');
    expect(cont.querySelector('.stk-chip').getAttribute('data-estado')).toBe('desconectado');
  });
});

describe('F3: ver comandas', () => {
  test('con habilitado:false no existe el botón STOCK ni la tira', async () => {
    mockFetch([['stock-mio', 200, { success: true, superficie: 'comandas', habilitado: false, max: 20, claves: [], items: [] }]]);
    await render(<KdsTopBar />);
    expect(cont.querySelector('[aria-label="Stock"]')).toBeNull();
    expect(cont.querySelector('.stk-tira')).toBeNull();
  });

  test('con 404 en stock-mio el botón STOCK sigue como hoy y no hay tira', async () => {
    mockFetch([]);
    await render(<KdsTopBar />);
    expect(cont.querySelector('[aria-label="Stock"]')).not.toBeNull();
    expect(cont.querySelector('.stk-tira')).toBeNull();
  });

  test('habilitado con claves: tira bajo la barra en el orden elegido y resumen en STOCK', async () => {
    mockFetch([
      ['stock-mio', 200, { success: true, habilitado: true, max: 20, claves: ['pulpo', 'lomo'] }],
      ['stock-cocina', 200, { success: true, items: ITEMS, familias: [] }],
    ]);
    await render(<KdsTopBar />);
    const nombres = Array.from(cont.querySelectorAll('.stk-tira .stk-nombre')).map((n) => n.textContent);
    expect(nombres).toEqual(['Pulpo', 'Lomo']);
    expect(cont.querySelector('[aria-label="Stock"]').getAttribute('title')).toContain('1 agotados');
    // una sola instancia: solo una lectura de stock-cocina para tira + botón
    expect(global.fetch.mock.calls.filter(([u]) => u.includes('stock-cocina')).length).toBe(1);
  });

  test('«Mío» muestra solo las claves elegidas y en ese orden', async () => {
    const mio = { soportado: true, habilitado: true, claves: ['pollo', 'lomo'], max: 20, catalogo: null, guardar: jest.fn() };
    await render(<StockInventarioModal onClose={() => {}} stock={STOCK} mio={mio} />);
    const nombres = Array.from(cont.querySelectorAll('.stk-nombre')).map((n) => n.firstChild.textContent);
    expect(nombres).toEqual(['Pollo', 'Lomo']);
  });
});

describe('selector', () => {
  test('no deja pasar de max y lo avisa', async () => {
    const guardar = jest.fn();
    await render(<StockInventarioSelector configVisual={{ stockInventarioClaves: ['lomo', 'pollo'] }} guardar={guardar} stock={STOCK} max={2} />);
    expect(cont.textContent).toContain('Llegaste al máximo de 2');
    const libre = Array.from(cont.querySelectorAll('input[type="checkbox"]')).find((c) => !c.checked);
    expect(libre.disabled).toBe(true);
    await act(async () => { libre.click(); });
    expect(guardar).not.toHaveBeenCalled();
  });

  test('filtra por catálogo del admin y muestra lo del catálogo sin dato', async () => {
    const catalogo = [{ clave: 'lomo', nombre: 'Lomo' }, { clave: 'camote', nombre: 'Camote' }];
    await render(<StockInventarioSelector configVisual={{ stockInventarioClaves: [] }} guardar={() => {}} stock={STOCK} catalogo={catalogo} />);
    const filas = Array.from(cont.querySelectorAll('label')).map((l) => l.textContent);
    expect(filas).toHaveLength(2);
    expect(filas[1]).toContain('SIN DATO hoy');
  });
});

describe('F4: monitor', () => {
  test('franja ausente con monitor apagado aunque el perfil la tenga activa; corta en max', () => {
    const cfg = { stockInventarioActivo: true, stockInventarioClaves: ['a', 'b', 'c'] };
    expect(clavesFranjaMonitor(cfg, { habilitado: false, max: 40 })).toEqual([]);
    expect(clavesFranjaMonitor(cfg, { habilitado: true, max: 2 })).toEqual(['a', 'b']);
    expect(clavesFranjaMonitor({ ...cfg, stockInventarioActivo: false }, { habilitado: true, max: 40 })).toEqual([]);
  });

  test('inventario:stock-visible relee y apaga la franja sin recargar', async () => {
    let habilitado = true;
    global.fetch = jest.fn(() => respuesta(200, { success: true, habilitado, max: 40, claves: [] }));
    function Sonda() {
      const mio = useStockMio({ superficie: 'monitor' });
      const claves = clavesFranjaMonitor({ stockInventarioActivo: true, stockInventarioClaves: ['a'] }, mio);
      return <span id="n">{claves.length}</span>;
    }
    await render(<Sonda />);
    expect(cont.querySelector('#n').textContent).toBe('1');
    habilitado = false;
    await act(async () => { __emit('inventario:stock-visible', { en: 'x' }); });
    await flush();
    expect(cont.querySelector('#n').textContent).toBe('0');
    expect(global.fetch.mock.calls[0][0]).toContain('stock-mio?superficie=monitor');
  });
});
