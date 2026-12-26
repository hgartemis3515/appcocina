// PLAN v5.5: 1. Refina botón toolbar (texto dinámico). 2. Handler auto-selección. 3. API+toast+sonido. 4. Sort prioritario en useEffect/socket. 5. Icono 🚀 rojo header. 6. Reset 'recoger'.
// PLAN REVERTIR v5.5: 1. Refina botón/menú. 2. Lista platos reversibles. 3. Handler plato granular. 4. Modal checkboxes. 5. Socket/UI update. 6. Toast confirm.
// VISTA PERSONALIZADA KDS: Filtrada por zonas/cocinero - Componente dedicado exclusivamente a Vista Personalizada
import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import axios from "axios";
import moment from "moment-timezone";
import { textoCronometroComanda, TEXTO_CRONOMETRO_CERO } from "../../utils/textoCronometroComanda";
import { motion, AnimatePresence } from "framer-motion";
import SearchBar from "../additionals/SearchBar";
import { 
  FaCog, 
  FaFilePdf, 
  FaSync, 
  FaTimes,
  FaCheckCircle,
  FaChevronRight,
  FaUndo,
  FaTrash,
  FaPause,
  FaUserFriends,
  FaExpand,
  FaCompress,
  FaSearch,
  FaArrowLeft,
  FaEye,
  FaFilter,
  FaShoppingBag,
  FaDesktop
} from "react-icons/fa";
import ConfigModal from "./ConfigModal";
import ReportsModal from "./ReportsModal";
import RevertirModal from "./RevertirModal";
import DejarPlatoModal from "./DejarPlatoModal";
import EliminarPlatoKdsModal from "./EliminarPlatoKdsModal";
import EliminarPlatoTablaModal from "./EliminarPlatoTablaModal";
import TomarCocineroModal from "./TomarCocineroModal";
import PlatoPreparacion from "./PlatoPreparacion";
import { ordenarComandasTablaKds } from "../../utils/ordenColaCocinero";
import PpaSidebar from "./PpaSidebar";
import ReservaSidebar from "./ReservaSidebar";
import KdsTopBar from "./KdsTopBar";
import HistorialModal from "./HistorialModal";
import useSocketCocina from "../../hooks/useSocketCocina";
import useProcesamiento from "../../hooks/useProcesamiento";
import useCambiarCocineroKds from "../../hooks/useCambiarCocineroKds";
import useBuscadorPlatos from "../../hooks/useBuscadorPlatos";
import useTablaAprobacion from "../../hooks/useTablaAprobacion";
import useReservasProgramadas from "../../hooks/useReservasProgramadas";
import { getApiUrl } from "../../config/apiConfig";
import { apiPut } from "../../config/apiClient";
import { imprimirTrasBajaPlato } from "../../utils/imprimirTicketCocinaKds";
import { useAuth } from "../../contexts/AuthContext";
import useConfiguracionCocina from "../../hooks/useConfiguracionCocina";
import { useConfig } from "../../contexts/ConfigContext";
import { estiloMozoNombreKds, resolverFondoNombreMozo, colorPerfilDeComanda, colorLetraDeComanda } from "../../utils/estiloMozoNombreKds";
import HeaderTarjetaComandaKds from "../common/HeaderTarjetaComandaKds";
import { CronometroAtrasoReservaKds } from "../common/BadgeReservaKds";
import EtiquetasTipoKds from "../common/EtiquetasTipoKds";
import useTiposPlatoReglas from "../../hooks/useTiposPlatoReglas";
import { etiquetasTipoPreparacionKds } from "../../utils/tipoPlatoReglasCocina";
import { resolverEstiloHeaderTarjetaComanda, paddingHeaderTarjetaKds, colorBarraSuperiorMozo } from "../../utils/estiloHeaderTarjetaKds";
import { varsScrollPlatosKds } from "../../utils/estiloCuadroPlatosKds";
import { numeroComandaVisible } from "../../utils/numeroComandaVisible";
import { comandaTienePlatoEnTarjetaKds } from "../../utils/sosTablaKds";
import { colorFondoConjuntoTarjetas } from "../../config/kdsConfigConstants";
import { 
  aplicarFiltrosAComandas, 
  debeMostrarComanda, 
  debeMostrarPlato,
  calcularEstadisticasFiltrado,
  esComandaReserva,
  clasesHeaderReservaKds,
  platoRetenidoFueraDeCocina,
  instanteInicioCocinaComanda
} from "../../utils/kdsFilters";
import { indicesPlatosMarcadosKds, comandaIdDesdePlatosMarcados, PERMISO_ELIMINAR_PLATOS_COCINA, PERMISO_ELIMINAR_COMANDAS_COCINA, haySeleccionEliminarPlatoKds, resolverAccionEliminarKds, resumenPlatosSeleccionadosKds, etiquetaBotonEliminarKds, clasesBotonEliminarKds, camuflarEliminarPlatoEpa, estiloBotonEliminarKds, textoBotonEliminarKds, resolverEliminarSeleccionKds, esEstadoSeleccionEliminarPlato, lotesEliminarKds } from "../../utils/kdsAnularPlatos";
import { contarPlatosReversiblesKds } from "../../utils/kdsRevertirPlatos";
import { obtenerNombrePlato, obtenerNombreDisplayCocina, resolverIndicePlato, platoCoincideId, nombreMesaKds, fusionarComandaPreservandoToma, aplicarTomaPlatoEnComandas, aplicarLiberacionPlatoEnComandas } from "../../utils/platoHelpers";
import { esEventoGuarnicion, aplicarEventoGuarnicion, expandirUnidadesTrabajo, esClaveGuarnicion, esTipoGuarnicionKds, agrupacionGuarnicionesOn, estadoAlertaGuarnicion, prioridadUnidad, tiempoInicioGrupo, unidadesParaVistaKds, unidadGuarnicionVisibleEnTablaKds } from "../../utils/guarnicionesKds";
import { CocineroInfo, ZoneChipsCompact, FilterStatusBadge } from "../common/ZoneSelector";
import { playKdsEventSound, playKdsNotificationSound, playKdsSoundForPlatoEstado } from "../../utils/kdsNotificationSounds";
import useAvisoReservasKds from "../../hooks/useAvisoReservasKds";
import { avisoReservasAToast } from "../../utils/avisoReservasKds";
import { siguienteEstadoToquePlato } from "../../utils/cicloToquePlatoKds";
import useDeseleccionPlatoKds from "../../hooks/useDeseleccionPlatoKds";
import {
  PERMISO_ENTREGAR_PLATO_ENTERO_KDS,
  botonEntregarPlatoEnteroHabilitado,
  recolectarSeleccionEntregarEntero,
  ejecutarEntregarPlatoEntero,
  partirEntregaEnteraPorOrden
} from "../../utils/entregarPlatoEnteroKds";
import { armarLineasEntregaPass, resultadosLoteAEntregaPass } from "../../utils/entregarPlatosPassLote";
import BotonEntregarPlatoEntero from "./BotonEntregarPlatoEntero";
import BotonPasarABackup from "./BotonPasarABackup";
import SelectorCantidadEntregaKds from "./SelectorCantidadEntregaKds";
import useCantidadEntregaKds from "../../hooks/useCantidadEntregaKds";
import { anexarCantidadEntrega } from "../../utils/cantidadEntregaKds";
import { recolectarSeleccionConSiguienteBackup } from "../../utils/pasarABackupKds";
import useAsignacionBackupKds from "../../hooks/useAsignacionBackupKds";

