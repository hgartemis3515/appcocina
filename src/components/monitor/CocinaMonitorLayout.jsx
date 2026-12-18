import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import moment from 'moment-timezone';
import axios from 'axios';
import { getServerBaseUrl } from '../../config/apiConfig';
import { clampColumnas } from '../../config/monitorVisualConstants';
import { esModoFijoUrl, numeroMonitorDesdeUrl, suscribirDisenoMonitor, leerDisenoMonitorLocal, guardarDisenoMonitorLocal, storageKeyDisenoMonitor } from '../../utils/monitorDesignSync';
import { useHubChromeZoom } from '../../hooks/useHubChromeZoom';
import PlatoMonitorRow from './PlatoMonitorRow';
import CocineroPlatoCard from './CocineroPlatoCard';
import MonitorTarjetasGrid from './MonitorTarjetasGrid';
import CocineroBlockHeader from './CocineroBlockHeader';
import CocineroSelectorDropdown from './CocineroSelectorDropdown';
import MonitorEmptyState from './MonitorEmptyState';
import MonitorConfigPanel from './MonitorConfigPanel';
import SearchBar from '../additionals/SearchBar';
import AlertaInventarioFranja from './AlertaInventarioFranja';
import StockInventarioFranja, { estiloStockPantalla } from '../inventario/StockInventarioFranja';
import { clavesFranjaMonitor, useStockMio } from '../inventario/useStockMio';
import useCocinaMonitorTimer from '../../hooks/useCocinaMonitorTimer';
import { calcularSegundos, nivelAlerta } from '../../hooks/useCocinaMonitorTimer';
import { asignarNumeroGlobal, colorLineaDesdeId, obtenerCantidadLinea } from '../../utils/numeracionTimersMonitor';
import { BADGE_DEFAULTS, textoCantidadBadge } from '../../utils/monitorBadgeStyles';
import { fetchConfiguracionCocina } from '../../hooks/useConfiguracionCocina';
import { grupoIdEstable } from '../../hooks/useCocinaMonitorFilter';
// PLAN GUARNICIONES_SEPARADAS v1.1.1 §10: helpers para el panel de guarniciones
import {
  nombreCocinaComplemento,
  nombreGuarnicionSolo,
  pronombreDesdeCatalogo,
  tiempoInicioGuarnicion,
  tiempoInicioGrupo,
  recolectarGuarnicionesMonitor,
  agrupacionGuarnicionesOn,
  formatearReferenciaPadre,
  tokenGuarnicion,
  cantidadGuarnicionEfectiva,
  deduplicarGuarnicionesJunta,
  claveGrupoGuarnicionMonitor,
  nombreCatalogoPlatoCocina,
  lineaListaGuarnicionMerge,
} from '../../utils/guarnicionesKds';
// §10: resolver el nombre de cocina del plato padre (alias nombreCocina, no el
// nombre comercial que incluye complementos).
import { obtenerNombreDisplayCocina, textoMesaComanda } from '../../utils/platoHelpers';
import { primerCocineroIdFiltro, esUnSoloCocineroFiltro } from '../../utils/cocineroFiltroIds';
import NotasMonitorFranja from './NotasMonitorFranja';
import {
  recolectarNotasMonitor,
  cocineroDesdeProcesandoPor,
  pronombreReferenciaPrincipal,
  textosNotasDeGrupo,
  clavesPadreDeItemMonitor,
  anexarNotasCuadroItems,
} from '../../utils/notasMonitor';
import { contarGuarnicionesPorNombre, claveNombreComplemento } from '../../utils/nombreComplementoCanonico';
import ContadorGuarnicionesBar from './ContadorGuarnicionesBar';
import useTiposPlatoReglas from '../../hooks/useTiposPlatoReglas';
import useFullscreen from '../../hooks/useFullscreen';
import useSosCocineras from '../../hooks/useSosCocineras';
import {
  anotarReglasTipoEnItems,
  partirItemsHorizontales,
  partirBloquesHorizontales,
  slugsTipoDePlato,
} from '../../utils/tipoPlatoReglasCocina';
import { platoJuntaGuarnicionesEntreVariantes } from '../../utils/platoFlagsCocina';
import { agruparItemsVistaG } from '../../utils/vistaGGuarnicion';
import { comandasVisiblesTablaKds, mapaIndiceTablaKds } from '../../utils/ordenColaCocinero';
import { FaExpand, FaCompress } from 'react-icons/fa';

const STORAGE_DESIGN_KEY = 'cocinaMonitorDesign';

const colorAcentoPorCocineroHeader = (alias) => {
  if (!alias) return '#d4af37';
  const paleta = ['#d4af37', '#60a5fa', '#34d399', '#f472b6', '#a78bfa', '#fb923c', '#22d3ee', '#facc15'];
  let h = 0;
  for (let i = 0; i < alias.length; i++) h = (h * 31 + alias.charCodeAt(i)) >>> 0;
  return paleta[h % paleta.length];
};

// Toda clave de este objeto viaja en Guardar/Cargar perfil (snapshotConfigPerfil).
const DEFAULT_CONFIG = {
  fuenteFamilia: 'Inter, system-ui, sans-serif',
  fuenteFamiliaCustom: '',
  tamanioFuentePlato: 36,
  tamanioFuenteDetalle: 20,
  tamanioFuenteCronometro: 28,
  tamanioCronometroCabecera: null,
  tamanioFuenteCocinero: 28,
  colorFondo: '#0a0a0f',
  colorTextoPrincipal: '#ffffff',
  colorTextoPlato: null,
  colorTextoDetalle: null,
  colorTextoSecundario: '#9ca3af',
  colorAcento: '#d4af37',
  colorAlertaAmarilla: '#fbbf24',
  colorAlertaRoja: '#ef4444',
  colorFilaPlato: '#1a1a28',
  icono: '🍳',
  espaciadoFilas: 'normal',
  layoutColumnas: 1,
  // PLAN GUARNICIONES_SEPARADAS v1.1.1 §10: columnas del panel de guarniciones
  // (split 50/50 cuando "Lista complementos" está activo).
  layoutColumnasGuarniciones: 1,
  // §10: si false, las guarniciones heredan el diseño de lista de los platos
  // (mismas columnas). Si true, se habilita la personalización independiente
  // del panel de guarniciones (columnas, etc.).
  diferenciarDisenoGuarniciones: false,
  ocultarCronometroGuarniciones: false,
  ocultarCuadroGuarniciones: false,
  ocultarBuscadorPlatos: false,
  // Si ocultarBuscadorPlatos: el buscador se reemplaza por el contador (misma barra).
  mostrarContadorGuarniciones: false,
  contadorGuarnicionesConPronombre: false,
  colorTextoContadorGuarniciones: null,
  tamanioFuenteContadorGuarniciones: null,
  fuenteFamiliaContadorGuarniciones: null,
  contadorGuarnicionesClaves: ['arroz', 'papa frita', 'ensalada'],
  stockInventarioActivo: false,
  stockInventarioClaves: [],
  stockPosicion: 'arriba',
  ocultarTituloVista: false,
  ocultarIconoPantallaCompleta: false,
  ocultarPendientes: false,
  ocultarHora: false,
  horaJuntoStock: false,
  mostrarTitulosListasSplit: false,
  tituloListaPlatos: 'PLATOS',
  tituloListaGuarniciones: 'Lista de Guarniciones',
  // vertical = lista platos | lista guarniciones (lado a lado). horizontal = una debajo de la otra.
  orientacionSplit: 'vertical',
  grosorSeparadorSplit: 2,
  colorSeparadorSplit: null,
  alinearTituloListaSplit: 'izquierda',
  colorTituloListaSplit: null,
  tamanioTituloListaSplit: 13,
  pesoTituloListaSplit: '800',
  fuenteFamiliaTituloListaSplit: null,
  mostrarPronombreCocineroGuarnicion: true,
  heredarEstiloPronombrePadre: true,
  colorTextoPronombreGuarnicion: null,
  tamanioFuentePronombreGuarnicion: null,
  fuenteFamiliaPronombreGuarnicion: null,
  notasJuntoAGuarniciones: true,
  cuadroGuarnicionSiHayNota: true,
  mostrarTablaNotas: true,
  tituloTablaNotas: 'Notas:',
  colorTextoNotas: null,
  tamanioFuenteNotas: 14,
  pesoFuenteNotas: '600',
  fuenteFamiliaNotas: null,
  alinearTablaNotas: 'izquierda',
  referenciaPadreGuarnicion: 'de',
  fuenteFamiliaGuarnicion: null,
  tamanioFuenteGuarnicion: null,
  pesoFuenteGuarnicion: null,
  colorTextoGuarnicion: null,
  colorTextoPadreGuarnicion: null,
  tamanioFuentePadreGuarnicion: null,
  colorFondoGuarnicion: null,
  colorAcentoGuarnicion: null,
  espaciadoFilasGuarnicion: null,
  // Partición horizontal por tipo (p. ej. ESCOLAR / CARTA). Se guarda en el perfil.
  mostrarTituloParticionTipo: true,
  tituloParticionTipo: '',
  tituloParticionNormal: 'Platos',
  tituloParticionGuarnicion: '',
  tituloParticionGuarnicionNormal: 'Guarniciones',
  alinearTituloParticionTipo: 'centro',
  colorTituloParticionTipo: null,
  colorTituloParticionNormal: null,
  tamanioTituloParticionTipo: 14,
  pesoTituloParticionTipo: '800',
  fuenteFamiliaTituloParticionTipo: null,
  mayusculasTituloParticionTipo: true,
  espaciadoLetraTituloParticionTipo: 6,
  colorFondoTituloParticionTipo: null,
  grosorSeparadorParticionTipo: 2,
  colorSeparadorParticionTipo: null,
  colorFondoParticionTipo: null,
  disposicionTarjeta: 'vertical',
  pesoFuentePlato: '800',
  animacionesTarjetas: true,
  ...BADGE_DEFAULTS,
  guarnicionCantidadPrefijo: '+',
  guarnicionCantidadPosicion: 'izquierda',
  mostrarCocineroTomado: true,
  mostrarComplementos: true,
  tiempoAmarillo: 5,
  tiempoRojo: 20,
  modoNocturno: true,
  mostrarNotificacionEntrada: true,
  textoNotificacionEntrada: 'Entra plato',
  duracionNotificacionEntrada: 8,
  // Rediseño por cocinero
  modoAgrupacion: 'bloques',     // 'bloques' (col-1) | 'tarjetas' (multi-col)
  mostrarMesas: true,
  modoTimers: 'completos',       // 'completos' | 'resumidos'
  maxTimersVisibles: 6,
  mostrarCabeceraCocinero: true,
  colorPorCocinero: true,
  umbralCargaAlta: 8,
  umbralSobrecarga: 12,
  // Estilo referencia KDS
  estiloTemporizador: 'vertical',  // 'vertical' (columna derecha) | 'horizontal' (línea)
  intensidadAlerta: 'normal',      // 'suave' | 'normal' | 'alta'
  mostrarEtiquetaPlato: false,     // mostrar "Plato:" antes del nombre
  mostrarIconoCocinero: true,      // avatar con iniciales del cocinero
  // === Nuevas herramientas de personalización ===
  // Color del cronómetro (chip de temporizador). null = automático según alerta.
  cronometroColor: null,
  cronometroContorno: null,
  cronometroFondo: null,
  // Contorno de la letra del cronómetro (text stroke). null = sin contorno.
  cronometroContornoLetra: null,
  // Fondo tipo resaltado detrás de las cifras (como subrayado de texto en Word). null = sin fondo.
  cronometroFondoTexto: null,
  cronometroForma: 'redondeado',
  cronometroAncho: null,
  cronometroAlto: null,
  cronometroRadio: null,
  cronometroPegado: false,
  tarjetaRadio: 14,
  tarjetaPadding: null,
  tarjetaGap: 16,
  // Quitar el nombre del cocinero del cuerpo de la tarjeta y moverlo a una barra superior (compacta)
  quitarNombreCocineroTarjeta: false,
  // Ocultar placas "ATENCIÓN" y "URGENTE" dentro de las tarjetas
  ocultarAtencionUrgente: false,
  // Animaciones de alerta por color cuando la tarjeta entra en ATENCIÓN / URGENTE
  animacionesAlerta: true,
  // Tipo de animación (nombre de keyframe) para cada estado
  animacionAtencion: 'resplandorUrgente',
  animacionUrgente: 'urgentePulse',
  // Color personalizado por animación (null = usar color de alerta amarillo/rojo)
  colorAnimacionAtencion: null,
  colorAnimacionUrgente: null,
  // Color de fondo de la tarjeta (si null usa colorFilaPlato)
  colorFondoTarjeta: null,
  // Degradado de la tarjeta: desactivado = color fijo (sin degradado negro)
  degradadoTarjeta: true,
  // Segundo color del degradado (null = automático según alerta)
  colorDegradadoTarjeta: null,
  // Emojis personalizados para animaciones con iconos (null = defaults de la animación)
  emojisAnimacionAtencion: null,
  emojisAnimacionUrgente: null,
  // Tamaño de los emojis en px (null = automático según animación)
  tamanioEmojiAtencion: null,
  tamanioEmojiUrgente: null,
  // Cantidad de emojis a renderizar (null = automático)
  cantidadEmojiAtencion: null,
  cantidadEmojiUrgente: null,
  // AutoAgrandamiento: las tarjetas reducen/aumentan su tamaño según cuántos platos haya en pantalla
  autoAgrandamiento: false,
  // AutoAcomodamiento: cada tarjeta se dimensiona según su contenido (texto más largo = tarjeta más grande)
  autoAcomodamiento: false,
  // Aprovechar espacio: altura al contenido + masonry (deja de ser simétrico)
  aprovecharEspacio: false,
  // Oculta la etiqueta PARA LLEVAR junto al nombre del plato en Ver Cocina.
  ocultarParaLlevarPlatos: false,
};

