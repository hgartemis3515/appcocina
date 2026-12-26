const { debeRefrescarListaTrasEventoListo } = require('./useCocinaMonitorData');

describe('Ver Cocina no recarga la lista si el socket ya pinto el plato', () => {
  test('con comandaId, platoId y nuevoEstado listo no pide el dia otra vez', () => {
    expect(debeRefrescarListaTrasEventoListo({
      platoId: 'p1',
      nuevoEstado: 'salio',
      hits: 1
    })).toBe(false);
  });

  test('si el plato no estaba en la lista, si recarga', () => {
    expect(debeRefrescarListaTrasEventoListo({
      platoId: 'p1',
      nuevoEstado: 'recoger',
      hits: 0
    })).toBe(true);
  });

  test('si el evento listo no trae platoId, recarga como respaldo', () => {
    expect(debeRefrescarListaTrasEventoListo({
      nuevoEstado: 'entregado',
      hits: 0
    })).toBe(true);
  });
});
