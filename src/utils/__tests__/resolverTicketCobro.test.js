/**
 * Modal de cobro sin S/ 0 — caso comanda del día #58 (8191) grupo con #63.
 * Precios con IGV 10.5% ya incluido: total = suma de platos visibles.
 */
const {
  montoVisibleCobro,
  ticketEsCobrableEnModal,
  resolverAperturaCobro,
  sincronizarModalCobroVivo,
} = require('../resolverTicketCobro');

const PEDIDO_58 = '6b2ebcc1df40ec88f731e7a1';
const CMD_58 = '6b2ebcc1df40ec88f731e78c';
const CMD_63 = '6b2ebe52df40ec88f733dcdc';

const plato = (nombre, precio, extra = {}) => ({
  nombre,
  precio,
  cantidad: 1,
  subtotal: precio,
  eliminado: false,
  ...extra,
});

const leftover58 = () => ({
  _id: '6b2ebcc1df40ec88f731ea6f',
  ticketNumber: 7290,
  tipo: 'comanda_completa',
  estado: 'pendiente_aprobacion',
  origen: 'alta_comanda',
  isActive: true,
  boucher: null,
  pedido: PEDIDO_58,
  comandas: [CMD_58],
  comandasNumbers: [8191],
  numeroComandaDia: 58,
  numMesa: 6,
  platos: [plato('1/2 Pollo a la leña BABY PF + Ensalada', 42, { eliminado: true })],
  subtotal: 42,
  total: 0,
});

const alta86 = () => ({
  _id: 'alta86',
  ticketNumber: 7290,
  tipo: 'comanda_completa',
  estado: 'pendiente_aprobacion',
  origen: 'alta_comanda',
  isActive: true,
  boucher: null,
  pedido: PEDIDO_58,
  comandas: [CMD_58],
  comandasNumbers: [8191],
  numeroComandaDia: 58,
  numMesa: 6,
  platos: [
    plato('Ceviche', 39),
    plato('1/4 Pollo a la leña + papa frita + arroz + ensalada', 33),
    plato('1/2 Pollo a la leña BABY PF + Ensalada', 42, { eliminado: true }),
    plato('Coca cola 1 1⁄2L', 14),
  ],
  subtotal: 86,
  total: 86,
});

const alta128 = () => ({
  ...alta86(),
  platos: [
    plato('Ceviche', 39),
    plato('1/4 Pollo a la leña + papa frita + arroz + ensalada', 33),
    plato('1/2 Pollo a la leña BABY PF + Ensalada', 42),
    plato('Coca cola 1 1⁄2L', 14),
  ],
  subtotal: 128,
  total: 128,
});

const pago158 = () => ({
  _id: '6b2ec62bdf40ec88f73cbe32',
  ticketNumber: 7331,
  tipo: 'comanda_completa',
  estado: 'pendiente_aprobacion',
  origen: 'pago',
  isActive: true,
  boucher: '6b2ec62adf40ec88f73ca45f',
  pedido: PEDIDO_58,
  comandas: [CMD_58, CMD_63],
  comandasNumbers: [8191, 8196],
  numMesa: 6,
  platos: [
    plato('Ceviche', 39),
    plato('1/4 Pollo a la leña + papa frita + arroz + ensalada', 33),
    plato('Coca cola 1 1⁄2L', 14),
    plato('Lomo Saltado Bistec', 36),
    plato('Lomo Saltado Pollo', 36),
  ],
  subtotal: 158,
  total: 158,
});

const prueba0 = () => ({
  _id: 'prueba0',
  ticketNumber: 7397,
  tipo: 'comanda_completa',
  estado: 'pendiente_aprobacion',
  origen: 'alta_comanda',
  esPrueba: true,
  boucher: null,
  pedido: 'prueba',
  comandas: ['cmd-prueba'],
  platos: [plato('Pan solo', 0)],
  subtotal: 0,
  total: 0,
});