/** Snapshot de Personalizar: todas las claves de DEFAULT_CONFIG + extras del panel. */
const EXCLUDE_PERFIL_KEYS = new Set(['deshabilitarOrdenSecuencialGuarniciones']);

const esValorPerfil = (v) => {
  if (v === null || ['boolean', 'number', 'string'].includes(typeof v)) return true;
  return Array.isArray(v) && v.every((x) => typeof x === 'string' || x === null);
};

const CLAVE_STOCK_RE = /^[a-z0-9]+(?:-[a-z0-9]+){0,12}$/;

const sanitizarStockCuadrosPerfil = (raw) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  Object.keys(raw).slice(0, 40).forEach((key) => {
    const clave = String(key || '').trim().toLowerCase();
    const src = raw[key];
    if (!CLAVE_STOCK_RE.test(clave) || !src || typeof src !== 'object' || Array.isArray(src)) return;
    const cuadro = {};
    const num = (k, min, max) => {
      if (src[k] == null || src[k] === '') return;
      const n = Number(src[k]);
      if (!Number.isFinite(n)) return;
      cuadro[k] = Math.min(max, Math.max(min, Math.round(n)));
    };
    num('tam', 14, 48);
    num('letra', 12, 40);
    num('numero', 14, 56);
    num('grosor', 1, 8);
    num('alertaMin', 0, 99);
    num('agotadoTam', 10, 48);
    ['colorLetra', 'colorFondo', 'colorBorde', 'agotadoColor'].forEach((k) => {
      if (typeof src[k] === 'string' && /^#[0-9a-fA-F]{6}$/.test(src[k])) cuadro[k] = src[k].toLowerCase();
    });
    if (typeof src.alerta === 'boolean') cuadro.alerta = src.alerta;
    if (Object.keys(cuadro).length) out[clave] = cuadro;
  });
  return Object.keys(out).length ? out : null;
};

const snapshotConfigPerfil = (configVisual) => {
  const out = {};
  if (!configVisual || typeof configVisual !== 'object') return out;
  for (const k of Object.keys(DEFAULT_CONFIG)) {
    if (EXCLUDE_PERFIL_KEYS.has(k)) continue;
    const v = Object.prototype.hasOwnProperty.call(configVisual, k)
      ? configVisual[k]
      : DEFAULT_CONFIG[k];
    if (esValorPerfil(v)) out[k] = v;
  }
  for (const k of Object.keys(configVisual)) {
    if (k === 'stockCuadros') {
      const cuadros = sanitizarStockCuadrosPerfil(configVisual[k]);
      if (cuadros) out[k] = cuadros;
      continue;
    }
    if (EXCLUDE_PERFIL_KEYS.has(k) || k in out) continue;
    const v = configVisual[k];
    if (esValorPerfil(v)) out[k] = v;
  }
  if (out.layoutColumnas != null) out.layoutColumnas = clampColumnas(out.layoutColumnas);
  if (out.layoutColumnasGuarniciones != null) {
    out.layoutColumnasGuarniciones = clampColumnas(out.layoutColumnasGuarniciones);
  }
  return out;
};

const ICONO_MAP = {
  'flame': '🔥', 'tools-kitchen': '🍳', 'chef-hat': '👨‍🍳',
  'pot': '🍲', 'grill': '🍖', 'meat': '🥩',
  'ice-cream': '🍦', 'cake': '🍰', 'default': '📍'
};

/**
 * CocinaMonitorLayout - Componente principal del monitor Ver Cocina
 *
 * v3.0:
 * - Modo "por cocinero" (modoCocineros=true): agrupa en bloques de cocinero con
 *   cabecera + tarjetas cocinero+plato, y temporizadores individuales.
 * - Modo "por plato" (modoCocineros=false): comportamiento anterior con PlatoMonitorRow.
 * - Selector de cocineros en la barra superior (props cocineros/ onCambiarCocinero).
 *
 * v2.2:
 * - Agrupa platos por nombre (suma cantidades de diferentes comandas)
 * - Muestra nombre del cocinero que tomó el plato
 * - Cronómetro con alertas de color (amarillo/rojo) configurables
 * - Panel de configuración en barra superior (fuentes, tamaños, colores, umbrales)
 * - Barra de notificación "Entra plato ####" del último plato agregado
 *
 * Props:
 * - platosPendientes: array de grupos { nombre, cantidadTotal, platos, tiempoInicio, key,
 *                                        cocinero, timers[] } (modoCocineros) o formato v2
 * - configVisual: apariencia + umbrales (puede ser override local)
 * - nombreVista, modoFijo, onVolver, vistasCocina, vistaActivaId, onCambiarVista
 * - modoCocineros: si true, usa CocineroPlatoCard / CocineroBlockHeader (default: detecta
 *                  cocinero en los items)
 * - cocineros: lista de cocineros activos para el selector (opcional)
 * - cocineroActivoId: id del cocinero seleccionado (null = General)
 * - onCambiarCocinero: callback del selector
 * - nombreCocineroActivo: nombre/alias del cocinero seleccionado (para empty state)
 */
