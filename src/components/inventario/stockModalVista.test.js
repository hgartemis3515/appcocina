import { MAX_NUBE, guardarVista, sanearVista, vistaDesdeServidor, vistaTieneCambios } from './stockModalVista';

describe('nube de stock', () => {
  test('guarda claves válidas, en minúsculas y sin repetir', () => {
    const vista = sanearVista({ nube: ['Yuca', 'yuca', 'pierna-pollo', '!!!', ''] });
    expect(vista.nube).toEqual(['yuca', 'pierna-pollo']);
  });

  test('no pasa de 24 productos', () => {
    const nube = Array.from({ length: 30 }, (_, i) => `item${i}`);
    expect(sanearVista({ nube }).nube).toHaveLength(MAX_NUBE);
    expect(sanearVista({ nube }).nube[0]).toBe('item0');
  });

  test('una nube con productos cuenta como cambio de vista', () => {
    expect(vistaTieneCambios({ nube: ['yuca'] })).toBe(true);
    expect(vistaTieneCambios({ nube: ['!!!'] })).toBe(false);
    expect(vistaTieneCambios({})).toBe(false);
  });

  test('si el servidor manda la nube, usa esa lista', () => {
    guardarVista({ nube: ['yuca'] });
    expect(vistaDesdeServidor({ nube: ['helados'] }).nube).toEqual(['helados']);
  });

  test('si el servidor todavía no envía la nube, conserva la de este equipo', () => {
    guardarVista({ nube: ['yuca'] });
    expect(vistaDesdeServidor({ orden: [] }).nube).toEqual(['yuca']);
  });

  test('el estilo de la nube guarda tamaño, grosor y colores válidos', () => {
    const vista = sanearVista({
      nubeEstilo: { tam: 22, grosor: 6, colorFondo: '#14352C', colorBorde: 'no', colorLetra: '#F4F1EA' },
    });
    expect(vista.nubeEstilo).toEqual({
      tam: 22,
      grosor: 6,
      colorFondo: '#14352c',
      colorBorde: '#1a1200',
      colorLetra: '#f4f1ea',
    });
    expect(sanearVista({ nubeEstilo: { tam: 1 } }).nubeEstilo.tam).toBe(18);
    expect(sanearVista({ nubeEstilo: { tam: 99 } }).nubeEstilo.tam).toBe(40);
    expect(vistaTieneCambios({ nubeEstilo: { grosor: 4 } })).toBe(true);
  });
});
