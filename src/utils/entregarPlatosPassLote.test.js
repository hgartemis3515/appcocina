const {
  armarLineasEntregaPass,
  resultadosLoteAEntregaPass
} = require('./entregarPlatosPassLote');

describe('entregar platos del pass en lote', () => {
  test('arma las mismas lineas que hoy: recoger → salio, con cantidad si viene', () => {
    const lineas = armarLineasEntregaPass([
      { comandaId: 'c1', platoId: 'p1', platoIndex: 0, cantidadEntregar: 2 },
      { comandaId: 'c1', platoId: 'p2', platoIndex: 1 }
    ]);
    expect(lineas).toEqual([
      { comandaId: 'c1', platoId: 'p1', platoIndex: 0, nuevoEstado: 'salio', cantidadEntregar: 2 },
      { comandaId: 'c1', platoId: 'p2', platoIndex: 1, nuevoEstado: 'salio' }
    ]);
  });

  test('marca exito y fallo igual que el Promise.allSettled actual', () => {
    const platos = [
      { comandaId: 'c1', platoId: 'p1', platoIndex: 0 },
      { comandaId: 'c2', platoId: 'p9', platoIndex: 3 }
    ];
    const out = resultadosLoteAEntregaPass(platos, [
      { comandaId: 'c1', platoId: 'p1', platoIndex: 0, exito: true },
      { comandaId: 'c2', platoId: 'p9', platoIndex: 3, exito: false, error: 'fallo' }
    ]);
    expect(out.exitosKeys).toEqual(['c1-0']);
    expect(out.fallidos).toBe(1);
  });
});