const CocinaMonitorLayout = ({
  platosPendientes = [],
  configVisual: configVistaProp = {},
  nombreVista = 'COMPLETO',
  modoFijo = false,
  onVolver = null,
  vistasCocina = null,
  vistaActivaId = null,
  onCambiarVista = null,
  cocineros = null,
  cocineroActivoId = null,
  onCambiarCocinero = null,
  nombreCocineroActivo = null,
  // Búsqueda de platos (variante monitor)
  searchTerm = '',
  onSearchChange = null,
  totalPlatosEncontrados = 0,
  totalComandasEncontradas = 0,
  hayFiltroBusqueda = false,
  sugerenciasBusqueda = [],
  onSugerenciaClick = null,
  modoCocineros: modoCocinerosProp = null,
  // Perfil de personalización Ver Cocina (flujo Distribuir Cocina en monitores)
  getToken = null,
  // Comandas crudas: el panel de guarniciones las recorre para mostrar
  // extras asignados aunque el plato padre no esté en platosPendientes.
  comandas = null,
  remoteMonitorDesign = null,
}) => {
  const tick = useCocinaMonitorTimer();
  useHubChromeZoom();
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const { activo: sosCocinerasActivo } = useSosCocineras({ enabled: true });
  const reloj = useMemo(
    () => moment().tz('America/Lima').format('HH:mm:ss'),
    [tick]
  );

  // Estado de configuración local (editable en barra superior).
  // Merge: defaults < config de la vista < config local guardada en localStorage.
  const [localDesign, setLocalDesign] = useState(() => {
    try {
      if (esModoFijoUrl()) {
        const cached = leerDisenoMonitorLocal(numeroMonitorDesdeUrl());
        return snapshotConfigPerfil({ ...DEFAULT_CONFIG, ...(cached || {}) });
      }
      const saved = localStorage.getItem(STORAGE_DESIGN_KEY);
      const parsed = saved ? JSON.parse(saved) : {};
      return snapshotConfigPerfil({ ...DEFAULT_CONFIG, ...(parsed && typeof parsed === 'object' ? parsed : {}) });
    } catch { return snapshotConfigPerfil(DEFAULT_CONFIG); }
  });

  const [showConfigPanel, setShowConfigPanel] = useState(false);
  // PLAN GUARNICIONES_SEPARADAS v1.1 §10: toggle "Activar Lista complementos".
  // Estado inicial: query ?listaGuarniciones=1 (ventanas hijas kiosk) > localStorage > false.
  // Si el flag global está OFF, el split nunca se aplica.
  const [listaGuarnicionesOn, setListaGuarnicionesOn] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('listaGuarniciones');
      if (q === '1' || q === 'true') return true;
      if (q === '0' || q === 'false') return false;
      return localStorage.getItem('cocina.listaComplementos') === '1';
    } catch { return false; }
  });
  useEffect(() => {
    // Persistir solo en sesión interactiva (no kiosk). En kiosk el estado lo gobierna la URL.
    if (!modoFijo) {
      try { localStorage.setItem('cocina.listaComplementos', listaGuarnicionesOn ? '1' : '0'); } catch { /* noop */ }
    }
  }, [listaGuarnicionesOn, modoFijo]);
  // Perfil de personalización Ver Cocina (flujo Distribuir Cocina en monitores)
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);
  const [perfilMensaje, setPerfilMensaje] = useState(null);
  const [perfilAutoAplicado, setPerfilAutoAplicado] = useState(false);
  const lastVisualTsRef = useRef(null);
  const overridePantallaRef = useRef(false);
  // Auto-save debounced del localDesign al perfil auto del cocinero (MongoDB).
  // skip: evita guardar justo después de cargar un perfil (load → setLocalDesign).
  const autoSaveSkipRef = useRef(true); // true al montar para no guardar el estado inicial
  const autoSaveTimerRef = useRef(null);
  const [autoGuardando, setAutoGuardando] = useState(false);
  const [ultimoPlato, setUltimoPlato] = useState(null); // { nombre, cantidadTotal, ts, delta }
  const previousStateRef = useRef(new Map()); // key -> cantidadTotal
  const skipNotifInicialRef = useRef(true);
  const notifTimeoutRef = useRef(null);
  // PLAN GUARNICIONES_SEPARADAS v1.1: flag global + tiempos (para split 50/50 y alertas).
  const [flagGuarnicionesGlobal, setFlagGuarnicionesGlobal] = useState(true);
  const [deshabilitarOrdenGuarniciones, setDeshabilitarOrdenGuarniciones] = useState(true);
  const [deshabilitarAgrupacionGuarniciones, setDeshabilitarAgrupacionGuarniciones] = useState(false);
  const [vistaGGuarnicion, setVistaGGuarnicion] = useState(true);
  const [tiemposGuarnicion, setTiemposGuarnicion] = useState(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const cfg = await fetchConfiguracionCocina(getToken);
        if (!mounted) return;
        setFlagGuarnicionesGlobal(cfg.permitirGuarnicionesSeparadas !== false);
        setDeshabilitarOrdenGuarniciones(cfg.deshabilitarOrdenSecuencialGuarniciones !== false);
        setDeshabilitarAgrupacionGuarniciones(cfg.deshabilitarAgrupacionGuarniciones === true);
        setVistaGGuarnicion(cfg.vistaCocinaGuarnicionComoPlato !== false);
        if (cfg.tiemposGuarnicion) setTiemposGuarnicion(cfg.tiemposGuarnicion);
      } catch (e) {
        // defaults ya cargados
      }
    })();
    return () => { mounted = false; };
  }, [getToken]);

  const configVisual = useMemo(() => ({
    ...DEFAULT_CONFIG,
    ...configVistaProp,
    ...localDesign,
    deshabilitarOrdenSecuencialGuarniciones: deshabilitarOrdenGuarniciones,
  }), [configVistaProp, localDesign, deshabilitarOrdenGuarniciones]);

  // Viewport real del kiosk (Monitor Hub: monitores verticales 1080×1920).
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1080,
    h: typeof window !== 'undefined' ? window.innerHeight : 1920,
  }));
  useEffect(() => {
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const isPortrait = viewport.h > viewport.w;

  // Sincronizar personalización entre ventanas/pestañas (misma PC, varios monitores)
  useEffect(() => {
    if (modoFijo) return undefined;
    const onStorage = (e) => {
      if (e.key !== STORAGE_DESIGN_KEY) return;
      autoSaveSkipRef.current = true;
      try {
        setLocalDesign(e.newValue ? JSON.parse(e.newValue) : {});
      } catch {
        setLocalDesign({});
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [modoFijo]);

  // Detectar platos nuevos o aumento de cantidad para "Entra plato ####"
  useEffect(() => {
    if (!platosPendientes || platosPendientes.length === 0) {
      previousStateRef.current = new Map();
      return;
    }

    const prevState = previousStateRef.current;
    const nuevoEstado = new Map(platosPendientes.map(p => [p.grupoId || p.key, p.cantidadTotal]));

    // Evitar notificación al cargar la vista por primera vez
    if (skipNotifInicialRef.current) {
      skipNotifInicialRef.current = false;
      previousStateRef.current = nuevoEstado;
      return;
    }

    let platoNotificacion = null;

    // Recorrer de atrás hacia adelante: el último cambio tiene prioridad
    for (let i = platosPendientes.length - 1; i >= 0; i--) {
      const p = platosPendientes[i];
      const prevCantidad = prevState.get(p.grupoId || p.key);
      if (prevCantidad === undefined) {
        platoNotificacion = { nombre: p.nombre, cantidadTotal: p.cantidadTotal, delta: p.cantidadTotal };
        break;
      }
      if (p.cantidadTotal > prevCantidad) {
        platoNotificacion = {
          nombre: p.nombre,
          cantidadTotal: p.cantidadTotal,
          delta: p.cantidadTotal - prevCantidad,
        };
        break;
      }
    }

    previousStateRef.current = nuevoEstado;

    if (platoNotificacion && configVisual.mostrarNotificacionEntrada !== false) {
      setUltimoPlato({ ...platoNotificacion, ts: Date.now() });
      const duracion = (configVisual.duracionNotificacionEntrada || 8) * 1000;
      if (notifTimeoutRef.current) clearTimeout(notifTimeoutRef.current);
      notifTimeoutRef.current = setTimeout(() => {
        setUltimoPlato(null);
      }, duracion);
    }
    // eslint-disable-next-line
  }, [platosPendientes]);

  useEffect(() => {
    return () => {
      if (notifTimeoutRef.current) clearTimeout(notifTimeoutRef.current);
    };
  }, []);

  const persistirDesignLocal = useCallback((completa) => {
    try {
      if (esModoFijoUrl()) {
        const n = numeroMonitorDesdeUrl();
        if (n) guardarDisenoMonitorLocal(n, completa);
        return;
      }
      localStorage.setItem(STORAGE_DESIGN_KEY, JSON.stringify(completa));
    } catch (err) {
      console.warn('[CocinaMonitorLayout] Error guardando config local:', err.message);
    }
  }, []);

  const guardarConfigLocal = useCallback((nuevaConfig) => {
    const completa = snapshotConfigPerfil({
      ...DEFAULT_CONFIG,
      ...configVistaProp,
      ...(nuevaConfig && typeof nuevaConfig === 'object' ? nuevaConfig : {}),
    });
    setLocalDesign(completa);
    persistirDesignLocal(completa);
  }, [configVistaProp, persistirDesignLocal]);

  const armarConfigPerfil = useCallback(
    () => snapshotConfigPerfil({
      ...DEFAULT_CONFIG,
      ...configVistaProp,
      ...localDesign,
    }),
    [configVistaProp, localDesign]
  );

  const aplicarConfigPerfil = useCallback((config) => {
    const completa = snapshotConfigPerfil({
      ...DEFAULT_CONFIG,
      ...(config && typeof config === 'object' ? config : {}),
    });
    autoSaveSkipRef.current = true;
    setLocalDesign(completa);
    persistirDesignLocal(completa);
    return completa;
  }, [persistirDesignLocal]);

  // Guardar el diseño actual como perfil del cocinero activo en backend.
  // Flujo "Distribuir Cocina en monitores" → botón "Guardar Perfil".
  const guardarPerfilCocinero = useCallback(async () => {
    const idPerfil = primerCocineroIdFiltro(cocineroActivoId);
    if (!idPerfil) {
      setPerfilMensaje({ tipo: 'error', texto: 'Selecciona un cocinero para guardar su perfil' });
      return;
    }
    if (!getToken) {
      setPerfilMensaje({ tipo: 'error', texto: 'Sin token de auth' });
      return;
    }
    try {
      setGuardandoPerfil(true);
      setPerfilMensaje(null);
      const baseUrl = getServerBaseUrl();
      const token = getToken();
      await axios.put(
        `${baseUrl}/api/cocineros/${idPerfil}/perfil-ver-cocina`,
        { config: armarConfigPerfil() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      autoSaveSkipRef.current = true; // evita auto-save redundante tras guardado explícito
      setPerfilMensaje({ tipo: 'ok', texto: 'Perfil guardado ✓' });
      setTimeout(() => setPerfilMensaje(null), 3000);
    } catch (err) {
      console.error('[CocinaMonitorLayout] Error guardando perfil:', err);
      setPerfilMensaje({ tipo: 'error', texto: err?.response?.data?.error || 'Error al guardar perfil' });
    } finally {
      setGuardandoPerfil(false);
    }
  }, [cocineroActivoId, getToken, armarConfigPerfil]);

  // ===== Perfiles de personalización con nombre (flujo Distribuir Cocina) =====
  const [perfiles, setPerfiles] = useState([]);
  const [perfilSelId, setPerfilSelId] = useState(null);
  const [cargandoPerfiles, setCargandoPerfiles] = useState(false);
  const [cargandoPerfilId, setCargandoPerfilId] = useState(null);

  const cargarPerfiles = useCallback(async () => {
    if (!getToken) return;
    try {
      setCargandoPerfiles(true);
      const baseUrl = getServerBaseUrl();
      const token = getToken();
      const res = await axios.get(`${baseUrl}/api/perfiles-ver-cocina`, {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 5000,
      });
      setPerfiles(res.data?.data || []);
    } catch (err) {
      console.warn('[CocinaMonitorLayout] Error cargando perfiles:', err.message);
    } finally {
      setCargandoPerfiles(false);
    }
  }, [getToken]);

  // Cargar lista de perfiles al abrir el panel de personalización.
  useEffect(() => {
    if (showConfigPanel) cargarPerfiles();
  }, [showConfigPanel, cargarPerfiles]);

  const seleccionarPerfil = useCallback(async (perfilId) => {
    if (!perfilId) { setPerfilSelId(null); return; }
    if (!getToken) return;
    setCargandoPerfilId(perfilId);
    setPerfilMensaje(null);
    try {
      const baseUrl = getServerBaseUrl();
      const token = getToken();
      // Fetch fresco del perfil por ID (más robusto que usar la lista en cache).
      const res = await axios.get(
        `${baseUrl}/api/perfiles-ver-cocina/${perfilId}`,
        { headers: { Authorization: `Bearer ${token}` }, timeout: 5000 }
      );
      const perfil = res.data?.data;
      const config = perfil?.config;
      const nombre = perfil?.nombre || 'Perfil';
      if (config && typeof config === 'object') {
        aplicarConfigPerfil(config);
        setPerfilSelId(perfilId);
        setPerfilMensaje({ tipo: 'ok', texto: `Perfil "${nombre}" cargado ✓` });
        setTimeout(() => setPerfilMensaje(null), 3000);
      } else {
        setPerfilMensaje({ tipo: 'error', texto: 'El perfil no tiene configuración válida' });
        setTimeout(() => setPerfilMensaje(null), 4000);
      }
    } catch (err) {
      console.warn('[CocinaMonitorLayout] Error cargando perfil:', err.message);
      // Fallback: usar la lista en cache si el fetch falla
      const p = perfiles.find((x) => String(x._id) === String(perfilId));
      if (p && p.config) {
        aplicarConfigPerfil(p.config);
        setPerfilSelId(perfilId);
        setPerfilMensaje({ tipo: 'ok', texto: `Perfil "${p.nombre}" cargado (cache) ✓` });
        setTimeout(() => setPerfilMensaje(null), 3000);
      } else {
        setPerfilMensaje({ tipo: 'error', texto: err?.response?.data?.error || 'Error al cargar perfil' });
        setTimeout(() => setPerfilMensaje(null), 4000);
      }
    } finally {
      setCargandoPerfilId(null);
    }
  }, [getToken, perfiles, aplicarConfigPerfil]);

  const guardarPerfilComo = useCallback(async (nombre) => {
    if (!getToken) return;
    const nom = (nombre || '').trim();
    if (!nom) {
      setPerfilMensaje({ tipo: 'error', texto: 'Ingresa un nombre para el perfil' });
      return false;
    }
    try {
      setGuardandoPerfil(true);
      setPerfilMensaje(null);
      const baseUrl = getServerBaseUrl();
      const token = getToken();
      const res = await axios.post(
        `${baseUrl}/api/perfiles-ver-cocina`,
        { nombre: nom, config: armarConfigPerfil() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const creado = res.data?.data;
      setPerfilMensaje({ tipo: 'ok', texto: `Perfil "${nom}" guardado ✓` });
      setTimeout(() => setPerfilMensaje(null), 3000);
      await cargarPerfiles();
      if (creado?._id) setPerfilSelId(creado._id);
      return true;
    } catch (err) {
      console.error('[CocinaMonitorLayout] Error guardando perfil con nombre:', err);
      setPerfilMensaje({ tipo: 'error', texto: err?.response?.data?.error || 'Error al guardar perfil' });
      return false;
    } finally {
      setGuardandoPerfil(false);
    }
  }, [getToken, armarConfigPerfil, cargarPerfiles]);

  const sobrescribirPerfil = useCallback(async (perfilId) => {
    if (!perfilId || !getToken) return;
    const p = perfiles.find((x) => String(x._id) === String(perfilId));
    if (!p) return;
    try {
      setGuardandoPerfil(true);
      setPerfilMensaje(null);
      const baseUrl = getServerBaseUrl();
      const token = getToken();
      await axios.put(
        `${baseUrl}/api/perfiles-ver-cocina/${perfilId}`,
        { config: armarConfigPerfil() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setPerfilMensaje({ tipo: 'ok', texto: `Perfil "${p.nombre}" actualizado ✓` });
      setTimeout(() => setPerfilMensaje(null), 3000);
      await cargarPerfiles();
    } catch (err) {
      console.error('[CocinaMonitorLayout] Error sobrescribiendo perfil:', err);
      setPerfilMensaje({ tipo: 'error', texto: err?.response?.data?.error || 'Error al actualizar perfil' });
    } finally {
      setGuardandoPerfil(false);
    }
  }, [getToken, armarConfigPerfil, perfiles, cargarPerfiles]);

  const eliminarPerfil = useCallback(async (perfilId) => {
    if (!perfilId || !getToken) return;
    const p = perfiles.find((x) => String(x._id) === String(perfilId));
    if (!p) return;
    try {
      setGuardandoPerfil(true);
      setPerfilMensaje(null);
      const baseUrl = getServerBaseUrl();
      const token = getToken();
      await axios.delete(
        `${baseUrl}/api/perfiles-ver-cocina/${perfilId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setPerfilMensaje({ tipo: 'ok', texto: `Perfil "${p.nombre}" eliminado` });
      setTimeout(() => setPerfilMensaje(null), 3000);
      if (String(perfilSelId) === String(perfilId)) setPerfilSelId(null);
      await cargarPerfiles();
    } catch (err) {
      console.error('[CocinaMonitorLayout] Error eliminando perfil:', err);
      setPerfilMensaje({ tipo: 'error', texto: err?.response?.data?.error || 'Error al eliminar perfil' });
    } finally {
      setGuardandoPerfil(false);
    }
  }, [getToken, perfiles, perfilSelId, cargarPerfiles]);

  // Cargar diseño del monitor despegado: override por pantalla > perfil URL > default.
  const cargarPerfilDesdeUrl = useCallback(async () => {
    if (!getToken) return;
    let perfilId = null;
    let perfilAuto = false;
    try {
      const params = new URLSearchParams(window.location.search);
      perfilId = params.get('perfilId');
      perfilAuto = params.get('perfil') === 'auto';
    } catch { return; }
    if (!perfilId && !perfilAuto) return;
    if (!perfilId && perfilAuto && !primerCocineroIdFiltro(cocineroActivoId)) return;
    try {
      const baseUrl = getServerBaseUrl();
      const token = getToken();
      if (perfilId) {
        const res = await axios.get(
          `${baseUrl}/api/perfiles-ver-cocina/${perfilId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const perfil = res.data?.data?.config;
        if (perfil && typeof perfil === 'object' && Object.keys(perfil).length > 0) {
          aplicarConfigPerfil(perfil);
        }
      } else {
        const res = await axios.get(
          `${baseUrl}/api/cocineros/${primerCocineroIdFiltro(cocineroActivoId)}/perfil-ver-cocina`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const perfil = res.data?.data;
        if (perfil && typeof perfil === 'object' && Object.keys(perfil).length > 0) {
          aplicarConfigPerfil(perfil);
        }
      }
    } catch (err) {
      console.warn('[CocinaMonitorLayout] No se pudo cargar perfil ver-cocina:', err.message);
    }
  }, [getToken, cocineroActivoId, aplicarConfigPerfil]);

  const cargarDisenoMonitorFijo = useCallback(async ({ silencioso = false } = {}) => {
    if (!modoFijo || !getToken) return;
    const numero = numeroMonitorDesdeUrl();
    const token = getToken();
    const baseUrl = getServerBaseUrl();
    if (numero) {
      try {
        const res = await axios.get(`${baseUrl}/api/pantallas-cocina/${numero}/config-visual`, {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        });
        const data = res.data?.data;
        const ts = data?.updatedAt || null;
        if (data?.tieneOverride && data.config && Object.keys(data.config).length > 0) {
          overridePantallaRef.current = true;
          if (!(silencioso && ts && lastVisualTsRef.current && String(ts) === String(lastVisualTsRef.current))) {
            lastVisualTsRef.current = ts;
            aplicarConfigPerfil(data.config);
          }
          setPerfilAutoAplicado(true);
          return;
        }
        overridePantallaRef.current = false;
      } catch (err) {
        if (!silencioso) {
          console.warn('[CocinaMonitorLayout] config-visual:', err.message);
        }
        // Si el servidor no responde (entra un plato), se queda el diseño de esta pantalla.
        return;
      }
    }
    if (overridePantallaRef.current) return;
    await cargarPerfilDesdeUrl();
    setPerfilAutoAplicado(true);
  }, [modoFijo, getToken, aplicarConfigPerfil, cargarPerfilDesdeUrl]);

  useEffect(() => {
    if (!modoFijo) return undefined;
    cargarDisenoMonitorFijo();
    const numero = numeroMonitorDesdeUrl();
    const unsub = numero
      ? suscribirDisenoMonitor(numero, (cfg) => {
        if (cfg && Object.keys(cfg).length > 0) aplicarConfigPerfil(cfg);
        else cargarDisenoMonitorFijo();
      })
      : () => {};
    const poll = setInterval(() => cargarDisenoMonitorFijo({ silencioso: true }), 1200);
    return () => {
      unsub();
      clearInterval(poll);
    };
  }, [modoFijo, cargarDisenoMonitorFijo, aplicarConfigPerfil]);

  useEffect(() => {
    if (!modoFijo || !remoteMonitorDesign) return;
    const num = numeroMonitorDesdeUrl();
    if (num == null || Number(remoteMonitorDesign.numeroPantalla) !== Number(num)) return;
    const cfg = remoteMonitorDesign.config;
    if (cfg && typeof cfg === 'object' && Object.keys(cfg).length > 0) {
      aplicarConfigPerfil(cfg);
    } else {
      cargarDisenoMonitorFijo();
    }
  }, [remoteMonitorDesign, modoFijo, aplicarConfigPerfil, cargarDisenoMonitorFijo]);

  // ===== Auto-save debounced del localDesign al perfil auto del cocinero (MongoDB) =====
  // Persiste la personalización del panel "Personalizar" en el backend automáticamente,
  // sin necesidad de pulsar "Guardar perfil". Solo aplica en la consola principal
  // (no modoFijo, que son ventanas hijas que solo muestran el perfil asignado),
  // cuando hay un cocinero activo y NO se está editando un perfil con nombre
  // (perfilSelId), ya que esos se guardan explícitamente. Se omite justo después de
  // cargar un perfil (skip ref) para no re-persistir lo recién cargado.
  useEffect(() => {
    if (modoFijo) return;
    if (!primerCocineroIdFiltro(cocineroActivoId)) return;
    if (!getToken) return;
    if (perfilSelId) return; // editando un perfil con nombre: guardado explícito
    if (autoSaveSkipRef.current) {
      autoSaveSkipRef.current = false;
      return;
    }
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(async () => {
      try {
        setAutoGuardando(true);
        const baseUrl = getServerBaseUrl();
        const token = getToken();
        await axios.put(
          `${baseUrl}/api/cocineros/${primerCocineroIdFiltro(cocineroActivoId)}/perfil-ver-cocina`,
          { config: snapshotConfigPerfil({ ...DEFAULT_CONFIG, ...configVistaProp, ...localDesign }) },
          { headers: { Authorization: `Bearer ${token}` }, timeout: 6000 }
        );
      } catch (err) {
        console.warn('[CocinaMonitorLayout] Auto-save perfil falló:', err.message);
      } finally {
        setAutoGuardando(false);
      }
    }, 1500);
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [localDesign, cocineroActivoId, getToken, perfilSelId, modoFijo]);

  // Config visual final
  const fuenteFamilia = configVisual.fuenteFamilia;
  const colorFondo = configVisual.colorFondo;
  const colorTextoPrincipal = configVisual.colorTextoPrincipal;
  const colorTextoSecundario = configVisual.colorTextoSecundario;
  const colorAcento = configVisual.colorAcento;
  const colorAlertaAmarilla = configVisual.colorAlertaAmarilla;
  const colorAlertaRoja = configVisual.colorAlertaRoja;

  const amarilloMin = configVisual.tiempoAmarillo;
  const rojoMin = configVisual.tiempoRojo;
  const totalPendientes = platosPendientes.length;
  const urgentes = platosPendientes.filter(p => {
    if (!p.tiempoInicio) return false;
    const segundos = Math.floor((Date.now() - new Date(p.tiempoInicio).getTime()) / 1000);
    return segundos / 60 >= rojoMin;
  }).length;

  const icono = configVisual.icono || '🍳';
  const iconoEmoji = ICONO_MAP[icono] || icono || '🍳';
  const splitActivo = listaGuarnicionesOn && flagGuarnicionesGlobal;
  const splitVertical = splitActivo && (configVisual.orientacionSplit || 'vertical') !== 'horizontal';
  // Honrar 1–10 del panel Personalizar. CSS grid (`minmax(0,1fr)`) encoge las
  // tarjetas; no recortar por ancho mínimo (en kiosk 1080 / split ~540 eso
  // dejaba siempre 1 columna y el control parecía roto).
  const layoutColumnas = clampColumnas(configVisual.layoutColumnas);
  const esGrid = layoutColumnas > 1;
  const diferenciarDiseno = configVisual.diferenciarDisenoGuarniciones === true;
  const layoutColumnasGuarniciones = clampColumnas(
    diferenciarDiseno ? configVisual.layoutColumnasGuarniciones : configVisual.layoutColumnas,
  );
  const esGridGuarniciones = layoutColumnasGuarniciones > 1;
  const agrupacionOn = agrupacionGuarnicionesOn({
    permitirGuarnicionesSeparadas: flagGuarnicionesGlobal,
    deshabilitarAgrupacionGuarniciones,
  });
  const modoRefPadre = configVisual.referenciaPadreGuarnicion || 'de';
  const ocultarCronometroG = configVisual.ocultarCronometroGuarniciones === true;
  const mostrarTitulosSplit = splitActivo && configVisual.mostrarTitulosListasSplit === true;
  const colorAcentoGuarn = tokenGuarnicion(configVisual, 'colorAcentoGuarnicion', colorAcento);
  const grosorSeparador = Math.min(16, Math.max(1, Number(configVisual.grosorSeparadorSplit) || 2));
  const colorSeparador = configVisual.colorSeparadorSplit || colorAcentoGuarn;
  const ALIGN_TITULO = { izquierda: 'left', centro: 'center', derecha: 'right' };
  const estiloTituloSplit = {
    flexShrink: 0,
    padding: '8px 16px',
    background: colorFondo,
    borderBottom: `${grosorSeparador}px solid ${colorSeparador}`,
    fontFamily: configVisual.fuenteFamiliaTituloListaSplit || fuenteFamilia,
    fontWeight: configVisual.pesoTituloListaSplit || 800,
    fontSize: `${Number(configVisual.tamanioTituloListaSplit) || 13}px`,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: configVisual.colorTituloListaSplit || colorTextoPrincipal,
    textAlign: ALIGN_TITULO[configVisual.alinearTituloListaSplit] || 'left',
  };
  const mostrarTituloParticion = configVisual.mostrarTituloParticionTipo !== false;
  const grosorSepParticion = Math.min(16, Math.max(0, Number(configVisual.grosorSeparadorParticionTipo) ?? 2));
  const colorSepParticion = configVisual.colorSeparadorParticionTipo || `${colorAcento}55`;
  const trackingParticion = Math.max(0, Number(configVisual.espaciadoLetraTituloParticionTipo) ?? 6) / 100;
  const estiloBarraParticion = (colorTexto) => ({
    flexShrink: 0,
    padding: '6px 12px',
    fontFamily: configVisual.fuenteFamiliaTituloParticionTipo || fuenteFamilia,
    fontWeight: configVisual.pesoTituloParticionTipo || 800,
    fontSize: `${Number(configVisual.tamanioTituloParticionTipo) || 14}px`,
    letterSpacing: `${trackingParticion}em`,
    textTransform: configVisual.mayusculasTituloParticionTipo === false ? 'none' : 'uppercase',
    color: colorTexto,
    textAlign: ALIGN_TITULO[configVisual.alinearTituloParticionTipo] || 'center',
    background: configVisual.colorFondoTituloParticionTipo || 'transparent',
  });
  const colorTituloTipo = configVisual.colorTituloParticionTipo || colorAcento;
  const colorTituloNormalPart = configVisual.colorTituloParticionNormal || colorTextoSecundario;
  const fondoMitadTipo = configVisual.colorFondoParticionTipo || undefined;
  const bordeMitadParticion = grosorSepParticion > 0
    ? { borderBottom: `${grosorSepParticion}px solid ${colorSepParticion}` }
    : {};
  const espaciadoGuarn = tokenGuarnicion(configVisual, 'espaciadoFilasGuarnicion', configVisual.espaciadoFilas || 'normal');
  const gapGrid =
    configVisual.espaciadoFilas === 'unido' ? '0px' :
    configVisual.espaciadoFilas === 'compacto' ? '8px' :
    configVisual.espaciadoFilas === 'amplio' ? '20px' : '12px';
  const gapGridGuarniciones =
    espaciadoGuarn === 'unido' ? '0px' :
    espaciadoGuarn === 'compacto' ? '8px' :
    espaciadoGuarn === 'amplio' ? '20px' : '12px';

  // Detección automática del modo "por cocinero": si los items tienen `cocinero` y `timers`
  const modoCocineros = modoCocinerosProp != null
    ? modoCocinerosProp
    : Array.isArray(platosPendientes) && platosPendientes.some(p => p && p.cocinero && Array.isArray(p.timers));

  const mapaPronombresCocinero = useMemo(() => {
    const m = new Map();
    (cocineros || []).forEach((c) => {
      const p = String(c.pronombre || '').trim();
      if (c && c._id && p) m.set(String(c._id), p);
    });
    return m;
  }, [cocineros]);

  const mostrarPronombreRef = configVisual.mostrarPronombreCocineroGuarnicion !== false;
  const ocultarPronombreSiId = esUnSoloCocineroFiltro(cocineroActivoId)
    ? primerCocineroIdFiltro(cocineroActivoId)
    : null;

  const mostrarContadorGuarniciones = configVisual.ocultarBuscadorPlatos === true;
  // F4: la elección sigue en el perfil; el admin habilita y fija el máximo (stock-mio?superficie=monitor).
  const stockMio = useStockMio({ superficie: 'monitor', getToken, conCatalogo: showConfigPanel && !modoFijo });
  const clavesFranja = clavesFranjaMonitor(configVisual, stockMio);
  const stockFranjaOn = clavesFranja.length > 0;

  const itemsGuarnicionRaw = useMemo(
    () => {
      if (!splitActivo && !mostrarContadorGuarniciones) return [];
      return recolectarGuarnicionesMonitor(Array.isArray(comandas) ? comandas : [], {
        cocineroIdFiltrado: cocineroActivoId,
      });
    },
    [comandas, cocineroActivoId, splitActivo, mostrarContadorGuarniciones]
  );

  const filasContadorGuarniciones = useMemo(() => {
    if (!mostrarContadorGuarniciones) return [];
    const filas = deduplicarGuarnicionesJunta(itemsGuarnicionRaw).map((item) => ({
      nombre: nombreGuarnicionSolo(item.comp),
      cantidad: item.qty,
      pronombre: pronombreDesdeCatalogo(item.plato, item.comp) || String((item.comp && item.comp.pronombre) || '').trim(),
    }));
    return contarGuarnicionesPorNombre(filas, {
      conPronombre: configVisual.contadorGuarnicionesConPronombre === true,
      claves: configVisual.contadorGuarnicionesClaves,
    });
  }, [itemsGuarnicionRaw, mostrarContadorGuarniciones, configVisual.contadorGuarnicionesConPronombre, configVisual.contadorGuarnicionesClaves]);

  const opcionesContadorLive = useMemo(() => {
    const map = new Map();
    for (const item of deduplicarGuarnicionesJunta(itemsGuarnicionRaw)) {
      const nombre = nombreGuarnicionSolo(item.comp);
      const clave = claveNombreComplemento(nombre);
      if (!clave) continue;
      const prev = map.get(clave);
      map.set(clave, {
        clave,
        nombre: (prev && prev.nombre) || nombre,
        platos: (prev ? prev.platos : 0) + item.qty,
      });
    }
    return [...map.values()].sort((a, b) => b.platos - a.platos || a.nombre.localeCompare(b.nombre, 'es'));
  }, [itemsGuarnicionRaw]);

  const mapaIndiceTabla = useMemo(
    () => mapaIndiceTablaKds(comandasVisiblesTablaKds(Array.isArray(comandas) ? comandas : [])),
    [comandas]
  );

  const guarnicionesPanel = useMemo(() => {
    if (!splitActivo) return [];
    if (vistaGGuarnicion) {
      const filas = agruparItemsVistaG(itemsGuarnicionRaw, {
        cantidadLinea: obtenerCantidadLinea,
        nombrePlato: (plato) => obtenerNombreDisplayCocina(plato, { forzar: true }) || 'Plato',
        tiempoDeComp: tiempoInicioGuarnicion,
        indiceTabla: mapaIndiceTabla,
      });
      const grupos = filas.map((f) => {
        const { comanda, plato, platoIndex, comp, comandaId } = f;
        const mesaNum = textoMesaComanda(comanda);
        const comandaNumero = comanda.numero || comanda.numeroMesa || null;
        const ppG = comp?.procesandoPor;
        const cidG = ppG?.cocineroId;
        const cocinero = cidG
          ? {
              id: String(cidG),
              alias: ppG.alias || ppG.nombre || 'Cocinero',
              nombre: ppG.nombre || ppG.alias || '',
              pronombre: String(ppG.pronombre || '').trim() || mapaPronombresCocinero.get(String(cidG)) || '',
            }
          : null;
        const cocineroPrincipal = cocineroDesdeProcesandoPor(plato.procesandoPor, mapaPronombresCocinero);
        const lineaId = `${f.claveUnidad}:g`;
        const notasGrupo = textosNotasDeGrupo({ platos: [{ plato, comanda, platoIndex }] });
        const notasEnTarjeta = configVisual.notasJuntoAGuarniciones !== false;
        const timers = f.tiempoInicio
          ? [{
              tiempoInicio: f.tiempoInicio,
              cantidad: 1,
              mesa: mesaNum,
              comandaNumero,
              comandaId,
              platoIndex,
              unidadIndex: f.unidadIndex,
              lineaId,
              colorLinea: colorLineaDesdeId(lineaId),
            }]
          : [];
        return {
          nombre: f.nombrePlato,
          nombrePlato: f.nombrePlato,
          cantidadTotal: f.cantidadTotal || 1,
          platos: [{ plato, comanda, platoIndex, cocinero, cocineroPrincipal }],
          tiempoInicio: f.tiempoInicio,
          key: f.claveUnidad,
          grupoId: grupoIdEstable(f.claveUnidad),
          cocinero: modoCocineros ? cocinero : null,
          cocineroPrincipal,
          timers,
          comps: f.comps,
          esGuarnicion: true,
          modoG: true,
          paraLlevar: f.paraLlevar === true,
          cambiosG: f.cambiosG,
          chipsOrden: f.chipsOrden || [],
          qtyGuarnicion: f.qtyGuarnicion,
          claveUnidad: f.claveUnidad,
          slugsTipo: slugsTipoDePlato(plato),
          tipoPedido: plato.tipoPedido || null,
          comandaId,
          platoIndex,
          subtitulo: '',
          nombrePadre: '',
          juntaMerge: false,
          pronombrePrincipal: pronombreReferenciaPrincipal(cocineroPrincipal, {
            mapaCocineros: mapaPronombresCocinero,
            mostrar: mostrarPronombreRef,
          }),
          hayNotaCuadro: notasGrupo.length > 0,
          notasCuadro: notasEnTarjeta ? notasGrupo.join(' · ') : '',
        };
      });
      grupos.sort((a, b) => {
        const ta = a.tiempoInicio ? new Date(a.tiempoInicio).getTime() : 0;
        const tb = b.tiempoInicio ? new Date(b.tiempoInicio).getTime() : 0;
        return ta - tb;
      });
      return asignarNumeroGlobal(grupos);
    }
    const items = itemsGuarnicionRaw;
    const gruposMap = new Map();
    for (const item of items) {
      const { comanda, plato, platoIndex, comp } = item;
      const juntaMerge = platoJuntaGuarnicionesEntreVariantes(plato);
      const nombrePadre = juntaMerge
        ? (nombreCatalogoPlatoCocina(plato)
          || String(plato.nombre || '').trim()
          || obtenerNombreDisplayCocina(plato, { forzar: true })
          || 'Plato')
        : (obtenerNombreDisplayCocina(plato, { forzar: true }) || 'Plato');
      const comandaId = String(comanda._id || comanda.id || comanda.numero || '');
      const mesaNum = textoMesaComanda(comanda);
      const comandaNumero = comanda.numero || comanda.numeroMesa || null;
      const nombreG = nombreCocinaComplemento(comp) || 'Guarnición';
      const qty = cantidadGuarnicionEfectiva(comp, plato, comanda, platoIndex);
      const ppG = comp.procesandoPor;
      const cidG = ppG?.cocineroId;
      const cocinero = (cidG)
        ? {
            id: String(cidG),
            alias: ppG.alias || ppG.nombre || 'Cocinero',
            nombre: ppG.nombre || ppG.alias || '',
            pronombre: String(ppG.pronombre || '').trim() || mapaPronombresCocinero.get(String(cidG)) || '',
          }
        : null;
      const cocineroPrincipal = cocineroDesdeProcesandoPor(plato.procesandoPor, mapaPronombresCocinero);
      const cid = modoCocineros && cocinero?.id ? cocinero.id : '';
      const servicioG = (plato?.tipoServicio === 'para_llevar' || plato?.tipoServicio === 'extra_llevar' || plato?.paraLlevar === true)
        ? (plato?.tipoServicio === 'extra_llevar' ? 'extra_llevar' : 'para_llevar')
        : 'mesa';
      const key = juntaMerge
        ? claveGrupoGuarnicionMonitor({
          plato, comanda, platoIndex, comp, cid, agrupacionOn,
        })
        : `${cid}::gg::${comandaId}:${platoIndex}::${servicioG}`;
      if (!gruposMap.has(key)) {
        gruposMap.set(key, {
          nombre: nombreG,
          cantidadTotal: 0,
          platos: [],
          tiempoInicio: null,
          key,
          grupoId: grupoIdEstable(key),
          cocinero: modoCocineros ? cocinero : null,
          cocineroPrincipal,
          timers: [],
          comps: [],
          esGuarnicion: true,
          slugsTipo: slugsTipoDePlato(plato),
          tipoPedido: plato.tipoPedido || null,
          padresSet: new Set(),
          mesaNum,
          comandaNumero,
          comandaId,
          platoIndex,
          juntaMerge,
          porOrden: new Map(),
        });
      }
      const g = gruposMap.get(key);
      if (juntaMerge) g.cantidadTotal = Math.max(g.cantidadTotal, qty);
      else g.cantidadTotal += qty;
      const ordenTabla = mapaIndiceTabla.get(comandaId);
      if (Number.isFinite(ordenTabla) && ordenTabla >= 1) {
        g.porOrden.set(ordenTabla, (g.porOrden.get(ordenTabla) || 0) + qty);
      }
      g.comps.push(comp);
      g.platos.push({ plato, comanda, platoIndex, cocinero, cocineroPrincipal });
      if (nombrePadre) g.padresSet.add(nombrePadre);
      if (modoCocineros && !g.cocinero && cocinero) g.cocinero = cocinero;
      if (!g.cocineroPrincipal && cocineroPrincipal) g.cocineroPrincipal = cocineroPrincipal;
      if (!agrupacionOn && !juntaMerge) {
        const tiempoInicio = tiempoInicioGuarnicion(comp);
        const lineaId = `${comandaId}:${platoIndex}:g:${comp._id || nombreG}`;
        const colorLinea = colorLineaDesdeId(lineaId);
        for (let u = 0; u < qty; u++) {
          g.timers.push({
            tiempoInicio,
            cantidad: 1,
            mesa: mesaNum,
            comandaNumero,
            comandaId,
            platoIndex,
            unidadIndex: u,
            lineaId,
            colorLinea,
          });
        }
        const t = tiempoInicio ? new Date(tiempoInicio).getTime() : null;
        if (t != null && (g.tiempoInicio === null || t < new Date(g.tiempoInicio).getTime())) {
          g.tiempoInicio = tiempoInicio;
        }
      }
    }
    const grupos = Array.from(gruposMap.values()).map((g) => {
      const padres = Array.from(g.padresSet).filter(Boolean);
      const padreTxt = padres.join(' · ');
      const { padresSet, mesaNum, comandaNumero, comandaId, platoIndex, comps, juntaMerge, porOrden, ...rest } = g;
      const firstItem = rest.platos?.[0];
      const platoRaw = firstItem?.plato;
      const idxLinea = firstItem?.platoIndex ?? platoIndex;
      const nLinea = obtenerCantidadLinea(firstItem?.comanda, platoRaw, idxLinea);
      const platoRef = platoRaw ? { ...platoRaw, cantidad: nLinea } : platoRaw;
      const etiquetasPlato = juntaMerge ? [] : comps.map((c) => {
        const base = nombreCocinaComplemento(c, platoRef) || 'Guarnición';
        const n = Math.max(1, Math.floor(Number(cantidadGuarnicionEfectiva(c, platoRef, firstItem?.comanda, idxLinea)) || 1));
        return `${base} ${n}x`;
      }).filter(Boolean);
      const lineaClasica = etiquetasPlato.join(', ');
      const nombre = lineaClasica || rest.nombre;
      const tiempoInicio = tiempoInicioGrupo(comps) || rest.tiempoInicio;
      const lineaId = juntaMerge ? `${rest.key}:gm` : `${comandaId}:${platoIndex}:gg`;
      let timers = tiempoInicio
        ? [{
            tiempoInicio,
            cantidad: juntaMerge ? Math.max(1, rest.cantidadTotal) : 1,
            mesa: mesaNum,
            comandaNumero,
            comandaId,
            platoIndex,
            unidadIndex: 0,
            lineaId,
            colorLinea: colorLineaDesdeId(lineaId),
          }]
        : [];
      if (ocultarCronometroG) timers = [];
      const notasGrupo = textosNotasDeGrupo({ platos: rest.platos });
      const notasEnTarjeta = configVisual.notasJuntoAGuarniciones !== false;
      return {
        ...rest,
        nombre,
        comps,
        cantidadTotal: lineaClasica ? Math.max(1, nLinea || 1) : rest.cantidadTotal,
        tiempoInicio,
        timers,
        comandaId,
        platoIndex,
        subtitulo: juntaMerge
          ? formatearReferenciaPadre(padreTxt, modoRefPadre)
          : (padres[0] || ''),
        lineaClasica,
        lineaLista: juntaMerge
          ? lineaListaGuarnicionMerge(rest.nombre, rest.cantidadTotal, padreTxt, modoRefPadre, configVisual)
          : (lineaClasica ? `- ${lineaClasica}` : ''),
        nombrePadre: padreTxt,
        juntaMerge: !!juntaMerge,
        cocineroPrincipal: rest.cocineroPrincipal || null,
        pronombrePrincipal: pronombreReferenciaPrincipal(rest.cocineroPrincipal, {
          mapaCocineros: mapaPronombresCocinero,
          mostrar: mostrarPronombreRef,
        }),
        hayNotaCuadro: notasGrupo.length > 0,
        notasCuadro: notasEnTarjeta ? notasGrupo.join(' · ') : '',
        chipsOrden: [],
      };
    });
    grupos.sort((a, b) => {
      const ta = a.tiempoInicio ? new Date(a.tiempoInicio).getTime() : 0;
      const tb = b.tiempoInicio ? new Date(b.tiempoInicio).getTime() : 0;
      return ta - tb;
    });
    return modoCocineros ? asignarNumeroGlobal(grupos) : grupos;
  }, [splitActivo, itemsGuarnicionRaw, modoCocineros, agrupacionOn, modoRefPadre, ocultarCronometroG, mapaPronombresCocinero, mostrarPronombreRef, configVisual.notasJuntoAGuarniciones, vistaGGuarnicion, mapaIndiceTabla]);

  const mostrarPieNotas = configVisual.notasJuntoAGuarniciones === false
    && configVisual.mostrarTablaNotas !== false;

  const clavesGuarnicionPanel = useMemo(() => {
    const s = new Set();
    for (const g of guarnicionesPanel) {
      for (const k of clavesPadreDeItemMonitor(g)) s.add(k);
    }
    return s;
  }, [guarnicionesPanel]);

  const platosParaVista = useMemo(
    () => anexarNotasCuadroItems(
      platosPendientes,
      clavesGuarnicionPanel,
      configVisual.notasJuntoAGuarniciones !== false,
    ),
    [platosPendientes, clavesGuarnicionPanel, configVisual.notasJuntoAGuarniciones],
  );

  const reglasTipo = useTiposPlatoReglas();
  const platosConReglasTipo = useMemo(
    () => {
      const items = anotarReglasTipoEnItems(platosParaVista, reglasTipo);
      if (!sosCocinerasActivo) return items;
      return items.map((it) => (it.soloContadorEnCocina ? it : { ...it, soloContadorEnCocina: true }));
    },
    [platosParaVista, reglasTipo, sosCocinerasActivo],
  );
  const guarnicionesConReglasTipo = useMemo(
    () => {
      const items = anotarReglasTipoEnItems(guarnicionesPanel, reglasTipo, { paraGuarniciones: true });
      if (!sosCocinerasActivo) return items;
      return items.map((it) => (it.soloContadorEnCocina ? it : { ...it, soloContadorEnCocina: true }));
    },
    [guarnicionesPanel, reglasTipo, sosCocinerasActivo],
  );

  const notasPlatos = useMemo(() => {
    if (!mostrarPieNotas) return [];
    return recolectarNotasMonitor(platosPendientes, {
      mapaCocineros: mapaPronombresCocinero,
      nombrePlatoFn: (p) => obtenerNombreDisplayCocina(p, { forzar: true }) || p?.nombre || 'Plato',
      mostrarPronombre: mostrarPronombreRef,
      ocultarSiCocineroId: ocultarPronombreSiId,
    });
  }, [platosPendientes, mapaPronombresCocinero, mostrarPieNotas, mostrarPronombreRef, ocultarPronombreSiId]);

  const notasGuarniciones = useMemo(() => {
    if (!mostrarPieNotas) return [];
    return recolectarNotasMonitor(guarnicionesPanel, {
      mapaCocineros: mapaPronombresCocinero,
      nombrePlatoFn: (p) => obtenerNombreDisplayCocina(p, { forzar: true }) || p?.nombre || 'Plato',
      mostrarPronombre: mostrarPronombreRef,
      ocultarSiCocineroId: ocultarPronombreSiId,
    });
  }, [guarnicionesPanel, mapaPronombresCocinero, mostrarPieNotas, mostrarPronombreRef, ocultarPronombreSiId]);

  // Modo de agrupación visual efectivo:
  // - tarjetas independientes si multi-columna O config.modoAgrupacion === 'tarjetas'
  // - bloques por cocinero en columna única SOLO en vista General.
  //   Si hay un cocinero filtrado, el header (foto + alias + PLATOS + MÁS ANTIGUO)
  //   es redundante: ya se ve en el selector.
  const modoBloques = modoCocineros
    && !esUnSoloCocineroFiltro(cocineroActivoId)
    && layoutColumnas === 1
    && (configVisual.modoAgrupacion || 'bloques') === 'bloques'
    && configVisual.mostrarCabeceraCocinero !== false;

  // Agrupar items por cocineroId (solo en modo bloques)
  const bloquesCocinero = useMemo(() => {
    if (!modoCocineros) return [];
    const map = new Map();
    for (const item of platosConReglasTipo) {
      const cid = item.cocinero?.id || '_sin_cocinero';
      const alias = item.cocinero?.alias || 'Cocinero';
      const nombre = item.cocinero?.nombre || '';
      if (!map.has(cid)) {
        map.set(cid, {
          cocinero: { id: cid, alias, nombre, fotoUrl: item.cocinero?.fotoUrl || '' },
          tarjetas: [],
          totalPlatos: 0,
        });
      }
      const bloque = map.get(cid);
      bloque.tarjetas.push(item);
      bloque.totalPlatos += item.cantidadTotal || 0;
    }
    const bloques = Array.from(map.values());
    // Orden: alerta máxima (rojo>amarillo>normal) desc -> totalPlatos desc
    const peso = (b) => {
      let max = 0;
      for (const t of b.tarjetas) for (const ti of (t.timers || [])) {
        const s = calcularSegundos(ti.tiempoInicio);
        const a = nivelAlerta(s, configVisual.tiempoAmarillo, configVisual.tiempoRojo);
        max = Math.max(max, a === 'rojo' ? 2 : a === 'amarillo' ? 1 : 0);
      }
      return max;
    };
    bloques.sort((a, b) => peso(b) - peso(a) || b.totalPlatos - a.totalPlatos);
    // Numeración global de timers por bloque de cocinero (1 = más viejo)
    return bloques.map((b) => ({
      ...b,
      tarjetas: asignarNumeroGlobal(b.tarjetas),
    }));
  }, [platosConReglasTipo, modoCocineros, configVisual.tiempoAmarillo, configVisual.tiempoRojo]);

  // Lista plana: numeración global de timers en toda la vista
  const platosConTimersNumerados = useMemo(
    () => (modoCocineros ? asignarNumeroGlobal(platosConReglasTipo) : platosConReglasTipo),
    [platosConReglasTipo, modoCocineros],
  );

  const guarnicionesParaVista = useMemo(() => {
    if (!vistaGGuarnicion) return guarnicionesConReglasTipo;
    const mapa = new Map();
    const tarjetas = modoCocineros
      ? bloquesCocinero.flatMap((b) => b.tarjetas || [])
      : platosConTimersNumerados;
    for (const p of tarjetas) {
      for (const t of p.timers || []) {
        if (t.numeroGlobal == null || t.comandaId == null || t.platoIndex == null) continue;
        mapa.set(`${t.comandaId}:${t.platoIndex}:${t.unidadIndex ?? 0}`, t.numeroGlobal);
      }
    }
    return guarnicionesConReglasTipo.map((g) => {
      if (!g.modoG || !g.claveUnidad) return g;
      const n = mapa.has(g.claveUnidad) ? mapa.get(g.claveUnidad) : (g.timers?.[0]?.numeroGlobal ?? null);
      if (n == null) return g;
      return {
        ...g,
        numeroOrden: n,
        timers: (g.timers || []).map((t) => ({ ...t, numeroGlobal: n })),
      };
    });
  }, [vistaGGuarnicion, guarnicionesConReglasTipo, modoCocineros, bloquesCocinero, platosConTimersNumerados]);

  const hayParticionTipo = modoCocineros
    && platosConReglasTipo.some((i) => i.particionHorizontalCocina);
  const splitTipoItems = hayParticionTipo
    ? partirItemsHorizontales(platosConTimersNumerados)
    : { normales: platosConTimersNumerados, especiales: [], hayParticion: false };
  const splitTipoBloques = hayParticionTipo
    ? partirBloquesHorizontales(bloquesCocinero, asignarNumeroGlobal)
    : { normales: bloquesCocinero, especiales: [], hayParticion: false };
  const etiquetaParticionTipo = (reglasTipo.particionNombres || []).join(' · ') || 'Tipo';
  const hayParticionGuarnicion = splitActivo
    && modoCocineros
    && guarnicionesParaVista.some((i) => i.particionHorizontalCocina);
  const splitGuarnicionItems = hayParticionGuarnicion
    ? partirItemsHorizontales(guarnicionesParaVista)
    : { normales: guarnicionesParaVista, especiales: [], hayParticion: false };
  const etiquetaParticionGuarnicion = (reglasTipo.particionGuarnicionNombres || []).join(' · ') || etiquetaParticionTipo;
  const textoParticionTipo = String(configVisual.tituloParticionTipo || '').trim() || etiquetaParticionTipo;
  const textoParticionNormal = String(configVisual.tituloParticionNormal || '').trim() || 'Platos';
  const textoParticionGuarTipo = String(configVisual.tituloParticionGuarnicion || '').trim() || etiquetaParticionGuarnicion;
  const textoParticionGuarNormal = String(configVisual.tituloParticionGuarnicionNormal || '').trim() || 'Guarniciones';

  // Cocineros activos (para la barra superior cuando se "quita" el nombre de las tarjetas)
  const cocinerosActivos = useMemo(() => {
    if (!modoCocineros) return [];
    const map = new Map();
    for (const item of platosPendientes) {
      const cid = item.cocinero?.id || '_sin_cocinero';
      if (!map.has(cid)) {
        map.set(cid, {
          id: cid,
          alias: item.cocinero?.alias || 'Cocinero',
          nombre: item.cocinero?.nombre || '',
          fotoUrl: item.cocinero?.fotoUrl || '',
          totalPlatos: 0,
        });
      }
      map.get(cid).totalPlatos += item.cantidadTotal || 0;
    }
    return Array.from(map.values());
  }, [platosPendientes, modoCocineros]);

  const animOn = configVisual.animacionesTarjetas !== false;
  const presenceMode = (animOn && !modoFijo) ? 'popLayout' : undefined;

  // === AutoAgrandamiento ===
  // Factor de escala según cantidad de platos en pantalla. Cuantos menos platos,
  // más grandes las tarjetas; cuantos más, más pequeñas (para que todas quepan).
  const autoAgrandamientoOn = configVisual.autoAgrandamiento === true;
  const totalPlatosLista = platosPendientes.length;
  const autoScale = (() => {
    if (!autoAgrandamientoOn) return 1;
    if (totalPlatosLista <= 0) return 1;
    // Rangos suaves (basados en platos visibles)
    if (totalPlatosLista <= 3) return 1.35;
    if (totalPlatosLista <= 6) return 1.2;
    if (totalPlatosLista <= 10) return 1.05;
    if (totalPlatosLista <= 16) return 0.92;
    if (totalPlatosLista <= 24) return 0.82;
    return 0.72;
  })();

  // === AutoAcomodamiento ===
  // Cada tarjeta se dimensiona según su contenido (no todas del mismo ancho).
  const autoAcomodamientoOn = configVisual.autoAcomodamiento === true;
  const aprovecharEspacioOn = configVisual.aprovecharEspacio === true;
  const zoomLista = autoAgrandamientoOn ? autoScale : undefined;
  const stockAbajo = configVisual.stockPosicion === 'abajo';
  const ocultarTitulo = configVisual.ocultarTituloVista === true;
  const ocultarFullscreen = configVisual.ocultarIconoPantallaCompleta === true;
  const ocultarPendientesOn = configVisual.ocultarPendientes === true;
  const ocultarHora = configVisual.ocultarHora === true;
  const horaEnStock = !ocultarHora && configVisual.horaJuntoStock === true;
  const hayCocinerasHeader = configVisual.quitarNombreCocineroTarjeta === true && cocinerosActivos.length > 0;
  const mostrarHeader = !ocultarTitulo
    || hayCocinerasHeader
    || !ocultarFullscreen
    || (!modoFijo && !!onVolver)
    || !ocultarPendientesOn
    || urgentes > 0
    || (!ocultarHora && !horaEnStock)
    || !modoFijo;
  const cajaHora = (
    <div style={{ textAlign: 'center', flexShrink: 0 }}>
      <div style={{ fontSize: '13px', color: colorTextoSecundario }}>Hora</div>
      <div style={{ fontSize: '26px', fontWeight: 700, color: colorTextoPrincipal, fontVariantNumeric: 'tabular-nums' }}>
        {reloj}
      </div>
    </div>
  );
  const franjaStock = (stockFranjaOn || horaEnStock) ? (
    <div
      style={{
        padding: '12px 24px',
        borderTop: stockAbajo ? `1px solid ${colorAcento}11` : undefined,
        borderBottom: stockAbajo ? undefined : `1px solid ${colorAcento}11`,
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        flexShrink: 0,
      }}
    >
      {stockFranjaOn ? (
        <div style={{ flex: '1 1 auto', minWidth: 0 }}>
          <StockInventarioFranja
            claves={clavesFranja}
            getToken={getToken}
            colorTexto={colorTextoPrincipal}
            colorAcento={colorAcento}
            tamano="tv"
            filas={2}
            estilo={estiloStockPantalla(configVisual)}
            configVisual={configVisual}
          />
        </div>
      ) : <span style={{ flex: '1 1 auto' }} />}
      {horaEnStock ? cajaHora : null}
    </div>
  ) : null;

  const estiloScrollPanel = {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    WebkitOverflowScrolling: 'touch',
    overscrollBehavior: 'contain',
  };

  return (
    <div
      style={{
        background: colorFondo,
        color: colorTextoPrincipal,
        fontFamily: fuenteFamilia,
        minHeight: '100vh',
        height: '100vh',
        maxHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      {mostrarHeader && (
      <header
        style={{
          padding: modoFijo ? '14px 24px' : '10px 24px',
          borderBottom: `2px solid ${colorAcento}33`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          {!ocultarTitulo && <span style={{ fontSize: '30px' }}>{iconoEmoji}</span>}
          {!ocultarTitulo && (
          <h1
            style={{
              fontSize: modoFijo ? '28px' : '24px',
              fontWeight: 800,
              color: colorAcento,
              letterSpacing: '0.05em',
            }}
          >
            {nombreVista.toUpperCase()}
          </h1>
          )}
          {/* Nombres de cocineras a la derecha del título cuando se quitan de las tarjetas */}
          {configVisual.quitarNombreCocineroTarjeta === true && cocinerosActivos.length > 0 && (
            <>
              <span style={{ color: colorTextoSecundario, fontSize: '18px', fontWeight: 700 }}>·</span>
              {cocinerosActivos.map((c) => {
                const colorC = (configVisual.colorPorCocinero !== false)
                  ? colorAcentoPorCocineroHeader(c.alias)
                  : colorAcento;
                return (
                  <span
                    key={c.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '3px 10px',
                      borderRadius: '999px',
                      background: `${colorC}1f`,
                      border: `1px solid ${colorC}66`,
                      color: colorC,
                      fontSize: '13px',
                      fontWeight: 700,
                    }}
                  >
                    {c.fotoUrl ? (
                      <img
                        src={c.fotoUrl}
                        alt={c.alias}
                        style={{
                          width: '20px', height: '20px', borderRadius: '50%',
                          objectFit: 'cover', border: `2px solid ${colorC}`,
                        }}
                      />
                    ) : (
                      <span
                        style={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          width: '20px', height: '20px', borderRadius: '50%',
                          background: `${colorC}22`, border: `2px solid ${colorC}`,
                          color: colorC, fontSize: '9px', fontWeight: 800,
                        }}
                      >
                        {(c.alias || '?').slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    {c.alias}
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        color: colorFondo,
                        background: colorC,
                        borderRadius: '999px',
                        padding: '1px 7px',
                        minWidth: '22px',
                        textAlign: 'center',
                      }}
                    >
                      {c.totalPlatos}
                    </span>
                  </span>
                );
              })}
            </>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginLeft: 'auto' }}>
          {!ocultarFullscreen && (
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '8px',
              fontSize: '16px',
              fontWeight: 600,
              background: 'transparent',
              color: colorAcento,
              border: `2px solid ${colorAcento}55`,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {isFullscreen ? <FaCompress /> : <FaExpand />}
          </button>
          )}
          {!modoFijo && onVolver && (
            <button
              onClick={onVolver}
              title="Volver al menú principal"
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 600,
                background: 'transparent',
                color: colorTextoSecundario,
                border: `2px solid ${colorAcento}55`,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                flexShrink: 0,
              }}
            >
              ◀ Menú
            </button>
          )}
          {!ocultarPendientesOn && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '13px', color: colorTextoSecundario, textTransform: 'uppercase' }}>
              Pendientes
            </div>
            <div style={{ fontSize: '26px', fontWeight: 700, color: colorTextoPrincipal }}>
              {totalPendientes}
            </div>
          </div>
          )}
          {urgentes > 0 && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '13px', color: colorAlertaRoja, textTransform: 'uppercase' }}>
                Urgentes
              </div>
              <div style={{ fontSize: '26px', fontWeight: 700, color: colorAlertaRoja }}>
                {urgentes}
              </div>
            </div>
          )}
          {!ocultarHora && !horaEnStock && cajaHora}
          {!modoFijo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {autoGuardando && (
                <span
                  title="Guardando personalización en el servidor…"
                  style={{ fontSize: '11px', color: colorTextoSecundario, display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <span className="animate-spin" style={{ display: 'inline-block', width: '10px', height: '10px', border: `2px solid ${colorAcento}`, borderTopColor: 'transparent', borderRadius: '50%' }} />
                  Guardando…
                </span>
              )}
              <button
                onClick={() => setShowConfigPanel(s => !s)}
                title="Personalizar apariencia"
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontSize: '14px',
                  fontWeight: 600,
                  background: showConfigPanel ? colorAcento : 'transparent',
                  color: showConfigPanel ? colorFondo : colorTextoSecundario,
                  border: `2px solid ${showConfigPanel ? colorAcento : `${colorAcento}55`}`,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span style={{ fontSize: '16px' }}>⚙</span>
                Personalizar
              </button>
              {/* PLAN GUARNICIONES_SEPARADAS v1.1 §10: botón a la derecha de Personalizar.
                  Solo se muestra si el flag global permitirGuarnicionesSeparadas está ON. */}
              {flagGuarnicionesGlobal && (
                <button
                  onClick={() => setListaGuarnicionesOn(v => !v)}
                  title={listaGuarnicionesOn ? 'Lista de complementos activada (split 50/50)' : 'Activar Lista de complementos (split 50/50)'}
                  style={{
                    padding: '8px 16px',
                    borderRadius: '8px',
                    fontSize: '14px',
                    fontWeight: 600,
                    background: listaGuarnicionesOn ? '#7CB342' : 'transparent',
                    color: listaGuarnicionesOn ? colorFondo : colorTextoSecundario,
                    border: `2px solid ${listaGuarnicionesOn ? '#7CB342' : `${colorAcento}55`}`,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <span style={{ fontSize: '16px' }}>🥗</span>
                  {listaGuarnicionesOn ? 'Lista complementos ON' : 'Activar Lista complementos'}
                </button>
              )}
            </div>
          )}
        </div>
      </header>
      )}
      <AlertaInventarioFranja getToken={getToken} />

      {/* Panel de personalización visual */}
      <AnimatePresence>
        {showConfigPanel && !modoFijo && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            style={{
              overflow: 'auto',
              maxHeight: 'min(70vh, 520px)',
              borderBottom: `2px solid ${colorAcento}33`,
              flexShrink: 0,
              background: `${colorFondo}ee`,
            }}
          >
            <MonitorConfigPanel
              configVisual={configVisual}
              localDesign={localDesign}
              onChange={guardarConfigLocal}
              onReset={() => {
                try {
                  if (esModoFijoUrl()) {
                    const n = numeroMonitorDesdeUrl();
                    if (n) localStorage.removeItem(storageKeyDisenoMonitor(n));
                  } else {
                    localStorage.removeItem(STORAGE_DESIGN_KEY);
                  }
                } catch { /* noop */ }
                setLocalDesign(snapshotConfigPerfil(DEFAULT_CONFIG));
                setPerfilSelId(null);
              }}
              onSaveProfile={guardarPerfilCocinero}
              guardandoPerfil={guardandoPerfil}
              perfilMensaje={perfilMensaje}
              colorFondo={colorFondo}
              colorTextoPrincipal={colorTextoPrincipal}
              colorTextoSecundario={colorTextoSecundario}
              colorAcento={colorAcento}
              perfiles={perfiles}
              perfilSelId={perfilSelId}
              cargandoPerfiles={cargandoPerfiles}
              cargandoPerfilId={cargandoPerfilId}
              onSeleccionarPerfil={seleccionarPerfil}
              onGuardarPerfilComo={guardarPerfilComo}
              onSobrescribirPerfil={sobrescribirPerfil}
              onEliminarPerfil={eliminarPerfil}
              onRecargarPerfiles={cargarPerfiles}
              getToken={getToken}
              opcionesContadorLive={opcionesContadorLive}
              stockMio={stockMio}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Barra: selector a la izquierda + buscador o contador (misma ranura) */}
      {cocineros && !modoFijo && onCambiarCocinero && (
        <div
          style={{
            padding: '8px 24px',
            borderBottom: `1px solid ${colorAcento}11`,
            display: 'flex',
            gap: '12px',
            alignItems: 'center',
            flexShrink: 0,
            flexWrap: 'nowrap',
            minHeight: '48px',
          }}
        >
          <CocineroSelectorDropdown
            cocineros={cocineros}
            valor={cocineroActivoId}
            onChange={onCambiarCocinero}
            colorFondo={colorFondo}
            colorTextoPrincipal={colorTextoPrincipal}
            colorTextoSecundario={colorTextoSecundario}
            colorAcento={colorAcento}
            ancho={220}
          />
          <div
            style={{
              width: '1px',
              alignSelf: 'stretch',
              background: `${colorAcento}22`,
              margin: '0 4px',
              flexShrink: 0,
            }}
          />
          {configVisual.ocultarBuscadorPlatos === true ? (
            <ContadorGuarnicionesBar
              filas={filasContadorGuarniciones}
              configVisual={configVisual}
              colorTextoSecundario={colorTextoSecundario}
            />
          ) : onSearchChange ? (
            <SearchBar
              variant="monitor"
              compact
              placeholder="Buscar plato por nombre o código (L1, M23...)..."
              onSearch={onSearchChange}
              totalPlatosEncontrados={totalPlatosEncontrados}
              totalComandasEncontradas={totalComandasEncontradas}
              hayFiltroActivo={hayFiltroBusqueda}
              sugerencias={sugerenciasBusqueda}
              onSugerenciaClick={onSugerenciaClick}
              monitorTheme={{
                colorFondo,
                colorTextoPrincipal,
                colorTextoSecundario,
                colorAcento,
                colorAlertaAmarilla,
              }}
            />
          ) : null}
        </div>
      )}
      {modoFijo && configVisual.ocultarBuscadorPlatos === true && (
        <div
          style={{
            padding: '8px 24px',
            borderBottom: `1px solid ${colorAcento}11`,
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
            minHeight: '48px',
          }}
        >
          <ContadorGuarnicionesBar
            filas={filasContadorGuarniciones}
            configVisual={configVisual}
            colorTextoSecundario={colorTextoSecundario}
          />
        </div>
      )}
      {/* Stock elegido: arriba (bajo la barra) o abajo (pie de la pantalla). */}
      {!stockAbajo && franjaStock}

      {/* Selector de vistas (solo modo personalizado, no fijo) */}
      {vistasCocina && !modoFijo && (
        <div
          style={{
            padding: '10px 24px',
            borderBottom: `1px solid ${colorAcento}11`,
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          {vistasCocina.map(v => (
            <button
              key={v._id}
              onClick={() => onCambiarVista?.(v._id)}
              style={{
                padding: '8px 18px',
                borderRadius: '999px',
                fontSize: '15px',
                fontWeight: 600,
                border: `2px solid ${v._id === vistaActivaId ? colorAcento : colorAcento}33`,
                background: v._id === vistaActivaId ? colorAcento : 'transparent',
                color: v._id === vistaActivaId ? colorFondo : colorTextoPrincipal,
                cursor: 'pointer',
              }}
            >
              {v.icono ? `${ICONO_MAP[v.icono] || '📍'} ` : ''}{v.nombre}
            </button>
          ))}
        </div>
      )}

      {/* Barra de notificación "Entra plato ####" */}
      <AnimatePresence>
        {ultimoPlato && (
          <motion.div
            key={`notif-${ultimoPlato.ts}`}
            initial={{ opacity: 0, y: -20, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            style={{
              padding: '10px 24px',
              background: `${colorAlertaAmarilla}22`,
              borderBottom: `2px solid ${colorAlertaAmarilla}55`,
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              flexShrink: 0,
            }}
          >
            <motion.span
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 0.8, repeat: Infinity }}
              style={{ fontSize: '20px' }}
            >
              🔔
            </motion.span>
            <div style={{ fontSize: '20px', fontWeight: 700, color: colorAlertaAmarilla }}>
              {configVisual.textoNotificacionEntrada || 'Entra plato'}{' '}
              <span style={{ fontWeight: 800 }}>{ultimoPlato.nombre}</span>
              <span style={{ marginLeft: '8px', color: colorAcento }}>{textoCantidadBadge(ultimoPlato.delta ?? ultimoPlato.cantidadTotal, configVisual)}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lista de platos */}
      <div style={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        overflowY: splitActivo ? 'hidden' : 'auto',
        overflowX: 'hidden',
        WebkitOverflowScrolling: 'touch',
        overscrollBehavior: 'contain',
        ...(splitActivo ? {
          display: 'flex',
          flexDirection: splitVertical ? 'row' : 'column',
          flexWrap: 'nowrap',
        } : {}),
      }}>
        {/* Panel izquierdo: platos principales (50% cuando split activo) */}
        <div style={splitActivo
          ? {
              flex: '1 1 50%',
              minWidth: splitVertical ? 0 : undefined,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              ...(splitVertical
                ? { borderRight: `${grosorSeparador}px solid ${colorSeparador}` }
                : { borderBottom: `${grosorSeparador}px solid ${colorSeparador}` }),
            }
          : hayParticionTipo
            ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }
            : estiloScrollPanel}>
        {mostrarTitulosSplit && (
          <div style={estiloTituloSplit}>
            {configVisual.tituloListaPlatos || 'PLATOS'}
          </div>
        )}
        <div style={(splitActivo || hayParticionTipo)
          ? {
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: hayParticionTipo ? 'hidden' : 'auto',
              WebkitOverflowScrolling: hayParticionTipo ? undefined : 'touch',
            }
          : undefined}>
        {totalPendientes === 0 ? (
          <MonitorEmptyState
            nombreVista={nombreVista}
            nombreCocinero={nombreCocineroActivo}
            terminoBusqueda={hayFiltroBusqueda ? searchTerm : null}
          />
        ) : hayParticionTipo ? (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ flex: '1 1 50%', minHeight: 0, overflow: 'auto', WebkitOverflowScrolling: 'touch', ...bordeMitadParticion }}>
              {mostrarTituloParticion && (
                <div style={estiloBarraParticion(colorTituloNormalPart)}>
                  {textoParticionNormal}
                </div>
              )}
              <CuerpoListaMonitor
                modoBloques={modoBloques}
                bloques={splitTipoBloques.normales}
                modoCocineros={modoCocineros}
                items={splitTipoItems.normales}
                layoutColumnas={layoutColumnas}
                gapGrid={gapGrid}
                zoomLista={zoomLista}
                autoScale={autoScale}
                autoAgrandamientoOn={autoAgrandamientoOn}
                aprovecharEspacioOn={aprovecharEspacioOn}
                autoAcomodamientoOn={autoAcomodamientoOn}
                presenceMode={presenceMode}
                isPortrait={isPortrait}
                esGrid={esGrid}
                configVisual={configVisual}
                tick={tick}
                cocineroActivoId={cocineroActivoId}
              />
            </div>
            <div style={{ flex: '1 1 50%', minHeight: 0, overflow: 'auto', WebkitOverflowScrolling: 'touch', background: fondoMitadTipo }}>
              {mostrarTituloParticion && (
                <div style={estiloBarraParticion(colorTituloTipo)}>
                  {textoParticionTipo}
                </div>
              )}
              <CuerpoListaMonitor
                modoBloques={modoBloques}
                bloques={splitTipoBloques.especiales}
                modoCocineros={modoCocineros}
                items={splitTipoItems.especiales}
                layoutColumnas={layoutColumnas}
                gapGrid={gapGrid}
                zoomLista={zoomLista}
                autoScale={autoScale}
                autoAgrandamientoOn={autoAgrandamientoOn}
                aprovecharEspacioOn={aprovecharEspacioOn}
                autoAcomodamientoOn={autoAcomodamientoOn}
                presenceMode={presenceMode}
                isPortrait={isPortrait}
                esGrid={esGrid}
                configVisual={configVisual}
                tick={tick}
                cocineroActivoId={cocineroActivoId}
              />
            </div>
          </div>
        ) : (
          <CuerpoListaMonitor
            modoBloques={modoBloques}
            bloques={bloquesCocinero}
            modoCocineros={modoCocineros}
            items={platosConTimersNumerados}
            itemsFallback={platosConReglasTipo}
            layoutColumnas={layoutColumnas}
            gapGrid={gapGrid}
            zoomLista={zoomLista}
            autoScale={autoScale}
            autoAgrandamientoOn={autoAgrandamientoOn}
            aprovecharEspacioOn={aprovecharEspacioOn}
            autoAcomodamientoOn={autoAcomodamientoOn}
            presenceMode={presenceMode}
            isPortrait={isPortrait}
            esGrid={esGrid}
            configVisual={configVisual}
            tick={tick}
            cocineroActivoId={cocineroActivoId}
          />
        )}
        </div>
        {mostrarPieNotas && (
          <NotasMonitorFranja
            lineas={notasPlatos}
            titulo={configVisual.tituloTablaNotas || 'Notas:'}
            configVisual={configVisual}
            colorTexto={colorTextoSecundario}
            fuenteFamilia={fuenteFamilia}
          />
        )}
        </div>

        {/* Panel derecho de guarniciones. */}
        {splitActivo && (
          <div style={{
            flex: '1 1 50%',
            minWidth: splitVertical ? 0 : undefined,
            minHeight: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            background: `${colorFondo}f5`,
          }}>
            {mostrarTitulosSplit && (
              <div style={estiloTituloSplit}>
                {configVisual.tituloListaGuarniciones || 'Lista de Guarniciones'}
              </div>
            )}
            <div style={{
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              overflow: hayParticionGuarnicion ? 'hidden' : 'auto',
              WebkitOverflowScrolling: hayParticionGuarnicion ? undefined : 'touch',
            }}>
            {guarnicionesParaVista.length === 0 ? (
              <div style={{
                margin: 'auto', textAlign: 'center', color: colorTextoSecundario,
                fontSize: '14px', opacity: 0.7,
              }}>
                No hay guarniciones pendientes
              </div>
            ) : hayParticionGuarnicion ? (
              <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ flex: '1 1 50%', minHeight: 0, overflow: 'auto', WebkitOverflowScrolling: 'touch', ...bordeMitadParticion }}>
                  {mostrarTituloParticion && (
                    <div style={estiloBarraParticion(colorTituloNormalPart)}>
                      {textoParticionGuarNormal}
                    </div>
                  )}
                  <GrillaGuarnicionesMonitor
                    items={splitGuarnicionItems.normales}
                    layoutColumnasGuarniciones={layoutColumnasGuarniciones}
                    gapGridGuarniciones={gapGridGuarniciones}
                    zoomLista={zoomLista}
                    aprovecharEspacioOn={aprovecharEspacioOn}
                    presenceMode={presenceMode}
                    isPortrait={isPortrait}
                    esGridGuarniciones={esGridGuarniciones}
                    configVisual={configVisual}
                    autoAcomodamientoOn={autoAcomodamientoOn}
                    tick={tick}
                  />
                </div>
                <div style={{ flex: '1 1 50%', minHeight: 0, overflow: 'auto', WebkitOverflowScrolling: 'touch', background: fondoMitadTipo }}>
                  {mostrarTituloParticion && (
                    <div style={estiloBarraParticion(colorTituloTipo)}>
                      {textoParticionGuarTipo}
                    </div>
                  )}
                  <GrillaGuarnicionesMonitor
                    items={splitGuarnicionItems.especiales}
                    layoutColumnasGuarniciones={layoutColumnasGuarniciones}
                    gapGridGuarniciones={gapGridGuarniciones}
                    zoomLista={zoomLista}
                    aprovecharEspacioOn={aprovecharEspacioOn}
                    presenceMode={presenceMode}
                    isPortrait={isPortrait}
                    esGridGuarniciones={esGridGuarniciones}
                    configVisual={configVisual}
                    autoAcomodamientoOn={autoAcomodamientoOn}
                    tick={tick}
                  />
                </div>
              </div>
            ) : (
              <GrillaGuarnicionesMonitor
                items={guarnicionesParaVista}
                layoutColumnasGuarniciones={layoutColumnasGuarniciones}
                gapGridGuarniciones={gapGridGuarniciones}
                zoomLista={zoomLista}
                aprovecharEspacioOn={aprovecharEspacioOn}
                presenceMode={presenceMode}
                isPortrait={isPortrait}
                esGridGuarniciones={esGridGuarniciones}
                configVisual={configVisual}
                autoAcomodamientoOn={autoAcomodamientoOn}
                tick={tick}
              />
            )}
            </div>
            {mostrarPieNotas && (
              <NotasMonitorFranja
                lineas={notasGuarniciones}
                titulo={configVisual.tituloTablaNotas || 'Notas:'}
                configVisual={configVisual}
                colorTexto={colorTextoSecundario}
                fuenteFamilia={fuenteFamilia}
              />
            )}
          </div>
        )}
      </div>

      {stockAbajo && franjaStock}

      {/* Marca de modo fijo (esquina) */}
      {modoFijo && (
        <div
          style={{
            position: 'fixed',
            bottom: '8px',
            right: '12px',
            fontSize: '12px',
            color: colorTextoSecundario,
            opacity: 0.4,
            pointerEvents: 'none',
          }}
        >
          Monitor Ver Cocina · Solo lectura
        </div>
      )}
    </div>
  );
};

/**
 * Lista de platos (bloques / grid cocinero / filas) reutilizada en partición horizontal.
 */
function CuerpoListaMonitor({
  modoBloques,
  bloques = [],
  modoCocineros,
  items = [],
  itemsFallback = null,
  layoutColumnas,
  gapGrid,
  zoomLista,
  autoScale,
  autoAgrandamientoOn,
  aprovecharEspacioOn,
  autoAcomodamientoOn,
  presenceMode,
  isPortrait,
  esGrid,
  configVisual,
  tick,
  cocineroActivoId,
}) {
  const lista = itemsFallback && !modoCocineros ? itemsFallback : items;
  const vacio = modoBloques ? bloques.length === 0 : lista.length === 0;
  if (vacio) {
    return (
      <div style={{ padding: '12px 16px', fontSize: 12, opacity: 0.55, fontWeight: 600 }}>
        Sin platos
      </div>
    );
  }
  if (modoBloques) {
    return (
      <div
        style={{
          padding: '0 0 16px 0',
          zoom: autoAgrandamientoOn ? autoScale : undefined,
        }}
      >
        <LayoutGroup>
          <AnimatePresence initial={false} mode={presenceMode}>
            {bloques.map((bloque) => (
              <BloqueCocinero
                key={bloque.cocinero.id}
                bloque={bloque}
                configVisual={configVisual}
                tick={tick}
              />
            ))}
          </AnimatePresence>
        </LayoutGroup>
      </div>
    );
  }
  if (modoCocineros) {
    return (
      <MonitorTarjetasGrid
        columns={layoutColumnas}
        gap={gapGrid}
        zoom={zoomLista}
        aprovecharEspacio={aprovecharEspacioOn}
        presenceMode={presenceMode}
        masonryEnabled={!isPortrait}
      >
        {items.map((item) => (
          <CocineroPlatoCard
            key={item.grupoId || item.key}
            item={item}
            configVisual={configVisual}
            mostrarCocinero={!esUnSoloCocineroFiltro(cocineroActivoId)}
            modoTarjeta={esGrid}
            autoAcomodamiento={autoAcomodamientoOn}
            tick={tick}
          />
        ))}
      </MonitorTarjetasGrid>
    );
  }
  return (
    <MonitorTarjetasGrid
      columns={layoutColumnas}
      gap={gapGrid}
      zoom={zoomLista}
      aprovecharEspacio={aprovecharEspacioOn}
      presenceMode={presenceMode}
      masonryEnabled={!isPortrait}
    >
      {lista.map((item) => (
        <PlatoMonitorRow
          key={item.grupoId || item.key}
          item={item}
          configVisual={configVisual}
          tick={tick}
          modoTarjeta={esGrid}
        />
      ))}
    </MonitorTarjetasGrid>
  );
}

/**
 * BloqueCocinero - Cabecera colapsable de cocinero + lista de tarjetas (modo bloques).
 */
const BloqueCocinero = React.forwardRef(({ bloque, configVisual, tick }, ref) => {
  const [expandido, setExpandido] = useState(true);
  const animOn = configVisual.animacionesTarjetas !== false;

  return (
    <motion.div
      ref={ref}
      layout={animOn}
      initial={animOn ? { opacity: 0, y: -6 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={animOn
        ? { opacity: 0, height: 0, transition: { duration: 0.22 } }
        : { opacity: 0, transition: { duration: 0 } }}
      transition={animOn
        ? { layout: { type: 'spring', stiffness: 360, damping: 34 }, duration: 0.22 }
        : { duration: 0 }}
      style={{ marginBottom: '8px' }}
    >
      {configVisual.mostrarCabeceraCocinero !== false && (
        <CocineroBlockHeader
          cocinero={bloque.cocinero}
          tarjetas={bloque.tarjetas}
          totalPlatos={bloque.totalPlatos}
          configVisual={configVisual}
          inicialExpandido={expandido}
          onToggle={() => setExpandido(v => !v)}
        />
      )}
      <AnimatePresence initial={false} mode={animOn ? 'popLayout' : undefined}>
        {expandido && (
          <motion.div
            initial={animOn ? { height: 0, opacity: 0 } : false}
            animate={{ height: 'auto', opacity: 1 }}
            exit={animOn ? { height: 0, opacity: 0 } : { opacity: 0, transition: { duration: 0 } }}
            transition={{ duration: animOn ? 0.22 : 0 }}
            style={{
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              gap: configVisual.espaciadoFilas === 'unido' ? 0
                : configVisual.espaciadoFilas === 'compacto' ? 8
                : configVisual.espaciadoFilas === 'amplio' ? 20 : 12,
            }}
          >
            <LayoutGroup>
              <AnimatePresence initial={false} mode={animOn ? 'popLayout' : undefined}>
                {bloque.tarjetas.map((item) => (
                  <CocineroPlatoCard
                    key={item.grupoId || item.key}
                    item={item}
                    configVisual={configVisual}
                    mostrarCocinero={false}
                    modoTarjeta={false}
                    tick={tick}
                  />
                ))}
              </AnimatePresence>
            </LayoutGroup>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
});

BloqueCocinero.displayName = 'BloqueCocinero';

function GrillaGuarnicionesMonitor({
  items = [],
  layoutColumnasGuarniciones,
  gapGridGuarniciones,
  zoomLista,
  aprovecharEspacioOn,
  presenceMode,
  isPortrait,
  esGridGuarniciones,
  configVisual,
  autoAcomodamientoOn,
  tick,
}) {
  return (
    <MonitorTarjetasGrid
      columns={layoutColumnasGuarniciones}
      gap={gapGridGuarniciones}
      zoom={zoomLista}
      aprovecharEspacio={aprovecharEspacioOn}
      presenceMode={presenceMode}
      masonryEnabled={!isPortrait}
      stackedStyle={{
        display: 'flex',
        flexDirection: 'column',
        gap: gapGridGuarniciones,
        padding: gapGridGuarniciones,
        alignItems: 'stretch',
        zoom: zoomLista,
      }}
    >
      {items.map((item) => (
        <CocineroPlatoCard
          key={item.grupoId || item.key}
          item={item}
          configVisual={configVisual}
          mostrarCocinero={false}
          modoTarjeta={esGridGuarniciones}
          autoAcomodamiento={autoAcomodamientoOn}
          tick={tick}
        />
      ))}
    </MonitorTarjetasGrid>
  );
}

export { DEFAULT_CONFIG, snapshotConfigPerfil };
export default CocinaMonitorLayout;