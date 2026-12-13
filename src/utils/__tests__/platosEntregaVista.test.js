import { resumenEntregaDeTickets } from '../platosEntregaVista';

const plato = (extra) => ({ eliminado: false, anulado: false, ...extra });

describe('resumenEntregaDeTickets', () => {
  test('separa entregados y pendientes con el valor de cada plato', () => {
    const resumen = resumenEntregaDeTickets([{
      comandas: [{
        _id: 'c16',
        numeroComandaDia: 16,
        platos: [
          plato({ _id: 'a', nombre: 'Pachamanca 2 sabores', estado: 'en_espera', precioUnitario: 58, cantidad: 1 }),
          plato({ _id: 'b', nombre: 'Chicha Jora Jarra', estado: 'entregado', precioUnitario: 18, cantidad: 1 }),
          plato({ _id: 'c', nombre: 'Coca cola 1/2 litro', estado: 'entregado', precioUnitario: 6, cantidad: 1 }),
        ],
      }],
    }]);
    expect(resumen.entregados.map((l) => l.nombre)).toEqual(['Chicha Jora Jarra', 'Coca cola 1/2 litro']);
    expect(resumen.totalEntregados).toBe(24);
    expect(resumen.pendientes.map((l) => [l.nombre, l.subtotal])).toEqual([['Pachamanca 2 sabores', 58]]);
    expect(resumen.totalPendientes).toBe(58);
  });

  test('un grupo no duplica la misma comanda y el pagado cuenta como entregado', () => {
    const comanda = {
      _id: 'c9',
      numeroComandaDia: 9,
      platos: [
        plato({ _id: 'seco', nombre: 'Seco de carnero', estado: 'pagado', precioUnitario: 36, cantidad: 1 }),
        plato({ _id: 'jalea', nombre: 'Jalea', estado: 'pedido', precioUnitario: 39, cantidad: 1, eliminado: true }),
      ],
    };
    const resumen = resumenEntregaDeTickets([
      { comandas: [comanda] },
      { comandas: [comanda] },
    ]);
    expect(resumen.entregados).toHaveLength(1);
    expect(resumen.entregados[0].subtotal).toBe(36);
    expect(resumen.pendientes).toHaveLength(0);
    expect(resumen.totalEntregados).toBe(36);
  });

  test('usa la cantidad pedida del plato, no la cantidad restante', () => {
    const resumen = resumenEntregaDeTickets([{
      comandas: [{
        _id: 'c13',
        cantidades: [1],
        platos: [
          plato({ _id: 'mixto', nombre: 'Mixto leña', estado: 'entregado', precioUnitario: 65, cantidad: 2 }),
        ],
      }],
    }]);
    expect(resumen.entregados[0].cantidad).toBe(2);
    expect(resumen.entregados[0].subtotal).toBe(130);
  });

  test('sin comandas pobladas no inventa platos', () => {
    expect(resumenEntregaDeTickets([{ comandas: ['solo-id'] }]).tieneDatos).toBe(false);
    expect(resumenEntregaDeTickets([]).tieneDatos).toBe(false);
  });
});
