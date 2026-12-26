/**
 * Entregar plato del pass: mismas líneas que el PUT individual
 * (nuevoEstado salio), en un solo lote.
 */

export function armarLineasEntregaPass(platos = []) {
  return (platos || []).map((p) => {
    const linea = {
      comandaId: p.comandaId,
      platoId: p.platoId,
      platoIndex: p.platoIndex,
      nuevoEstado: 'salio'
    };
    if (Number(p.cantidadEntregar) >= 1) {
      linea.cantidadEntregar = Number(p.cantidadEntregar);
    }
    return linea;
  });
}

export function resultadosLoteAEntregaPass(platos = [], resultados = []) {
  const exitosKeys = [];
  let fallidos = 0;
  (platos || []).forEach((p, idx) => {
    const r = (resultados || []).find((item) => (
      String(item?.comandaId) === String(p.comandaId)
      && (
        (item?.platoIndex != null && Number(item.platoIndex) === Number(p.platoIndex))
        || String(item?.platoId) === String(p.platoId)
      )
    )) || resultados[idx];
    if (r && r.exito === true) {
      exitosKeys.push(`${p.comandaId}-${p.platoIndex}`);
    } else {
      fallidos += 1;
    }
  });
  return { exitosKeys, fallidos };
}
