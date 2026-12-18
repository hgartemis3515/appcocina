import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useConfig } from '../../contexts/ConfigContext';
import { estiloNumeroOrdenKds, textoNumeroOrdenKds } from '../../utils/estiloNumeroOrdenKds';
import { estiloCantidadPlatoKds, cantidadPlatoVaALaIzquierda } from '../../utils/estiloCantidadPlatoKds';
import { estiloNombrePlatoKds } from '../../utils/estiloNombrePlatoKds';
import { estiloNombreComplementoKds } from '../../utils/estiloNombreComplementoKds';
import { estiloParaLlevarKds } from '../../utils/estiloParaLlevarKds';
import { estiloCocineroNombreKds, textoNombreCocineroKds } from '../../utils/estiloCocineroNombreKds';
import { cantidadGuarnicionEfectiva, complementosVisiblesEnTablaKds, nombreGuarnicionSolo } from '../../utils/guarnicionesKds';
import useTiposPlatoReglas from '../../hooks/useTiposPlatoReglas';
import { itemAplicaReglaContador } from '../../utils/tipoPlatoReglasCocina';
import { platoOcultaCronometroCocina } from '../../utils/platoFlagsCocina';
import { cambiosGuarnicionVista } from '../../utils/vistaGGuarnicion';

/**
 * Componente aislado para un plato en "EN PREPARACIÓN".
 * Un solo contenedor clickeable con stopPropagation; animaciones Framer Motion por estado.
 * 🔥 CORREGIDO: Ahora usa platoIndex en lugar de platoId para el endpoint de anulación
 * 
 * v7.2: Agregado soporte para mostrar badge de cocinero que esta procesando el plato
 * v7.2.1: Agregado estado visual 'dejar' (rojo) para liberar platos tomados
 */
