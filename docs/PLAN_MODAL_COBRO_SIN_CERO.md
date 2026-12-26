# Plan: modal de cobro sin S/ 0 en tickets y pagos adelantados

> Fecha: 2026-12-25  
> App: `appcocina` (tabla de comandas y pagos adelantados)  
> Caso real: comanda del día **#58** (comandaNumber 8191), mesa 6, cliente Gracias, grupo con **#63**.

**Goal:** Que el modal de cobro de cocina nunca muestre S/ 0 cuando hay un cobro real, y que si un plato se elimina con el modal abierto el monto se corrija o el modal se cierre.

**Architecture:** Solo capa de vista. Un resolvedor elige el ticket cobrable que ya existe en `items`, el modal se reengancha a esa lista en vivo y se bloquea confirmar en 0. Recorte, boucher, aprobación, sockets y escrituras Mongo quedan iguales.

**Tech Stack:** React CRA `appcocina`, Jest (`react-scripts test`), totales de `ticketTotales.js` (precios con IGV 10.5% ya incluido).

## Global Constraints

- `preciosIncluyenIGV = true`, `igvPorcentaje = 10.5`. Total de cuenta = suma de precios. IGV = total * 10.5 / 110.5.
- No alterar el flujo de datos: no tocar `recortarPlatosAlta`, `sincronizarDescuentoTicketsComanda`, `forzarPagoTicketComanda`, boucher ni aprobación.
- No inventar un total de pantalla que el backend no vaya a cobrar.
- Tickets PRUEBA (`esPrueba === true`) pueden cobrarse en 0.
- Copiar el mismo arreglo en `TicketsPpaPage` y `PpaSidebar` (ambos abren `CobroFacturacionModal`).

---

## 1. Qué pasó en #58

Datos Mongo `lasgambusinas` (lectura 2026-12-25):

| Documento | Hecho |
|---|---|
| Comanda #58 `_id 6b2ebcc1df40ec88f731e78c` | Ceviche 39 + 1/4 pollo 33 + Coca 14 = **86**. Baby 42 eliminado. Status pagado. |
| Alta #7290 | Leftover: solo baby `eliminado`, `total: 0`. Luego `isActive: false`. |
| Alta #7295 (#63, 2 lomos 72) | Reemplazada por solicitud de cobro. |
| Pago #7331 | Comandas 8191+8196, platos visibles **158**, boucher, aprobado. `total: 158` (IGV desglosado adentro: subtotal 142.99). |

Flujo de datos (codebase-memory, proyecto `GAMBUSINAS`):

```
anularPlato / comandaController
  → sincronizarDescuentoTicketsComanda
    → marcarYRestarPlatosEliminados
    → aplicarDescuentoAVistaTicket   // platos visibles; leftover baby ⇒ 0
  → emitirTicketsActualizados
    → GET /api/aprobacion/pendientes
      → useTablaAprobacion.normalizeTicket
        → aplicarTotalNetoTicket
          → TicketsPpaPage.items

Cajero pulsa Forzar cobro en el GRUPO
  → abrirForzarPago(grupoTicket)
    → abrirCobro(..., 'forzar')
      → ticketParaCobroGrupo(_grupoTickets)
        → ticketsForzablesDeGrupo  // solo sin boucher
          → leftover #7290 (total 0)
      → setCobroModal({ ticket: leftover })  // snapshot congelado
        → CobroFacturacionModal.totalesVistaTicket
          → neto 0, bruto 0  → "Total a cobrar S/. 0.00"
```

`cobroModal.ticket` no se actualiza cuando `items` cambia. El modal podía quedarse en 0 aunque la lista ya tuviera el ticket de pago.

Mostrar 86 o 158 sobre el leftover sería falso: `forzarPagoTicketComanda` recalcula con `aplicarDescuentoAVistaTicket` sobre los platos guardados del ticket abierto. Si se fuerza el leftover, el cobro real sigue en 0.

## 2. Idea (solo UI)

Al abrir o refrescar el modal:

1. Calcular el monto visible con la misma regla del modal (`neto > 0 ? neto : bruto`; reserva seña usa `montoCaja`).
2. Si ese ticket ya tiene monto > 0, o es PRUEBA, abrirlo tal cual (con la copia viva de `items` si existe).
3. Si el monto es 0, buscar hermanos del mismo pedido o de las mismas comandas en `items`:
   - primero un pendiente que `ticketPuedeAprobarse` y monto > 0 (caso #7331 = 158);
   - si no, forzables con monto > 0 (caso alta aún viva con 86);
   - si hay varios, armar el grupo con `ticketParaDetalleGrupo`.
4. Si no queda nada cobrable: no abrir; si el modal ya estaba abierto, cerrarlo.
5. Mientras el modal está abierto, reenganchar `cobroModal.ticket` a `items`. Si un plato se elimina y el ticket vivo baja de 128 a 86, el modal muestra 86. Si queda 0 y no hay hermano, se cierra.
6. El botón confirmar queda bloqueado si el total es ≤ 0 y no es PRUEBA.

No se escribe nada nuevo en Mongo. No se cambia `ticketParaCobroGrupo` (sigue filtrando forzables); el resolvedor actúa después.

## 3. Archivos

| Acción | Ruta |
|---|---|
| Crear | `appcocina/src/utils/resolverTicketCobro.js` |
| Crear | `appcocina/src/utils/__tests__/resolverTicketCobro.test.js` |
| Crear | `appcocina/docs/PLAN_MODAL_COBRO_SIN_CERO.md` |
| Modificar | `appcocina/src/components/pages/TicketsPpaPage.jsx` (`abrirCobro`, sync del modal) |
| Modificar | `appcocina/src/components/Principal/PpaSidebar.jsx` (mismo `abrirCobro` y sync) |
| Modificar | `appcocina/src/components/common/CobroFacturacionModal.jsx` (bloquear confirmar en 0) |
| No tocar | backend recorte, forzar pago, sockets, `useTablaAprobacion` persistencia |

## 4. Contratos

```js
montoVisibleCobro(ticket) → number
ticketEsCobrableEnModal(ticket) → boolean  // PRUEBA o monto > 0
hermanosDeTicketCobro(ticket, items) → ticket[]
resolverAperturaCobro({ ticket, mode, items }) → { ok, ticket, mode, aviso }
sincronizarModalCobroVivo({ cobroModal, items }) → { accion: 'igual'|'actualizar'|'cerrar', ticket?, mode?, aviso? }
huellaTicketCobro(ticket) → string
MENSAJE_SIN_MONTO_COBRO → string
```

`resolverAperturaCobro`:

- Conserva las guardas actuales: en `cobrar`, si no es aprobable ni saldo de reserva, `{ ok: false, aviso: 'Este ticket aún no tiene cobro...' }`.
- En grupo `forzar`, parte de `_grupoTickets` (o `ticketParaCobroGrupo` si hace falta) y aplica el filtro de monto.
- Si el leftover está en 0 y el hermano de pago 158 está pendiente con boucher, devuelve ese hermano en modo `cobrar`.

`sincronizarModalCobroVivo`:

- Busca por `_id` (y por ids de `_grupoTickets`) dentro de `items`.
- Si el vivo tiene monto, actualiza el snapshot.
- Si el vivo es 0 o ya no está, re-resuelve hermanos.
- Si no hay cobrable, `accion: 'cerrar'`.

## 5. Tareas TDD

### Task 1: Tests del resolvedor (caso #58)

**Files:** `appcocina/src/utils/__tests__/resolverTicketCobro.test.js`

Fixtures:

- Leftover #7290: un plato baby `eliminado`, `total: 0`, alta pendiente, sin boucher, pedido `p58`.
- Alta post-eliminación: Ceviche 39 + 1/4 pollo 33 + Coca 14, baby eliminado. Visible **86**.
- Pago #7331: platos 39+33+14+36+36 = **158**, boucher, `comanda_completa`, pendiente.
- PRUEBA: `esPrueba: true`, total 0.

Casos:

1. `montoVisibleCobro(leftover) === 0` y `montoVisibleCobro(pago158) === 158`.
2. Abrir forzar leftover solo, sin hermanos → `ok: false`.
3. Abrir forzar leftover con pago 158 en `items` → ticket 158, mode `cobrar`.
4. Abrir forzar grupo `[leftover, pago158]` → no leftover; cobro 158.
5. Abrir forzar alta viva 86 → 86, mode `forzar`.
6. Sync modal leftover 0 → pago 158 aparece en `items` → actualizar a 158.
7. Sync modal 128 luego items con baby eliminado y total 86 → actualizar a 86.
8. Sync modal leftover 0 sin hermanos → cerrar.
9. PRUEBA 0 → `ok: true`.

Run:

```bash
cd appcocina
set CI=true&& npm test -- --watchAll=false --testPathPattern=resolverTicketCobro
```

Expected RED: `Cannot find module '../resolverTicketCobro'`.

### Task 2: Implementar `resolverTicketCobro.js`

Implementación mínima para pasar Task 1. Reutilizar:

- `totalesVistaTicket`, `desgloseAdelantoReserva`
- `ticketPuedeAprobarse`, `ticketPuedeForzarPago`, `ticketReservaSaldoPendiente`
- `ticketParaDetalleGrupo`, `pedidoIdDeTicket`
- `getComandaIdsFromTicket`, `idsTicketsCobro`

### Task 3: Cablear tabla y sidebar

`abrirCobro` llama `resolverAperturaCobro({ ticket, mode, items })`. Si `!ok`, `alert(aviso)` y return.

`useEffect` sobre `[cobroModal, items]` llama `sincronizarModalCobroVivo`. Actualizar solo si cambia `huellaTicketCobro`. Cerrar con `alert` si ya no hay monto.

`handleConfirmCobro` no dispara forzar/aprobar si el ticket del modal no es cobrable y no es PRUEBA.

### Task 4: Modal

En `CobroFacturacionModal`:

- `confirmarBloqueado = totalCobrar <= 0 && ticket.esPrueba !== true`
- submit: mismo bloqueo con mensaje `No hay monto por cobrar.`
- botón confirmar `disabled={loading || confirmarBloqueado}`

### Task 5: Pruebas y tabla

1. Tests nuevos + `ticketTotales.saldoPendiente` + `ticketSort.groupByMozo`.
2. Abrir App Cocina → tabla de tickets y pagos adelantados.
3. Comprobar que #58 / leftover #7290 no abre modal en S/ 0 (hoy el leftover está inactivo; el fixture cubre el estado en que el modal mostró 0).
4. Si hay pendientes con monto, abrir cobro y ver total > 0.
5. Ticket PRUEBA, si aparece, puede mostrar 0.

## 6. Qué no cambia

- Agrupar por `pedidoId`.
- Números del día (#58) vs `comandaNumber` (8191).
- Forzar pago en backend.
- Recorte de altas y leftover `eliminado`.
- Cálculo IGV 10.5% incluido.

## 7. Criterio de listo

- Abrir cobro del leftover #58 no muestra S/ 0; muestra 158 si el pago del grupo sigue pendiente, o no abre si ya no hay nada que cobrar.
- Con el modal abierto, eliminar un plato actualiza el total o cierra el modal.
- Confirmar en 0 queda bloqueado, salvo PRUEBA.
- Tests del resolvedor en verde.
- Flujo de persistencia intacto.