describe('montoVisibleCobro / ticketEsCobrableEnModal', () => {
  test('leftover #58 con baby eliminado vale 0; pago del grupo vale 158', () => {
    expect(montoVisibleCobro(leftover58())).toBe(0);
    expect(montoVisibleCobro(pago158())).toBe(158);
    expect(montoVisibleCobro(alta86())).toBe(86);
    expect(ticketEsCobrableEnModal(leftover58())).toBe(false);
    expect(ticketEsCobrableEnModal(pago158())).toBe(true);
    expect(ticketEsCobrableEnModal(prueba0())).toBe(true);
  });
});

describe('resolverAperturaCobro', () => {
  test('forzar leftover #58 sin hermanos no abre el modal en 0', () => {
    const r = resolverAperturaCobro({
      ticket: leftover58(),
      mode: 'forzar',
      items: [leftover58()],
    });
    expect(r.ok).toBe(false);
    expect(r.ticket).toBeFalsy();
  });

  test('forzar leftover #58 con pago 158 pendiente abre el cobro real', () => {
    const r = resolverAperturaCobro({
      ticket: leftover58(),
      mode: 'forzar',
      items: [leftover58(), pago158()],
    });
    expect(r.ok).toBe(true);
    expect(r.ticket._id).toBe(pago158()._id);
    expect(r.mode).toBe('cobrar');
    expect(montoVisibleCobro(r.ticket)).toBe(158);
  });

  test('forzar grupo leftover + pago 158 no usa el leftover', () => {
    const grupo = {
      ...leftover58(),
      _esGrupoComandas: true,
      _grupoTickets: [leftover58(), pago158()],
    };
    const r = resolverAperturaCobro({
      ticket: grupo,
      mode: 'forzar',
      items: [leftover58(), pago158()],
    });
    expect(r.ok).toBe(true);
    expect(String(r.ticket._id)).not.toBe(String(leftover58()._id));
    expect(montoVisibleCobro(r.ticket)).toBe(158);
    expect(r.mode).toBe('cobrar');
  });

  test('forzar alta #58 después de eliminar el baby muestra 86', () => {
    const r = resolverAperturaCobro({
      ticket: alta86(),
      mode: 'forzar',
      items: [alta86()],
    });
    expect(r.ok).toBe(true);
    expect(r.mode).toBe('forzar');
    expect(montoVisibleCobro(r.ticket)).toBe(86);
  });

  test('PRUEBA en 0 sí puede abrir el modal', () => {
    const r = resolverAperturaCobro({
      ticket: prueba0(),
      mode: 'cobrar',
      items: [prueba0()],
    });
    expect(r.ok).toBe(true);
    expect(r.ticket.esPrueba).toBe(true);
  });
});

describe('sincronizarModalCobroVivo', () => {
  test('modal leftover 0 se actualiza cuando aparece el pago 158', () => {
    const r = sincronizarModalCobroVivo({
      cobroModal: { ticket: leftover58(), mode: 'forzar' },
      items: [leftover58(), pago158()],
    });
    expect(r.accion).toBe('actualizar');
    expect(r.ticket._id).toBe(pago158()._id);
    expect(r.mode).toBe('cobrar');
    expect(montoVisibleCobro(r.ticket)).toBe(158);
  });

  test('modal abierto en 128 baja a 86 si se elimina el baby', () => {
    const r = sincronizarModalCobroVivo({
      cobroModal: { ticket: alta128(), mode: 'forzar' },
      items: [alta86()],
    });
    expect(r.accion).toBe('actualizar');
    expect(montoVisibleCobro(r.ticket)).toBe(86);
  });

  test('modal leftover 0 sin hermanos se cierra', () => {
    const r = sincronizarModalCobroVivo({
      cobroModal: { ticket: leftover58(), mode: 'forzar' },
      items: [leftover58()],
    });
    expect(r.accion).toBe('cerrar');
  });

  test('si el ticket vivo no cambió, el modal queda igual', () => {
    const vivo = alta86();
    const r = sincronizarModalCobroVivo({
      cobroModal: { ticket: vivo, mode: 'forzar' },
      items: [vivo],
    });
    expect(r.accion).toBe('igual');
  });
});