const PlatoPreparacion = ({
  plato,
  comandaId,
  platoId,
  platoIndex, // 🔥 NUEVO: Índice del plato en el array (necesario para anulación)
  cantidad,
  nombre,
  estadoVisual,
  nightMode = true,
  isEliminado = false,
  onToggle,
  soloLectura = false,
  accionExtra = null,
  complementosSeleccionados = [],
  // v7.2: Props para multi-cocinero
  procesandoPor = null,  // { cocineroId, nombre, alias, timestamp }
  usuarioActualId = null, // Para mostrar "Tú" vs nombre del cocinero
  // v7.5: Prop para supervisor (puede interactuar con cualquier plato)
  isSupervisorView = false,
  puedeMarcarAjeno = false,
  // NUEVO: Tipo de servicio del plato ('mesa' | 'para_llevar')
  tipoServicio = 'mesa',
  // v3.0: flags para mostrar resumen de complementos en cocina
  mostrarResumenComplementos = false,
  resumenComplementosImpresion = null,
  // PLAN OBLIGAR_ORDEN_ASIGNACION_KDS_SUPERVISOR: número de cola del plato (#1, #2, ...)
  // Precalculado por el padre con ordenColaCocinero.js. Si null, no se muestra el badge.
  numeroColaCocinero = null,
  // PLAN GUARNICIONES_SEPARADAS v1.1: si esta tarjeta es una guarnición, no pinta
  // complementosSeleccionados (ya están partidos en tarjetas hermanas).
  tipoUnidad = 'principal',         // 'principal' | 'guarnicion'
  ocultarComplementos = false,      // si true, no renderizar complementosSeleccionados
  subtitulo = null,
  ocultarCantidad = false,
  compId = null,                    // _id del subdoc complemento (para toggle de guarnición)
  estadoAlerta = null,              // null | 'alerta' | 'critica' (tiempo)
  etiquetaPrioridad = null,         // texto VIP/refire para mostrar como badge
  forzarVisibleTablaKds = false,    // omite ocultarComplementosEnTablaKds en esta fila
  domId = null,
  marcadoSos = false,
  fondoColaUno = false,
}) => {
  // v7.2: Determinar si el plato está tomado por otro cocinero
  // v7.5: EXCEPCIÓN: En modo supervisor, puede interactuar con cualquier plato
  const tomadoPorOtro = procesandoPor?.cocineroId && 
                         procesandoPor.cocineroId.toString() !== usuarioActualId?.toString();
  const puedeInteractuar = isSupervisorView || puedeMarcarAjeno || !tomadoPorOtro;
  const { config: kdsConfig } = useConfig();
  const reglasTipo = useTiposPlatoReglas();
  const ocultaColaYCronometro = itemAplicaReglaContador(
    plato,
    reglasTipo,
    tipoUnidad === 'guarnicion',
  );
  const ocultaCronometroPlato = ocultaColaYCronometro || platoOcultaCronometroCocina(plato);
  const compact = tipoUnidad === 'guarnicion';
  const ocultarCuadroCocinero = kdsConfig.ocultarCuadroCocineroAsignado === true;
  const ocultarComplementosTabla = kdsConfig.ocultarComplementosEnTablaKds === true;
  const compsTabla = complementosVisiblesEnTablaKds(
    complementosSeleccionados,
    plato,
    ocultarComplementosTabla
  );
  const mostrarBadgeGuarnicion = kdsConfig.mostrarBadgeGuarnicion !== false;
  const estiloParaLlevar = estiloParaLlevarKds(kdsConfig);
  const estiloCocinero = estiloCocineroNombreKds(kdsConfig);
  const textoCocinero = textoNombreCocineroKds(procesandoPor, {
    usuarioActualId,
    usarPronombre: kdsConfig.usarPronombreCocineroKds === true,
  });
  const textoOrdenCola = textoNumeroOrdenKds(numeroColaCocinero, kdsConfig);
  const estiloOrdenCola = estiloNumeroOrdenKds(kdsConfig);
  const estiloCantidad = estiloCantidadPlatoKds(kdsConfig);
  const cantidadALaIzquierda = cantidadPlatoVaALaIzquierda(kdsConfig);
  const estiloNombre = tipoUnidad === 'guarnicion'
    ? estiloNombreComplementoKds(kdsConfig, { compact: true })
    : estiloNombrePlatoKds(kdsConfig, { compact });
  const estiloComplemento = estiloNombreComplementoKds(kdsConfig);
  
  const handleClick = (e) => {
    e.stopPropagation();
    e.preventDefault();
    // 🔥 FIX: No permitir interacción si está tomado por otro cocinero (excepto supervisor)
    if (soloLectura || !puedeInteractuar || isEliminado) return;
    if (onToggle && platoIndex !== undefined && platoIndex !== null && platoIndex >= 0) {
      // PLAN GUARNICIONES_SEPARADAS: NUNCA caer al toggle del plato padre.
      // Si falta compId (subdoc sin _id), el padre genera fallback idx:N.
      if (tipoUnidad === 'guarnicion') {
        onToggle(comandaId, platoIndex, { tipo: 'guarnicion', compId });
        return;
      }
      onToggle(comandaId, platoIndex);
    }
  };

  const visualState = isEliminado ? 'eliminado' : estadoVisual;

  // Cronómetro propio de la guarnición (desde que se asignó / tomó).
  const [elapsedG, setElapsedG] = useState('');
  useEffect(() => {
    if (tipoUnidad !== 'guarnicion' || ocultaCronometroPlato) {
      setElapsedG('');
      return undefined;
    }
    const ini = procesandoPor?.timestamp;
    if (!ini) {
      setElapsedG('');
      return undefined;
    }
    const tick = () => {
      const ms = Date.now() - new Date(ini).getTime();
      if (!Number.isFinite(ms) || ms < 0) {
        setElapsedG('');
        return;
      }
      const total = Math.floor(ms / 1000);
      const m = Math.floor(total / 60);
      const s = total % 60;
      setElapsedG(`${m}:${String(s).padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [tipoUnidad, procesandoPor?.timestamp, ocultaCronometroPlato]);

  // PLAN GUARNICIONES_SEPARADAS v1.1.1 §9.1: la tarjeta de guarnición es compacta
  // (un tercio de la altura del plato principal). Mismo ancho, menos padding,
  // fuente y checkbox más pequeños. Se activa cuando tipoUnidad === 'guarnicion'.

  const containerVariants = {
    normal: {
      scale: 1,
      opacity: 1,
      boxShadow: '0 0 0px rgba(0,0,0,0)',
      transition: { duration: 0.2 },
    },
    procesando: {
      scale: 1,
      opacity: [1, 0.95, 1],
      boxShadow: [
        '0 0 8px rgba(251, 191, 36, 0.3)',
        '0 0 16px rgba(251, 191, 36, 0.5)',
        '0 0 8px rgba(251, 191, 36, 0.3)',
      ],
      transition: {
        duration: 1.8,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    dejar: {
      scale: 1,
      opacity: [1, 0.9, 1],
      boxShadow: [
        '0 0 8px rgba(239, 68, 68, 0.3)',
        '0 0 16px rgba(239, 68, 68, 0.5)',
        '0 0 8px rgba(239, 68, 68, 0.3)',
      ],
      transition: {
        duration: 1.5,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    seleccionado: {
      scale: 1,
      opacity: 1,
      boxShadow: [
        '0 0 12px rgba(34, 197, 94, 0.4)',
        '0 0 20px rgba(34, 197, 94, 0.6)',
        '0 0 12px rgba(34, 197, 94, 0.4)',
      ],
      transition: {
        duration: 2.2,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    eliminado: {
      scale: 1,
      opacity: 0.6,
      boxShadow: '0 0 0px rgba(0,0,0,0)',
      transition: { duration: 0.2 },
    },
  };

  const iconVariants = {
    normal: { scale: 1, rotate: 0 },
    procesando: {
      y: [-1.5, 1.5, -1.5],
      rotate: [0, 3, -3, 0],
      transition: {
        duration: 1.5,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    dejar: {
      x: [-2, 2, -2],
      rotate: [0, -5, 5, 0],
      transition: {
        duration: 1.2,
        repeat: Infinity,
        ease: 'easeInOut',
      },
    },
    seleccionado: {
      scale: [0, 1.1, 1],
      rotate: [0, -15, 0],
      transition: {
        type: 'spring',
        stiffness: 500,
        damping: 15,
      },
    },
    eliminado: { scale: 1, opacity: 0.5 },
  };

  const getBackgroundClass = () => {
    if (isEliminado) return 'bg-red-500/15 text-red-500 border-red-500/30';
    if (fondoColaUno && estadoVisual !== 'dejar' && estadoVisual !== 'seleccionado') {
      return nightMode
        ? 'bg-yellow-400/30 text-yellow-200 border-yellow-400/50'
        : 'bg-yellow-400/20 text-yellow-700 border-yellow-400/50';
    }
    switch (estadoVisual) {
      case 'seleccionado':
        return nightMode ? 'bg-green-500/30 text-green-400 border-green-500/50' : 'bg-green-500/20 text-green-700 border-green-500/50';
      case 'dejar':
        return nightMode ? 'bg-red-500/30 text-red-300 border-red-500/50' : 'bg-red-500/20 text-red-700 border-red-500/50';
      case 'procesando':
        return nightMode ? 'bg-yellow-400/30 text-yellow-200 border-yellow-400/50' : 'bg-yellow-400/20 text-yellow-700 border-yellow-400/50';
      default:
        return nightMode ? 'text-white border-transparent hover:bg-gray-700/50' : 'text-gray-900 border-transparent hover:bg-gray-100';
    }
  };

  let checkBorderColor = nightMode ? '#6b7280' : '#9ca3af';
  let checkBgColor = 'transparent';
  if (estadoVisual === 'seleccionado') {
    checkBorderColor = '#22c55e';
    checkBgColor = 'rgba(34, 197, 94, 0.2)';
  } else if (estadoVisual === 'dejar') {
    checkBorderColor = '#ef4444';
    checkBgColor = 'rgba(239, 68, 68, 0.2)';
  } else if (estadoVisual === 'procesando') {
    checkBorderColor = '#fbbf24';
    checkBgColor = 'rgba(251, 191, 36, 0.2)';
  } else if (nightMode) {
    checkBorderColor = '#6b7280';
  }

  if (tipoUnidad === 'guarnicion' && ocultarComplementosTabla && !forzarVisibleTablaKds) return null;

  return (
    <motion.div
      id={domId || undefined}
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !isEliminado && onToggle && platoIndex !== undefined) {
          e.stopPropagation();
          e.preventDefault();
          onToggle(comandaId, platoIndex); // 🔥 CORREGIDO: Pasar índice, no ID
        }
      }}
      className={`font-semibold leading-tight ${compact ? 'px-2 py-0.5' : 'px-3 py-2'} rounded-none flex items-center gap-2 ${soloLectura ? 'cursor-default' : 'cursor-pointer'} border-b border-x-0 border-t-0 ${getBackgroundClass()} ${isEliminado ? 'line-through cursor-not-allowed' : ''} ${marcadoSos ? 'kds-sos-blink' : ''}`}
      style={{
        fontFamily: 'Arial, sans-serif',
        fontSize: compact ? '13px' : '18px',
        ...(ocultarComplementosTabla && !compact ? { minHeight: '64px' } : {}),
      }}
      title={isEliminado ? 'Plato eliminado' : estadoVisual === 'dejar' ? '🔄 Cambiar plato' : estadoVisual === 'procesando' ? '⏳ Procesando' : estadoVisual === 'seleccionado' ? '✓ Listo para finalizar' : 'Click para marcar plato'}
      variants={containerVariants}
      initial="normal"
      animate={visualState}
      whileHover={!isEliminado ? { scale: 1 } : {}}
      whileTap={!isEliminado ? { scale: 1 } : {}}
    >
      {!soloLectura && (
      <div
        className={`${compact ? 'w-5 h-5' : 'w-8 h-8'} border-2 rounded flex items-center justify-center pointer-events-none flex-shrink-0`}
        style={{
          borderColor: checkBorderColor,
          backgroundColor: checkBgColor,
          ...(isEliminado ? { opacity: 0.5 } : {}),
        }}
      >
        {visualState === 'seleccionado' && (
          <motion.svg
            className={`${compact ? 'w-3 h-3' : 'w-5 h-5'} text-white`}
            fill="currentColor"
            viewBox="0 0 20 20"
            variants={iconVariants}
            initial="normal"
            animate="seleccionado"
            aria-hidden
          >
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </motion.svg>
        )}
        {visualState === 'dejar' && (
          <motion.span
            className={compact ? 'text-sm' : 'text-xl'}
            variants={iconVariants}
            animate="dejar"
            style={{ filter: 'drop-shadow(0 2px 4px rgba(239, 68, 68, 0.5))' }}
            aria-hidden
          >
            ↩️
          </motion.span>
        )}
        {visualState === 'procesando' && (
          <motion.span
            className={compact ? 'text-sm' : 'text-xl'}
            variants={iconVariants}
            animate="procesando"
            style={{ filter: 'drop-shadow(0 2px 4px rgba(252, 211, 77, 0.5))' }}
            aria-hidden
          >
            ⏳
          </motion.span>
        )}
        {visualState === 'normal' && (
          <div
            className={`${compact ? 'w-2.5 h-2.5' : 'w-4 h-4'} rounded border-2 ${nightMode ? 'bg-gray-600 border-gray-500' : 'bg-gray-300 border-gray-400'}`}
            aria-hidden
          />
        )}
        {visualState === 'eliminado' && (
          <span className="text-red-500 text-lg font-bold" aria-hidden>✕</span>
        )}
      </div>
      )}
      <div className="flex-1 pointer-events-none">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1.5 min-w-0 ${ocultarComplementosTabla && !compact ? 'flex-1' : ''}`}>
            {cantidadALaIzquierda && (
            <span style={estiloCantidad} title={`Cantidad: ${cantidad}`} className={ocultarCantidad ? 'hidden' : undefined}>
              {cantidad}
            </span>
            )}
            <span
              style={ocultarComplementosTabla && !compact
                ? { ...estiloNombre, display: 'flex', alignItems: 'center', minHeight: '40px', flex: '1 1 auto', boxSizing: 'border-box' }
                : estiloNombre}
            >
              {nombre}
            </span>
            {!cantidadALaIzquierda && (
            <span style={estiloCantidad} title={`Cantidad: ${cantidad}`} className={ocultarCantidad ? 'hidden' : undefined}>
              {cantidad}
            </span>
            )}
          </span>
          {subtitulo ? (
            <span className="basis-full text-[10px] leading-tight font-normal opacity-70">
              {subtitulo}
            </span>
          ) : null}

          {/* v7.2: Badge de cocinero que esta procesando el plato */}
          {procesandoPor?.cocineroId && !ocultarCuadroCocinero && (
            <motion.span
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className={`inline-flex items-center gap-1 ${compact ? 'px-1 py-0 text-[10px]' : 'px-2 py-0.5 text-xs'} font-medium`}
              style={estiloCocinero}
              title={`Tomado por: ${procesandoPor.nombre || procesandoPor.alias || 'Cocinero'}`}
            >
              <motion.span
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                👨‍🍳
              </motion.span>
              <span className={compact ? 'max-w-[50px] truncate' : 'max-w-[60px] truncate'}>
                {textoCocinero}
              </span>
              {/* PLAN OBLIGAR_ORDEN_ASIGNACION_KDS_SUPERVISOR: #N de cola por cocinero (FIFO por timestamp) */}
              {numeroColaCocinero != null && !ocultaColaYCronometro && kdsConfig.ocultarNumeroOrdenPlato !== true && (
                <span
                  className="ml-1 shrink-0"
                  style={estiloOrdenCola}
                  title={`Orden de asignación: ${textoOrdenCola} (1 = más antiguo)`}
                >
                  {textoOrdenCola}
                </span>
              )}
            </motion.span>
          )}

          {(tipoServicio === 'para_llevar' || tipoServicio === 'extra_llevar') && (
            <span className="basis-full flex">
              <span
                style={estiloParaLlevar}
                title={tipoServicio === 'extra_llevar'
                  ? 'Extra cliente (para llevar sin pago adelantado)'
                  : 'Este plato es para llevar (no se sirve en mesa)'}
              >
                {tipoServicio === 'extra_llevar' ? 'EXTRA CLIENTE' : 'PARA LLEVAR'}
              </span>
            </span>
          )}
        </div>
        
        {tipoUnidad !== 'guarnicion' && (() => {
          const g = plato?.guarnicionesCambio;
          const salieron = Array.isArray(g?.salieron) ? g.salieron : [];
          const entraron = Array.isArray(g?.entraron) ? g.entraron : [];
          const n = Math.max(salieron.length, entraron.length);
          const pares = [];
          for (let i = 0; i < n; i += 1) {
            const salio = String(salieron[i]?.opcion || salieron[i]?.nombre || '').trim();
            const entro = String(entraron[i]?.opcion || entraron[i]?.nombre || '').trim();
            if (salio || entro) pares.push({ salio, entro });
          }
          const lista = pares.length ? pares : cambiosGuarnicionVista(plato);
          if (!lista.length) return null;
          return (
            <div className="basis-full pl-1 text-[13px] font-bold leading-tight" style={{ fontFamily: 'Arial, sans-serif' }}>
              {lista.map((par, i) => (
                <div key={`${par.salio}-${par.entro}-${i}`}>
                  {par.salio ? <span style={{ textDecoration: 'line-through' }}>{par.salio}</span> : null}
                  {par.salio && par.entro ? ' → ' : null}
                  {par.entro || null}
                </div>
              ))}
            </div>
          );
        })()}

        {/* PLAN GUARNICIONES_SEPARADAS v1.1: badge de guarnición + alerta de tiempo */}
        {tipoUnidad === 'guarnicion' && (mostrarBadgeGuarnicion || elapsedG || estadoAlerta) && (
          <div className="flex items-center gap-1 pointer-events-none">
            {mostrarBadgeGuarnicion && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-lime-500/20 text-lime-300 border border-lime-400/40" title="Guarnición">
                🥗 Guarnición
              </span>
            )}
            {elapsedG && !ocultaCronometroPlato && (
              <span
                className="px-1.5 py-0.5 rounded-full text-[9px] font-bold tabular-nums bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                title="Cronómetro de esta guarnición (no el del plato principal)"
              >
                ⏱ {elapsedG}
              </span>
            )}
            {estadoAlerta === 'critica' && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-red-500/30 text-red-200 border border-red-400/50 animate-pulse" title="Atrasada (crítica)">
                ⏰ Atrasada
              </span>
            )}
            {estadoAlerta === 'alerta' && (
              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/40" title="Atrasada">
                ⏱️
              </span>
            )}
          </div>
        )}
        {/* Etiqueta de prioridad VIP/refire/tiempo limitado */}
        {etiquetaPrioridad && (
          <span className="self-start px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-fuchsia-500/25 text-fuchsia-200 border border-fuchsia-400/40" title={etiquetaPrioridad}>
            {etiquetaPrioridad}
          </span>
        )}

        {/* PLAN GUARNICIONES_SEPARADAS v1.1.1: la tarjeta de guarnición muestra
            solo "1 Arroz" (cantidad + nombre de la guarnición, sin padre) en la
            línea principal ({cantidad} {nombre}). La relación visual la da la
            posición (debajo del principal) + el badge "🥗 Guarnición".
            No se renderiza un título extra para evitar duplicado. */}

        {tipoUnidad !== 'guarnicion' && String(plato?.notaEspecial || '').trim() && (
          <div
            className={`text-xs leading-tight pl-1 mt-0.5 pointer-events-none ${
              nightMode ? 'text-amber-200' : 'text-amber-800'
            }`}
            style={{ fontFamily: 'Arial, sans-serif', fontSize: '12px' }}
            title="Nota especial del mozo"
          >
            📌 {String(plato.notaEspecial).trim()}
          </div>
        )}

        {compsTabla.length > 0 && !ocultarComplementos && (
          <div className="flex flex-col gap-0.5 pointer-events-none mt-0.5">
            {compsTabla.map((comp, i) => {
              // v2.0: Mostrar siempre la cantidad del complemento
              const opcionTexto = nombreGuarnicionSolo(comp) || (Array.isArray(comp.opcion) ? comp.opcion.join(', ') : comp.opcion);
              const cantidadComp = cantidadGuarnicionEfectiva(comp, { ...plato, cantidad });
              
              return (
                <span key={i} className="leading-tight pl-1">
                  <span style={estiloComplemento}>
                    {opcionTexto} x{cantidadComp}
                  </span>
                </span>
              );
            })}
          </div>
        )}

        {/* v3.0: Resumen agregado de complementos (Σ unidades + monto extra) */}
        {mostrarResumenComplementos && !ocultarComplementosTabla && complementosSeleccionados && complementosSeleccionados.length > 0 && (() => {
          const flags = resumenComplementosImpresion || {};
          const mostrarCantidad = flags.mostrarCantidad !== false;
          const mostrarMontoExtra = flags.mostrarMontoExtra !== false;
          let totalUnidades = 0;
          let extra = 0;
          for (const c of complementosSeleccionados) {
            const cant = cantidadGuarnicionEfectiva(c, { ...plato, cantidad });
            totalUnidades += cant;
            extra += (Number(c.precio) || 0) * (Math.max(1, Number(c.cantidad) || 1));
          }
          if (totalUnidades === 0) return null;
          const partes = [];
          if (mostrarCantidad) {
            partes.push(`${totalUnidades} ${totalUnidades === 1 ? 'ud.' : 'uds.'}`);
          }
          if (mostrarMontoExtra && extra > 0) {
            partes.push(`(+S/. ${extra.toFixed(2)})`);
          }
          const textoResumen = partes.join(' ').trim();
          if (!textoResumen) return null;
          return (
            <div
              className={`text-xs leading-tight pl-1 mt-0.5 pt-0.5 border-t border-gray-700/50 font-semibold ${nightMode ? 'text-amber-400' : 'text-amber-600'}`}
              style={{ fontFamily: 'Arial, sans-serif', fontSize: '12px' }}
            >
              Σ Complementos: {textoResumen}
            </div>
          );
        })()}
      </div>
      {accionExtra ? (
        <span
          className="flex-shrink-0"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {accionExtra}
        </span>
      ) : null}
    </motion.div>
  );
};

export default PlatoPreparacion;