const ComandaStylePerso = ({ onGoToMenu, initialOptions }) => {
  // Hook de autenticación - el rol viene del contexto, no de localStorage
  // Configuración de cocinero, zonas para Vista Personalizada
  const {
    userRole,
    canPerformSensitiveActions,
    getToken,
    cocineroConfig,
    configLoading,
    configError,
    zonaActivaId,
    setZonaActiva,
    getZonasActivas,
    userName,
    userId,
    // TEMA 1: Funciones para actualizar configuración cuando llega evento Socket
    updateCocineroConfig,
    loadCocineroConfig,
    hasRegla,
    hasPermission
  } = useAuth();

  // Regla: solo mostrar la comanda más antigua al usar el buscador de platos
  const reglaSoloUltimaComandaBuscador = hasRegla('solo-ultima-comanda-buscador');
  const puedeOmitirOrden = userRole === 'admin' || hasPermission('ver-panel-gestion-mozos');

  // PLAN NOMBRE_PLATO_COCINA: flag de alias en tabla KDS (Vista Personalizada
  // respeta la misma configuración que la Vista General).
  const { permitirGuarnicionesSeparadas, deshabilitarAgrupacionGuarniciones, deshabilitarOrdenSecuencialGuarniciones, tiemposGuarnicion, primerToqueFinalizarAsignado, entregarPlatoEnteroAbsoluto, ocultarAnularEnTablasKds } = useConfiguracionCocina(getToken);
  const asignacionBackupSnapshot = useAsignacionBackupKds();
  const { config: kdsVistaConfig } = useConfig();
  const usarNombreCocinaEnTablaKds = kdsVistaConfig.usarNombreCocinaEnTablaKds !== false;
  const juntarGuarnicionesVisualKds = kdsVistaConfig.juntarGuarnicionesVisualKds !== false;
  const agrupacionOn = agrupacionGuarnicionesOn({ permitirGuarnicionesSeparadas, deshabilitarAgrupacionGuarniciones });
  
  const [comandas, setComandas] = useState([]);
  const [filteredComandas, setFilteredComandas] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [config, setConfig] = useState({
    alertYellowMinutes: 15,
    alertRedMinutes: 20,
    soundEnabled: true,
    autoPrint: false,
    nightMode: true,
    design: {
      fontSize: 15,
      cols: 5,
      rows: 1
    }
  });
  const [showConfig, setShowConfig] = useState(false);
  const [showReports, setShowReports] = useState(false);
  const [showRevertir, setShowRevertir] = useState(false);
  // F1: Historial de comandas (entregadas / parciales)
  const [showHistorial, setShowHistorial] = useState(false);
  const [ppaSidebarOpen, setPpaSidebarOpen] = useState(false);
  const [reservaSidebarOpen, setReservaSidebarOpen] = useState(false);
  // 🔥 NUEVO: Estado para modal de anular plato
  const [showAnularModal, setShowAnularModal] = useState(false);
  const [anularMotivo, setAnularMotivo] = useState('');
  const [anularObservaciones, setAnularObservaciones] = useState('');
  const [anularLoading, setAnularLoading] = useState(false);
  const [showEliminarPlatoModal, setShowEliminarPlatoModal] = useState(false);
  const [showEliminarTabla, setShowEliminarTabla] = useState(false);
  const [eliminarPlatoMotivo, setEliminarPlatoMotivo] = useState('');
  const [eliminarPlatoLoading, setEliminarPlatoLoading] = useState(false);
  // 🔥 NUEVO: Estado para modal de dejar plato (con motivo para auditoría)
  const [showDejarModal, setShowDejarModal] = useState(false);
  const [dejarMotivo, setDejarMotivo] = useState('');
  const [dejarLoading, setDejarLoading] = useState(false);
  const [platosPendientesDejar, setPlatosPendientesDejar] = useState([]);
  // v7.4.1: Estado para modal de dejar comanda (con motivo para auditoría)
  const [showDejarComandaModal, setShowDejarComandaModal] = useState(false);
  const [dejarComandaMotivo, setDejarComandaMotivo] = useState('');
  const [dejarComandaLoading, setDejarComandaLoading] = useState(false);
  const [comandaPendienteDejar, setComandaPendienteDejar] = useState(null);
  const [expandedComandas, setExpandedComandas] = useState(new Set());
  const [horaActual, setHoraActual] = useState(moment().tz("America/Lima"));
  const [fechaActual, setFechaActual] = useState(moment().tz("America/Lima"));
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);
  const [showSearch, setShowSearch] = useState(false);
  const [selectedOrders, setSelectedOrders] = useState(new Set());
  const [showEntregadoConfirm, setShowEntregadoConfirm] = useState(false);
  // Estados visuales de platos: 'normal' | 'procesando' | 'seleccionado' (local-only, persistente)
  const [platoStates, setPlatoStates] = useState(new Map()); // Map<`${comandaId}-${platoId}`, 'normal'|'procesando'|'seleccionado'>
  const cantidadEntrega = useCantidadEntregaKds(platoStates, comandas);
  // v7.4: Estados visuales de comandas para el ciclo de 3 estados (normal | dejar | finalizar)
  const [comandaStates, setComandaStates] = useState(new Map()); // Map<comandaId, 'normal'|'dejar'|'finalizar'>
  const [platosEliminados, setPlatosEliminados] = useState(new Map()); // Trackear platos eliminados: { comandaId: [{ platoId, nombre, cantidad, timestamp }] }
  // Estado para checkboxes de platos individuales: Map<`${comandaId}-${platoId}`, boolean>
  const [platosChecked, setPlatosChecked] = useState(new Map());
  const deseleccionPlato = useDeseleccionPlatoKds(setPlatoStates, setPlatosChecked, kdsVistaConfig.deseleccionPlatoSegundos);
  // Estado para tiempos formateados HH:MM:SS por comanda: Map<comandaId, string>
  const [tiemposComandas, setTiemposComandas] = useState(new Map());
  // Estado para prevenir double-submit en finalizar platos
  const [isFinalizandoPlatos, setIsFinalizandoPlatos] = useState(false);
  // Estado para trackear comandas que ya fueron auto-completadas (evitar loops)
  const [comandasAutoCompletadas, setComandasAutoCompletadas] = useState(new Set());
  // Estado para toast notifications simples
  const [toastMessage, setToastMessage] = useState(null);
  
  // ==================== ESTADOS PARA FILTRADO POR VISTAS ====================
  // Comandas originales sin filtrar (para poder cambiar entre vistas sin recargar)
  const [comandasOriginales, setComandasOriginales] = useState([]);
  // Estadísticas de filtrado para debugging/UI
  const [estadisticasFiltrado, setEstadisticasFiltrado] = useState(null);
  
  const previousComandasRef = useRef([]);
  const reconnectTimeoutRef = useRef(null);
  const lastSuccessTimeRef = useRef(Date.now());
  const newComandasRef = useRef(new Set());
  
  // Estado de conexión Socket.io
  const [socketConnectionStatus, setSocketConnectionStatus] = useState('desconectado');

  // ============================================================
  // SISTEMA MULTI-COCINERO v7.2: Hook de procesamiento
  // Permite tomar/liberar/finalizar platos con identificación de cocinero
  // ============================================================
  
  // Handler para cambios de procesamiento (cuando otro cocinero toma/libera plato)
  const handleProcesamientoChange = useCallback((data) => {
    console.log('[Procesamiento] Cambio recibido:', data.type);
    
    switch (data.type) {
      case 'PLATO_TOMADO': {
        // Actualizar comandas visibles y originales (filtro personalizado lee de originales)
        const patchTomado = (prev) => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          return {
            ...comanda,
            platos: comanda.platos.map(p => {
              const pId = p._id?.toString() || p.platoId?.toString();
              if (pId === data.platoId?.toString()) {
                return { ...p, procesandoPor: data.procesandoPor };
              }
              return p;
            })
          };
        });
        setComandas(patchTomado);
        setComandasOriginales(patchTomado);
        break;
      }
        
      case 'PLATO_LIBERADO': {
        const patchLiberado = (prev) => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          return {
            ...comanda,
            platos: comanda.platos.map(p => {
              const pId = p._id?.toString() || p.platoId?.toString();
              if (pId === data.platoId?.toString()) {
                return { ...p, procesandoPor: null };
              }
              return p;
            })
          };
        });
        setComandas(patchLiberado);
        setComandasOriginales(patchLiberado);
        break;
      }
        
      case 'PLATO_FINALIZADO':
        // El socket ya actualiza el estado del plato via plato-actualizado
        // Aqui solo necesitamos limpiar estados visuales locales
        const platoKey = `${data.comandaId}-${data.platoId}`;
        setPlatoStates(prev => {
          const nuevo = new Map(prev);
          nuevo.set(platoKey, 'normal');
          return nuevo;
        });
        setPlatosChecked(prev => {
          const nuevo = new Map(prev);
          nuevo.delete(platoKey);
          return nuevo;
        });
        break;
        
      case 'PLATO_OCUPADO':
        // Otro cocinero tomo el plato antes que nosotros
        setToastMessage({
          type: 'warning',
          message: `⚠️ Este plato ya fue tomado por ${data.procesandoPor?.alias || 'otro cocinero'}`,
          duration: 4000
        });
        // Actualizar estado con el cocinero real
        setComandas(prev => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          return {
            ...comanda,
            platos: comanda.platos.map(p => {
              const pId = p._id?.toString() || p.platoId?.toString();
              if (pId === data.platoId?.toString()) {
                return { ...p, procesandoPor: data.procesandoPor };
              }
              return p;
            })
          };
        }));
        break;
        
      case 'COMANDA_TOMADA':
        // Actualizar estado local de la comanda
        setComandas(prev => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          
          // Si viene la comanda completa con platos actualizados, merge (no reemplazar crudo)
          if (data.comanda && data.comanda.platos) {
            return { ...comanda, ...data.comanda, _id: String(comanda._id) };
          }
          
          // Si no, actualizar solo el procesandoPor del encabezado
          return {
            ...comanda,
            procesandoPor: data.procesandoPor
          };
        }));
        setComandasOriginales(prev => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          if (data.comanda && data.comanda.platos) {
            return { ...comanda, ...data.comanda, _id: String(comanda._id) };
          }
          return { ...comanda, procesandoPor: data.procesandoPor };
        }));
        
        // Siempre actualizar platoStates para cada plato con procesandoPor
        // Esto es CRÍTICO para que los platos se muestren en amarillo
        if (data.comanda && data.comanda.platos) {
          setPlatoStates(prev => {
            const nuevo = new Map(prev);
            data.comanda.platos.forEach((plato, index) => {
              if (plato.procesandoPor?.cocineroId) {
                // Usar el índice como clave (igual que en el renderizado)
                const key = `${data.comandaId}-${index}`;
                nuevo.set(key, 'procesando');
              }
            });
            return nuevo;
          });
        }
        break;
        
      case 'COMANDA_LIBERADA':
        // v7.4: Limpiar procesandoPor de la comanda y sus platos
        setComandas(prev => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          
          if (data.comanda) {
            return { ...comanda, ...data.comanda, _id: String(comanda._id), procesandoPor: null };
          }
          
          return {
            ...comanda,
            procesandoPor: null,
            platos: comanda.platos.map(p => ({
              ...p,
              procesandoPor: null
            }))
          };
        }));
        setComandasOriginales(prev => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          if (data.comanda) {
            return { ...comanda, ...data.comanda, _id: String(comanda._id), procesandoPor: null };
          }
          return {
            ...comanda,
            procesandoPor: null,
            platos: (comanda.platos || []).map(p => ({ ...p, procesandoPor: null }))
          };
        }));
        
        // Resetear estado visual de la comanda
        setComandaStates(prev => {
          const nuevo = new Map(prev);
          nuevo.delete(data.comandaId);
          return nuevo;
        });
        
        // Resetear estados visuales de los platos
        setPlatoStates(prev => {
          const nuevo = new Map(prev);
          const comanda = comandas.find(c => String(c._id) === String(data.comandaId));
          if (comanda && comanda.platos) {
            comanda.platos.forEach((plato, index) => {
              const key = `${data.comandaId}-${index}`;
              nuevo.delete(key);
            });
          }
          return nuevo;
        });
        break;
        
      case 'COMANDA_FINALIZADA':
        // v7.4: Actualizar comanda y todos sus platos a estado 'recoger'
        setComandas(prev => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          
          if (data.comanda) {
            return { ...comanda, ...data.comanda, _id: String(comanda._id) };
          }
          
          // Si no, actualizar manualmente
          return {
            ...comanda,
            procesandoPor: null,
            status: 'recoger',
            platos: comanda.platos.map(p => ({
              ...p,
              estado: 'recoger',
              procesandoPor: null
            }))
          };
        }));
        setComandasOriginales(prev => prev.map(comanda => {
          if (String(comanda._id) !== String(data.comandaId)) return comanda;
          if (data.comanda) {
            return { ...comanda, ...data.comanda, _id: String(comanda._id) };
          }
          return {
            ...comanda,
            procesandoPor: null,
            status: 'recoger',
            platos: (comanda.platos || []).map(p => ({
              ...p,
              estado: 'recoger',
              procesandoPor: null
            }))
          };
        }));
        
        // Resetear estado visual de la comanda
        setComandaStates(prev => {
          const nuevo = new Map(prev);
          nuevo.delete(data.comandaId);
          return nuevo;
        });
        
        // Resetear estados visuales de los platos
        setPlatoStates(prev => {
          const nuevo = new Map(prev);
          const comanda = comandas.find(c => String(c._id) === String(data.comandaId));
          if (comanda && comanda.platos) {
            comanda.platos.forEach((plato, index) => {
              const key = `${data.comandaId}-${index}`;
              nuevo.set(key, 'normal');
            });
          }
          return nuevo;
        });
        
        // Limpiar checks
        setPlatosChecked(prev => {
          const nuevo = new Map(prev);
          nuevo.forEach((_, key) => {
            if (key.startsWith(`${data.comandaId}-`)) {
              nuevo.delete(key);
            }
          });
          return nuevo;
        });
        break;
    }
  }, [comandas]);

  // Hook de procesamiento multi-cocinero
  const {
    loading: procesamientoLoading,
    error: procesamientoError,
    tomarPlato,
    liberarPlato,
    finalizarPlato: finalizarPlatoConCocinero,
    entregarPlato,
    tomarComanda,
    liberarComanda,
    finalizarComanda,
    liberarGuarnicion,
    tomarGuarnicion,
    finalizarGuarnicion,
    pasarPlatoABackup,
    pasarGuarnicionABackup
  } = useProcesamiento({
    getToken,
    showToast: (msg) => setToastMessage(msg),
    onProcesamientoChange: handleProcesamientoChange
  });

  const resetEstadoVisualPlatos = useCallback((lista) => {
    (lista || []).forEach(({ comandaId, platoIndex, compId, tipo }) => {
      const key = esTipoGuarnicionKds(tipo)
        ? `${comandaId}-${platoIndex}-g-${compId}`
        : `${comandaId}-${platoIndex}`;
      setPlatoStates((prev) => {
        const nuevo = new Map(prev);
        nuevo.set(key, 'normal');
        return nuevo;
      });
    });
  }, []);

  const cambiarCocineroKds = useCambiarCocineroKds({
    getToken,
    userId,
    userName,
    alias: cocineroConfig?.aliasCocinero,
    tomarPlato,
    tomarGuarnicion,
    showToast: setToastMessage,
    onDone: resetEstadoVisualPlatos
  });

  // Actualizar hora y fecha cada segundo
  useEffect(() => {
    const interval = setInterval(() => {
      const now = moment().tz("America/Lima");
      setHoraActual(now);
      setFechaActual(now);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Cargar configuración desde localStorage
  useEffect(() => {
    const savedConfig = localStorage.getItem('kdsConfig');
    if (savedConfig) {
      const parsed = JSON.parse(savedConfig);
      // Asegurar que design existe con valores por defecto
      if (!parsed.design) {
        parsed.design = { fontSize: 15, cols: 5, rows: 1 };
      }
      // F2 (v7.3): mergear con defaults locales para no perder campos nuevos
      // si la config guardada es de una versión anterior.
      setConfig(prev => ({ ...prev, ...parsed }));
    }
  }, []);

  // No pisar kdsConfig del ConfigContext: merge y omitir el primer render (defaults).
  const skipNextKdsSaveRef = useRef(true);
  useEffect(() => {
    if (skipNextKdsSaveRef.current) {
      skipNextKdsSaveRef.current = false;
      return;
    }
    try {
      const raw = localStorage.getItem('kdsConfig');
      const prev = raw ? JSON.parse(raw) : {};
      localStorage.setItem('kdsConfig', JSON.stringify({ ...prev, ...config }));
    } catch (e) {
      console.warn('⚠️ Error guardando configuración KDS:', e);
    }
  }, [config]);

  // Cargar estados de platos desde localStorage al montar
  useEffect(() => {
    try {
      const savedStates = localStorage.getItem('platoStates');
      if (savedStates) {
        const parsed = JSON.parse(savedStates);
        const statesMap = new Map(parsed);
        setPlatoStates(statesMap);
        console.log('✅ Estados de platos cargados desde localStorage:', statesMap.size);
      }
    } catch (error) {
      console.warn('⚠️ Error cargando estados de platos desde localStorage:', error);
    }
  }, []);

  // Persistir estados de platos en localStorage
  useEffect(() => {
    try {
      const statesArray = Array.from(platoStates.entries());
      localStorage.setItem('platoStates', JSON.stringify(statesArray));
    } catch (error) {
      console.warn('⚠️ Error guardando estados de platos en localStorage:', error);
    }
  }, [platoStates]);

  // Manejar opciones iniciales (por ejemplo, abrir configuración automáticamente)
  useEffect(() => {
    if (initialOptions?.openConfig) {
      setShowConfig(true);
    }
  }, [initialOptions]);

  // Función para regresar al menú (cierra todos los modales primero)
  const handleGoToMenu = useCallback(() => {
    // Cerrar todos los modales abiertos
    setShowConfig(false);
    setShowReports(false);
    setShowRevertir(false);
    setShowSearch(false);
    setShowAnularModal(false);
    setShowEliminarPlatoModal(false);
    setShowDejarModal(false);
    setShowHistorial(false);
    
    // Navegar al menú
    if (onGoToMenu) {
      onGoToMenu();
    }
  }, [onGoToMenu]);

  // ==================== FUNCIÓN CENTRAL DE FILTRADO (VISTA PERSONALIZADA) ====================
  /**
   * Filtra comandas según la configuración del cocinero y zonas asignadas
   * Este componente es exclusivamente Vista Personalizada
   */
  const filtrarComandasPersonalizadas = useCallback((comandasAFiltrar) => {
    // Validación defensiva: si no hay comandas, retornar vacío
    if (!comandasAFiltrar || !Array.isArray(comandasAFiltrar) || comandasAFiltrar.length === 0) {
      return [];
    }

    // Vista Personalizada: Aplicar filtros
    console.log('[VISTA PERSONALIZADA] Aplicando filtros de zonas/cocinero');
    
    // Si la configuración está cargando, esperar (no mostrar error aún)
    if (configLoading) {
      console.log('[VISTA PERSONALIZADA] Configuración cargando, esperando...');
      setEstadisticasFiltrado({
        comandasOriginales: comandasAFiltrar.length,
        comandasVisibles: comandasAFiltrar.length,
        comandasOcultas: 0,
        porcentajeVisible: 100,
        cargando: true
      });
      return comandasAFiltrar;
    }
    
    // Si no hay configuración cargada después de terminar la carga
    if (!cocineroConfig) {
      console.warn('[VISTA PERSONALIZADA] No hay cocineroConfig disponible');
      setEstadisticasFiltrado({
        comandasOriginales: comandasAFiltrar.length,
        comandasVisibles: comandasAFiltrar.length,
        comandasOcultas: 0,
        porcentajeVisible: 100,
        sinConfiguracion: true
      });
      return comandasAFiltrar;
    }

    // Normalizar zonasAsignadas a array
    const zonasAsignadas = Array.isArray(cocineroConfig.zonasAsignadas) 
      ? cocineroConfig.zonasAsignadas 
      : [];

    // Construir configuración extendida para filtros
    const configExtendida = {
      ...cocineroConfig,
      zonasAsignadas,
      zonaActivaId: zonaActivaId || null
    };

    // DEBUG: Mostrar configuración usada para filtrar
    console.log('[VISTA PERSONALIZADA] Config para filtros:', {
      tieneFiltrosPlatos: !!(cocineroConfig.filtrosPlatos && Object.keys(cocineroConfig.filtrosPlatos).length > 0),
      tieneFiltrosComandas: !!(cocineroConfig.filtrosComandas && Object.keys(cocineroConfig.filtrosComandas).length > 0),
      zonasAsignadasCount: zonasAsignadas.length,
      zonasAsignadas: zonasAsignadas.map(z => ({
        id: z._id || z.id,
        nombre: z.nombre,
        activo: z.activo,
        tieneFiltrosPlatos: !!(z.filtrosPlatos && Object.keys(z.filtrosPlatos).length > 0),
        categoriasPermitidas: z.filtrosPlatos?.categoriasPermitidas?.length || 0
      })),
      zonaActivaId
    });

    // Aplicar filtros usando kdsFilters
    try {
      const comandasFiltradas = aplicarFiltrosAComandas(comandasAFiltrar, configExtendida);

      // Calcular estadísticas
      const stats = calcularEstadisticasFiltrado(comandasAFiltrar, comandasFiltradas);
      setEstadisticasFiltrado({
        ...stats,
        zonaActivaId,
        zonasAsignadas: zonasAsignadas.length
      });

      console.log(`[VISTA PERSONALIZADA] Filtrado completado: ${stats.comandasVisibles}/${stats.comandasOriginales} comandas visibles (${stats.porcentajeVisible}%)`);

      return comandasFiltradas;
    } catch (error) {
      console.error('[VISTA PERSONALIZADA] Error al filtrar comandas:', error);
      // En caso de error, retornar las comandas sin filtrar
      return comandasAFiltrar;
    }
  }, [cocineroConfig, zonaActivaId, configLoading]);

  // Efecto para re-filtrar cuando cambian las dependencias
  // IMPORTANTE: Se re-ejecuta cuando cocineroConfig cambia (se cargó)
  useEffect(() => {
    if (comandasOriginales.length > 0) {
      const filtradas = filtrarComandasPersonalizadas(comandasOriginales);
      setComandas(filtradas);
    }
  }, [cocineroConfig, zonaActivaId, comandasOriginales, filtrarComandasPersonalizadas]);

  const obtenerComandas = useCallback(async () => {
    try {
      const fechaActual = moment().tz("America/Lima").format("YYYY-MM-DD");
      // 🚀 FASE A1: Usar endpoint optimizado para cocina
      const apiUrl = `${getApiUrl()}/cocina/${fechaActual}`;
      
      console.log('🔍 [FASE A1] Obteniendo comandas desde endpoint optimizado:', apiUrl);
      console.log('📅 Fecha buscada:', fechaActual);
      
      const startTime = Date.now();
      const response = await axios.get(apiUrl, { timeout: 5000 });
      const elapsedMs = Date.now() - startTime;
      
      // Log del tiempo de respuesta (el backend también lo envía en header)
      const serverTime = response.headers['x-response-time'];
      console.log(`✅ [FASE A1] Respuesta recibida en ${elapsedMs}ms (servidor: ${serverTime || 'N/A'})`);
      
      // VALIDACIÓN CRÍTICA: Filtrar comandas que tienen platos sin nombre cargado Y comandas eliminadas
      const comandasValidas = response.data.filter(c => {
        // ✅ FILTRAR COMANDAS ELIMINADAS (IsActive = false)
        if (c.IsActive === false || c.IsActive === null || c.eliminada === true) {
          console.warn(`⚠️ Comanda #${c.comandaNumber} filtrada: comanda eliminada (IsActive: ${c.IsActive})`);
          return false;
        }
        
        // Si no tiene platos, no es válida
        if (!c.platos || c.platos.length === 0) return false;
        
        // Verificar que TODOS los platos tengan nombre cargado completamente
        const todosPlatosConNombre = c.platos.every(plato => {
          // 🚀 FASE A1: Usar campos desnormalizados si están disponibles
          const nombre = plato.plato?.nombre || plato.nombre;
          return nombre && nombre.trim().length > 0;
        });
        
        if (!todosPlatosConNombre) {
          console.warn(`⚠️ Comanda #${c.comandaNumber} filtrada: tiene platos sin nombre cargado`);
          return false;
        }
        
        return true;
      });
      
      console.log('✅ Comandas recibidas:', response.data.length);
      console.log(`✅ Comandas válidas: ${comandasValidas.length}`);
      
      if (comandasValidas.length > 0) {
        console.log('📋 Primera comanda válida:', {
          _id: comandasValidas[0]._id,
          numero: comandasValidas[0].comandaNumber,
          status: comandasValidas[0].status,
          IsActive: comandasValidas[0].IsActive,
          platos: comandasValidas[0].platos?.length,
          createdAt: comandasValidas[0].createdAt,
          estadosPlatos: comandasValidas[0].platos?.map(p => ({
            estado: p.estado,
            nombre: p.plato?.nombre || p.nombre || 'Sin nombre'
          })) || []
        });
      }
      
      // Verificar si hay comandas sin platos o con platos sin nombre
      const comandasSinPlatos = response.data.filter(c => !c.platos || c.platos.length === 0);
      const comandasConPlatosSinNombre = response.data.length - comandasValidas.length - comandasSinPlatos.length;
      
      if (comandasSinPlatos.length > 0) {
        console.warn(`⚠️ ${comandasSinPlatos.length} comandas sin platos:`, comandasSinPlatos.map(c => c.comandaNumber));
      }
      if (comandasConPlatosSinNombre > 0) {
        console.warn(`⚠️ ${comandasConPlatosSinNombre} comandas con platos sin nombre (filtradas, esperando carga completa)`);
      }
      
      if (comandasValidas.length === 0 && response.data.length > 0) {
        console.warn('⚠️ No hay comandas válidas (todas tienen platos sin nombre o sin platos)');
      }
      
      // Detectar nuevas comandas para reproducir sonido y animación (solo de comandas válidas)
      if (previousComandasRef.current.length > 0) {
        const nuevasComandas = comandasValidas.filter(
          nueva => !previousComandasRef.current.some(
            anterior => anterior._id === nueva._id
          )
        );
        
        const nuevasIngresantes = nuevasComandas.filter(
          c => c.platos?.some(p => p.estado === "en_espera" || p.estado === "ingresante")
        );
        
        if (nuevasIngresantes.length > 0) {
          playKdsEventSound('nuevaComanda');
          // Marcar nuevas comandas para animación
          nuevasIngresantes.forEach(c => {
            newComandasRef.current.add(c._id);
            setTimeout(() => {
              newComandasRef.current.delete(c._id);
            }, 2000);
          });
        }
      }
      
      previousComandasRef.current = comandasValidas;
      
      // Vista Personalizada: guardar comandas originales y aplicar filtros de zonas
      setComandasOriginales(comandasValidas);
      
      // Aplicar filtros de configuración del cocinero
      const comandasFiltradas = filtrarComandasPersonalizadas(comandasValidas);
      
      setComandas(comandasFiltradas);
      lastSuccessTimeRef.current = Date.now();
      
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      
    } catch (error) {
      console.error("❌ Error al obtener las comandas:", error);
      
      // Manejar errores sin crash - mostrar notificación si es un error de API
      if (error.response) {
        const status = error.response.status;
        const message = error.response.data?.message || error.response.data?.error || 'Error desconocido';
        
        if (status === 409) {
          console.warn("⚠️ Conflicto detectado:", message);
          // No mostrar alerta agresiva, solo log
        } else if (status === 400) {
          console.warn("⚠️ Error de validación:", message);
        } else if (status >= 500) {
          console.error("❌ Error del servidor:", message);
        }
      } else if (error.request) {
        console.warn("⚠️ No se recibió respuesta del servidor");
      } else {
        console.error("❌ Error al configurar la petición:", error.message);
      }
      
      const timeSinceLastSuccess = Date.now() - lastSuccessTimeRef.current;
      if (timeSinceLastSuccess > 10000 && !reconnectTimeoutRef.current) {
        console.log("⚠️ Intentando reconectar...");
        reconnectTimeoutRef.current = setTimeout(() => {
          obtenerComandas();
          reconnectTimeoutRef.current = null;
        }, 2000);
      }
    }
  }, [config.soundEnabled]);

  // Callbacks para eventos Socket.io
  const handleNuevaComanda = useCallback((nuevaComanda) => {
    console.log('📥 Nueva comanda recibida vía Socket.io:', nuevaComanda?.comandaNumber);
    
    // Validación defensiva: verificar que la comanda es válida
    if (!nuevaComanda || typeof nuevaComanda !== 'object' || !nuevaComanda._id) {
      console.warn('⚠️ handleNuevaComanda recibió comanda inválida:', nuevaComanda);
      return;
    }

    const nuevaId = String(nuevaComanda._id);
    nuevaComanda = { ...nuevaComanda, _id: nuevaId };
    if (!nuevaComanda.areaNombre && nuevaComanda.mesas?.area?.nombre) {
      nuevaComanda.areaNombre = nuevaComanda.mesas.area.nombre;
    }
    
    // VALIDACIÓN: Verificar que todos los platos tengan nombre antes de agregar
    if (nuevaComanda.platos && Array.isArray(nuevaComanda.platos) && nuevaComanda.platos.length > 0) {
      const todosPlatosConNombre = nuevaComanda.platos.every(plato => {
        const platoObj = plato.plato || plato;
        const nombre = platoObj?.nombre || plato?.nombre;
        return nombre && typeof nombre === 'string' && nombre.trim().length > 0;
      });
      
      if (!todosPlatosConNombre) {
        console.warn(`⚠️ Comanda #${nuevaComanda.comandaNumber} recibida vía Socket.io pero tiene platos sin nombre. Esperando a que se carguen...`);
        // No agregar la comanda todavía, esperar a que llegue actualizada con los nombres
        return;
      }
    }
    
    // ==================== FILTRADO VISTA PERSONALIZADA ====================
    // Verificar si la comanda debe mostrarse según filtros de zonas
    if (cocineroConfig) {
      // Normalizar zonasAsignadas
      const zonasAsignadas = Array.isArray(cocineroConfig.zonasAsignadas) 
        ? cocineroConfig.zonasAsignadas 
        : [];
      
      // Pasar config completa (debeMostrarComanda espera { filtrosComandas })
      const debeMostrar = debeMostrarComanda(
        nuevaComanda,
        cocineroConfig,
        zonasAsignadas,
        zonaActivaId
      );
      
      if (!debeMostrar) {
        console.log(`[VISTA PERSONALIZADA] Nueva comanda #${nuevaComanda.comandaNumber} oculta por filtros`);
        // Actualizar referencia pero no mostrar en UI
        setComandasOriginales(prev => {
          const lista = Array.isArray(prev) ? prev : [];
          if (lista.some(c => c && String(c._id) === nuevaId)) {
            return lista.map(c => String(c._id) === nuevaId ? nuevaComanda : c);
          }
          return [...lista, nuevaComanda];
        });
        previousComandasRef.current = [...previousComandasRef.current, nuevaComanda];
        return;
      }
      
      // También filtrar los platos de la comanda si aplica
      if (Array.isArray(nuevaComanda.platos)) {
        const platosFiltrados = nuevaComanda.platos.filter(plato => {
          if (!plato || typeof plato !== 'object') return false;
          return debeMostrarPlato(
            plato,
            cocineroConfig,
            zonasAsignadas,
            zonaActivaId
          );
        });
        
        if (platosFiltrados.length === 0) {
          console.log(`[VISTA PERSONALIZADA] Nueva comanda #${nuevaComanda.comandaNumber} sin platos visibles después de filtrar`);
          setComandasOriginales(prev => {
            const lista = Array.isArray(prev) ? prev : [];
            if (lista.some(c => c && String(c._id) === nuevaId)) {
              return lista.map(c => String(c._id) === nuevaId ? nuevaComanda : c);
            }
            return [...lista, nuevaComanda];
          });
          previousComandasRef.current = [...previousComandasRef.current, nuevaComanda];
          return;
        }
        
        // Crear comanda con platos filtrados
        nuevaComanda = {
          ...nuevaComanda,
          platos: platosFiltrados,
          _platosOcultos: (nuevaComanda.platos?.length || 0) - platosFiltrados.length
        };
      }
    }
    
    playKdsEventSound('nuevaComanda');
    
    // Marcar para animación
    newComandasRef.current.add(nuevaId);
    setTimeout(() => {
      newComandasRef.current.delete(nuevaId);
    }, 2000);
    
    // Actualizar lista de comandas (agregar nueva o reemplazar si ya existe)
    setComandas(prev => {
      const lista = Array.isArray(prev) ? prev : [];
      const existe = lista.some(c => c && String(c._id) === nuevaId);
      if (existe) {
        return lista.map(c => String(c._id) === nuevaId ? fusionarComandaPreservandoToma(c, nuevaComanda) : c);
      }
      return [nuevaComanda, ...lista];
    });
    
    // Actualizar también comandasOriginales
    setComandasOriginales(prev => {
      const lista = Array.isArray(prev) ? prev : [];
      const existe = lista.some(c => c && String(c._id) === nuevaId);
      if (existe) {
        return lista.map(c => String(c._id) === nuevaId ? fusionarComandaPreservandoToma(c, nuevaComanda) : c);
      }
      return [nuevaComanda, ...lista];
    });
    
    // Actualizar referencia
    previousComandasRef.current = [...previousComandasRef.current, nuevaComanda];
  }, [config.soundEnabled, cocineroConfig, zonaActivaId]);

  const handleComandaActualizada = useCallback((data) => {
    // Validar que data existe
    if (!data) {
      console.warn('⚠️ handleComandaActualizada recibió data null/undefined');
      return;
    }

    // Eventos de comanda completa (tomar/dejar/finalizar) — sin platoId.
    // Antes caían en handlePlatoActualizado → !platoId → obtenerComandas() y se perdía la lista.
    if (data.tipo === 'COMANDA_TOMADA' || data.tipo === 'COMANDA_LIBERADA' || data.tipo === 'COMANDA_FINALIZADA') {
      const comandaId = data.comandaId || data.comanda?._id;
      if (!comandaId) return;
      const idStr = String(comandaId);

      const mergeLista = (prev) => {
        const lista = Array.isArray(prev) ? prev : [];
        return lista.map(comanda => {
          if (!comanda || String(comanda._id) !== idStr) return comanda;
          if (data.comanda && Array.isArray(data.comanda.platos)) {
            return { ...comanda, ...data.comanda, _id: idStr };
          }
          if (data.tipo === 'COMANDA_TOMADA') {
            return { ...comanda, procesandoPor: data.procesandoPor || data.comanda?.procesandoPor || comanda.procesandoPor };
          }
          if (data.tipo === 'COMANDA_LIBERADA') {
            return {
              ...comanda,
              procesandoPor: null,
              platos: (comanda.platos || []).map(p => ({ ...p, procesandoPor: null }))
            };
          }
          if (data.tipo === 'COMANDA_FINALIZADA') {
            return {
              ...comanda,
              ...(data.comanda || {}),
              _id: idStr,
              procesandoPor: null,
              status: data.comanda?.status || 'recoger',
              platos: (data.comanda?.platos || comanda.platos || []).map(p => ({
                ...p,
                estado: p.estado === 'recoger' || p.anulado || p.eliminado ? p.estado : 'recoger',
                procesandoPor: null
              }))
            };
          }
          return comanda;
        });
      };

      setComandas(mergeLista);
      setComandasOriginales(mergeLista);
      return;
    }

    // AUTO-TRIGGER: Detectar cuando comanda pasa a 'recoger' y mostrar feedback
    const comandaParaVerificar = data.comanda || data;
    if (comandaParaVerificar && comandaParaVerificar.status === 'recoger') {
      const comandaAnterior = comandas.find(c => c._id === comandaParaVerificar._id);
      if (comandaAnterior && comandaAnterior.status !== 'recoger') {
        // Comanda acaba de pasar a 'recoger' - mostrar toast y sonido
        setToastMessage({
          type: 'success',
          message: `✅ Comanda #${numeroComandaVisible(comandaParaVerificar) || ''} → Mozos recogerán`,
          duration: 4000
        });
        
        playKdsEventSound('finalizar');
        
        // Remover de auto-completadas para permitir re-procesamiento si es necesario
        setComandasAutoCompletadas(prev => {
          const nuevo = new Set(prev);
          nuevo.delete(comandaParaVerificar._id);
          return nuevo;
        });
      }
    }
    
    // ✅ MANEJAR ELIMINACIÓN DE COMANDA - Remover tarjeta en tiempo real
    if (data.eliminada === true || (data.comanda && (data.comanda.IsActive === false || data.comanda.eliminada === true))) {
      const comandaId = data.comandaId || data.comanda?._id || data._id;
      console.log('🗑️ Removiendo comanda eliminada de la lista:', comandaId);
      
      setComandas(prev => {
        const comandasFiltradas = prev.filter(c => {
          const cId = c._id?.toString ? c._id.toString() : c._id;
          const eliminarId = comandaId?.toString ? comandaId.toString() : comandaId;
          return cId !== eliminarId;
        });
        
        if (comandasFiltradas.length < prev.length) {
          console.log(`✅ Comanda ${comandaId} removida de la lista. Total: ${prev.length} → ${comandasFiltradas.length}`);
        }
        
        return comandasFiltradas;
      });
      
      // Actualizar referencia
      previousComandasRef.current = previousComandasRef.current.filter(c => {
        const cId = c._id?.toString ? c._id.toString() : c._id;
        const eliminarId = comandaId?.toString ? comandaId.toString() : comandaId;
        return cId !== eliminarId;
      });
      
      return; // No continuar con la actualización normal
    }
    
    // data puede ser la comanda directamente o un objeto con comanda y platosEliminados
    const comandaActualizada = data.comanda || data;
    const platosEliminadosData = data.platosEliminados || [];
    
    // Validar que comandaActualizada existe y tiene _id
    if (!comandaActualizada || !comandaActualizada._id) {
      console.warn('⚠️ Comanda actualizada no tiene _id válido:', data);
      return;
    }
    
    console.log('📥 Comanda actualizada vía Socket.io:', comandaActualizada.comandaNumber || comandaActualizada._id);
    console.log('📋 Datos recibidos:', {
      comandaId: comandaActualizada._id,
      platos: comandaActualizada.platos?.length || 0,
      status: comandaActualizada.status
    });
    
    // VALIDACIÓN: Verificar que todos los platos tengan nombre antes de actualizar
    if (comandaActualizada.platos && comandaActualizada.platos.length > 0) {
      const todosPlatosConNombre = comandaActualizada.platos.every(plato => {
        const platoObj = plato.plato || plato;
        const nombre = platoObj?.nombre || plato?.nombre;
        return nombre && nombre.trim().length > 0;
      });
      
      if (!todosPlatosConNombre) {
        console.warn(`⚠️ Comanda #${comandaActualizada.comandaNumber} actualizada pero tiene platos sin nombre. Esperando actualización completa...`);
        // No actualizar todavía, esperar a que llegue con los nombres completos
        return;
      }
    }

    const upsertComandaConToma = (prev) => {
      const lista = Array.isArray(prev) ? prev : [];
      const idActualizada = String(comandaActualizada._id);
      const index = lista.findIndex(c => c && String(c._id) === idActualizada);
      if (index !== -1) {
        const nuevas = [...lista];
        nuevas[index] = fusionarComandaPreservandoToma(lista[index], comandaActualizada);
        return nuevas;
      }
      if (comandaActualizada.platos && comandaActualizada.platos.length > 0) {
        return [comandaActualizada, ...lista];
      }
      return lista;
    };
    setComandasOriginales(upsertComandaConToma);
    
    // Detectar platos eliminados comparando la comanda anterior con la nueva
    setComandas(prev => {
      console.log('🔄 Actualizando comanda en estado. Total comandas antes:', prev.length);
      const idActualizada = String(comandaActualizada._id);
      const index = prev.findIndex(c => c && String(c._id) === idActualizada);
      if (index !== -1) {
        const comandaAnterior = prev[index];
        
        // Detectar platos que estaban antes pero ya no están
        const platosAnteriores = new Map();
        comandaAnterior.platos?.forEach((p, idx) => {
          const platoId = p.plato?._id || p.plato || p.platoId;
          const platoObj = p.plato || p;
          const nombre = platoObj?.nombre || p?.nombre;
          const cantidad = comandaAnterior.cantidades?.[idx] || 1;
          if (platoId) {
            platosAnteriores.set(platoId.toString(), { platoId, nombre, cantidad });
          }
        });
        
        const platosActuales = new Set();
        comandaActualizada.platos?.forEach(p => {
          const platoId = p.plato?._id || p.plato || p.platoId;
          if (platoId) {
            platosActuales.add(platoId.toString());
          }
        });
        
        // Encontrar platos eliminados
        // PRIORIDAD: Usar datos del historial si vienen (más confiables), sino usar comparación
        const eliminados = [];
        
        // Usar historialPlatos de la comanda actualizada si está disponible
        const historialPlatos = comandaActualizada.historialPlatos || [];
        
        if (historialPlatos.length > 0) {
          // Usar historialPlatos del backend (más confiables, tienen nombres correctos y mozo)
          historialPlatos.forEach(h => {
            if (h.estado === 'eliminado') {
              // Obtener nombre del mozo
              let nombreMozo = 'Mozo';
              if (h.usuario) {
                if (typeof h.usuario === 'object' && h.usuario.name) {
                  nombreMozo = h.usuario.name;
                } else if (typeof h.usuario === 'object' && h.usuario.nombre) {
                  nombreMozo = h.usuario.nombre;
                } else if (h.nombreMozo) {
                  nombreMozo = h.nombreMozo;
                }
              }
              
              eliminados.push({
                platoId: h.platoId,
                nombre: h.nombreOriginal || 'Plato eliminado',
                cantidad: (Number(h.cantidadOriginal) > Number(h.cantidadFinal) && h.cantidadFinal != null) ? (Number(h.cantidadOriginal) - Number(h.cantidadFinal)) : (h.cantidadEliminada || h.cantidadOriginal || 1),
                timestamp: h.timestamp || new Date().toISOString(),
                nombreMozo: nombreMozo,
                motivo: h.motivo || 'Eliminado'
              });
            }
          });
        } else if (platosEliminadosData && platosEliminadosData.length > 0) {
          // Usar datos del historial del backend (más confiables, tienen nombres correctos)
          platosEliminadosData.forEach(h => {
            if (h.estado === 'eliminado') {
              eliminados.push({
                platoId: h.platoId,
                nombre: h.nombreOriginal || 'Plato eliminado',
                cantidad: (Number(h.cantidadOriginal) > Number(h.cantidadFinal) && h.cantidadFinal != null) ? (Number(h.cantidadOriginal) - Number(h.cantidadFinal)) : (h.cantidadEliminada || h.cantidadOriginal || 1),
                timestamp: h.timestamp || new Date().toISOString(),
                nombreMozo: h.usuario?.name || h.usuario?.nombre || h.nombreMozo || 'Mozo',
                motivo: h.motivo || 'Eliminado'
              });
            }
          });
        } else {
          // Si no vienen del historial, usar comparación local
          platosAnteriores.forEach((info, platoId) => {
            if (!platosActuales.has(platoId)) {
              eliminados.push({
                platoId: info.platoId,
                nombre: info.nombre || 'Plato eliminado',
                cantidad: info.cantidad,
                timestamp: new Date().toISOString()
              });
            }
          });
        }
        
        // Guardar platos eliminados en el estado
        if (eliminados.length > 0) {
          setPlatosEliminados(prevEliminados => {
            const nuevo = new Map(prevEliminados);
            const comandaId = comandaActualizada._id;
            const eliminadosActuales = nuevo.get(comandaId) || [];
            // Agregar nuevos eliminados sin duplicar por platoId
            eliminados.forEach(eliminado => {
              // Verificar si ya existe un plato eliminado con el mismo platoId
              const existe = eliminadosActuales.some(e => {
                // Comparar por platoId (puede ser número o string)
                const mismoPlatoId = e.platoId?.toString() === eliminado.platoId?.toString();
                // Si tienen el mismo platoId, es un duplicado
                return mismoPlatoId;
              });
              
              if (!existe) {
                eliminadosActuales.push(eliminado);
              } else {
                console.log(`⚠️ Plato eliminado duplicado ignorado: ${eliminado.nombre} (ID: ${eliminado.platoId})`);
              }
            });
            
            nuevo.set(comandaId, eliminadosActuales);
            console.log(`🗑️ Platos eliminados en comanda #${comandaActualizada.comandaNumber}:`, eliminadosActuales.length, 'únicos');
            return nuevo;
          });
        }
        
        const nuevas = [...prev];
        // Crear una nueva referencia completa del objeto para forzar re-render
        // Esto asegura que React detecte el cambio y re-renderice
        nuevas[index] = fusionarComandaPreservandoToma(
          comandaAnterior,
          JSON.parse(JSON.stringify(comandaActualizada))
        );
        console.log('✅ Comanda actualizada en estado. Nueva versión:', {
          _id: nuevas[index]._id,
          comandaNumber: nuevas[index].comandaNumber,
          platos: nuevas[index].platos?.length || 0,
          status: nuevas[index].status,
          platosDetalle: nuevas[index].platos?.map(p => ({
            nombre: p.plato?.nombre || p.nombre,
            estado: p.estado
          }))
        });
        return nuevas;
      } else {
        // Si la comanda no existe en el estado anterior, agregarla si tiene platos válidos
        if (comandaActualizada.platos && comandaActualizada.platos.length > 0) {
          const todasPlatosConNombre = comandaActualizada.platos.every(plato => {
            const platoObj = plato.plato || plato;
            const nombre = platoObj?.nombre || plato?.nombre;
            return nombre && nombre.trim().length > 0;
          });
          
          if (todasPlatosConNombre) {
            return [comandaActualizada, ...prev];
          }
        }
      }
      // Si no existe y no se puede agregar, refrescar todas las comandas
      obtenerComandas();
      return prev;
    });
    
    // Forzar actualización del filtro después de actualizar comandas
    // El useEffect de filteredComandas se ejecutará automáticamente cuando cambie 'comandas'
    // También forzar un pequeño delay para asegurar que React procese el cambio
    // (Delay silencioso, sin logs innecesarios)
  }, [obtenerComandas]);

  // FASE 3: Actualización granular de plato (solo actualiza 1 plato, no toda la comanda)
  const handlePlatoActualizado = useCallback((data) => {
    console.log('📥 FASE3: Plato actualizado granular vía Socket.io:', {
      comandaId: data.comandaId,
      platoId: data.platoId,
      nuevoEstado: data.nuevoEstado,
      estadoAnterior: data.estadoAnterior,
      plato: data.plato,
      comanda: data.comanda,
      tipo: data.tipo
    });

    // COMANDA_* sin platoId: no disparar obtenerComandas (rompe la lista KDS)
    if (data.tipo === 'COMANDA_TOMADA' || data.tipo === 'COMANDA_LIBERADA' || data.tipo === 'COMANDA_FINALIZADA') {
      return;
    }

    if (esEventoGuarnicion(data)) {
      setComandas(prev => aplicarEventoGuarnicion(prev, data));
      return;
    }

    if (data.tipo === 'PLATO_TOMADO' && data.procesandoPor) {
      const patchTomado = (prev) => aplicarTomaPlatoEnComandas(prev, data.comandaId, data.platoId, data.procesandoPor);
      setComandas(patchTomado);
      setComandasOriginales(patchTomado);
      return;
    }
    if (data.tipo === 'PLATO_LIBERADO') {
      const patchLiberado = (prev) => aplicarLiberacionPlatoEnComandas(prev, data.comandaId, data.platoId);
      setComandas(patchLiberado);
      setComandasOriginales(patchLiberado);
      return;
    }
    
    // 🔥 AUDITORÍA: Detectar si el plato fue eliminado
    const platoEliminado = data.plato?.eliminado === true || data.eliminado === true;
    
    // Si el plato fue eliminado, actualizar historial de platos eliminados
    if (platoEliminado && data.comanda?.historialPlatos) {
      const historialEliminado = data.comanda.historialPlatos.filter(h => 
        h.estado === 'eliminado' && 
        (h.platoId?.toString() === data.platoId?.toString() || 
         h.plato?.toString() === data.platoId?.toString())
      );
      
      if (historialEliminado.length > 0) {
        const ultimoEliminado = historialEliminado[historialEliminado.length - 1];
        setPlatosEliminados(prevEliminados => {
          const nuevo = new Map(prevEliminados);
          const comandaId = data.comandaId;
          const eliminadosActuales = nuevo.get(comandaId) || [];
          
          // Verificar si ya existe
          const existe = eliminadosActuales.some(e => 
            e.platoId?.toString() === data.platoId?.toString()
          );
          
          if (!existe) {
            eliminadosActuales.push({
              platoId: data.platoId,
              nombre: ultimoEliminado.nombreOriginal || data.plato?.nombre || 'Plato eliminado',
              cantidad: (Number(ultimoEliminado.cantidadOriginal) > Number(ultimoEliminado.cantidadFinal) && ultimoEliminado.cantidadFinal != null) ? (Number(ultimoEliminado.cantidadOriginal) - Number(ultimoEliminado.cantidadFinal)) : (ultimoEliminado.cantidadEliminada || ultimoEliminado.cantidadOriginal || 1),
              timestamp: ultimoEliminado.timestamp || new Date(),
              nombreMozo: ultimoEliminado.usuario?.name || ultimoEliminado.usuario?.nombre || ultimoEliminado.nombreMozo || 'Mozo',
              motivo: ultimoEliminado.motivo || 'Eliminado'
            });
            nuevo.set(comandaId, eliminadosActuales);
            console.log(`🗑️ Plato eliminado detectado: ${data.platoId} por ${ultimoEliminado.usuario?.name || 'Mozo'}`);
          }
          
          return nuevo;
        });
      }
    }
    
    // Validar datos mínimos requeridos
    if (!data.comandaId || !data.platoId) {
      // No hacer obtenerComandas(): reemplaza toda la lista y borra pendientes
      // de días anteriores si la query/estado no las trae de forma consistente.
      console.warn('⚠️ FASE3: plato-actualizado incompleto — se ignora (sin refresh total)', {
        comandaId: data.comandaId,
        platoId: data.platoId,
        tipo: data.tipo
      });
      return;
    }
    
    // Si no hay nuevoEstado pero el plato fue eliminado, refrescar comanda completa
    if (!data.nuevoEstado && platoEliminado) {
      console.log('🔄 Plato eliminado detectado, refrescando comanda completa para obtener historial');
      obtenerComandas();
      return;
    }
    
    // FASE 3: Actualización GRANULAR - Solo actualizar el plato específico
    setComandas(prev => {
      const comandaIndex = prev.findIndex(c => {
        const cId = c._id?.toString ? c._id.toString() : c._id;
        const dataComandaId = data.comandaId?.toString ? data.comandaId.toString() : data.comandaId;
        return cId === dataComandaId;
      });
      
      if (comandaIndex === -1) {
        console.warn('⚠️ FASE3: Comanda no encontrada para actualizar plato, refrescando todas las comandas');
        // Si no encontramos la comanda, refrescar todas (fallback)
        setTimeout(() => obtenerComandas(), 100);
        return prev;
      }
      
      const comanda = prev[comandaIndex];
      const platoIdStr = data.platoId?.toString ? data.platoId.toString() : data.platoId;
      
      // Buscar el plato en la comanda
      const platoIndex = comanda.platos?.findIndex(p => platoCoincideId(p, platoIdStr));
      
      if (platoIndex === -1 || !comanda.platos) {
        console.warn('⚠️ FASE3: Plato no encontrado en comanda, refrescando comanda completa');
        // Si no encontramos el plato, refrescar solo esta comanda (fallback)
        setTimeout(() => obtenerComandas(), 100);
        return prev;
      }
      
      // FASE 3: Actualizar SOLO el estado del plato específico (inmutable)
      const nuevasComandas = [...prev];
      const nuevaComanda = { ...comanda };
      const nuevosPlatos = [...nuevaComanda.platos];
      const platoActualizado = { ...nuevosPlatos[platoIndex] };
      
      // 🔥 AUDITORÍA: Si el plato fue eliminado, marcar como eliminado
      if (platoEliminado) {
        platoActualizado.eliminado = true;
        if (data.plato?.eliminadoPor) {
          platoActualizado.eliminadoPor = data.plato.eliminadoPor;
        }
        if (data.plato?.eliminadoAt) {
          platoActualizado.eliminadoAt = data.plato.eliminadoAt;
        }
        if (data.plato?.eliminadoRazon) {
          platoActualizado.eliminadoRazon = data.plato.eliminadoRazon;
        }
      }
      
      // Actualizar estado del plato (si existe)
      if (data.nuevoEstado) {
        platoActualizado.estado = data.nuevoEstado;
        if (data.nuevoEstado === 'recoger' || data.nuevoEstado === 'salio' || data.nuevoEstado === 'entregado') {
          platoActualizado.procesandoPor = null;
        }
      }
      
      // Si el plato fue eliminado, también actualizar historialPlatos de la comanda
      if (platoEliminado && data.comanda?.historialPlatos) {
        nuevaComanda.historialPlatos = data.comanda.historialPlatos;
      }
      
      // Actualizar timestamp si existe
      if (!platoActualizado.tiempos) {
        platoActualizado.tiempos = {};
      }
      platoActualizado.tiempos[data.nuevoEstado] = data.timestamp || new Date();
      
      nuevosPlatos[platoIndex] = platoActualizado;
      nuevaComanda.platos = nuevosPlatos;
      nuevasComandas[comandaIndex] = nuevaComanda;
      
      playKdsSoundForPlatoEstado(data.nuevoEstado);
      
      // FIX: revertir multi-plato similar - Encontrar el índice del plato usando el subdocumento _id
      // El Socket envía platoId = subdocumento._id, pero platoStates usa platoIndex como key
      const platoIndexEncontrado = comanda.platos?.findIndex(p => 
        p._id?.toString() === data.platoId?.toString()
      );
      
      // Si encontramos el índice, usarlo; si no, intentar buscar por otros IDs como fallback
      const platoIndexParaKey = platoIndexEncontrado >= 0 ? platoIndexEncontrado : platoIndex;
      
      // Resetear estado visual local cuando Socket actualiza plato (backend cambió estado)
      // FIX: Usar el índice del plato para el key, no el platoId
      const platoKey = `${data.comandaId}-${platoIndexParaKey}`;
      if (data.nuevoEstado === "recoger" || data.nuevoEstado === "salio" || data.nuevoEstado === "entregado" || data.nuevoEstado === "en_espera") {
        deseleccionPlato.cancelar(platoKey);
      }
      setPlatoStates(prev => {
        const nuevo = new Map(prev);
        if (data.nuevoEstado === "recoger" || data.nuevoEstado === "salio" || data.nuevoEstado === "entregado") {
          nuevo.delete(platoKey);
        }
        if (data.nuevoEstado === "en_espera") {
          nuevo.set(platoKey, 'normal');
        }
        return nuevo;
      });
      
      // Limpiar checkbox antiguo si existe (compatibilidad)
      setPlatosChecked(prev => {
        const nuevo = new Map(prev);
        nuevo.delete(platoKey);
        return nuevo;
      });
      
      console.log(`✅ FASE3: Plato ${data.platoId} actualizado a "${data.nuevoEstado}" en comanda ${data.comandaId} (sin recargar comanda completa)`);
      
      // Resetear estado visual local cuando Socket actualiza plato (ya está en reset arriba)
      // No necesita código adicional aquí, ya se resetea arriba
      
      return nuevasComandas;
    });
  }, [config.soundEnabled, obtenerComandas, deseleccionPlato]);

  // TEMA 1: Handler para cuando se actualiza la configuración del cocinero vía Socket
  // Se ejecuta cuando el admin cambia zonas, filtros o preferencias KDS
  const handleConfigCocineroActualizada = useCallback(async (data) => {
    console.log('[ComandaStylePerso] Configuración de cocinero actualizada vía Socket:', data);
    
    // Si viene con refresh=true, recargar configuración completa del servidor
    if (data.refresh) {
      console.log('[ComandaStylePerso] Recargando configuración completa desde servidor...');
      if (loadCocineroConfig) {
        await loadCocineroConfig();
      }
      return;
    }
    
    // Si vienen cambios específicos, actualizar el estado
    if (data.cambios && updateCocineroConfig) {
      console.log('[ComandaStylePerso] Aplicando cambios de configuración:', data.cambios);
      updateCocineroConfig(data.cambios);
    }
    
    // Mostrar notificación al usuario
    setToastMessage({
      type: 'info',
      message: '⚙️ Tu configuración KDS ha sido actualizada',
      duration: 4000
    });
  }, [updateCocineroConfig, loadCocineroConfig, config.soundEnabled]);

  // Handler: plato del menú actualizado desde el admin (platos.html).
  // Actualiza datos del plato (nombre, codigo, precio, categoria) en todas
  // las comandas en memoria que lo referencian, sin recargar todo.
  const handlePlatoMenuActualizado = useCallback((platoActualizado) => {
    console.log('[ComandastylePerso] Plato del menú actualizado:', platoActualizado?._id || platoActualizado?.id);
    if (!platoActualizado || (!platoActualizado._id && platoActualizado.id == null)) return;

    const platoOid = String(platoActualizado._id || '');
    const platoNumId = platoActualizado.id != null ? Number(platoActualizado.id) : null;

    setComandas(prev => {
      let cambios = false;
      const nuevas = prev.map(comanda => {
        if (!comanda.platos) return comanda;
        const platosActualizados = comanda.platos.map(item => {
          const ref = item.plato;
          const matchOid = ref && ref._id && String(ref._id) === platoOid;
          const matchNum = ref && platoNumId != null && ref.id != null && Number(ref.id) === platoNumId;
          if (matchOid || matchNum) {
            cambios = true;
            return {
              ...item,
              plato: {
                ...ref,
                ...platoActualizado,
                _id: ref?._id || platoActualizado._id
              }
            };
          }
          return item;
        });
        return cambios ? { ...comanda, platos: platosActualizados } : comanda;
      });
      return cambios ? nuevas : prev;
    });
  }, []);

  // Hook Socket.io - REEMPLAZA EL POLLING
  // Se pasa el token para autenticación del handshake
  // TEMA 1: Se pasa el cocineroId para unirse a la room personal y recibir actualizaciones de config
  const { socket: cocinaSocket, connected, connectionStatus, authError: socketAuthError } = useSocketCocina({
    onNuevaComanda: handleNuevaComanda,
    onComandaActualizada: handleComandaActualizada,
    onPlatoActualizado: handlePlatoActualizado,
    onPlatoMenuActualizado: handlePlatoMenuActualizado,
    onConfigCocineroActualizada: handleConfigCocineroActualizada, // TEMA 1: Handler para actualizaciones de config
    obtenerComandas: obtenerComandas,
    token: getToken(), // Token JWT para autenticación
    cocineroId: cocineroConfig?.cocineroId || null // TEMA 1: Room personal para actualizaciones de config
  });

  // Badge PPA en barra superior (misma fuente que la bandeja; reutiliza socket KDS)
  const { cantidadPendientes: ppaCount } = useTablaAprobacion({ socket: cocinaSocket });
  const { reservas: reservasProgramadas } = useReservasProgramadas(cocinaSocket);
  const reservadasCount = reservasProgramadas?.length || 0;
  useAvisoReservasKds(reservasProgramadas, (lista) => {
    setToastMessage(avisoReservasAToast(lista));
    playKdsNotificationSound({ force: true });
  });

  // Actualizar estado de conexión
  useEffect(() => {
    setSocketConnectionStatus(connectionStatus);
  }, [connectionStatus]);

  // Obtener comandas iniciales al montar (SOLO UNA VEZ)
  // El polling ha sido ELIMINADO - ahora se usa Socket.io para actualizaciones en tiempo real
  useEffect(() => {
    obtenerComandas();
    
    // Cleanup solo para timeouts
    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, []); // Solo ejecutar una vez al montar

  // ============================================================
  // v7.4: Inicializar estados visuales cuando se cargan las comandas
  // Esto es CRÍTICO para que al recargar la página se restauren los estados
  // de las comandas que ya están siendo procesadas por un cocinero
  // ============================================================
  useEffect(() => {
    if (comandas.length === 0) return;
    
    const miUsuarioId = userId?.toString();
    
    // 🔥 FIX: Solo inicializar platoStates para platos tomados POR MI
    // Platos tomados por otros cocineros NO se agregan para evitar conflictos
    // cuando el usuario quiere seleccionar otros platos libres
    setPlatoStates(prev => {
      const nuevo = new Map(prev);
      let cambios = false;
      
      comandas.forEach(comanda => {
        if (comanda.platos) {
          comanda.platos.forEach((plato, index) => {
            if (plato.procesandoPor?.cocineroId) {
              // Solo agregar si fue tomado por el usuario actual
              const esMio = plato.procesandoPor.cocineroId.toString() === miUsuarioId;
              if (esMio) {
                const key = `${comanda._id}-${index}`;
                if (!nuevo.has(key)) {
                  nuevo.set(key, 'procesando');
                  cambios = true;
                }
              }
            }
          });
        }
      });
      
      return cambios ? nuevo : prev;
    });
    
    // NOTA: NO inicializamos comandaStates automáticamente.
    // Las comandas tomadas por el usuario quedan sin estado visual hasta que
    // el usuario haga click en la tarjeta para activar el ciclo de 2 estados.
  }, [comandas, userId]);

  // Filtrar comandas por término de búsqueda - Usar useBuscadorPlatos para filtrado mejorado
  // El hook filtra a nivel de plato y solo muestra comandas con coincidencias
  const {
    comandasFiltradas: comandasConPlatosFiltrados,
    totalPlatosEncontrados,
    totalComandasEncontradas,
    hayFiltroActivo,
    sugerencias,
    getPlatosVisibles
  } = useBuscadorPlatos(comandas, searchTerm, { soloUltimaComanda: reglaSoloUltimaComandaBuscador });

  // 🔥 BÚSQUEDA: Cuando se activa el filtro, volver a la página 0 para que la
  // comanda más antigua (regla solo-ultima-comanda-buscador) sea visible aun si
  // el usuario estaba en una página distinta.
  useEffect(() => {
    if (hayFiltroActivo) {
      setCurrentPage(0);
    }
  }, [hayFiltroActivo]);

  // Filtrar comandas visibles en KDS: mantener tarjeta mientras haya platos
  // pendientes en cocina (en_espera/recoger). Ocultar solo cuando todos salieron del pass.
  // 
  // IMPORTANTE: Cuando hay búsqueda activa, filtrar desde comandasConPlatosFiltrados (ya filtradas por búsqueda)
  // Cuando no hay búsqueda, filtrar desde comandas directamente
  const comandasBase = hayFiltroActivo ? comandasConPlatosFiltrados : comandas;
  
  const enEspera = comandasBase.filter(c => {
    // Si hay búsqueda activa, mostrar la comanda si coincide algún plato con el
    // término, sin importar el estado del resto de platos. Esto permite ver la
    // comanda más antigua con el plato buscado (regla solo-ultima-comanda-buscador)
    // incluso cuando sus demás platos ya están terminados.
    if (hayFiltroActivo) {
      const platosFiltrados = c.platosFiltrados || [];
      if (platosFiltrados.length === 0) return false;
      // Validación de integridad: platos filtrados deben tener nombre cargado
      // (usar helper compartido para consistencia con el hook)
      const algunoSinNombre = platosFiltrados.some(plato => obtenerNombrePlato(plato).length === 0);
      return !algunoSinNombre;
    }

    // Modo normal (sin búsqueda): validar visibilidad con todos los platos
    if (!c.platos || c.platos.length === 0) return false;

    const platosActivos = c.platos.filter(p => p.eliminado !== true && p.anulado !== true);
    if (platosActivos.length === 0) return false;

    // Solo si hay un plato que la tarjeta pinta (pedido, en_espera, recoger).
    // Entregado/salió no se pintan. Pendiente de cobro tampoco: si eso es lo único
    // que queda, la tarjeta salía vacía (caso grupo 2098).
    if (!comandaTienePlatoEnTarjetaKds(c)) return false;

    // SALIO: Mantener tarjeta mientras haya platos en cocina (en_espera o recoger/PREPARADOS).
    // La visibilidad final la define el filtro por plato.
    // PLAN_PLANTILLA_COMANDAS v2: NO ocultar por status 'pagado' — tras aprobación de cocina,
    // la comanda tiene status 'pagado' pero los platos acaban de pasar a preparar.

    // VALIDACIÓN CRÍTICA: Solo mostrar comandas donde TODOS los platos tengan nombre cargado
    const todosPlatosConNombre = c.platos.every(plato => {
      const platoObj = plato.plato || plato;
      const nombre = platoObj?.nombre || plato?.nombre;
      return nombre && nombre.trim().length > 0;
    });

    if (!todosPlatosConNombre) {
      console.warn(`⚠️ Comanda #${c.comandaNumber} oculta: tiene platos sin nombre cargado`);
      return false;
    }

    return true;
  });

  // Comandas visibles en KDS (en_espera + recoger con platos pendientes de salir del pass)
  const recoger = [];

  // Debug logs
  useEffect(() => {
    if (comandas.length > 0) {
      console.log('📊 Estadísticas de comandas:');
      console.log(`  - Total recibidas: ${comandas.length}`);
      console.log(`  - Filtradas: ${filteredComandas.length}`);
      console.log(`  - En espera (mostradas): ${enEspera.length}`);
      console.log(`  - Recoger (ocultas): ${filteredComandas.filter(c => {
        if (!c.platos || c.platos.length === 0) return false;
        return c.platos.some(p => p.estado === "recoger");
      }).length}`);
      
      if (filteredComandas.length > 0 && enEspera.length === 0 && recoger.length === 0) {
        console.warn('⚠️ Hay comandas filtradas pero ninguna coincide con los estados esperados');
        console.log('📋 Ejemplo de comanda filtrada:', {
          numero: filteredComandas[0].comandaNumber,
          status: filteredComandas[0].status,
          platos: filteredComandas[0].platos?.map(p => ({
            estado: p.estado,
            nombre: p.plato?.nombre || p.nombre
          }))
        });
      }
    }
  }, [comandas, filteredComandas, enEspera.length, recoger.length]);

  // ========== FUNCIÓN HELPER: Obtener nombre de mesa con soporte para mesas juntadas ==========
  // Si la mesa tiene nombreCombinado (ej: "M5,6,7"), lo usa.
  // Si no, usa el formato tradicional "M{nummesa}".
  const obtenerNombreMesa = (mesa, comanda) => nombreMesaKds(comanda, mesa);

  // Calcular tiempo transcurrido (mantener para compatibilidad)
  const calcularTiempoTranscurrido = (comanda) => {
    if (!instanteInicioCocinaComanda(comanda)) return { minutos: 0, texto: "0min", horas: 0, minutosRestantes: 0, segundos: 0 };
    
    const ahora = moment().tz("America/Lima");
    const creacion = moment(instanteInicioCocinaComanda(comanda)).tz("America/Lima");
    const diffSegundos = ahora.diff(creacion, "seconds");
    const diffMinutos = Math.floor(diffSegundos / 60);
    
    return {
      minutos: diffMinutos,
      horas: Math.floor(diffSegundos / 3600),
      minutosRestantes: Math.floor((diffSegundos % 3600) / 60),
      segundos: diffSegundos % 60,
      texto: diffMinutos < 60 ? `${diffMinutos}min` : `${Math.floor(diffMinutos / 60)}h ${diffMinutos % 60}min`
    };
  };

  // Actualizar tiempos formateados HH:MM:SS cada segundo
  useEffect(() => {
    const interval = setInterval(() => {
      setTiemposComandas(prev => {
        const nuevo = new Map(prev);
        comandas.forEach(comanda => {
          const inicio = instanteInicioCocinaComanda(comanda);
          if (!inicio) {
            nuevo.set(comanda._id, TEXTO_CRONOMETRO_CERO);
            return;
          }
          const ahora = moment().tz("America/Lima");
          const creacion = moment(inicio).tz("America/Lima");
          nuevo.set(comanda._id, textoCronometroComanda(ahora.diff(creacion, "seconds")));
        });
        return nuevo;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [comandas]);

  // Obtener color de alerta por tiempo (SICAR)
  const getColorAlerta = (minutos) => {
    if (minutos < config.alertYellowMinutes) {
      return "bg-white text-gray-900"; // Normal
    } else if (minutos < config.alertRedMinutes) {
      return "bg-yellow-400 text-gray-900"; // Alerta amarilla
    } else {
      return "bg-red-500 text-white animate-pulse"; // Urgente rojo (parpadea)
    }
  };

  // Toggle expandir comanda
  const toggleExpandir = (comandaId) => {
    setExpandedComandas(prev => {
      const nuevo = new Set(prev);
      if (nuevo.has(comandaId)) {
        nuevo.delete(comandaId);
      } else {
        nuevo.add(comandaId);
      }
      return nuevo;
    });
  };

  // Avanzar estado de comanda completa
  const avanzarEstadoComanda = async (comandaId, estadoActual) => {
    try {
      let nuevoEstado;
      
      if (estadoActual === "en_espera" || estadoActual === "ingresante") {
        // EN ESPERA → RECOGER: Cambiar todos los platos en_espera directamente a recoger
        const comanda = comandas.find(c => c._id === comandaId);
        if (comanda) {
          for (const plato of comanda.platos) {
            if (plato.estado === "en_espera" || plato.estado === "ingresante") {
              try {
                // 🔥 CORREGIDO: Usar plato._id (subdocumento único) para distinguir platos duplicados
                await axios.put(
                  `${getApiUrl()}/${comandaId}/plato/${plato._id || plato.plato?._id}/estado`,
                  { nuevoEstado: "recoger" }
                );
              } catch (error) {
                console.error(`Error actualizando plato ${plato._id || plato.plato?._id}:`, error);
                // Continuar con los demás platos aunque uno falle
              }
            }
          }
        }
      }
      // REGLA COCINA: No se maneja 'entregado' aquí (exclusivo de mozos)
      // Si estadoActual === "recoger", la comanda ya está lista para que mozos la recojan
      // No hacer cambios adicionales desde cocina
      
      obtenerComandas();
    } catch (error) {
      console.error("Error al avanzar estado:", error);
      // Mostrar notificación de error sin crash
      if (error.response) {
        const message = error.response.data?.message || error.response.data?.error || 'Error al actualizar el estado';
        console.warn("⚠️ Error del servidor:", message);
      } else {
        console.warn("⚠️ Error de conexión al actualizar estado");
      }
    }
  };

  // Marcar plato como sin stock
  const marcarSinStock = async (comandaId, platoId) => {
    try {
      const comanda = comandas.find(c => c._id === comandaId);
      if (!comanda) {
        console.warn("⚠️ Comanda no encontrada");
        return;
      }
      
      // Encontrar el índice del plato en la lista original
      const platoIndex = comanda.platos.findIndex(
        p => (p.plato?._id || p._id) === platoId
      );
      
      if (platoIndex === -1) {
        console.warn("⚠️ Plato no encontrado en la comanda");
        return;
      }
      
      const updatedComanda = { ...comanda };
      updatedComanda.platos.splice(platoIndex, 1);
      updatedComanda.cantidades.splice(platoIndex, 1);
      
      if (updatedComanda.platos.length === 0) {
        await axios.delete(`${getApiUrl()}/${comandaId}`);
      } else {
        await axios.put(
          `${getApiUrl()}/${comandaId}`,
          updatedComanda
        );
      }
      
      obtenerComandas();
    } catch (error) {
      console.error("Error al marcar sin stock:", error);
      // Mostrar notificación de error sin crash
      if (error.response) {
        const message = error.response.data?.message || error.response.data?.error || 'Error al eliminar el plato';
        console.warn("⚠️ Error del servidor:", message);
      } else {
        console.warn("⚠️ Error de conexión al eliminar plato");
      }
    }
  };

  // Calcular total de comanda
  const calcularTotal = (comanda) => {
    return comanda.platos?.reduce((sum, p, idx) => {
      const precio = parseFloat(p.plato?.precio || 0);
      const cantidad = parseInt(comanda.cantidades?.[idx] || 1);
      return sum + (precio * cantidad);
    }, 0) || 0;
  };

  // Contadores (solo en_espera - ya no mostramos recoger)
  const totalComandas = enEspera.length;

  // PARRAFO 4 - REORDEN: Sort — reservas primero (siempre), luego prioridadOrden, luego createdAt
  const todasComandas = ordenarComandasTablaKds(enEspera);

  // Paginación: basada en configuración de diseño (cols * rows)
  const COMANDAS_POR_PAGINA = (config.design?.cols || 5) * (config.design?.rows || 1);
  const totalPages = Math.ceil(todasComandas.length / COMANDAS_POR_PAGINA);
  const comandasPagina = todasComandas.slice(
    currentPage * COMANDAS_POR_PAGINA,
    (currentPage + 1) * COMANDAS_POR_PAGINA
  );

  // Toggle selección de comanda - Solo permite UNA comanda seleccionada a la vez
  // v7.4.3: Si seleccionas una comanda distinta, se desmarca la anterior
  const toggleSelectOrder = (comandaId) => {
    setSelectedOrders(prev => {
      // Si ya está seleccionada, deseleccionar
      if (prev.has(comandaId)) {
        return new Set();
      }
      // Si no está seleccionada, reemplazar cualquier selección anterior con esta
      return new Set([comandaId]);
    });
  };

  // Toggle checkbox de plato individual - Ciclo de 3 estados según contexto
  // v7.2: Ciclo diferente según si el plato está tomado por el cocinero actual
  // - Plato sin tomar: Normal → Procesando (amarillo) → Seleccionado (verde) → Normal
  // - Plato tomado por mí: Amarillo → Seleccionado (verde) → Dejar (rojo) → Amarillo
  // - Plato tomado por otro: NO se puede interactuar (ignorar click)
  const togglePlatoCheck = useCallback((comandaId, platoIndex, opts) => {
    if (opts && opts.tipo === 'guarnicion') {
      if (!opts.compId) return;
      const key = `${comandaId}-${platoIndex}-g-${opts.compId}`;
      const comanda = comandas.find(c => c._id === comandaId);
      const plato = comanda?.platos?.[platoIndex];
      const comps = plato?.complementosSeleccionados || [];
      const comp = String(opts.compId || '').startsWith('idx:')
        ? comps[parseInt(opts.compId.slice(4), 10)]
        : comps.find(c => c._id && String(c._id) === String(opts.compId));
      if (!comp || comp.estadoCocina === 'recoger') return;
      const tomadoPorOtro = comp.procesandoPor?.cocineroId
        && comp.procesandoPor.cocineroId.toString() !== userId?.toString();
      const permitirAjeno = userRole === 'admin'
        || hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA)
        || hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA)
        || entregarPlatoEnteroAbsoluto !== false;
      if (tomadoPorOtro && !permitirAjeno) return;
      setPlatoStates(prev => {
        const nuevo = new Map(prev);
        const estadoActual = nuevo.get(key) || 'normal';
        const tomado = permitirAjeno
          ? (comp.procesandoPor?.cocineroId != null)
          : (comp.procesandoPor?.cocineroId?.toString() === userId?.toString());
        const nuevoEstado = siguienteEstadoToquePlato(estadoActual, {
          tomado,
          primerToqueFinalizar: primerToqueFinalizarAsignado
        });
        nuevo.set(key, nuevoEstado);
        if (esEstadoSeleccionEliminarPlato(nuevoEstado, comp)) deseleccionPlato.programar(key);
        else deseleccionPlato.cancelar(key);
        return nuevo;
      });
      return;
    }
    const key = `${comandaId}-${platoIndex}`;
    const miUsuarioId = userId?.toString();
    
    // Buscar el plato para verificar si está tomado por mí o por otro
    const comanda = comandas.find(c => c._id === comandaId);
    const plato = comanda?.platos?.[platoIndex];
    
    // SALIO: Rama para platos en PREPARADOS (recoger). Clic individual selecciona
    // el plato para confirmar su salida del pass (recoger → salio).
    // Ciclo simple: normal ↔ entregando (rojo). No usa platosChecked.
    if (plato?.estado === 'recoger') {
      setPlatoStates(prev => {
        const nuevo = new Map(prev);
        const estadoActual = nuevo.get(key) || 'normal';
        const siguiente = estadoActual === 'entregando' ? 'normal' : 'entregando';
        nuevo.set(key, siguiente);
        if (siguiente === 'entregando') deseleccionPlato.programar(key);
        else deseleccionPlato.cancelar(key);
        return nuevo;
      });
      return;
    }
    
    // 🔥 FIX: Si el plato está tomado por OTRO cocinero, ignorar el click
    const tomadoPorOtro = plato?.procesandoPor?.cocineroId && 
                          plato.procesandoPor.cocineroId.toString() !== miUsuarioId;
    const permitirAjeno = userRole === 'admin'
      || hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA)
      || hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA)
      || entregarPlatoEnteroAbsoluto !== false;
    if (tomadoPorOtro && !permitirAjeno) {
      console.log(`[togglePlatoCheck] Plato ${platoIndex} tomado por otro cocinero, ignorando click`);
      return;
    }
    
    const tomadoPorMi = plato?.procesandoPor?.cocineroId?.toString() === miUsuarioId;
    const platoParaToque = permitirAjeno
      ? (plato?.procesandoPor?.cocineroId != null)
      : tomadoPorMi;
    
    setPlatoStates(prev => {
      const nuevo = new Map(prev);
      const estadoActual = nuevo.get(key) || 'normal';
      
      let nuevoEstado;
      if (platoParaToque) {
        nuevoEstado = siguienteEstadoToquePlato(estadoActual, {
          tomado: true,
          primerToqueFinalizar: primerToqueFinalizarAsignado
        });
      } else {
        nuevoEstado = siguienteEstadoToquePlato(estadoActual, { tomado: false });
      }
      
      nuevo.set(key, nuevoEstado);

      if (esEstadoSeleccionEliminarPlato(nuevoEstado, plato)) deseleccionPlato.programar(key);
      else deseleccionPlato.cancelar(key);
      
      // SYNC: Sincronizar platoStates 'seleccionado' → platosChecked true (para batch)
      if (nuevoEstado === 'seleccionado') {
        setPlatosChecked(prev => {
          const nuevoChecks = new Map(prev);
          nuevoChecks.set(key, true);
          return nuevoChecks;
        });
      } else {
        // Reset check cuando no está seleccionado
        setPlatosChecked(prev => {
          const nuevoChecks = new Map(prev);
          nuevoChecks.delete(key);
          return nuevoChecks;
        });
      }
      
      return nuevo;
    });
  }, [comandas, userId, userRole, hasPermission, primerToqueFinalizarAsignado, entregarPlatoEnteroAbsoluto, deseleccionPlato]);

  // Obtener total de platos marcados
  const getTotalPlatosMarcados = useCallback(() => {
    let total = 0;
    platosChecked.forEach((checked) => {
      if (checked) total++;
    });
    return total;
  }, [platosChecked]);

  // Verificar si una comanda tiene todos los platos listos (solo "recoger" - cocina nunca maneja "entregado")
  const comandaTieneTodosPlatosListos = useCallback((comandaId) => {
    const comanda = comandas.find(c => c._id === comandaId);
    if (!comanda || !comanda.platos || comanda.platos.length === 0) return false;
    
    // Filtrar solo platos no eliminados
    const platosActivos = comanda.platos.filter(p => !p.eliminado);
    if (platosActivos.length === 0) return false;
    
    // REGLA COCINA: Solo considerar 'recoger', nunca 'entregado' (exclusivo de mozos)
    return platosActivos.every(plato => {
      const estado = plato.estado;
      return estado === "recoger";
    });
  }, [comandas]);

  // Contar platos listos (solo "recoger" - cocina nunca maneja "entregado") vs total por comanda
  const getPlatosListosCount = useCallback((comandaId) => {
    const comanda = comandas.find(c => c._id === comandaId);
    if (!comanda || !comanda.platos || comanda.platos.length === 0) return { listos: 0, total: 0 };
    
    const platosActivos = comanda.platos.filter(p => !p.eliminado);
    // REGLA COCINA: Solo contar 'recoger', nunca 'entregado' (exclusivo de mozos)
    const listos = platosActivos.filter(p => {
      const estado = p.estado;
      return estado === "recoger";
    }).length;
    
    return { listos, total: platosActivos.length };
  }, [comandas]);

  // Verificar si las comandas seleccionadas tienen todos los platos listos
  const comandasSeleccionadasTienenTodosPlatosListos = useCallback(() => {
    if (selectedOrders.size === 0) return false;
    
    const comandasSeleccionadas = Array.from(selectedOrders).map(id => 
      comandas.find(c => c._id === id)
    ).filter(Boolean);
    
    if (comandasSeleccionadas.length === 0) return false;
    
    // Todas las comandas seleccionadas deben tener todos los platos listos
    return comandasSeleccionadas.every(comanda => comandaTieneTodosPlatosListos(comanda._id));
  }, [selectedOrders, comandas, comandaTieneTodosPlatosListos]);

  // AUTO-TRIGGER: Monitorear cuando todos los platos están en 'recoger' y auto-cambiar comanda.status
  useEffect(() => {
    const verificarYAutoCompletar = async () => {
      // Iterar sobre todas las comandas visibles
      for (const comanda of comandas) {
        // Solo procesar comandas en 'en_espera' que no hayan sido auto-completadas
        if (comanda.status !== 'en_espera' && comanda.status !== 'ingresante') continue;
        if (comandasAutoCompletadas.has(comanda._id)) continue;
        
        // Verificar si todos los platos están en 'recoger'
        const platosActivos = (comanda.platos || []).filter(p => !p.eliminado);
        if (platosActivos.length === 0) continue;
        
        const todosRecoger = platosActivos.every(p => {
          const estado = p.estado || 'en_espera';
          return estado === 'recoger';
        });
        
        if (todosRecoger) {
          // Chequeo adicional: Si ya está en 'recoger', skip (idempotente)
          if (comanda.status === 'recoger') {
            // Ya completada, marcar como procesada para evitar futuros intentos
            setComandasAutoCompletadas(prev => new Set(prev).add(comanda._id));
            return; // Early return, no hacer PUT redundante
          }
          
          // Auto-completar: cambiar comanda.status a 'recoger'
          try {
            const apiUrl = getApiUrl();
            await axios.put(`${apiUrl}/${comanda._id}/status`, { nuevoStatus: "recoger" });
            
            // Marcar como auto-completada para evitar loops
            setComandasAutoCompletadas(prev => new Set(prev).add(comanda._id));
            
            // Toast notification
            setToastMessage({
              type: 'success',
              message: `✅ Comanda #${numeroComandaVisible(comanda)} lista para recoger`,
              duration: 3000
            });
            
            playKdsEventSound('finalizar');
          } catch (error) {
            // Manejar error idempotente silenciosamente (ya está en 'recoger')
            const errorMessage = error.response?.data?.message || error.response?.data?.error || error.message || '';
            if (errorMessage.includes('Transición inválida') && errorMessage.includes('recoger')) {
              // Error idempotente: comanda ya está en 'recoger', marcar como procesada silenciosamente
              setComandasAutoCompletadas(prev => new Set(prev).add(comanda._id));
              return; // Silencioso, no mostrar error
            }
            
            // Otros errores: mostrar toast de error
            console.error(`❌ AUTO-TRIGGER: Error al auto-completar comanda #${numeroComandaVisible(comanda)}:`, error);
            setToastMessage({
              type: 'error',
              message: `⚠️ Error al completar comanda #${numeroComandaVisible(comanda)}`,
              duration: 3000
            });
          }
        }
      }
    };
    
    // Ejecutar verificación después de un pequeño delay para evitar ejecuciones excesivas
    const timeoutId = setTimeout(() => {
      verificarYAutoCompletar();
    }, 500);
    
    return () => clearTimeout(timeoutId);
  }, [comandas, comandasAutoCompletadas, config.soundEnabled]);

  // Limpiar comandas auto-completadas cuando cambian (para permitir re-procesamiento si es necesario)
  useEffect(() => {
    // Si una comanda ya no está en 'en_espera', removerla del set de auto-completadas
    setComandasAutoCompletadas(prev => {
      const nuevo = new Set();
      prev.forEach(comandaId => {
        const comanda = comandas.find(c => c._id === comandaId);
        if (comanda && (comanda.status === 'en_espera' || comanda.status === 'ingresante')) {
          nuevo.add(comandaId);
        }
      });
      return nuevo;
    });
  }, [comandas]);

  // Auto-ocultar toast después de duración
  useEffect(() => {
    if (toastMessage) {
      const timeoutId = setTimeout(() => {
        setToastMessage(null);
      }, toastMessage.duration || 3000);
      return () => clearTimeout(timeoutId);
    }
  }, [toastMessage]);

  // ============================================================
  // SISTEMA MULTI-COCINERO v7.2: Funciones auxiliares
  // ============================================================

  /**
   * Obtiene información detallada de los platos seleccionados
   * Considera estados visuales y procesandoPor
   */
  const obtenerPlatosSeleccionadosInfo = useCallback(() => {
    const platosInfo = [];
    const miUsuarioId = userId?.toString();
    const qtyLinea = (comanda, platoIndex, plato) => {
      const n = Number(comanda?.cantidades?.[platoIndex]);
      if (Number.isFinite(n) && n > 0) return Math.floor(n);
      const p = Number(plato?.cantidad);
      if (Number.isFinite(p) && p > 0) return Math.floor(p);
      return 1;
    };
    
    // Recorrer platoStates para encontrar platos con interacción
    platoStates.forEach((estadoVisual, key) => {
      if (estadoVisual !== 'procesando' && estadoVisual !== 'seleccionado' && estadoVisual !== 'dejar' && estadoVisual !== 'entregando') return;

      if (esClaveGuarnicion(key)) {
        const parts = key.split('-g-');
        if (parts.length !== 2) return;
        const base = parts[0];
        const compId = parts[1];
        const lastDash = base.lastIndexOf('-');
        if (lastDash === -1) return;
        const comandaId = base.substring(0, lastDash);
        const platoIndex = parseInt(base.substring(lastDash + 1), 10);
        if (isNaN(platoIndex)) return;
        const comanda = comandas.find(c => String(c._id) === String(comandaId));
        if (!comanda) return;
        const plato = comanda.platos?.[platoIndex];
        if (!plato) return;
        const comp = (plato.complementosSeleccionados || []).find(c => c._id && String(c._id) === String(compId));
        if (!comp) return;
        const platoId = plato._id?.toString() || plato.plato?._id?.toString() || plato.platoId?.toString();
        if (!platoId) return;
        platosInfo.push({
          comandaId, platoId, platoIndex, plato, comp, compId,
          tipo: 'guarnicion',
          cantidad: 1,
          nombre: (() => {
            const base = Array.isArray(comp.opcion) ? comp.opcion.join(', ') : (comp.opcion || 'Guarnición');
            const v = String(comp.variacion || '').trim();
            return v ? `${base} ${v}` : (base || 'Guarnición');
          })(),
          procesandoPor: comp.procesandoPor,
          estadoBackend: comp.estadoCocina || 'pedido',
          estadoVisual
        });
        return;
      }
      
      // Parsear key: formato es ${comandaId}-${platoIndex}
      const lastDashIndex = key.lastIndexOf('-');
      if (lastDashIndex === -1) return;
      
      const comandaId = key.substring(0, lastDashIndex);
      const platoIndexStr = key.substring(lastDashIndex + 1);
      const platoIndex = parseInt(platoIndexStr, 10);
      
      if (isNaN(platoIndex)) return;
      
      const comanda = comandas.find(c => String(c._id) === String(comandaId));
      if (!comanda) return;
      
      const plato = comanda.platos?.[platoIndex];
      if (!plato) return;
      
      const platoId = plato._id?.toString() || plato.platoId?.toString();
      
      // SALIO: Platos en 'recoger' marcados como 'entregando' (salida del pass)
      if (plato.estado === 'recoger' && estadoVisual === 'entregando') {
        platosInfo.push({
          comandaId,
          platoId,
          platoIndex,
          plato,
          cantidad: qtyLinea(comanda, platoIndex, plato),
          nombre: plato.plato?.nombre || plato.nombre || 'Plato',
          procesandoPor: plato.procesandoPor,
          estadoBackend: 'recoger',
          estadoVisual
        });
        return;
      }
      
      // Solo incluir si está pendiente de preparacion
      if (plato.estado === "en_espera" || plato.estado === "ingresante" || plato.estado === "pedido") {
        platosInfo.push({
          comandaId,
          platoId,
          platoIndex,
          plato,
          cantidad: qtyLinea(comanda, platoIndex, plato),
          nombre: plato.plato?.nombre || plato.nombre || 'Plato',
          procesandoPor: plato.procesandoPor,
          estadoVisual // 'procesando' | 'seleccionado' | 'dejar'
        });
      }
    });
    
    return platosInfo;
  }, [comandas, platoStates, userId]);

  /**
   * Determina que accion debe mostrar el boton principal de la barra inferior
   * REGLAS v7.2:
   * - Si algun plato esta tomado por otro cocinero -> SIN_ACCION con mensaje
   * - Si tengo platos en estado 'dejar' (rojo) -> CAMBIAR_PLATO (reasignar cocinero)
   * - Si tengo platos en estado 'seleccionado' (verde) y tomados por mi -> FINALIZAR_PLATO
   * - Si tengo platos en amarillo sin tomar -> TOMAR_PLATO
   * - Mixto (algunos tomados por mi, algunos sin tomar) -> TOMAR_PLATO para los restantes
   * 
   * @returns {{modo: string, platos: Array, mensaje: string, subMensaje: string}}
   */
  const determinarAccionBoton = useCallback(() => {
    const platosSeleccionados = obtenerPlatosSeleccionadosInfo();
    
    if (platosSeleccionados.length === 0) {
      return { 
        modo: 'SIN_ACCION', 
        platos: [], 
        mensaje: 'Selecciona platos',
        subMensaje: ''
      };
    }
    
    const miUsuarioId = userId?.toString();
    if (!miUsuarioId) {
      return { 
        modo: 'SIN_ACCION', 
        platos: [], 
        mensaje: 'Sin usuario',
        subMensaje: 'Recarga la pagina'
      };
    }
    
    // Analizar estados de procesamiento y visual
    const analisis = platosSeleccionados.map(p => {
      const procesandoPor = p.procesandoPor;
      const tomadoPorMi = procesandoPor?.cocineroId?.toString() === miUsuarioId;
      const tomadoPorOtro = procesandoPor?.cocineroId && !tomadoPorMi;
      const sinTomar = !procesandoPor?.cocineroId;
      const quiereDejar = p.estadoVisual === 'dejar';
      const quiereFinalizar = p.estadoVisual === 'seleccionado';
      
      return { 
        ...p, 
        tomadoPorMi, 
        tomadoPorOtro, 
        sinTomar,
        quiereDejar,
        quiereFinalizar,
        nombreCocinero: procesandoPor?.alias || procesandoPor?.nombre || 'otro'
      };
    });
    
    // CASO 0 (SALIO): Platos en 'recoger' marcados para entregar del pass -> ENTREGAR_PLATO
    // Máxima prioridad: confirmar salida de cocina (recoger → salio)
    const platosAEntregar = platosSeleccionados.filter(p => 
      p.estadoBackend === 'recoger' && p.estadoVisual === 'entregando'
    );
    if (platosAEntregar.length > 0) {
      return {
        modo: 'ENTREGAR_PLATO',
        platos: platosAEntregar,
        mensaje: `Entregar ${platosAEntregar.length} Plato${platosAEntregar.length > 1 ? 's' : ''}`,
        subMensaje: 'Confirmar salida de cocina'
      };
    }
    
    // CASO 1: Algun plato tomado por otro cocinero -> BLOQUEAR
    const platosAjenos = analisis.filter(p => p.tomadoPorOtro);
    if (platosAjenos.length > 0) {
      const nombres = [...new Set(platosAjenos.map(p => p.nombreCocinero))].join(', ');
      return {
        modo: 'SIN_ACCION',
        platos: [],
        mensaje: 'Plato ocupado',
        subMensaje: `Tomado por: ${nombres}`
      };
    }
    
    // CASO 2: Platos en estado 'dejar' (rojo) -> CAMBIAR_PLATO
    const platosADejar = analisis.filter(p => p.quiereDejar && p.tomadoPorMi);
    if (platosADejar.length > 0) {
      return {
        modo: 'CAMBIAR_PLATO',
        platos: platosADejar,
        mensaje: platosADejar.length === 1 ? 'CAMBIAR PLATO' : `CAMBIAR ${platosADejar.length} PLATOS`,
        subMensaje: 'Asignar a otro cocinero'
      };
    }
    
    // CASO 3: Platos en estado 'seleccionado' (verde) tomados por mi -> FINALIZAR
    const platosAFinalizar = analisis.filter(p => p.quiereFinalizar && p.tomadoPorMi);
    if (platosAFinalizar.length > 0) {
      return {
        modo: 'FINALIZAR_PLATO',
        platos: platosAFinalizar,
        mensaje: `Finalizar ${platosAFinalizar.length} Plato${platosAFinalizar.length > 1 ? 's' : ''}`,
        subMensaje: 'Marcar como listos para recoger'
      };
    }
    
    // CASO 4: Platos sin tomar -> TOMAR
    const platosSinTomar = analisis.filter(p => p.sinTomar);
    if (platosSinTomar.length > 0) {
      return {
        modo: 'TOMAR_PLATO',
        platos: platosSinTomar,
        mensaje: `Tomar ${platosSinTomar.length} Plato${platosSinTomar.length > 1 ? 's' : ''}`,
        subMensaje: 'Asignarte la preparacion'
      };
    }
    
    return { 
      modo: 'SIN_ACCION', 
      platos: [], 
      mensaje: 'Sin accion disponible',
      subMensaje: ''
    };
  }, [userId, obtenerPlatosSeleccionadosInfo]);

  /**
   * Handler para TOMAR platos seleccionados
   * Marca los platos como "en preparacion" por el cocinero actual
   */
  const handleTomarPlatos = useCallback(async (platos) => {
    if (!platos || platos.length === 0) return;
    
    setIsFinalizandoPlatos(true);
    console.log(`[TomarPlatos] Tomando ${platos.length} plato(s)...`);
    
    try {
      const platosPrincipales = platos.filter(p => !esTipoGuarnicionKds(p.tipo));
      const guarniciones = platos.filter(p => esTipoGuarnicionKds(p.tipo));
      const resultados = await Promise.allSettled([
        ...platosPrincipales.map(({ comandaId, platoId }) => tomarPlato(comandaId, platoId, userId)),
        ...guarniciones.map(({ comandaId, platoId, compId }) => tomarGuarnicion(comandaId, platoId, compId, userId))
      ]);
      
      const exitosos = resultados.filter(r => 
        r.status === 'fulfilled' && r.value?.success
      ).length;
      const fallidos = resultados.length - exitosos;
      
      if (exitosos > 0) {
        setToastMessage({
          type: 'success',
          message: `👨‍🍳 Tomaste ${exitosos} plato${exitosos > 1 ? 's' : ''} para preparar`,
          duration: 3000
        });
      }
      
      if (fallidos > 0) {
        console.warn(`[TomarPlatos] ${fallidos} plato(s) fallaron`);
      }
      
    } catch (error) {
      console.error('[TomarPlatos] Error:', error);
      setToastMessage({
        type: 'error',
        message: '❌ Error al tomar platos',
        duration: 4000
      });
    } finally {
      setIsFinalizandoPlatos(false);
    }
  }, [userId, tomarPlato, tomarGuarnicion, config.soundEnabled]);

  /**
   * CAMBIAR PLATO: abre el modal de cocineros (no libera).
   */
  const handleDejarPlatos = useCallback(async (platos) => {
    if (!platos || platos.length === 0) return;
    cambiarCocineroKds.abrir(platos);
  }, [cambiarCocineroKds]);

  /**
   * Ejecuta la liberación de platos después de confirmar el motivo
   * @param {string} motivoConfirmado - Motivo ingresado en el modal
   */
  const ejecutarDejarPlatos = useCallback(async (motivoConfirmado) => {
    if (!motivoConfirmado || platosPendientesDejar.length === 0) return;
    
    setShowDejarModal(false);
    setIsFinalizandoPlatos(true);
    setDejarLoading(true);
    console.log(`[DejarPlatos] Liberando ${platosPendientesDejar.length} plato(s) con motivo: ${motivoConfirmado}`);
    
    try {
      const platosPrincipales = platosPendientesDejar.filter(p => !esTipoGuarnicionKds(p.tipo));
      const guarniciones = platosPendientesDejar.filter(p => esTipoGuarnicionKds(p.tipo));
      const resultadosPlatos = platosPrincipales.length > 0
        ? await Promise.allSettled(
            platosPrincipales.map(({ comandaId, platoId }) =>
              liberarPlato(comandaId, platoId, userId, motivoConfirmado)
            )
          )
        : [];
      const resultadosGuarniciones = guarniciones.length > 0
        ? await Promise.allSettled(
            guarniciones.map(({ comandaId, platoId, compId }) =>
              liberarGuarnicion(comandaId, platoId, compId, userId, motivoConfirmado)
            )
          )
        : [];
      const resultados = [...resultadosPlatos, ...resultadosGuarniciones];
      
      const exitosos = resultados.filter(r => 
        r.status === 'fulfilled' && r.value?.success
      ).length;
      
      if (exitosos > 0) {
        // Limpiar estado visual de los platos liberados
        platosPendientesDejar.forEach(({ comandaId, platoIndex, compId, tipo }) => {
          const key = esTipoGuarnicionKds(tipo)
            ? `${comandaId}-${platoIndex}-g-${compId}`
            : `${comandaId}-${platoIndex}`;
          setPlatoStates(prev => {
            const nuevo = new Map(prev);
            nuevo.set(key, 'normal');
            return nuevo;
          });
        });
        
        setToastMessage({
          type: 'info',
          message: `Plato${exitosos > 1 ? 's liberados' : ' liberado'} - disponible para otros`,
          duration: 3000
        });
      }
      
      // Limpiar estado
      setPlatosPendientesDejar([]);
      setDejarMotivo('');
      
    } catch (error) {
      console.error('[DejarPlatos] Error:', error);
      setToastMessage({
        type: 'error',
        message: '❌ Error al liberar platos',
        duration: 4000
      });
    } finally {
      setIsFinalizandoPlatos(false);
      setDejarLoading(false);
    }
  }, [userId, liberarPlato, liberarGuarnicion, platosPendientesDejar]);

  // Función genérica para batch finalizar platos (unifica lógica FinalizarPlatos y FinalizarComanda)
  // REGLA COCINA: Siempre usa 'recoger', nunca 'entregado' (exclusivo de mozos)
  const batchFinalizarPlatos = useCallback(async (platosParaProcesar, opts = {}) => {
    if (platosParaProcesar.length === 0) {
      return { exitosos: 0, fallidos: 0, resultados: [] };
    }

    const apiUrl = getApiUrl();
    
    const token = typeof getToken === 'function' ? getToken() : null;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const lineas = [];
    const locales = [];
    for (const item of platosParaProcesar) {
      const { comandaId, platoId, platoIndex, cantidadEntregar } = item;
      const comanda = comandas.find(c => c._id === comandaId);
      if (!comanda) {
        locales.push({ status: 'fulfilled', value: { comandaId, platoId, platoIndex, exito: false, error: 'Comanda no encontrada' } });
        continue;
      }
      let plato = platoIndex !== undefined && comanda.platos?.[platoIndex]
        ? comanda.platos[platoIndex]
        : comanda.platos?.find(p => (p._id?.toString() || p.plato?._id?.toString() || p.platoId?.toString()) === platoId?.toString());
      if (!plato) {
        locales.push({ status: 'fulfilled', value: { comandaId, platoId, platoIndex, exito: false, error: 'Plato no encontrado' } });
        continue;
      }
      const platoIdFinal = plato._id?.toString() || plato.plato?._id?.toString() || platoId?.toString();
      if (!platoIdFinal) {
        locales.push({ status: 'fulfilled', value: { comandaId, platoId, platoIndex, exito: false, error: 'ID de plato no disponible' } });
        continue;
      }
      lineas.push({
        comandaId,
        platoId: platoIdFinal,
        platoIndex,
        nuevoEstado: 'recoger',
        cantidadEntregar: Number(cantidadEntregar) >= 1 ? Number(cantidadEntregar) : undefined,
        entregarEnteroAbsoluto: opts.entregarEnteroAbsoluto === true
      });
    }
    let resultados = locales;
    if (lineas.length > 0) {
      try {
        const { data } = await axios.put(
          `${apiUrl}/platos/estado-lote`,
          { lineas, cocineroId: userId, entregarEnteroAbsoluto: opts.entregarEnteroAbsoluto === true },
          { headers }
        );
        resultados = resultados.concat((data?.resultados || []).map((value) => ({ status: 'fulfilled', value })));
      } catch (error) {
        const errorMsg = error.response?.data?.error || error.message || 'Error desconocido';
        resultados = resultados.concat(lineas.map((linea) => ({
          status: 'fulfilled',
          value: { ...linea, exito: false, error: errorMsg }
        })));
      }
    }

    const exitosos = resultados.filter(r => r.status === 'fulfilled' && r.value.exito).length;
    const fallidos = resultados.length - exitosos;
    
    // 🔥 FIX: Mostrar Toast específico por cada plato fallido
    resultados.forEach(result => {
      if (result.status === 'fulfilled' && !result.value.exito) {
        const { nombre, error } = result.value;
        console.error(`⚠️ Plato "${nombre}" falló: ${error}`);
        // Aquí se podría agregar un toast.error si está disponible
        // toast.error(`Plato "${nombre}": ${error}`);
      }
    });

    return { exitosos, fallidos, resultados };
  }, [comandas, userId, getToken]);

  // Handler para finalizar platos marcados con checkboxes
  const handleFinalizarPlatosGlobal = useCallback(async () => {
    // Prevenir double-submit
    if (isFinalizandoPlatos) {
      console.warn('⚠️ Ya se están finalizando platos, por favor espera...');
      return;
    }

    const totalMarcados = getTotalPlatosMarcados();
    if (totalMarcados === 0) {
      console.warn('⚠️ No hay platos seleccionados');
      return;
    }

    setIsFinalizandoPlatos(true);

    try {
      // DEBUG: Verificar estados antes de procesar
      const visualVerdes = Array.from(platoStates.entries()).filter(([k, v]) => v === 'seleccionado');
      console.log('🔍 DEBUG Batch Finalizar:', {
        totalChecked: platosChecked.size,
        visualVerdes: visualVerdes.length,
        visualVerdesKeys: visualVerdes.map(([k]) => k)
      });
      
      // Recopilar TODOS los platos finalizables:
      // 1. Platos con estado visual 'seleccionado' (verde ✓)
      // 2. Platos con check boolean activo (compatibilidad legacy)
      const platosProcesados = [];
      const platosProcesadosSet = new Set(); // Para deduplicar
      
      // Método 1: Platos con estado visual 'seleccionado' (verde ✓)
      platoStates.forEach((estado, key) => {
        if (estado !== 'seleccionado') return;
        if (esClaveGuarnicion(key)) return;
        
        // Parsear key: formato es ${comandaId}-${platoIndex} (índice, NO ID)
        const lastDashIndex = key.lastIndexOf('-');
        if (lastDashIndex === -1) return;
        
        const comandaId = key.substring(0, lastDashIndex);
        const platoIndexStr = key.substring(lastDashIndex + 1);
        const platoIndex = parseInt(platoIndexStr, 10);
        
        if (isNaN(platoIndex)) return;
        
        const uniqueKey = `${comandaId}-${platoIndex}`;
        if (platosProcesadosSet.has(uniqueKey)) return;
        platosProcesadosSet.add(uniqueKey);
        
        const comanda = comandas.find(c => c._id === comandaId);
        if (!comanda) return;
        
        // Obtener plato por ÍNDICE
        const plato = comanda.platos?.[platoIndex];
        if (!plato) return;
        
        // 🔥 CORREGIDO: Priorizar plato._id (subdocumento único) sobre plato.plato._id (compartido entre duplicados)
        const platoId = plato._id?.toString() || plato.plato?._id?.toString() || plato.platoId?.toString();
        if (!platoId) return;
        
        // Solo procesar platos que no estén ya en 'recoger'
        if (plato.estado === "en_espera" || plato.estado === "ingresante" || plato.estado === "pedido") {
          platosProcesados.push({ comandaId, platoId, platoIndex });
        }
      });
      
      // Método 2: Platos con check boolean activo (compatibilidad legacy)
      platosChecked.forEach((checked, key) => {
        if (!checked) return;
        if (esClaveGuarnicion(key)) return;
        
        // Parsear key: formato es ${comandaId}-${platoIndex} (índice, NO ID)
        const lastDashIndex = key.lastIndexOf('-');
        if (lastDashIndex === -1) return;
        
        const comandaId = key.substring(0, lastDashIndex);
        const platoIndexStr = key.substring(lastDashIndex + 1);
        const platoIndex = parseInt(platoIndexStr, 10);
        
        if (isNaN(platoIndex)) return;
        
        const uniqueKey = `${comandaId}-${platoIndex}`;
        if (platosProcesadosSet.has(uniqueKey)) return; // Ya incluido
        platosProcesadosSet.add(uniqueKey);
        
        const comanda = comandas.find(c => c._id === comandaId);
        if (!comanda) return;
        
        // Obtener plato por ÍNDICE
        const plato = comanda.platos?.[platoIndex];
        if (!plato) return;
        
        // 🔥 CORREGIDO: Priorizar plato._id (subdocumento único) sobre plato.plato._id (compartido entre duplicados)
        const platoId = plato._id?.toString() || plato.plato?._id?.toString() || plato.platoId?.toString();
        if (!platoId) return;
        
        // Solo procesar platos que no estén ya en 'recoger'
        if (plato.estado === "en_espera" || plato.estado === "ingresante" || plato.estado === "pedido") {
          platosProcesados.push({ comandaId, platoId, platoIndex });
        }
      });

      if (platosProcesados.length === 0) {
        // Puede haber solo guarniciones seleccionadas
      }

      const guarnicionesAFinalizar = [];
      platoStates.forEach((estado, key) => {
        if (estado !== 'seleccionado') return;
        if (!esClaveGuarnicion(key)) return;
        const parts = key.split('-g-');
        if (parts.length !== 2) return;
        const base = parts[0];
        const compId = parts[1];
        const lastDash = base.lastIndexOf('-');
        if (lastDash === -1) return;
        const comandaId = base.substring(0, lastDash);
        const platoIndex = parseInt(base.substring(lastDash + 1), 10);
        if (isNaN(platoIndex)) return;
        const comanda = comandas.find(c => c._id === comandaId);
        const plato = comanda?.platos?.[platoIndex];
        const platoId = plato?._id?.toString() || plato?.plato?._id?.toString();
        if (!platoId) return;
        guarnicionesAFinalizar.push({ comandaId, platoId, platoIndex, compId });
      });

      if (platosProcesados.length === 0 && guarnicionesAFinalizar.length === 0) {
        console.warn('⚠️ No hay platos válidos para finalizar');
        console.warn('🔍 DEBUG: Verificar que platos estén en estado "seleccionado" (verde ✓)');
        return;
      }

      if (guarnicionesAFinalizar.length > 0) {
        await Promise.all(guarnicionesAFinalizar.map((g) =>
          finalizarGuarnicion(g.comandaId, g.platoId, g.compId, userId)
        ));
        setPlatoStates(prev => {
          const nuevo = new Map(prev);
          guarnicionesAFinalizar.forEach((g) => {
            nuevo.set(`${g.comandaId}-${g.platoIndex}-g-${g.compId}`, 'normal');
          });
          return nuevo;
        });
      }

      console.log(`🔄 Finalizando ${platosProcesados.length} plato(s)...`, platosProcesados);

      // Usar función genérica batch
      const { exitosos, fallidos, resultados } = await batchFinalizarPlatos(
        anexarCantidadEntrega(platosProcesados, cantidadEntrega)
      );

      // Resetear estados de platos exitosos a 'normal' (post-success) + limpiar checks
      setPlatoStates(prev => {
        const nuevo = new Map(prev);
        resultados.forEach(result => {
          if (result.status === 'fulfilled' && result.value.exito) {
            const { comandaId, platoIndex } = result.value;
            // Usar platoIndex para el key (igual que en togglePlatoCheck)
            const key = `${comandaId}-${platoIndex}`;
            nuevo.set(key, 'normal'); // Reset a normal después de finalizar
          }
        });
        return nuevo;
      });
      
      // Limpiar checks boolean también
      setPlatosChecked(prev => {
        const nuevo = new Map(prev);
        resultados.forEach(result => {
          if (result.status === 'fulfilled' && result.value.exito) {
            const { comandaId, platoIndex } = result.value;
            // Usar platoIndex para el key
            const key = `${comandaId}-${platoIndex}`;
            nuevo.delete(key);
          }
        });
        return nuevo;
      });
      
      // PARRAFO 6 - RESET UX v5.5: Resetear prioridadOrden=0 cuando todos los platos estén en recoger
      const comandasAResetear = new Set();
      resultados.forEach(result => {
        if (result.status === 'fulfilled' && result.value.exito) {
          comandasAResetear.add(result.value.comandaId);
        }
      });
      comandasAResetear.forEach(async (comandaId) => {
        const comanda = comandas.find(c => c._id === comandaId);
        if (comanda && comanda.prioridadOrden > 0) {
          try {
            await apiPut(`/api/comanda/${comandaId}/prioridad`, { prioridadOrden: 0 });
          } catch (err) {
            console.warn('⚠️ No se pudo resetear prioridad:', err);
          }
        }
      });
      
      if (exitosos > 0) {
        console.log(`✅ ${exitosos} plato(s) finalizado(s) exitosamente - Estado: 'recoger'`);
        console.log(`ℹ️ La comanda permanecerá en 'en_espera' hasta que TODOS los platos estén listos`);
      }
      if (fallidos > 0) {
        console.warn(`⚠️ ${fallidos} plato(s) fallaron al finalizar`);
        
        // 🔥 FIX: Mostrar alert con detalles de platos fallidos
        const platosFallidos = resultados
          .filter(r => r.status === 'fulfilled' && !r.value.exito)
          .map(r => {
            const { nombre, error } = r.value;
            return `• ${nombre}: ${error}`;
          })
          .join('\n');
        
        if (platosFallidos) {
          alert(`⚠️ ${fallidos} plato(s) no pudieron ser finalizados:\n\n${platosFallidos}\n\nRevisa la consola para más detalles.`);
        }
      }
    } finally {
      setIsFinalizandoPlatos(false);
    }
  }, [platoStates, comandas, getTotalPlatosMarcados, isFinalizandoPlatos, batchFinalizarPlatos, cantidadEntrega]);

  /**
   * Handler unificado para el boton contextual de la barra inferior
   * Decide la accion basandose en el modo calculado
   * IMPORTANTE: Este handler debe definirse DESPUES de handleFinalizarPlatosGlobal
   */
  // SALIO: Handler para entregar platos del pass (recoger → salio)
  const [isEntregandoPlatos, setIsEntregandoPlatos] = useState(false);
  const handleEntregarPlatosGlobal = useCallback(async () => {
    if (isEntregandoPlatos) {
      console.warn('⚠️ Ya se están entregando platos, por favor espera...');
      return;
    }

    const platosAEntregar = [];
    platoStates.forEach((estado, key) => {
      if (estado !== 'entregando') return;
      const lastDashIndex = key.lastIndexOf('-');
      if (lastDashIndex === -1) return;
      const comandaId = key.substring(0, lastDashIndex);
      const platoIndex = parseInt(key.substring(lastDashIndex + 1), 10);
      if (isNaN(platoIndex)) return;
      const comanda = comandas.find(c => c._id === comandaId);
      if (!comanda) return;
      const plato = comanda.platos?.[platoIndex];
      if (!plato || plato.estado !== 'recoger') return;
      const platoId = plato._id?.toString() || plato.plato?._id?.toString() || plato.platoId?.toString();
      if (!platoId) return;
      platosAEntregar.push({ comandaId, platoId, platoIndex });
    });

    if (platosAEntregar.length === 0) {
      console.warn('⚠️ No hay platos marcados para entregar');
      return;
    }

    setIsEntregandoPlatos(true);
    try {
      const platosConCantidad = anexarCantidadEntrega(platosAEntregar, cantidadEntrega);
      let exitosKeys = [];
      let fallidos = 0;
      try {
        const token = typeof getToken === 'function' ? getToken() : null;
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const { data } = await axios.put(
          `${getApiUrl()}/platos/estado-lote`,
          {
            lineas: armarLineasEntregaPass(platosConCantidad),
            cocineroId: userId
          },
          { headers }
        );
        const lote = resultadosLoteAEntregaPass(platosConCantidad, data?.resultados || []);
        exitosKeys = lote.exitosKeys;
        fallidos = lote.fallidos;
        if (exitosKeys.length > 0) {
          const porClave = new Map((data?.resultados || []).filter((r) => r?.exito).map((r) => [`${r.comandaId}-${r.platoIndex}`, r.nuevoEstado]));
          setComandas((prev) => prev.map((c) => {
            let cambio = false;
            const platos = (c.platos || []).map((p, idx) => {
              const nuevoEstado = porClave.get(`${c._id}-${idx}`);
              if (!nuevoEstado) return p;
              cambio = true;
              return { ...p, estado: nuevoEstado, procesandoPor: null };
            });
            return cambio ? { ...c, platos } : c;
          }));
        }
      } catch (errorLote) {
        console.warn('⚠️ Entrega en lote no disponible, se reintenta plato por plato:', errorLote.message);
        const resultados = await Promise.allSettled(
          platosConCantidad.map(p =>
            entregarPlato(p.comandaId, p.platoId, userId, p.cantidadEntregar)
          )
        );
        resultados.forEach((result, idx) => {
          const p = platosAEntregar[idx];
          if (result.status === 'fulfilled' && result.value?.success) {
            exitosKeys.push(`${p.comandaId}-${p.platoIndex}`);
          } else {
            fallidos++;
          }
        });
      }
      if (exitosKeys.length > 0) {
        setPlatoStates(prev => {
          const nuevo = new Map(prev);
          exitosKeys.forEach(k => nuevo.delete(k));
          return nuevo;
        });
        setToastMessage({
          type: 'success',
          message: `🚶 ${exitosKeys.length} plato(s) entregado(s) - Salió de cocina`,
          duration: 3000
        });
      }
      if (fallidos > 0) {
        console.warn(`⚠️ ${fallidos} plato(s) fallaron al entregar`);
      }
    } finally {
      setIsEntregandoPlatos(false);
    }
  }, [isEntregandoPlatos, platoStates, comandas, entregarPlato, userId, cantidadEntrega, getToken]);

  const [isEntregandoPlatoEntero, setIsEntregandoPlatoEntero] = useState(false);
  const [isPasandoABackup, setIsPasandoABackup] = useState(false);
  const handleEntregarPlatoEntero = useCallback(async () => {
    if (isEntregandoPlatoEntero || isFinalizandoPlatos || isEntregandoPlatos) return;
    if (!hasPermission(PERMISO_ENTREGAR_PLATO_ENTERO_KDS)) return;

    const recolectado = recolectarSeleccionEntregarEntero({
      platoStates,
      comandas,
      userId,
      isSupervisorView: false,
      permitirOtroCocinero: entregarPlatoEnteroAbsoluto !== false
    });
    const aFinalizarRaw = anexarCantidadEntrega(recolectado.aFinalizar, cantidadEntrega);
    const aEntregarRaw = anexarCantidadEntrega(recolectado.aEntregar, cantidadEntrega);
    const ordenEntero = puedeOmitirOrden
      ? { bloqueados: [] }
      : partirEntregaEnteraPorOrden([...aFinalizarRaw, ...aEntregarRaw], comandas);
    if (ordenEntero.bloqueados.length > 0) {
      setToastMessage({
        type: 'warning',
        message: 'Fuera de orden. Incluye el #1 y los siguientes en secuencia (1, 2, 3…). Las comandas 1 y 2 del mozo no piden autorización.',
        duration: 5000
      });
      return;
    }
    const aFinalizar = aFinalizarRaw;
    const aEntregar = aEntregarRaw;
    const guarniciones = recolectado.guarniciones;
    if (aFinalizar.length === 0 && aEntregar.length === 0 && guarniciones.length === 0) {
      setToastMessage({
        type: 'warning',
        message: 'Selecciona platos tomados para entregar enteros',
        duration: 4000
      });
      return;
    }

    setIsEntregandoPlatoEntero(true);
    try {
      const { exitosos, keysLimpiar } = await ejecutarEntregarPlatoEntero({
        aFinalizar,
        aEntregar,
        guarniciones,
        userId,
        finalizarGuarnicion: (g) => finalizarGuarnicion(g.comandaId, g.platoId, g.compId, userId),
        batchFinalizarPlatos,
        entregarPlato,
        absoluto: entregarPlatoEnteroAbsoluto !== false
      });

      if (keysLimpiar.length > 0) {
        keysLimpiar.forEach((k) => deseleccionPlato.cancelar(k));
        setPlatoStates((prev) => {
          const nuevo = new Map(prev);
          keysLimpiar.forEach((k) => nuevo.delete(k));
          return nuevo;
        });
        setPlatosChecked((prev) => {
          const nuevo = new Map(prev);
          keysLimpiar.forEach((k) => nuevo.delete(k));
          return nuevo;
        });
      }

      if (exitosos > 0) {
        setToastMessage({
          type: 'success',
          message: entregarPlatoEnteroAbsoluto !== false
            ? `🚶 ${exitosos} plato(s) entregados al comensal`
            : `🚶 ${exitosos} plato(s) entregado(s) enteros — salió de cocina`,
          duration: 4000
        });
      }
    } finally {
      setIsEntregandoPlatoEntero(false);
    }
  }, [
    isEntregandoPlatoEntero,
    isFinalizandoPlatos,
    isEntregandoPlatos,
    hasPermission,
    platoStates,
    comandas,
    userId,
    finalizarGuarnicion,
    batchFinalizarPlatos,
    entregarPlato,
    entregarPlatoEnteroAbsoluto,
    puedeOmitirOrden,
    cantidadEntrega,
    deseleccionPlato
  ]);

  const handlePasarABackup = useCallback(async () => {
    if (isPasandoABackup || isFinalizandoPlatos || isEntregandoPlatos || isEntregandoPlatoEntero) return;
    const lote = recolectarSeleccionConSiguienteBackup({ platoStates, comandas }, asignacionBackupSnapshot);
    if (!lote.length) {
      setToastMessage({
        type: 'warning',
        message: 'Selecciona un plato en proceso que tenga backup',
        duration: 4000
      });
      return;
    }
    setIsPasandoABackup(true);
    try {
      let ok = 0;
      const errores = [];
      for (const item of lote) {
        const esG = item.tipo === 'guarnicion' || !!item.comp;
        const result = esG
          ? await pasarGuarnicionABackup(item.comandaId, item.platoId, item.compId)
          : await pasarPlatoABackup(item.comandaId, item.platoId);
        if (result.success) ok += 1;
        else errores.push(result.error || item.nombre || 'Error');
      }
      if (ok > 0) {
        setPlatoStates((prev) => {
          const nuevo = new Map(prev);
          lote.forEach((item) => {
            const key = (item.tipo === 'guarnicion' || item.comp)
              ? `${item.comandaId}-${item.platoIndex}-g-${item.compId}`
              : `${item.comandaId}-${item.platoIndex}`;
            nuevo.delete(key);
          });
          return nuevo;
        });
      }
      if (ok > 0 && errores.length === 0) {
        setToastMessage({
          type: 'success',
          message: ok === 1 ? '↻ Plato enviado a su backup' : `↻ ${ok} platos enviados a backup`,
          duration: 3000
        });
      } else if (ok > 0) {
        setToastMessage({
          type: 'warning',
          message: `${ok} enviado(s). ${errores[0]}`,
          duration: 4500
        });
      } else {
        setToastMessage({
          type: 'error',
          message: `❌ ${errores[0] || 'No se pudo pasar a backup'}`,
          duration: 4500
        });
      }
    } finally {
      setIsPasandoABackup(false);
    }
  }, [
    isPasandoABackup,
    isFinalizandoPlatos,
    isEntregandoPlatos,
    isEntregandoPlatoEntero,
    platoStates,
    comandas,
    asignacionBackupSnapshot,
    pasarPlatoABackup,
    pasarGuarnicionABackup
  ]);

  const handleBotonContextual = useCallback(async () => {
    const { modo, platos } = determinarAccionBoton();
    
    switch (modo) {
      case 'ENTREGAR_PLATO':
        await handleEntregarPlatosGlobal();
        break;
      case 'TOMAR_PLATO':
        await handleTomarPlatos(platos);
        break;
      case 'CAMBIAR_PLATO':
      case 'DEJAR_PLATO':
        await handleDejarPlatos(platos);
        break;
      case 'FINALIZAR_PLATO':
        await handleFinalizarPlatosGlobal();
        break;
      case 'SIN_ACCION':
      default:
        console.log('[BotonContextual] Sin accion disponible');
        break;
    }
  }, [determinarAccionBoton, handleEntregarPlatosGlobal, handleTomarPlatos, handleDejarPlatos, handleFinalizarPlatosGlobal]);

  // Handler para finalizar comanda completa - REGLA: Solo batch platos a 'recoger', nunca 'entregado'
  const handleFinalizarComandaCompletaGlobal = useCallback(async () => {
    if (selectedOrders.size === 0) {
      alert('⚠️ Por favor, selecciona al menos una comanda para finalizar.');
      return;
    }

    // Obtener comandas seleccionadas
    const comandasParaFinalizar = Array.from(selectedOrders).map(comandaId => {
      return comandas.find(c => c._id === comandaId);
    }).filter(Boolean);

    if (comandasParaFinalizar.length === 0) {
      alert('⚠️ No se encontraron comandas seleccionadas.');
      return;
    }

    // Mostrar confirmación
    const comandaPrincipal = comandasParaFinalizar[0];
    const textoConfirmacion = comandasParaFinalizar.length === 1
      ? `¿Finalizar Orden #${numeroComandaVisible(comandaPrincipal)}? Todos los platos se marcarán como listos para recoger.`
      : `¿Finalizar ${comandasParaFinalizar.length} comandas? Todos los platos se marcarán como listos para recoger.`;

    if (!window.confirm(textoConfirmacion)) {
      return;
    }

    // REGLA COCINA: Extraer TODOS los platos 'en_espera' de todas las comandas seleccionadas
    const platosParaProcesar = [];
    comandasParaFinalizar.forEach(comanda => {
      const platosActivos = (comanda.platos || []).filter(p => !p.eliminado);
      platosActivos.forEach((plato, idx) => {
        const estado = plato.estado || 'en_espera';
        // Solo procesar platos que no estén ya en 'recoger'
        if (estado === 'en_espera' || estado === 'ingresante' || estado === 'pedido') {
          // 🔥 CORREGIDO: Usar plato._id (subdocumento único) para distinguir platos duplicados
          const platoId = plato._id || plato.plato?._id || plato.platoId;
          if (platoId) {
            // 🔥 CORREGIDO: Buscar el índice por subdocumento _id (único) para mayor precisión
            const realIndex = comanda.platos.findIndex(p => 
              p._id?.toString() === plato._id?.toString()
            );
            platosParaProcesar.push({ comandaId: comanda._id, platoId, platoIndex: realIndex >= 0 ? realIndex : idx });
          }
        }
      });
    });

    if (platosParaProcesar.length === 0) {
      alert('⚠️ No hay platos para finalizar en las comandas seleccionadas.');
      return;
    }

    console.log(`🔄 Finalizando ${platosParaProcesar.length} plato(s) de ${comandasParaFinalizar.length} comanda(s)...`);

    // Usar función genérica batch (misma lógica que FinalizarPlatos)
    const { exitosos, fallidos, resultados } = await batchFinalizarPlatos(platosParaProcesar);

    // Limpiar selección y checks de comandas exitosas
    if (exitosos > 0) {
      const comandasExitosas = new Set();
      resultados.forEach(result => {
        if (result.status === 'fulfilled' && result.value.exito) {
          comandasExitosas.add(result.value.comandaId);
        }
      });

      // PARRAFO 6 - RESET UX v5.5: Resetear prioridadOrden=0 al finalizar
      comandasExitosas.forEach(async (comandaId) => {
        try {
          await apiPut(`/api/comanda/${comandaId}/prioridad`, { prioridadOrden: 0 });
        } catch (err) {
          console.warn('⚠️ No se pudo resetear prioridad:', err);
        }
      });

      // Limpiar selección
      setSelectedOrders(prev => {
        const nuevo = new Set(prev);
        comandasExitosas.forEach(id => nuevo.delete(id));
        return nuevo;
      });

      // Limpiar checks de comandas exitosas
      setPlatosChecked(prev => {
        const nuevo = new Map(prev);
        comandasExitosas.forEach(comandaId => {
          nuevo.forEach((checked, key) => {
            if (key.startsWith(`${comandaId}-`)) {
              nuevo.delete(key);
            }
          });
        });
        return nuevo;
      });

      // Toast de éxito
      const mensaje = comandasParaFinalizar.length === 1
        ? `✅ Comanda #${numeroComandaVisible(comandaPrincipal)} lista para recoger`
        : `✅ ${comandasParaFinalizar.length} comandas listas para recoger`;
      
      setToastMessage({
        type: 'success',
        message: mensaje,
        duration: 3000
      });

      playKdsEventSound('finalizar');

      console.log(`✅ ${exitosos} plato(s) finalizado(s) exitosamente - Estado: 'recoger'`);
      console.log(`ℹ️ Backend auto-cambiará comanda.status a 'recoger' cuando TODOS los platos estén listos`);
    }

    if (fallidos > 0) {
      console.warn(`⚠️ ${fallidos} plato(s) fallaron al finalizar`);
      setToastMessage({
        type: 'error',
        message: `⚠️ ${fallidos} plato(s) no se pudieron finalizar`,
        duration: 3000
      });
    }
  }, [comandas, selectedOrders, batchFinalizarPlatos, config.soundEnabled]);

  // ============================================================
  // v7.4: HANDLERS PARA EL SISTEMA DE 3 ESTADOS DE COMANDA
  // ============================================================

  /**
   * Handler para tomar una comanda completa
   * v7.4.1: Después de tomar, la comanda queda sin selección visual.
   * El usuario debe hacer click en la tarjeta para activar el ciclo de 2 estados.
   */
  const handleTomarComanda = useCallback(async (comandaId) => {
    if (!userId) {
      setToastMessage({ type: 'error', message: '⚠️ Usuario no identificado', duration: 3000 });
      return;
    }
    
    console.log(`[TomarComanda] Tomando comanda ${comandaId}`);
    const result = await tomarComanda(comandaId, userId);
    
    if (result.success) {
      // IMPORTANTE: Deseleccionar la comanda para que el usuario pueda interactuar
      // con el ciclo de 2 estados sin interferencia de la selección en lote
      setSelectedOrders(new Set());
      
      // Eliminar cualquier estado previo de la comanda (queda sin selección)
      setComandaStates(prev => {
        const nuevo = new Map(prev);
        nuevo.delete(comandaId);
        return nuevo;
      });
      
      // Actualizar estados visuales de los platos
      setPlatoStates(prev => {
        const nuevo = new Map(prev);
        const comanda = comandas.find(c => c._id === comandaId);
        if (comanda && comanda.platos) {
          comanda.platos.forEach((plato, index) => {
            const key = `${comandaId}-${index}`;
            nuevo.set(key, 'procesando');
          });
        }
        return nuevo;
      });
      
      setToastMessage({
        type: 'success',
        message: '👨‍🍳 Comanda tomada - Click en la tarjeta para opciones',
        duration: 3000
      });
    }
  }, [userId, tomarComanda, comandas, setPlatoStates, setComandaStates]);

  /**
   * Handler para cambiar el estado visual de una comanda (ciclar entre dejar y finalizar)
   * Solo 2 estados de selección: dejar (rojo) → finalizar (verde) → deseleccionar
   * v7.4.3: Solo permite UNA comanda seleccionada a la vez
   */
  const handleComandaCardClick = useCallback((comandaId) => {
    const comanda = comandas.find(c => c._id === comandaId);
    if (!comanda) return;
    
    const tomadaPorMi = comanda.procesandoPor?.cocineroId?.toString() === userId?.toString();
    if (!tomadaPorMi) return;
    
    // v7.4.3: Limpiar selección de comandas NO tomadas (selectedOrders)
    setSelectedOrders(new Set());
    
    // Ciclar entre estados: dejar → finalizar → deseleccionar (eliminar del mapa)
    setComandaStates(prev => {
      const currentState = prev.get(comandaId);
      const nuevo = new Map();
      
      if (!currentState || currentState === 'normal') {
        // Sin selección → 1er click: dejar (rojo)
        // Solo esta comanda queda seleccionada
        nuevo.set(comandaId, 'dejar');
      } else if (currentState === 'dejar') {
        // 1er estado → 2do click: finalizar (verde)
        nuevo.set(comandaId, 'finalizar');
      }
      // else: 2do estado → 3er click: deseleccionar (mapa vacío)
      
      return nuevo;
    });
  }, [comandas, userId, setComandaStates, setSelectedOrders]);

  /**
   * Handler para dejar una comanda (liberar)
   * v7.4.1: Muestra modal para ingresar motivo antes de liberar (para auditoría)
   */
  const handleDejarComanda = useCallback((comandaId) => {
    if (!userId) {
      setToastMessage({ type: 'error', message: '⚠️ Usuario no identificado', duration: 3000 });
      return;
    }
    
    // Guardar comanda pendiente y mostrar modal de motivo
    setComandaPendienteDejar(comandaId);
    setDejarComandaMotivo('');
    setShowDejarComandaModal(true);
  }, [userId]);
  
  /**
   * Ejecuta la liberación de la comanda después de confirmar el motivo
   */
  const ejecutarDejarComanda = useCallback(async () => {
    if (!dejarComandaMotivo.trim()) {
      alert('Debe ingresar un motivo para dejar la comanda');
      return;
    }
    
    if (!comandaPendienteDejar || !userId) return;
    
    setShowDejarComandaModal(false);
    setDejarComandaLoading(true);
    
    const comandaId = comandaPendienteDejar;
    console.log(`[DejarComanda] Liberando comanda ${comandaId} con motivo: ${dejarComandaMotivo}`);
    
    // Resetear estado visual de la comanda
    setComandaStates(prev => {
      const nuevo = new Map(prev);
      nuevo.delete(comandaId);
      return nuevo;
    });
    
    const result = await liberarComanda(comandaId, userId, dejarComandaMotivo.trim());
    
    if (result.success) {
      // Resetear estados visuales de los platos
      setPlatoStates(prev => {
        const nuevo = new Map(prev);
        const comanda = comandas.find(c => c._id === comandaId);
        if (comanda && comanda.platos) {
          comanda.platos.forEach((plato, index) => {
            const key = `${comandaId}-${index}`;
            nuevo.delete(key);
          });
        }
        return nuevo;
      });
      
      setToastMessage({
        type: 'info',
        message: 'Comanda liberada - disponible para otros',
        duration: 3000
      });
    }
    
    // Limpiar estado
    setComandaPendienteDejar(null);
    setDejarComandaMotivo('');
    setDejarComandaLoading(false);
  }, [userId, liberarComanda, dejarComandaMotivo, comandaPendienteDejar, comandas, setComandaStates, setPlatoStates]);

  /**
   * Handler para finalizar una comanda completa
   */
  const handleFinalizarComandaCard = useCallback(async (comandaId) => {
    if (!userId) {
      setToastMessage({ type: 'error', message: '⚠️ Usuario no identificado', duration: 3000 });
      return;
    }
    
    const comanda = comandas.find(c => c._id === comandaId);
    if (!comanda) return;
    
    // Confirmar antes de finalizar
    const confirmMessage = `¿Finalizar Orden #${numeroComandaVisible(comanda)}? Todos los platos se marcarán como listos para recoger.`;
    if (!window.confirm(confirmMessage)) return;
    
    console.log(`[FinalizarComanda] Finalizando comanda ${comandaId}`);
    
    // Resetear estado visual de la comanda
    setComandaStates(prev => {
      const nuevo = new Map(prev);
      nuevo.delete(comandaId);
      return nuevo;
    });
    
    const result = await finalizarComanda(comandaId, userId);
    
    if (result.success) {
      // Resetear estados visuales de los platos
      setPlatoStates(prev => {
        const nuevo = new Map(prev);
        if (comanda.platos) {
          comanda.platos.forEach((plato, index) => {
            const key = `${comandaId}-${index}`;
            nuevo.set(key, 'normal');
          });
        }
        return nuevo;
      });
      
      // Limpiar checks
      setPlatosChecked(prev => {
        const nuevo = new Map(prev);
        nuevo.forEach((_, key) => {
          if (key.startsWith(`${comandaId}-`)) {
            nuevo.delete(key);
          }
        });
        return nuevo;
      });
      
      // Limpiar selección
      setSelectedOrders(prev => {
        const nuevo = new Set(prev);
        nuevo.delete(comandaId);
        return nuevo;
      });
      
      playKdsEventSound('finalizar');
    }
  }, [userId, finalizarComanda, comandas, setPlatoStates, setPlatosChecked, setSelectedOrders, config.soundEnabled]);

  // PARRAFO 3 - HANDLER: Prioridad Alta v5.5 - Toggle: asigna o quita prioridadOrden
  const handlePrioridadAlta = useCallback(async () => {
    // El rol viene del contexto de autenticación, no de localStorage
    // Buscar comanda: seleccionada o primera en espera
    let comanda = null;
    if (selectedOrders.size === 1) {
      comanda = comandas.find(c => c._id === Array.from(selectedOrders)[0]);
    } else {
      comanda = comandas.find(c => c.status === 'enespera' || c.status === 'en_espera');
    }
    if (!comanda) {
      setToastMessage({ type: 'error', message: '⚠️ No hay comanda para priorizar' });
      return;
    }
    try {
      // TOGGLE: Si ya tiene prioridad, quitarla; si no, asignarla
      const tienePrioridad = comanda.prioridadOrden > 0;
      const nuevaPrioridad = tienePrioridad ? 0 : Date.now();
      await apiPut(`/api/comanda/${comanda._id}/prioridad`, { prioridadOrden: nuevaPrioridad });
      setSelectedOrders(new Set());
      setToastMessage({ 
        type: 'success', 
        message: tienePrioridad 
          ? `✅ #${numeroComandaVisible(comanda)} prioridad cancelada` 
          : `✅ #${numeroComandaVisible(comanda)} priorizada`
      });
    } catch (err) {
      console.error('Error al priorizar:', err);
      setToastMessage({ type: 'error', message: '⚠️ Error al priorizar' });
    }
  }, [comandas, selectedOrders, config.soundEnabled]);

  // Finalizar comandas seleccionadas (marcar como preparadas)
  const handleFinalizar = async () => {
    if (selectedOrders.size === 0) return;
    
    try {
      const comandasParaFinalizar = Array.from(selectedOrders);
      
      for (const comandaId of comandasParaFinalizar) {
        const comanda = todasComandas.find(c => c._id === comandaId);
        if (!comanda) continue;

        // Cambiar todos los platos a "recoger"
        for (const plato of comanda.platos) {
          if (plato.estado !== "recoger" && plato.estado !== "entregado") {
            try {
              // 🔥 CORREGIDO: Usar plato._id (subdocumento único) para distinguir platos duplicados
              await axios.put(
                `${getApiUrl()}/${comandaId}/plato/${plato._id || plato.plato?._id}/estado`,
                { nuevoEstado: "recoger" }
              );
            } catch (error) {
              console.error(`Error actualizando plato ${plato._id || plato.plato?._id}:`, error);
            }
          }
        }

        // Actualizar status de comanda a "recoger" (preparado)
        try {
          await axios.put(
            `${getApiUrl()}/${comandaId}/status`,
            { nuevoStatus: "recoger" }
          );
        } catch (error) {
          console.error("Error actualizando status de comanda:", error);
        }
      }

      // Limpiar selección y refrescar
      setSelectedOrders(new Set());
      obtenerComandas();
      
      // Mostrar notificación de éxito
      console.log(`✅ ${comandasParaFinalizar.length} comanda(s) marcada(s) como PREPARADA(S)`);
    } catch (error) {
      console.error("Error al finalizar comandas:", error);
      alert("Error al finalizar comandas. Por favor, intente nuevamente.");
    }
  };

  // 🔥 NUEVO: Función para anular plato individual desde cocina
  const handleAnularPlato = useCallback(async () => {
    const comandaId = selectedOrders.size === 1
      ? String(Array.from(selectedOrders)[0])
      : comandaIdDesdePlatosMarcados(platosChecked, platoStates);
    if (!comandaId) {
      alert('Seleccione una comanda o marque al menos un plato para anular');
      return;
    }

    const platosMarcados = indicesPlatosMarcadosKds(platosChecked, platoStates, comandaId);
    if (platosMarcados.length === 0) {
      alert('Marque en verde el plato a anular, o use “Anular Toda la Comanda”.');
      return;
    }

    if (!anularMotivo) {
      alert('Seleccione un motivo de anulación');
      return;
    }

    setAnularLoading(true);

    try {
      for (const platoIndex of platosMarcados) {
        const data = await apiPut(`/api/comanda/${comandaId}/anular-plato/${platoIndex}`, {
          motivo: anularMotivo,
          observaciones: anularObservaciones,
          sourceApp: 'cocina',
          usuarioId: userId || undefined,
          usuarioNombre: userName || undefined,
        });
        try {
          await imprimirTrasBajaPlato(data, comandas);
        } catch (printErr) {
          alert(printErr?.message || 'El plato se anuló, pero no se imprimió el ticket.');
        }
      }

      setAnularMotivo('');
      setAnularObservaciones('');
      setShowAnularModal(false);
      setPlatosChecked(new Map());
      setSelectedOrders(new Set());
      obtenerComandas();
    } catch (error) {
      console.error('Error al anular plato:', error);
      alert(error.response?.data?.message || error.userMessage || error.message || 'Error al anular el plato');
    } finally {
      setAnularLoading(false);
    }
  }, [selectedOrders, platosChecked, platoStates, anularMotivo, anularObservaciones, obtenerComandas, userId, userName, comandas]);

  // 🔥 NUEVO: Función para anular toda la comanda
  const handleAnularComandaCompleta = useCallback(async () => {
    const comandaId = selectedOrders.size === 1
      ? String(Array.from(selectedOrders)[0])
      : comandaIdDesdePlatosMarcados(platosChecked, platoStates);
    if (!comandaId) {
      alert('Seleccione una comanda para anular');
      return;
    }

    if (!anularMotivo) {
      alert('Seleccione un motivo de anulación');
      return;
    }

    const comanda = comandas.find(c => String(c._id) === String(comandaId));
    if (!comanda) {
      alert('Comanda no encontrada');
      return;
    }

    const confirmar = window.confirm(
      `¿Está seguro de anular TODA la comanda #${numeroComandaVisible(comanda)}?\n` +
      `Esto anulará todos los platos y la comanda pasará a estado CANCELADO.`
    );
    if (!confirmar) return;

    setAnularLoading(true);

    try {
      await apiPut(`/api/comanda/${comandaId}/anular-todo`, {
        motivo: anularMotivo,
        observaciones: anularObservaciones,
        sourceApp: 'cocina',
        usuarioId: userId || undefined,
      });

      setAnularMotivo('');
      setAnularObservaciones('');
      setShowAnularModal(false);
      setSelectedOrders(new Set());
      obtenerComandas();
    } catch (error) {
      console.error('Error al anular comanda:', error);
      alert(error.response?.data?.message || error.userMessage || error.message || 'Error al anular la comanda');
    } finally {
      setAnularLoading(false);
    }
  }, [selectedOrders, platosChecked, platoStates, anularMotivo, anularObservaciones, comandas, obtenerComandas, userId]);

  const abrirModalEliminarPlato = useCallback(() => {
    const r = resolverAccionEliminarKds(platosChecked, platoStates, comandas, {
      eliminarPlatos: hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA),
      eliminarComanda: hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA),
    });
    if (!r.ok) {
      alert(r.error);
      return;
    }
    setEliminarPlatoMotivo('');
    setShowEliminarPlatoModal(true);
  }, [platosChecked, platoStates, comandas, hasPermission]);

  const handleEliminarPlatosKds = useCallback(async (motivoOverride, forzado) => {
    const motivo = String(motivoOverride || eliminarPlatoMotivo || '').trim();
    if (motivo.length < 2) {
      alert('El motivo de eliminación es obligatorio (mínimo 2 caracteres)');
      return;
    }
    const permisosEliminar = {
      eliminarPlatos: hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA),
      eliminarComanda: hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA),
    };
    const comandaForzada = forzado?.comandaId
      ? comandas.find((c) => String(c._id) === String(forzado.comandaId))
      : null;
    const r = comandaForzada
      ? resolverEliminarSeleccionKds(comandaForzada, forzado.indices, permisosEliminar, forzado.cantidades)
      : resolverAccionEliminarKds(platosChecked, platoStates, comandas, permisosEliminar);
    if (!r.ok) {
      alert(r.error);
      return;
    }
    const lotes = lotesEliminarKds(r, forzado?.cantidades);
    if (!lotes.length) {
      alert('Marque el plato a eliminar.');
      return;
    }
    setEliminarPlatoLoading(true);
    try {
      for (const lote of lotes) {
        const data = await apiPut(`/api/comanda/${lote.comandaId}/eliminar-platos`, {
          platosAEliminar: lote.indices,
          cantidadesAEliminar: lote.cantidades,
          motivo,
          sourceApp: 'cocina',
          usuarioId: userId || undefined,
          usuarioNombre: userName || undefined,
        });
        try {
          await imprimirTrasBajaPlato(data, comandas);
        } catch (printErr) {
          alert(printErr?.message || 'El plato se eliminó, pero no se imprimió el ticket.');
        }
      }
      setEliminarPlatoMotivo('');
      setShowEliminarPlatoModal(false);
      setShowEliminarTabla(false);
      setPlatosChecked(new Map());
      setPlatoStates(new Map());
      setSelectedOrders(new Set());
      obtenerComandas();
    } catch (error) {
      console.error('Error al eliminar plato:', error);
      alert(error.response?.data?.message || error.userMessage || error.message || 'Error al eliminar el plato');
    } finally {
      setEliminarPlatoLoading(false);
    }
  }, [eliminarPlatoMotivo, platosChecked, platoStates, comandas, obtenerComandas, userId, userName, hasPermission]);

  useEffect(() => {
    if (!haySeleccionEliminarPlatoKds(platosChecked, platoStates, comandas)) {
      setShowEliminarPlatoModal(false);
    }
  }, [platosChecked, platoStates, comandas]);

  // REGLA COCINA: Esta función fue eliminada - Cocina nunca maneja 'entregado' (exclusivo de mozos)
  // La función marcarEntregadas ya no existe en cocina

  // Resetear página cuando cambian las comandas o la configuración de diseño
  useEffect(() => {
    if (currentPage >= totalPages && totalPages > 0) {
      setCurrentPage(Math.max(0, totalPages - 1));
    }
  }, [todasComandas.length, totalPages, config.design?.cols, config.design?.rows]);

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.log("Error al entrar en fullscreen:", err);
      });
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Detectar cambios de fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Estadísticas para reportes
  const estadisticas = {
    totalComandas: comandas.length,
    comandasEntregadas: comandas.filter(c => c.status === "entregado").length,
    totalVentas: comandas.reduce((sum, c) => {
      return sum + (c.platos?.reduce((platoSum, p, idx) => {
        const precio = parseFloat(p.plato?.precio || 0);
        const cantidad = parseInt(c.cantidades?.[idx] || 1);
        return platoSum + (precio * cantidad);
      }, 0) || 0);
    }, 0),
    ventasPorMozo: {},
    platosMasPedidos: {}
  };

  comandas.forEach(comanda => {
    const mozoName = comanda.mozoNombre || comanda.mozos?.name || "Sin mozo";
    const venta = calcularTotal(comanda);
    estadisticas.ventasPorMozo[mozoName] = (estadisticas.ventasPorMozo[mozoName] || 0) + venta;
    
    comanda.platos?.forEach((p, idx) => {
      const nombrePlato = p.plato?.nombre || "Sin nombre";
      const cantidad = parseInt(comanda.cantidades?.[idx] || 1);
      estadisticas.platosMasPedidos[nombrePlato] = 
        (estadisticas.platosMasPedidos[nombrePlato] || 0) + cantidad;
    });
  });

  // Variables de modo nocturno
  const nightMode = config.nightMode !== false; // Default true
  const bgMain = nightMode ? 'bg-black' : 'bg-gray-50';
  const bgHeader = nightMode ? 'bg-black' : 'bg-white';
  const fondoConjunto = colorFondoConjuntoTarjetas(kdsVistaConfig, nightMode);
  const bgSearch = nightMode ? 'bg-gray-900' : 'bg-gray-200';
  const bgButton = nightMode ? 'bg-gray-800' : 'bg-gray-200';
  const bgButtonHover = nightMode ? 'hover:bg-gray-700' : 'hover:bg-gray-300';
  const textMain = nightMode ? 'text-white' : 'text-gray-900';
  const textSecondary = nightMode ? 'text-gray-400' : 'text-gray-600';
  const borderMain = nightMode ? 'border-gray-700' : 'border-gray-300';
  const borderSearch = nightMode ? 'border-gray-800' : 'border-gray-300';
  const textButton = nightMode ? 'text-white' : 'text-gray-900';
  const bgBottomBar = nightMode ? 'bg-gray-900' : 'bg-white';
  const borderBottomBar = nightMode ? 'border-gray-700' : 'border-gray-300';
  const accionEliminarKds = resolverAccionEliminarKds(platosChecked, platoStates, comandas, {
    eliminarPlatos: hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA) || userRole === 'admin',
    eliminarComanda: hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA) || userRole === 'admin',
  });
  const nEliminarPlatos = accionEliminarKds.ok ? (accionEliminarKds.cantidad || 0) : 0;
  const showBtnEliminarPlato = (hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA) || hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA) || userRole === 'admin') && nEliminarPlatos > 0;
  const epaEliminarPlato = camuflarEliminarPlatoEpa(kdsVistaConfig);
  const platosResumenEliminar = showEliminarPlatoModal
    ? resumenPlatosSeleccionadosKds(platosChecked, platoStates, comandas).map((item) => ({
        index: item.index,
        comandaId: item.comandaId,
        clave: item.clave,
        max: Math.max(1, Math.floor(Number(item.cantidad) || 1)),
        cantidad: item.cantidad,
        nombre: `${item.comandaNumber != null ? `#${item.comandaNumber} ` : ''}${obtenerNombreDisplayCocina(item.plato, { habilitadoEnKds: usarNombreCocinaEnTablaKds })
          || obtenerNombrePlato(item.plato)
          || 'Sin nombre'}`
      }))
    : [];

  return (
    <div className={`w-full ${isFullscreen ? 'h-screen' : 'min-h-screen'} flex flex-col ${bgMain} ${textMain} overflow-hidden`}>
      {/* Header fijo estilo SICAR - Mejorado con indicadores de Vista */}
      {/* F0: barra superior compartida via KdsTopBar (responsive + overflow móvil) */}
      <KdsTopBar
        vista="personalizada"
        horaActual={horaActual}
        fechaActual={fechaActual}
        totalComandas={totalComandas}
        socketConnectionStatus={socketConnectionStatus}
        socketAuthError={socketAuthError}
        isFullscreen={isFullscreen}
        ppaCount={ppaCount}
        reservadasCount={reservadasCount}
        nightMode={nightMode}
        onToggleSearch={() => setShowSearch(!showSearch)}
        onEliminarPlato={() => setShowEliminarTabla(true)}
        mostrarEliminarPlato={hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA) || hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA) || userRole === 'admin'}
        eliminarPlatoLabel={camuflarEliminarPlatoEpa(kdsVistaConfig) ? textoBotonEliminarKds(kdsVistaConfig) : 'Eliminar'}
        eliminarPlatoEstilo={estiloBotonEliminarKds(kdsVistaConfig)}
        eliminarPlatoCamuflado={camuflarEliminarPlatoEpa(kdsVistaConfig)}
        onShowConfig={() => setShowConfig(true)}
        onShowRevertir={() => setShowRevertir(true)}
        onShowHistorial={() => setShowHistorial(true)}
        onToggleFullscreen={toggleFullscreen}
        onGoToMenu={handleGoToMenu}
        onTogglePpa={() => {
          setReservaSidebarOpen(false);
          setPpaSidebarOpen(prev => !prev);
        }}
        onToggleReserva={() => {
          setPpaSidebarOpen(false);
          setReservaSidebarOpen(prev => !prev);
        }}
      />

      {/* 🔥 PPA Sidebar - Tickets de Pagos Adelantados */}
      {ppaSidebarOpen && (
        <div className="fixed top-0 right-0 h-full z-[100]">
          <PpaSidebar socket={cocinaSocket} onClose={() => setPpaSidebarOpen(false)} />
        </div>
      )}
      {reservaSidebarOpen && (
        <div className="fixed top-0 right-0 h-full z-[100]">
          <ReservaSidebar socket={cocinaSocket} onClose={() => setReservaSidebarOpen(false)} />
        </div>
      )}

      {/* Barra de búsqueda (opcional, se puede ocultar) */}
      {showSearch && (
        <div className={`${bgSearch} border-b ${borderSearch} px-6 py-2 flex-shrink-0`}>
          <SearchBar 
            onSearch={setSearchTerm}
            totalPlatosEncontrados={totalPlatosEncontrados}
            totalComandasEncontradas={totalComandasEncontradas}
            hayFiltroActivo={hayFiltroActivo}
            sugerencias={sugerencias}
            onSugerenciaClick={setSearchTerm}
          />
        </div>
      )}

      {/* ==================== BARRA DE INFO DE COCINERO Y ZONAS (VISTA PERSONALIZADA) ==================== */}
      <div className={`${bgMain} border-b ${borderMain} px-6 py-2 flex-shrink-0`}>
        <div className="flex items-center justify-between">
          {/* Estado de carga de configuración */}
          {configLoading ? (
            <div className="flex items-center gap-2">
              <div className="animate-spin w-4 h-4 border-2 border-orange-500 border-t-transparent rounded-full" />
              <span className={`text-sm ${textSecondary}`}>Cargando tu configuración personalizada...</span>
            </div>
          ) : (
            <>
              {/* Info del cocinero y zonas */}
              <CocineroInfo
                aliasCocinero={cocineroConfig?.aliasCocinero}
                userName={userName}
                zonasAsignadas={cocineroConfig?.zonasAsignadas}
                zonaActivaId={zonaActivaId}
                onZonaChange={setZonaActiva}
                nightMode={nightMode}
              />
              
              {/* Badge de filtros activos */}
              {estadisticasFiltrado && estadisticasFiltrado.comandasOcultas > 0 && (
                <FilterStatusBadge
                  comandasOriginales={estadisticasFiltrado.comandasOriginales}
                  comandasVisibles={estadisticasFiltrado.comandasVisibles}
                  platosOcultos={estadisticasFiltrado.platosOcultos}
                  filtrosActivos={true}
                  zonaActivaId={zonaActivaId}
                  nightMode={nightMode}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Grid principal estilo SICAR - Configurable, mejor espaciado */}
      {/* Padding inferior para la barra sticky */}
      <div
        className="flex-1 min-h-0 overflow-hidden p-3 flex flex-col pb-24"
        style={{ backgroundColor: fondoConjunto }}
      >
        {todasComandas.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className={`text-center ${textSecondary}`}>
              <p className={`text-2xl font-bold mb-2 ${textMain}`} style={{ fontFamily: 'Arial, sans-serif' }}>
                {estadisticasFiltrado?.comandasOcultas > 0
                  ? 'No hay comandas que cumplan tus filtros'
                  : 'No hay comandas activas'}
              </p>
              {estadisticasFiltrado?.comandasOcultas > 0 && (
                <p className={`text-sm ${textSecondary} mb-4`}>
                  Zonas activas: {cocineroConfig?.zonasAsignadas?.filter(z => z.activo !== false).map(z => z.nombre).join(', ') || 'Ninguna'}
                </p>
              )}
              <p className={`text-sm ${textSecondary}`}>Las comandas aparecerán aquí cuando los mozos las envíen</p>
            </div>
          </div>
        ) : (
          <>
            {/* Grid configurable: cuadrados altos 300x500px - CSS Grid pixel-perfect */}
            <motion.div 
              className="flex-1 min-h-0 overflow-y-auto p-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <div
                className="grid"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, 300px)',
                  gridAutoRows: kdsVistaConfig.autoAgrandamientoTarjetasKds !== false
                    ? '8px'
                    : '500px',
                  columnGap: 0,
                  rowGap: 0,
                  justifyContent: 'start',
                  alignContent: 'start',
                  alignItems: 'start',
                }}
              >
                <AnimatePresence>
                  {comandasPagina.map((comanda, index) => {
                const tiempo = calcularTiempoTranscurrido(comanda);
                const isNew = newComandasRef.current.has(comanda._id);
                // Todas las comandas mostradas están en "en_espera" (ya filtramos las de recoger y mesas pedido)
                const estadoColumna = "en_espera";
                const isSelected = selectedOrders.has(comanda._id);
                // Número de posición de la tarjeta (1, 2, 3, 4, 5...)
                const cardNumber = (currentPage * COMANDAS_POR_PAGINA) + index + 1;
                // Obtener tiempo formateado HH:MM:SS
                const tiempoFormateado = tiemposComandas.get(comanda._id) || TEXTO_CRONOMETRO_CERO;
                return (
                  <SicarComandaCard
                    key={comanda._id}
                    comanda={comanda}
                    tiempo={tiempo}
                    tiempoFormateado={tiempoFormateado}
                    getColorAlerta={getColorAlerta}
                    onListo={() => avanzarEstadoComanda(comanda._id, "recoger")}
                    estadoColumna={estadoColumna}
                    comandaId={comanda._id}
                    isNew={isNew}
                    alertYellowMinutes={config.alertYellowMinutes}
                    alertRedMinutes={config.alertRedMinutes}
                    isSelected={isSelected}
                    onToggleSelect={() => {
                      const tomadaPorMi = comanda.procesandoPor?.cocineroId?.toString() === userId?.toString();
                      if (tomadaPorMi) {
                        // Comanda tomada por mí: solo ciclar estados (dejar → finalizar → normal)
                        handleComandaCardClick(comanda._id);
                      } else {
                        // Comanda no tomada: limpiar comandaStates primero (para selección única)
                        setComandaStates(new Map());
                        // Luego usar sistema de selección normal
                        toggleSelectOrder(comanda._id);
                      }
                    }}
                    fontSize={config.design?.fontSize || 15}
                    platoStates={platoStates}
                    setPlatoStates={setPlatoStates}
                    cardNumber={cardNumber}
                    nightMode={nightMode}
                    platosEliminados={platosEliminados.get(comanda._id) || []}
                    platosChecked={platosChecked}
                    togglePlatoCheck={togglePlatoCheck}
                    usuarioActualId={userId}
                    puedeMarcarAjeno={userRole === 'admin' || hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA) || hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA)}
                    // v7.4: Props para el sistema de 3 estados de comanda
                    comandaStates={comandaStates}
                    setComandaStates={setComandaStates}
                    onTomarComanda={handleTomarComanda}
                    onDejarComanda={handleDejarComanda}
                    onFinalizarComanda={handleFinalizarComandaCard}
                    obtenerNombreMesa={obtenerNombreMesa}
                    hayBusquedaActiva={hayFiltroActivo}
                    platosVisiblesBusqueda={getPlatosVisibles(comanda)}
                    usarNombreCocinaEnTablaKds={usarNombreCocinaEnTablaKds}
                    permitirGuarnicionesSeparadas={permitirGuarnicionesSeparadas}
                    agrupacionOn={agrupacionOn}
                    tiemposGuarnicion={tiemposGuarnicion}
                    juntarGuarnicionesVisualKds={juntarGuarnicionesVisualKds}
                  />
                  );
                })}
                </AnimatePresence>
              </div>
            </motion.div>

            {/* Barra inferior sticky: Boton Contextual (Tomar/Dejar/Finalizar) → Finalizar Comanda → Revertir → Paginado */}
            <div className={`fixed bottom-0 left-0 right-0 flex items-center justify-between flex-wrap gap-2 px-4 py-3 ${bgBottomBar} border-t ${borderBottomBar} z-[80]`} style={{ boxShadow: '0 -4px 6px rgba(0,0,0,0.1)' }}>
              {/* Orden: Botón Contextual → Finalizar Comanda → Revertir → Paginado */}
              <div className="flex items-center flex-wrap gap-3">
                {/* 1. BOTÓN CONTEXTUAL MULTI-COCINERO v7.2
                    - TOMAR PLATO (Azul): Cuando hay platos sin tomar
                    - DEJAR PLATO (Amarillo): Cuando tengo platos tomados
                    - FINALIZAR PLATO (Verde): Cuando todos los seleccionados estan tomados por mi
                    - SIN_ACCION (Gris): Cuando no hay seleccion o conflicto
                */}
                {(() => {
                  const { modo, platos, mensaje, subMensaje } = determinarAccionBoton();
                  // v7.2: Contar platos con interaccion (amarillo O verde O rojo)
                  const platosConInteraccion = obtenerPlatosSeleccionadosInfo();
                  const hayPlatosSeleccionados = platosConInteraccion.length > 0;
                  const isLoading = isFinalizandoPlatos || isEntregandoPlatos || isEntregandoPlatoEntero || isPasandoABackup || procesamientoLoading;
                  
                  // Determinar estilos segun el modo
                  const getButtonStyles = () => {
                    if (!hayPlatosSeleccionados || modo === 'SIN_ACCION') {
                      return nightMode 
                        ? 'bg-gray-700 text-gray-500 cursor-not-allowed' 
                        : 'bg-gray-300 text-gray-400 cursor-not-allowed';
                    }
                    switch (modo) {
                      case 'ENTREGAR_PLATO':
                        return 'bg-green-800 text-white hover:bg-green-900 cursor-pointer';
                      case 'TOMAR_PLATO':
                        return 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer';
                      case 'CAMBIAR_PLATO':
                      case 'DEJAR_PLATO':
                        return 'bg-amber-500 text-white hover:bg-amber-600 cursor-pointer';
                      case 'FINALIZAR_PLATO':
                        return 'bg-green-600 text-white hover:bg-green-700 cursor-pointer';
                      default:
                        return nightMode 
                          ? 'bg-gray-700 text-gray-500 cursor-not-allowed' 
                          : 'bg-gray-300 text-gray-400 cursor-not-allowed';
                    }
                  };
                  
                  // Determinar efecto hover segun el modo
                  const getHoverEffect = () => {
                    if (!hayPlatosSeleccionados || modo === 'SIN_ACCION' || isLoading) return {};
                    const colors = {
                      'ENTREGAR_PLATO': 'rgba(6, 95, 70, 0.7)',
                      'TOMAR_PLATO': 'rgba(59, 130, 246, 0.7)',
                      'CAMBIAR_PLATO': 'rgba(245, 158, 11, 0.7)',
                      'DEJAR_PLATO': 'rgba(239, 68, 68, 0.7)',
                      'FINALIZAR_PLATO': 'rgba(34, 197, 94, 0.7)'
                    };
                    return { 
                      scale: 1.05, 
                      boxShadow: `0 0 30px ${colors[modo] || 'rgba(107, 114, 128, 0.7)'}` 
                    };
                  };
                  
                  // Icono segun el modo
                  const getIcon = () => {
                    if (isLoading) {
                      return (
                        <motion.span
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                        >
                          ⏳
                        </motion.span>
                      );
                    }
                    switch (modo) {
                      case 'ENTREGAR_PLATO':
                        return (
                          <motion.span
                            animate={{ x: [0, 4, 0] }}
                            transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 0.8 }}
                          >
                            🚶
                          </motion.span>
                        );
                      case 'TOMAR_PLATO':
                        return <span>👆</span>;
                      case 'CAMBIAR_PLATO':
                        return <span>🔄</span>;
                      case 'DEJAR_PLATO':
                        return <span>↩️</span>;
                      case 'FINALIZAR_PLATO':
                        return (
                          <motion.span
                            animate={{ rotate: [0, 10, -10, 0] }}
                            transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 1 }}
                          >
                            ✓
                          </motion.span>
                        );
                      default:
                        return null;
                    }
                  };
                  
                  return (
                    <div className="flex flex-col gap-0">
                      {!(modo === 'FINALIZAR_PLATO' && hasPermission(PERMISO_ENTREGAR_PLATO_ENTERO_KDS) && entregarPlatoEnteroAbsoluto !== false) && (
                      <motion.button
                        onClick={handleBotonContextual}
                        disabled={!hayPlatosSeleccionados || modo === 'SIN_ACCION' || isLoading}
                        className={`px-6 py-3 font-bold rounded-lg text-lg shadow-lg flex items-center gap-2 ${getButtonStyles()}`}
                        whileHover={getHoverEffect()}
                        whileTap={hayPlatosSeleccionados && modo !== 'SIN_ACCION' && !isLoading ? { scale: 0.95 } : {}}
                        transition={{ type: "spring", stiffness: 400, damping: 17 }}
                        title={subMensaje || ''}
                      >
                        {getIcon()}
                        <span>{isLoading ? 'Procesando...' : mensaje}</span>
                      </motion.button>
                      )}
                      {subMensaje && hayPlatosSeleccionados && !isLoading && (
                        <span className="text-xs text-gray-400 mt-0.5 pl-1">{subMensaje}</span>
                      )}
                    </div>
                  );
                })()}

                {(() => {
                  const { modo, platos } = determinarAccionBoton();
                  const isLoading = isFinalizandoPlatos || isEntregandoPlatos || isEntregandoPlatoEntero || isPasandoABackup || procesamientoLoading;
                  const absoluto = entregarPlatoEnteroAbsoluto !== false;
                  let nSel = 0;
                  platoStates.forEach((e) => {
                    if (e === 'seleccionado' || e === 'entregando') nSel += 1;
                  });
                  const loteBackup = recolectarSeleccionConSiguienteBackup({ platoStates, comandas }, asignacionBackupSnapshot);
                  return (
                    <>
                    <BotonEntregarPlatoEntero
                      visible={hasPermission(PERMISO_ENTREGAR_PLATO_ENTERO_KDS)}
                      enabled={botonEntregarPlatoEnteroHabilitado(modo, { absoluto, haySeleccion: nSel > 0 })}
                      loading={isLoading}
                      nightMode={nightMode}
                      onClick={handleEntregarPlatoEntero}
                      count={nSel || platos?.length || 0}
                      absoluto={absoluto}
                    />
                    {(() => {
                      const paraCambiar = obtenerPlatosSeleccionadosInfo().filter((p) =>
                        p.estadoVisual === 'seleccionado' && p.procesandoPor?.cocineroId
                      );
                      if (!paraCambiar.length) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => handleDejarPlatos(paraCambiar)}
                          className="px-4 py-3 font-bold rounded-lg text-sm shadow-lg bg-amber-500 text-white"
                        >
                          {paraCambiar.length > 1 ? `Cambiar plato (${paraCambiar.length})` : 'Cambiar plato'}
                        </button>
                      );
                    })()}
                    <SelectorCantidadEntregaKds
                      visible={cantidadEntrega.visible}
                      nombre={cantidadEntrega.nombre}
                      value={cantidadEntrega.value}
                      max={cantidadEntrega.max}
                      nightMode={nightMode}
                      disabled={isLoading}
                      onMinus={cantidadEntrega.minus}
                      onPlus={cantidadEntrega.plus}
                      onMax={cantidadEntrega.maxAll}
                    />
                    <BotonPasarABackup
                      visible={loteBackup.length > 0}
                      enabled={loteBackup.length > 0}
                      loading={isLoading}
                      nightMode={nightMode}
                      onClick={handlePasarABackup}
                      count={loteBackup.length}
                    />
                    </>
                  );
                })()}

                {/* 2. Botón ACCIÓN COMANDA (3 estados: Tomar/Dejar/Finalizar) */}
                {(() => {
                  const todasListas = comandasSeleccionadasTienenTodosPlatosListos();
                  
                  // v7.4.1: Obtener la comanda relevante para el botón
                  // Prioridad:
                  // 1. Si hay una comanda seleccionada, usar esa
                  // 2. Si no hay selección, buscar la primera comanda tomada por el usuario actual
                  let comandaPrincipal = null;

                  // 1. Prioridad: comanda con estado activo en comandaStates (tomada por mí)
                  const comandaConEstado = Array.from(comandaStates.entries())
                    .find(([id, state]) => state === 'dejar' || state === 'finalizar');
                  if (comandaConEstado) {
                    comandaPrincipal = comandas.find(c => c._id === comandaConEstado[0]);
                  }

                  // 2. Si no hay estado activo, buscar en selectedOrders (comandas no tomadas)
                  if (!comandaPrincipal && selectedOrders.size === 1) {
                    comandaPrincipal = comandas.find(c => c._id === Array.from(selectedOrders)[0]);
                  }
                  
                  const progressInfo = comandaPrincipal 
                    ? getPlatosListosCount(comandaPrincipal._id)
                    : { listos: 0, total: 0 };
                  
                  // REGLA: Si todos los platos están listos, el auto-trigger ya cambió el status
                  if (todasListas && selectedOrders.size > 0) {
                    return (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="px-6 py-3 font-bold rounded-lg text-lg bg-green-500 text-white flex items-center gap-2"
                      >
                        <motion.span
                          animate={{ rotate: [0, 10, -10, 0] }}
                          transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 1 }}
                        >
                          ✓
                        </motion.span>
                        ¡Listo! Esperando mozos...
                      </motion.div>
                    );
                  }
                  
                  // v7.4: Determinar el estado de la comanda
                  const tomadaPorMi = comandaPrincipal?.procesandoPor?.cocineroId?.toString() === userId?.toString();
                  const tomadaPorOtro = comandaPrincipal?.procesandoPor?.cocineroId && 
                    comandaPrincipal.procesandoPor.cocineroId.toString() !== userId?.toString();
                  const comandaState = comandaPrincipal ? (comandaStates.get(comandaPrincipal._id) || 'normal') : 'normal';
                  
                  // Determinar la acción y estilo del botón
                  let buttonConfig = {
                    label: 'Finalizar Comanda',
                    color: 'bg-blue-600 hover:bg-blue-700',
                    action: handleFinalizarComandaCompletaGlobal,
                    visible: selectedOrders.size > 0 // Solo visible si hay selección para el modo batch
                  };
                  
                  // v7.4.1: Nueva lógica para el botón
                  if (comandaPrincipal) {
                    if (tomadaPorOtro) {
                      // Comanda tomada por otro - no mostrar botón
                      buttonConfig = {
                        label: `Tomada por ${comandaPrincipal.procesandoPor?.alias || 'otro'}`,
                        color: 'bg-gray-600 cursor-not-allowed',
                        action: () => {},
                        visible: true
                      };
                    } else if (!comandaPrincipal.procesandoPor?.cocineroId) {
                      // Comanda no tomada → "Tomar Comanda"
                      buttonConfig = {
                        label: `Tomar Comanda #${numeroComandaVisible(comandaPrincipal)}`,
                        color: 'bg-blue-600 hover:bg-blue-700',
                        action: () => handleTomarComanda(comandaPrincipal._id),
                        visible: true
                      };
                    } else if (tomadaPorMi) {
                      // Comanda tomada por mí - usar los 3 estados
                      if (comandaState === 'dejar') {
                        // Estado "dejar" (1er click): contorno rojo → botón "Dejar Comanda"
                        buttonConfig = {
                          label: `Dejar Comanda #${numeroComandaVisible(comandaPrincipal)}`,
                          color: 'bg-red-500 hover:bg-red-600',
                          action: () => handleDejarComanda(comandaPrincipal._id),
                          visible: true
                        };
                      } else if (comandaState === 'finalizar') {
                        // Estado "finalizar" (2do click): contorno verde → botón "Finalizar"
                        buttonConfig = {
                          label: `Finalizar #${numeroComandaVisible(comandaPrincipal)}`,
                          color: 'bg-green-600 hover:bg-green-700',
                          action: () => handleFinalizarComandaCard(comandaPrincipal._id),
                          visible: true
                        };
                      } else {
                        // Estado "normal" (inicial/3er click): sin contorno especial → SIN botón
                        // El usuario debe hacer click en la tarjeta para ciclar estados
                        buttonConfig = {
                          label: '',
                          color: '',
                          action: () => {},
                          visible: false
                        };
                      }
                    }
                  }
                  
                  // Si no hay comanda relevante y no hay selección, no mostrar el botón
                  if (!buttonConfig.visible) {
                    return null;
                  }
                  
                  const isDisabled = tomadaPorOtro;
                  
                  return (
                    <motion.button
                      onClick={buttonConfig.action}
                      disabled={isDisabled}
                      className={`px-6 py-3 font-bold rounded-lg text-lg shadow-lg flex items-center gap-2 ${
                        isDisabled
                          ? (nightMode ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-gray-300 text-gray-400 cursor-not-allowed')
                          : `${buttonConfig.color} text-white cursor-pointer`
                      }`}
                      whileHover={!isDisabled ? { 
                        scale: 1.05, 
                        boxShadow: "0 0 30px rgba(59, 130, 246, 0.7)" 
                      } : {}}
                      whileTap={!isDisabled ? { scale: 0.95 } : {}}
                      transition={{ type: "spring", stiffness: 400, damping: 17 }}
                    >
                      <span>{buttonConfig.label}</span>
                    </motion.button>
                  );
                })()}

                {/* 3. Botón REVERTIR: recoger, salió y entregado (no pagado) */}
                {(() => {
                  const totalReversibles = contarPlatosReversiblesKds(comandas);
                  return (
                    <motion.button
                      onClick={() => {
                        setPlatosChecked(new Map());
                        setShowRevertir(true);
                      }}
                      className={`px-4 py-2 ${bgButton} ${bgButtonHover} ${textButton} font-semibold rounded-lg text-sm shadow-md flex items-center gap-1`}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <FaUndo className="text-sm" />
                      REVERTIR{totalReversibles > 0 ? ` (${totalReversibles})` : ''}
                    </motion.button>
                  );
                })()}

                {showBtnEliminarPlato && (
                  <button
                    type="button"
                    onClick={abrirModalEliminarPlato}
                    className={`${clasesBotonEliminarKds(kdsVistaConfig)} shrink-0`}
                    style={estiloBotonEliminarKds(kdsVistaConfig)}
                    title={epaEliminarPlato ? 'Eliminar plato' : `${accionEliminarKds.label || 'Eliminar plato'} x${nEliminarPlatos}`}
                  >
                    {!epaEliminarPlato && <FaTrash className="text-sm" />}
                    {`${etiquetaBotonEliminarKds(accionEliminarKds, kdsVistaConfig)} x${nEliminarPlatos}`}
                  </button>
                )}

                {ocultarAnularEnTablasKds !== true && (() => {
                  const platosMarcados = getTotalPlatosMarcados();
                  const idMarcado = comandaIdDesdePlatosMarcados(platosChecked, platoStates);
                  const canAnular = selectedOrders.size === 1 || Boolean(idMarcado);

                  return (
                    <motion.button
                      onClick={() => {
                        if (selectedOrders.size !== 1 && idMarcado) {
                          setSelectedOrders(new Set([idMarcado]));
                        }
                        setShowAnularModal(true);
                      }}
                      disabled={!canAnular}
                      className={`px-4 py-2 font-semibold rounded-lg text-sm shadow-md flex items-center gap-1 ${
                        canAnular
                          ? 'bg-orange-600 hover:bg-orange-700 text-white cursor-pointer'
                          : nightMode ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-gray-300 text-gray-400 cursor-not-allowed'
                      }`}
                      whileHover={canAnular ? { scale: 1.05 } : {}}
                      whileTap={canAnular ? { scale: 0.95 } : {}}
                    >
                      ❌ ANULAR{platosMarcados > 0 ? ` (${platosMarcados})` : ''}
                    </motion.button>
                  );
                })()}

                {/* PARRAFO 2 - BOTÓN TOOLBAR v5.5: Prioridad Alta - Toggle según estado actual */}
                {(() => {
                  // Permiso: solo usuarios con ver-boton-prioridad-kds pueden ver el botón
                  if (!hasPermission('ver-boton-prioridad-kds')) return null;
                  // El rol viene del contexto de autenticación, no de localStorage
                  const hayEnEspera = enEspera.length > 0;
                  const isEnabled = hayEnEspera;
                  // Determinar si la comanda seleccionada ya tiene prioridad
                  let comandaSeleccionada = null;
                  if (selectedOrders.size === 1) {
                    comandaSeleccionada = comandas.find(c => c._id === Array.from(selectedOrders)[0]);
                  }
                  const tienePrioridad = comandaSeleccionada?.prioridadOrden > 0;
                  const bgColorDynamic = tienePrioridad 
                    ? 'bg-red-600 hover:bg-red-700' 
                    : 'bg-green-600 hover:bg-green-700';
                  return (
                    <motion.button
                      onClick={handlePrioridadAlta}
                      disabled={!isEnabled}
                      className={`px-4 py-2 font-semibold rounded-lg text-sm shadow-md flex items-center gap-1 ${
                        isEnabled
                          ? `${bgColorDynamic} text-white cursor-pointer`
                          : nightMode ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-gray-300 text-gray-400 cursor-not-allowed'
                      }`}
                      whileHover={isEnabled ? { scale: 1.05 } : {}}
                      whileTap={isEnabled ? { scale: 0.95 } : {}}
                    >
                      {tienePrioridad 
                        ? '❌ Quitar Prioridad' 
                        : `🚀 Prioridad ${selectedOrders.size === 1 ? '(1)' : hayEnEspera ? '(Auto)' : ''}`
                      }
                    </motion.button>
                  );
                })()}
              </div>

              <div className="flex items-center gap-2">
              {totalPages > 1 && (
                <div className="flex items-center gap-3">
                  <motion.button
                    onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                    disabled={currentPage === 0}
                    className={`px-4 py-2 ${bgButton} ${bgButtonHover} ${currentPage === 0 ? (nightMode ? 'disabled:bg-gray-900 disabled:text-gray-600' : 'disabled:bg-gray-400 disabled:text-gray-500') : ''} disabled:cursor-not-allowed ${textButton} font-semibold rounded-lg text-sm shadow-md`}
                    whileHover={{ scale: currentPage === 0 ? 1 : 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    ← PÁGINA {currentPage + 1}
                  </motion.button>
                  <div className={`${textMain} font-semibold text-sm`}>
                    de {totalPages}
                  </div>
                  <motion.button
                    onClick={() => setCurrentPage(Math.min(totalPages - 1, currentPage + 1))}
                    disabled={currentPage >= totalPages - 1}
                    className={`px-4 py-2 ${bgButton} ${bgButtonHover} ${currentPage >= totalPages - 1 ? (nightMode ? 'disabled:bg-gray-900 disabled:text-gray-600' : 'disabled:bg-gray-400 disabled:text-gray-500') : ''} disabled:cursor-not-allowed ${textButton} font-semibold rounded-lg text-sm shadow-md`}
                    whileHover={{ scale: currentPage >= totalPages - 1 ? 1 : 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    PÁGINA {currentPage + 2} →
                  </motion.button>
                </div>
              )}
              {totalPages <= 1 && (
                <div className={`${textSecondary} text-sm`}>
                  Página 1
                </div>
              )}
              {entregarPlatoEnteroAbsoluto !== false && hasPermission(PERMISO_ENTREGAR_PLATO_ENTERO_KDS) && (() => {
                const acc = determinarAccionBoton();
                if (acc.modo !== 'FINALIZAR_PLATO') return null;
                const cargando = isFinalizandoPlatos || isEntregandoPlatos || isEntregandoPlatoEntero;
                return (
                  <motion.button
                    type="button"
                    onClick={handleFinalizarPlatosGlobal}
                    disabled={cargando}
                    className="px-4 py-2 font-bold rounded-lg text-sm shadow-lg bg-green-600 text-white hover:bg-green-700"
                    title="Solo marcar el plato como listo"
                  >
                    {cargando ? 'Procesando...' : (acc.mensaje && acc.mensaje.startsWith('Finalizar') ? acc.mensaje : 'Finalizar plato')}
                  </motion.button>
                );
              })()}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modales */}
      {showConfig && (
        <ConfigModal
          config={config}
          nightMode={nightMode}
          onClose={() => setShowConfig(false)}
          onSave={(newConfig) => {
            setConfig(newConfig);
            setShowConfig(false);
          }}
        />
      )}

      {showReports && (
        <ReportsModal
          estadisticas={estadisticas}
          comandas={comandas}
          nightMode={nightMode}
          onClose={() => setShowReports(false)}
        />
      )}

      {showRevertir && (
        <RevertirModal
          nightMode={nightMode}
          onClose={() => setShowRevertir(false)}
          onRevertir={obtenerComandas}
        />
      )}

      {/* F1: Historial de comandas (entregadas / parciales) */}
      {showHistorial && (
        <HistorialModal
          nightMode={nightMode}
          getToken={getToken}
          socket={cocinaSocket}
          onClose={() => setShowHistorial(false)}
        />
      )}

      <TomarCocineroModal
        isOpen={cambiarCocineroKds.abierto}
        onClose={cambiarCocineroKds.cerrar}
        cocineros={cambiarCocineroKds.cocineros}
        loading={cambiarCocineroKds.loadingCocineros}
        procesando={cambiarCocineroKds.procesando}
        onConfirmar={cambiarCocineroKds.confirmar}
        platosSeleccionados={cambiarCocineroKds.platos}
        usuarioActual={cambiarCocineroKds.usuarioActual}
        modo="cambiar"
      />

      {/* Dejar comanda / auditoría (platos usan CAMBIAR PLATO) */}
      <DejarPlatoModal
        isOpen={showDejarModal}
        onClose={() => {
          setShowDejarModal(false);
          setDejarMotivo('');
          setPlatosPendientesDejar([]);
        }}
        onConfirm={(motivo) => {
          ejecutarDejarPlatos(motivo);
        }}
        platos={platosPendientesDejar}
        nightMode={nightMode}
        loading={dejarLoading}
      />

      <EliminarPlatoTablaModal
        open={showEliminarTabla}
        nightMode={nightMode}
        comandas={todasComandas}
        puedePlatos={hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA) || userRole === 'admin'}
        puedeComanda={hasPermission(PERMISO_ELIMINAR_COMANDAS_COCINA) || userRole === 'admin'}
        usarNombreCocina={usarNombreCocinaEnTablaKds}
        loading={eliminarPlatoLoading}
        onClose={() => setShowEliminarTabla(false)}
        onConfirmar={({ comandaId, indices, motivo, cantidades }) => handleEliminarPlatosKds(motivo, { comandaId, indices, cantidades })}
      />

      <EliminarPlatoKdsModal
        open={showEliminarPlatoModal}
        nightMode={nightMode}
        titulo={accionEliminarKds.label || 'Eliminar plato'}
        platos={platosResumenEliminar}
        motivo={eliminarPlatoMotivo}
        onMotivoChange={setEliminarPlatoMotivo}
        loading={eliminarPlatoLoading}
        puedeAjustarCantidad={hasPermission(PERMISO_ELIMINAR_PLATOS_COCINA) || userRole === 'admin'}
        onCancel={() => {
          setShowEliminarPlatoModal(false);
          setEliminarPlatoMotivo('');
        }}
        onConfirm={(motivo, extra) => handleEliminarPlatosKds(motivo, extra)}
      />

      {/* 🔥 NUEVO: Modal de Anulación desde Cocina */}
      <AnimatePresence>
        {showAnularModal && (
          <motion.div 
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-[11000]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setShowAnularModal(false)}
          >
            <motion.div 
              className={`${nightMode ? 'bg-gray-800' : 'bg-white'} rounded-lg p-6 max-w-md w-full mx-4 shadow-2xl border ${borderMain}`}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className={`text-xl font-bold ${textMain} mb-4 flex items-center gap-2`}>
                ❌ Anular Plato(s) desde Cocina
              </h2>
              
              {/* Motivo de anulación */}
              <div className="mb-4">
                <label className={`block text-sm font-medium ${textSecondary} mb-2`}>
                  Motivo de anulación *
                </label>
                <select
                  value={anularMotivo}
                  onChange={(e) => setAnularMotivo(e.target.value)}
                  className={`w-full p-3 rounded-lg border ${nightMode ? 'bg-gray-700 border-gray-600 text-white' : 'bg-white border-gray-300 text-gray-900'}`}
                >
                  <option value="">Seleccione un motivo...</option>
                  <option value="producto_roto">Producto roto/deteriorado</option>
                  <option value="insumo_agotado">Insumo agotado</option>
                  <option value="error_preparacion">Error de preparación</option>
                  <option value="cliente_cancelo">Cliente canceló el pedido</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
              
              {/* Observaciones */}
              <div className="mb-6">
                <label className={`block text-sm font-medium ${textSecondary} mb-2`}>
                  Observaciones (opcional)
                </label>
                <textarea
                  value={anularObservaciones}
                  onChange={(e) => setAnularObservaciones(e.target.value)}
                  placeholder="Detalles adicionales..."
                  maxLength={200}
                  rows={3}
                  className={`w-full p-3 rounded-lg border ${nightMode ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400' : 'bg-white border-gray-300 text-gray-900 placeholder-gray-500'}`}
                />
                <p className={`text-xs ${textSecondary} mt-1`}>
                  {anularObservaciones.length}/200 caracteres
                </p>
              </div>
              
              {/* Resumen de platos a anular */}
              {(() => {
                const platosMarcados = [];
                platosChecked.forEach((checked, key) => {
                  if (checked && selectedOrders.size === 1) {
                    const comandaId = Array.from(selectedOrders)[0];
                    const [cid, platoIdx] = key.split('-');
                    if (cid === comandaId) {
                      const comanda = comandas.find(c => c._id === comandaId);
                      const plato = comanda?.platos?.[parseInt(platoIdx)];
                      if (plato) {
                        platosMarcados.push({
                          nombre: plato.plato?.nombre || 'Sin nombre',
                          cantidad: comanda?.cantidades?.[parseInt(platoIdx)] || 1
                        });
                      }
                    }
                  }
                });
                
                if (platosMarcados.length > 0) {
                  return (
                    <div className={`mb-4 p-3 rounded-lg ${nightMode ? 'bg-orange-900/30' : 'bg-orange-50'}`}>
                      <p className={`text-sm font-medium ${nightMode ? 'text-orange-300' : 'text-orange-700'} mb-2`}>
                        Platos seleccionados para anular:
                      </p>
                      <ul className={`text-sm ${nightMode ? 'text-orange-200' : 'text-orange-800'}`}>
                        {platosMarcados.map((p, i) => (
                          <li key={i}>• {p.cantidad}x {p.nombre}</li>
                        ))}
                      </ul>
                    </div>
                  );
                }
                return null;
              })()}
              
              {/* Botones */}
              <div className="flex gap-3">
                <button
                  onClick={handleAnularPlato}
                  disabled={!anularMotivo || anularLoading}
                  className={`flex-1 font-semibold py-2.5 px-6 rounded-lg transition-all duration-150 shadow-md hover:shadow-lg active:scale-95 ${
                    anularMotivo && !anularLoading
                      ? 'bg-orange-600 hover:bg-orange-700 text-white'
                      : 'bg-gray-400 text-gray-200 cursor-not-allowed'
                  }`}
                >
                  {anularLoading ? 'Procesando...' : 'Anular Plato(s)'}
                </button>
                <button
                  onClick={handleAnularComandaCompleta}
                  disabled={!anularMotivo || anularLoading}
                  className={`flex-1 font-semibold py-2.5 px-6 rounded-lg transition-all duration-150 shadow-md hover:shadow-lg active:scale-95 ${
                    anularMotivo && !anularLoading
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-gray-400 text-gray-200 cursor-not-allowed'
                  }`}
                >
                  {anularLoading ? 'Procesando...' : 'Anular Toda la Comanda'}
                </button>
              </div>
              
              <button
                onClick={() => {
                  setShowAnularModal(false);
                  setAnularMotivo('');
                  setAnularObservaciones('');
                }}
                className={`w-full mt-3 py-2 px-4 rounded-lg ${nightMode ? 'bg-gray-700 hover:bg-gray-600 text-gray-300' : 'bg-gray-200 hover:bg-gray-300 text-gray-700'} font-medium transition-colors`}
              >
                Cancelar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 🔥 NUEVO: Modal de Dejar Plato con motivo para auditoría */}
      <AnimatePresence>
        {showDejarModal && (
          <motion.div 
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setShowDejarModal(false)}
          >
            <motion.div 
              className={`${nightMode ? 'bg-gray-800' : 'bg-white'} rounded-lg p-6 max-w-md w-full mx-4 shadow-2xl border-2 border-yellow-500`}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">↩️</span>
                <h2 className={`text-xl font-bold ${textMain}`}>Dejar Plato</h2>
              </div>
              
              <p className={`${textSecondary} text-sm mb-4`}>
                Vas a liberar <span className="font-bold text-yellow-400">{platosPendientesDejar.length}</span> plato{platosPendientesDejar.length > 1 ? 's' : ''} para que otro cocinero pueda tomarlo{platosPendientesDejar.length > 1 ? 's' : ''}.
              </p>
              
              <div className="bg-yellow-900/20 border border-yellow-500/30 rounded-lg p-3 mb-4">
                <p className="text-xs text-yellow-300">
                  ⚠️ Esta acción quedará registrada en auditoría con el motivo que indiques.
                </p>
              </div>
              
              <div className="mb-4">
                <label className={`block text-sm font-semibold ${textMain} mb-2`}>
                  Motivo para dejar el plato <span className="text-red-400">*</span>
                </label>
                <select
                  value={dejarMotivo}
                  onChange={(e) => setDejarMotivo(e.target.value)}
                  className={`w-full p-3 rounded-lg ${nightMode ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-900'} border ${nightMode ? 'border-gray-600' : 'border-gray-300'} focus:border-yellow-500 focus:outline-none`}
                >
                  <option value="">Seleccione un motivo...</option>
                  <option value="cambio_orden">Cambio de orden/prioridad</option>
                  <option value="falta_insumos">Falta de insumos</option>
                  <option value="error_toma">Error al tomar el plato</option>
                  <option value="solicitud_cliente">Solicitud del cliente</option>
                  <option value="emergencia">Emergencia</option>
                  <option value="otro">Otro motivo</option>
                </select>
              </div>
              
              {dejarMotivo.startsWith('otro') && (
                <div className="mb-4">
                  <label className={`block text-sm font-semibold ${textMain} mb-2`}>
                    Especifique el motivo <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={dejarMotivo === 'otro' ? '' : dejarMotivo.replace('otro: ', '')}
                    onChange={(e) => setDejarMotivo(`otro: ${e.target.value}`)}
                    placeholder="Describa el motivo..."
                    className={`w-full p-3 rounded-lg ${nightMode ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-900'} border ${nightMode ? 'border-gray-600' : 'border-gray-300'} focus:border-yellow-500 focus:outline-none`}
                  />
                </div>
              )}
              
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowDejarModal(false);
                    setDejarMotivo('');
                    setPlatosPendientesDejar([]);
                  }}
                  className={`flex-1 font-semibold py-2.5 px-6 rounded-lg transition-all duration-150 shadow-md hover:shadow-lg active:scale-95 ${nightMode ? 'bg-gray-600 hover:bg-gray-700 text-white' : 'bg-gray-300 hover:bg-gray-400 text-gray-800'}`}
                >
                  Cancelar
                </button>
                <button
                  onClick={ejecutarDejarPlatos}
                  disabled={!dejarMotivo || dejarLoading}
                  className={`flex-1 font-semibold py-2.5 px-6 rounded-lg transition-all duration-150 shadow-md hover:shadow-lg active:scale-95 ${
                    dejarMotivo && !dejarLoading
                      ? 'bg-yellow-600 hover:bg-yellow-700 text-white'
                      : 'bg-gray-400 text-gray-200 cursor-not-allowed'
                  }`}
                >
                  {dejarLoading ? 'Procesando...' : 'Dejar Plato'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 🔥 v7.4.1: Modal de Dejar Comanda con motivo para auditoría */}
      <AnimatePresence>
        {showDejarComandaModal && (() => {
          // Obtener la comanda y sus platos tomados por el usuario actual
          const comanda = comandas.find(c => c._id === comandaPendienteDejar);
          const platosTomados = comanda?.platos?.filter(p => 
            p.procesandoPor?.cocineroId?.toString() === userId?.toString() && !p.eliminado && !p.anulado
          ) || [];
          const totalPlatos = platosTomados.length;
          
          return (
          <motion.div 
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setShowDejarComandaModal(false)}
          >
            <motion.div 
              className={`${nightMode ? 'bg-gray-800' : 'bg-white'} rounded-lg p-6 max-w-lg w-full mx-4 shadow-2xl border-2 border-red-500 max-h-[80vh] overflow-y-auto`}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">↩️</span>
                <h2 className={`text-xl font-bold ${textMain}`}>Dejar Comanda</h2>
                {comanda && (
                  <span className={`ml-auto text-sm font-semibold ${nightMode ? 'text-gray-400' : 'text-gray-600'}`}>
                    #{numeroComandaVisible(comanda)}
                  </span>
                )}
              </div>
              
              <p className={`${textSecondary} text-sm mb-4`}>
                Vas a liberar <span className="font-bold text-red-400">{totalPlatos}</span> plato{totalPlatos !== 1 ? 's' : ''} para que otro cocinero pueda tomarlo{totalPlatos !== 1 ? 's' : ''}.
              </p>
              
              {/* Lista de platos a liberar */}
              {platosTomados.length > 0 && (
                <div className="mb-4">
                  <label className={`block text-sm font-semibold ${textMain} mb-2`}>
                    Platos que se liberarán:
                  </label>
                  <div className={`rounded-lg border ${nightMode ? 'bg-gray-900 border-gray-700' : 'bg-gray-50 border-gray-200'} max-h-40 overflow-y-auto`}>
                    {platosTomados.map((plato, idx) => {
                      const nombre = obtenerNombreDisplayCocina(plato, {
                        habilitadoEnKds: usarNombreCocinaEnTablaKds
                      }) || 'Plato sin nombre';
                      const cantidad = comanda?.cantidades?.[resolverIndicePlato(comanda, plato)] || 1;
                      return (
                        <div 
                          key={idx}
                          className={`flex items-center justify-between px-3 py-2 ${idx < platosTomados.length - 1 ? `border-b ${nightMode ? 'border-gray-700' : 'border-gray-200'}` : ''}`}
                        >
                          <span className={`text-sm ${nightMode ? 'text-gray-300' : 'text-gray-700'}`}>
                            {nombre}
                          </span>
                          {cantidad > 1 && (
                            <span className={`text-xs font-semibold ${nightMode ? 'text-gray-500' : 'text-gray-400'}`}>
                              x{cantidad}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              
              <div className="bg-red-900/20 border border-red-500/30 rounded-lg p-3 mb-4">
                <p className="text-xs text-red-300">
                  ⚠️ Esta acción quedará registrada en auditoría con el motivo que indiques.
                </p>
              </div>
              
              <div className="mb-4">
                <label className={`block text-sm font-semibold ${textMain} mb-2`}>
                  Motivo para dejar la comanda <span className="text-red-400">*</span>
                </label>
                <select
                  value={dejarComandaMotivo}
                  onChange={(e) => setDejarComandaMotivo(e.target.value)}
                  className={`w-full p-3 rounded-lg ${nightMode ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-900'} border ${nightMode ? 'border-gray-600' : 'border-gray-300'} focus:border-red-500 focus:outline-none`}
                >
                  <option value="">Seleccione un motivo...</option>
                  <option value="cambio_prioridad">Cambio de prioridad</option>
                  <option value="falta_insumos">Falta de insumos</option>
                  <option value="error_toma">Error al tomar la comanda</option>
                  <option value="solicitud_cliente">Solicitud del cliente</option>
                  <option value="emergencia">Emergencia</option>
                  <option value="cambio_turno">Cambio de turno</option>
                  <option value="otro">Otro motivo</option>
                </select>
              </div>
              
              {dejarComandaMotivo === 'otro' && (
                <div className="mb-4">
                  <label className={`block text-sm font-semibold ${textMain} mb-2`}>
                    Especifique el motivo <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={dejarComandaMotivo === 'otro' ? '' : dejarComandaMotivo}
                    onChange={(e) => setDejarComandaMotivo(`otro: ${e.target.value}`)}
                    placeholder="Describa el motivo..."
                    className={`w-full p-3 rounded-lg ${nightMode ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-900'} border ${nightMode ? 'border-gray-600' : 'border-gray-300'} focus:border-red-500 focus:outline-none`}
                  />
                </div>
              )}
              
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowDejarComandaModal(false);
                    setDejarComandaMotivo('');
                    setComandaPendienteDejar(null);
                  }}
                  className={`flex-1 font-semibold py-2.5 px-6 rounded-lg transition-all duration-150 shadow-md hover:shadow-lg active:scale-95 ${nightMode ? 'bg-gray-600 hover:bg-gray-700 text-white' : 'bg-gray-300 hover:bg-gray-400 text-gray-800'}`}
                >
                  Cancelar
                </button>
                <button
                  onClick={ejecutarDejarComanda}
                  disabled={!dejarComandaMotivo || dejarComandaLoading}
                  className={`flex-1 font-semibold py-2.5 px-6 rounded-lg transition-all duration-150 shadow-md hover:shadow-lg active:scale-95 ${
                    dejarComandaMotivo && !dejarComandaLoading
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-gray-400 text-gray-200 cursor-not-allowed'
                  }`}
                >
                  {dejarComandaLoading ? 'Procesando...' : 'Dejar Comanda'}
                </button>
              </div>
            </motion.div>
          </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Modal de confirmación ENTREGADO - Mejorado con Framer Motion */}
      <AnimatePresence>
        {showEntregadoConfirm && (
          <motion.div 
            className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setShowEntregadoConfirm(false)}
          >
            <motion.div 
              className={`${nightMode ? 'bg-gray-800' : 'bg-white'} rounded-lg p-6 max-w-md w-full mx-4 shadow-2xl border ${borderMain}`}
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
            <h2 className={`text-xl font-bold ${textMain} mb-3`}>¿Marcar como entregado?</h2>
            <p className={`${textSecondary} text-sm mb-6`}>
              Se marcarán <span className="font-bold text-yellow-400">{selectedOrders.size}</span> comanda(s) como entregada(s). Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3">
              <button
                onClick={marcarEntregadas}
                className="flex-1 bg-green-600 hover:bg-green-700 active:bg-green-800 text-white font-semibold py-2.5 px-6 rounded-lg transition-all duration-150 shadow-md hover:shadow-lg active:scale-95"
              >
                Confirmar
              </button>
              <button
                onClick={() => setShowEntregadoConfirm(false)}
                className={`flex-1 ${nightMode ? 'bg-gray-600 hover:bg-gray-700 active:bg-gray-800' : 'bg-gray-300 hover:bg-gray-400 active:bg-gray-500'} text-white font-semibold py-2.5 px-6 rounded-lg transition-all duration-150 shadow-md hover:shadow-lg active:scale-95`}
              >
                Cancelar
              </button>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.8 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className={`fixed bottom-24 left-1/2 transform -translate-x-1/2 z-50 px-6 py-4 rounded-lg shadow-2xl ${
              toastMessage.type === 'success' 
                ? 'bg-green-500 text-white' 
                : toastMessage.type === 'error'
                ? 'bg-red-500 text-white'
                : 'bg-blue-500 text-white'
            } ${toastMessage.cerrable ? 'cursor-pointer' : ''}`}
            style={{ fontFamily: 'Arial, sans-serif' }}
            onClick={toastMessage.cerrable ? () => setToastMessage(null) : undefined}
            title={toastMessage.cerrable ? 'Clic para ocultar' : undefined}
          >
            <div className="flex items-center gap-3">
              {toastMessage.type === 'success' && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 15 }}
                  className="text-2xl"
                >
                  ✓
                </motion.span>
              )}
              <span className="font-bold text-lg">{toastMessage.message}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
    </div>
  );
};

// Componente de tarjeta de comanda estilo SICAR (Grid 5x2)
const SicarComandaCard = ({ 
  comanda, 
  tiempo, 
  tiempoFormateado = TEXTO_CRONOMETRO_CERO,
  getColorAlerta, 
  onListo,
  estadoColumna,
  comandaId,
  isNew,
  alertYellowMinutes,
  alertRedMinutes,
  isSelected,
  onToggleSelect,
  fontSize = 15,
  platoStates,
  setPlatoStates,
  cardNumber = 1,
  nightMode = true,
  platosEliminados = [], // Mantener para compatibilidad, pero usar historialPlatos
  platosChecked = new Map(),
  togglePlatoCheck = () => {},
  usuarioActualId = null, // Para el sistema multi-cocinero
  // v7.4: Props para el sistema de 3 estados de comanda
  comandaStates,
  setComandaStates,
  onTomarComanda,
  onDejarComanda,
  onFinalizarComanda,
  obtenerNombreMesa, // Función helper para obtener nombre de mesa
  puedeMarcarAjeno = false,
  // 🔥 BÚSQUEDA: props explícitas para que la tarjeta no dependa de
  // comanda.platosFiltrados (que puede perderse en re-renders / sockets)
  hayBusquedaActiva = false,
  platosVisiblesBusqueda = null,
  usarNombreCocinaEnTablaKds = false,
  permitirGuarnicionesSeparadas = false,
  agrupacionOn = false,
  tiemposGuarnicion = null,
  juntarGuarnicionesVisualKds = true,
}) => {
  const { config: kdsMozoConfig } = useConfig();
  const cocinaCfg = useConfiguracionCocina();
  const colorLetraMozo = colorLetraDeComanda(comanda);
  const estiloMozo = estiloMozoNombreKds(kdsMozoConfig, {
    fondoOverride: resolverFondoNombreMozo({
      colorPerfil: colorPerfilDeComanda(comanda),
      configCocina: cocinaCfg,
      configVista: kdsMozoConfig,
    }),
    colorOverride: colorLetraMozo,
  });
  const reglasTipo = useTiposPlatoReglas();
  const estiloHeader = resolverEstiloHeaderTarjetaComanda(
    { ...kdsMozoConfig, headerTarjetaEstilo: 'aprovechador' },
    { forzarCompacto: true }
  );
  const padHeader = paddingHeaderTarjetaKds(estiloHeader);
  const colorBarraMozo = colorBarraSuperiorMozo({
    config: kdsMozoConfig,
    configCocina: cocinaCfg,
    colorPerfil: colorPerfilDeComanda(comanda),
  });
  // 🔥 AUDITORÍA: Obtener platos eliminados del historialPlatos de la comanda
  // CORREGIDO: Excluir platos que fueron anulados desde cocina (se muestran en sección separada)
  const platosEliminadosHistorial = React.useMemo(() => {
    if (!comanda.historialPlatos || !Array.isArray(comanda.historialPlatos)) {
      return [];
    }
    
    // Obtener IDs de platos anulados para excluirlos de la lista de eliminados
    const platosAnuladosIds = new Set(
      (comanda.platos || [])
        .filter(p => p.anulado === true)
        .map(p => p.platoId?.toString())
    );
    
    return comanda.historialPlatos
      .filter(h => h.estado === 'eliminado' && !platosAnuladosIds.has(h.platoId?.toString()))
      .map(h => {
        // Intentar obtener el nombre desde diferentes fuentes
        let nombre = h.nombreOriginal;
        
        // Si no hay nombreOriginal o es un placeholder, intentar desde otros campos
        if (!nombre || nombre === 'Plato desconocido' || nombre === 'Sin nombre' || nombre === 'Plato eliminado' || nombre.startsWith('Plato #')) {
          // Intentar buscar en el plato original si está disponible
          if (h.plato && typeof h.plato === 'object' && h.plato.nombre) {
            nombre = h.plato.nombre;
          } else if (h.nombre) {
            nombre = h.nombre;
          } else {
            // Si aún no hay nombre, intentar buscarlo desde la API
            // Por ahora, mostrar un mensaje indicando que se está cargando
            nombre = null; // Marcar como pendiente de carga
          }
        }
        
        // Obtener nombre del mozo desde usuario (puede ser ObjectId o objeto populado)
        let nombreMozo = null;
        if (h.usuario) {
          if (typeof h.usuario === 'object' && h.usuario.name) {
            nombreMozo = h.usuario.name;
          } else if (typeof h.usuario === 'object' && h.usuario.nombre) {
            nombreMozo = h.usuario.nombre;
          } else if (h.nombreMozo) {
            nombreMozo = h.nombreMozo;
          }
        }
        
        return {
          platoId: h.platoId,
          nombre: nombre, // Puede ser null si no se encontró
          cantidad: (Number(h.cantidadOriginal) > Number(h.cantidadFinal) && h.cantidadFinal != null) ? (Number(h.cantidadOriginal) - Number(h.cantidadFinal)) : (h.cantidadEliminada || h.cantidadOriginal || h.cantidad || 1),
          motivo: h.motivo || 'Eliminado',
          timestamp: h.timestamp || new Date(),
          usuario: h.usuario,
          nombreMozo: nombreMozo || 'Mozo',
          necesitaBuscarNombre: !nombre || nombre.startsWith('Plato #')
        };
      });
  }, [comanda.historialPlatos, comanda.platos]);
  
  // 🔥 AUDITORÍA: Buscar nombres faltantes desde la API si es necesario
  const [nombresPlatos, setNombresPlatos] = React.useState(new Map());
  
  React.useEffect(() => {
    const buscarNombresFaltantes = async () => {
      const platosSinNombre = platosEliminadosHistorial.filter(p => p.necesitaBuscarNombre && p.platoId);
      
      if (platosSinNombre.length === 0) return;
      
      // Buscar nombres desde la API
      for (const plato of platosSinNombre) {
        if (nombresPlatos.has(plato.platoId)) continue; // Ya se buscó
        
        try {
          // Usar getApiUrl importado al inicio del archivo
          const apiUrl = getApiUrl();
          const baseUrl = apiUrl.replace('/api/comanda', '');
          
          // Buscar el plato por ID
          const response = await fetch(`${baseUrl}/api/platos/${plato.platoId}`);
          if (response.ok) {
            const platoData = await response.json();
            if (platoData && platoData.nombre) {
              setNombresPlatos(prev => new Map(prev).set(plato.platoId, platoData.nombre));
              console.log(`✅ Nombre obtenido desde API: platoId=${plato.platoId}, nombre=${platoData.nombre}`);
            }
          }
        } catch (error) {
          console.warn(`⚠️ No se pudo obtener nombre del plato ${plato.platoId}:`, error);
        }
      }
    };
    
    buscarNombresFaltantes();
  }, [platosEliminadosHistorial, nombresPlatos]);
  
  // Combinar nombres obtenidos con los platos eliminados
  const platosEliminadosConNombres = platosEliminadosHistorial.map(p => ({
    ...p,
    nombre: p.nombre || nombresPlatos.get(p.platoId) || `Plato #${p.platoId || 'N/A'}`
  }));
  
  // Usar historialPlatos si está disponible, sino usar el prop platosEliminados
  const platosEliminadosFinal = platosEliminadosConNombres.length > 0 
    ? platosEliminadosConNombres 
    : platosEliminados;
  // Calcular color de fondo según tiempo (actualizado en tiempo real) - Colores mejorados
  const headerReserva = clasesHeaderReservaKds(comanda, kdsMozoConfig);
  const [minutosActuales, setMinutosActuales] = useState(tiempo.minutos);
  const [bgColor, setBgColor] = useState(headerReserva ? '' : "bg-gray-500");
  const [borderColor, setBorderColor] = useState(headerReserva ? '' : "border-gray-500");

  useEffect(() => {
    const interval = setInterval(() => {
      const inicio = instanteInicioCocinaComanda(comanda);
      if (!inicio) return;
      const ahora = moment().tz("America/Lima");
      const creacion = moment(inicio).tz("America/Lima");
      const diffMinutos = ahora.diff(creacion, "minutes");
      setMinutosActuales(diffMinutos);
      
      if (headerReserva) {
        setBgColor('');
        setBorderColor('');
        return;
      }
      // Actualizar colores según tiempo - Borde y encabezado con el mismo color
      if (diffMinutos >= alertRedMinutes) {
        setBgColor("bg-red-700");
        setBorderColor("border-red-700");
      } else if (diffMinutos >= alertYellowMinutes) {
        setBgColor("bg-yellow-600");
        setBorderColor("border-yellow-600");
      } else {
        setBgColor("bg-gray-500");
        setBorderColor("border-gray-500");
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [comanda.createdAt, comanda.prioridadOrden, comanda.origenCreacion, comanda.origenReserva, alertYellowMinutes, alertRedMinutes, headerReserva]);

  // Inicializar colores - Borde y encabezado con el mismo color
  useEffect(() => {
    if (headerReserva) {
      setBgColor('');
      setBorderColor('');
      return;
    }
    if (minutosActuales >= alertRedMinutes) {
      setBgColor("bg-red-700");
      setBorderColor("border-red-700");
    } else if (minutosActuales >= alertYellowMinutes) {
      setBgColor("bg-yellow-600");
      setBorderColor("border-yellow-600");
    } else {
      setBgColor("bg-gray-500");
      setBorderColor("border-gray-500");
    }
  }, [minutosActuales, alertYellowMinutes, alertRedMinutes, headerReserva]);


  // Agrupar platos en dos secciones: EN PREPARACIÓN y PLATOS LISTOS
  // 🔥 NUEVO: También filtrar platos anulados
  // 🔥 BÚSQUEDA: Cuando hay búsqueda activa, usar platosVisiblesBusqueda (vía props)
  // en lugar de comanda.platosFiltrados. Esto evita pérdida de datos en re-renders.
  const { platosPreparacion, platosListos, platosAnulados, totalPlatos } = React.useMemo(() => {
    // Determinar la fuente de platos y el estado de búsqueda.
    // Prioridad: props explícitas (hayBusquedaActiva + platosVisiblesBusqueda)
    //            > comanda.platosFiltrados (legacy)
    //            > comanda.platos (sin búsqueda)
    const tienePlatosVisiblesBusqueda = Array.isArray(platosVisiblesBusqueda)
      && platosVisiblesBusqueda.length > 0;
    const hayBusquedaActivaLocal = hayBusquedaActiva === true
      || (Array.isArray(comanda.platosFiltrados) && comanda.platosFiltrados.length > 0);

    let platosBase;
    if (hayBusquedaActivaLocal && tienePlatosVisiblesBusqueda) {
      platosBase = platosVisiblesBusqueda;
    } else if (hayBusquedaActivaLocal && Array.isArray(comanda.platosFiltrados)) {
      platosBase = comanda.platosFiltrados;
    } else {
      platosBase = comanda.platos || [];
    }

    // Usar helper compartido para extraer nombre de forma consistente con el hook
    const platosConNombre = platosBase.filter(p => {
      const nombre = obtenerNombrePlato(p);
      return nombre.length > 0 && !p.eliminado && !p.anulado;
    });

    let preparacion;
    let listos;

    // Búsqueda activa o no, los platos deben clasificarse por su estado REAL.
    // Antes, cuando había búsqueda, se forzaba TODO a 'preparacion' para poder
    // ver coincidencias incluso en estados terminales (salio/entregado/pagado).
    // Esto causaba que un plato en estado 'recoger' (Listo) se mostrara como
    // 'en_espera' (En Preparación). Ahora el hook useBuscadorPlatos ya excluye
    // los estados terminales del resultado, así que podemos clasificar normally.
    preparacion = platosConNombre.filter(p => {
      if (platoRetenidoFueraDeCocina(p)) return false;
      const estado = p.estado || "en_espera";
      return estado === "en_espera" || estado === "ingresante" || estado === "pedido";
    });

    // REGLA COCINA: Solo platos en "recoger" (listos para que mozo recoga). No mostrar entregado/pagado.
    listos = platosConNombre.filter(p => {
      const estado = (p.estado || "en_espera").toLowerCase();
      return estado === "recoger";
    });

    // 🔥 NUEVO: Platos anulados desde cocina
    const anulados = (comanda.platos || []).filter(p => {
      return p.anulado === true;
    });

    return {
      platosPreparacion: preparacion,
      platosListos: listos,
      platosAnulados: anulados,
      totalPlatos: platosConNombre.length
    };
  }, [comanda.platos, comanda.platosFiltrados, hayBusquedaActiva, platosVisiblesBusqueda]);

  const etiquetasPrep = React.useMemo(
    () => etiquetasTipoPreparacionKds(platosPreparacion, reglasTipo),
    [platosPreparacion, reglasTipo]
  );

  // Filtrar platos por estado según columna (mantener para compatibilidad)
  const platosFiltrados = comanda.platos?.filter(p => {
    // VALIDACIÓN CRÍTICA: Solo incluir platos que tengan nombre cargado completamente
    const platoObj = p.plato || p;
    const nombre = platoObj?.nombre || p?.nombre;
    const tieneNombre = nombre && nombre.trim().length > 0;
    
    if (!tieneNombre) {
      console.warn(`⚠️ Plato sin nombre filtrado en comanda #${numeroComandaVisible(comanda)}`);
      return false;
    }
    
    // Filtrar por estado
    const estado = p.estado || "en_espera";
    if (estadoColumna === "en_espera") return estado === "en_espera" || estado === "ingresante";
    if (estadoColumna === "recoger") return estado === "recoger";
    return true;
  }) || [];

  // Obtener el estado visual actual de un plato: 'normal' | 'procesando' | 'seleccionado'
  const getPlatoStatus = (platoId) => {
    const platoKey = `${comandaId}-${platoId}`;
    return platoStates.get(platoKey) || 'normal';
  };

  // Variables de color según modo nocturno para el área de platos
  // En modo nocturno: fondo oscuro, texto claro
  // En modo claro: fondo claro, texto oscuro
  const bgPlatos = nightMode ? "bg-gray-800" : "bg-white";
  const varsScrollPlatos = varsScrollPlatosKds(kdsMozoConfig, nightMode);
  const bgBarPrep = headerReserva
    ? 'bg-black/20 hover:bg-black/25 active:bg-black/30 border-black/20'
    : (nightMode ? 'bg-gray-700 hover:bg-gray-600 active:bg-gray-500 border-gray-600' : 'bg-gray-200 hover:bg-gray-300 active:bg-gray-400 border-gray-300');
  const textBarPrep = headerReserva
    ? 'text-white'
    : (nightMode ? 'text-gray-200' : 'text-gray-800');
  const textPlatos = nightMode ? "text-white" : "text-gray-900";
  const textPlatosHover = nightMode ? "hover:bg-gray-700" : "hover:bg-gray-100";
  // Colores para estado preparando (amarillo)
  const textPlatosPreparing = nightMode ? "text-yellow-300" : "text-yellow-700";
  // Colores para estado completado (verde)
  const textPlatosCompleted = nightMode ? "text-green-400" : "text-green-700";
  const bgBadgeEspera = nightMode ? "bg-gray-700" : "bg-white";
  const textBadgeEspera = nightMode ? "text-white" : "text-black";

  // Los botones PREPARAR y SIN STOCK fueron eliminados
  // Ahora se usa la función FINALIZAR de la barra inferior

  // v7.4: Determinar el estado visual de la comanda para el contorno
  const tomadaPorMi = comanda.procesandoPor?.cocineroId?.toString() === usuarioActualId?.toString();
  const comandaState = comandaStates?.get(comandaId) || 'normal';
  const esDesdeDashboard = comanda.origenCreacion === 'dashboard';
  
  // Determinar el color del contorno según el estado
  let borderStyle = '2px solid';
  let shadowStyle = '0 8px 32px rgba(0, 0, 0, 0.3)';
  let backgroundStyle = undefined;

  if (tomadaPorMi) {
    if (comandaState === 'dejar') {
      // Estado DEJAR: contorno rojo
      borderStyle = '4px solid #ef4444';
      shadowStyle = '0 8px 32px rgba(239, 68, 68, 0.5)';
      backgroundStyle = `linear-gradient(135deg, rgba(239,68,68,0.3), rgba(239,68,68,0.1))`;
    } else if (comandaState === 'finalizar') {
      // Estado FINALIZAR: contorno verde
      borderStyle = '4px solid #22c55e';
      shadowStyle = '0 8px 32px rgba(34, 197, 94, 0.5)';
      backgroundStyle = `linear-gradient(135deg, rgba(34,197,94,0.3), rgba(34,197,94,0.1))`;
    }
  } else if (esDesdeDashboard) {
    borderStyle = '4px solid #16a34a';
    shadowStyle = '0 8px 32px rgba(22, 163, 74, 0.45)';
    backgroundStyle = `linear-gradient(135deg, rgba(22,163,74,0.18), rgba(22,163,74,0.05))`;
  } else if (isSelected) {
    // Comanda seleccionada (no tomada por mí)
    borderStyle = '4px solid #22c55e';
    shadowStyle = '0 8px 32px rgba(34, 197, 94, 0.4)';
    backgroundStyle = `linear-gradient(135deg, rgba(34,197,94,0.4), rgba(0,255,0,0.2))`;
  }

  const estiloAprovechador = true;
  const autoAgrandar = kdsMozoConfig.autoAgrandamientoTarjetasKds !== false;
  const cardRef = useRef(null);
  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return undefined;
    if (!autoAgrandar) {
      el.style.gridRowEnd = '';
      return undefined;
    }
    const ROW = 8;
    const GAP = 20;
    const apply = () => {
      const h = el.offsetHeight;
      const span = Math.max(1, Math.ceil((h + GAP) / ROW));
      const next = `span ${span}`;
      if (el.style.gridRowEnd !== next) el.style.gridRowEnd = next;
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [autoAgrandar]);

  return (
    <motion.div 
      ref={cardRef}
      id={`kds-comanda-${comandaId}`}
      layoutId={`order-${comandaId}`}
      className={`${headerReserva ? '' : `${bgColor} ${borderColor}`} flex flex-col relative cursor-pointer`}
      style={{
        fontFamily: 'Arial, sans-serif',
        width: '300px',
        height: autoAgrandar ? 'auto' : '500px',
        maxHeight: autoAgrandar ? '500px' : undefined,
        marginBottom: autoAgrandar ? '20px' : undefined,
        borderRadius: estiloAprovechador ? 0 : '12px',
        boxShadow: estiloAprovechador ? 'none' : shadowStyle,
        border: borderStyle,
        background: backgroundStyle,
        ...(!backgroundStyle && headerReserva ? { backgroundColor: headerReserva.hex } : {})
      }}
      initial={{ opacity: 0, scale: 0.8, y: 100 }}
      animate={{ 
        opacity: 1, 
        scale: 1,
        y: 0
      }}
      exit={{ opacity: 0, scale: 0.8, y: -50 }}
      whileHover={estiloAprovechador ? undefined : { scale: 1.03, boxShadow: "0 20px 40px rgba(0,0,0,0.3)" }}
      transition={{ 
        type: "spring", 
        stiffness: 300, 
        damping: 24
      }}
    >
      {/* Header con fondo que cambia según tiempo (gris/amarillo/rojo) - Zona Click 1 */}
      <div
        className={`relative ${padHeader} ${headerReserva || colorBarraMozo ? '' : bgColor} group cursor-pointer hover:shadow-xl transition-all duration-200`}
        style={headerReserva
          ? { backgroundColor: headerReserva.hex }
          : (colorBarraMozo ? { backgroundColor: colorBarraMozo } : undefined)}
        onClick={onToggleSelect}
      >
        {/* Checkmark grande absolute overlay centrado exacto barra roja - Zero espacio */}
        {/* Solo mostrar cuando está en estado 'finalizar' (contorno verde) */}
        <AnimatePresence>
          {tomadaPorMi && comandaState === 'finalizar' && (
            <motion.div
              className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ 
                type: "spring", 
                stiffness: 500, 
                damping: 15 
              }}
            >
              <div 
                className="text-white text-4xl font-bold" 
                style={{ 
                  textShadow: '0 0 20px rgba(34, 197, 94, 0.8), 2px 2px 4px rgba(0,0,0,0.8)',
                  fontFamily: 'Arial, sans-serif',
                  filter: 'drop-shadow(0 0 20px rgba(34, 197, 94, 0.8))',
                  animation: 'glow 2s ease-in-out infinite'
                }}
              >
                ✓
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <HeaderTarjetaComandaKds
          estilo={estiloHeader}
          config={kdsMozoConfig}
          cardNumber={cardNumber}
          comanda={comanda}
          nombreMesa={nombreMesaKds(comanda)}
          tiempoFormateado={tiempoFormateado}
          minutosActuales={minutosActuales}
          alertYellowMinutes={alertYellowMinutes}
          alertRedMinutes={alertRedMinutes}
          ignorarAlertaReloj={!!colorBarraMozo}
          estiloMozo={estiloMozo}
          colorLetraMozo={colorLetraMozo}
          nombreMozo={comanda.mozoNombre || comanda.mozos?.name || comanda.mozos?.nombre || 'Sin mozo'}
          prepText={platosPreparacion.length > 0
            ? `Prep ${platosPreparacion.length}/${totalPlatos}${platosEliminadosFinal.length > 0 ? ` (${platosEliminadosFinal.length} elim)` : ''}`
            : ''}
          prepTitle={platosEliminadosFinal.length > 0
            ? `Prep ${platosPreparacion.length}/${totalPlatos} (${platosEliminadosFinal.length} elim)`
            : `Prep ${platosPreparacion.length}/${totalPlatos}`}
        >
            {comanda.origenCreacion === 'dashboard' && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="px-1.5 py-0.5 rounded text-xs font-bold bg-green-600 text-white flex items-center gap-1"
                style={{ fontFamily: 'Arial, sans-serif' }}
                title="Creada desde el backend (comandas.html)"
              >
                <FaDesktop className="text-[10px]" />
                Backend{comanda.areaNombre || comanda.mesas?.area?.nombre ? ` · ${comanda.areaNombre || comanda.mesas?.area?.nombre}` : ''}
              </motion.span>
            )}
            {comanda.procesandoPor?.cocineroId && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className={`px-1.5 py-0.5 rounded text-xs font-bold ${
                  comanda.procesandoPor.cocineroId?.toString() === usuarioActualId?.toString()
                    ? 'bg-yellow-500 text-black'
                    : 'bg-gray-600 text-white'
                }`}
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                👨‍🍳 {comanda.procesandoPor.alias || comanda.procesandoPor.nombre || 'Cocinero'}
              </motion.span>
            )}
            {platosListos.length > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="px-1.5 py-0.5 bg-green-500 rounded text-xs font-bold"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Listos {platosListos.length}
              </motion.span>
            )}
            {comanda.prioridadOrden > 0 && kdsMozoConfig.ocultarCohetePrioridadKds !== true && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="ml-2 text-red-500 text-base font-bold"
                title="Prioridad Alta"
              >
                🚀
              </motion.span>
            )}
        </HeaderTarjetaComandaKds>
      </div>

      {/* Badges movidos al header - ya no hay sección "EN ESPERA" separada */}
      {estadoColumna === "recoger" && (
        <div className="absolute top-0 left-0 right-0 bg-green-500 text-white font-bold text-base py-2 text-center rounded-t-lg" style={{ 
          fontFamily: 'Arial, sans-serif',
          textShadow: '1px 1px 2px rgba(0,0,0,0.5)'
        }}>
          LISTO
        </div>
      )}

      {/* Lista de platos vertical */}
      <div
        data-kds-scroll-platos=""
        className={`${autoAgrandar ? 'min-h-0 overflow-y-auto' : 'flex-1 overflow-y-auto'} ${headerReserva ? '' : bgPlatos}`}
        style={{ ...varsScrollPlatos, ...(headerReserva ? { backgroundColor: headerReserva.hex } : {}) }}
      >
        <div className={`flex flex-col ${autoAgrandar ? '' : 'h-full'}`}>
          {/* Observaciones del mozo - se muestra solo si hay contenido */}
          {typeof comanda.observaciones === 'string' && comanda.observaciones.trim() !== '' && (
            <div
              className={`flex-shrink-0 px-3 py-2 border-b flex items-start gap-2 ${nightMode ? 'bg-yellow-900/40 border-yellow-700' : 'bg-yellow-100 border-yellow-300'}`}
              title="Observaciones del mozo"
            >
              <span className="text-sm leading-tight flex-shrink-0">📝</span>
              <div className="flex-1 min-w-0">
                <div className={`text-[10px] uppercase font-bold tracking-wider mb-0.5 ${nightMode ? 'text-yellow-300' : 'text-yellow-700'}`} style={{ fontFamily: 'Arial, sans-serif' }}>
                  Observaciones
                </div>
                <div className={`text-sm font-semibold leading-tight break-words whitespace-pre-wrap ${nightMode ? 'text-yellow-100' : 'text-yellow-900'}`} style={{ fontFamily: 'Arial, sans-serif' }}>
                  {comanda.observaciones.trim()}
                </div>
              </div>
            </div>
          )}
          {(() => {
            const nombreCliente = String(comanda?.clienteNombre || comanda?.clienteNombreParaLlevar || '').trim();
            const numTicket = comanda?.numeroTicketCliente;
            if (!nombreCliente && (numTicket == null || numTicket === '')) return null;
            const texto = nombreCliente ? `🎟️ Cliente: ${nombreCliente}` : `🎟️ Cliente: #${numTicket}`;
            return (
              <div
                className={`flex-shrink-0 px-3 py-2 border-b ${nightMode ? 'bg-violet-900/40 border-violet-700 text-violet-100' : 'bg-violet-100 border-violet-300 text-violet-900'}`}
                title="Ticket de cliente"
              >
                <div className="text-sm font-semibold leading-tight" style={{ fontFamily: 'Arial, sans-serif' }}>{texto}</div>
              </div>
            );
          })()}
          {/* NUEVA SECCIÓN EN PREPARACIÓN - Arquitectura limpia, zero bubbling */}
          {platosPreparacion.length > 0 && (
            <div className="flex-shrink-0 cursor-default">
              <div
                role="button"
                tabIndex={0}
                onClick={onToggleSelect}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleSelect();
                  }
                }}
                className={`h-8 px-3 flex items-center gap-2 cursor-pointer transition-colors border-b ${bgBarPrep}`}
              >
                <span className={`font-medium text-xs uppercase tracking-wider ${textBarPrep}`} style={{ fontFamily: 'Arial, sans-serif' }}>
                  📋 EN PREPARACIÓN
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${nightMode ? 'bg-gray-600 text-gray-200' : 'bg-gray-300 text-gray-800'}`}>
                  {platosPreparacion.length}/{totalPlatos}
                </span>
                <CronometroAtrasoReservaKds comanda={comanda} config={kdsMozoConfig} />
                <EtiquetasTipoKds etiquetas={etiquetasPrep} />
              </div>
              <div className="px-0 py-0 space-y-0">
                {platosPreparacion.flatMap((plato, index) => {
                  const platoObj = plato.plato || plato;
                  const platoIndex = resolverIndicePlato(comanda, plato);
                  if (platoIndex < 0) {
                    console.warn(`[KDS Perso] No se pudo resolver índice del plato en comanda #${numeroComandaVisible(comanda)}`);
                    return [];
                  }
                  const cantidad = comanda.cantidades?.[platoIndex] || 1;
                  const platoId = platoObj?._id || plato._id || platoIndex;
                  const unidades = unidadesParaVistaKds(
                    expandirUnidadesTrabajo(plato, {
                    flagOn: permitirGuarnicionesSeparadas,
                    agrupacionOn,
                    usarAlias: usarNombreCocinaEnTablaKds,
                    comanda,
                    platoIndex
                    }),
                    {
                      juntarVisual: juntarGuarnicionesVisualKds,
                      cocineroId: usuarioActualId,
                      isSupervisorView: false
                    }
                  );
                  return unidades.map((unidad) => {
                    if (esTipoGuarnicionKds(unidad.tipo)) {
                      const gKey = `${comandaId}-${platoIndex}-g-${unidad.compId}`;
                      const estadoVisualLocal = platoStates.get(gKey) || 'normal';
                      const comp = unidad.comp;
                      const procBase = unidad.tipo === 'grupo_guarniciones'
                        ? (unidad.comps || []).find(c => c.procesandoPor?.cocineroId)?.procesandoPor || comp.procesandoPor
                        : comp.procesandoPor;
                      const tsGrupo = unidad.tipo === 'grupo_guarniciones' ? tiempoInicioGrupo(unidad.comps) : null;
                      const proc = tsGrupo ? { ...(procBase || {}), timestamp: tsGrupo } : procBase;
                      let estadoVisualG = estadoVisualLocal;
                      if (proc?.cocineroId && estadoVisualLocal === 'normal') estadoVisualG = 'procesando';
                      const alerta = estadoAlertaGuarnicion(comp, tiemposGuarnicion);
                      const prio = prioridadUnidad(comanda);
                      const etiquetaPrioridad = prio === 3 ? 'REFIRE' : prio === 2 ? 'VIP' : prio === 1 ? 'PROMO' : null;
                      const cantG = Number(unidad.cantidadEfectiva)
                        || (unidad.tipo === 'grupo_guarniciones'
                          ? (unidad.comps || []).reduce((s, c) => s + (Number(c.cantidad) || 1), 0)
                          : (comp.cantidad || 1));
                      const vistaClasica = cocinaCfg.vistaCocinaGuarnicionComoPlato === false;
                      const nombrePlatoPadre = obtenerNombreDisplayCocina(plato, {
                        habilitadoEnKds: usarNombreCocinaEnTablaKds
                      }) || 'Plato';
                      const aliasCocinero = proc?.alias || proc?.nombre || '';
                      return (
                        <PlatoPreparacion
                          key={gKey}
                          plato={plato}
                          comandaId={comandaId}
                          platoId={platoId}
                          platoIndex={platoIndex}
                          cantidad={vistaClasica ? 1 : cantG}
                          ocultarCantidad={vistaClasica}
                          nombre={vistaClasica ? `${unidad.nombreGuarnicion} ${cantG}x` : unidad.nombreGuarnicion}
                          subtitulo={vistaClasica ? `${nombrePlatoPadre}${aliasCocinero ? ` · ${aliasCocinero}` : ''}` : null}
                          estadoVisual={estadoVisualG}
                          nightMode={nightMode}
                          isEliminado={comp.eliminado === true}
                          onToggle={togglePlatoCheck}
                          complementosSeleccionados={[]}
                          procesandoPor={proc}
                          usuarioActualId={usuarioActualId}
                          puedeMarcarAjeno={puedeMarcarAjeno}
                          tipoServicio={plato.tipoServicio || 'mesa'}
                          tipoUnidad="guarnicion"
                          ocultarComplementos
                          forzarVisibleTablaKds={unidadGuarnicionVisibleEnTablaKds(unidad, plato, true)}
                          compId={unidad.compId}
                          estadoAlerta={alerta}
                          etiquetaPrioridad={etiquetaPrioridad}
                        />
                      );
                    }
                  const platoKey = `${comandaId}-${platoIndex}`;
                  const estadoVisualLocal = platoStates.get(platoKey) || 'normal';
                  
                  // v7.2: Si el plato tiene procesandoPor y está en estado local normal/procesando,
                  // mostrar 'procesando' visualmente (amarillo) para indicar que alguien lo está trabajando
                  // Si está en 'seleccionado' (verde), mantener ese estado
                  let estadoVisual = estadoVisualLocal;
                  if (plato.procesandoPor?.cocineroId && estadoVisualLocal === 'normal') {
                    estadoVisual = 'procesando';
                  }
                  
                  // 🔥 Usar helper de nombre para consistencia con el hook
                  // PLAN NOMBRE_PLATO_COCINA: tabla KDS respeta flag de configuración.
                  const nombrePlato = obtenerNombreDisplayCocina(plato, {
                    habilitadoEnKds: usarNombreCocinaEnTablaKds
                  }) || 'Sin nombre';
                  
                  return (
                    <PlatoPreparacion
                      key={platoKey}
                      plato={plato}
                      comandaId={comandaId}
                      platoId={platoId}
                      platoIndex={platoIndex}
                      cantidad={cantidad}
                      nombre={nombrePlato}
                      estadoVisual={estadoVisual}
                      nightMode={nightMode}
                      isEliminado={plato.eliminado === true}
                      onToggle={togglePlatoCheck}
                      complementosSeleccionados={plato.complementosSeleccionados || []}
                      procesandoPor={plato.procesandoPor}
                      usuarioActualId={usuarioActualId}
                      puedeMarcarAjeno={puedeMarcarAjeno}
                      tipoServicio={plato.tipoServicio || 'mesa'}
                      mostrarResumenComplementos={!!plato.mostrarResumenComplementos}
                      resumenComplementosImpresion={plato.resumenComplementosImpresion || null}
                      tipoUnidad="principal"
                      ocultarComplementos={unidad.ocultarComplementos === true && !unidad.fusionado}
                      fusionado={unidad.fusionado === true}
                    />
                  );
                  });
                })}
                {platosEliminadosFinal.map((platoEliminado, index) => {
                  const timestamp = platoEliminado.timestamp ? moment(platoEliminado.timestamp).tz("America/Lima").format('HH:mm') : '';
                  const nombreMozo = platoEliminado.nombreMozo || 'Mozo';
                  const tooltipText = `Eliminado por ${nombreMozo} ${timestamp ? `a las ${timestamp}` : ''}`;
                  return (
                    <div
                      key={`eliminado-${platoEliminado.platoId}-${index}`}
                      className="font-semibold leading-tight px-3 py-2 rounded-lg flex items-center gap-3 bg-red-500/15 text-red-400 line-through opacity-60 cursor-not-allowed"
                      style={{ fontFamily: 'Arial, sans-serif', fontSize: '18px' }}
                      title={tooltipText}
                    >
                      <div className="w-8 h-8 border-2 rounded flex items-center justify-center bg-gray-800 border-gray-500 opacity-50 flex-shrink-0">
                        <span className="text-red-500 text-xs">🗑️</span>
                      </div>
                      <span className="flex-1">{platoEliminado.cantidad} {platoEliminado.nombre}</span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/30 text-red-400 border border-red-500/50">
                        🔴 {nombreMozo}{timestamp ? ` ${timestamp}` : ''}
                      </span>
                    </div>
                  );
                })}
                {/* 🔥 NUEVO: Platos anulados desde cocina */}
                {platosAnulados.map((plato, index) => {
                  const platoObj = plato.plato || plato;
                  const cantidad = comanda.cantidades?.[comanda.platos.indexOf(plato)] || 1;
                  const nombre = platoObj?.nombre || 'Plato desconocido';
                  const timestamp = plato.anuladoAt ? moment(plato.anuladoAt).tz("America/Lima").format('HH:mm') : '';
                  const motivo = plato.anuladoRazon || plato.tipoAnulacion || 'Sin motivo';
                  const tipoAnulacion = plato.tipoAnulacion || '';
                  const tooltipText = `Anulado por Cocina - ${motivo}${timestamp ? ` a las ${timestamp}` : ''}`;
                  return (
                    <div
                      key={`anulado-${plato.platoId}-${index}`}
                      className="font-semibold leading-tight px-3 py-2 rounded-lg flex items-center gap-3 bg-orange-500/15 text-orange-400 line-through opacity-60 cursor-not-allowed"
                      style={{ fontFamily: 'Arial, sans-serif', fontSize: '18px' }}
                      title={tooltipText}
                    >
                      <div className="w-8 h-8 border-2 rounded flex items-center justify-center bg-gray-800 border-orange-500/50 opacity-50 flex-shrink-0">
                        <span className="text-orange-500 text-xs">❌</span>
                      </div>
                      <span className="flex-1">{cantidad} {nombre}</span>
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-500/30 text-orange-400 border border-orange-500/50">
                        ❌ ANULADO{timestamp ? ` ${timestamp}` : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Separador visual entre secciones */}
          {platosPreparacion.length > 0 && platosListos.length > 0 && (
            <div className={`h-px ${nightMode ? 'bg-gray-600' : 'bg-gray-300'} mx-4 my-2`} />
          )}

          {/* Sección 2: PREPARADOS - Zona Click 3 (Wrapper Preparados) */}
          {platosListos.length > 0 && (
            <div className="flex-shrink-0 cursor-pointer hover:bg-opacity-80 hover:shadow-md hover:scale-[1.01] transition-all" onClick={onToggleSelect}>
              {/* Header de sección PREPARADOS - Compacto h-8 */}
              <div className={`h-8 px-3 flex items-center gap-2 ${nightMode ? 'bg-green-900/50' : 'bg-green-100'} border-b ${nightMode ? 'border-green-700' : 'border-green-300'}`}>
                <span className={`font-medium text-xs uppercase tracking-wider ${nightMode ? 'text-green-300' : 'text-green-700'}`} style={{ fontFamily: 'Arial, sans-serif' }}>
                  ✅ PREPARADOS
                </span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${nightMode ? 'bg-green-800 text-green-200' : 'bg-green-200 text-green-800'}`}>
                  {platosListos.length}/{totalPlatos}
                </span>
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="text-sm ml-auto"
                >
                  🏆
                </motion.span>
              </div>
              {/* Lista de platos listos */}
              <div className={`px-4 py-2 space-y-1.5 ${nightMode ? 'bg-green-900/20' : 'bg-green-50'}`}>
                <AnimatePresence>
                  {platosListos.map((plato, index) => {
                    const platoObj = plato.plato || plato;
                    // 🔥 FIX buscador: resolver índice real (no indexOf sobre copia filtrada)
                    const platoIndex = resolverIndicePlato(comanda, plato);
                    if (platoIndex < 0) return null;
                    const cantidad = comanda.cantidades?.[platoIndex] || 1;
                    // FIX: revertir multi-plato similar - Priorizar plato._id (subdocumento único)
                    const platoIdUnico = plato._id?.toString() || platoObj?._id || platoIndex;
                    const estadoRealPlato = plato.estado || 'recoger';
                    // SALIO: Estado visual de selección para entregar del pass
                    const platoKeyListo = `${comandaId}-${platoIndex}`;
                    const seleccionadoEntregar = platoStates.get(platoKeyListo) === 'entregando';
                    
                    return (
                      <motion.div
                        key={`listo-${platoIdUnico}-${platoIndex}`}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -10 }}
                        transition={{ duration: 0.3 }}
                        onClick={(e) => {
                          // SALIO: Selección individual del plato para confirmar salida del pass.
                          e.stopPropagation();
                          togglePlatoCheck(comandaId, platoIndex);
                        }}
                        className={`font-semibold leading-tight px-2 py-1 rounded transition-all duration-200 flex items-center gap-2 cursor-pointer border-2 ${
                          seleccionadoEntregar
                            ? 'bg-red-600/40 border-red-500 text-white'
                            : nightMode ? 'bg-green-900/30 border-transparent text-green-300' : 'bg-green-100 border-transparent text-green-800'
                        }`}
                        whileHover={{ scale: 1.02, x: 4 }}
                        style={{ 
                          fontFamily: 'Arial, sans-serif',
                          fontSize: '18px'
                        }}
                        title={seleccionadoEntregar ? 'Click para deseleccionar' : 'Click para marcar salida de cocina'}
                      >
                        {/* Checkbox: verde si listo, rojo si seleccionado para entregar */}
                        <div 
                          className={`w-6 h-6 border-2 rounded flex items-center justify-center pointer-events-none ${
                            seleccionadoEntregar
                              ? 'bg-red-600 border-red-400'
                              : nightMode ? 'bg-green-600 border-green-500' : 'bg-green-500 border-green-600'
                          }`}
                        >
                          <motion.svg
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: "spring", stiffness: 500, damping: 15 }}
                            className="w-4 h-4 text-white font-bold"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </motion.svg>
                        </div>
                        
                        <span className="flex items-center gap-2 flex-1 font-bold pointer-events-none">
                          <span className={seleccionadoEntregar ? 'text-white' : nightMode ? 'text-green-300' : 'text-green-700'}>
                            {seleccionadoEntregar ? '🚶' : '✓'}
                          </span>
                          <span>
                            {cantidad} {platoObj?.nombre || "Sin nombre"}
                          </span>
                        </span>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Platos eliminados ahora se muestran inline en Preparación con strike-through rojo */}
        </div>
      </div>

    </motion.div>
  );
};

export default ComandaStylePerso;
