import {
  parseClavePlatoKds,
  indicesPlatosMarcadosKds,
  comandaIdDesdePlatosMarcados,
  PERMISO_ELIMINAR_PLATOS_COCINA,
  PERMISO_ELIMINAR_COMANDAS_COCINA,
  esEliminarComandaCompletaKds,
  resolverAccionEliminarKds,
  hayBotonEliminarKds,
  esEstadoSeleccionEliminarPlato,
  indicesPlatosSeleccionadosKds,
  comandaIdDesdePlatosSeleccionados,
  haySeleccionEliminarPlatoKds,
  resolverEliminarPlatosKds,
  resolverEliminarSeleccionKds,
  gruposPlatosSeleccionadosKds,
  lotesEliminarKds,
  etiquetaBotonEliminarKds,
  clasesBotonEliminarKds,
  camuflarEliminarPlatoEpa,
} from './kdsAnularPlatos';

describe('kdsAnularPlatos', () => {
  test('parsea comandaId-index sin romper ObjectId', () => {
    expect(parseClavePlatoKds('507f1f77bcf86cd799439011-3')).toEqual({
      comandaId: '507f1f77bcf86cd799439011',
      platoIndex: 3,
    });
  });

  test('parsea clave de guarnición y apunta al plato padre', () => {
    expect(parseClavePlatoKds('507f1f77bcf86cd799439011-2-g-abc123')).toEqual({
      comandaId: '507f1f77bcf86cd799439011',
      platoIndex: 2,
    });
  });

  test('indicesPlatosMarcadosKds une checks y estados visuales', () => {
    const id = '507f1f77bcf86cd799439011';
    const checks = new Map([[`${id}-1`, true]]);
    const states = new Map([[`${id}-4`, 'seleccionado'], [`${id}-1-g-x`, 'procesando']]);
    expect(indicesPlatosMarcadosKds(checks, states, id)).toEqual([1, 4]);
  });

  test('comandaIdDesdePlatosMarcados solo si hay una comanda', () => {
    const a = 'aaaaaaaaaaaaaaaaaaaaaaaa';
    const b = 'bbbbbbbbbbbbbbbbbbbbbbbb';
    expect(comandaIdDesdePlatosMarcados(new Map([[`${a}-0`, true]]), new Map())).toBe(a);
    expect(comandaIdDesdePlatosMarcados(
      new Map([[`${a}-0`, true], [`${b}-1`, true]]),
      new Map()
    )).toBeNull();
  });

  test('PERMISO_ELIMINAR_PLATOS_COCINA es el id de roles.html', () => {
    expect(PERMISO_ELIMINAR_PLATOS_COCINA).toBe('eliminar-platos-cocina');
    expect(PERMISO_ELIMINAR_COMANDAS_COCINA).toBe('eliminar-comandas-cocina');
  });

  test('esEstadoSeleccionEliminarPlato: verde, recoger y primer click libre', () => {
    expect(esEstadoSeleccionEliminarPlato('seleccionado', {})).toBe(true);
    expect(esEstadoSeleccionEliminarPlato('entregando', {})).toBe(true);
    expect(esEstadoSeleccionEliminarPlato('procesando', {})).toBe(true);
    expect(esEstadoSeleccionEliminarPlato('procesando', { procesandoPor: { cocineroId: 'x' } })).toBe(false);
    expect(esEstadoSeleccionEliminarPlato('dejar', {})).toBe(true);
    expect(esEstadoSeleccionEliminarPlato('normal', {})).toBe(false);
  });

  test('muestra verde, recoger y amarillo aunque el plato ya esté tomado', () => {
    const id = '507f1f77bcf86cd799439011';
    const comandas = [{
      _id: id,
      platos: [
        {},
        { procesandoPor: { cocineroId: 'c1' } },
        {},
        {},
        {},
        { estado: 'recoger' },
      ],
    }];
    const states = new Map([
      [`${id}-4`, 'seleccionado'],
      [`${id}-1`, 'procesando'],
      [`${id}-2`, 'procesando'],
      [`${id}-5`, 'entregando'],
      [`${id}-3`, 'dejar'],
    ]);
    expect(indicesPlatosSeleccionadosKds(new Map(), states, id, comandas)).toEqual([2, 3, 4, 5]);
    expect(haySeleccionEliminarPlatoKds(new Map(), states, comandas)).toBe(true);
    expect(haySeleccionEliminarPlatoKds(new Map(), new Map(), comandas)).toBe(false);
  });

  test('comandaIdDesdePlatosSeleccionados cuenta dejar y exige una comanda', () => {
    const a = 'aaaaaaaaaaaaaaaaaaaaaaaa';
    const b = 'bbbbbbbbbbbbbbbbbbbbbbbb';
    const comandas = [{ _id: a, platos: [{}] }, { _id: b, platos: [{}, {}] }];
    expect(comandaIdDesdePlatosSeleccionados(new Map(), new Map([[`${a}-0`, 'procesando']]), comandas)).toBe(a);
    expect(comandaIdDesdePlatosSeleccionados(new Map(), new Map([[`${a}-0`, 'dejar']]), comandas)).toBe(a);
    expect(comandaIdDesdePlatosSeleccionados(
      new Map(),
      new Map([[`${a}-0`, 'seleccionado'], [`${b}-1`, 'seleccionado']]),
      comandas
    )).toBeNull();
    expect(comandaIdDesdePlatosSeleccionados(
      new Map(),
      new Map([[`${a}-0`, 'seleccionado'], [`${b}-1`, 'seleccionado']]),
      [{ _id: a, platos: [{}] }, { _id: b, platos: [{}, { estado: 'entregado' }] }]
    )).toBe(a);
  });

  test('resolverEliminarPlatosKds acepta un plato y también varias comandas', () => {
    const id = '507f1f77bcf86cd799439011';
    const otra = '607f1f77bcf86cd799439022';
    expect(resolverEliminarPlatosKds(new Map(), new Map(), []).ok).toBe(false);
    const ok = resolverEliminarPlatosKds(new Map(), new Map([[`${id}-3`, 'seleccionado']]), [
      { _id: id, platos: [{}, {}, {}, {}] },
    ]);
    expect(ok).toEqual({
      ok: true,
      comandaId: id,
      indices: [3],
      grupos: [{ comandaId: id, indices: [3] }],
    });
    const comandas = [
      { _id: id, platos: [{}, {}] },
      { _id: otra, platos: [{ estado: 'pedido' }, { estado: 'entregado' }] },
    ];
    const states = new Map([
      [`${id}-0`, 'seleccionado'],
      [`${otra}-0`, 'seleccionado'],
      [`${otra}-1`, 'seleccionado'],
    ]);
    const multi = resolverEliminarPlatosKds(new Map(), states, comandas);
    expect(multi.ok).toBe(true);
    expect(gruposPlatosSeleccionadosKds(new Map(), states, comandas)).toEqual([
      { comandaId: id, indices: [0] },
      { comandaId: otra, indices: [0] },
    ]);
    const accion = resolverAccionEliminarKds(new Map(), states, comandas, {
      eliminarPlatos: true,
      eliminarComanda: true,
    });
    expect(accion.ok).toBe(true);
    expect(accion.label).toBe('Eliminar plato y comanda');
    expect(accion.cantidad).toBe(2);
    expect(lotesEliminarKds(accion, [
      { comandaId: id, index: 0, cantidad: 1 },
      { comandaId: otra, index: 0, cantidad: 2 },
    ])).toEqual([
      { comandaId: id, indices: [0], cantidades: [{ index: 0, cantidad: 1 }] },
      { comandaId: otra, indices: [0], cantidades: [{ index: 0, cantidad: 2 }] },
    ]);
  });

  test('un plato o todos los activos = eliminar comanda; parcial = plato', () => {
    const id = '507f1f77bcf86cd799439011';
    const cinco = { _id: id, platos: [{}, {}, {}, {}, {}] };
    expect(esEliminarComandaCompletaKds(cinco, [0, 1, 2, 3, 4])).toBe(true);
    expect(esEliminarComandaCompletaKds(cinco, [0, 1])).toBe(false);
    expect(esEliminarComandaCompletaKds({ _id: id, platos: [{}] }, [0])).toBe(true);
    const permsAmbos = { eliminarPlatos: true, eliminarComanda: true };
    expect(resolverAccionEliminarKds(new Map(), new Map([[`${id}-0`, 'seleccionado']]), [cinco], permsAmbos).tipo).toBe('plato');
    const statesAll = new Map([[`${id}-0`, 'seleccionado'], [`${id}-1`, 'seleccionado'], [`${id}-2`, 'seleccionado'], [`${id}-3`, 'seleccionado'], [`${id}-4`, 'seleccionado']]);
    expect(resolverAccionEliminarKds(new Map(), statesAll, [cinco], permsAmbos).label).toBe('Eliminar comanda');
    expect(resolverAccionEliminarKds(new Map(), statesAll, [cinco], { eliminarPlatos: true, eliminarComanda: false }).ok).toBe(false);
    expect(hayBotonEliminarKds(new Map(), statesAll, [cinco], { eliminarPlatos: true, eliminarComanda: false })).toBe(false);
    const dos = { _id: id, platos: [{}, {}] };
    expect(resolverAccionEliminarKds(new Map(), new Map([[`${id}-0`, 'seleccionado']]), [dos], { eliminarPlatos: true, eliminarComanda: false }).ok).toBe(true);
    expect(resolverAccionEliminarKds(new Map(), new Map([[`${id}-0`, 'seleccionado'], [`${id}-1`, 'seleccionado']]), [dos], { eliminarPlatos: true, eliminarComanda: false }).ok).toBe(false);
    const unica = { _id: id, platos: [{}] };
    expect(resolverAccionEliminarKds(new Map(), new Map([[`${id}-0`, 'seleccionado']]), [unica], { eliminarPlatos: true, eliminarComanda: false }).ok).toBe(false);
    const quedaUno = { _id: id, platos: [{ estado: 'pedido' }, { estado: 'entregado' }] };
    expect(resolverAccionEliminarKds(new Map(), new Map([[`${id}-0`, 'seleccionado']]), [quedaUno], { eliminarPlatos: true, eliminarComanda: false }).ok).toBe(false);
    const doble = { _id: id, platos: [{}], cantidades: [2] };
    const sinComanda = { eliminarPlatos: true, eliminarComanda: false };
    expect(resolverEliminarSeleccionKds(doble, [0], sinComanda, [{ index: 0, cantidad: 1 }]).tipo).toBe('plato');
    expect(resolverEliminarSeleccionKds(doble, [0], sinComanda, [{ index: 0, cantidad: 2 }]).ok).toBe(false);
    expect(resolverAccionEliminarKds(new Map(), new Map([[`${id}-0`, 'seleccionado']]), [unica], { eliminarPlatos: false, eliminarComanda: true }).ok).toBe(true);
    expect(resolverAccionEliminarKds(new Map(), new Map([[`${id}-0`, 'seleccionado']]), [unica], { eliminarPlatos: false, eliminarComanda: true }).label).toBe('Eliminar comanda');
    expect(resolverAccionEliminarKds(new Map(), new Map(), [cinco], { eliminarPlatos: true, eliminarComanda: true }).ok).toBe(false);
  });
});

describe('camuflar Eliminar plato como EPA', () => {
  test('sin flag mantiene el texto y el estilo rojo', () => {
    expect(etiquetaBotonEliminarKds({ label: 'Eliminar plato' }, {})).toBe('Eliminar plato');
    expect(etiquetaBotonEliminarKds({ label: 'Eliminar comanda' }, { camuflarEliminarPlatoEpa: false })).toBe('Eliminar comanda');
    expect(clasesBotonEliminarKds({})).toContain('bg-red-600');
  });

  test('con flag usa la letra y los colores guardados', () => {
    const cfg = {
      camuflarEliminarPlatoEpa: true,
      eliminarPlatoLetra: 'X',
      eliminarPlatoColorLetra: '#111111',
      eliminarPlatoColorFondo: '#abcdef',
    };
    expect(camuflarEliminarPlatoEpa(cfg)).toBe(true);
    expect(etiquetaBotonEliminarKds({ label: 'Eliminar plato' }, cfg)).toBe('X');
    expect(etiquetaBotonEliminarKds({ label: 'Eliminar comanda' }, { camuflarEliminarPlatoEpa: true })).toBe('EPA');
    expect(clasesBotonEliminarKds(cfg)).not.toContain('bg-red-600');
  });
});
