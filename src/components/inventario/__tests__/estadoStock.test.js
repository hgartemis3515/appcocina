import { estadoBase, estadoStock, itemsDeClaves, partesTexto, resumenEstados } from '../estadoStock';

describe('estadoStock: una sola regla (P0)', () => {
  test('0 es agotado, no suficiente', () => {
    expect(estadoBase({ clave: 'a', queda: 0, texto: '0' })).toBe('agotado');
    expect(estadoBase({ clave: 'a', queda: '0', texto: '0' })).toBe('agotado');
  });
  test('«No hay stock (n)» es agotado aunque venga stockBajo', () => {
    expect(estadoBase({ clave: 'a', queda: -3, texto: 'No hay stock (3)', stockBajo: true })).toBe('agotado');
  });
  test('bajo = más de 0 y hasta 2 (P9)', () => {
    expect(estadoBase({ clave: 'a', queda: 0.5, texto: '0.5' })).toBe('bajo');
    expect(estadoBase({ clave: 'a', queda: 2, texto: '2' })).toBe('bajo');
    expect(estadoBase({ clave: 'a', queda: 2.5, texto: '2.5' })).toBe('suficiente');
  });
  test('sin dato y desconectado', () => {
    expect(estadoBase({ clave: 'a', disponible: false })).toBe('sinDato');
    expect(estadoStock({ clave: 'a', queda: 5, texto: '5' }, { conectado: false })).toBe('desconectado');
    expect(estadoStock({ clave: 'a', queda: 5, texto: '5' })).toBe('suficiente');
  });
  test('itemsDeClaves respeta el orden y deja «sin dato» en su lugar', () => {
    const items = [{ clave: 'a', queda: 1 }, { clave: 'b', queda: 9 }];
    const r = itemsDeClaves(items, ['b', 'x', 'a']);
    expect(r.map((it) => it.clave)).toEqual(['b', 'x', 'a']);
    expect(estadoBase(r[1])).toBe('sinDato');
  });
  test('resumen y partes del texto', () => {
    expect(resumenEstados([{ queda: 0, texto: '0' }, { queda: 1, texto: '1' }, { queda: 9, texto: '9' }])).toEqual({ agotado: 1, bajo: 1 });
    expect(partesTexto('crudo 4 · cocido 2').pares).toEqual([['crudo', '4'], ['cocido', '2']]);
    expect(partesTexto('No hay stock (3)').faltan).toBe('3');
  });
});
