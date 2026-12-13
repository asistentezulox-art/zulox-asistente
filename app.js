/**
 * ZULOX_ASISTENTE - Interfaz web
 * Etapa 3: registro de actividades por voz.
 *
 * No contiene secretos. La URL de la API y el token de sesión se guardan
 * solamente en el navegador del usuario (localStorage).
 */

(function () {
  'use strict';

  const VERSION = '1.4.1';
  const CLAVE_API = 'zulox.api';
  const CLAVE_TOKEN = 'zulox.token';
  const CLAVE_USUARIO = 'zulox.usuario';
  const CLAVE_EMAIL = 'zulox.email';
  const ESPERA_SILENCIO_MS = 3000;
  const ESPERA_CONFIRMACION_MS = 1800;
  const MAX_ESCUCHA_MS = 45000;
  const MAX_REINICIOS_DICTADO = 2;
  const ESPERA_MANUAL_MS = 700;
  const ESPERA_REINICIO_MS = 300;
  const VALIDEZ_DIAS_PRESUPUESTO = 15;
  const DIAS_SEGUIMIENTO_PRESUPUESTO = 7;
  const MONEDA_PRESUPUESTO = 'ARS';

  const estado = {
    api: '',
    token: '',
    usuario: null,
    configPdf: null,
    marcaLogo: '',
    reconocimiento: null,
    escuchando: false,
    dictadoTexto: '',
    dictadoParcial: '',
    dictadoFinalizado: false,
    dictadoManual: false,
    dictadoReinicios: 0,
    dictadoProcesando: false,
    dictadoError: false,
    timerSilencio: null,
    timerMaximo: null,
    timerManual: null,
    timerReinicio: null,
    ocupado: false,
    borrador: null,
    resumen: null,
    idempotencia: '',
    textoCompleto: '',
    accionPendiente: '',
    reprogramar: null,
    anular: null,
    opciones: [],
    reprogramarDialogo: null,
    inicio: '',
    agendaRango: 'hoy',
    agendaDesde: '',
    agendaHasta: '',
    agendaEtiqueta: '',
    agendaItems: [],
    directorioTipo: 'clientes',
    directorioItems: [],
    directorioSeleccion: null,
    directorioCargando: false,
    entidadEditando: null,
    presupuestosEstado: 'TODOS',
    presupuestosItems: [],
    presupuestosCargando: false,
    presupuestoActual: null,
    presupuestoForm: null,
    presupuestoGuardando: false,
    presupuestoIdempotencia: '',
    presupuestoItemsNuevos: [],
    clientesFormulario: [],
    itemPresupuestoEditando: null,
    itemPresupuestoStaging: false,
    itemPresupuestoMaterial: null,
    itemPresupuestoSolicitud: 0,
    articulosEstado: 'ACTIVO',
    articulosItems: [],
    articulosCargando: false,
    articuloEditando: null,
    articuloGuardando: false,
    articuloCallback: null,
    escanerCallback: null,
    escanerActivo: false,
    escanerTimer: null,
    escanerStream: null,
    escanerControls: null,
    escanerDetector: null,
    trabajosEstado: 'TODOS',
    trabajosItems: [],
    trabajosCargando: false,
    trabajosSolicitud: 0,
    trabajoActual: null,
    trabajoDetalleSolicitud: 0,
    costoTrabajoEditando: null,
    adicionalTrabajoEditando: null,
    economiaRango: 'mes',
    economiaDatos: null,
    economiaCargando: false,
    economiaSolicitud: 0,
    cobroIdempotencia: '',
    pagoRemitoIdempotencia: '',
    remitosPendientes: [],
    proveedoresFormulario: [],
    proveedoresFormularioCargados: false,
    remitosTipo: 'TODOS',
    remitosEstado: 'TODOS',
    remitosItems: [],
    remitosCargando: false,
    remitoActual: null,
    remitoForm: null,
    remitoItemsNuevos: [],
    remitoItemEditando: null,
    remitoGuardando: false,
    remitoIdempotencia: '',
    remitoClientes: [],
    remitoProveedores: [],
    articulosFormulario: [],
    articulosFormularioCargados: false,
    elaboracionEstado: 'TODOS',
    elaboracionItems: [],
    elaboracionCargando: false,
    elaboracionActual: null,
    elaboracionForm: null,
    elaboracionItemsNuevos: [],
    elaboracionItemEditando: null,
    elaboracionGuardando: false,
    elaboracionIdempotencia: ''
  };

  const $ = function (id) { return document.getElementById(id); };

  const pantallas = {
    inicio: $('pantalla-inicio'),
    config: $('pantalla-config'),
    login: $('pantalla-login'),
    principal: $('pantalla-principal'),
    marca: $('pantalla-marca'),
    agenda: $('pantalla-agenda'),
    directorio: $('pantalla-directorio'),
    presupuestos: $('pantalla-presupuestos'),
    articulos: $('pantalla-articulos'),
    trabajos: $('pantalla-trabajos'),
    economia: $('pantalla-economia'),
    remitos: $('pantalla-remitos'),
    elaboracion: $('pantalla-elaboracion')
  };

  function iniciar() {
    $('version-pie').textContent = 'v' + VERSION;
    estado.api = (localStorage.getItem(CLAVE_API) || '').trim();
    estado.token = localStorage.getItem(CLAVE_TOKEN) || '';
    try {
      estado.usuario = JSON.parse(localStorage.getItem(CLAVE_USUARIO) || 'null');
    } catch (error) {
      estado.usuario = null;
    }

    conectarEventos();
    prepararReconocimiento();
    actualizarConexion();
    registrarServiceWorker();
    mostrarAvisosDeEntorno();

    if (!estado.api) {
      irA('config');
      configMensaje('Primero configurá la URL de la API.', false);
      return;
    }

    const emailGuardado = localStorage.getItem(CLAVE_EMAIL);
    if (emailGuardado) $('login-email').value = emailGuardado;

    if (!estado.token) {
      irA('login');
      return;
    }

    validarSesion();
  }

  function conectarEventos() {
    $('form-login').addEventListener('submit', entrar);
    $('form-config').addEventListener('submit', guardarConfiguracion);
    $('btn-probar-api').addEventListener('click', probarConexion);
    $('btn-config-volver').addEventListener('click', volverDeConfig);
    $('btn-login-config').addEventListener('click', abrirConfig);
    $('btn-config').addEventListener('click', abrirConfig);
    $('btn-salir').addEventListener('click', cerrarSesion);
    $('btn-marca').addEventListener('click', abrirPantallaMarca_);
    $('btn-marca-volver').addEventListener('click', function () { irA('principal'); });
    $('form-marca').addEventListener('submit', guardarMarca);
    $('marca-logo').addEventListener('change', cargarLogoMarca_);
    $('btn-marca-logo-quitar').addEventListener('click', quitarLogoMarca_);
    $('btn-micro').addEventListener('click', alternarMicro);
    $('form-manual').addEventListener('submit', enviarManual);
    $('btn-confirmar').addEventListener('click', confirmar);
    $('btn-corregir').addEventListener('click', corregir);
    $('btn-cancelar').addEventListener('click', cancelar);
    $('btn-agenda').addEventListener('click', function () { abrirAgenda('hoy'); });
    $('btn-agenda-volver').addEventListener('click', function () { irA('principal'); });
    $('btn-directorio').addEventListener('click', function () { abrirDirectorio('clientes'); });
    $('btn-directorio-volver').addEventListener('click', function () { irA('principal'); });
    $('form-buscar-directorio').addEventListener('submit', buscarDirectorio);
    $('btn-nuevo-directorio').addEventListener('click', function () {
      abrirFormularioEntidad();
    });
    $('form-entidad').addEventListener('submit', guardarEntidad);
    $('btn-entidad-cancelar').addEventListener('click', cerrarFormularioEntidad);
    $('btn-duplicados-cerrar').addEventListener('click', cerrarDialogoDuplicados);
    $('btn-presupuestos').addEventListener('click', function () { abrirPresupuestos(); });
    $('btn-presupuestos-volver').addEventListener('click', function () { irA('principal'); });
    $('btn-articulos').addEventListener('click', function () { abrirArticulos(); });
    $('btn-articulos-volver').addEventListener('click', function () { irA('principal'); });
    $('form-buscar-articulo').addEventListener('submit', buscarArticulosPantalla);
    $('btn-nuevo-articulo').addEventListener('click', function () { abrirFormularioArticulo(); });
    $('btn-articulos-escanear').addEventListener('click', escanearBuscarArticulo);
    $('form-articulo').addEventListener('submit', guardarArticulo);
    $('btn-articulo-cancelar').addEventListener('click', cerrarFormularioArticulo);
    $('btn-articulo-anular').addEventListener('click', anularArticuloActual);
    $('btn-articulo-reactivar').addEventListener('click', reactivarArticuloActual);
    $('btn-articulo-escanear').addEventListener('click', escanearCodigoArticulo);
    $('form-escaner-manual').addEventListener('submit', usarCodigoEscanerManual);
    $('btn-escaner-cancelar').addEventListener('click', cerrarEscaner);
    $('dialogo-escaner').addEventListener('close', function () {
      estado.escanerCallback = null;
      detenerEscaner_();
    });
    $('btn-item-presupuesto-escanear').addEventListener('click', escanearItemPresupuesto);
    $('btn-item-presupuesto-desvincular').addEventListener('click', desvincularArticuloItemPresupuesto);
    $('btn-trabajos').addEventListener('click', function () { abrirTrabajos(); });
    $('btn-trabajos-volver').addEventListener('click', function () { irA('principal'); });
    $('btn-economia').addEventListener('click', function () { abrirEconomia('mes'); });
    $('btn-economia-volver').addEventListener('click', function () { irA('principal'); });
    $('form-cobro').addEventListener('submit', registrarCobro);
    ['cobro-trabajo', 'cobro-importe', 'cobro-fecha', 'cobro-medio',
      'cobro-estado', 'cobro-descripcion'].forEach(function (id) {
      $(id).addEventListener('input', function () { estado.cobroIdempotencia = ''; });
      $(id).addEventListener('change', function () { estado.cobroIdempotencia = ''; });
    });
    $('form-pago-remito').addEventListener('submit', registrarPagoRemitoEconomia_);
    ['pago-remito', 'pago-remito-importe', 'pago-remito-fecha',
      'pago-remito-medio', 'pago-remito-descripcion'].forEach(function (id) {
      $(id).addEventListener('input', function () { estado.pagoRemitoIdempotencia = ''; });
      $(id).addEventListener('change', function () { estado.pagoRemitoIdempotencia = ''; });
    });
    $('pago-remito').addEventListener('change', actualizarResumenPagoRemito_);
    $('form-buscar-trabajo').addEventListener('submit', buscarTrabajos);
    $('form-trabajo').addEventListener('submit', guardarTrabajo);
    $('btn-trabajo-cancelar').addEventListener('click', cerrarFormularioTrabajo);
    $('form-costo-trabajo').addEventListener('submit', guardarCostoTrabajo);
    $('btn-costo-trabajo-cancelar').addEventListener('click', cerrarFormularioCostoTrabajo);
    $('form-adicional-trabajo').addEventListener('submit', guardarAdicionalTrabajo);
    $('btn-adicional-trabajo-cancelar').addEventListener('click', cerrarFormularioAdicionalTrabajo);
    $('form-buscar-presupuesto').addEventListener('submit', buscarPresupuestos);
    $('btn-nuevo-presupuesto').addEventListener('click', function () { abrirFormularioPresupuesto(); });
    $('form-presupuesto').addEventListener('submit', guardarPresupuesto);
    $('btn-presupuesto-cancelar').addEventListener('click', cerrarFormularioPresupuesto);
    $('btn-presupuesto-agregar-item').addEventListener('click', abrirItemPresupuestoNuevo);
    $('btn-presupuesto-pdf-imprimir').addEventListener('click', imprimirPresupuestoPdf);
    $('btn-presupuesto-pdf-cerrar').addEventListener('click', cerrarPresupuestoPdf);
    $('presupuesto-pdf').addEventListener('click', function (evento) {
      if (evento.target === this) cerrarPresupuestoPdf();
    });
    document.addEventListener('keydown', function (evento) {
      if (evento.key !== 'Escape') return;
      const pdf = $('presupuesto-pdf');
      if (pdf && !pdf.classList.contains('oculto')) cerrarPresupuestoPdf();
    });
    $('presupuesto-cliente').addEventListener('change', function () {
      actualizarDireccionTrabajoSugerida_(true);
    });
    $('form-item-presupuesto').addEventListener('submit', guardarItemPresupuesto);
    $('btn-item-presupuesto-cancelar').addEventListener('click', cerrarFormularioItemPresupuesto);
    $('item-presupuesto-cantidad').addEventListener('input', actualizarSubtotalItemPresupuesto);
    $('item-presupuesto-precio').addEventListener('input', actualizarSubtotalItemPresupuesto);
    document.querySelectorAll('.presupuestos-filtros .btn-filtro[data-estado]')
      .forEach(function (boton) {
        boton.addEventListener('click', function () {
          if (boton.closest('#pantalla-trabajos')) {
            abrirTrabajos(boton.getAttribute('data-estado'));
          } else {
            abrirPresupuestos(boton.getAttribute('data-estado'));
          }
        });
      });
    document.querySelectorAll('#pantalla-agenda .btn-filtro[data-rango]')
      .forEach(function (boton) {
        boton.addEventListener('click', function () {
          abrirAgenda(boton.getAttribute('data-rango'));
        });
      });
    document.querySelectorAll('#pantalla-economia .btn-filtro[data-rango]')
      .forEach(function (boton) {
        boton.addEventListener('click', function () {
          abrirEconomia(boton.getAttribute('data-rango'));
        });
      });
    document.querySelectorAll('.directorio-tabs .btn-filtro').forEach(function (boton) {
      boton.addEventListener('click', function () {
        abrirDirectorio(boton.getAttribute('data-tipo'));
      });
    });
    document.querySelectorAll('[data-estado-articulo]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        abrirArticulos(boton.getAttribute('data-estado-articulo'));
      });
    });

    conectarEventosRemitosElaboracion_();

    window.addEventListener('online', actualizarConexion);
    window.addEventListener('offline', actualizarConexion);

    if (window.speechSynthesis) {
      window.speechSynthesis.addEventListener('voiceschanged', function () {});
    }
  }

  function irA(nombre) {
    Object.keys(pantallas).forEach(function (clave) {
      pantallas[clave].classList.toggle('oculto', clave !== nombre);
    });
    const enPrincipal = nombre === 'principal' || nombre === 'marca' ||
      nombre === 'agenda' || nombre === 'directorio' || nombre === 'presupuestos' ||
      nombre === 'articulos' || nombre === 'trabajos' || nombre === 'economia' ||
      nombre === 'remitos' || nombre === 'elaboracion';
    $('btn-salir').classList.toggle('oculto', !enPrincipal);
    $('btn-config').classList.toggle('oculto', nombre === 'config');
    window.scrollTo(0, 0);
  }

  function actualizarConexion() {
    const enLinea = navigator.onLine;
    $('aviso-conexion').hidden = enLinea;
    const estadoApi = $('estado-api');
    if (estadoApi) {
      estadoApi.textContent = enLinea ? 'Conectado' : 'Sin conexión';
      estadoApi.classList.toggle('desconectado', !enLinea);
    }
  }

  function mostrarAvisosDeEntorno() {
    const aviso = $('aviso-mic');
    const seguro = location.protocol === 'https:' ||
      location.hostname === 'localhost' || location.hostname === '127.0.0.1';

    if (!seguro) {
      aviso.textContent = 'El micrófono solo funciona con HTTPS o en localhost. ' +
        'Mientras tanto podés escribir la frase abajo.';
      aviso.classList.remove('oculto');
    } else if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) {
      aviso.textContent = 'Este navegador no tiene reconocimiento de voz. ' +
        'Usá Chrome en Android o escribí la frase abajo.';
      aviso.classList.remove('oculto');
    }
  }

  function registrarServiceWorker() {
    const seguro = location.protocol === 'https:' ||
      location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!seguro || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('service-worker.js').catch(function () {
      // Si falla, la app sigue funcionando sin modo instalable.
    });
  }

  // -------------------------------------------------------------------------
  // API
  // -------------------------------------------------------------------------

  function api(accion, datos, opciones) {
    const opcionesApi = opciones || {};
    const reintentar = opcionesApi.reintentar !== undefined
      ? !!opcionesApi.reintentar
      : esAccionLectura_(accion);
    return apiEn(estado.api, accion, datos, reintentar ? 2 : 1);
  }

  function esAccionLectura_(accion) {
    const clave = String(accion || '').toLowerCase();
    if (!clave) return false;
    if (clave === 'sesion' || clave === 'ping') return true;
    if (clave === 'economia.resumen' || clave === 'economia.trabajo') return true;
    return /\.(buscar|listar|obtener)$/.test(clave);
  }

  function errorApi_(mensaje, codigo, reintentable) {
    const error = new Error(mensaje);
    if (codigo) error.codigo = codigo;
    error.reintentable = !!reintentable;
    return error;
  }

  function esperarMs_(ms) {
    return new Promise(function (resolver) {
      setTimeout(resolver, ms);
    });
  }

  async function apiEn(url, accion, datos, intentos) {
    const total = Math.max(1, Number(intentos) || 1);
    let ultimoError = null;
    for (let intento = 1; intento <= total; intento++) {
      try {
        return await enviarApi_(url, accion, datos);
      } catch (error) {
        ultimoError = error;
        if (!error.reintentable || intento >= total) throw error;
        await esperarMs_(1200);
      }
    }
    throw ultimoError || new Error('La API no respondió.');
  }

  async function enviarApi_(url, accion, datos) {
    if (!url) throw new Error('Falta configurar la URL de la API.');

    const cuerpo = Object.assign({ accion: accion }, datos || {});
    if (estado.token && !cuerpo.token) cuerpo.token = estado.token;
    const lectura = esAccionLectura_(accion);

    const controlador = new AbortController();
    const temporizador = setTimeout(function () { controlador.abort(); }, 45000);

    let respuesta;
    try {
      respuesta = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(cuerpo),
        redirect: 'follow',
        signal: controlador.signal
      });
    } catch (error) {
      if (error.name === 'AbortError') {
        throw errorApi_(
          lectura
            ? 'La API tardó demasiado. Revisá la conexión e intentá de nuevo.'
            : 'La API tardó demasiado. No sabemos si el cambio se guardó: recargá el trabajo antes de reintentar.',
          'TIEMPO_AGOTADO',
          true
        );
      }
      throw errorApi_(
        'No pude conectarme con la API. Revisá Internet y la URL.',
        'SIN_CONEXION',
        true
      );
    } finally {
      clearTimeout(temporizador);
    }

    const texto = await respuesta.text();
    let json;
    try {
      json = JSON.parse(texto);
    } catch (error) {
      throw errorApi_(
        'La API respondió algo inesperado. Verificá que la URL termine en /exec.',
        'RESPUESTA_INVALIDA',
        false
      );
    }

    if (!json.ok) {
      const fallo = errorApi_(
        json.mensaje || 'La operación falló.',
        json.codigo || 'ERROR',
        false
      );
      if (fallo.codigo === 'SESION_INVALIDA' || fallo.codigo === 'SESION_VENCIDA') {
        limpiarSesion();
      }
      throw fallo;
    }
    return json.datos;
  }

  async function validarSesion() {
    try {
      const datos = await api('sesion');
      estado.usuario = datos;
      localStorage.setItem(CLAVE_USUARIO, JSON.stringify(datos));
      entrarEnPrincipal();
    } catch (error) {
      limpiarSesion();
      irA('login');
      if (error.codigo !== 'SESION_INVALIDA' && error.codigo !== 'SESION_VENCIDA') {
        loginMensaje(error.message);
      }
    }
  }

  async function entrar(evento) {
    evento.preventDefault();
    const email = $('login-email').value.trim();
    const pin = $('login-pin').value.trim();
    const boton = $('form-login').querySelector('button[type="submit"]');

    loginMensaje('');
    boton.disabled = true;
    boton.textContent = 'Entrando…';

    try {
      const datos = await api('login', { email: email, pin: pin });
      estado.token = datos.token;
      estado.usuario = datos.usuario;
      localStorage.setItem(CLAVE_TOKEN, datos.token);
      localStorage.setItem(CLAVE_USUARIO, JSON.stringify(datos.usuario));
      localStorage.setItem(CLAVE_EMAIL, email);
      $('login-pin').value = '';
      entrarEnPrincipal();
    } catch (error) {
      loginMensaje(error.message);
      $('login-pin').value = '';
      $('login-pin').focus();
    } finally {
      boton.disabled = false;
      boton.textContent = 'Entrar';
    }
  }

  function entrarEnPrincipal() {
    irA('principal');
    actualizarBotonMarca_();
    cargarConfigPdf_();
    const nombre = nombreSaludo_();
    $('saludo').textContent = nombre ? 'Hola ' + nombre : 'Hola';
    $('conversacion').innerHTML = '';
    transcripcion('');
    agregarMensaje('asistente', '¿Qué querés agendar o consultar?');
    limpiarBorrador();
    estado.inicio = '';
    setTimeout(function () {
      if (!estado.inicio) {
        estado.inicio = '1';
        hablar('¿Qué querés agendar o consultar?');
      }
    }, 500);
  }

  function cerrarSesion() {
    if (!estado.token) {
      limpiarSesion();
      irA('login');
      return;
    }
    api('logout').catch(function () {}).finally(function () {
      limpiarSesion();
      irA('login');
    });
  }

  function limpiarSesion() {
    estado.token = '';
    estado.usuario = null;
    estado.configPdf = null;
    estado.marcaLogo = '';
    estado.textoCompleto = '';
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    $('btn-salir').classList.add('oculto');
    actualizarBotonMarca_();
    const conversacion = $('conversacion');
    if (conversacion) conversacion.innerHTML = '';
    limpiarBorrador();
    if ($('indicador')) indicador('Tocá el micrófono y hablá');
    if ($('transcripcion')) transcripcion('');
  }

  function loginMensaje(texto) {
    $('login-mensaje').textContent = texto || '';
  }

  // -------------------------------------------------------------------------
  // Configuración
  // -------------------------------------------------------------------------

  function abrirConfig() {
    $('api-url').value = estado.api;
    configMensaje('', false);
    irA('config');
  }

  function volverDeConfig() {
    if (estado.token) {
      irA('principal');
    } else if (estado.api) {
      irA('login');
    } else {
      irA('config');
    }
  }

  function configPdfPorDefecto_() {
    return { nombre: 'ZULOX', eslogan: '', pie: '', logo: '' };
  }

  function normalizarConfigPdf_(datos) {
    const defecto = configPdfPorDefecto_();
    const config = datos || {};
    return {
      nombre: String(config.nombre || defecto.nombre).trim() || defecto.nombre,
      eslogan: String(config.eslogan || '').trim(),
      pie: String(config.pie || '').trim(),
      logo: String(config.logo || '').trim()
    };
  }

  function configPdfActual_() {
    return estado.configPdf || configPdfPorDefecto_();
  }

  function actualizarBotonMarca_() {
    const boton = $('btn-marca');
    if (!boton) return;
    boton.classList.toggle('oculto', !esPropietario());
  }

  function cargarConfigPdf_() {
    return api('config.pdf.obtener').then(function (datos) {
      estado.configPdf = normalizarConfigPdf_(datos);
      return estado.configPdf;
    }).catch(function () {
      if (!estado.configPdf) estado.configPdf = configPdfPorDefecto_();
      return estado.configPdf;
    });
  }

  function marcaMensaje(texto, ok) {
    const nodo = $('marca-mensaje');
    nodo.textContent = texto || '';
    nodo.classList.toggle('ok', !!ok);
  }

  function mostrarPreviewLogoMarca_(logo) {
    const contenedor = $('marca-logo-preview');
    const imagen = $('marca-logo-img');
    if (logo) {
      imagen.src = logo;
      contenedor.classList.remove('oculto');
    } else {
      imagen.removeAttribute('src');
      contenedor.classList.add('oculto');
    }
  }

  function abrirPantallaMarca_() {
    if (!esPropietario()) return;
    const config = configPdfActual_();
    $('marca-nombre').value = config.nombre;
    $('marca-eslogan').value = config.eslogan;
    $('marca-pie').value = config.pie;
    $('marca-logo').value = '';
    estado.marcaLogo = config.logo || '';
    mostrarPreviewLogoMarca_(estado.marcaLogo);
    marcaMensaje('');
    irA('marca');
  }

  function quitarLogoMarca_() {
    estado.marcaLogo = '';
    $('marca-logo').value = '';
    mostrarPreviewLogoMarca_('');
    marcaMensaje('Logo quitado. Guardá los datos para aplicar el cambio.', true);
  }

  function cargarLogoMarca_(evento) {
    const archivo = evento.target.files && evento.target.files[0];
    if (!archivo) return;
    if (!/^image\/(?:png|jpeg|webp)$/.test(String(archivo.type || ''))) {
      marcaMensaje('Elegí una imagen PNG, JPG o WebP.', false);
      evento.target.value = '';
      return;
    }
    const lector = new FileReader();
    lector.onload = function () {
      reducirLogoMarca_(String(lector.result || ''));
    };
    lector.onerror = function () {
      marcaMensaje('No se pudo leer la imagen.', false);
    };
    lector.readAsDataURL(archivo);
  }

  function reducirLogoMarca_(dataUrl) {
    const imagen = new Image();
    imagen.onload = function () {
      let maxLado = 320;
      let calidad = 0.72;
      let resultado = '';
      for (let intento = 0; intento < 6; intento++) {
        const escala = Math.min(1, maxLado / Math.max(imagen.width, imagen.height));
        const ancho = Math.max(1, Math.round(imagen.width * escala));
        const alto = Math.max(1, Math.round(imagen.height * escala));
        const lienzo = document.createElement('canvas');
        lienzo.width = ancho;
        lienzo.height = alto;
        const contexto = lienzo.getContext('2d');
        contexto.fillStyle = '#ffffff';
        contexto.fillRect(0, 0, ancho, alto);
        contexto.drawImage(imagen, 0, 0, ancho, alto);
        resultado = lienzo.toDataURL('image/jpeg', calidad);
        if (resultado.length <= 32000) break;
        if (calidad > 0.5) {
          calidad -= 0.1;
        } else {
          maxLado = Math.max(120, Math.round(maxLado * 0.8));
        }
      }
      if (resultado.length > 32000) {
        marcaMensaje('El logo sigue siendo muy pesado. Probá con una imagen más simple.', false);
        return;
      }
      estado.marcaLogo = resultado;
      mostrarPreviewLogoMarca_(resultado);
      marcaMensaje('Logo listo. Guardá los datos para aplicarlo.', true);
    };
    imagen.onerror = function () {
      marcaMensaje('La imagen no se pudo procesar.', false);
    };
    imagen.src = dataUrl;
  }

  async function guardarMarca(evento) {
    evento.preventDefault();
    if (!esPropietario()) return;
    const nombre = $('marca-nombre').value.trim();
    if (!nombre) {
      marcaMensaje('Ingresá el nombre comercial.', false);
      return;
    }
    const boton = $('form-marca').querySelector('button[type="submit"]');
    const textoBoton = boton.textContent;
    boton.disabled = true;
    boton.textContent = 'Guardando…';
    try {
      const datos = await api('config.pdf.guardar', {
        nombre: nombre,
        eslogan: $('marca-eslogan').value.trim(),
        pie: $('marca-pie').value.trim(),
        logo: estado.marcaLogo || ''
      });
      estado.configPdf = normalizarConfigPdf_(datos && datos.config);
      marcaMensaje('Datos guardados.', true);
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        marcaMensaje(error.message, false);
      }
    } finally {
      boton.disabled = false;
      boton.textContent = textoBoton;
    }
  }

  function normalizarUrl(valor) {
    return String(valor || '').trim().replace(/\/+$/, '');
  }

  async function guardarConfiguracion(evento) {
    evento.preventDefault();
    const url = normalizarUrl($('api-url').value);
    if (!/^https?:\/\//i.test(url)) {
      configMensaje('La URL debe empezar con https://', false);
      return;
    }

    estado.api = url;
    localStorage.setItem(CLAVE_API, url);
    configMensaje('Guardada. Probando conexión…', true);

    try {
      const datos = await apiEn(url, 'ping');
      configMensaje('Conexión OK. API versión ' + (datos.version || '?') + '.', true);
      setTimeout(function () {
        if (estado.token) {
          validarSesion();
        } else {
          irA('login');
        }
      }, 700);
    } catch (error) {
      configMensaje('Se guardó, pero la prueba falló: ' + error.message, false);
    }
  }

  async function probarConexion() {
    const url = normalizarUrl($('api-url').value);
    if (!url) {
      configMensaje('Escribí la URL de la API.', false);
      return;
    }
    $('btn-probar-api').disabled = true;
    configMensaje('Probando…', true);
    try {
      const datos = await apiEn(url, 'ping');
      configMensaje('Conexión OK. Servicio ' + (datos.servicio || 'ZULOX_ASISTENTE') +
        ', versión ' + (datos.version || '?') + '.', true);
    } catch (error) {
      configMensaje('Falló: ' + error.message, false);
    } finally {
      $('btn-probar-api').disabled = false;
    }
  }

  function configMensaje(texto, correcto) {
    const nodo = $('config-mensaje');
    nodo.textContent = texto || '';
    nodo.classList.toggle('ok', !!correcto);
  }

  // -------------------------------------------------------------------------
  // Voz
  // -------------------------------------------------------------------------

  function prepararReconocimiento() {
    const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Constructor) return;

    const reconocimiento = new Constructor();
    reconocimiento.lang = 'es-AR';
    reconocimiento.continuous = true;
    reconocimiento.interimResults = true;
    reconocimiento.maxAlternatives = 1;

    reconocimiento.onstart = function () {
      if (estado.dictadoFinalizado) {
        try { reconocimiento.abort(); } catch (error) {}
        return;
      }
      estado.escuchando = true;
      marcarMicro(true);
      indicador('Escuchando. Hablá tranquilo; proceso cuando hagas una pausa.');
    };

    reconocimiento.onresult = function (evento) {
      let parcial = '';
      let huboFinal = false;
      const inicio = evento.resultIndex || 0;
      for (let i = inicio; i < evento.results.length; i++) {
        const texto = evento.results[i][0].transcript;
        if (evento.results[i].isFinal) {
          huboFinal = true;
          estado.dictadoTexto = unirTextoVoz_(estado.dictadoTexto, texto);
        } else {
          parcial = texto;
        }
      }
      estado.dictadoParcial = parcial;
      const visible = textoDictadoActual_();
      if (visible) transcripcion(visible);
      if (huboFinal || parcial) reiniciarSilencio();
    };

    reconocimiento.onerror = function (evento) {
      estado.escuchando = false;
      marcarMicro(false);
      if (evento.error === 'aborted') return;

      estado.dictadoError = true;
      if (textoDictadoActual_()) {
        finalizarDictado('error');
        return;
      }

      estado.dictadoReinicios = MAX_REINICIOS_DICTADO;
      const mensajes = {
        'not-allowed': 'El micrófono está bloqueado. Permitilo en el navegador.',
        'service-not-allowed': 'El micrófono necesita HTTPS o localhost.',
        'no-speech': 'No escuché nada. Tocá el micrófono y probá de nuevo.',
        'audio-capture': 'No encontré un micrófono disponible.',
        network: 'El reconocimiento de voz necesita Internet.'
      };
      indicador(mensajes[evento.error] || 'No pude escuchar. Probá otra vez.');
    };

    reconocimiento.onend = function () {
      estado.escuchando = false;
      marcarMicro(false);
      if (estado.dictadoFinalizado || estado.dictadoProcesando) return;
      if (estado.dictadoError) {
        limpiarDictado();
        estado.dictadoError = true;
        return;
      }

      const texto = textoDictadoActual_();
      if (texto) {
        if (estado.dictadoManual) {
          finalizarDictado('manual');
          return;
        }
        if (estado.dictadoReinicios < MAX_REINICIOS_DICTADO && !estado.ocupado) {
          estado.dictadoReinicios += 1;
          programarReinicio_();
          return;
        }
        finalizarDictado('fin');
        return;
      }

      if (!estado.dictadoManual && estado.dictadoReinicios < 1 && !estado.ocupado) {
        estado.dictadoReinicios += 1;
        programarReinicio_();
        return;
      }

      if (!estado.ocupado && !estado.resumen) {
        indicador('No escuché nada. Tocá el micrófono y probá de nuevo.');
      }
      limpiarDictado();
    };

    estado.reconocimiento = reconocimiento;
  }

  function marcarMicro(activo) {
    $('btn-micro').classList.toggle('escuchando', !!activo);
    $('btn-micro').setAttribute('aria-pressed', activo ? 'true' : 'false');
  }

  function juntarTexto_(parte1, parte2) {
    return (String(parte1 || '') + ' ' + String(parte2 || ''))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function textoDictadoActual_() {
    return unirTextoVoz_(estado.dictadoTexto, estado.dictadoParcial);
  }

  function unirTextoVoz_(base, nuevo) {
    const a = String(base || '').replace(/\s+/g, ' ').trim();
    const b = String(nuevo || '').replace(/\s+/g, ' ').trim();
    if (!a) return b;
    if (!b) return a;

    const la = a.toLowerCase();
    const lb = b.toLowerCase();
    if (la === lb) return a;
    if (lb.indexOf(la) === 0) return b;
    if (la.indexOf(lb) === 0) return a;

    const pa = la.split(' ');
    const pb = lb.split(' ');
    if (pa.length >= pb.length && pa.slice(-pb.length).join(' ') === lb) return a;

    const max = Math.min(pa.length, pb.length);
    for (let n = max; n > 0; n--) {
      if (pa.slice(-n).join(' ') === pb.slice(0, n).join(' ')) {
        return (a + ' ' + b.split(/\s+/).slice(n).join(' '))
          .replace(/\s+/g, ' ').trim();
      }
    }
    return a + ' ' + b;
  }

  function reiniciarSilencio() {
    clearTimeout(estado.timerSilencio);
    const espera = (estado.resumen || estado.opciones.length)
      ? ESPERA_CONFIRMACION_MS
      : ESPERA_SILENCIO_MS;
    estado.timerSilencio = setTimeout(function () {
      finalizarDictado('silencio');
    }, espera);
  }

  function programarReinicio_() {
    clearTimeout(estado.timerReinicio);
    estado.timerReinicio = setTimeout(function () {
      if (estado.dictadoFinalizado || estado.dictadoProcesando || estado.ocupado) return;
      if (estado.escuchando) return;
      try {
        estado.reconocimiento.start();
      } catch (error) {
        finalizarDictado('fin');
      }
    }, ESPERA_REINICIO_MS);
  }

  function detenerDictado() {
    estado.dictadoManual = true;
    clearTimeout(estado.timerSilencio);
    clearTimeout(estado.timerReinicio);
    indicador('Listo, proceso lo que dijiste.');
    try { estado.reconocimiento.stop(); } catch (error) {}
    clearTimeout(estado.timerManual);
    estado.timerManual = setTimeout(function () {
      finalizarDictado('manual');
    }, ESPERA_MANUAL_MS);
  }

  function finalizarDictado(motivo) {
    if (estado.dictadoFinalizado || estado.dictadoProcesando) return;
    estado.dictadoFinalizado = true;
    estado.dictadoProcesando = true;
    clearTimeout(estado.timerSilencio);
    clearTimeout(estado.timerMaximo);
    clearTimeout(estado.timerManual);
    clearTimeout(estado.timerReinicio);
    estado.escuchando = false;
    marcarMicro(false);
    try {
      if (estado.reconocimiento) estado.reconocimiento.abort();
    } catch (error) {}

    const texto = textoDictadoActual_();
    estado.dictadoTexto = '';
    estado.dictadoParcial = '';
    estado.dictadoManual = false;
    estado.dictadoReinicios = 0;

    if (!texto) {
      estado.dictadoProcesando = false;
      estado.dictadoFinalizado = true;
      estado.dictadoReinicios = MAX_REINICIOS_DICTADO;
      indicador('No escuché nada. Tocá el micrófono y probá de nuevo.');
      return;
    }

    transcripcion(texto);
    if (estado.ocupado) {
      estado.dictadoProcesando = false;
      estado.dictadoFinalizado = true;
      estado.dictadoReinicios = MAX_REINICIOS_DICTADO;
      indicador('Esperá un momento y volvé a hablar.');
      return;
    }

    procesarTexto(texto);
  }

  function limpiarDictado() {
    clearTimeout(estado.timerSilencio);
    clearTimeout(estado.timerMaximo);
    clearTimeout(estado.timerManual);
    clearTimeout(estado.timerReinicio);
    estado.dictadoTexto = '';
    estado.dictadoParcial = '';
    estado.dictadoFinalizado = false;
    estado.dictadoManual = false;
    estado.dictadoReinicios = 0;
    estado.dictadoProcesando = false;
    estado.dictadoError = false;
  }

  function alternarMicro() {
    if (!estado.reconocimiento) {
      indicador('Este navegador no tiene reconocimiento de voz. Escribí la frase abajo.');
      $('entrada-manual').focus();
      return;
    }
    const dictadoActivo = !estado.dictadoFinalizado && !estado.dictadoProcesando &&
      (estado.escuchando || estado.dictadoTexto || estado.dictadoParcial ||
        estado.timerMaximo);
    if (dictadoActivo) {
      detenerDictado();
      return;
    }
    iniciarEscucha();
  }

  function iniciarEscucha() {
    if (!estado.reconocimiento || estado.ocupado) return;
    if (!navigator.onLine) {
      indicador('Sin conexión. El reconocimiento de voz necesita Internet.');
      return;
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    limpiarDictado();
    estado.escuchando = false;
    marcarMicro(false);
    transcripcion('');
    indicador('Escuchando. Hablá tranquilo; proceso cuando hagas una pausa.');
    estado.timerMaximo = setTimeout(function () {
      finalizarDictado('maximo');
    }, MAX_ESCUCHA_MS);
    try {
      estado.reconocimiento.start();
    } catch (error) {
      limpiarDictado();
      indicador('Tocá el micrófono para responder');
    }
  }

  function hablar(texto, alTerminar) {
    if (!texto) {
      if (alTerminar) alTerminar();
      return;
    }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      if (alTerminar) alTerminar();
      return;
    }

    window.speechSynthesis.cancel();
    const locucion = new SpeechSynthesisUtterance(texto);
    locucion.lang = 'es-AR';
    locucion.rate = 1.03;
    locucion.pitch = 1;

    const voces = window.speechSynthesis.getVoices();
    const espanol = voces.filter(function (v) { return /^es/i.test(v.lang); });
    const argentina = espanol.filter(function (v) { return /AR/i.test(v.lang); })[0];
    if (argentina || espanol[0]) locucion.voice = argentina || espanol[0];

    let terminado = false;
    const finalizar = function () {
      if (terminado) return;
      terminado = true;
      if (alTerminar) alTerminar();
    };
    locucion.onend = finalizar;
    locucion.onerror = finalizar;
    window.speechSynthesis.speak(locucion);
  }

  // -------------------------------------------------------------------------
  // Conversación
  // -------------------------------------------------------------------------

  function procesarTexto(texto) {
    const limpio = String(texto || '').trim();
    if (!limpio || estado.ocupado) return;
    transcripcion('');

    if (estado.resumen) {
      const decision = normalizar(limpio);
      if (/^(si|dale|confirmo|confirmar|ok|okey|correcto|listo|guarda|guardalo|perfecto)$/.test(decision)) {
        confirmar();
        return;
      }
      if (/^(no|cancelar|anular|olvidalo|olvidate|borralo)$/.test(decision)) {
        cancelar();
        return;
      }
    }

    if (estado.opciones.length) {
      const elegida = elegirPorTexto(limpio);
      if (elegida) {
        agregarMensaje('usuario', limpio);
        procesarOpcion(elegida);
        return;
      }
      limpiarOpciones();
    }

    agregarMensaje('usuario', limpio);
    estado.textoCompleto = (estado.textoCompleto ? estado.textoCompleto + ' ' : '') + limpio;
    estado.ocupado = true;
    indicador('Interpretando…');
    $('btn-micro').disabled = true;

    api('voz.interpretar', {
      texto: limpio,
      borrador: estado.borrador,
      reprogramar: estado.reprogramar
    })
      .then(function (respuesta) {
        if (respuesta.intencion === 'PRESUPUESTO_CONSULTAR') {
          limpiarBorrador();
          abrirPresupuestos(respuesta.estado || 'TODOS');
          agregarMensaje('asistente', respuesta.mensaje || 'Abriendo presupuestos.');
          hablar(respuesta.mensaje || 'Abriendo presupuestos.');
          return;
        }

        if (respuesta.intencion === 'PRESUPUESTO_CREAR' ||
            respuesta.intencion === 'PRESUPUESTO_ESTADO') {
          manejarRespuestaPresupuesto(respuesta);
          return;
        }

        if (respuesta.intencion === 'ECONOMIA_CONSULTAR') {
          limpiarBorrador();
          const rango = (respuesta.datos && respuesta.datos.rango) ||
            (respuesta.rango && respuesta.rango.clave) || 'mes';
          abrirEconomia(rango);
          agregarMensaje('asistente', respuesta.mensaje || 'Abriendo economía.');
          hablar(respuesta.mensaje || 'Abriendo economía.');
          return;
        }

        if (respuesta.intencion === 'CONSULTAR' && respuesta.soportado && respuesta.rango) {
          limpiarBorrador();
          abrirAgendaRango(respuesta.rango);
          return;
        }

        if (respuesta.intencion === 'REPROGRAMAR') {
          manejarRespuestaReprogramar(respuesta);
          return;
        }

        if (respuesta.intencion === 'ANULAR') {
          manejarRespuestaAnular(respuesta);
          return;
        }

        if (respuesta.intencion === 'CLIENTE_CREAR' || respuesta.intencion === 'PROVEEDOR_CREAR') {
          estado.borrador = respuesta.datos;
          estado.accionPendiente = respuesta.intencion === 'CLIENTE_CREAR' ? 'crear_cliente' : 'crear_proveedor';

          if (respuesta.faltantes && respuesta.faltantes.length) {
            cerrarResumen();
            agregarMensaje('asistente', respuesta.pregunta);
            indicador(respuesta.pregunta);
            setTimeout(function () { hablar(respuesta.pregunta, iniciarEscucha); }, 0);
            return;
          }

          estado.resumen = respuesta;
          estado.idempotencia = nuevaClave();
          mostrarResumen(respuesta.resumen);
          agregarMensaje('asistente', 'Revisá el resumen. ¿Confirmás?');
          indicador('Decí «sí» o tocá Confirmar');
          setTimeout(function () {
            hablar(respuesta.resumen + ' ¿Confirmás?', iniciarEscucha);
          }, 0);
          return;
        }

        if (!respuesta.soportado) {
          agregarMensaje('asistente', respuesta.mensaje);
          limpiarBorrador();
          hablar(respuesta.mensaje);
          return;
        }

        estado.borrador = respuesta.datos;

        if (respuesta.faltantes && respuesta.faltantes.length) {
          cerrarResumen();
          agregarMensaje('asistente', respuesta.pregunta);
          indicador(respuesta.pregunta);
          setTimeout(function () { hablar(respuesta.pregunta, iniciarEscucha); }, 0);
          return;
        }

        estado.resumen = respuesta;
        estado.idempotencia = nuevaClave();
        mostrarResumen(respuesta.resumen);
        agregarMensaje('asistente', 'Revisá el resumen. ¿Confirmás?');
        indicador('Decí «sí» o tocá Confirmar');
        setTimeout(function () {
          hablar(respuesta.resumen + ' ¿Confirmás?', iniciarEscucha);
        }, 0);
      })
      .catch(function (error) {
        manejarError(error);
      })
      .finally(function () {
        estado.ocupado = false;
        $('btn-micro').disabled = false;
      });
  }

  function mostrarResumen(texto) {
    $('resumen-texto').textContent = texto;
    $('tarjeta-resumen').classList.remove('oculto');
    $('tarjeta-resumen').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function cerrarResumen() {
    estado.resumen = null;
    estado.idempotencia = '';
    $('tarjeta-resumen').classList.add('oculto');
    $('resumen-texto').textContent = '';
  }

  function limpiarBorrador() {
    estado.borrador = null;
    estado.textoCompleto = '';
    estado.reprogramar = null;
    estado.anular = null;
    estado.accionPendiente = '';
    limpiarOpciones();
    cerrarResumen();
  }

  function deshabilitarResumen(deshabilitar) {
    ['btn-confirmar', 'btn-corregir', 'btn-cancelar'].forEach(function (id) {
      $(id).disabled = !!deshabilitar;
    });
  }

  function manejarRespuestaPresupuesto(respuesta) {
    if (!respuesta.soportado) {
      agregarMensaje('asistente', respuesta.mensaje);
      indicador(respuesta.mensaje);
      hablar(respuesta.mensaje);
      return;
    }

    if (respuesta.faltantes && respuesta.faltantes.length) {
      cerrarResumen();
      agregarMensaje('asistente', respuesta.pregunta || respuesta.mensaje);
      indicador(respuesta.pregunta || respuesta.mensaje);
      setTimeout(function () {
        hablar(respuesta.pregunta || respuesta.mensaje, iniciarEscucha);
      }, 0);
      return;
    }

    estado.borrador = respuesta.datos;
    estado.accionPendiente = respuesta.intencion === 'PRESUPUESTO_CREAR'
      ? 'crear_presupuesto'
      : 'estado_presupuesto';
    estado.resumen = respuesta;
    estado.idempotencia = nuevaClave();
    mostrarResumen(respuesta.resumen);
    agregarMensaje('asistente', 'Revisá el resumen. ¿Confirmás?');
    indicador('Decí «sí» o tocá Confirmar');
    setTimeout(function () {
      hablar(respuesta.resumen + ' ¿Confirmás?', iniciarEscucha);
    }, 0);
  }

  function manejarRespuestaReprogramar(respuesta) {
    if (respuesta.opciones && respuesta.opciones.length) {
      mostrarOpciones('reprogramar', respuesta.opciones);
      agregarMensaje('asistente', respuesta.pregunta);
      indicador(respuesta.pregunta);
      hablar(respuesta.pregunta);
      return;
    }

    if (respuesta.sin_resultados) {
      agregarMensaje('asistente', respuesta.mensaje);
      indicador(respuesta.mensaje);
      hablar(respuesta.mensaje);
      return;
    }

    if (respuesta.faltantes && respuesta.faltantes.length) {
      if (respuesta.datos && respuesta.datos.actividad_id) {
        estado.reprogramar = respuesta.datos;
      }
      cerrarResumen();
      agregarMensaje('asistente', respuesta.pregunta);
      indicador(respuesta.pregunta);
      setTimeout(function () { hablar(respuesta.pregunta, iniciarEscucha); }, 0);
      return;
    }

    estado.reprogramar = respuesta.datos;
    estado.accionPendiente = 'reprogramar';
    estado.resumen = { resumen: respuesta.resumen };
    estado.idempotencia = nuevaClave();
    mostrarResumen(respuesta.resumen);
    agregarMensaje('asistente', 'Revisá el cambio. ¿Confirmás?');
    indicador('Decí «sí» o tocá Confirmar');
    setTimeout(function () {
      hablar(respuesta.resumen + ' ¿Confirmás?', iniciarEscucha);
    }, 0);
  }

  function manejarRespuestaAnular(respuesta) {
    if (respuesta.opciones && respuesta.opciones.length) {
      mostrarOpciones('anular', respuesta.opciones);
      agregarMensaje('asistente', respuesta.pregunta);
      indicador(respuesta.pregunta);
      hablar(respuesta.pregunta);
      return;
    }

    if (respuesta.sin_resultados) {
      agregarMensaje('asistente', respuesta.mensaje);
      indicador(respuesta.mensaje);
      hablar(respuesta.mensaje);
      return;
    }

    if (respuesta.faltantes && respuesta.faltantes.length) {
      agregarMensaje('asistente', respuesta.pregunta);
      indicador(respuesta.pregunta);
      hablar(respuesta.pregunta);
      return;
    }

    estado.anular = respuesta.datos;
    estado.accionPendiente = 'anular';
    estado.resumen = { resumen: respuesta.resumen };
    mostrarResumen(respuesta.resumen);
    agregarMensaje('asistente', 'Revisá antes de anular. ¿Confirmás?');
    indicador('Decí «sí» o tocá Confirmar');
    setTimeout(function () {
      hablar(respuesta.resumen + ' ¿Confirmás?', iniciarEscucha);
    }, 0);
  }

  function mostrarOpciones(tipo, opciones) {
    const caja = $('opciones-accion');
    caja.innerHTML = '';
    estado.opciones = opciones.map(function (opcion) {
      return Object.assign({ _tipo: tipo }, opcion);
    });

    estado.opciones.forEach(function (opcion) {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'opcion-accion';
      boton.textContent = descripcionOpcion(opcion);
      boton.addEventListener('click', function () { procesarOpcion(opcion); });
      caja.appendChild(boton);
    });
    caja.classList.remove('oculto');
  }

  function limpiarOpciones() {
    estado.opciones = [];
    const caja = $('opciones-accion');
    if (!caja) return;
    caja.innerHTML = '';
    caja.classList.add('oculto');
  }

  function descripcionOpcion(opcion) {
    return fechaCorta(opcion.fecha) + ' ' + (opcion.hora || '--:--') +
      ' · ' + tipoLegible(opcion.tipo) +
      (opcion.cliente_nombre ? ' · ' + opcion.cliente_nombre : '') +
      (opcion.motivo ? ' · ' + opcion.motivo : '');
  }

  function elegirPorTexto(texto) {
    const limpio = normalizar(texto);
    if (/^(la )?(primera|1)$/.test(limpio)) return estado.opciones[0];
    if (/^(la )?(segunda|2)$/.test(limpio)) return estado.opciones[1];
    if (/^(la )?(tercera|3)$/.test(limpio)) return estado.opciones[2];

    const coincidencias = estado.opciones.filter(function (opcion) {
      const nombre = normalizar(opcion.cliente_nombre || '');
      const motivo = normalizar(opcion.motivo || '');
      if (nombre && limpio.indexOf(nombre) !== -1) return true;
      if (motivo && limpio.indexOf(motivo) !== -1) return true;
      const palabras = nombre.split(' ').filter(function (p) { return p.length >= 3; });
      return palabras.some(function (p) { return limpio.indexOf(p) !== -1; });
    });
    return coincidencias.length === 1 ? coincidencias[0] : null;
  }

  function procesarOpcion(opcion) {
    if (!opcion) return;
    const tipo = opcion._tipo || 'reprogramar';
    limpiarOpciones();

    if (tipo === 'anular') {
      estado.anular = opcion;
      estado.accionPendiente = 'anular';
      const resumen = 'Anular ' + tipoLegible(opcion.tipo) +
        (opcion.cliente_nombre ? ' con ' + opcion.cliente_nombre : '') +
        ' del ' + fechaCorta(opcion.fecha) + ' a las ' + (opcion.hora || '--:--') +
        '. Queda cancelada, no se borra.';
      estado.resumen = { resumen: resumen };
      mostrarResumen(resumen);
      agregarMensaje('asistente', 'Revisá antes de anular. ¿Confirmás?');
      indicador('Decí «sí» o tocá Confirmar');
      hablar(resumen + ' ¿Confirmás?', iniciarEscucha);
      return;
    }

    estado.reprogramar = opcion;
    agregarMensaje('asistente', '¿Para qué fecha y hora la reprogramo?');
    indicador('Decí la nueva fecha y hora');
    hablar('¿Para qué fecha y hora la reprogramo?', iniciarEscucha);
  }

  function confirmar() {
    if (!estado.resumen || estado.ocupado) return;

    if (estado.accionPendiente === 'reprogramar') {
      confirmarReprogramacion();
      return;
    }
    if (estado.accionPendiente === 'anular') {
      confirmarAnulacion();
      return;
    }
    if (estado.accionPendiente === 'crear_cliente') {
      confirmarCliente();
      return;
    }
    if (estado.accionPendiente === 'crear_proveedor') {
      confirmarProveedor();
      return;
    }
    if (estado.accionPendiente === 'crear_presupuesto' ||
        estado.accionPendiente === 'estado_presupuesto') {
      confirmarPresupuestoVoz();
      return;
    }
    if (!estado.borrador) return;

    estado.ocupado = true;
    deshabilitarResumen(true);
    indicador('Guardando…');

    const resumen = estado.resumen.resumen;

    api('voz.confirmar', {
      actividad: estado.borrador,
      texto: estado.textoCompleto,
      idempotencia: estado.idempotencia
    })
      .then(function (resultado) {
        const mensaje = resultado.repetido
          ? 'Esa actividad ya estaba guardada. Número ' + resultado.actividad_id + '.'
          : 'Listo. Guardé la actividad ' + resultado.actividad_id + '.';
        agregarMensaje('sistema', mensaje);
        hablar(resultado.repetido ? mensaje : 'Listo. La actividad quedó guardada.');
        limpiarBorrador();
        indicador('Tocá el micrófono para agendar otra');
        if (resumen) agregarMensaje('asistente', '¿Querés agendar otra cosa?');
      })
      .catch(function (error) {
        manejarError(error);
      })
      .finally(function () {
        estado.ocupado = false;
        $('btn-confirmar').disabled = false;
        $('btn-corregir').disabled = false;
        $('btn-cancelar').disabled = false;
      });
  }

  function confirmarCliente() {
    const datos = estado.borrador;
    if (!datos || estado.ocupado) return;

    estado.ocupado = true;
    deshabilitarResumen(true);
    indicador('Guardando cliente…');

    api('voz.cliente.crear', {
      cliente: {
        nombre: datos.nombre,
        apellido: datos.apellido,
        tipo: datos.tipo,
        telefono: datos.telefono,
        email: datos.email,
        direccion: datos.direccion,
        localidad: datos.localidad
      },
      texto: estado.textoCompleto,
      idempotencia: estado.idempotencia
    })
      .then(function (resultado) {
        const mensaje = resultado.repetido
          ? 'Este cliente ya estaba guardado.'
          : 'Listo. Guardé el cliente ' + resultado.cliente_id + '.';
        agregarMensaje('sistema', mensaje);
        hablar(resultado.repetido ? mensaje : 'Listo. El cliente quedó guardado.');
        limpiarBorrador();
        indicador('Tocá el micrófono para agendar otra');
        if (estado.resumen && estado.resumen.resumen) {
          agregarMensaje('asistente', '¿Querés cargar otro cliente?');
        }
      })
      .catch(function (error) {
        manejarError(error);
      })
      .finally(function () {
        estado.ocupado = false;
        $('btn-confirmar').disabled = false;
        $('btn-corregir').disabled = false;
        $('btn-cancelar').disabled = false;
      });
  }

  function confirmarProveedor() {
    const datos = estado.borrador;
    if (!datos || estado.ocupado) return;

    estado.ocupado = true;
    deshabilitarResumen(true);
    indicador('Guardando proveedor…');

    api('voz.proveedor.crear', {
      proveedor: {
        nombre_comercial: datos.nombre_comercial,
        contacto: datos.contacto,
        telefono: datos.telefono,
        email: datos.email,
        direccion: datos.direccion,
        materiales: datos.materiales
      },
      texto: estado.textoCompleto,
      idempotencia: estado.idempotencia
    })
      .then(function (resultado) {
        const mensaje = resultado.repetido
          ? 'Este proveedor ya estaba guardado.'
          : 'Listo. Guardé el proveedor ' + resultado.proveedor_id + '.';
        agregarMensaje('sistema', mensaje);
        hablar(resultado.repetido ? mensaje : 'Listo. El proveedor quedó guardado.');
        limpiarBorrador();
        indicador('Tocá el micrófono para agendar otra');
        if (estado.resumen && estado.resumen.resumen) {
          agregarMensaje('asistente', '¿Querés cargar otro proveedor?');
        }
      })
      .catch(function (error) {
        manejarError(error);
      })
      .finally(function () {
        estado.ocupado = false;
        $('btn-confirmar').disabled = false;
        $('btn-corregir').disabled = false;
        $('btn-cancelar').disabled = false;
      });
  }

  function confirmarPresupuestoVoz() {
    const datos = estado.borrador;
    if (!datos || estado.ocupado) return;
    const creando = estado.accionPendiente === 'crear_presupuesto';

    estado.ocupado = true;
    deshabilitarResumen(true);
    indicador(creando ? 'Guardando presupuesto…' : 'Actualizando presupuesto…');

    const peticion = creando
      ? api('presupuesto.crear', {
        presupuesto: datos,
        idempotencia: estado.idempotencia
      })
      : api('presupuesto.estado', {
        presupuesto_id: datos.presupuesto_id,
        estado: datos.estado,
        motivo: 'Cambio por voz'
      });

    peticion
      .then(function (resultado) {
        const presupuesto = (resultado && resultado.presupuesto) || {};
        const id = presupuesto.presupuesto_id || datos.presupuesto_id;
        const mensaje = creando
          ? 'Listo. Guardé el presupuesto ' + id + '.'
          : 'Listo. El presupuesto ' + id + ' quedó ' +
            estadoPresupuestoLegible_(datos.estado).toLowerCase() + '.';
        agregarMensaje('sistema', mensaje);
        hablar(mensaje);
        limpiarBorrador();
        abrirPresupuestos('TODOS');
        if (id) {
          setTimeout(function () { abrirDetallePresupuesto(id); }, 350);
        }
      })
      .catch(function (error) { manejarError(error); })
      .finally(function () {
        estado.ocupado = false;
        deshabilitarResumen(false);
      });
  }

  function confirmarReprogramacion() {
    const datos = estado.reprogramar;
    if (!datos || estado.ocupado) return;

    estado.ocupado = true;
    deshabilitarResumen(true);
    indicador('Guardando cambio…');

    api('actividad.reprogramar', {
      actividad_id: datos.actividad_id,
      fecha: datos.fecha,
      hora: datos.hora,
      motivo: 'Reprogramada por voz',
      origen: 'VOZ',
      idempotencia: estado.idempotencia
    })
      .then(function (resultado) {
        const mensaje = resultado.repetido
          ? 'Ese cambio ya estaba guardado.'
          : 'Listo. La actividad quedó para el ' + fechaCorta(resultado.fecha) +
            ' a las ' + resultado.hora + '.';
        agregarMensaje('sistema', mensaje);
        hablar(mensaje);
        limpiarBorrador();
        if (estado.agendaDesde) {
          cargarAgenda(estado.agendaDesde, estado.agendaHasta, estado.agendaEtiqueta, false);
        }
      })
      .catch(function (error) { manejarError(error); })
      .finally(function () {
        estado.ocupado = false;
        deshabilitarResumen(false);
      });
  }

  function confirmarAnulacion() {
    const datos = estado.anular;
    if (!datos || estado.ocupado) return;

    estado.ocupado = true;
    deshabilitarResumen(true);
    indicador('Anulando…');

    api('actividad.anular', {
      actividad_id: datos.actividad_id,
      motivo: 'Anulada por voz'
    })
      .then(function () {
        const mensaje = 'Listo. La actividad quedó cancelada.';
        agregarMensaje('sistema', mensaje);
        hablar(mensaje);
        limpiarBorrador();
        if (estado.agendaDesde) {
          cargarAgenda(estado.agendaDesde, estado.agendaHasta, estado.agendaEtiqueta, false);
        }
      })
      .catch(function (error) { manejarError(error); })
      .finally(function () {
        estado.ocupado = false;
        deshabilitarResumen(false);
      });
  }

  function corregir() {
    if (estado.ocupado) return;

    if (estado.accionPendiente === 'reprogramar') {
      estado.resumen = null;
      estado.idempotencia = '';
      cerrarResumen();
      estado.accionPendiente = '';
      agregarMensaje('asistente', '¿Para qué fecha y hora la reprogramo?');
      indicador('Decí la nueva fecha y hora');
      hablar('¿Para qué fecha y hora la reprogramo?', iniciarEscucha);
      return;
    }

    if (estado.accionPendiente === 'anular') {
      estado.anular = null;
      estado.accionPendiente = '';
      estado.resumen = null;
      cerrarResumen();
      agregarMensaje('asistente', '¿Cuál querés anular?');
      indicador('Decime cuál querés anular');
      hablar('¿Cuál querés anular?', iniciarEscucha);
      return;
    }

    cerrarResumen();
    transcripcion('');
    indicador('Decime qué querés corregir');
    hablar('Decime qué querés corregir.', iniciarEscucha);
  }

  function cancelar() {
    if (estado.ocupado) return;
    limpiarBorrador();
    agregarMensaje('sistema', 'Cancelado. No se guardó nada.');
    indicador('Tocá el micrófono y hablá');
    hablar('Listo, cancelado.');
  }

  // -------------------------------------------------------------------------
  // Agenda
  // -------------------------------------------------------------------------

  function abrirAgenda(rango) {
    estado.agendaRango = rango || 'hoy';
    const hoy = fechaISO(new Date());
    let desde = hoy;
    let hasta = hoy;
    let etiqueta = 'hoy';

    if (estado.agendaRango === 'manana') {
      desde = sumarDiasISO(hoy, 1);
      hasta = desde;
      etiqueta = 'mañana';
    } else if (estado.agendaRango === 'semana') {
      hasta = sumarDiasISO(hoy, 6);
      etiqueta = 'esta semana';
    }

    document.querySelectorAll('#pantalla-agenda .btn-filtro').forEach(function (boton) {
      boton.classList.toggle('activo', boton.getAttribute('data-rango') === estado.agendaRango);
    });

    irA('agenda');
    cargarAgenda(desde, hasta, etiqueta, true);
  }

  function abrirAgendaRango(rango) {
    estado.agendaRango = '';
    document.querySelectorAll('#pantalla-agenda .btn-filtro').forEach(function (boton) {
      boton.classList.remove('activo');
    });
    irA('agenda');
    cargarAgenda(rango.desde, rango.hasta, rango.etiqueta, true);
  }

  function cargarAgenda(desde, hasta, etiqueta, hablarResumen) {
    estado.agendaDesde = desde;
    estado.agendaHasta = hasta;
    estado.agendaEtiqueta = etiqueta;
    estado.agendaItems = [];

    $('agenda-titulo').textContent = 'Actividades para ' + etiqueta;
    $('agenda-mensaje').textContent = 'Cargando…';
    $('agenda-mensaje').classList.remove('ok');
    $('agenda-lista').innerHTML = '';

    api('actividad.listar', { desde: desde, hasta: hasta })
      .then(function (items) {
        estado.agendaItems = items || [];
        $('agenda-mensaje').textContent = '';
        renderizarAgenda(estado.agendaItems, etiqueta);
        if (hablarResumen) hablar(resumenAgenda(estado.agendaItems, etiqueta));
      })
      .catch(function (error) {
        if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
          manejarError(error);
          return;
        }
        $('agenda-mensaje').textContent = error.message;
        hablar('No pude cargar la agenda. ' + error.message);
      });
  }

  function renderizarAgenda(items, etiqueta) {
    const lista = $('agenda-lista');
    lista.innerHTML = '';

    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'No tenés actividades para ' + etiqueta + '.';
      lista.appendChild(vacio);
      return;
    }

    items.forEach(function (actividad) {
      const tarjeta = document.createElement('article');
      tarjeta.className = 'agenda-item';

      const hora = document.createElement('div');
      hora.className = 'agenda-hora';
      hora.textContent = actividad.hora || '--:--';

      const cuerpo = document.createElement('div');
      cuerpo.className = 'agenda-cuerpo';

      const titulo = document.createElement('strong');
      titulo.textContent = tipoLegible(actividad.tipo);

      const detalle = document.createElement('p');
      detalle.textContent = actividad.cliente_nombre
        ? actividad.cliente_nombre + ' · ' + (actividad.motivo || '')
        : (actividad.motivo || 'Sin detalle');

      const meta = document.createElement('span');
      meta.className = 'agenda-meta';
      meta.textContent = fechaCorta(actividad.fecha) + ' · ' + (actividad.estado || '');

      cuerpo.appendChild(titulo);
      cuerpo.appendChild(detalle);
      cuerpo.appendChild(meta);

      const acciones = document.createElement('div');
      acciones.className = 'agenda-acciones';

      const reprogramar = document.createElement('button');
      reprogramar.type = 'button';
      reprogramar.className = 'btn-reprogramar';
      reprogramar.textContent = 'Reprogramar';
      reprogramar.addEventListener('click', function () { abrirDialogoReprogramar(actividad); });

      const anular = document.createElement('button');
      anular.type = 'button';
      anular.className = 'btn-anular';
      anular.textContent = 'Anular';
      anular.addEventListener('click', function () { anularDesdeAgenda(actividad); });

      acciones.appendChild(reprogramar);
      acciones.appendChild(anular);

      tarjeta.appendChild(hora);
      tarjeta.appendChild(cuerpo);
      tarjeta.appendChild(acciones);
      lista.appendChild(tarjeta);
    });
  }

  function abrirDialogoReprogramar(actividad) {
    estado.reprogramarDialogo = actividad;
    const detalle = tipoLegible(actividad.tipo) +
      (actividad.cliente_nombre ? ' con ' + actividad.cliente_nombre : '') +
      (actividad.motivo ? ' · ' + actividad.motivo : '');
    $('reprogramar-detalle').textContent = detalle;
    $('reprogramar-fecha').value = actividad.fecha || fechaISO(new Date());
    $('reprogramar-hora').value = actividad.hora || '09:00';

    const dialogo = $('dialogo-reprogramar');
    if (dialogo.showModal) {
      dialogo.showModal();
    } else {
      dialogo.setAttribute('open', 'open');
    }
  }

  function cerrarDialogoReprogramar() {
    const dialogo = $('dialogo-reprogramar');
    if (dialogo.close) {
      dialogo.close();
    } else {
      dialogo.removeAttribute('open');
    }
  }

  async function guardarReprogramacion(evento) {
    evento.preventDefault();
    const actividad = estado.reprogramarDialogo;
    if (!actividad) return;

    const fecha = $('reprogramar-fecha').value;
    const hora = $('reprogramar-hora').value;
    if (!fecha || !hora) {
      window.alert('Completá la fecha y la hora.');
      return;
    }

    const boton = $('form-reprogramar').querySelector('button[type="submit"]');
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    try {
      const resultado = await api('actividad.reprogramar', {
        actividad_id: actividad.actividad_id,
        fecha: fecha,
        hora: hora,
        motivo: 'Reprogramada desde la agenda',
        origen: 'MANUAL'
      });
      cerrarDialogoReprogramar();
      const mensaje = 'Actividad reprogramada para el ' +
        fechaCorta(resultado.fecha) + ' a las ' + resultado.hora + '.';
      agregarMensaje('sistema', mensaje);
      hablar('Listo. La actividad quedó reprogramada.');
      if (estado.agendaDesde) {
        cargarAgenda(estado.agendaDesde, estado.agendaHasta, estado.agendaEtiqueta, false);
      }
    } catch (error) {
      window.alert(error.message);
    } finally {
      boton.disabled = false;
      boton.textContent = 'Guardar cambio';
    }
  }

  function anularDesdeAgenda(actividad) {
    const referencia = actividad.motivo || actividad.actividad_id;
    const seguro = window.confirm('¿Anular «' + referencia + '»?\n\n' +
      'No se borra: queda marcada como cancelada.');
    if (!seguro) return;

    api('actividad.anular', {
      actividad_id: actividad.actividad_id,
      motivo: 'Anulada desde la agenda'
    })
      .then(function () {
        agregarMensaje('sistema', 'Actividad anulada.');
        hablar('Actividad anulada.');
        if (estado.agendaDesde) {
          cargarAgenda(estado.agendaDesde, estado.agendaHasta, estado.agendaEtiqueta, false);
        } else {
          abrirAgenda('hoy');
        }
      })
      .catch(function (error) {
        $('agenda-mensaje').textContent = error.message;
        hablar('No pude anular la actividad. ' + error.message);
      });
  }

  // -------------------------------------------------------------------------
  // Clientes y proveedores
  // -------------------------------------------------------------------------

  function abrirDirectorio(tipo) {
    estado.directorioTipo = tipo === 'proveedores' ? 'proveedores' : 'clientes';
    estado.directorioItems = [];
    estado.directorioSeleccion = null;
    $('buscar-directorio').value = '';
    cerrarDetalleDirectorio();
    actualizarTabsDirectorio();
    irA('directorio');
    cargarDirectorio();
  }

  function actualizarTabsDirectorio() {
    const esClientes = estado.directorioTipo === 'clientes';
    document.querySelectorAll('.directorio-tabs .btn-filtro').forEach(function (boton) {
      boton.classList.toggle('activo', boton.getAttribute('data-tipo') === estado.directorioTipo);
    });
    $('directorio-titulo').textContent = esClientes ? 'Clientes' : 'Proveedores';
    $('btn-nuevo-directorio').textContent = esClientes ? 'Nuevo cliente' : 'Nuevo proveedor';
    $('buscar-directorio').placeholder = esClientes
      ? 'Buscar cliente por nombre, teléfono o email'
      : 'Buscar proveedor por nombre, teléfono o email';
  }

  async function cargarDirectorio() {
    if (estado.directorioCargando) return;
    estado.directorioCargando = true;

    const esClientes = estado.directorioTipo === 'clientes';
    const texto = $('buscar-directorio').value.trim();
    $('directorio-mensaje').textContent = 'Cargando…';
    $('directorio-mensaje').classList.remove('ok');
    $('directorio-lista').innerHTML = '';

    try {
      const items = await api(esClientes ? 'cliente.buscar' : 'proveedor.buscar', { texto: texto });
      estado.directorioItems = items || [];
      renderizarDirectorio(estado.directorioItems);
    } catch (error) {
      $('directorio-mensaje').textContent = error.message;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      }
    } finally {
      estado.directorioCargando = false;
    }
  }

  function renderizarDirectorio(items) {
    const lista = $('directorio-lista');
    lista.innerHTML = '';
    const esClientes = estado.directorioTipo === 'clientes';

    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = esClientes
        ? 'No encontré clientes con esa búsqueda.'
        : 'No encontré proveedores con esa búsqueda.';
      lista.appendChild(vacio);
      $('directorio-mensaje').textContent = '';
      return;
    }

    $('directorio-mensaje').textContent = items.length +
      (items.length === 1 ? ' registro.' : ' registros.');

    items.forEach(function (item) {
      const tarjeta = document.createElement('button');
      tarjeta.type = 'button';
      tarjeta.className = 'directorio-item';

      const nombre = document.createElement('strong');
      const meta = document.createElement('span');
      meta.className = 'directorio-meta';

      if (esClientes) {
        nombre.textContent = item.nombre_completo || item.nombre || item.cliente_id;
        const partes = [item.tipo || 'Cliente', item.telefono || 'Sin teléfono'];
        if (item.email) partes.push(item.email);
        meta.textContent = partes.join(' · ');
      } else {
        nombre.textContent = item.nombre_comercial || item.proveedor_id;
        const partes = [];
        if (item.contacto) partes.push(item.contacto);
        partes.push(item.telefono || 'Sin teléfono');
        if (item.materiales) partes.push(item.materiales);
        meta.textContent = partes.join(' · ');
      }

      const detalle = document.createElement('span');
      detalle.className = 'directorio-detalle-linea';
      const direccion = item.direccion || item.localidad || '';
      detalle.textContent = direccion || (item.observaciones || '');

      tarjeta.appendChild(nombre);
      tarjeta.appendChild(meta);
      if (detalle.textContent) tarjeta.appendChild(detalle);
      tarjeta.addEventListener('click', function () { abrirDetalleEntidad(item); });
      lista.appendChild(tarjeta);
    });
  }

  async function abrirDetalleEntidad(item) {
    if (!item) return;
    const esClientes = estado.directorioTipo === 'clientes';
    const id = esClientes ? item.cliente_id : item.proveedor_id;
    if (!id) return;

    estado.directorioSeleccion = item;
    const contenedor = $('directorio-detalle');
    contenedor.classList.remove('oculto');
    contenedor.innerHTML = '<p class="ayuda">Cargando historial…</p>';
    contenedor.scrollIntoView({ behavior: 'smooth', block: 'start' });

    try {
      const datos = await api(esClientes ? 'cliente.historial' : 'proveedor.historial',
        esClientes ? { cliente_id: id } : { proveedor_id: id });
      renderizarDetalleDirectorio(datos);
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      contenedor.innerHTML = '';
      const mensaje = document.createElement('p');
      mensaje.className = 'mensaje-error';
      mensaje.textContent = error.message;
      contenedor.appendChild(mensaje);
    }
  }

  function renderizarDetalleDirectorio(datos) {
    const esClientes = estado.directorioTipo === 'clientes';
    const entidad = esClientes ? datos.cliente : datos.proveedor;
    if (!entidad) return;
    estado.directorioSeleccion = entidad;

    const contenedor = $('directorio-detalle');
    contenedor.innerHTML = '';

    const cabecera = document.createElement('div');
    cabecera.className = 'detalle-cabecera';

    const titulos = document.createElement('div');
    const titulo = document.createElement('h2');
    titulo.textContent = esClientes
      ? (entidad.nombre_completo || entidad.nombre || entidad.cliente_id)
      : (entidad.nombre_comercial || entidad.proveedor_id);
    const identificador = document.createElement('p');
    identificador.className = 'detalle-id';
    identificador.textContent = (esClientes ? entidad.cliente_id : entidad.proveedor_id) +
      ' · ' + (entidad.estado || '');
    titulos.appendChild(titulo);
    titulos.appendChild(identificador);

    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'btn-texto';
    cerrar.textContent = 'Cerrar';
    cerrar.addEventListener('click', cerrarDetalleDirectorio);

    cabecera.appendChild(titulos);
    cabecera.appendChild(cerrar);
    contenedor.appendChild(cabecera);

    const campos = document.createElement('div');
    campos.className = 'detalle-campos';
    if (esClientes) {
      agregarCampoDirectorio_(campos, 'Tipo', entidad.tipo);
      agregarCampoDirectorio_(campos, 'Teléfono', entidad.telefono);
      agregarCampoDirectorio_(campos, 'Email', entidad.email);
      agregarCampoDirectorio_(campos, 'Dirección', entidad.direccion);
      agregarCampoDirectorio_(campos, 'Localidad', entidad.localidad);
      agregarCampoDirectorio_(campos, 'Observaciones', entidad.observaciones);
    } else {
      agregarCampoDirectorio_(campos, 'Contacto', entidad.contacto);
      agregarCampoDirectorio_(campos, 'Teléfono', entidad.telefono);
      agregarCampoDirectorio_(campos, 'Email', entidad.email);
      agregarCampoDirectorio_(campos, 'Dirección', entidad.direccion);
      agregarCampoDirectorio_(campos, 'Materiales o servicios', entidad.materiales);
      agregarCampoDirectorio_(campos, 'Condiciones de pago', entidad.condiciones_pago);
      agregarCampoDirectorio_(campos, 'Observaciones', entidad.observaciones);
    }
    agregarCampoDirectorio_(campos, 'Alta', fechaHoraCorta(entidad.fecha_alta));
    contenedor.appendChild(campos);

    const acciones = document.createElement('div');
    acciones.className = 'detalle-acciones';
    const activo = String(entidad.estado || '').toUpperCase() === 'ACTIVO';

    if (activo && puedeEscribir()) {
      const editar = document.createElement('button');
      editar.type = 'button';
      editar.className = 'btn-principal';
      editar.textContent = 'Editar';
      editar.addEventListener('click', function () { abrirFormularioEntidad(entidad); });
      acciones.appendChild(editar);
    }

    if (esPropietario()) {
      const duplicados = document.createElement('button');
      duplicados.type = 'button';
      duplicados.className = 'btn-secundario';
      duplicados.textContent = 'Buscar duplicados';
      duplicados.addEventListener('click', abrirDialogoDuplicados);
      acciones.appendChild(duplicados);

      if (activo) {
        const anular = document.createElement('button');
        anular.type = 'button';
        anular.className = 'btn-peligro';
        anular.textContent = 'Anular';
        anular.addEventListener('click', anularEntidadSeleccionada);
        acciones.appendChild(anular);
      }
    } else {
      const aviso = document.createElement('p');
      aviso.className = 'ayuda';
      aviso.textContent = puedeEscribir()
        ? 'Solo el propietario puede anular o fusionar registros.'
        : 'Tu usuario es de solo lectura.';
      acciones.appendChild(aviso);
    }
    contenedor.appendChild(acciones);

    const historialTitulo = document.createElement('h3');
    historialTitulo.textContent = 'Historial de actividades';
    contenedor.appendChild(historialTitulo);

    const resumen = datos.resumen || {};
    const resumenTexto = document.createElement('p');
    resumenTexto.className = 'detalle-resumen';
    resumenTexto.textContent = 'Total ' + (resumen.total || 0) +
      ' · Pendientes ' + (resumen.pendientes || 0) +
      ' · Realizadas ' + (resumen.realizadas || 0) +
      ' · Canceladas ' + (resumen.canceladas || 0);
    contenedor.appendChild(resumenTexto);

    const actividades = datos.actividades || [];
    if (!actividades.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'Todavía no hay actividades vinculadas.';
      contenedor.appendChild(vacio);
      return;
    }

    const historial = document.createElement('div');
    historial.className = 'historial-lista';
    actividades.forEach(function (actividad) {
      const item = document.createElement('div');
      item.className = 'historial-item';

      const linea = document.createElement('div');
      linea.className = 'historial-linea';
      const tipo = document.createElement('strong');
      tipo.textContent = tipoLegible(actividad.tipo);
      const fecha = document.createElement('span');
      fecha.textContent = fechaCorta(actividad.fecha) +
        (actividad.hora ? ' ' + actividad.hora : '');
      linea.appendChild(tipo);
      linea.appendChild(fecha);

      const motivo = document.createElement('p');
      motivo.textContent = actividad.motivo || 'Sin detalle';

      const meta = document.createElement('span');
      meta.className = 'historial-meta';
      meta.textContent = (actividad.estado || '') +
        (actividad.origen ? ' · ' + actividad.origen : '');

      item.appendChild(linea);
      item.appendChild(motivo);
      item.appendChild(meta);
      historial.appendChild(item);
    });
    contenedor.appendChild(historial);
  }

  function agregarCampoDirectorio_(contenedor, etiqueta, valor) {
    const campo = document.createElement('div');
    campo.className = 'detalle-campo';
    const nombre = document.createElement('span');
    nombre.textContent = etiqueta;
    const dato = document.createElement('strong');
    dato.textContent = valor || '—';
    campo.appendChild(nombre);
    campo.appendChild(dato);
    contenedor.appendChild(campo);
  }

  function cerrarDetalleDirectorio() {
    estado.directorioSeleccion = null;
    const contenedor = $('directorio-detalle');
    contenedor.innerHTML = '';
    contenedor.classList.add('oculto');
  }

  function esPropietario() {
    return String((estado.usuario && estado.usuario.rol) || '').toUpperCase() === 'PROPIETARIO';
  }

  function abrirFormularioEntidad(entidad) {
    const esClientes = estado.directorioTipo === 'clientes';
    const id = entidad && (esClientes ? entidad.cliente_id : entidad.proveedor_id);
    const edicion = !!id;

    if (edicion && !puedeEscribir()) {
      window.alert('Tu usuario es de solo lectura.');
      return;
    }

    estado.entidadEditando = edicion ? entidad : null;
    $('entidad-titulo').textContent = edicion
      ? (esClientes ? 'Editar cliente' : 'Editar proveedor')
      : (esClientes ? 'Nuevo cliente' : 'Nuevo proveedor');
    $('campos-cliente').classList.toggle('oculto', !esClientes);
    $('campos-proveedor').classList.toggle('oculto', esClientes);
    $('cliente-nombre').required = esClientes;
    $('proveedor-nombre').required = !esClientes;
    limpiarFormularioEntidad();
    if (edicion) cargarFormularioEntidad_(entidad);
    entidadMensaje('');
    mostrarDialogo_('dialogo-entidad');
    setTimeout(function () {
      if (esClientes) $('cliente-nombre').focus();
      else $('proveedor-nombre').focus();
    }, 50);
  }

  function cargarFormularioEntidad_(entidad) {
    if (estado.directorioTipo === 'clientes') {
      $('cliente-nombre').value = entidad.nombre || '';
      $('cliente-apellido').value = entidad.apellido || '';
      $('cliente-tipo').value = entidad.tipo || 'PARTICULAR';
      $('cliente-telefono').value = entidad.telefono || '';
      $('cliente-email').value = entidad.email || '';
      $('cliente-direccion').value = entidad.direccion || '';
      $('cliente-localidad').value = entidad.localidad || '';
      $('cliente-observaciones').value = entidad.observaciones || '';
      return;
    }

    $('proveedor-nombre').value = entidad.nombre_comercial || '';
    $('proveedor-contacto').value = entidad.contacto || '';
    $('proveedor-telefono').value = entidad.telefono || '';
    $('proveedor-email').value = entidad.email || '';
    $('proveedor-direccion').value = entidad.direccion || '';
    $('proveedor-materiales').value = entidad.materiales || '';
    $('proveedor-condiciones').value = entidad.condiciones_pago || '';
    $('proveedor-observaciones').value = entidad.observaciones || '';
  }

  function limpiarFormularioEntidad() {
    [
      'cliente-nombre', 'cliente-apellido', 'cliente-telefono', 'cliente-email',
      'cliente-direccion', 'cliente-localidad', 'cliente-observaciones',
      'proveedor-nombre', 'proveedor-contacto', 'proveedor-telefono', 'proveedor-email',
      'proveedor-direccion', 'proveedor-materiales', 'proveedor-condiciones',
      'proveedor-observaciones'
    ].forEach(function (id) {
      const nodo = $(id);
      if (nodo) nodo.value = '';
    });
    $('cliente-tipo').value = 'PARTICULAR';
  }

  function cerrarFormularioEntidad() {
    estado.entidadEditando = null;
    entidadMensaje('');
    ocultarDialogo_('dialogo-entidad');
  }

  function entidadMensaje(texto) {
    $('entidad-mensaje').textContent = texto || '';
  }

  async function guardarEntidad(evento) {
    evento.preventDefault();
    const esClientes = estado.directorioTipo === 'clientes';
    const boton = $('btn-entidad-guardar');
    const editando = estado.entidadEditando;
    const id = editando
      ? (esClientes ? editando.cliente_id : editando.proveedor_id)
      : '';

    const datos = esClientes ? {
      nombre: $('cliente-nombre').value.trim(),
      apellido: $('cliente-apellido').value.trim(),
      tipo: $('cliente-tipo').value,
      telefono: $('cliente-telefono').value.trim(),
      email: $('cliente-email').value.trim(),
      direccion: $('cliente-direccion').value.trim(),
      localidad: $('cliente-localidad').value.trim(),
      observaciones: $('cliente-observaciones').value.trim()
    } : {
      nombre_comercial: $('proveedor-nombre').value.trim(),
      contacto: $('proveedor-contacto').value.trim(),
      telefono: $('proveedor-telefono').value.trim(),
      email: $('proveedor-email').value.trim(),
      direccion: $('proveedor-direccion').value.trim(),
      materiales: $('proveedor-materiales').value.trim(),
      condiciones_pago: $('proveedor-condiciones').value.trim(),
      observaciones: $('proveedor-observaciones').value.trim()
    };

    if (esClientes && !datos.nombre) {
      entidadMensaje('Escribí el nombre del cliente.');
      return;
    }
    if (!esClientes && !datos.nombre_comercial) {
      entidadMensaje('Escribí el nombre comercial del proveedor.');
      return;
    }

    entidadMensaje('');
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    function enviar(forzar) {
      const cuerpo = {};
      cuerpo[esClientes ? 'cliente' : 'proveedor'] = Object.assign({}, datos);
      if (forzar) cuerpo[esClientes ? 'cliente' : 'proveedor'].forzar = true;
      if (id) cuerpo[esClientes ? 'cliente_id' : 'proveedor_id'] = id;
      return api(esClientes
        ? (id ? 'cliente.actualizar' : 'cliente.crear')
        : (id ? 'proveedor.actualizar' : 'proveedor.crear'), cuerpo);
    }

    try {
      let resultado;
      try {
        resultado = await enviar(false);
      } catch (error) {
        if (error.codigo !== 'DUPLICADO' ||
            !window.confirm(error.message + '\n\n¿Querés guardarlo igual?')) {
          throw error;
        }
        resultado = await enviar(true);
      }

      cerrarFormularioEntidad();
      if (!esClientes) estado.proveedoresFormularioCargados = false;
      $('buscar-directorio').value = '';
      await cargarDirectorio();
      $('directorio-mensaje').textContent = id
        ? (esClientes ? 'Cliente actualizado.' : 'Proveedor actualizado.')
        : (esClientes ? 'Cliente guardado.' : 'Proveedor guardado.');
      $('directorio-mensaje').classList.add('ok');
      abrirDetalleEntidad(esClientes
        ? { cliente_id: resultado.cliente_id }
        : { proveedor_id: resultado.proveedor_id });
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        entidadMensaje(error.message);
      }
    } finally {
      boton.disabled = false;
      boton.textContent = 'Guardar';
    }
  }

  function buscarDirectorio(evento) {
    evento.preventDefault();
    cerrarDetalleDirectorio();
    cargarDirectorio();
  }

  async function abrirDialogoDuplicados() {
    const entidad = estado.directorioSeleccion;
    if (!entidad) return;
    const esClientes = estado.directorioTipo === 'clientes';
    const id = esClientes ? entidad.cliente_id : entidad.proveedor_id;
    if (!id) return;

    $('duplicados-detalle').textContent = 'Buscando coincidencias…';
    $('duplicados-lista').innerHTML = '';
    mostrarDialogo_('dialogo-duplicados');

    try {
      const items = await api(esClientes ? 'cliente.duplicados' : 'proveedor.duplicados',
        esClientes ? { cliente_id: id } : { proveedor_id: id });
      renderizarDuplicados(items || [], entidad);
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarDialogoDuplicados();
        manejarError(error);
        return;
      }
      $('duplicados-detalle').textContent = error.message;
    }
  }

  function renderizarDuplicados(items, actual) {
    const lista = $('duplicados-lista');
    lista.innerHTML = '';
    const esClientes = estado.directorioTipo === 'clientes';

    if (!items.length) {
      $('duplicados-detalle').textContent = 'No encontré registros parecidos.';
      return;
    }

    $('duplicados-detalle').textContent =
      'Elegí cuál se conserva. El otro queda como FUSIONADO y no se borra.';

    items.forEach(function (item) {
      const candidato = esClientes ? item.cliente : item.proveedor;
      if (!candidato) return;

      const tarjeta = document.createElement('div');
      tarjeta.className = 'duplicado-item';

      const nombre = document.createElement('strong');
      nombre.textContent = nombreEntidadDirectorio_(candidato, esClientes);

      const motivos = document.createElement('p');
      motivos.className = 'duplicado-motivos';
      motivos.textContent = 'Coincide por: ' + (item.coincidencias || [])
        .map(motivoLegible).join(', ');

      const datos = document.createElement('span');
      datos.className = 'duplicado-datos';
      datos.textContent = [candidato.telefono, candidato.email, candidato.direccion]
        .filter(function (v) { return !!v; }).join(' · ');

      const acciones = document.createElement('div');
      acciones.className = 'duplicado-acciones';

      const conservarActual = document.createElement('button');
      conservarActual.type = 'button';
      conservarActual.className = 'btn-secundario';
      conservarActual.textContent = 'Conservar el actual';
      conservarActual.addEventListener('click', function () {
        fusionarEntidades(actual, candidato);
      });

      const conservarCandidato = document.createElement('button');
      conservarCandidato.type = 'button';
      conservarCandidato.className = 'btn-secundario';
      conservarCandidato.textContent = 'Conservar este';
      conservarCandidato.addEventListener('click', function () {
        fusionarEntidades(candidato, actual);
      });

      acciones.appendChild(conservarActual);
      acciones.appendChild(conservarCandidato);

      tarjeta.appendChild(nombre);
      tarjeta.appendChild(motivos);
      if (datos.textContent) tarjeta.appendChild(datos);
      tarjeta.appendChild(acciones);
      lista.appendChild(tarjeta);
    });
  }

  async function fusionarEntidades(principal, duplicado) {
    const esClientes = estado.directorioTipo === 'clientes';
    const principalId = esClientes ? principal.cliente_id : principal.proveedor_id;
    const duplicadoId = esClientes ? duplicado.cliente_id : duplicado.proveedor_id;
    if (!principalId || !duplicadoId) return;

    const nombrePrincipal = nombreEntidadDirectorio_(principal, esClientes);
    const nombreDuplicado = nombreEntidadDirectorio_(duplicado, esClientes);
    const seguro = window.confirm('¿Fusionar «' + nombreDuplicado + '» en «' +
      nombrePrincipal + '»?\n\nSe conserva «' + nombrePrincipal + '», se mueve el ' +
      'historial del otro y el duplicado queda marcado como FUSIONADO. No se borra nada.');
    if (!seguro) return;

    try {
      await api(esClientes ? 'cliente.fusionar' : 'proveedor.fusionar', {
        principal_id: principalId,
        duplicado_id: duplicadoId
      });
      cerrarDialogoDuplicados();
      await cargarDirectorio();
      $('directorio-mensaje').textContent = 'Fusión guardada.';
      $('directorio-mensaje').classList.add('ok');
      abrirDetalleEntidad(principal);
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarDialogoDuplicados();
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    }
  }

  function nombreEntidadDirectorio_(entidad, esClientes) {
    if (!entidad) return '';
    return esClientes
      ? (entidad.nombre_completo || entidad.nombre || entidad.cliente_id || '')
      : (entidad.nombre_comercial || entidad.proveedor_id || '');
  }

  function motivoLegible(motivo) {
    const nombres = {
      telefono: 'teléfono',
      email: 'email',
      nombre: 'nombre'
    };
    return nombres[String(motivo || '').toLowerCase()] || motivo;
  }

  function cerrarDialogoDuplicados() {
    ocultarDialogo_('dialogo-duplicados');
  }

  async function anularEntidadSeleccionada() {
    const entidad = estado.directorioSeleccion;
    if (!entidad || !esPropietario()) return;
    const esClientes = estado.directorioTipo === 'clientes';
    const id = esClientes ? entidad.cliente_id : entidad.proveedor_id;
    const nombre = nombreEntidadDirectorio_(entidad, esClientes);
    if (!id) return;

    const seguro = window.confirm('¿Anular «' + nombre + '»?\n\n' +
      'No se borra: queda marcado como ANULADO.');
    if (!seguro) return;

    try {
      const cuerpo = { motivo: 'Anulada desde la pantalla' };
      cuerpo[esClientes ? 'cliente_id' : 'proveedor_id'] = id;
      await api(esClientes ? 'cliente.anular' : 'proveedor.anular', cuerpo);
      cerrarDetalleDirectorio();
      await cargarDirectorio();
      $('directorio-mensaje').textContent = esClientes
        ? 'Cliente anulado.'
        : 'Proveedor anulado.';
      $('directorio-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    }
  }

  function abrirArticulos(filtro) {
    if (filtro !== undefined) {
      estado.articulosEstado = String(filtro || 'ACTIVO').toUpperCase();
    }
    estado.articulosItems = [];
    $('buscar-articulo').value = '';
    actualizarFiltrosArticulos();
    irA('articulos');
    cargarArticulos();
  }

  function actualizarFiltrosArticulos() {
    document.querySelectorAll('[data-estado-articulo]').forEach(function (boton) {
      boton.classList.toggle('activo',
        boton.getAttribute('data-estado-articulo') === estado.articulosEstado);
    });
    const titulos = {
      ACTIVO: 'Artículos activos',
      ANULADO: 'Artículos anulados',
      TODOS: 'Todos los artículos'
    };
    $('articulos-titulo').textContent =
      titulos[estado.articulosEstado] || titulos.ACTIVO;
  }

  function buscarArticulosPantalla(evento) {
    evento.preventDefault();
    cargarArticulos();
  }

  async function cargarArticulos() {
    if (estado.articulosCargando) return;
    estado.articulosCargando = true;

    const datos = {
      texto: $('buscar-articulo').value.trim(),
      estado: estado.articulosEstado
    };
    $('articulos-mensaje').textContent = 'Cargando…';
    $('articulos-mensaje').classList.remove('ok');
    $('articulos-lista').innerHTML = '';

    try {
      const items = await api('articulo.buscar', datos);
      estado.articulosItems = items || [];
      renderizarArticulos(estado.articulosItems);
    } catch (error) {
      $('articulos-mensaje').textContent = error.message;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      }
    } finally {
      estado.articulosCargando = false;
    }
  }

  function renderizarArticulos(items) {
    const lista = $('articulos-lista');
    lista.innerHTML = '';

    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = estado.articulosEstado === 'ACTIVO'
        ? 'Todavía no hay artículos cargados.'
        : 'No encontré artículos con ese filtro.';
      lista.appendChild(vacio);
      $('articulos-mensaje').textContent = '';
      return;
    }

    $('articulos-mensaje').textContent = items.length +
      (items.length === 1 ? ' artículo.' : ' artículos.');

    items.forEach(function (articulo) {
      const tarjeta = document.createElement('button');
      tarjeta.type = 'button';
      tarjeta.className = 'presupuesto-item articulo-item';

      const superior = document.createElement('div');
      superior.className = 'presupuesto-item-superior';

      const descripcion = document.createElement('strong');
      descripcion.textContent = articulo.descripcion || 'Artículo';

      const estadoNodo = document.createElement('span');
      estadoNodo.className = 'presupuesto-estado ' +
        (articulo.estado === 'ANULADO'
          ? 'presupuesto-estado-anulado'
          : 'presupuesto-estado-aceptado');
      estadoNodo.textContent = articulo.estado === 'ANULADO' ? 'Anulado' : 'Activo';

      superior.appendChild(descripcion);
      superior.appendChild(estadoNodo);

      const codigo = document.createElement('span');
      codigo.className = 'articulo-codigo';
      codigo.textContent = articulo.codigo_barras
        ? 'Código: ' + articulo.codigo_barras
        : 'Sin código de barras';

      const precios = document.createElement('span');
      precios.className = 'articulo-precios';
      precios.textContent = 'Venta ' + monedaPresupuesto_(articulo.precio_venta) +
        ' · Costo ' + monedaPresupuesto_(articulo.precio_ultimo);

      const meta = document.createElement('span');
      meta.className = 'presupuesto-meta';
      const partes = [articulo.unidad || 'UN'];
      if (articulo.proveedor_habitual) partes.push(articulo.proveedor_habitual);
      if (articulo.fecha_modificacion) {
        partes.push('Actualizado ' + fechaCorta(String(articulo.fecha_modificacion).slice(0, 10)));
      }
      meta.textContent = partes.join(' · ');

      tarjeta.appendChild(superior);
      tarjeta.appendChild(codigo);
      tarjeta.appendChild(precios);
      tarjeta.appendChild(meta);
      tarjeta.addEventListener('click', function () {
        abrirFormularioArticulo(articulo);
      });
      lista.appendChild(tarjeta);
    });
  }

  function abrirFormularioArticulo(articulo, opciones) {
    const config = opciones || {};
    const edicion = !!(articulo && articulo.material_id);
    if (!edicion && !puedeEscribir()) {
      window.alert('Tu usuario es de solo lectura.');
      return;
    }

    const escribible = puedeEscribir();
    const anulado = edicion && String(articulo.estado || '').toUpperCase() === 'ANULADO';
    estado.articuloEditando = edicion ? articulo : null;
    estado.articuloCallback = typeof config.callback === 'function' ? config.callback : null;
    estado.articuloGuardando = false;

    $('articulo-form-titulo').textContent = edicion ? 'Editar artículo' : 'Nuevo artículo';
    $('articulo-form-contexto').textContent = edicion
      ? articulo.material_id + ' · ' + (articulo.estado === 'ANULADO' ? 'Anulado' : 'Activo')
      : (config.codigo ? 'Artículo nuevo desde el código ' + config.codigo : 'Catálogo de artículos');
    $('articulo-descripcion').value = edicion ? (articulo.descripcion || '') : '';
    $('articulo-codigo').value = config.codigo ||
      (edicion ? (articulo.codigo_barras || '') : '');
    $('articulo-unidad').value = edicion ? (articulo.unidad || 'UN') : 'UN';
    $('articulo-precio-venta').value = edicion ? (articulo.precio_venta || 0) : 0;
    $('articulo-precio-ultimo').value = edicion ? (articulo.precio_ultimo || 0) : 0;
    $('articulo-proveedor').value = edicion ? (articulo.proveedor_habitual || '') : '';
    $('articulo-observaciones').value = edicion ? (articulo.observaciones || '') : '';
    $('articulo-form-mensaje').textContent = '';

    $('form-articulo').querySelectorAll('input, select, textarea').forEach(function (campo) {
      campo.disabled = !escribible;
    });
    $('btn-articulo-guardar').classList.toggle('oculto', !escribible);
    $('btn-articulo-anular').classList.toggle('oculto',
      !edicion || anulado || !escribible || !esPropietario());
    $('btn-articulo-reactivar').classList.toggle('oculto',
      !edicion || !anulado || !escribible || !esPropietario());

    mostrarDialogo_('dialogo-articulo');
    setTimeout(function () {
      if (escribible) $('articulo-descripcion').focus();
    }, 50);
  }

  function cerrarFormularioArticulo() {
    estado.articuloEditando = null;
    estado.articuloCallback = null;
    estado.articuloGuardando = false;
    $('articulo-form-mensaje').textContent = '';
    ocultarDialogo_('dialogo-articulo');
  }

  async function guardarArticulo(evento) {
    evento.preventDefault();
    if (estado.articuloGuardando || !puedeEscribir()) return;

    const editando = estado.articuloEditando;
    const entrada = {
      descripcion: $('articulo-descripcion').value.trim(),
      codigo_barras: $('articulo-codigo').value.trim(),
      unidad: $('articulo-unidad').value,
      precio_venta: Number($('articulo-precio-venta').value),
      precio_ultimo: Number($('articulo-precio-ultimo').value) || 0,
      proveedor_habitual: $('articulo-proveedor').value.trim(),
      observaciones: $('articulo-observaciones').value.trim()
    };

    if (!entrada.descripcion) {
      $('articulo-form-mensaje').textContent = 'Escribí la descripción del artículo.';
      return;
    }
    if (!(entrada.precio_venta >= 0)) {
      $('articulo-form-mensaje').textContent = 'El precio de venta no es válido.';
      return;
    }
    if (!(entrada.precio_ultimo >= 0)) {
      $('articulo-form-mensaje').textContent = 'El último costo no es válido.';
      return;
    }

    const boton = $('btn-articulo-guardar');
    const callback = estado.articuloCallback;
    estado.articuloGuardando = true;
    $('articulo-form-mensaje').textContent = '';
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    try {
      let resultado;
      if (editando) {
        resultado = await api('articulo.actualizar', Object.assign({
          material_id: editando.material_id
        }, entrada));
      } else {
        resultado = await api('articulo.crear', { articulo: entrada });
      }

      estado.articuloEditando = null;
      estado.articuloCallback = null;
      estado.articulosFormularioCargados = false;
      ocultarDialogo_('dialogo-articulo');
      if (pantallas.articulos && !pantallas.articulos.classList.contains('oculto')) {
        await cargarArticulos();
        $('articulos-mensaje').textContent = editando
          ? 'Artículo actualizado.'
          : 'Artículo creado.';
        $('articulos-mensaje').classList.add('ok');
      }
      if (callback) await callback(resultado);
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarFormularioArticulo();
        manejarError(error);
      } else {
        $('articulo-form-mensaje').textContent = error.message;
      }
    } finally {
      estado.articuloGuardando = false;
      boton.disabled = false;
      boton.textContent = 'Guardar artículo';
    }
  }

  async function anularArticuloActual() {
    const articulo = estado.articuloEditando;
    if (!articulo || !esPropietario()) return;
    const seguro = window.confirm('¿Anular «' + articulo.descripcion + '»?\n\n' +
      'No se borra: deja de aparecer para cargar en presupuestos.');
    if (!seguro) return;

    try {
      await api('articulo.anular', {
        material_id: articulo.material_id,
        motivo: 'Anulado desde la pantalla'
      });
      estado.articulosFormularioCargados = false;
      cerrarFormularioArticulo();
      await cargarArticulos();
      $('articulos-mensaje').textContent = 'Artículo anulado.';
      $('articulos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        $('articulo-form-mensaje').textContent = error.message;
      }
    }
  }

  async function reactivarArticuloActual() {
    const articulo = estado.articuloEditando;
    if (!articulo || !esPropietario()) return;

    try {
      await api('articulo.reactivar', { material_id: articulo.material_id });
      estado.articulosFormularioCargados = false;
      cerrarFormularioArticulo();
      await cargarArticulos();
      $('articulos-mensaje').textContent = 'Artículo reactivado.';
      $('articulos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        $('articulo-form-mensaje').textContent = error.message;
      }
    }
  }

  function escanearCodigoArticulo() {
    abrirEscaner({
      contexto: 'Escaneá el código del artículo.',
      callback: function (codigo) {
        $('articulo-codigo').value = codigo;
        $('articulo-codigo').focus();
      }
    });
  }

  function escanearBuscarArticulo() {
    abrirEscaner({
      contexto: 'Escaneá un código para buscarlo en el catálogo.',
      callback: buscarArticuloPorCodigoEscaneado_
    });
  }

  async function buscarArticuloPorCodigoEscaneado_(codigo) {
    try {
      const articulo = await api('articulo.por_codigo', { codigo_barras: codigo });
      if (articulo) {
        abrirFormularioArticulo(articulo);
        return;
      }
      const crear = window.confirm('No encontré el código ' + codigo +
        ' en el catálogo.\n\n¿Querés crear el artículo ahora?');
      if (crear) abrirFormularioArticulo(null, { codigo: codigo });
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    }
  }

  function abrirPresupuestos(filtro) {
    if (filtro !== undefined) {
      const nuevo = String(filtro || 'TODOS').toUpperCase();
      estado.presupuestosEstado = nuevo || 'TODOS';
    }
    estado.presupuestosItems = [];
    estado.presupuestoActual = null;
    $('buscar-presupuesto').value = '';
    cerrarDetallePresupuesto();
    actualizarFiltrosPresupuestos();
    irA('presupuestos');
    cargarPresupuestos();
  }

  function actualizarFiltrosPresupuestos() {
    document.querySelectorAll('.presupuestos-filtros .btn-filtro').forEach(function (boton) {
      boton.classList.toggle('activo',
        boton.getAttribute('data-estado') === estado.presupuestosEstado);
    });
    const titulos = {
      TODOS: 'Todos los presupuestos',
      PENDIENTE: 'Presupuestos pendientes',
      ENVIADO: 'Presupuestos enviados',
      ACEPTADO: 'Presupuestos aceptados',
      RECHAZADO: 'Presupuestos rechazados',
      VENCIDO: 'Presupuestos vencidos',
      ANULADO: 'Presupuestos anulados'
    };
    $('presupuestos-titulo').textContent =
      titulos[estado.presupuestosEstado] || titulos.TODOS;
  }

  async function cargarPresupuestos() {
    if (estado.presupuestosCargando) return;
    estado.presupuestosCargando = true;

    const texto = $('buscar-presupuesto').value.trim();
    const datos = { texto: texto };
    if (estado.presupuestosEstado !== 'TODOS') {
      datos.estado = estado.presupuestosEstado;
    }

    $('presupuestos-mensaje').textContent = 'Cargando…';
    $('presupuestos-mensaje').classList.remove('ok');
    $('presupuestos-lista').innerHTML = '';

    try {
      const items = await api('presupuesto.buscar', datos);
      estado.presupuestosItems = items || [];
      renderizarPresupuestos(estado.presupuestosItems);
    } catch (error) {
      $('presupuestos-mensaje').textContent = error.message;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      }
    } finally {
      estado.presupuestosCargando = false;
    }
  }

  function renderizarPresupuestos(items) {
    const lista = $('presupuestos-lista');
    lista.innerHTML = '';

    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = estado.presupuestosEstado === 'TODOS'
        ? 'Todavía no hay presupuestos cargados.'
        : 'No encontré presupuestos con ese filtro.';
      lista.appendChild(vacio);
      $('presupuestos-mensaje').textContent = '';
      return;
    }

    $('presupuestos-mensaje').textContent = items.length +
      (items.length === 1 ? ' presupuesto.' : ' presupuestos.');

    items.forEach(function (presupuesto) {
      const tarjeta = document.createElement('button');
      tarjeta.type = 'button';
      tarjeta.className = 'presupuesto-item';

      const superior = document.createElement('div');
      superior.className = 'presupuesto-item-superior';

      const identificador = document.createElement('strong');
      identificador.textContent = presupuesto.presupuesto_id || 'Presupuesto';

      const estadoNodo = document.createElement('span');
      estadoNodo.className = 'presupuesto-estado ' +
        estadoPresupuestoClase_(presupuesto.estado);
      estadoNodo.textContent = estadoPresupuestoLegible_(presupuesto.estado);

      superior.appendChild(identificador);
      superior.appendChild(estadoNodo);

      const cliente = document.createElement('span');
      cliente.className = 'presupuesto-cliente';
      cliente.textContent = presupuesto.cliente_nombre || presupuesto.cliente_id || 'Sin cliente';

      const descripcion = document.createElement('span');
      descripcion.className = 'presupuesto-descripcion';
      descripcion.textContent = presupuesto.descripcion_definitiva ||
        presupuesto.descripcion || 'Sin descripción';

      const meta = document.createElement('span');
      meta.className = 'presupuesto-meta';
      const partes = [
        tipoInstalacionLegible_(presupuesto.tipo_instalacion),
        'Solicitud ' + fechaCorta(presupuesto.fecha_solicitud)
      ];
      if (Number(presupuesto.importe_adicional) > 0) {
        partes.push('Adicional ' + monedaPresupuesto_(presupuesto.importe_adicional));
      }
      if (presupuesto.fecha_seguimiento) {
        partes.push('Seguimiento ' + fechaCorta(presupuesto.fecha_seguimiento));
      }
      if (presupuesto.vencido) {
        partes.push('Vencido');
      } else if (presupuesto.estado === 'ENVIADO' &&
                 presupuesto.dias_para_vencer !== null &&
                 presupuesto.dias_para_vencer >= 0 &&
                 presupuesto.dias_para_vencer <= 3) {
        partes.push('Vence en ' + presupuesto.dias_para_vencer +
          (presupuesto.dias_para_vencer === 1 ? ' día' : ' días'));
      }
      meta.textContent = partes.join(' · ');

      const total = document.createElement('span');
      total.className = 'presupuesto-total';
      const totalDefinitivo = Number(presupuesto.total_definitivo);
      total.textContent = monedaPresupuesto_(isFinite(totalDefinitivo)
        ? totalDefinitivo
        : presupuesto.total);

      tarjeta.appendChild(superior);
      tarjeta.appendChild(cliente);
      tarjeta.appendChild(descripcion);
      tarjeta.appendChild(meta);
      tarjeta.appendChild(total);
      tarjeta.addEventListener('click', function () {
        abrirDetallePresupuesto(presupuesto.presupuesto_id);
      });
      lista.appendChild(tarjeta);
    });
  }

  async function abrirDetallePresupuesto(id) {
    if (!id) return;

    estado.presupuestoActual = null;
    const contenedor = $('presupuesto-detalle');
    contenedor.classList.remove('oculto');
    contenedor.innerHTML = '<p class="ayuda">Cargando presupuesto…</p>';
    contenedor.scrollIntoView({ behavior: 'smooth', block: 'start' });

    try {
      const datos = await api('presupuesto.historial', { presupuesto_id: id });
      renderizarDetallePresupuesto(datos);
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      contenedor.innerHTML = '';
      const mensaje = document.createElement('p');
      mensaje.className = 'mensaje-error';
      mensaje.textContent = error.message;
      contenedor.appendChild(mensaje);
    }
  }

  function renderizarDetallePresupuesto(datos) {
    if (!datos || !datos.presupuesto) return;
    const presupuesto = datos.presupuesto;
    const items = datos.items || [];
    const adicionales = datos.adicionales || [];
    const puedeEditar = ['PENDIENTE', 'ENVIADO'].indexOf(presupuesto.estado) !== -1;
    const totalBase = Number(presupuesto.total_base !== undefined
      ? presupuesto.total_base
      : presupuesto.total) || 0;
    const importeAdicional = Number(presupuesto.importe_adicional) || 0;
    const totalDefinitivo = Number(presupuesto.total_definitivo);
    const totalMostrar = isFinite(totalDefinitivo)
      ? totalDefinitivo
      : totalBase + importeAdicional;
    const descripcionFinal = presupuesto.descripcion_definitiva || presupuesto.descripcion;
    estado.presupuestoActual = datos;

    const contenedor = $('presupuesto-detalle');
    contenedor.innerHTML = '';

    const cabecera = document.createElement('div');
    cabecera.className = 'detalle-cabecera';

    const titulos = document.createElement('div');
    const titulo = document.createElement('h2');
    titulo.textContent = presupuesto.cliente_nombre || presupuesto.cliente_id;
    const identificador = document.createElement('p');
    identificador.className = 'detalle-id';
    identificador.textContent = presupuesto.presupuesto_id + ' · ' +
      estadoPresupuestoLegible_(presupuesto.estado);
    titulos.appendChild(titulo);
    titulos.appendChild(identificador);

    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'btn-texto';
    cerrar.textContent = 'Cerrar';
    cerrar.addEventListener('click', cerrarDetallePresupuesto);

    cabecera.appendChild(titulos);
    cabecera.appendChild(cerrar);
    contenedor.appendChild(cabecera);

    const total = document.createElement('p');
    total.className = 'presupuesto-total-detalle';
    total.textContent = monedaPresupuesto_(totalMostrar) +
      (presupuesto.estado === 'ENVIADO' && presupuesto.fecha_vencimiento
        ? ' · Vence ' + fechaCorta(presupuesto.fecha_vencimiento)
        : '');
    contenedor.appendChild(total);
    if (importeAdicional > 0) {
      const desglose = document.createElement('p');
      desglose.className = 'ayuda';
      desglose.textContent = 'Base ' + monedaPresupuesto_(totalBase) +
        ' + adicionales ' + monedaPresupuesto_(importeAdicional);
      contenedor.appendChild(desglose);
    }

    const campos = document.createElement('div');
    campos.className = 'detalle-campos';
    agregarCampoDirectorio_(campos, 'Cliente', presupuesto.cliente_nombre);
    agregarCampoDirectorio_(campos, 'Teléfono', presupuesto.cliente_telefono);
    agregarCampoDirectorio_(campos, 'Dirección del cliente', presupuesto.cliente_direccion);
    agregarCampoDirectorio_(campos, 'Dirección del trabajo',
      presupuesto.direccion_trabajo || presupuesto.cliente_direccion);
    agregarCampoDirectorio_(campos, 'Instalación', tipoInstalacionLegible_(presupuesto.tipo_instalacion));
    agregarCampoDirectorio_(campos, 'Descripción', descripcionFinal);
    agregarCampoDirectorio_(campos, 'Solicitud', fechaCorta(presupuesto.fecha_solicitud));
    agregarCampoDirectorio_(campos, 'Envío', fechaCorta(presupuesto.fecha_envio));
    agregarCampoDirectorio_(campos, 'Validez', presupuesto.validez_dias + ' días');
    agregarCampoDirectorio_(campos, 'Seguimiento', fechaCorta(presupuesto.fecha_seguimiento));
    agregarCampoDirectorio_(campos, 'Observaciones', presupuesto.observaciones);
    contenedor.appendChild(campos);

    const acciones = document.createElement('div');
    acciones.className = 'detalle-acciones presupuesto-acciones';

    if (puedeEscribir()) {
      if (puedeEditar) {
        agregarAccionPresupuesto_(acciones, 'Editar', 'btn-secundario', function () {
          abrirFormularioPresupuesto(presupuesto);
        });
        agregarAccionPresupuesto_(acciones, 'Agregar ítem', 'btn-secundario', function () {
          abrirFormularioItemPresupuesto();
        });
      }

      if (presupuesto.estado === 'PENDIENTE') {
        agregarAccionPresupuesto_(acciones, 'Marcar enviado', 'btn-secundario', function () {
          cambiarEstadoPresupuesto('ENVIADO');
        });
        agregarAccionPresupuesto_(acciones, 'Aceptar', 'btn-principal', function () {
          cambiarEstadoPresupuesto('ACEPTADO');
        });
        agregarAccionPresupuesto_(acciones, 'Rechazar', 'btn-peligro', function () {
          cambiarEstadoPresupuesto('RECHAZADO');
        });
      } else if (presupuesto.estado === 'ENVIADO') {
        agregarAccionPresupuesto_(acciones, 'Aceptar', 'btn-principal', function () {
          cambiarEstadoPresupuesto('ACEPTADO');
        });
        agregarAccionPresupuesto_(acciones, 'Rechazar', 'btn-peligro', function () {
          cambiarEstadoPresupuesto('RECHAZADO');
        });
        agregarAccionPresupuesto_(acciones, 'Marcar vencido', 'btn-secundario', function () {
          cambiarEstadoPresupuesto('VENCIDO');
        });
      } else if (presupuesto.estado === 'VENCIDO') {
        agregarAccionPresupuesto_(acciones, 'Volver a enviar', 'btn-secundario', function () {
          cambiarEstadoPresupuesto('ENVIADO');
        });
      }
    }

    if (esPropietario() &&
        ['PENDIENTE', 'ENVIADO', 'VENCIDO'].indexOf(presupuesto.estado) !== -1) {
      agregarAccionPresupuesto_(acciones, 'Anular', 'btn-peligro', function () {
        cambiarEstadoPresupuesto('ANULADO');
      });
    }

    const tieneItemsActivos = items.some(function (item) {
      return String(item.estado || '').toUpperCase() !== 'ANULADO';
    });
    const tieneContenido = tieneItemsActivos || totalMostrar > 0;
    if (presupuesto.estado !== 'ANULADO' && tieneContenido) {
      agregarAccionPresupuesto_(acciones, 'PDF para cliente', 'btn-principal', function () {
        abrirPresupuestoPdf(datos);
      });
    }

    if (!puedeEscribir()) {
      const aviso = document.createElement('p');
      aviso.className = 'ayuda';
      aviso.textContent = 'Solo lectura: no podés modificar presupuestos.';
      acciones.appendChild(aviso);
    }
    contenedor.appendChild(acciones);

    const itemsTitulo = document.createElement('h3');
    itemsTitulo.textContent = 'Ítems';
    contenedor.appendChild(itemsTitulo);

    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'El presupuesto todavía no tiene ítems.';
      contenedor.appendChild(vacio);
    } else {
      const listaItems = document.createElement('div');
      listaItems.className = 'presupuesto-items';
      items.forEach(function (item) {
        listaItems.appendChild(crearLineaItemPresupuesto_(item, puedeEditar));
      });
      contenedor.appendChild(listaItems);
    }

    if (adicionales.length) {
      const adicionalesTitulo = document.createElement('h3');
      adicionalesTitulo.textContent = 'Adicionales';
      contenedor.appendChild(adicionalesTitulo);

      const listaAdicionales = document.createElement('div');
      listaAdicionales.className = 'presupuesto-items';
      adicionales.forEach(function (adicional) {
        listaAdicionales.appendChild(crearLineaAdicionalTrabajo_(adicional, false));
      });
      contenedor.appendChild(listaAdicionales);
    }

    const seguimientoTitulo = document.createElement('h3');
    seguimientoTitulo.textContent = 'Seguimiento';
    contenedor.appendChild(seguimientoTitulo);

    if (datos.seguimiento) {
      const seguimiento = document.createElement('p');
      seguimiento.className = 'presupuesto-seguimiento';
      seguimiento.textContent = fechaCorta(datos.seguimiento.fecha) +
        ' ' + datos.seguimiento.hora + ' · ' + estadoActividadLegible_(datos.seguimiento.estado);
      contenedor.appendChild(seguimiento);
    } else {
      const sinSeguimiento = document.createElement('p');
      sinSeguimiento.className = 'ayuda';
      sinSeguimiento.textContent = 'No hay un seguimiento pendiente.';
      contenedor.appendChild(sinSeguimiento);
    }

    if (datos.trabajo) {
      const trabajoTitulo = document.createElement('h3');
      trabajoTitulo.textContent = 'Trabajo generado';
      contenedor.appendChild(trabajoTitulo);

      const trabajo = document.createElement('p');
      trabajo.className = 'presupuesto-trabajo';
      trabajo.textContent = datos.trabajo.trabajo_id + ' · ' +
        estadoActividadLegible_(datos.trabajo.estado) + ' · ' +
        monedaPresupuesto_(totalMostrar);
      contenedor.appendChild(trabajo);
    }

    const historialTitulo = document.createElement('h3');
    historialTitulo.textContent = 'Historial de cambios';
    contenedor.appendChild(historialTitulo);

    const historial = datos.historial || [];
    if (!historial.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'Todavía no hay cambios registrados.';
      contenedor.appendChild(vacio);
      return;
    }

    const listaHistorial = document.createElement('div');
    listaHistorial.className = 'historial-lista';
    historial.slice(0, 30).forEach(function (log) {
      const item = document.createElement('div');
      item.className = 'historial-item';

      const linea = document.createElement('div');
      linea.className = 'historial-linea';
      const accion = document.createElement('strong');
      accion.textContent = accionPresupuestoLegible_(log.accion);
      const fecha = document.createElement('span');
      fecha.textContent = fechaHoraCorta(log.fecha);
      linea.appendChild(accion);
      linea.appendChild(fecha);

      const detalle = document.createElement('p');
      detalle.textContent = resumenDetalleLogPresupuesto_(log.detalle);

      const meta = document.createElement('span');
      meta.className = 'historial-meta';
      meta.textContent = (log.usuario || '') + (log.origen ? ' · ' + log.origen : '');

      item.appendChild(linea);
      if (detalle.textContent) item.appendChild(detalle);
      item.appendChild(meta);
      listaHistorial.appendChild(item);
    });
    contenedor.appendChild(listaHistorial);
  }

  function crearLineaItemPresupuesto_(item, puedeEditar) {
    const linea = document.createElement('div');
    linea.className = 'presupuesto-item-linea' +
      (item.estado === 'ANULADO' ? ' anulado' : '');

    const cuerpo = document.createElement('div');
    cuerpo.className = 'presupuesto-item-cuerpo';

    const descripcion = document.createElement('strong');
    descripcion.textContent = item.descripcion;

    const meta = document.createElement('span');
    meta.className = 'presupuesto-item-meta';
    meta.textContent = tipoItemPresupuestoLegible_(item.tipo) + ' · ' +
      item.cantidad + ' ' + item.unidad + ' × ' +
      monedaPresupuesto_(item.precio_unitario) +
      (item.material_id ? ' · ' + item.material_id : '') +
      (item.estado === 'ANULADO' ? ' · ANULADO' : '');

    cuerpo.appendChild(descripcion);
    cuerpo.appendChild(meta);

    const subtotal = document.createElement('span');
    subtotal.className = 'presupuesto-item-subtotal';
    subtotal.textContent = monedaPresupuesto_(item.subtotal);

    const acciones = document.createElement('div');
    acciones.className = 'presupuesto-item-acciones';
    if (puedeEditar && puedeEscribir() && item.estado !== 'ANULADO') {
      const editar = document.createElement('button');
      editar.type = 'button';
      editar.className = 'btn-reprogramar';
      editar.textContent = 'Editar';
      editar.addEventListener('click', function () {
        abrirFormularioItemPresupuesto(item);
      });

      const anular = document.createElement('button');
      anular.type = 'button';
      anular.className = 'btn-anular';
      anular.textContent = 'Anular';
      anular.addEventListener('click', function () {
        anularItemPresupuesto(item);
      });

      acciones.appendChild(editar);
      acciones.appendChild(anular);
    }

    linea.appendChild(cuerpo);
    linea.appendChild(subtotal);
    if (acciones.childNodes.length) linea.appendChild(acciones);
    return linea;
  }

  function agregarAccionPresupuesto_(contenedor, texto, clase, accion) {
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = clase;
    boton.textContent = texto;
    boton.addEventListener('click', accion);
    contenedor.appendChild(boton);
    return boton;
  }

  function crearElementoPdf_(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    if (clase) elemento.className = clase;
    if (texto !== undefined && texto !== null) elemento.textContent = String(texto);
    return elemento;
  }

  function crearMarcaPdf_() {
    const config = configPdfActual_();
    const marca = crearElementoPdf_('div', 'pdf-marca');
    const logo = crearElementoPdf_('img', 'pdf-logo');
    logo.src = config.logo || 'logo-zulox.jpg';
    logo.alt = config.nombre + (config.eslogan ? ' - ' + config.eslogan : '');
    marca.appendChild(logo);
    const datosMarca = crearElementoPdf_('div', 'pdf-marca-datos');
    datosMarca.appendChild(crearElementoPdf_('span', 'pdf-marca-nombre', config.nombre));
    if (config.eslogan) {
      datosMarca.appendChild(crearElementoPdf_('span', 'pdf-marca-eslogan', config.eslogan));
    }
    marca.appendChild(datosMarca);
    return marca;
  }

  function crearPiePdf_(documentoId) {
    const config = configPdfActual_();
    const pie = crearElementoPdf_('div', 'pdf-pie');
    pie.appendChild(crearElementoPdf_('span', null, config.pie || config.nombre));
    pie.appendChild(crearElementoPdf_('span', null, documentoId || ''));
    return pie;
  }

  function agregarDatoPdf_(contenedor, etiqueta, valor) {
    const texto = String(valor || '').trim();
    if (!texto) return;
    const dato = crearElementoPdf_('div', 'pdf-dato');
    dato.appendChild(crearElementoPdf_('span', 'pdf-dato-etiqueta', etiqueta));
    dato.appendChild(crearElementoPdf_('strong', 'pdf-dato-valor', texto));
    contenedor.appendChild(dato);
  }

  function cantidadPdf_(valor) {
    const numero = Number(valor) || 0;
    try {
      return numero.toLocaleString('es-AR', { maximumFractionDigits: 2 });
    } catch (error) {
      return String(numero);
    }
  }

  function prepararPdfBarra_(titulo, ayuda) {
    const tituloNodo = $('pdf-barra-titulo');
    const ayudaNodo = $('pdf-barra-ayuda');
    if (tituloNodo) tituloNodo.textContent = titulo;
    if (ayudaNodo) ayudaNodo.textContent = ayuda;
  }

  async function abrirPdfTrabajoActual(boton) {
    const datos = estado.trabajoActual;
    if (!datos || !datos.trabajo || !datos.trabajo.presupuesto_id) return;
    const trabajo = datos.trabajo;
    const adicionales = (datos.adicionales || []).filter(function (adicional) {
      return String(adicional.estado || 'ACTIVO').toUpperCase() !== 'ANULADO';
    });
    const textoAnterior = boton ? boton.textContent : '';

    if (boton) {
      boton.disabled = true;
      boton.textContent = 'Preparando PDF…';
    }

    try {
      const presupuesto = await api('presupuesto.obtener', {
        presupuesto_id: trabajo.presupuesto_id
      });
      if (estado.trabajoActual !== datos) return;
      if (!presupuesto || !presupuesto.presupuesto) {
        window.alert('No se encontró el presupuesto asociado al trabajo.');
        return;
      }
      const totalResumen = Number(datos.resumen && datos.resumen.importe_presupuestado);
      abrirPresupuestoPdf(presupuesto, {
        adicionales: adicionales,
        total: isFinite(totalResumen) ? totalResumen : Number(trabajo.importe_presupuestado) || 0,
        actualizado: adicionales.length > 0
      });
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    } finally {
      if (boton) {
        boton.disabled = false;
        boton.textContent = textoAnterior;
      }
    }
  }

  function abrirPresupuestoPdf(datos, opciones) {
    if (!datos || !datos.presupuesto) return;
    const opcionesPdf = opciones || {};
    const presupuesto = datos.presupuesto;
    const items = (datos.items || []).filter(function (item) {
      return String(item.estado || '').toUpperCase() !== 'ANULADO';
    });
    const adicionales = (opcionesPdf.adicionales || datos.adicionales || []).filter(function (adicional) {
      return String(adicional.estado || 'ACTIVO').toUpperCase() !== 'ANULADO';
    });
    const totalBase = Number(presupuesto.total_base !== undefined
      ? presupuesto.total_base
      : presupuesto.total) || 0;
    const totalAdicionales = adicionales.reduce(function (total, adicional) {
      return total + (Number(adicional.importe) || 0);
    }, 0);
    const totalDefinitivo = Number(presupuesto.total_definitivo);
    const totalGeneral = opcionesPdf.total !== undefined
      ? Number(opcionesPdf.total) || 0
      : (isFinite(totalDefinitivo) ? totalDefinitivo : totalBase + totalAdicionales);
    const actualizado = !!opcionesPdf.actualizado || adicionales.length > 0;
    const etiquetaDocumento = actualizado ? 'PRESUPUESTO ACTUALIZADO' : 'PRESUPUESTO';
    const nombreDocumento = actualizado ? 'Presupuesto actualizado' : 'Presupuesto';
    const descripcionDocumento = presupuesto.descripcion_definitiva ||
      presupuesto.descripcion;
    const descripcionBase = presupuesto.descripcion_base || presupuesto.descripcion;
    const documento = $('presupuesto-pdf-documento');
    documento.innerHTML = '';

    const fechaEmision = presupuesto.fecha_elaboracion || presupuesto.fecha_solicitud;
    documento.setAttribute('data-nombre',
      nombreDocumento + ' ' + (presupuesto.presupuesto_id || '') + ' - ' +
      (presupuesto.cliente_nombre || 'Cliente'));

    const cabecera = crearElementoPdf_('div', 'pdf-cabecera');
    const marca = crearMarcaPdf_();
    const numero = crearElementoPdf_('div', 'pdf-numero');
    numero.appendChild(crearElementoPdf_('span', null, etiquetaDocumento));
    numero.appendChild(crearElementoPdf_('strong', null, presupuesto.presupuesto_id || ''));
    numero.appendChild(crearElementoPdf_('small', null,
      fechaEmision ? 'Emitido el ' + fechaCorta(fechaEmision) : ''));
    cabecera.appendChild(marca);
    cabecera.appendChild(numero);
    documento.appendChild(cabecera);

    const destinatario = crearElementoPdf_('div', 'pdf-destinatario');
    destinatario.appendChild(crearElementoPdf_('span', null, 'Presupuesto preparado para'));
    destinatario.appendChild(crearElementoPdf_('h1', null,
      presupuesto.cliente_nombre || presupuesto.cliente_id || 'Cliente'));
    const contacto = [];
    if (presupuesto.cliente_telefono) contacto.push('Tel. ' + presupuesto.cliente_telefono);
    if (presupuesto.cliente_direccion) contacto.push(presupuesto.cliente_direccion);
    if (contacto.length) destinatario.appendChild(crearElementoPdf_('p', null, contacto.join(' · ')));
    documento.appendChild(destinatario);

    const datosTrabajo = crearElementoPdf_('div', 'pdf-datos');
    agregarDatoPdf_(datosTrabajo, 'Dirección del trabajo',
      presupuesto.direccion_trabajo || presupuesto.cliente_direccion);
    agregarDatoPdf_(datosTrabajo, 'Tipo de instalación',
      tipoInstalacionLegible_(presupuesto.tipo_instalacion));
    agregarDatoPdf_(datosTrabajo, 'Fecha de solicitud',
      fechaCorta(presupuesto.fecha_solicitud));
    agregarDatoPdf_(datosTrabajo, 'Validez',
      presupuesto.validez_dias ? presupuesto.validez_dias + ' días' : '');
    if (presupuesto.fecha_vencimiento) {
      agregarDatoPdf_(datosTrabajo, 'Válido hasta',
        fechaCorta(presupuesto.fecha_vencimiento));
    }
    documento.appendChild(datosTrabajo);

    if (descripcionDocumento) {
      const seccionDescripcion = crearElementoPdf_('section', 'pdf-seccion');
      seccionDescripcion.appendChild(crearElementoPdf_('h2', null, 'Descripción del trabajo'));
      seccionDescripcion.appendChild(crearElementoPdf_('p', 'pdf-descripcion',
        descripcionDocumento));
      documento.appendChild(seccionDescripcion);
    }

    const seccionDetalle = crearElementoPdf_('section', 'pdf-seccion');
    seccionDetalle.appendChild(crearElementoPdf_('h2', null, 'Detalle del presupuesto'));
    const envoltura = crearElementoPdf_('div', 'pdf-tabla-envoltura');
    const tabla = crearElementoPdf_('table', 'pdf-tabla');
    const thead = document.createElement('thead');
    const filaCabecera = document.createElement('tr');
    [
      { texto: 'Descripción', clase: '' },
      { texto: 'Cant.', clase: 'num' },
      { texto: 'Unidad', clase: 'num' },
      { texto: 'Precio unit.', clase: 'num' },
      { texto: 'Subtotal', clase: 'num' }
    ].forEach(function (columna) {
      const th = crearElementoPdf_('th', columna.clase || null, columna.texto);
      filaCabecera.appendChild(th);
    });
    thead.appendChild(filaCabecera);
    tabla.appendChild(thead);

    const tbody = document.createElement('tbody');
    items.forEach(function (item) {
      const fila = document.createElement('tr');
      const descripcion = document.createElement('td');
      descripcion.appendChild(crearElementoPdf_('strong', null, item.descripcion || ''));
      descripcion.appendChild(crearElementoPdf_('span', 'pdf-item-tipo',
        tipoItemPresupuestoLegible_(item.tipo)));
      fila.appendChild(descripcion);
      fila.appendChild(crearElementoPdf_('td', 'num', cantidadPdf_(item.cantidad)));
      fila.appendChild(crearElementoPdf_('td', 'num', item.unidad || ''));
      fila.appendChild(crearElementoPdf_('td', 'num', monedaPresupuesto_(item.precio_unitario)));
      fila.appendChild(crearElementoPdf_('td', 'num', monedaPresupuesto_(item.subtotal)));
      tbody.appendChild(fila);
    });
    if (!items.length) {
      const fila = document.createElement('tr');
      const descripcion = document.createElement('td');
      descripcion.setAttribute('colspan', '4');
      descripcion.textContent = descripcionBase || 'Trabajo según descripción';
      fila.appendChild(descripcion);
      fila.appendChild(crearElementoPdf_('td', 'num', monedaPresupuesto_(totalBase)));
      tbody.appendChild(fila);
    }
    adicionales.forEach(function (adicional) {
      const fila = document.createElement('tr');
      const descripcion = document.createElement('td');
      descripcion.appendChild(crearElementoPdf_('strong', null,
        adicional.descripcion || 'Adicional'));
      const fecha = adicional.fecha ? ' · ' + fechaCorta(adicional.fecha) : '';
      descripcion.appendChild(crearElementoPdf_('span', 'pdf-item-tipo',
        'Adicional' + fecha));
      fila.appendChild(descripcion);
      fila.appendChild(crearElementoPdf_('td', 'num', '1'));
      fila.appendChild(crearElementoPdf_('td', 'num', 'GLOBAL'));
      fila.appendChild(crearElementoPdf_('td', 'num',
        monedaPresupuesto_(adicional.importe)));
      fila.appendChild(crearElementoPdf_('td', 'num',
        monedaPresupuesto_(adicional.importe)));
      tbody.appendChild(fila);
    });
    tabla.appendChild(tbody);
    envoltura.appendChild(tabla);
    seccionDetalle.appendChild(envoltura);

    const total = crearElementoPdf_('div', 'pdf-total');
    total.appendChild(crearElementoPdf_('span', null,
      actualizado ? 'Total actualizado' : 'Total estimado'));
    total.appendChild(crearElementoPdf_('strong', null, monedaPresupuesto_(totalGeneral)));
    seccionDetalle.appendChild(total);
    if (adicionales.length) {
      seccionDetalle.appendChild(crearElementoPdf_('p', 'pdf-desglose',
        'Base ' + monedaPresupuesto_(totalBase) +
        ' + adicionales ' + monedaPresupuesto_(totalAdicionales)));
    }
    documento.appendChild(seccionDetalle);

    if (presupuesto.observaciones) {
      const seccionObservaciones = crearElementoPdf_('section', 'pdf-seccion');
      seccionObservaciones.appendChild(crearElementoPdf_('h2', null, 'Observaciones'));
      seccionObservaciones.appendChild(crearElementoPdf_('p', 'pdf-observaciones',
        presupuesto.observaciones));
      documento.appendChild(seccionObservaciones);
    }

    const nota = crearElementoPdf_('p', 'pdf-nota',
      'Valores expresados en pesos argentinos.' +
      (presupuesto.validez_dias
        ? ' Presupuesto válido por ' + presupuesto.validez_dias + ' días.'
        : ''));
    documento.appendChild(nota);

    documento.appendChild(crearPiePdf_(presupuesto.presupuesto_id || 'Presupuesto'));

    prepararPdfBarra_('Vista para enviar',
      'Tocá "Imprimir / Guardar PDF" y elegí "Guardar como PDF".');

    const overlay = $('presupuesto-pdf');
    overlay.classList.remove('oculto');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('pdf-abierto');
    $('btn-presupuesto-pdf-imprimir').focus();
  }

  function imprimirPresupuestoPdf() {
    const documento = $('presupuesto-pdf-documento');
    if (!documento || !documento.childNodes.length) return;
    const tituloAnterior = document.title;
    const nombre = documento.getAttribute('data-nombre') || 'Presupuesto';
    document.title = nombre;
    const restaurar = function () {
      document.title = tituloAnterior;
      window.removeEventListener('afterprint', restaurar);
    };
    window.addEventListener('afterprint', restaurar);
    window.print();
  }

  function cerrarPresupuestoPdf() {
    const overlay = $('presupuesto-pdf');
    overlay.classList.add('oculto');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('pdf-abierto');
    $('presupuesto-pdf-documento').innerHTML = '';
  }

  async function abrirReciboPago_(movimiento, boton) {
    if (!movimiento || !movimiento.movimiento_id || !movimiento.trabajo_id) return;
    if (String(movimiento.estado || '').toUpperCase() !== 'COBRADO') {
      window.alert('El recibo se genera cuando el cobro está cobrado.');
      return;
    }

    const textoAnterior = boton ? boton.textContent : '';
    if (boton) {
      boton.disabled = true;
      boton.textContent = 'Preparando...';
    }

    try {
      const datos = await api('economia.trabajo', {
        trabajo_id: movimiento.trabajo_id
      });
      if (!datos || !datos.trabajo) {
        throw new Error('No se encontró el trabajo del pago.');
      }
      abrirReciboPagoPdf_(movimiento, datos.trabajo, datos.movimientos || []);
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    } finally {
      if (boton) {
        boton.disabled = false;
        boton.textContent = textoAnterior;
      }
    }
  }

  function abrirReciboPagoPdf_(movimiento, trabajo, movimientos) {
    const documento = $('presupuesto-pdf-documento');
    documento.innerHTML = '';

    const cliente = movimiento.cliente_nombre || trabajo.cliente_nombre || 'Cliente';
    const trabajoId = movimiento.trabajo_id || trabajo.trabajo_id || '';
    const descripcion = movimiento.trabajo_descripcion ||
      trabajo.descripcion || 'Cobro de trabajo';
    const fechaPago = movimiento.fecha || trabajo.fecha_fin || trabajo.fecha_alta;
    const importe = Number(movimiento.importe) || 0;
    const presupuestado = Number(trabajo.presupuestado) || 0;

    const pagos = (movimientos || []).filter(function (pago) {
      return String(pago.tipo || '').toUpperCase() === 'INGRESO' &&
        String(pago.categoria || '').toUpperCase() === 'COBRO_CLIENTE' &&
        String(pago.estado || '').toUpperCase() === 'COBRADO';
    }).sort(function (a, b) {
      if (a.fecha !== b.fecha) return String(a.fecha).localeCompare(String(b.fecha));
      return String(a.movimiento_id).localeCompare(String(b.movimiento_id));
    });

    let cobradoHasta = 0;
    let encontrado = false;
    pagos.forEach(function (pago) {
      if (encontrado) return;
      cobradoHasta += Number(pago.importe) || 0;
      if (String(pago.movimiento_id) === String(movimiento.movimiento_id)) {
        encontrado = true;
      }
    });
    if (!encontrado) cobradoHasta = Number(trabajo.cobrado) || 0;

    const cobradoAntes = Math.max(0, cobradoHasta - importe);
    const saldoDespues = Math.max(0, presupuestado - cobradoHasta);

    documento.setAttribute('data-nombre',
      'Recibo ' + (movimiento.movimiento_id || '') + ' - ' + cliente);

    const cabecera = crearElementoPdf_('div', 'pdf-cabecera');
    const marca = crearMarcaPdf_();
    const numero = crearElementoPdf_('div', 'pdf-numero');
    numero.appendChild(crearElementoPdf_('span', null, 'RECIBO DE PAGO'));
    numero.appendChild(crearElementoPdf_('strong', null, movimiento.movimiento_id || ''));
    numero.appendChild(crearElementoPdf_('small', null,
      fechaPago ? 'Fecha de pago: ' + fechaCorta(fechaPago) : ''));
    cabecera.appendChild(marca);
    cabecera.appendChild(numero);
    documento.appendChild(cabecera);

    const destinatario = crearElementoPdf_('div', 'pdf-destinatario');
    destinatario.appendChild(crearElementoPdf_('span', null, 'Recibo de pago para'));
    destinatario.appendChild(crearElementoPdf_('h1', null, cliente));
    destinatario.appendChild(crearElementoPdf_('p', null,
      (trabajoId ? trabajoId + ' - ' : '') + descripcion));
    documento.appendChild(destinatario);

    const cajaImporte = crearElementoPdf_('div', 'pdf-recibo-caja');
    const textoImporte = crearElementoPdf_('div', 'pdf-recibo-caja-texto');
    textoImporte.appendChild(crearElementoPdf_('span', null, 'Importe recibido'));
    textoImporte.appendChild(crearElementoPdf_('small', null,
      'Pago confirmado' +
      (movimiento.medio_pago ? ' - ' + medioPagoLegible_(movimiento.medio_pago) : '')));
    cajaImporte.appendChild(textoImporte);
    cajaImporte.appendChild(crearElementoPdf_('strong', null,
      monedaPresupuesto_(importe)));
    documento.appendChild(cajaImporte);

    const datos = crearElementoPdf_('div', 'pdf-datos');
    agregarDatoPdf_(datos, 'Trabajo', trabajoId);
    agregarDatoPdf_(datos, 'Concepto', descripcion);
    agregarDatoPdf_(datos, 'Fecha de pago', fechaCorta(fechaPago));
    agregarDatoPdf_(datos, 'Medio de pago', medioPagoLegible_(movimiento.medio_pago));
    agregarDatoPdf_(datos, 'Detalle', movimiento.descripcion);
    agregarDatoPdf_(datos, 'Comprobante', movimiento.comprobante);
    documento.appendChild(datos);

    const seccionResumen = crearElementoPdf_('section', 'pdf-seccion');
    seccionResumen.appendChild(crearElementoPdf_('h2', null, 'Resumen del trabajo'));
    const resumen = crearElementoPdf_('div', 'pdf-recibo-resumen');
    [
      { etiqueta: 'Presupuestado', valor: presupuestado, clase: '' },
      { etiqueta: 'Cobrado antes del pago', valor: cobradoAntes, clase: '' },
      {
        etiqueta: 'Saldo luego del pago',
        valor: saldoDespues,
        clase: saldoDespues > 0 ? 'pendiente' : 'ok'
      }
    ].forEach(function (dato) {
      const bloque = crearElementoPdf_('div',
        'pdf-recibo-resumen-item ' + (dato.clase || ''));
      bloque.appendChild(crearElementoPdf_('span', null, dato.etiqueta));
      bloque.appendChild(crearElementoPdf_('strong', null,
        monedaPresupuesto_(dato.valor)));
      resumen.appendChild(bloque);
    });
    seccionResumen.appendChild(resumen);
    documento.appendChild(seccionResumen);

    documento.appendChild(crearElementoPdf_('p', 'pdf-nota',
      'Recibo interno de pago. No reemplaza factura.'));

    documento.appendChild(crearPiePdf_(movimiento.movimiento_id || 'Recibo'));

    prepararPdfBarra_('Recibo de pago',
      'Tocá "Imprimir / Guardar PDF" para entregar el recibo al cliente.');

    const overlay = $('presupuesto-pdf');
    overlay.classList.remove('oculto');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('pdf-abierto');
    $('btn-presupuesto-pdf-imprimir').focus();
  }

  function abrirReciboRemitoPagoPdf_(detalle, pago) {
    if (!detalle || !detalle.remito) return;
    const remito = detalle.remito;
    const pagoActual = pago || {};
    const esProveedor = String(remito.tipo || '').toUpperCase() === 'RECEPCION_PROVEEDOR';
    const entidad = remito.entidad_nombre || remito.cliente_nombre ||
      remito.proveedor_nombre || 'Sin entidad';
    const importe = Number(pagoActual.importe) || 0;
    const pagado = Number(remito.pagado) || 0;
    const saldo = Number(remito.saldo) || 0;
    const fechaPago = pagoActual.fecha || remito.fecha;
    const numeroPago = pagoActual.movimiento_id ||
      (remito.remito_id + '-' + String(fechaPago || '').replace(/-/g, ''));
    const titulo = esProveedor ? 'COMPROBANTE DE PAGO' : 'RECIBO DE PAGO';
    const descripcion = pagoActual.descripcion ||
      (esProveedor ? 'Pago de remito ' : 'Cobro de remito ') + remito.remito_id;

    const documento = $('presupuesto-pdf-documento');
    documento.innerHTML = '';
    documento.setAttribute('data-nombre',
      titulo + ' ' + remito.remito_id + ' - ' + entidad);

    const cabecera = crearElementoPdf_('div', 'pdf-cabecera');
    const marca = crearMarcaPdf_();
    const numero = crearElementoPdf_('div', 'pdf-numero');
    numero.appendChild(crearElementoPdf_('span', null, titulo));
    numero.appendChild(crearElementoPdf_('strong', null, remito.remito_id || ''));
    numero.appendChild(crearElementoPdf_('small', null,
      fechaPago ? 'Fecha de pago: ' + fechaCorta(fechaPago) : ''));
    cabecera.appendChild(marca);
    cabecera.appendChild(numero);
    documento.appendChild(cabecera);

    const destinatario = crearElementoPdf_('div', 'pdf-destinatario');
    destinatario.appendChild(crearElementoPdf_('span', null,
      esProveedor ? 'Pago realizado a' : 'Recibo de pago para'));
    destinatario.appendChild(crearElementoPdf_('h1', null, entidad));
    destinatario.appendChild(crearElementoPdf_('p', null,
      'Remito ' + (remito.remito_id || '') + ' - ' + remitoTipoLegible_(remito.tipo)));
    documento.appendChild(destinatario);

    const cajaImporte = crearElementoPdf_('div', 'pdf-recibo-caja');
    const textoImporte = crearElementoPdf_('div', 'pdf-recibo-caja-texto');
    textoImporte.appendChild(crearElementoPdf_('span', null,
      esProveedor ? 'Importe pagado' : 'Importe recibido'));
    textoImporte.appendChild(crearElementoPdf_('small', null,
      'Pago confirmado' +
      (pagoActual.medio_pago ? ' - ' + medioPagoLegible_(pagoActual.medio_pago) : '')));
    cajaImporte.appendChild(textoImporte);
    cajaImporte.appendChild(crearElementoPdf_('strong', null,
      monedaPresupuesto_(importe)));
    documento.appendChild(cajaImporte);

    const datos = crearElementoPdf_('div', 'pdf-datos');
    agregarDatoPdf_(datos, 'Remito', remito.remito_id);
    agregarDatoPdf_(datos, 'Fecha del remito', fechaCorta(remito.fecha));
    agregarDatoPdf_(datos, 'Fecha de pago', fechaCorta(fechaPago));
    agregarDatoPdf_(datos, 'Medio de pago', medioPagoLegible_(pagoActual.medio_pago));
    agregarDatoPdf_(datos, 'Concepto', descripcion);
    agregarDatoPdf_(datos, 'Comprobante', numeroPago);
    documento.appendChild(datos);

    const seccion = crearElementoPdf_('section', 'pdf-seccion');
    seccion.appendChild(crearElementoPdf_('h2', null, 'Resumen del remito'));
    const resumen = crearElementoPdf_('div', 'pdf-recibo-resumen');
    [
      { etiqueta: 'Total del remito', valor: Number(remito.total) || 0, clase: '' },
      { etiqueta: 'Pagado acumulado', valor: pagado, clase: '' },
      {
        etiqueta: 'Saldo pendiente',
        valor: saldo,
        clase: saldo > 0 ? 'pendiente' : 'ok'
      }
    ].forEach(function (dato) {
      const bloque = crearElementoPdf_('div',
        'pdf-recibo-resumen-item ' + (dato.clase || ''));
      bloque.appendChild(crearElementoPdf_('span', null, dato.etiqueta));
      bloque.appendChild(crearElementoPdf_('strong', null,
        monedaPresupuesto_(dato.valor)));
      resumen.appendChild(bloque);
    });
    seccion.appendChild(resumen);
    documento.appendChild(seccion);

    documento.appendChild(crearElementoPdf_('p', 'pdf-nota',
      'Recibo interno de pago. No reemplaza factura.'));

    documento.appendChild(crearPiePdf_(numeroPago || remito.remito_id || 'Recibo'));

    prepararPdfBarra_(esProveedor ? 'Comprobante de pago' : 'Recibo de pago',
      'Toca "Imprimir / Guardar PDF" para entregar el comprobante.');

    const overlay = $('presupuesto-pdf');
    overlay.classList.remove('oculto');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('pdf-abierto');
    $('btn-presupuesto-pdf-imprimir').focus();
  }

  async function abrirFormularioPresupuesto(presupuesto) {
    const edicion = !!(presupuesto && presupuesto.presupuesto_id);
    const hoy = fechaISO(new Date());
    estado.presupuestoForm = edicion ? presupuesto : null;
    estado.presupuestoGuardando = false;
    estado.presupuestoIdempotencia = edicion ? '' : nuevaClave();
    estado.presupuestoItemsNuevos = [];
    estado.itemPresupuestoStaging = false;
    estado.itemPresupuestoEditando = null;

    $('presupuesto-form-titulo').textContent = edicion
      ? 'Editar presupuesto'
      : 'Nuevo presupuesto';
    $('presupuesto-form-mensaje').textContent = '';
    $('presupuesto-fecha-solicitud').value = edicion
      ? (presupuesto.fecha_solicitud || hoy)
      : hoy;
    $('presupuesto-fecha-envio').value = edicion
      ? (presupuesto.fecha_envio || '')
      : '';
    $('presupuesto-seguimiento').value = edicion
      ? (presupuesto.fecha_seguimiento || '')
      : sumarDiasISO(hoy, DIAS_SEGUIMIENTO_PRESUPUESTO);
    $('presupuesto-validez').value = edicion
      ? (presupuesto.validez_dias || VALIDEZ_DIAS_PRESUPUESTO)
      : VALIDEZ_DIAS_PRESUPUESTO;
    $('presupuesto-tipo').value = edicion
      ? (presupuesto.tipo_instalacion || 'SERVICIO')
      : 'SERVICIO';
    $('presupuesto-descripcion').value = edicion
      ? (presupuesto.descripcion || '')
      : '';
    $('presupuesto-direccion-trabajo').value = edicion
      ? (presupuesto.direccion_trabajo || '')
      : '';
    $('presupuesto-importe').value = '';
    $('presupuesto-importe-campo').classList.toggle('oculto', edicion);
    $('presupuesto-items-campo').classList.toggle('oculto', edicion);
    if (!edicion) renderizarItemsNuevosPresupuesto();
    $('presupuesto-observaciones').value = edicion
      ? (presupuesto.observaciones || '')
      : '';

    const select = $('presupuesto-cliente');
    select.innerHTML = '<option value="">Cargando clientes…</option>';
    mostrarDialogo_('dialogo-presupuesto');

    try {
      const clientes = await api('cliente.buscar', { texto: '' });
      estado.clientesFormulario = clientes || [];
    } catch (error) {
      estado.clientesFormulario = [];
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarFormularioPresupuesto();
        manejarError(error);
        return;
      }
      $('presupuesto-form-mensaje').textContent = error.message;
    }

    const lista = (estado.clientesFormulario || []).slice();
    if (edicion && presupuesto.cliente_id &&
        !lista.some(function (cliente) { return cliente.cliente_id === presupuesto.cliente_id; })) {
      lista.unshift({
        cliente_id: presupuesto.cliente_id,
        nombre_completo: presupuesto.cliente_nombre || presupuesto.cliente_id
      });
    }

    select.innerHTML = '';
    if (!lista.length) {
      const opcion = document.createElement('option');
      opcion.value = '';
      opcion.textContent = 'No hay clientes activos';
      select.appendChild(opcion);
    } else {
      lista.forEach(function (cliente) {
        const opcion = document.createElement('option');
        opcion.value = cliente.cliente_id;
        opcion.textContent = cliente.nombre_completo || cliente.cliente_id;
        select.appendChild(opcion);
      });
      select.value = edicion ? presupuesto.cliente_id : lista[0].cliente_id;
    }
    actualizarDireccionTrabajoSugerida_(!edicion);
    setTimeout(function () { $('presupuesto-descripcion').focus(); }, 50);
  }

  function direccionTrabajoCliente_() {
    const id = $('presupuesto-cliente').value;
    const cliente = (estado.clientesFormulario || []).filter(function (c) {
      return c.cliente_id === id;
    })[0];
    return cliente ? String(cliente.direccion || '').trim() : '';
  }

  function direccionTrabajoValida_(direccion) {
    const texto = String(direccion || '').trim();
    if (!texto) return false;
    return !/^\d{1,2}\/\d{1,2}\/\d{1,4}\s+\d{1,2}:\d{2}(:\d{2})?$/.test(texto);
  }

  function actualizarDireccionTrabajoSugerida_(rellenar) {
    const campo = $('presupuesto-direccion-trabajo');
    const original = direccionTrabajoCliente_();
    const sugerida = direccionTrabajoValida_(original) ? original : '';
    const anterior = campo.getAttribute('data-sugerida') || '';

    if (rellenar && (!campo.value || campo.value === anterior)) {
      campo.value = sugerida;
    }
    campo.setAttribute('data-sugerida', sugerida);
    campo.placeholder = sugerida
      ? 'Ej. ' + sugerida
      : (original ? 'Corregí la dirección del trabajo' : 'Escribí la dirección del trabajo');
  }

  function cerrarFormularioPresupuesto() {
    estado.presupuestoForm = null;
    estado.presupuestoGuardando = false;
    estado.presupuestoIdempotencia = '';
    estado.presupuestoItemsNuevos = [];
    estado.itemPresupuestoStaging = false;
    estado.itemPresupuestoEditando = null;
    $('presupuesto-form-mensaje').textContent = '';
    ocultarDialogo_('dialogo-presupuesto');
  }

  async function guardarPresupuesto(evento) {
    evento.preventDefault();
    if (estado.presupuestoGuardando) return;
    const boton = $('btn-presupuesto-guardar');
    const edicion = estado.presupuestoForm;
    const entrada = {
      cliente_id: $('presupuesto-cliente').value,
      direccion_trabajo: $('presupuesto-direccion-trabajo').value.trim(),
      fecha_solicitud: $('presupuesto-fecha-solicitud').value,
      fecha_envio: $('presupuesto-fecha-envio').value,
      fecha_seguimiento: $('presupuesto-seguimiento').value,
      tipo_instalacion: $('presupuesto-tipo').value,
      descripcion: $('presupuesto-descripcion').value.trim(),
      validez_dias: Number($('presupuesto-validez').value),
      observaciones: $('presupuesto-observaciones').value.trim()
    };
    const importe = Number($('presupuesto-importe').value) || 0;

    if (!entrada.cliente_id) {
      $('presupuesto-form-mensaje').textContent = 'Elegí un cliente.';
      return;
    }
    if (!entrada.descripcion) {
      $('presupuesto-form-mensaje').textContent = 'Escribí una descripción.';
      return;
    }
    if (!entrada.direccion_trabajo && !direccionTrabajoValida_(direccionTrabajoCliente_())) {
      $('presupuesto-form-mensaje').textContent =
        'Escribí la dirección del trabajo: la del cliente está vacía o no es válida.';
      return;
    }
    if (importe < 0) {
      $('presupuesto-form-mensaje').textContent = 'El monto no es válido.';
      return;
    }
    if (!edicion && estado.presupuestoItemsNuevos.length) {
      entrada.items = estado.presupuestoItemsNuevos.map(function (item) {
        return {
          tipo: item.tipo,
          descripcion: item.descripcion,
          cantidad: item.cantidad,
          unidad: item.unidad,
          precio_unitario: item.precio_unitario,
          material_id: item.material_id || ''
        };
      });
    } else if (!edicion && importe > 0) {
      entrada.items = [{
        tipo: 'OTRO',
        descripcion: entrada.descripcion.slice(0, 300),
        cantidad: 1,
        unidad: 'GLOBAL',
        precio_unitario: importe
      }];
    }
    if (edicion) entrada.presupuesto_id = edicion.presupuesto_id;

    const solicitud = { presupuesto: entrada };
    if (!edicion) {
      if (!estado.presupuestoIdempotencia) estado.presupuestoIdempotencia = nuevaClave();
      solicitud.idempotencia = estado.presupuestoIdempotencia;
    }

    estado.presupuestoGuardando = true;
    $('presupuesto-form-mensaje').textContent = '';
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    try {
      const resultado = await api(
        edicion ? 'presupuesto.actualizar' : 'presupuesto.crear',
        solicitud
      );
      cerrarFormularioPresupuesto();
      await cargarPresupuestos();
      renderizarDetallePresupuesto(resultado);
      $('presupuestos-mensaje').textContent = edicion
        ? 'Presupuesto actualizado.'
        : 'Presupuesto creado.';
      $('presupuestos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarFormularioPresupuesto();
        manejarError(error);
      } else {
        $('presupuesto-form-mensaje').textContent = error.message;
      }
    } finally {
      estado.presupuestoGuardando = false;
      boton.disabled = false;
      boton.textContent = 'Guardar';
    }
  }

  function abrirFormularioItemPresupuesto(item) {
    const actual = estado.presupuestoActual;
    if (!actual || !actual.presupuesto || !puedeEscribir()) return;
    if (['PENDIENTE', 'ENVIADO'].indexOf(actual.presupuesto.estado) === -1) {
      window.alert('El presupuesto ya está cerrado y no se puede modificar.');
      return;
    }

    const edicion = !!item;
    estado.itemPresupuestoStaging = false;
    estado.itemPresupuestoEditando = edicion ? item : null;
    estado.itemPresupuestoMaterial = edicion && item.material_id
      ? { material_id: item.material_id, descripcion: item.descripcion, codigo_barras: '' }
      : null;
    const solicitud = ++estado.itemPresupuestoSolicitud;
    $('item-presupuesto-titulo').textContent = edicion ? 'Editar ítem' : 'Agregar ítem';
    $('item-presupuesto-contexto').textContent = actual.presupuesto.presupuesto_id +
      ' · ' + (actual.presupuesto.cliente_nombre || '');
    $('item-presupuesto-tipo').value = edicion ? item.tipo : 'MATERIAL';
    $('item-presupuesto-descripcion').value = edicion ? item.descripcion : '';
    $('item-presupuesto-cantidad').value = edicion ? item.cantidad : '1';
    $('item-presupuesto-unidad').value = edicion ? item.unidad : 'UN';
    $('item-presupuesto-precio').value = edicion ? item.precio_unitario : '0';
    $('item-presupuesto-mensaje').textContent = '';
    actualizarVistaArticuloItemPresupuesto_();
    actualizarSubtotalItemPresupuesto();
    mostrarDialogo_('dialogo-item-presupuesto');
    setTimeout(function () { $('item-presupuesto-descripcion').focus(); }, 50);

    if (edicion && item.material_id) {
      api('articulo.obtener', { material_id: item.material_id }).then(function (articulo) {
        if (solicitud !== estado.itemPresupuestoSolicitud) return;
        if (!estado.itemPresupuestoMaterial ||
            estado.itemPresupuestoMaterial.material_id !== item.material_id) return;
        estado.itemPresupuestoMaterial = articulo;
        actualizarVistaArticuloItemPresupuesto_();
      }).catch(function () {});
    }
  }

  function cerrarFormularioItemPresupuesto() {
    estado.itemPresupuestoSolicitud++;
    estado.itemPresupuestoEditando = null;
    estado.itemPresupuestoStaging = false;
    estado.itemPresupuestoMaterial = null;
    $('item-presupuesto-mensaje').textContent = '';
    ocultarDialogo_('dialogo-item-presupuesto');
  }

  function actualizarVistaArticuloItemPresupuesto_() {
    const articulo = estado.itemPresupuestoMaterial;
    const nodo = $('item-presupuesto-articulo');
    const quitar = $('btn-item-presupuesto-desvincular');
    if (!articulo) {
      nodo.textContent = 'Sin artículo vinculado';
      quitar.classList.add('oculto');
      return;
    }
    nodo.textContent = (articulo.codigo_barras ? articulo.codigo_barras + ' · ' : '') +
      (articulo.descripcion || articulo.material_id || 'Artículo');
    quitar.classList.remove('oculto');
  }

  function vincularArticuloAItemPresupuesto_(articulo) {
    if (!articulo || !dialogoAbierto_('dialogo-item-presupuesto')) return;
    if (String(articulo.estado || 'ACTIVO').toUpperCase() !== 'ACTIVO') {
      $('item-presupuesto-mensaje').textContent =
        'El artículo ' + (articulo.descripcion || articulo.material_id) + ' está anulado.';
      return;
    }

    estado.itemPresupuestoMaterial = articulo;
    $('item-presupuesto-tipo').value = 'MATERIAL';
    $('item-presupuesto-descripcion').value = articulo.descripcion || '';
    $('item-presupuesto-unidad').value = articulo.unidad || 'UN';
    $('item-presupuesto-precio').value = Number(articulo.precio_venta) || 0;
    if (!(Number($('item-presupuesto-cantidad').value) > 0)) {
      $('item-presupuesto-cantidad').value = '1';
    }
    $('item-presupuesto-mensaje').textContent = Number(articulo.precio_venta) > 0
      ? ''
      : 'El artículo no tiene precio de venta cargado. Revisá el precio.';
    actualizarVistaArticuloItemPresupuesto_();
    actualizarSubtotalItemPresupuesto();
    $('item-presupuesto-cantidad').focus();
  }

  async function escanearItemPresupuesto() {
    abrirEscaner({
      contexto: 'Escaneá el artículo que querés agregar al presupuesto.',
      callback: buscarArticuloParaItemPresupuesto_
    });
  }

  async function buscarArticuloParaItemPresupuesto_(codigo) {
    try {
      const articulo = await api('articulo.por_codigo', { codigo_barras: codigo });
      if (articulo) {
        vincularArticuloAItemPresupuesto_(articulo);
        return;
      }
      const crear = window.confirm('No encontré el código ' + codigo +
        ' en el catálogo.\n\n¿Querés crear el artículo y vincularlo al ítem?');
      if (!crear) {
        $('item-presupuesto-mensaje').textContent =
          'Código no encontrado. Podés escribirlo a mano o cargar el artículo.';
        return;
      }
      abrirFormularioArticulo(null, {
        codigo: codigo,
        callback: function (nuevo) {
          vincularArticuloAItemPresupuesto_(nuevo);
        }
      });
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        $('item-presupuesto-mensaje').textContent = error.message;
      }
    }
  }

  function desvincularArticuloItemPresupuesto() {
    estado.itemPresupuestoMaterial = null;
    actualizarVistaArticuloItemPresupuesto_();
  }

  function abrirEscaner(opciones) {
    const config = opciones || {};
    detenerEscaner_();
    estado.escanerCallback = typeof config.callback === 'function' ? config.callback : null;
    $('escaner-contexto').textContent = config.contexto ||
      'Apuntá la cámara al código de barras.';
    $('escaner-codigo').value = '';
    $('escaner-estado').textContent = 'Iniciando cámara…';
    $('escaner-estado').classList.remove('ok');
    $('escaner-video').removeAttribute('src');
    mostrarDialogo_('dialogo-escaner');
    setTimeout(iniciarEscaner_, 80);
  }

  async function iniciarEscaner_() {
    if (!dialogoAbierto_('dialogo-escaner')) return;
    detenerEscaner_();
    estado.escanerActivo = true;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $('escaner-estado').textContent =
        'La cámara no está disponible. Escribí el código abajo.';
      estado.escanerActivo = false;
      return;
    }

    const detector = await crearDetectorBarras_();
    if (detector) {
      try {
        await iniciarCamaraNativa_(detector);
        return;
      } catch (error) {
        if (esErrorPermisoCamara_(error)) {
          manejarErrorEscaner_(error);
          return;
        }
        detenerEscaner_();
        estado.escanerActivo = true;
      }
    }
    await iniciarEscanerZXing_();
  }

  async function crearDetectorBarras_() {
    if (!('BarcodeDetector' in window)) return null;
    const formatos = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'];
    try {
      if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
        const soportados = await window.BarcodeDetector.getSupportedFormats();
        const disponibles = formatos.filter(function (formato) {
          return soportados.indexOf(formato) !== -1;
        });
        if (disponibles.length) {
          return new window.BarcodeDetector({ formats: disponibles });
        }
      }
      return new window.BarcodeDetector({ formats: formatos });
    } catch (error) {
      try {
        return new window.BarcodeDetector();
      } catch (errorSinFormatos) {
        return null;
      }
    }
  }

  async function iniciarCamaraNativa_(detector) {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false
    });
    if (!estado.escanerActivo) {
      detenerStream_(stream);
      return;
    }

    const video = $('escaner-video');
    estado.escanerStream = stream;
    estado.escanerDetector = detector;
    video.muted = true;
    video.setAttribute('playsinline', '');
    video.srcObject = stream;
    await video.play();
    $('escaner-estado').textContent = 'Buscando código…';
    programarDeteccionBarras_();
  }

  function programarDeteccionBarras_() {
    clearTimeout(estado.escanerTimer);
    estado.escanerTimer = setTimeout(async function () {
      if (!estado.escanerActivo || !estado.escanerDetector) return;
      const video = $('escaner-video');
      if (video.readyState >= 2) {
        try {
          const codigos = await estado.escanerDetector.detect(video);
          if (codigos && codigos.length && codigos[0].rawValue) {
            procesarCodigoEscaner_(codigos[0].rawValue);
            return;
          }
        } catch (error) {
        }
      }
      programarDeteccionBarras_();
    }, 300);
  }

  async function iniciarEscanerZXing_() {
    if (!estado.escanerActivo || !dialogoAbierto_('dialogo-escaner')) return;
    const ZXing = window.ZXingBrowser;
    if (!ZXing || !ZXing.BrowserMultiFormatReader) {
      $('escaner-estado').textContent =
        'No pude iniciar la cámara. Escribí el código abajo.';
      estado.escanerActivo = false;
      return;
    }

    $('escaner-estado').textContent = 'Buscando código…';
    try {
      const lector = new ZXing.BrowserMultiFormatReader();
      const controles = await lector.decodeFromConstraints({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      }, $('escaner-video'), function (resultado) {
        if (!resultado || !estado.escanerActivo) return;
        const texto = resultado.getText ? resultado.getText() : String(resultado.text || '');
        if (texto) procesarCodigoEscaner_(texto);
      });

      if (!estado.escanerActivo) {
        try { controles.stop(); } catch (error) {}
      } else {
        estado.escanerControls = controles;
      }
    } catch (error) {
      manejarErrorEscaner_(error);
    }
  }

  function procesarCodigoEscaner_(codigo) {
    const limpio = String(codigo || '').trim();
    if (!limpio) return;
    const callback = estado.escanerCallback;
    $('escaner-estado').textContent = 'Código detectado: ' + limpio;
    cerrarEscaner();
    if (callback) {
      Promise.resolve().then(function () {
        return callback(limpio);
      }).catch(function (error) {
        window.alert(error.message || String(error));
      });
    }
  }

  function usarCodigoEscanerManual(evento) {
    evento.preventDefault();
    const codigo = $('escaner-codigo').value.trim();
    if (!codigo) {
      $('escaner-estado').textContent = 'Escribí un código o volvé a intentar con la cámara.';
      return;
    }
    procesarCodigoEscaner_(codigo);
  }

  function cerrarEscaner() {
    detenerEscaner_();
    estado.escanerCallback = null;
    ocultarDialogo_('dialogo-escaner');
  }

  function detenerEscaner_() {
    estado.escanerActivo = false;
    clearTimeout(estado.escanerTimer);
    estado.escanerTimer = null;

    if (estado.escanerControls) {
      try { estado.escanerControls.stop(); } catch (error) {}
      estado.escanerControls = null;
    }
    if (estado.escanerStream) {
      detenerStream_(estado.escanerStream);
      estado.escanerStream = null;
    }

    const video = $('escaner-video');
    if (video) {
      try { video.pause(); } catch (error) {}
      video.srcObject = null;
    }
    estado.escanerDetector = null;
  }

  function detenerStream_(stream) {
    if (!stream || !stream.getTracks) return;
    stream.getTracks().forEach(function (track) {
      try { track.stop(); } catch (error) {}
    });
  }

  function esErrorPermisoCamara_(error) {
    return error && (error.name === 'NotAllowedError' || error.name === 'SecurityError');
  }

  function manejarErrorEscaner_(error) {
    estado.escanerActivo = false;
    let mensaje = 'No pude iniciar la cámara. Escribí el código abajo.';
    if (error && error.name === 'NotAllowedError') {
      mensaje = 'Permiso de cámara denegado. Escribí el código abajo o habilitalo en el navegador.';
    } else if (error && error.name === 'NotFoundError') {
      mensaje = 'No encontré una cámara disponible. Escribí el código abajo.';
    } else if (error && error.name === 'NotReadableError') {
      mensaje = 'La cámara está en uso. Cerrá otras apps y escribí el código abajo.';
    }
    $('escaner-estado').textContent = mensaje;
  }

  function abrirItemPresupuestoNuevo() {
    if (!puedeEscribir() || estado.presupuestoForm) return;
    estado.itemPresupuestoStaging = true;
    estado.itemPresupuestoEditando = null;
    $('item-presupuesto-titulo').textContent = 'Agregar ítem';
    $('item-presupuesto-contexto').textContent = 'Nuevo presupuesto';
    $('item-presupuesto-tipo').value = 'MATERIAL';
    $('item-presupuesto-descripcion').value = '';
    $('item-presupuesto-cantidad').value = '1';
    $('item-presupuesto-unidad').value = 'UN';
    $('item-presupuesto-precio').value = '0';
    $('item-presupuesto-mensaje').textContent = '';
    estado.itemPresupuestoMaterial = null;
    estado.itemPresupuestoSolicitud++;
    actualizarVistaArticuloItemPresupuesto_();
    actualizarSubtotalItemPresupuesto();
    mostrarDialogo_('dialogo-item-presupuesto');
    setTimeout(function () { $('item-presupuesto-descripcion').focus(); }, 50);
  }

  function renderizarItemsNuevosPresupuesto() {
    const lista = $('presupuesto-items-lista');
    const items = estado.presupuestoItemsNuevos || [];
    lista.innerHTML = '';

    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'items-presupuesto-vacio';
      vacio.textContent = 'Todavía no agregaste ítems.';
      lista.appendChild(vacio);
      $('presupuesto-importe-campo').classList.remove('oculto');
      $('presupuesto-items-total').textContent = 'Total: ' + monedaPresupuesto_(0);
      return;
    }

    let total = 0;
    items.forEach(function (item, indice) {
      const subtotal = Number(item.cantidad) * Number(item.precio_unitario);
      total += subtotal;

      const fila = document.createElement('div');
      fila.className = 'items-presupuesto-linea';

      const cuerpo = document.createElement('div');
      cuerpo.className = 'items-presupuesto-cuerpo';
      const descripcion = document.createElement('strong');
      descripcion.textContent = item.descripcion;
      const meta = document.createElement('span');
      meta.textContent = item.cantidad + ' ' + item.unidad + ' × ' +
        monedaPresupuesto_(item.precio_unitario);
      cuerpo.appendChild(descripcion);
      cuerpo.appendChild(meta);

      const subtotalVista = document.createElement('span');
      subtotalVista.className = 'items-presupuesto-subtotal';
      subtotalVista.textContent = monedaPresupuesto_(subtotal);

      const quitar = document.createElement('button');
      quitar.type = 'button';
      quitar.className = 'btn-secundario items-presupuesto-quitar';
      quitar.textContent = 'Quitar';
      quitar.addEventListener('click', function () {
        quitarItemPresupuestoNuevo(indice);
      });

      fila.appendChild(cuerpo);
      fila.appendChild(subtotalVista);
      fila.appendChild(quitar);
      lista.appendChild(fila);
    });

    $('presupuesto-importe-campo').classList.add('oculto');
    $('presupuesto-items-total').textContent = 'Total: ' + monedaPresupuesto_(total);
  }

  function quitarItemPresupuestoNuevo(indice) {
    if (!estado.presupuestoItemsNuevos[indice]) return;
    estado.presupuestoItemsNuevos.splice(indice, 1);
    renderizarItemsNuevosPresupuesto();
  }

  function actualizarSubtotalItemPresupuesto() {
    const cantidad = Number($('item-presupuesto-cantidad').value) || 0;
    const precio = Number($('item-presupuesto-precio').value) || 0;
    $('item-presupuesto-subtotal').textContent =
      'Subtotal: ' + monedaPresupuesto_(cantidad * precio);
  }

  async function guardarItemPresupuesto(evento) {
    evento.preventDefault();
    const actual = estado.presupuestoActual;
    const staging = estado.itemPresupuestoStaging;
    if (!staging && (!actual || !actual.presupuesto)) return;

    const item = {
      tipo: $('item-presupuesto-tipo').value,
      descripcion: $('item-presupuesto-descripcion').value.trim(),
      cantidad: Number($('item-presupuesto-cantidad').value),
      unidad: $('item-presupuesto-unidad').value,
      precio_unitario: Number($('item-presupuesto-precio').value),
      material_id: estado.itemPresupuestoMaterial
        ? estado.itemPresupuestoMaterial.material_id
        : ''
    };

    if (!item.descripcion) {
      $('item-presupuesto-mensaje').textContent = 'Escribí la descripción del ítem.';
      return;
    }
    if (!(item.cantidad > 0)) {
      $('item-presupuesto-mensaje').textContent = 'La cantidad debe ser mayor a cero.';
      return;
    }
    if (!(item.precio_unitario >= 0)) {
      $('item-presupuesto-mensaje').textContent = 'El precio no es válido.';
      return;
    }

    if (staging) {
      if (!estado.presupuestoItemsNuevos.length) {
        $('presupuesto-importe').value = '';
      }
      estado.presupuestoItemsNuevos.push(item);
      cerrarFormularioItemPresupuesto();
      renderizarItemsNuevosPresupuesto();
      return;
    }

    const editando = estado.itemPresupuestoEditando;
    const boton = $('btn-item-presupuesto-guardar');
    $('item-presupuesto-mensaje').textContent = '';
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    try {
      const cuerpo = editando
        ? { item_id: editando.item_id, item: item }
        : { presupuesto_id: actual.presupuesto.presupuesto_id, item: item };
      const resultado = await api(
        editando ? 'presupuesto.item.actualizar' : 'presupuesto.item.agregar',
        cuerpo
      );
      cerrarFormularioItemPresupuesto();
      renderizarDetallePresupuesto(resultado);
      await cargarPresupuestos();
      $('presupuestos-mensaje').textContent = editando
        ? 'Ítem actualizado.'
        : 'Ítem agregado.';
      $('presupuestos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarFormularioItemPresupuesto();
        manejarError(error);
      } else {
        $('item-presupuesto-mensaje').textContent = error.message;
      }
    } finally {
      boton.disabled = false;
      boton.textContent = 'Guardar ítem';
    }
  }

  async function anularItemPresupuesto(item) {
    if (!item || !puedeEscribir()) return;
    const seguro = window.confirm('¿Anular el ítem «' + item.descripcion + '»?\n\n' +
      'No se borra: queda marcado como ANULADO y deja de sumar al total.');
    if (!seguro) return;

    try {
      const resultado = await api('presupuesto.item.anular', {
        item_id: item.item_id,
        motivo: 'Anulado desde la pantalla'
      });
      renderizarDetallePresupuesto(resultado);
      await cargarPresupuestos();
      $('presupuestos-mensaje').textContent = 'Ítem anulado.';
      $('presupuestos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    }
  }

  async function cambiarEstadoPresupuesto(nuevoEstado) {
    const actual = estado.presupuestoActual;
    if (!actual || !actual.presupuesto) return;
    const id = actual.presupuesto.presupuesto_id;

    const mensajes = {
      ENVIADO: '¿Marcar el presupuesto ' + id + ' como enviado?',
      ACEPTADO: '¿Aceptar el presupuesto ' + id + '?\n\nSe va a crear un trabajo planificado.',
      RECHAZADO: '¿Rechazar el presupuesto ' + id + '?',
      VENCIDO: '¿Marcar el presupuesto ' + id + ' como vencido?',
      ANULADO: '¿Anular el presupuesto ' + id + '?\n\nNo se borra: queda marcado como ANULADO.'
    };
    if (!window.confirm(mensajes[nuevoEstado] || '¿Cambiar el estado del presupuesto?')) return;

    try {
      const resultado = await api('presupuesto.estado', {
        presupuesto_id: id,
        estado: nuevoEstado,
        motivo: 'Cambio desde la pantalla'
      });
      renderizarDetallePresupuesto(resultado);
      await cargarPresupuestos();
      $('presupuestos-mensaje').textContent = 'Estado actualizado: ' +
        estadoPresupuestoLegible_(nuevoEstado) + '.';
      $('presupuestos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    }
  }

  function cerrarDetallePresupuesto() {
    estado.presupuestoActual = null;
    const contenedor = $('presupuesto-detalle');
    contenedor.innerHTML = '';
    contenedor.classList.add('oculto');
  }

  function buscarPresupuestos(evento) {
    evento.preventDefault();
    cerrarDetallePresupuesto();
    cargarPresupuestos();
  }

  // -------------------------------------------------------------------------
  // Trabajos realizados
  // -------------------------------------------------------------------------

  function abrirTrabajos(filtro) {
    if (filtro !== undefined) {
      const nuevo = String(filtro || 'TODOS').toUpperCase();
      estado.trabajosEstado = nuevo || 'TODOS';
    }
    estado.trabajosItems = [];
    estado.trabajoActual = null;
    $('buscar-trabajo').value = '';
    cerrarDetalleTrabajo();
    actualizarFiltrosTrabajos();
    irA('trabajos');
    cargarTrabajos();
  }

  function actualizarFiltrosTrabajos() {
    document.querySelectorAll('#pantalla-trabajos .presupuestos-filtros .btn-filtro')
      .forEach(function (boton) {
        boton.classList.toggle('activo',
          boton.getAttribute('data-estado') === estado.trabajosEstado);
      });
    const titulos = {
      TODOS: 'Todos los trabajos',
      PLANIFICADO: 'Trabajos planificados',
      EN_CURSO: 'Trabajos en curso',
      FINALIZADO: 'Trabajos finalizados',
      COBRADO: 'Trabajos cobrados',
      ANULADO: 'Trabajos anulados'
    };
    $('trabajos-titulo').textContent =
      titulos[estado.trabajosEstado] || titulos.TODOS;
  }

  async function cargarTrabajos() {
    const solicitud = (estado.trabajosSolicitud || 0) + 1;
    estado.trabajosSolicitud = solicitud;
    estado.trabajosCargando = true;

    const datos = { texto: $('buscar-trabajo').value.trim() };
    if (estado.trabajosEstado !== 'TODOS') {
      datos.estado = estado.trabajosEstado;
    }

    const teniaItems = (estado.trabajosItems || []).length > 0;
    $('trabajos-mensaje').textContent = teniaItems ? 'Actualizando…' : 'Cargando…';
    $('trabajos-mensaje').classList.remove('ok');
    if (!teniaItems) $('trabajos-lista').innerHTML = '';

    try {
      const resultado = await api('trabajo.buscar', datos);
      if (solicitud !== estado.trabajosSolicitud) return;
      estado.trabajosItems = (resultado && resultado.trabajos) || [];
      renderizarTrabajos(estado.trabajosItems);
    } catch (error) {
      if (solicitud !== estado.trabajosSolicitud) return;
      $('trabajos-mensaje').textContent = error.message;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      }
    } finally {
      if (solicitud === estado.trabajosSolicitud) {
        estado.trabajosCargando = false;
      }
    }
  }

  function renderizarTrabajos(items) {
    const lista = $('trabajos-lista');
    lista.innerHTML = '';

    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = estado.trabajosEstado === 'TODOS'
        ? 'Todavía no hay trabajos. Se crean al aceptar un presupuesto.'
        : 'No encontré trabajos con ese filtro.';
      lista.appendChild(vacio);
      $('trabajos-mensaje').textContent = '';
      return;
    }

    $('trabajos-mensaje').textContent = items.length +
      (items.length === 1 ? ' trabajo.' : ' trabajos.');

    items.forEach(function (trabajo) {
      const tarjeta = document.createElement('button');
      tarjeta.type = 'button';
      tarjeta.className = 'presupuesto-item';

      const superior = document.createElement('div');
      superior.className = 'presupuesto-item-superior';

      const identificador = document.createElement('strong');
      identificador.textContent = trabajo.trabajo_id || 'Trabajo';

      const estadoNodo = document.createElement('span');
      estadoNodo.className = 'presupuesto-estado ' +
        estadoTrabajoClase_(trabajo.estado);
      estadoNodo.textContent = estadoTrabajoLegible_(trabajo.estado);

      superior.appendChild(identificador);
      superior.appendChild(estadoNodo);

      const cliente = document.createElement('span');
      cliente.className = 'presupuesto-cliente';
      cliente.textContent = trabajo.cliente_nombre || trabajo.cliente_id || 'Sin cliente';

      const descripcion = document.createElement('span');
      descripcion.className = 'presupuesto-descripcion';
      descripcion.textContent = trabajo.descripcion || 'Sin descripción';

      const meta = document.createElement('span');
      meta.className = 'presupuesto-meta';
      const partes = [
        tipoInstalacionLegible_(trabajo.tipo_instalacion) || 'Sin tipo',
        trabajo.fecha_inicio ? 'Inicio ' + fechaCorta(trabajo.fecha_inicio) : 'Sin inicio'
      ];
      if (trabajo.presupuesto_id) partes.push(trabajo.presupuesto_id);
      if (Number(trabajo.importe_adicional) > 0) {
        partes.push('Adicional ' + monedaPresupuesto_(trabajo.importe_adicional));
      }
      if (Number(trabajo.costo_total) > 0) {
        partes.push('Costos ' + monedaPresupuesto_(trabajo.costo_total));
      }
      meta.textContent = partes.join(' · ');

      const total = document.createElement('span');
      total.className = 'presupuesto-total';
      total.textContent = monedaPresupuesto_(trabajo.importe_presupuestado);

      tarjeta.appendChild(superior);
      tarjeta.appendChild(cliente);
      tarjeta.appendChild(descripcion);
      tarjeta.appendChild(meta);
      tarjeta.appendChild(total);
      tarjeta.addEventListener('click', function () {
        abrirDetalleTrabajo(trabajo.trabajo_id);
      });
      lista.appendChild(tarjeta);
    });
  }

  function coincideFiltroTrabajo_(trabajo) {
    if (!trabajo) return false;
    const filtro = String(estado.trabajosEstado || 'TODOS').toUpperCase();
    if (filtro !== 'TODOS' &&
        String(trabajo.estado || '').toUpperCase() !== filtro) {
      return false;
    }
    const texto = normalizar($('buscar-trabajo').value);
    if (!texto) return true;
    return normalizar([
      trabajo.trabajo_id,
      trabajo.presupuesto_id,
      trabajo.direccion,
      trabajo.descripcion,
      trabajo.tipo_instalacion,
      trabajo.cliente_nombre
    ].join(' ')).indexOf(texto) !== -1;
  }

  function actualizarTrabajoEnLista_(trabajo) {
    if (!trabajo) return;
    const items = estado.trabajosItems || [];
    const indice = items.findIndex(function (item) {
      return item.trabajo_id === trabajo.trabajo_id;
    });
    if (!coincideFiltroTrabajo_(trabajo)) {
      if (indice !== -1) items.splice(indice, 1);
    } else if (indice === -1) {
      items.unshift(trabajo);
    } else {
      items[indice] = Object.assign({}, items[indice], trabajo);
    }
    estado.trabajosItems = items;
    renderizarTrabajos(items);
  }

  async function abrirDetalleTrabajo(id) {
    if (!id) return;

    const solicitud = (estado.trabajoDetalleSolicitud || 0) + 1;
    estado.trabajoDetalleSolicitud = solicitud;
    estado.trabajoActual = null;
    const contenedor = $('trabajo-detalle');
    contenedor.classList.remove('oculto');
    contenedor.innerHTML = '<p class="ayuda">Cargando trabajo…</p>';
    contenedor.scrollIntoView({ behavior: 'smooth', block: 'start' });

    try {
      const datos = await api('trabajo.obtener', { trabajo_id: id });
      if (solicitud !== estado.trabajoDetalleSolicitud) return;
      renderizarDetalleTrabajo(datos);
    } catch (error) {
      if (solicitud !== estado.trabajoDetalleSolicitud) return;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      contenedor.innerHTML = '';
      const mensaje = document.createElement('p');
      mensaje.className = 'mensaje-error';
      mensaje.textContent = error.message;
      contenedor.appendChild(mensaje);
    }
  }

  function renderizarDetalleTrabajo(datos) {
    if (!datos || !datos.trabajo) return;
    const trabajo = datos.trabajo;
    const costos = datos.costos || [];
    const adicionales = datos.adicionales || [];
    const resumen = datos.resumen || trabajo;
    const editable = puedeEditarTrabajo_(trabajo);
    const costosEditables = puedeCostosTrabajo_(trabajo);
    const adicionalesEditables = puedeAdicionalesTrabajo_(trabajo);
    estado.trabajoActual = datos;

    const contenedor = $('trabajo-detalle');
    contenedor.innerHTML = '';

    const cabecera = document.createElement('div');
    cabecera.className = 'detalle-cabecera';

    const titulos = document.createElement('div');
    const titulo = document.createElement('h2');
    titulo.textContent = trabajo.cliente_nombre || trabajo.cliente_id;
    const identificador = document.createElement('p');
    identificador.className = 'detalle-id';
    identificador.textContent = trabajo.trabajo_id + ' · ' +
      estadoTrabajoLegible_(trabajo.estado);
    titulos.appendChild(titulo);
    titulos.appendChild(identificador);

    const cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'btn-texto';
    cerrar.textContent = 'Cerrar';
    cerrar.addEventListener('click', cerrarDetalleTrabajo);

    cabecera.appendChild(titulos);
    cabecera.appendChild(cerrar);
    contenedor.appendChild(cabecera);

    const total = document.createElement('p');
    total.className = 'presupuesto-total-detalle';
    let totalTexto = 'Presupuestado total ' +
      monedaPresupuesto_(trabajo.importe_presupuestado);
    if (Number(trabajo.importe_adicional) > 0) {
      totalTexto += ' · Base ' +
        monedaPresupuesto_(trabajo.importe_presupuestado_base) +
        ' + adicionales ' + monedaPresupuesto_(trabajo.importe_adicional);
    }
    total.textContent = totalTexto;
    contenedor.appendChild(total);

    const campos = document.createElement('div');
    campos.className = 'detalle-campos';
    agregarCampoDirectorio_(campos, 'Cliente', trabajo.cliente_nombre);
    agregarCampoDirectorio_(campos, 'Teléfono', trabajo.cliente_telefono);
    agregarCampoDirectorio_(campos, 'Dirección', trabajo.direccion);
    agregarCampoDirectorio_(campos, 'Instalación', tipoInstalacionLegible_(trabajo.tipo_instalacion));
    agregarCampoDirectorio_(campos, 'Descripción', trabajo.descripcion);
    agregarCampoDirectorio_(campos, 'Inicio', fechaCorta(trabajo.fecha_inicio));
    agregarCampoDirectorio_(campos, 'Fin', fechaCorta(trabajo.fecha_fin));
    agregarCampoDirectorio_(campos, 'Presupuesto', trabajo.presupuesto_id);
    if (datos.presupuesto) {
      agregarCampoDirectorio_(campos, 'Estado presupuesto',
        estadoPresupuestoLegible_(datos.presupuesto.estado));
    }
    agregarCampoDirectorio_(campos, 'Observaciones', trabajo.observaciones);
    contenedor.appendChild(campos);

    const economia = document.createElement('div');
    economia.className = 'trabajo-resumen';
    agregarResumenTrabajo_(economia, 'Presupuestado',
      monedaPresupuesto_(resumen.importe_presupuestado));
    agregarResumenTrabajo_(economia, 'Adicionales',
      monedaPresupuesto_(resumen.importe_adicional));
    agregarResumenTrabajo_(economia, 'Cobrado', monedaPresupuesto_(resumen.importe_cobrado));
    agregarResumenTrabajo_(economia, 'Costos', monedaPresupuesto_(resumen.costo_total));
    agregarResumenTrabajo_(economia, 'Resultado', monedaPresupuesto_(resumen.resultado));
    agregarResumenTrabajo_(economia, 'Saldo a cobrar', monedaPresupuesto_(resumen.saldo_cobro));
    contenedor.appendChild(economia);

    const acciones = document.createElement('div');
    acciones.className = 'detalle-acciones presupuesto-acciones';

    if (editable) {
      agregarAccionPresupuesto_(acciones, 'Editar', 'btn-secundario', function () {
        abrirFormularioTrabajo(trabajo);
      });
    }
    if (adicionalesEditables) {
      agregarAccionPresupuesto_(acciones, 'Agregar adicional', 'btn-secundario', function () {
        abrirFormularioAdicionalTrabajo();
      });
    }
    if (costosEditables) {
      agregarAccionPresupuesto_(acciones, 'Agregar costo', 'btn-secundario', function () {
        abrirFormularioCostoTrabajo();
      });
    }
    if (trabajo.presupuesto_id) {
      const botonPdf = agregarAccionPresupuesto_(acciones, 'PDF para cliente', 'btn-principal',
        function () {
          abrirPdfTrabajoActual(botonPdf);
        });
    }
    if (puedeEscribir() && trabajo.estado === 'PLANIFICADO') {
      agregarAccionPresupuesto_(acciones, 'Iniciar', 'btn-principal', function () {
        cambiarEstadoTrabajo('EN_CURSO');
      });
    }
    if (puedeEscribir() && trabajo.estado === 'EN_CURSO') {
      agregarAccionPresupuesto_(acciones, 'Finalizar', 'btn-principal', function () {
        cambiarEstadoTrabajo('FINALIZADO');
      });
    }
    if (puedeEscribir() && trabajo.estado === 'FINALIZADO') {
      agregarAccionPresupuesto_(acciones, 'Marcar cobrado', 'btn-principal', function () {
        cambiarEstadoTrabajo('COBRADO');
      });
    }
    if (esPropietario() && ['PLANIFICADO', 'EN_CURSO', 'FINALIZADO'].indexOf(trabajo.estado) !== -1) {
      agregarAccionPresupuesto_(acciones, 'Anular', 'btn-peligro', function () {
        cambiarEstadoTrabajo('ANULADO');
      });
    }
    if (!puedeEscribir()) {
      const aviso = document.createElement('p');
      aviso.className = 'ayuda';
      aviso.textContent = 'Solo lectura: no podés modificar trabajos.';
      acciones.appendChild(aviso);
    }
    contenedor.appendChild(acciones);

    if (trabajo.estado === 'COBRADO') {
      const aviso = document.createElement('p');
      aviso.className = 'ayuda';
      aviso.textContent = 'Trabajo cerrado. Los cobros y movimientos se gestionan en control económico.';
      contenedor.appendChild(aviso);
    }

    const adicionalesTitulo = document.createElement('h3');
    adicionalesTitulo.textContent = 'Adicionales al cliente';
    contenedor.appendChild(adicionalesTitulo);

    if (!adicionales.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'El trabajo todavía no tiene adicionales.';
      contenedor.appendChild(vacio);
    } else {
      const listaAdicionales = document.createElement('div');
      listaAdicionales.className = 'presupuesto-items';
      adicionales.forEach(function (adicional) {
        listaAdicionales.appendChild(
          crearLineaAdicionalTrabajo_(adicional, adicionalesEditables)
        );
      });
      contenedor.appendChild(listaAdicionales);
    }

    const costosTitulo = document.createElement('h3');
    costosTitulo.textContent = 'Costos reales';
    contenedor.appendChild(costosTitulo);

    if (!costos.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'El trabajo todavía no tiene costos cargados.';
      contenedor.appendChild(vacio);
    } else {
      const listaCostos = document.createElement('div');
      listaCostos.className = 'presupuesto-items';
      costos.forEach(function (costo) {
        listaCostos.appendChild(crearLineaCostoTrabajo_(costo, costosEditables));
      });
      contenedor.appendChild(listaCostos);
    }

    const historialTitulo = document.createElement('h3');
    historialTitulo.textContent = 'Historial de cambios';
    contenedor.appendChild(historialTitulo);

    const historial = datos.historial || [];
    if (!historial.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'Todavía no hay cambios registrados.';
      contenedor.appendChild(vacio);
      return;
    }

    const listaHistorial = document.createElement('div');
    listaHistorial.className = 'historial-lista';
    historial.slice(0, 30).forEach(function (log) {
      const item = document.createElement('div');
      item.className = 'historial-item';

      const linea = document.createElement('div');
      linea.className = 'historial-linea';
      const accion = document.createElement('strong');
      accion.textContent = accionTrabajoLegible_(log.accion);
      const fecha = document.createElement('span');
      fecha.textContent = fechaHoraCorta(log.fecha);
      linea.appendChild(accion);
      linea.appendChild(fecha);

      const detalle = document.createElement('p');
      detalle.textContent = resumenDetalleLogTrabajo_(log.detalle);

      const meta = document.createElement('span');
      meta.className = 'historial-meta';
      meta.textContent = (log.usuario || '') + (log.origen ? ' · ' + log.origen : '');

      item.appendChild(linea);
      if (detalle.textContent) item.appendChild(detalle);
      item.appendChild(meta);
      listaHistorial.appendChild(item);
    });
    contenedor.appendChild(listaHistorial);
  }

  function agregarResumenTrabajo_(contenedor, etiqueta, valor) {
    const bloque = document.createElement('div');
    bloque.className = 'trabajo-resumen-item';
    const nombre = document.createElement('span');
    nombre.textContent = etiqueta;
    const dato = document.createElement('strong');
    dato.textContent = valor;
    bloque.appendChild(nombre);
    bloque.appendChild(dato);
    contenedor.appendChild(bloque);
  }

  function crearLineaCostoTrabajo_(costo, puedeEditar) {
    const linea = document.createElement('div');
    linea.className = 'presupuesto-item-linea' +
      (costo.estado === 'ANULADO' ? ' anulado' : '');

    const cuerpo = document.createElement('div');
    cuerpo.className = 'presupuesto-item-cuerpo';

    const descripcion = document.createElement('strong');
    descripcion.textContent = costo.descripcion;

    const meta = document.createElement('span');
    meta.className = 'presupuesto-item-meta';
    const partes = [
      tipoCostoTrabajoLegible_(costo.tipo),
      'Cantidad ' + costo.cantidad,
      fechaCorta(costo.fecha)
    ];
    if (costo.proveedor_nombre) partes.push(costo.proveedor_nombre);
    if (costo.estado === 'ANULADO') partes.push('ANULADO');
    meta.textContent = partes.join(' · ');

    cuerpo.appendChild(descripcion);
    cuerpo.appendChild(meta);

    const importe = document.createElement('span');
    importe.className = 'presupuesto-item-subtotal';
    importe.textContent = monedaPresupuesto_(costo.importe);

    const acciones = document.createElement('div');
    acciones.className = 'presupuesto-item-acciones';
    if (puedeEditar && puedeEscribir() && costo.estado !== 'ANULADO') {
      const editar = document.createElement('button');
      editar.type = 'button';
      editar.className = 'btn-reprogramar';
      editar.textContent = 'Editar';
      editar.addEventListener('click', function () {
        abrirFormularioCostoTrabajo(costo);
      });

      const anular = document.createElement('button');
      anular.type = 'button';
      anular.className = 'btn-anular';
      anular.textContent = 'Anular';
      anular.addEventListener('click', function () {
        anularCostoTrabajo(costo);
      });

      acciones.appendChild(editar);
      acciones.appendChild(anular);
    }

    linea.appendChild(cuerpo);
    linea.appendChild(importe);
    if (acciones.childNodes.length) linea.appendChild(acciones);
    return linea;
  }

  function crearLineaAdicionalTrabajo_(adicional, puedeEditar) {
    const linea = document.createElement('div');
    linea.className = 'presupuesto-item-linea' +
      (adicional.estado === 'ANULADO' ? ' anulado' : '');

    const cuerpo = document.createElement('div');
    cuerpo.className = 'presupuesto-item-cuerpo';

    const descripcion = document.createElement('strong');
    descripcion.textContent = adicional.descripcion;

    const meta = document.createElement('span');
    meta.className = 'presupuesto-item-meta';
    const partes = [fechaCorta(adicional.fecha)];
    if (adicional.estado === 'ANULADO') partes.push('ANULADO');
    meta.textContent = partes.join(' · ');

    cuerpo.appendChild(descripcion);
    cuerpo.appendChild(meta);

    const importe = document.createElement('span');
    importe.className = 'presupuesto-item-subtotal';
    importe.textContent = monedaPresupuesto_(adicional.importe);

    const acciones = document.createElement('div');
    acciones.className = 'presupuesto-item-acciones';
    if (puedeEditar && puedeEscribir() && adicional.estado !== 'ANULADO') {
      const editar = document.createElement('button');
      editar.type = 'button';
      editar.className = 'btn-reprogramar';
      editar.textContent = 'Editar';
      editar.addEventListener('click', function () {
        abrirFormularioAdicionalTrabajo(adicional);
      });

      const anular = document.createElement('button');
      anular.type = 'button';
      anular.className = 'btn-anular';
      anular.textContent = 'Anular';
      anular.addEventListener('click', function () {
        anularAdicionalTrabajo(adicional);
      });

      acciones.appendChild(editar);
      acciones.appendChild(anular);
    }

    linea.appendChild(cuerpo);
    linea.appendChild(importe);
    if (acciones.childNodes.length) linea.appendChild(acciones);
    return linea;
  }

  function abrirFormularioTrabajo(trabajo) {
    if (!trabajo || !puedeEditarTrabajo_(trabajo)) return;
    estado.trabajoActual = estado.trabajoActual || { trabajo: trabajo };
    $('trabajo-form-titulo').textContent = 'Editar trabajo';
    $('trabajo-form-contexto').textContent = trabajo.trabajo_id + ' · ' +
      (trabajo.cliente_nombre || '');
    $('trabajo-direccion').value = trabajo.direccion || '';
    $('trabajo-fecha-inicio').value = trabajo.fecha_inicio || '';
    $('trabajo-fecha-fin').value = trabajo.fecha_fin || '';
    $('trabajo-tipo').value = trabajo.tipo_instalacion || '';
    $('trabajo-descripcion').value = trabajo.descripcion || '';
    $('trabajo-observaciones').value = trabajo.observaciones || '';
    $('trabajo-form-mensaje').textContent = '';
    mostrarDialogo_('dialogo-trabajo');
    setTimeout(function () { $('trabajo-direccion').focus(); }, 50);
  }

  function cerrarFormularioTrabajo() {
    $('trabajo-form-mensaje').textContent = '';
    ocultarDialogo_('dialogo-trabajo');
  }

  async function guardarTrabajo(evento) {
    evento.preventDefault();
    const actual = estado.trabajoActual;
    if (!actual || !actual.trabajo) return;

    const entrada = {
      trabajo_id: actual.trabajo.trabajo_id,
      direccion: $('trabajo-direccion').value.trim(),
      fecha_inicio: $('trabajo-fecha-inicio').value,
      fecha_fin: $('trabajo-fecha-fin').value,
      tipo_instalacion: $('trabajo-tipo').value,
      descripcion: $('trabajo-descripcion').value.trim(),
      observaciones: $('trabajo-observaciones').value.trim()
    };

    if (!entrada.direccion) {
      $('trabajo-form-mensaje').textContent = 'Escribí la dirección del trabajo.';
      return;
    }
    if (entrada.fecha_inicio && entrada.fecha_fin &&
        entrada.fecha_fin < entrada.fecha_inicio) {
      $('trabajo-form-mensaje').textContent =
        'La fecha de fin no puede ser anterior a la de inicio.';
      return;
    }

    const boton = $('btn-trabajo-guardar');
    $('trabajo-form-mensaje').textContent = '';
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    try {
      const resultado = await api('trabajo.actualizar', entrada);
      cerrarFormularioTrabajo();
      renderizarDetalleTrabajo(resultado);
      actualizarTrabajoEnLista_(resultado.trabajo);
      $('trabajos-mensaje').textContent = 'Trabajo actualizado.';
      $('trabajos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarFormularioTrabajo();
        manejarError(error);
      } else {
        $('trabajo-form-mensaje').textContent = error.message;
      }
    } finally {
      boton.disabled = false;
      boton.textContent = 'Guardar';
    }
  }

  async function abrirFormularioCostoTrabajo(costo) {
    const actual = estado.trabajoActual;
    if (!actual || !actual.trabajo || !puedeCostosTrabajo_(actual.trabajo)) return;

    const edicion = !!costo;
    estado.costoTrabajoEditando = edicion ? costo : null;
    $('costo-trabajo-titulo').textContent = edicion ? 'Editar costo' : 'Agregar costo';
    $('costo-trabajo-contexto').textContent = actual.trabajo.trabajo_id +
      ' · ' + (actual.trabajo.cliente_nombre || '');
    $('costo-trabajo-tipo').value = edicion ? costo.tipo : 'MATERIAL';
    $('costo-trabajo-descripcion').value = edicion ? costo.descripcion : '';
    $('costo-trabajo-cantidad').value = edicion ? costo.cantidad : '1';
    $('costo-trabajo-importe').value = edicion ? costo.importe : '';
    $('costo-trabajo-fecha').value = edicion ? (costo.fecha || fechaISO(new Date())) : fechaISO(new Date());
    $('costo-trabajo-mensaje').textContent = '';

    const select = $('costo-trabajo-proveedor');
    select.innerHTML = '<option value="">Cargando proveedores…</option>';
    mostrarDialogo_('dialogo-costo-trabajo');

    if (!estado.proveedoresFormularioCargados) {
      try {
        const proveedores = await api('proveedor.buscar', { texto: '' });
        estado.proveedoresFormulario = proveedores || [];
        estado.proveedoresFormularioCargados = true;
      } catch (error) {
        estado.proveedoresFormulario = [];
        if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
          cerrarFormularioCostoTrabajo();
          manejarError(error);
          return;
        }
        $('costo-trabajo-mensaje').textContent = error.message;
      }
    }

    const lista = (estado.proveedoresFormulario || []).slice();
    if (edicion && costo.proveedor_id &&
        !lista.some(function (p) { return p.proveedor_id === costo.proveedor_id; })) {
      lista.unshift({
        proveedor_id: costo.proveedor_id,
        nombre_comercial: costo.proveedor_nombre || costo.proveedor_id
      });
    }

    select.innerHTML = '';
    const sinProveedor = document.createElement('option');
    sinProveedor.value = '';
    sinProveedor.textContent = 'Sin proveedor';
    select.appendChild(sinProveedor);
    lista.forEach(function (proveedor) {
      const opcion = document.createElement('option');
      opcion.value = proveedor.proveedor_id;
      opcion.textContent = proveedor.nombre_comercial || proveedor.proveedor_id;
      select.appendChild(opcion);
    });
    select.value = edicion ? (costo.proveedor_id || '') : '';
    setTimeout(function () { $('costo-trabajo-descripcion').focus(); }, 50);
  }

  function cerrarFormularioCostoTrabajo() {
    estado.costoTrabajoEditando = null;
    $('costo-trabajo-mensaje').textContent = '';
    ocultarDialogo_('dialogo-costo-trabajo');
  }

  async function guardarCostoTrabajo(evento) {
    evento.preventDefault();
    const actual = estado.trabajoActual;
    if (!actual || !actual.trabajo) return;

    const costo = {
      tipo: $('costo-trabajo-tipo').value,
      descripcion: $('costo-trabajo-descripcion').value.trim(),
      cantidad: Number($('costo-trabajo-cantidad').value),
      importe: Number($('costo-trabajo-importe').value),
      proveedor_id: $('costo-trabajo-proveedor').value,
      fecha: $('costo-trabajo-fecha').value
    };

    if (!costo.descripcion) {
      $('costo-trabajo-mensaje').textContent = 'Escribí la descripción del costo.';
      return;
    }
    if (!(costo.cantidad > 0)) {
      $('costo-trabajo-mensaje').textContent = 'La cantidad debe ser mayor a cero.';
      return;
    }
    if (!(costo.importe > 0)) {
      $('costo-trabajo-mensaje').textContent = 'El importe debe ser mayor a cero.';
      return;
    }
    if (!costo.fecha) {
      $('costo-trabajo-mensaje').textContent = 'Elegí la fecha del costo.';
      return;
    }

    const editando = estado.costoTrabajoEditando;
    const boton = $('btn-costo-trabajo-guardar');
    $('costo-trabajo-mensaje').textContent = '';
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    try {
      const cuerpo = editando
        ? { costo_id: editando.costo_id, costo: costo }
        : { trabajo_id: actual.trabajo.trabajo_id, costo: costo };
      const resultado = await api(
        editando ? 'trabajo.costo.actualizar' : 'trabajo.costo.agregar',
        cuerpo
      );
      cerrarFormularioCostoTrabajo();
      renderizarDetalleTrabajo(resultado);
      actualizarTrabajoEnLista_(resultado.trabajo);
      $('trabajos-mensaje').textContent = editando
        ? 'Costo actualizado.'
        : 'Costo agregado.';
      $('trabajos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarFormularioCostoTrabajo();
        manejarError(error);
      } else {
        $('costo-trabajo-mensaje').textContent = error.message;
      }
    } finally {
      boton.disabled = false;
      boton.textContent = 'Guardar costo';
    }
  }

  function abrirFormularioAdicionalTrabajo(adicional) {
    const actual = estado.trabajoActual;
    if (!actual || !actual.trabajo || !puedeAdicionalesTrabajo_(actual.trabajo)) return;

    const edicion = !!adicional;
    estado.adicionalTrabajoEditando = edicion ? adicional : null;
    $('adicional-trabajo-titulo').textContent = edicion
      ? 'Editar adicional'
      : 'Agregar adicional';
    $('adicional-trabajo-contexto').textContent = actual.trabajo.trabajo_id +
      ' · ' + (actual.trabajo.cliente_nombre || '');
    $('adicional-trabajo-descripcion').value = edicion ? adicional.descripcion : '';
    $('adicional-trabajo-importe').value = edicion ? adicional.importe : '';
    $('adicional-trabajo-fecha').value = edicion
      ? (adicional.fecha || fechaISO(new Date()))
      : fechaISO(new Date());
    $('adicional-trabajo-mensaje').textContent = '';
    mostrarDialogo_('dialogo-adicional-trabajo');
    setTimeout(function () { $('adicional-trabajo-descripcion').focus(); }, 50);
  }

  function cerrarFormularioAdicionalTrabajo() {
    estado.adicionalTrabajoEditando = null;
    $('adicional-trabajo-mensaje').textContent = '';
    ocultarDialogo_('dialogo-adicional-trabajo');
  }

  async function guardarAdicionalTrabajo(evento) {
    evento.preventDefault();
    const actual = estado.trabajoActual;
    if (!actual || !actual.trabajo) return;

    const adicional = {
      descripcion: $('adicional-trabajo-descripcion').value.trim(),
      importe: Number($('adicional-trabajo-importe').value),
      fecha: $('adicional-trabajo-fecha').value
    };

    if (!adicional.descripcion) {
      $('adicional-trabajo-mensaje').textContent =
        'Escribí la descripción del adicional.';
      return;
    }
    if (!(adicional.importe > 0)) {
      $('adicional-trabajo-mensaje').textContent =
        'El importe debe ser mayor a cero.';
      return;
    }
    if (!adicional.fecha) {
      $('adicional-trabajo-mensaje').textContent =
        'Elegí la fecha del adicional.';
      return;
    }

    const editando = estado.adicionalTrabajoEditando;
    const boton = $('btn-adicional-trabajo-guardar');
    $('adicional-trabajo-mensaje').textContent = '';
    boton.disabled = true;
    boton.textContent = 'Guardando…';

    try {
      const cuerpo = editando
        ? { adicional_id: editando.adicional_id, adicional: adicional }
        : { trabajo_id: actual.trabajo.trabajo_id, adicional: adicional };
      const resultado = await api(
        editando ? 'trabajo.adicional.actualizar' : 'trabajo.adicional.agregar',
        cuerpo
      );
      cerrarFormularioAdicionalTrabajo();
      renderizarDetalleTrabajo(resultado);
      actualizarTrabajoEnLista_(resultado.trabajo);
      $('trabajos-mensaje').textContent = editando
        ? 'Adicional actualizado.'
        : 'Adicional agregado.';
      $('trabajos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        cerrarFormularioAdicionalTrabajo();
        manejarError(error);
      } else {
        $('adicional-trabajo-mensaje').textContent = error.message;
      }
    } finally {
      boton.disabled = false;
      boton.textContent = 'Guardar adicional';
    }
  }

  async function anularAdicionalTrabajo(adicional) {
    if (!adicional || !puedeEscribir()) return;
    const seguro = window.confirm('¿Anular el adicional «' +
      adicional.descripcion + '»?\n\n' +
      'No se borra: queda marcado como ANULADO y deja de sumar al total.');
    if (!seguro) return;

    try {
      const resultado = await api('trabajo.adicional.anular', {
        adicional_id: adicional.adicional_id,
        motivo: 'Anulado desde la pantalla'
      });
      renderizarDetalleTrabajo(resultado);
      actualizarTrabajoEnLista_(resultado.trabajo);
      $('trabajos-mensaje').textContent = 'Adicional anulado.';
      $('trabajos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    }
  }

  async function anularCostoTrabajo(costo) {
    if (!costo || !puedeEscribir()) return;
    const seguro = window.confirm('¿Anular el costo «' + costo.descripcion + '»?\n\n' +
      'No se borra: queda marcado como ANULADO y deja de sumar al total.');
    if (!seguro) return;

    try {
      const resultado = await api('trabajo.costo.anular', {
        costo_id: costo.costo_id,
        motivo: 'Anulado desde la pantalla'
      });
      renderizarDetalleTrabajo(resultado);
      actualizarTrabajoEnLista_(resultado.trabajo);
      $('trabajos-mensaje').textContent = 'Costo anulado.';
      $('trabajos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    }
  }

  async function cambiarEstadoTrabajo(nuevoEstado) {
    const actual = estado.trabajoActual;
    if (!actual || !actual.trabajo) return;
    const id = actual.trabajo.trabajo_id;

    const mensajes = {
      EN_CURSO: '¿Iniciar el trabajo ' + id + '?',
      FINALIZADO: '¿Marcar el trabajo ' + id + ' como finalizado?',
      COBRADO: '¿Marcar el trabajo ' + id + ' como cobrado?\n\n' +
        'Los cobros y movimientos se registran en control económico.',
      ANULADO: '¿Anular el trabajo ' + id + '?\n\nNo se borra: queda marcado como ANULADO.'
    };
    if (!window.confirm(mensajes[nuevoEstado] || '¿Cambiar el estado del trabajo?')) return;

    try {
      const resultado = await api('trabajo.estado', {
        trabajo_id: id,
        estado: nuevoEstado,
        motivo: 'Cambio desde la pantalla'
      });
      renderizarDetalleTrabajo(resultado);
      actualizarTrabajoEnLista_(resultado.trabajo);
      $('trabajos-mensaje').textContent = 'Estado actualizado: ' +
        estadoTrabajoLegible_(nuevoEstado) + '.';
      $('trabajos-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
      } else {
        window.alert(error.message);
      }
    }
  }

  function cerrarDetalleTrabajo() {
    estado.trabajoActual = null;
    const contenedor = $('trabajo-detalle');
    contenedor.innerHTML = '';
    contenedor.classList.add('oculto');
  }

  function buscarTrabajos(evento) {
    evento.preventDefault();
    cerrarDetalleTrabajo();
    cargarTrabajos();
  }

  // -------------------------------------------------------------------------
  // Economía
  // -------------------------------------------------------------------------

  function abrirEconomia(rango) {
    if (rango !== undefined) {
      estado.economiaRango = rango || 'mes';
    }
    actualizarFiltrosEconomia_();
    if (!$('cobro-fecha').value) $('cobro-fecha').value = fechaISO(new Date());
    irA('economia');
    cargarEconomia();
  }

  function actualizarFiltrosEconomia_() {
    document.querySelectorAll('#pantalla-economia .btn-filtro[data-rango]')
      .forEach(function (boton) {
        boton.classList.toggle('activo',
          boton.getAttribute('data-rango') === estado.economiaRango);
      });
  }

  async function cargarEconomia() {
    const solicitud = (estado.economiaSolicitud || 0) + 1;
    estado.economiaSolicitud = solicitud;
    estado.economiaCargando = true;
    const teniaDatos = !!estado.economiaDatos;
    $('economia-mensaje').textContent = teniaDatos ? 'Actualizando…' : 'Cargando…';
    $('economia-mensaje').classList.remove('ok');

    try {
      const datos = await api('economia.resumen', { rango: estado.economiaRango });
      if (solicitud !== estado.economiaSolicitud) return;
      estado.economiaDatos = datos;
      renderizarEconomia_(datos);
    } catch (error) {
      if (solicitud !== estado.economiaSolicitud) return;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      $('economia-mensaje').textContent = error.message;
    } finally {
      if (solicitud === estado.economiaSolicitud) {
        estado.economiaCargando = false;
      }
    }
  }

  function renderizarEconomia_(datos) {
    const totales = (datos && datos.totales) || {};
    const rango = (datos && datos.rango) || {};
    const trabajos = (datos && datos.trabajos) || [];

    $('economia-titulo').textContent = 'Resumen ' + (rango.etiqueta || 'del mes');
    $('economia-mensaje').textContent = '';
    renderizarTotalesEconomia_(totales);
    renderizarClientesEconomia_((datos && datos.clientes) || []);
    renderizarTrabajosEconomia_(trabajos);
    renderizarRemitosEconomia_((datos && datos.remitos) || null);
    renderizarMovimientosEconomia_((datos && datos.movimientos) || []);
    poblarTrabajosCobro_(trabajos);
    poblarRemitosPago_((datos && datos.remitos_pendientes) || []);
  }

  function renderizarTotalesEconomia_(totales) {
    const contenedor = $('economia-totales');
    contenedor.innerHTML = '';
    const definiciones = [
      ['Presupuestado', totales.presupuestado, ''],
      ['Facturado pend.', totales.facturado, ''],
      ['Cobrado', totales.cobrado, 'ok'],
      ['Gastos', totales.gastos, ''],
      ['Ganancia', totales.ganancia, Number(totales.ganancia) < 0 ? 'negativo' : 'ok'],
      ['Por cobrar total', totales.por_cobrar, '']
    ];

    definiciones.forEach(function (definicion) {
      const tarjeta = document.createElement('div');
      tarjeta.className = 'economia-total ' + (definicion[2] || '');
      const etiqueta = document.createElement('span');
      etiqueta.textContent = definicion[0];
      const valor = document.createElement('strong');
      valor.textContent = monedaPresupuesto_(definicion[1]);
      tarjeta.appendChild(etiqueta);
      tarjeta.appendChild(valor);
      contenedor.appendChild(tarjeta);
    });
  }

  function renderizarClientesEconomia_(clientes) {
    const lista = $('economia-clientes');
    lista.innerHTML = '';

    if (!clientes.length) {
      lista.appendChild(textoVacioEconomia_('No hay saldos pendientes por cliente.'));
      return;
    }

    clientes.forEach(function (cliente) {
      const tarjeta = document.createElement('article');
      tarjeta.className = 'economia-item';

      const titulo = document.createElement('strong');
      titulo.textContent = cliente.cliente_nombre || 'Sin cliente';

      const meta = document.createElement('span');
      meta.className = 'economia-meta';
      meta.textContent = cliente.trabajos +
        (cliente.trabajos === 1 ? ' trabajo' : ' trabajos') +
        ' · Presupuestado ' + monedaPresupuesto_(cliente.presupuestado) +
        ' · Cobrado ' + monedaPresupuesto_(cliente.cobrado);

      const saldo = document.createElement('strong');
      saldo.className = 'economia-saldo';
      saldo.textContent = 'Saldo ' + monedaPresupuesto_(cliente.saldo);

      tarjeta.appendChild(titulo);
      tarjeta.appendChild(meta);
      tarjeta.appendChild(saldo);
      lista.appendChild(tarjeta);
    });
  }

  function renderizarTrabajosEconomia_(trabajos) {
    const lista = $('economia-trabajos');
    lista.innerHTML = '';
    const pendientes = trabajos.filter(function (trabajo) {
      return Number(trabajo.saldo) > 0;
    });

    if (!pendientes.length) {
      lista.appendChild(textoVacioEconomia_('No hay trabajos con saldo pendiente.'));
      return;
    }

    pendientes.forEach(function (trabajo) {
      const tarjeta = document.createElement('article');
      tarjeta.className = 'economia-item';

      const titulo = document.createElement('strong');
      titulo.textContent = trabajo.cliente_nombre || trabajo.trabajo_id || 'Trabajo';

      const detalle = document.createElement('span');
      detalle.className = 'economia-detalle';
      detalle.textContent = (trabajo.trabajo_id || '') +
        (trabajo.descripcion ? ' · ' + trabajo.descripcion : '');

      const meta = document.createElement('span');
      meta.className = 'economia-meta';
      meta.textContent = 'Presupuestado ' + monedaPresupuesto_(trabajo.presupuestado) +
        ' · Cobrado ' + monedaPresupuesto_(trabajo.cobrado) +
        ' · ' + estadoTrabajoLegible_(trabajo.estado);

      const saldo = document.createElement('strong');
      saldo.className = 'economia-saldo';
      saldo.textContent = 'Saldo ' + monedaPresupuesto_(trabajo.saldo);

      const acciones = document.createElement('div');
      acciones.className = 'economia-acciones';
      const cobrar = document.createElement('button');
      cobrar.type = 'button';
      cobrar.className = 'btn-secundario';
      cobrar.textContent = 'Cobrar saldo';
      cobrar.addEventListener('click', function () { prepararCobroEconomia_(trabajo); });
      acciones.appendChild(cobrar);

      tarjeta.appendChild(titulo);
      tarjeta.appendChild(detalle);
      tarjeta.appendChild(meta);
      tarjeta.appendChild(saldo);
      tarjeta.appendChild(acciones);
      lista.appendChild(tarjeta);
    });
  }

  function renderizarMovimientosEconomia_(movimientos) {
    const lista = $('economia-movimientos');
    lista.innerHTML = '';
    const visibles = (movimientos || []).filter(function (movimiento) {
      return !movimiento.es_remito;
    });

    if (!visibles.length) {
      lista.appendChild(textoVacioEconomia_('No hay movimientos en el período.'));
      return;
    }

    visibles.forEach(function (movimiento) {
      const tarjeta = document.createElement('article');
      tarjeta.className = 'economia-item economia-movimiento';

      const superior = document.createElement('div');
      superior.className = 'economia-movimiento-superior';

      const titulo = document.createElement('strong');
      titulo.textContent = categoriaMovimientoLegible_(movimiento.categoria);

      const importe = document.createElement('strong');
      importe.className = 'economia-importe ' +
        (movimiento.tipo === 'INGRESO' ? 'ingreso' : 'egreso');
      importe.textContent = (movimiento.tipo === 'INGRESO' ? '+' : '−') +
        monedaPresupuesto_(movimiento.importe);

      superior.appendChild(titulo);
      superior.appendChild(importe);

      const detalle = document.createElement('span');
      detalle.className = 'economia-detalle';
      const partes = [
        fechaCorta(movimiento.fecha),
        estadoMovimientoLegible_(movimiento.estado)
      ];
      if (movimiento.cliente_nombre) partes.push(movimiento.cliente_nombre);
      if (movimiento.trabajo_id) partes.push(movimiento.trabajo_id);
      if (movimiento.medio_pago) partes.push(medioPagoLegible_(movimiento.medio_pago));
      detalle.textContent = partes.join(' · ');

      tarjeta.appendChild(superior);
      tarjeta.appendChild(detalle);

      if (movimiento.descripcion) {
        const descripcion = document.createElement('span');
        descripcion.className = 'economia-meta';
        descripcion.textContent = movimiento.descripcion;
        tarjeta.appendChild(descripcion);
      }

      const acciones = document.createElement('div');
      acciones.className = 'economia-acciones';

      const esCobroConfirmado = String(movimiento.tipo || '').toUpperCase() === 'INGRESO' &&
        String(movimiento.categoria || '').toUpperCase() === 'COBRO_CLIENTE' &&
        String(movimiento.estado || '').toUpperCase() === 'COBRADO' &&
        !!movimiento.trabajo_id;
      if (esCobroConfirmado) {
        const recibo = document.createElement('button');
        recibo.type = 'button';
        recibo.className = 'btn-secundario';
        recibo.textContent = 'Recibo PDF';
        recibo.addEventListener('click', function () {
          abrirReciboPago_(movimiento, recibo);
        });
        acciones.appendChild(recibo);
      }

      if (puedeEscribir() &&
          String(movimiento.estado || '').toUpperCase() === 'PENDIENTE') {
        const marcar = document.createElement('button');
        marcar.type = 'button';
        marcar.className = 'btn-principal';
        marcar.textContent = String(movimiento.tipo || '').toUpperCase() === 'EGRESO'
          ? 'Marcar pagado'
          : 'Marcar cobrado';
        marcar.addEventListener('click', function () {
          marcarMovimientoEconomia_(movimiento);
        });
        acciones.appendChild(marcar);
      }

      if (esPropietario()) {
        const anular = document.createElement('button');
        anular.type = 'button';
        anular.className = 'btn-anular';
        anular.textContent = 'Anular';
        anular.addEventListener('click', function () {
          anularMovimientoEconomia_(movimiento);
        });
        acciones.appendChild(anular);
      }

      if (acciones.children.length) tarjeta.appendChild(acciones);

      lista.appendChild(tarjeta);
    });
  }

  function textoVacioEconomia_(texto) {
    const vacio = document.createElement('p');
    vacio.className = 'agenda-vacio';
    vacio.textContent = texto;
    return vacio;
  }

  function poblarTrabajosCobro_(trabajos) {
    const select = $('cobro-trabajo');
    const anterior = select.value;
    const pendientes = trabajos.filter(function (trabajo) {
      return Number(trabajo.saldo) > 0;
    });

    select.innerHTML = '';
    if (!pendientes.length) {
      const opcion = document.createElement('option');
      opcion.value = '';
      opcion.textContent = 'Sin saldos pendientes';
      select.appendChild(opcion);
      select.disabled = true;
      return;
    }

    select.disabled = false;
    const inicial = document.createElement('option');
    inicial.value = '';
    inicial.textContent = 'Elegí un trabajo';
    select.appendChild(inicial);

    pendientes.forEach(function (trabajo) {
      const opcion = document.createElement('option');
      opcion.value = trabajo.trabajo_id;
      opcion.textContent = (trabajo.cliente_nombre || trabajo.trabajo_id) +
        ' · ' + trabajo.trabajo_id +
        ' · Saldo ' + monedaPresupuesto_(trabajo.saldo);
      select.appendChild(opcion);
    });

    if (anterior && pendientes.some(function (trabajo) {
      return trabajo.trabajo_id === anterior;
    })) {
      select.value = anterior;
    }
  }

  function prepararCobroEconomia_(trabajo) {
    $('cobro-trabajo').value = trabajo.trabajo_id;
    $('cobro-importe').value = Number(trabajo.saldo).toFixed(2);
    $('cobro-descripcion').value = '';
    $('cobro-mensaje').textContent = '';
    estado.cobroIdempotencia = '';
    $('form-cobro').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('cobro-importe').focus();
  }

  async function registrarCobro(evento) {
    evento.preventDefault();
    const trabajoId = $('cobro-trabajo').value;
    const importe = parseImporte_($('cobro-importe').value);
    const fecha = $('cobro-fecha').value || fechaISO(new Date());
    const estadoMovimiento = $('cobro-estado').value || 'COBRADO';
    const mensaje = $('cobro-mensaje');

    if (!$('cobro-fecha').value) $('cobro-fecha').value = fecha;

    mensaje.classList.remove('ok');
    mensaje.textContent = '';

    if (!trabajoId) {
      mensaje.textContent = 'Elegí el trabajo que vas a cobrar.';
      $('cobro-trabajo').focus();
      return;
    }
    if (!(importe > 0)) {
      mensaje.textContent = 'El importe debe ser mayor a cero.';
      $('cobro-importe').focus();
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      mensaje.textContent = 'Elegí una fecha válida.';
      $('cobro-fecha').focus();
      return;
    }

    const boton = $('btn-cobro-guardar');
    boton.disabled = true;
    boton.textContent = 'Guardando…';
    mensaje.textContent = 'Registrando cobro…';
    mensaje.classList.add('ok');
    if (!estado.cobroIdempotencia) estado.cobroIdempotencia = nuevaClave();

    try {
      const movimiento = await api('economia.movimiento.crear', {
        tipo: 'INGRESO',
        categoria: 'COBRO_CLIENTE',
        trabajo_id: trabajoId,
        importe: importe,
        fecha: fecha,
        medio_pago: $('cobro-medio').value,
        estado: estadoMovimiento,
        descripcion: $('cobro-descripcion').value.trim(),
        idempotencia: estado.cobroIdempotencia
      });
      estado.cobroIdempotencia = '';
      $('cobro-importe').value = '';
      $('cobro-descripcion').value = '';
      await cargarEconomia();
      const textoExito = estadoMovimiento === 'COBRADO'
        ? 'Cobro registrado.'
        : 'Cobro pendiente registrado.';
      $('economia-mensaje').textContent = textoExito;
      $('economia-mensaje').classList.add('ok');
      mensaje.textContent = textoExito;
      mensaje.classList.add('ok');
      if (estadoMovimiento === 'COBRADO' && movimiento) {
        abrirReciboPago_(movimiento);
      }
    } catch (error) {
      mensaje.classList.remove('ok');
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      mensaje.textContent = error.message;
    } finally {
      boton.disabled = false;
      boton.textContent = 'Registrar cobro';
    }
  }

  function remitoPagoSeleccionado_() {
    const id = $('pago-remito').value;
    return (estado.remitosPendientes || []).filter(function (remito) {
      return remito.remito_id === id;
    })[0] || null;
  }

  function poblarRemitosPago_(remitos) {
    const select = $('pago-remito');
    const anterior = select.value;
    estado.remitosPendientes = remitos || [];

    select.innerHTML = '';
    if (!estado.remitosPendientes.length) {
      const opcion = document.createElement('option');
      opcion.value = '';
      opcion.textContent = 'Sin remitos con saldo pendiente';
      select.appendChild(opcion);
      select.disabled = true;
      actualizarResumenPagoRemito_();
      return;
    }

    select.disabled = false;
    const inicial = document.createElement('option');
    inicial.value = '';
    inicial.textContent = 'Elegí un remito';
    select.appendChild(inicial);

    estado.remitosPendientes.forEach(function (remito) {
      const opcion = document.createElement('option');
      opcion.value = remito.remito_id;
      opcion.textContent = remito.remito_id +
        ' · ' + (remito.entidad_nombre || 'Sin entidad') +
        ' · Saldo ' + monedaPresupuesto_(remito.saldo) +
        (remito.pago_parcial ? ' · Parcial' : '');
      select.appendChild(opcion);
    });

    if (anterior && estado.remitosPendientes.some(function (remito) {
      return remito.remito_id === anterior;
    })) {
      select.value = anterior;
    }
    actualizarResumenPagoRemito_();
  }

  function actualizarResumenPagoRemito_() {
    const remito = remitoPagoSeleccionado_();
    const resumen = $('pago-remito-resumen');
    const boton = $('btn-pago-remito-guardar');
    if (!remito) {
      resumen.textContent = '';
      boton.textContent = 'Registrar pago';
      return;
    }

    resumen.textContent = 'Total ' + monedaPresupuesto_(remito.total) +
      ' · Pagado ' + monedaPresupuesto_(remito.pagado) +
      ' · Saldo ' + monedaPresupuesto_(remito.saldo);
    $('pago-remito-importe').value = Number(remito.saldo).toFixed(2);
    if (!$('pago-remito-fecha').value) $('pago-remito-fecha').value = fechaISO(new Date());
    boton.textContent = remito.tipo === 'RECEPCION_PROVEEDOR'
      ? 'Registrar pago'
      : 'Registrar cobro';
  }

  function prepararPagoRemitoEconomia_(remito) {
    if (!remito || !remito.remito_id) return;
    $('pago-remito').value = remito.remito_id;
    actualizarResumenPagoRemito_();
    $('pago-remito-mensaje').textContent = '';
    estado.pagoRemitoIdempotencia = '';
    $('form-pago-remito').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('pago-remito-importe').focus();
  }

  async function registrarPagoRemitoEconomia_(evento) {
    evento.preventDefault();
    const remito = remitoPagoSeleccionado_();
    const importe = parseImporte_($('pago-remito-importe').value);
    const fecha = $('pago-remito-fecha').value || fechaISO(new Date());
    const medioPago = $('pago-remito-medio').value;
    const descripcion = $('pago-remito-descripcion').value.trim();
    const mensaje = $('pago-remito-mensaje');

    if (!$('pago-remito-fecha').value) $('pago-remito-fecha').value = fecha;
    mensaje.classList.remove('ok');
    mensaje.textContent = '';

    if (!remito) {
      mensaje.textContent = 'Elegí el remito que vas a cobrar o pagar.';
      $('pago-remito').focus();
      return;
    }
    if (!(importe > 0)) {
      mensaje.textContent = 'El importe debe ser mayor a cero.';
      $('pago-remito-importe').focus();
      return;
    }
    if (importe > Number(remito.saldo) + 0.009) {
      mensaje.textContent = 'El importe supera el saldo pendiente (' +
        monedaPresupuesto_(remito.saldo) + ').';
      $('pago-remito-importe').focus();
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      mensaje.textContent = 'Elegí una fecha válida.';
      $('pago-remito-fecha').focus();
      return;
    }

    const boton = $('btn-pago-remito-guardar');
    const textoBoton = boton.textContent;
    boton.disabled = true;
    boton.textContent = 'Guardando…';
    mensaje.textContent = 'Registrando pago…';
    mensaje.classList.add('ok');
    if (!estado.pagoRemitoIdempotencia) estado.pagoRemitoIdempotencia = nuevaClave();

    try {
      const detalle = await api('remito.pago.registrar', {
        remito_id: remito.remito_id,
        importe: importe,
        fecha: fecha,
        medio_pago: medioPago,
        descripcion: descripcion,
        idempotencia: estado.pagoRemitoIdempotencia
      });
      estado.pagoRemitoIdempotencia = '';
      $('pago-remito-importe').value = '';
      $('pago-remito-descripcion').value = '';
      await cargarEconomia();

      const actual = (detalle && detalle.remito) || {};
      const saldo = Number(actual.saldo) || 0;
      const textoExito = saldo > 0
        ? 'Pago parcial registrado. Saldo ' + monedaPresupuesto_(saldo) + '.'
        : (actual.tipo === 'RECEPCION_PROVEEDOR'
          ? 'Remito pagado por completo.'
          : 'Remito cobrado por completo.');
      $('economia-mensaje').textContent = textoExito;
      $('economia-mensaje').classList.add('ok');
      mensaje.textContent = textoExito;
      mensaje.classList.add('ok');

      const pagoRespuesta = (detalle && detalle.pago) || {};
      abrirReciboRemitoPagoPdf_(detalle, {
        movimiento_id: pagoRespuesta.movimiento_id || '',
        fecha: pagoRespuesta.fecha || fecha,
        medio_pago: pagoRespuesta.medio_pago || medioPago,
        importe: Number(pagoRespuesta.importe) || importe,
        descripcion: pagoRespuesta.descripcion || descripcion
      });
    } catch (error) {
      mensaje.classList.remove('ok');
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      mensaje.textContent = error.message;
    } finally {
      boton.disabled = false;
      boton.textContent = textoBoton;
      actualizarResumenPagoRemito_();
    }
  }

  async function marcarMovimientoEconomia_(movimiento) {
    if (!movimiento || !movimiento.movimiento_id) return;
    const esEgreso = String(movimiento.tipo || '').toUpperCase() === 'EGRESO';
    const nuevoEstado = esEgreso ? 'PAGADO' : 'COBRADO';
    const referencia = categoriaMovimientoLegible_(movimiento.categoria) +
      ' de ' + monedaPresupuesto_(movimiento.importe) +
      ' del ' + fechaCorta(movimiento.fecha);
    if (!window.confirm('Marcar ' + referencia + ' como ' + nuevoEstado + '?')) return;

    try {
      await api('economia.movimiento.actualizar', {
        movimiento_id: movimiento.movimiento_id,
        estado: nuevoEstado
      });
      await cargarEconomia();
      $('economia-mensaje').textContent = esEgreso
        ? 'Egreso marcado como pagado.'
        : 'Cobro marcado como cobrado.';
      $('economia-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      window.alert(error.message);
    }
  }

  async function anularMovimientoEconomia_(movimiento) {
    if (!movimiento || !movimiento.movimiento_id) return;
    const referencia = categoriaMovimientoLegible_(movimiento.categoria) +
      ' de ' + monedaPresupuesto_(movimiento.importe) +
      ' del ' + fechaCorta(movimiento.fecha);
    if (!window.confirm('¿Anular «' + referencia + '»?\n\nNo se borra: queda marcado como ANULADO.')) {
      return;
    }

    try {
      await api('economia.movimiento.anular', {
        movimiento_id: movimiento.movimiento_id,
        motivo: 'Anulación desde la pantalla de economía'
      });
      await cargarEconomia();
      $('economia-mensaje').textContent = 'Movimiento anulado.';
      $('economia-mensaje').classList.add('ok');
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      window.alert(error.message);
    }
  }

  function categoriaMovimientoLegible_(categoria) {
    const nombres = {
      COBRO_CLIENTE: 'Cobro de cliente',
      OTRO: 'Otro ingreso',
      PAGO_PROVEEDOR: 'Pago a proveedor',
      MATERIAL: 'Material',
      MANO_DE_OBRA: 'Mano de obra',
      GASTO_EXTRA: 'Gasto extra'
    };
    const clave = String(categoria || '').toUpperCase();
    return nombres[clave] || clave || 'Movimiento';
  }

  function estadoMovimientoLegible_(estado) {
    const nombres = {
      PENDIENTE: 'Pendiente',
      COBRADO: 'Cobrado',
      PAGADO: 'Pagado',
      ANULADO: 'Anulado'
    };
    const clave = String(estado || '').toUpperCase();
    return nombres[clave] || clave || 'Sin estado';
  }

  function medioPagoLegible_(medio) {
    const nombres = {
      EFECTIVO: 'Efectivo',
      TRANSFERENCIA: 'Transferencia',
      TARJETA: 'Tarjeta',
      CHEQUE: 'Cheque',
      OTRO: 'Otro'
    };
    const clave = String(medio || '').toUpperCase();
    return nombres[clave] || clave || '';
  }

  function puedeEditarTrabajo_(trabajo) {
    return puedeEscribir() && trabajo &&
      ['ANULADO', 'COBRADO'].indexOf(String(trabajo.estado || '').toUpperCase()) === -1;
  }

  function puedeCostosTrabajo_(trabajo) {
    return puedeEscribir() && trabajo &&
      ['ANULADO', 'COBRADO'].indexOf(String(trabajo.estado || '').toUpperCase()) === -1;
  }

  function puedeAdicionalesTrabajo_(trabajo) {
    return puedeCostosTrabajo_(trabajo);
  }

  function estadoTrabajoLegible_(estado) {
    const nombres = {
      PLANIFICADO: 'Planificado',
      EN_CURSO: 'En curso',
      FINALIZADO: 'Finalizado',
      COBRADO: 'Cobrado',
      ANULADO: 'Anulado'
    };
    const clave = String(estado || '').toUpperCase();
    return nombres[clave] || clave || 'Sin estado';
  }

  function estadoTrabajoClase_(estado) {
    return 'presupuesto-estado-' + String(estado || '').toLowerCase();
  }

  function tipoCostoTrabajoLegible_(tipo) {
    const nombres = {
      MATERIAL: 'Material',
      MANO_DE_OBRA: 'Mano de obra',
      GASTO_EXTRA: 'Gasto extra'
    };
    return nombres[String(tipo || '').toUpperCase()] || String(tipo || '');
  }

  function accionTrabajoLegible_(accion) {
    const nombres = {
      ALTA: 'Alta',
      MODIFICACION: 'Modificación',
      ESTADO: 'Cambio de estado',
      COSTO_ALTA: 'Costo agregado',
      COSTO_MODIFICACION: 'Costo modificado',
      COSTO_ANULACION: 'Costo anulado'
    };
    const clave = String(accion || '').toUpperCase();
    return nombres[clave] || clave || 'Cambio';
  }

  function resumenDetalleLogTrabajo_(texto) {
    if (!texto) return '';
    try {
      const datos = JSON.parse(texto);
      const nombres = {
        anterior: 'Antes',
        nuevo: 'Después',
        motivo: 'Motivo',
        tipo: 'Tipo',
        descripcion: 'Descripción',
        cantidad: 'Cantidad',
        importe: 'Importe',
        fecha: 'Fecha',
        fecha_inicio: 'Inicio',
        fecha_fin: 'Fin',
        direccion: 'Dirección',
        costo_id: 'Costo',
        proveedor_id: 'Proveedor'
      };
      return Object.keys(datos).slice(0, 6).map(function (clave) {
        const valor = datos[clave];
        if (valor === undefined || valor === null || valor === '') return '';
        const etiqueta = nombres[clave] || clave.replace(/_/g, ' ');
        if (typeof valor === 'object') return etiqueta + ': ' + JSON.stringify(valor);
        return etiqueta + ': ' + String(valor);
      }).filter(function (parte) { return !!parte; }).join(' · ');
    } catch (error) {
      return String(texto).slice(0, 240);
    }
  }

  function nombreSaludo_() {
    const usuario = estado.usuario || {};
    const nombre = String(usuario.nombre || '').trim();
    const rol = String(usuario.rol || '').toUpperCase();
    if (rol === 'PROPIETARIO' && (!nombre || /^propietario$/i.test(nombre))) {
      return 'Guillermo';
    }
    return nombre;
  }

  function puedeEscribir() {
    const rol = String((estado.usuario && estado.usuario.rol) || '').toUpperCase();
    return rol === 'PROPIETARIO' || rol === 'COLABORADOR';
  }

  function estadoPresupuestoLegible_(estado) {
    const nombres = {
      PENDIENTE: 'Pendiente',
      ENVIADO: 'Enviado',
      ACEPTADO: 'Aceptado',
      RECHAZADO: 'Rechazado',
      VENCIDO: 'Vencido',
      ANULADO: 'Anulado'
    };
    const clave = String(estado || '').toUpperCase();
    return nombres[clave] || clave || 'Sin estado';
  }

  function estadoPresupuestoClase_(estado) {
    return 'presupuesto-estado-' + String(estado || '').toLowerCase();
  }

  function tipoInstalacionLegible_(tipo) {
    const nombres = {
      ELECTRICA: 'Eléctrica',
      SANITARIA: 'Sanitaria',
      MATERIALES: 'Materiales',
      SERVICIO: 'Servicio'
    };
    return nombres[String(tipo || '').toUpperCase()] || String(tipo || '');
  }

  function tipoItemPresupuestoLegible_(tipo) {
    const nombres = {
      MATERIAL: 'Material',
      MANO_DE_OBRA: 'Mano de obra',
      OTRO: 'Otro'
    };
    return nombres[String(tipo || '').toUpperCase()] || String(tipo || '');
  }

  function estadoActividadLegible_(estado) {
    const nombres = {
      PENDIENTE: 'Pendiente',
      REALIZADA: 'Realizada',
      CANCELADA: 'Cancelada',
      REPROGRAMADA: 'Reprogramada',
      PLANIFICADO: 'Planificado',
      EN_CURSO: 'En curso',
      TERMINADO: 'Terminado'
    };
    const clave = String(estado || '').toUpperCase();
    return nombres[clave] || clave;
  }

  function accionPresupuestoLegible_(accion) {
    const nombres = {
      ALTA: 'Alta',
      MODIFICACION: 'Modificación',
      ITEM_ALTA: 'Ítem agregado',
      ITEM_MODIFICACION: 'Ítem modificado',
      ITEM_ANULACION: 'Ítem anulado',
      CAMBIO_ESTADO: 'Cambio de estado'
    };
    const clave = String(accion || '').toUpperCase();
    return nombres[clave] || clave || 'Cambio';
  }

  function resumenDetalleLogPresupuesto_(texto) {
    if (!texto) return '';
    try {
      const datos = JSON.parse(texto);
      const nombres = {
        antes: 'Antes',
        despues: 'Después',
        motivo: 'Motivo',
        total: 'Total',
        tipo: 'Tipo',
        descripcion: 'Descripción',
        cantidad: 'Cantidad',
        unidad: 'Unidad',
        precio_unitario: 'Precio',
        subtotal: 'Subtotal',
        item_id: 'Ítem',
        trabajo_id: 'Trabajo',
        cliente_id: 'Cliente',
        fecha_seguimiento: 'Seguimiento'
      };
      return Object.keys(datos).slice(0, 6).map(function (clave) {
        const valor = datos[clave];
        if (valor === undefined || valor === null || valor === '') return '';
        const etiqueta = nombres[clave] || clave.replace(/_/g, ' ');
        if (typeof valor === 'object') return etiqueta + ': ' + JSON.stringify(valor);
        return etiqueta + ': ' + String(valor);
      }).filter(function (parte) { return !!parte; }).join(' · ');
    } catch (error) {
      return String(texto).slice(0, 240);
    }
  }

  function monedaPresupuesto_(valor) {
    const numero = Number(valor) || 0;
    try {
      return numero.toLocaleString('es-AR', {
        style: 'currency',
        currency: MONEDA_PRESUPUESTO,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      });
    } catch (error) {
      return '$' + numero.toFixed(2);
    }
  }

  function dialogoAbierto_(id) {
    const dialogo = $(id);
    return !!dialogo && (!!dialogo.open || dialogo.hasAttribute('open'));
  }

  function mostrarDialogo_(id) {
    const dialogo = $(id);
    if (dialogo.showModal) dialogo.showModal();
    else dialogo.setAttribute('open', 'open');
  }

  function ocultarDialogo_(id) {
    const dialogo = $(id);
    if (dialogo.close) dialogo.close();
    else dialogo.removeAttribute('open');
  }

  function fechaHoraCorta(valor) {
    const texto = String(valor || '').trim();
    if (!texto) return '';
    return fechaCorta(texto.slice(0, 10)) + (texto.length > 10 ? ' ' + texto.slice(11, 16) : '');
  }

  function resumenAgenda(items, etiqueta) {
    if (!items.length) return 'No tenés actividades para ' + etiqueta + '.';

    const partes = items.slice(0, 3).map(function (actividad) {
      return (actividad.hora || 'sin hora') + ' ' + tipoLegible(actividad.tipo) +
        (actividad.cliente_nombre ? ' con ' + actividad.cliente_nombre : '');
    });

    return 'Tenés ' + items.length + (items.length === 1 ? ' actividad' : ' actividades') +
      ' para ' + etiqueta + ': ' + partes.join('; ') +
      (items.length > 3 ? '. Hay más en la lista.' : '.');
  }

  function tipoLegible(tipo) {
    const nombres = {
      VISITA: 'Visita',
      REUNION: 'Reunión',
      LLAMADA: 'Llamada',
      INSPECCION: 'Inspección',
      PRESUPUESTO: 'Presupuesto',
      COMPRA: 'Compra',
      COBRO: 'Cobro'
    };
    return nombres[String(tipo || '').toUpperCase()] || String(tipo || 'Actividad');
  }

  function fechaISO(fecha) {
    return fecha.getFullYear() + '-' + dos(fecha.getMonth() + 1) + '-' + dos(fecha.getDate());
  }

  function sumarDiasISO(iso, dias) {
    const partes = String(iso).split('-').map(Number);
    return fechaISO(new Date(partes[0], partes[1] - 1, partes[2] + dias));
  }

  function fechaCorta(iso) {
    const partes = String(iso || '').split('-');
    if (partes.length !== 3) return String(iso || '');
    return partes[2] + '/' + partes[1] + '/' + partes[0];
  }

  function dos(numero) {
    return String(numero).padStart(2, '0');
  }

  function manejarError(error) {
    if (error && (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA')) {
      limpiarSesion();
      irA('login');
      loginMensaje('La sesión venció. Volvé a ingresar.');
      return;
    }
    const mensaje = (error && error.message) || 'Ocurrió un error inesperado.';
    agregarMensaje('asistente', mensaje);
    indicador(mensaje);
    hablar(mensaje);
  }

  function enviarManual(evento) {
    evento.preventDefault();
    const entrada = $('entrada-manual');
    const texto = entrada.value.trim();
    if (!texto) return;
    entrada.value = '';
    procesarTexto(texto);
  }

  function agregarMensaje(tipo, texto) {
    const nodo = document.createElement('div');
    nodo.className = 'mensaje ' + tipo;
    nodo.textContent = texto;
    $('conversacion').appendChild(nodo);
    $('conversacion').scrollTop = $('conversacion').scrollHeight;

    const mensajes = $('conversacion').querySelectorAll('.mensaje');
    if (mensajes.length > 12) {
      $('conversacion').removeChild(mensajes[0]);
    }
  }

  function indicador(texto) {
    $('indicador').textContent = texto;
  }

  function transcripcion(texto) {
    $('transcripcion').textContent = texto;
  }

  function normalizar(texto) {
    return String(texto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[.,;:!?¿¡]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parseImporte_(texto) {
    let limpio = String(texto || '').trim().replace(/\s+/g, '').replace(/[^\d.,-]/g, '');
    if (!limpio) return 0;
    const ultimaComa = limpio.lastIndexOf(',');
    const ultimoPunto = limpio.lastIndexOf('.');
    if (ultimaComa !== -1 && ultimoPunto !== -1) {
      if (ultimaComa > ultimoPunto) {
        limpio = limpio.replace(/\./g, '').replace(',', '.');
      } else {
        limpio = limpio.replace(/,/g, '');
      }
    } else if (ultimaComa !== -1) {
      if ((limpio.match(/,/g) || []).length > 1) return 0;
      limpio = limpio.replace(',', '.');
    } else if (ultimoPunto !== -1) {
      const partes = limpio.split('.');
      if (partes.length > 2 || (partes.length === 2 && partes[1].length === 3)) {
        limpio = limpio.replace(/\./g, '');
      }
    }
    const numero = Number(limpio);
    return isFinite(numero) ? numero : 0;
  }

  function nuevaClave() {
    if (window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }
    const aleatorio = Math.random().toString(36).slice(2) + Date.now().toString(36);
    return aleatorio.slice(0, 32);
  }

  function conectarEventosRemitosElaboracion_() {
    $('btn-remitos').addEventListener('click', function () { abrirRemitos(); });
    $('btn-remitos-volver').addEventListener('click', function () { irA('principal'); });
    $('form-buscar-remito').addEventListener('submit', function (evento) {
      evento.preventDefault();
      cargarRemitos();
    });
    $('btn-nuevo-remito').addEventListener('click', function () { abrirFormularioRemito(); });
    $('form-remito').addEventListener('submit', guardarRemito);
    $('btn-remito-cancelar').addEventListener('click', cerrarFormularioRemito);
    $('btn-remito-agregar-item').addEventListener('click', function () { abrirFormularioRemitoItem(); });
    $('form-remito-item').addEventListener('submit', guardarItemRemito);
    $('btn-remito-item-cancelar').addEventListener('click', function () {
      ocultarDialogo_('dialogo-remito-item');
    });
    $('remito-tipo').addEventListener('change', function () { aplicarTipoRemitoFormulario(false); });
    $('remito-cliente').addEventListener('change', completarDatosClienteRemito_);
    $('remito-proveedor').addEventListener('change', completarDatosProveedorRemito_);
    $('remito-item-articulo').addEventListener('change', completarArticuloItemRemito_);
    $('remito-item-cantidad').addEventListener('input', actualizarSubtotalRemitoItem);
    $('remito-item-precio').addEventListener('input', actualizarSubtotalRemitoItem);
    $('btn-remito-pdf').addEventListener('click', prepararRemitoPdfFormulario);
    $('btn-remito-cobrar').addEventListener('click', function () {
      cambiarEstadoRemitoFormulario('COBRADO');
    });
    $('btn-remito-pagar').addEventListener('click', function () {
      cambiarEstadoRemitoFormulario('PAGADO');
    });
    $('btn-remito-anular').addEventListener('click', anularRemitoFormulario);
    document.querySelectorAll('[data-remito-tipo]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        estado.remitosTipo = boton.getAttribute('data-remito-tipo') || 'TODOS';
        actualizarFiltrosRemitos_();
        cargarRemitos();
      });
    });
    document.querySelectorAll('[data-remito-estado]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        estado.remitosEstado = boton.getAttribute('data-remito-estado') || 'TODOS';
        actualizarFiltrosRemitos_();
        cargarRemitos();
      });
    });

    $('btn-elaboracion').addEventListener('click', function () { abrirElaboracion(); });
    $('btn-elaboracion-volver').addEventListener('click', function () { irA('principal'); });
    $('form-buscar-elaboracion').addEventListener('submit', function (evento) {
      evento.preventDefault();
      cargarElaboracion();
    });
    $('btn-nuevo-elaboracion').addEventListener('click', function () { abrirFormularioElaboracion(); });
    $('form-elaboracion').addEventListener('submit', guardarElaboracion);
    $('btn-elaboracion-cancelar').addEventListener('click', cerrarFormularioElaboracion);
    $('btn-elaboracion-agregar-item').addEventListener('click', function () {
      abrirFormularioElaboracionItem();
    });
    $('form-elaboracion-item').addEventListener('submit', guardarItemElaboracion);
    $('btn-elaboracion-item-cancelar').addEventListener('click', function () {
      ocultarDialogo_('dialogo-elaboracion-item');
    });
    $('elaboracion-articulo').addEventListener('change', completarProductoElaboracion_);
    $('elaboracion-cantidad').addEventListener('input', renderizarItemsElaboracionFormulario);
    $('elaboracion-item-tipo').addEventListener('change', actualizarTipoItemElaboracion_);
    $('elaboracion-item-articulo').addEventListener('change', completarArticuloItemElaboracion_);
    $('elaboracion-item-cantidad').addEventListener('input', actualizarSubtotalElaboracionItem);
    $('elaboracion-item-costo').addEventListener('input', actualizarSubtotalElaboracionItem);
    $('btn-elaboracion-aplicar').addEventListener('click', aplicarElaboracionFormulario);
    $('btn-elaboracion-anular').addEventListener('click', anularElaboracionFormulario);
    document.querySelectorAll('[data-elaboracion-estado]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        estado.elaboracionEstado = boton.getAttribute('data-elaboracion-estado') || 'TODOS';
        actualizarFiltrosElaboracion_();
        cargarElaboracion();
      });
    });
  }

  function esPropietario_() {
    return String((estado.usuario && estado.usuario.rol) || '').toUpperCase() === 'PROPIETARIO';
  }

  function refrescarEconomiaSiVisible_() {
    const pantalla = $('pantalla-economia');
    if (pantalla && !pantalla.classList.contains('oculto')) cargarEconomia();
  }

  async function cargarArticulosFormulario_() {
    if (estado.articulosFormularioCargados) return estado.articulosFormulario;
    const lista = await api('articulo.buscar', { texto: '', estado: 'ACTIVO' });
    estado.articulosFormulario = lista || [];
    estado.articulosFormularioCargados = true;
    return estado.articulosFormulario;
  }

  function articuloFormularioPorId_(id) {
    return (estado.articulosFormulario || []).filter(function (articulo) {
      return String(articulo.material_id) === String(id || '');
    })[0] || null;
  }

  function poblarSelectArticulos_(select, valor, textoVacio) {
    select.innerHTML = '';
    const vacio = document.createElement('option');
    vacio.value = '';
    vacio.textContent = textoVacio || 'Sin articulo vinculado';
    select.appendChild(vacio);
    (estado.articulosFormulario || []).forEach(function (articulo) {
      const opcion = document.createElement('option');
      opcion.value = articulo.material_id;
      opcion.textContent = articulo.descripcion + ' (' + (articulo.unidad || 'UN') + ')';
      select.appendChild(opcion);
    });
    select.value = valor || '';
    if (valor && select.value !== String(valor)) {
      const extra = document.createElement('option');
      extra.value = valor;
      extra.textContent = 'Articulo ' + valor;
      select.appendChild(extra);
      select.value = valor;
    }
  }

  function remitoTipoLegible_(tipo) {
    return String(tipo || '').toUpperCase() === 'RECEPCION_PROVEEDOR'
      ? 'Recepcion de proveedor'
      : 'Entrega a cliente';
  }

  function estadoRemitoLegible_(valor) {
    const nombres = {
      PENDIENTE: 'Pendiente',
      COBRADO: 'Cobrado',
      PAGADO: 'Pagado',
      ANULADO: 'Anulado'
    };
    const clave = String(valor || '').toUpperCase();
    return nombres[clave] || clave || 'Sin estado';
  }

  function estadoRemitoClase_(valor) {
    const clave = String(valor || '').toLowerCase();
    if (clave === 'cobrado' || clave === 'pagado') return 'presupuesto-estado-aceptado';
    if (clave === 'anulado') return 'presupuesto-estado-anulado';
    return 'presupuesto-estado-pendiente';
  }

  function abrirRemitos() {
    estado.remitosItems = [];
    $('buscar-remito').value = '';
    actualizarFiltrosRemitos_();
    irA('remitos');
    cargarRemitos();
  }

  function actualizarFiltrosRemitos_() {
    document.querySelectorAll('[data-remito-tipo]').forEach(function (boton) {
      boton.classList.toggle('activo',
        (boton.getAttribute('data-remito-tipo') || 'TODOS') === estado.remitosTipo);
    });
    document.querySelectorAll('[data-remito-estado]').forEach(function (boton) {
      boton.classList.toggle('activo',
        (boton.getAttribute('data-remito-estado') || 'TODOS') === estado.remitosEstado);
    });
  }

  async function cargarRemitos() {
    if (estado.remitosCargando) return;
    estado.remitosCargando = true;
    const datos = {
      texto: $('buscar-remito').value.trim()
    };
    if (estado.remitosTipo !== 'TODOS') datos.tipo = estado.remitosTipo;
    if (estado.remitosEstado !== 'TODOS') datos.estado = estado.remitosEstado;
    $('remitos-mensaje').textContent = 'Cargando...';
    $('remitos-mensaje').classList.remove('ok');
    $('remitos-lista').innerHTML = '';

    try {
      const items = await api('remito.buscar', datos);
      estado.remitosItems = items || [];
      renderizarRemitos_(estado.remitosItems);
    } catch (error) {
      $('remitos-mensaje').textContent = error.message;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
    } finally {
      estado.remitosCargando = false;
    }
  }

  function renderizarRemitos_(items) {
    const lista = $('remitos-lista');
    lista.innerHTML = '';
    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'No hay remitos con ese filtro.';
      lista.appendChild(vacio);
      $('remitos-mensaje').textContent = '';
      return;
    }
    $('remitos-mensaje').textContent = items.length +
      (items.length === 1 ? ' remito.' : ' remitos.');

    items.forEach(function (remito) {
      const tarjeta = document.createElement('button');
      tarjeta.type = 'button';
      tarjeta.className = 'presupuesto-item';
      const superior = document.createElement('div');
      superior.className = 'presupuesto-item-superior';
      const id = document.createElement('strong');
      id.textContent = remito.remito_id || 'Remito';
      const estado = document.createElement('span');
      estado.className = 'presupuesto-estado ' + estadoRemitoClase_(remito.estado);
      estado.textContent = estadoRemitoLegible_(remito.estado) +
        (remito.pago_parcial ? ' (parcial)' : '');
      superior.appendChild(id);
      superior.appendChild(estado);

      const entidad = document.createElement('span');
      entidad.className = 'presupuesto-cliente';
      entidad.textContent = remito.entidad_nombre || 'Sin entidad';
      const tipo = document.createElement('span');
      tipo.className = 'presupuesto-descripcion';
      tipo.textContent = remitoTipoLegible_(remito.tipo);
      const meta = document.createElement('span');
      meta.className = 'presupuesto-meta';
      meta.textContent = [
        'Fecha ' + fechaCorta(remito.fecha),
        (remito.items_count || 0) + (remito.items_count === 1 ? ' item' : ' items'),
        'Pagado ' + monedaPresupuesto_(remito.pagado),
        'Saldo ' + monedaPresupuesto_(remito.saldo),
        remito.movimiento_id ? 'Mov. ' + remito.movimiento_id : 'Sin movimiento'
      ].join(' - ');
      const total = document.createElement('span');
      total.className = 'presupuesto-total';
      total.textContent = monedaPresupuesto_(remito.total);

      tarjeta.appendChild(superior);
      tarjeta.appendChild(entidad);
      tarjeta.appendChild(tipo);
      tarjeta.appendChild(meta);
      tarjeta.appendChild(total);
      tarjeta.addEventListener('click', function () { abrirFormularioRemito(remito); });
      lista.appendChild(tarjeta);
    });
  }

  async function abrirFormularioRemito(remito) {
    let detalle = null;
    try {
      if (remito && remito.remito_id) {
        detalle = await api('remito.obtener', { remito_id: remito.remito_id });
      }
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
      else window.alert(error.message);
      return;
    }

    const cab = detalle ? detalle.remito : null;
    const edicion = !!(cab && cab.remito_id);
    if (!edicion && !puedeEscribir()) {
      window.alert('Tu usuario es de solo lectura.');
      return;
    }

    await cargarArticulosFormulario_();
    try {
      const resultados = await Promise.all([
        api('cliente.buscar', { texto: '' }),
        api('proveedor.buscar', { texto: '' })
      ]);
      estado.remitoClientes = resultados[0] || [];
      estado.remitoProveedores = resultados[1] || [];
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') {
        manejarError(error);
        return;
      }
      window.alert(error.message);
      return;
    }

    estado.remitoForm = cab ? Object.assign({}, cab) : {
      tipo: 'ENTREGA_CLIENTE',
      fecha: fechaISO(new Date()),
      estado: 'PENDIENTE'
    };
    estado.remitoItemsNuevos = detalle
      ? (detalle.items || []).filter(function (item) {
        return String(item.estado || 'ACTIVO').toUpperCase() !== 'ANULADO';
      })
      : [];
    estado.remitoIdempotencia = edicion ? '' : nuevaClave();
    estado.remitoGuardando = false;

    $('remito-form-titulo').textContent = edicion ? 'Remito ' + cab.remito_id : 'Nuevo remito';
    $('remito-form-contexto').textContent = edicion
      ? remitoTipoLegible_(cab.tipo) + ' - ' + estadoRemitoLegible_(cab.estado)
      : 'La entrega o recepcion genera un movimiento economico.';
    $('remito-form-mensaje').textContent = '';
    $('remito-tipo').value = cab ? cab.tipo : 'ENTREGA_CLIENTE';
    $('remito-fecha').value = cab ? cab.fecha : fechaISO(new Date());
    $('remito-direccion').value = cab ? (cab.direccion || '') : '';
    $('remito-contacto').value = cab ? (cab.contacto || '') : '';
    $('remito-observaciones').value = cab ? (cab.observaciones || '') : '';
    $('remito-estado').innerHTML = '';
    $('remito-estado').disabled = edicion;

    poblarSelectEntidadRemito_('remito-cliente', estado.remitoClientes, cab ? cab.cliente_id : '',
      'Seleccionar cliente');
    poblarSelectEntidadRemito_('remito-proveedor', estado.remitoProveedores, cab ? cab.proveedor_id : '',
      'Seleccionar proveedor');
    aplicarTipoRemitoFormulario(true, cab ? cab.estado : 'PENDIENTE');

    const editable = remitoEditable_();
    bloquearCamposFormulario_($('form-remito'), !editable);
    $('btn-remito-guardar').classList.toggle('oculto', !editable);
    $('btn-remito-agregar-item').classList.toggle('oculto', !editable);
    $('btn-remito-pdf').classList.toggle('oculto', !edicion);
    $('btn-remito-cobrar').classList.toggle('oculto',
      !edicion || cab.estado !== 'PENDIENTE' || cab.tipo !== 'ENTREGA_CLIENTE' || !puedeEscribir());
    $('btn-remito-pagar').classList.toggle('oculto',
      !edicion || cab.estado !== 'PENDIENTE' || cab.tipo !== 'RECEPCION_PROVEEDOR' || !puedeEscribir());
    $('btn-remito-anular').classList.toggle('oculto',
      !edicion || cab.estado === 'ANULADO' || !esPropietario_());
    renderizarItemsRemitoFormulario();
    mostrarDialogo_('dialogo-remito');
  }

  function poblarSelectEntidadRemito_(id, lista, valor, textoVacio) {
    const select = $(id);
    select.innerHTML = '';
    const vacio = document.createElement('option');
    vacio.value = '';
    vacio.textContent = textoVacio;
    select.appendChild(vacio);
    (lista || []).forEach(function (item) {
      const opcion = document.createElement('option');
      opcion.value = item.cliente_id || item.proveedor_id;
      opcion.textContent = item.nombre_completo || item.nombre_comercial ||
        item.cliente_id || item.proveedor_id;
      select.appendChild(opcion);
    });
    select.value = valor || '';
    if (valor && select.value !== String(valor)) {
      const extra = document.createElement('option');
      extra.value = valor;
      extra.textContent = valor;
      select.appendChild(extra);
      select.value = valor;
    }
  }

  function aplicarTipoRemitoFormulario(inicial, estadoPreferido) {
    const tipo = $('remito-tipo').value;
    const cliente = tipo === 'ENTREGA_CLIENTE';
    $('remito-campo-cliente').classList.toggle('oculto', !cliente);
    $('remito-campo-proveedor').classList.toggle('oculto', cliente);
    $('remito-cliente').required = cliente;
    $('remito-proveedor').required = !cliente;
    if (!cliente) $('remito-cliente').value = '';
    if (cliente) $('remito-proveedor').value = '';

    const estados = cliente
      ? [['PENDIENTE', 'Pendiente'], ['COBRADO', 'Cobrado']]
      : [['PENDIENTE', 'Pendiente'], ['PAGADO', 'Pagado']];
    const actual = String((estadoPreferido || $('remito-estado').value || 'PENDIENTE')).toUpperCase();
    $('remito-estado').innerHTML = '';
    estados.forEach(function (par) {
      const opcion = document.createElement('option');
      opcion.value = par[0];
      opcion.textContent = par[1];
      $('remito-estado').appendChild(opcion);
    });
    const existe = estados.some(function (par) { return par[0] === actual; });
    $('remito-estado').value = existe ? actual : 'PENDIENTE';
    if (!inicial) {
      $('remito-form-contexto').textContent = cliente
        ? 'Entrega a cliente. Genera un ingreso vinculado.'
        : 'Recepcion de proveedor. Genera un egreso vinculado.';
      $('remito-direccion').value = '';
      $('remito-contacto').value = '';
      if (cliente) completarDatosClienteRemito_();
      else completarDatosProveedorRemito_();
    }
  }

  function completarDatosClienteRemito_() {
    const id = $('remito-cliente').value;
    const cliente = (estado.remitoClientes || []).filter(function (item) {
      return String(item.cliente_id) === String(id);
    })[0];
    if (!cliente) return;
    if (!$('remito-direccion').value) $('remito-direccion').value = cliente.direccion || '';
    if (!$('remito-contacto').value) $('remito-contacto').value = cliente.telefono || '';
  }

  function completarDatosProveedorRemito_() {
    const id = $('remito-proveedor').value;
    const proveedor = (estado.remitoProveedores || []).filter(function (item) {
      return String(item.proveedor_id) === String(id);
    })[0];
    if (!proveedor) return;
    if (!$('remito-direccion').value) $('remito-direccion').value = proveedor.direccion || '';
    if (!$('remito-contacto').value) {
      $('remito-contacto').value = [proveedor.contacto, proveedor.telefono]
        .filter(function (valor) { return !!valor; }).join(' - ');
    }
  }

  function remitoEditable_() {
    const cab = estado.remitoForm || {};
    if (!puedeEscribir()) return false;
    if (!cab.remito_id) return true;
    return String(cab.estado || '').toUpperCase() === 'PENDIENTE';
  }

  function bloquearCamposFormulario_(form, bloquear) {
    form.querySelectorAll('input, select, textarea').forEach(function (campo) {
      campo.disabled = !!bloquear;
    });
    if (!bloquear && $('remito-estado') && estado.remitoForm && estado.remitoForm.remito_id) {
      $('remito-estado').disabled = true;
    }
  }

  function renderizarItemsRemitoFormulario() {
    const lista = $('remito-items-lista');
    lista.innerHTML = '';
    const editable = remitoEditable_();
    if (!estado.remitoItemsNuevos.length) {
      const vacio = document.createElement('p');
      vacio.className = 'ayuda';
      vacio.textContent = 'Agrega al menos un item.';
      lista.appendChild(vacio);
    }
    estado.remitoItemsNuevos.forEach(function (item, indice) {
      const fila = document.createElement('div');
      fila.className = 'item-presupuesto';
      const texto = document.createElement('div');
      texto.className = 'item-presupuesto-texto';
      const descripcion = document.createElement('strong');
      descripcion.textContent = item.descripcion || 'Item';
      const detalle = document.createElement('span');
      detalle.textContent = cantidadItem_(item.cantidad) + ' ' + (item.unidad || 'UN') +
        ' x ' + monedaPresupuesto_(item.precio_unitario);
      texto.appendChild(descripcion);
      texto.appendChild(detalle);
      const subtotal = document.createElement('strong');
      subtotal.className = 'item-presupuesto-subtotal';
      subtotal.textContent = monedaPresupuesto_(item.subtotal);
      fila.appendChild(texto);
      fila.appendChild(subtotal);
      if (editable) {
        const acciones = document.createElement('div');
        acciones.className = 'item-presupuesto-acciones';
        const editar = document.createElement('button');
        editar.type = 'button';
        editar.className = 'btn-texto';
        editar.textContent = 'Editar';
        editar.addEventListener('click', function () { abrirFormularioRemitoItem(item, indice); });
        const quitar = document.createElement('button');
        quitar.type = 'button';
        quitar.className = 'btn-texto';
        quitar.textContent = 'Quitar';
        quitar.addEventListener('click', function () {
          estado.remitoItemsNuevos.splice(indice, 1);
          renderizarItemsRemitoFormulario();
        });
        acciones.appendChild(editar);
        acciones.appendChild(quitar);
        fila.appendChild(acciones);
      }
      lista.appendChild(fila);
    });
    $('remito-items-total').textContent = 'Total: ' + monedaPresupuesto_(remitoTotalFormulario_());
  }

  function cantidadItem_(valor) {
    const numero = Number(valor) || 0;
    try {
      return numero.toLocaleString('es-AR', { maximumFractionDigits: 3 });
    } catch (error) {
      return String(numero);
    }
  }

  function remitoTotalFormulario_() {
    return (estado.remitoItemsNuevos || []).reduce(function (total, item) {
      return total + (Number(item.subtotal) || 0);
    }, 0);
  }

  async function abrirFormularioRemitoItem(item, indice) {
    await cargarArticulosFormulario_();
    estado.remitoItemEditando = (indice === undefined || indice === null) ? null : indice;
    const edicion = estado.remitoItemEditando !== null;
    $('remito-item-titulo').textContent = edicion ? 'Editar item' : 'Agregar item';
    poblarSelectArticulos_($('remito-item-articulo'), item ? item.material_id : '',
      'Sin articulo vinculado');
    $('remito-item-descripcion').value = item ? (item.descripcion || '') : '';
    $('remito-item-cantidad').value = item ? item.cantidad : 1;
    $('remito-item-unidad').value = item ? (item.unidad || 'UN') : 'UN';
    $('remito-item-precio').value = item ? item.precio_unitario : 0;
    $('remito-item-unidad').disabled = !!(item && item.material_id);
    $('remito-item-mensaje').textContent = '';
    actualizarSubtotalRemitoItem();
    mostrarDialogo_('dialogo-remito-item');
  }

  function completarArticuloItemRemito_() {
    const articulo = articuloFormularioPorId_($('remito-item-articulo').value);
    if (!articulo) {
      $('remito-item-unidad').disabled = false;
      return;
    }
  $('remito-item-descripcion').value = articulo.descripcion || '';
  $('remito-item-unidad').value = articulo.unidad || 'UN';
  $('remito-item-unidad').disabled = true;
  if (!(Number($('remito-item-precio').value) > 0)) {
    const esRecepcion = $('remito-tipo').value === 'RECEPCION_PROVEEDOR';
    $('remito-item-precio').value = esRecepcion
      ? (articulo.precio_ultimo || 0)
      : (articulo.precio_venta || 0);
  }
    actualizarSubtotalRemitoItem();
  }

  function actualizarSubtotalRemitoItem() {
    const cantidad = Number($('remito-item-cantidad').value) || 0;
    const precio = Number($('remito-item-precio').value) || 0;
    $('remito-item-subtotal').textContent = 'Subtotal: ' + monedaPresupuesto_(cantidad * precio);
  }

  function guardarItemRemito(evento) {
    evento.preventDefault();
    const articulo = articuloFormularioPorId_($('remito-item-articulo').value);
    const descripcion = $('remito-item-descripcion').value.trim() ||
      (articulo ? articulo.descripcion : '');
    const cantidad = Number($('remito-item-cantidad').value) || 0;
    const precio = Number($('remito-item-precio').value) || 0;
    if (!descripcion) {
      $('remito-item-mensaje').textContent = 'Falta la descripcion del item.';
      return;
    }
    if (!(cantidad > 0)) {
      $('remito-item-mensaje').textContent = 'La cantidad debe ser mayor a cero.';
      return;
    }
    if (precio < 0) {
      $('remito-item-mensaje').textContent = 'El precio no es valido.';
      return;
    }
    const item = {
      item_id: estado.remitoItemEditando !== null
        ? (estado.remitoItemsNuevos[estado.remitoItemEditando] || {}).item_id || ''
        : '',
      material_id: $('remito-item-articulo').value || '',
      descripcion: descripcion,
      cantidad: cantidad,
      unidad: articulo ? articulo.unidad : ($('remito-item-unidad').value || 'UN'),
      precio_unitario: precio,
      subtotal: cantidad * precio
    };
    if (estado.remitoItemEditando !== null) {
      estado.remitoItemsNuevos[estado.remitoItemEditando] = item;
    } else {
      estado.remitoItemsNuevos.push(item);
    }
    ocultarDialogo_('dialogo-remito-item');
    renderizarItemsRemitoFormulario();
  }

  async function guardarRemito(evento) {
    evento.preventDefault();
    if (!remitoEditable_() || estado.remitoGuardando) return;
    const tipo = $('remito-tipo').value;
    const clienteId = tipo === 'ENTREGA_CLIENTE' ? $('remito-cliente').value : '';
    const proveedorId = tipo === 'RECEPCION_PROVEEDOR' ? $('remito-proveedor').value : '';
    if (tipo === 'ENTREGA_CLIENTE' && !clienteId) {
      $('remito-form-mensaje').textContent = 'Falta el cliente.';
      return;
    }
    if (tipo === 'RECEPCION_PROVEEDOR' && !proveedorId) {
      $('remito-form-mensaje').textContent = 'Falta el proveedor.';
      return;
    }
    if (!estado.remitoItemsNuevos.length) {
      $('remito-form-mensaje').textContent = 'Agrega al menos un item.';
      return;
    }
    const cab = estado.remitoForm || {};
    const payload = {
      remito: {
        remito_id: cab.remito_id || '',
        tipo: tipo,
        fecha: $('remito-fecha').value,
        cliente_id: clienteId,
        proveedor_id: proveedorId,
        direccion: $('remito-direccion').value.trim(),
        contacto: $('remito-contacto').value.trim(),
        observaciones: $('remito-observaciones').value.trim(),
        estado: cab.remito_id ? cab.estado : $('remito-estado').value
      },
      items: estado.remitoItemsNuevos.map(function (item) {
        return {
          item_id: item.item_id || '',
          material_id: item.material_id || '',
          descripcion: item.descripcion,
          cantidad: item.cantidad,
          unidad: item.unidad,
          precio_unitario: item.precio_unitario
        };
      })
    };
    if (!cab.remito_id) payload.idempotencia = estado.remitoIdempotencia;
    estado.remitoGuardando = true;
    $('btn-remito-guardar').disabled = true;
    $('remito-form-mensaje').textContent = 'Guardando...';
    try {
      const respuesta = await api(cab.remito_id ? 'remito.actualizar' : 'remito.crear', payload);
      estado.remitoActual = respuesta;
      cerrarFormularioRemito();
      cargarRemitos();
      refrescarEconomiaSiVisible_();
    } catch (error) {
      $('remito-form-mensaje').textContent = error.message;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
    } finally {
      estado.remitoGuardando = false;
      $('btn-remito-guardar').disabled = false;
    }
  }

  function cerrarFormularioRemito() {
    ocultarDialogo_('dialogo-remito');
    estado.remitoForm = null;
    estado.remitoItemsNuevos = [];
    estado.remitoItemEditando = null;
    estado.remitoGuardando = false;
  }

  async function cambiarEstadoRemitoFormulario(nuevoEstado) {
    const cab = estado.remitoForm || {};
    if (!cab.remito_id) return;
    if (!puedeEscribir()) {
      window.alert('Tu usuario es de solo lectura.');
      return;
    }
    const texto = nuevoEstado === 'COBRADO'
      ? 'Marcar este remito como cobrado?'
      : 'Marcar este remito como pagado?';
    if (!window.confirm(texto)) return;
    try {
      const detalle = await api('remito.estado', {
        remito_id: cab.remito_id,
        estado: nuevoEstado
      });
      cerrarFormularioRemito();
      cargarRemitos();
      refrescarEconomiaSiVisible_();
      if (detalle && detalle.remito) {
        const pago = detalle.pago || {
          movimiento_id: detalle.remito.movimiento_id || '',
          fecha: fechaISO(new Date()),
          medio_pago: '',
          importe: Number(detalle.remito.total) || 0,
          descripcion: 'Cierre de remito'
        };
        abrirReciboRemitoPagoPdf_(detalle, pago);
      }
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
      else $('remito-form-mensaje').textContent = error.message;
    }
  }

  async function anularRemitoFormulario() {
    const cab = estado.remitoForm || {};
    if (!cab.remito_id) return;
    if (!esPropietario_()) {
      window.alert('Solo el propietario puede anular remitos.');
      return;
    }
    const motivo = window.prompt('Motivo de anulacion (opcional):', '');
    if (motivo === null) return;
    try {
      await api('remito.anular', { remito_id: cab.remito_id, motivo: motivo });
      cerrarFormularioRemito();
      cargarRemitos();
      refrescarEconomiaSiVisible_();
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
      else $('remito-form-mensaje').textContent = error.message;
    }
  }

  async function prepararRemitoPdfFormulario() {
    const cab = estado.remitoForm || {};
    if (!cab.remito_id) return;
    try {
      const datos = await api('remito.obtener', { remito_id: cab.remito_id });
      abrirRemitoPdf_(datos);
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
      else window.alert(error.message);
    }
  }

  function abrirRemitoPdf_(datos) {
    if (!datos || !datos.remito) return;
    const remito = datos.remito;
    const items = (datos.items || []).filter(function (item) {
      return String(item.estado || 'ACTIVO').toUpperCase() !== 'ANULADO';
    });
    const documento = $('presupuesto-pdf-documento');
    documento.innerHTML = '';
    const titulo = remito.tipo === 'RECEPCION_PROVEEDOR'
      ? 'REMITO DE RECEPCION'
      : 'REMITO DE ENTREGA';
    documento.setAttribute('data-nombre', titulo + ' ' + (remito.remito_id || '') +
      ' - ' + (remito.entidad_nombre || 'ZULOX'));

    const cabecera = crearElementoPdf_('div', 'pdf-cabecera');
    const marca = crearMarcaPdf_();
    const numero = crearElementoPdf_('div', 'pdf-numero');
    numero.appendChild(crearElementoPdf_('span', null, titulo));
    numero.appendChild(crearElementoPdf_('strong', null, remito.remito_id || ''));
    numero.appendChild(crearElementoPdf_('small', null,
      remito.fecha ? 'Fecha: ' + fechaCorta(remito.fecha) : ''));
    cabecera.appendChild(marca);
    cabecera.appendChild(numero);
    documento.appendChild(cabecera);

    const destinatario = crearElementoPdf_('div', 'pdf-destinatario');
    destinatario.appendChild(crearElementoPdf_('span', null,
      remito.tipo === 'RECEPCION_PROVEEDOR' ? 'Recibido de' : 'Entregado a'));
    destinatario.appendChild(crearElementoPdf_('h1', null, remito.entidad_nombre || 'Sin entidad'));
    const contacto = [];
    if (remito.contacto) contacto.push('Contacto: ' + remito.contacto);
    if (remito.direccion) contacto.push(remito.direccion);
    if (contacto.length) destinatario.appendChild(crearElementoPdf_('p', null, contacto.join(' - ')));
    documento.appendChild(destinatario);

    const datosRemito = crearElementoPdf_('div', 'pdf-datos');
    agregarDatoPdf_(datosRemito, 'Tipo', remitoTipoLegible_(remito.tipo));
    agregarDatoPdf_(datosRemito, 'Estado', estadoRemitoLegible_(remito.estado));
    agregarDatoPdf_(datosRemito, 'Fecha', fechaCorta(remito.fecha));
    agregarDatoPdf_(datosRemito, 'Direccion', remito.direccion);
    agregarDatoPdf_(datosRemito, 'Contacto', remito.contacto);
    documento.appendChild(datosRemito);

    const seccion = crearElementoPdf_('section', 'pdf-seccion');
    seccion.appendChild(crearElementoPdf_('h2', null, 'Detalle del remito'));
    const envoltura = crearElementoPdf_('div', 'pdf-tabla-envoltura');
    const tabla = crearElementoPdf_('table', 'pdf-tabla');
    const thead = document.createElement('thead');
    const filaCabecera = document.createElement('tr');
    ['Descripcion', 'Cant.', 'Unidad', 'Precio unit.', 'Subtotal'].forEach(function (texto, indice) {
      filaCabecera.appendChild(crearElementoPdf_('th', indice ? 'num' : null, texto));
    });
    thead.appendChild(filaCabecera);
    tabla.appendChild(thead);
    const tbody = document.createElement('tbody');
    items.forEach(function (item) {
      const fila = document.createElement('tr');
      fila.appendChild(crearElementoPdf_('td', null, item.descripcion || ''));
      fila.appendChild(crearElementoPdf_('td', 'num', cantidadItem_(item.cantidad)));
      fila.appendChild(crearElementoPdf_('td', 'num', item.unidad || ''));
      fila.appendChild(crearElementoPdf_('td', 'num', monedaPresupuesto_(item.precio_unitario)));
      fila.appendChild(crearElementoPdf_('td', 'num', monedaPresupuesto_(item.subtotal)));
      tbody.appendChild(fila);
    });
    tabla.appendChild(tbody);
    envoltura.appendChild(tabla);
    seccion.appendChild(envoltura);
    const total = crearElementoPdf_('div', 'pdf-total');
    total.appendChild(crearElementoPdf_('span', null, 'Total'));
    total.appendChild(crearElementoPdf_('strong', null, monedaPresupuesto_(remito.total)));
    seccion.appendChild(total);
    documento.appendChild(seccion);

    if (remito.observaciones) {
      const observaciones = crearElementoPdf_('section', 'pdf-seccion');
      observaciones.appendChild(crearElementoPdf_('h2', null, 'Observaciones'));
      observaciones.appendChild(crearElementoPdf_('p', 'pdf-observaciones', remito.observaciones));
      documento.appendChild(observaciones);
    }

    const firmas = crearElementoPdf_('div', 'pdf-firmas');
    ['Entrega', 'Recibe'].forEach(function (etiqueta) {
      const firma = crearElementoPdf_('div', 'pdf-firma');
      firma.appendChild(crearElementoPdf_('span', null, 'Firma'));
      firma.appendChild(crearElementoPdf_('small', null, etiqueta));
      firmas.appendChild(firma);
    });
    documento.appendChild(firmas);

    documento.appendChild(crearElementoPdf_('p', 'pdf-nota',
      'Remito interno. No reemplaza factura. Valores expresados en pesos argentinos.'));

    documento.appendChild(crearPiePdf_(remito.remito_id || 'Remito'));

    prepararPdfBarra_('Remito', 'Toca "Imprimir / Guardar PDF" para guardar o imprimir.');
    const overlay = $('presupuesto-pdf');
    overlay.classList.remove('oculto');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('pdf-abierto');
    $('btn-presupuesto-pdf-imprimir').focus();
  }

  function abrirElaboracion(filtro) {
    if (filtro !== undefined) {
      estado.elaboracionEstado = String(filtro || 'TODOS').toUpperCase();
    }
    estado.elaboracionItems = [];
    $('buscar-elaboracion').value = '';
    actualizarFiltrosElaboracion_();
    irA('elaboracion');
    cargarElaboracion();
  }

  function actualizarFiltrosElaboracion_() {
    document.querySelectorAll('[data-elaboracion-estado]').forEach(function (boton) {
      boton.classList.toggle('activo',
        (boton.getAttribute('data-elaboracion-estado') || 'TODOS') === estado.elaboracionEstado);
    });
  }

  async function cargarElaboracion() {
    if (estado.elaboracionCargando) return;
    estado.elaboracionCargando = true;
    const datos = { texto: $('buscar-elaboracion').value.trim() };
    if (estado.elaboracionEstado !== 'TODOS') datos.estado = estado.elaboracionEstado;
    $('elaboracion-mensaje').textContent = 'Cargando...';
    $('elaboracion-mensaje').classList.remove('ok');
    $('elaboracion-lista').innerHTML = '';
    try {
      const items = await api('elaboracion.buscar', datos);
      estado.elaboracionItems = items || [];
      renderizarElaboracion_(estado.elaboracionItems);
    } catch (error) {
      $('elaboracion-mensaje').textContent = error.message;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
    } finally {
      estado.elaboracionCargando = false;
    }
  }

  function estadoElaboracionLegible_(valor) {
    const nombres = { CALCULADO: 'Calculado', APLICADO: 'Aplicado', ANULADO: 'Anulado' };
    const clave = String(valor || '').toUpperCase();
    return nombres[clave] || clave;
  }

  function estadoElaboracionClase_(valor) {
    const clave = String(valor || '').toLowerCase();
    if (clave === 'aplicado') return 'presupuesto-estado-aceptado';
    if (clave === 'anulado') return 'presupuesto-estado-anulado';
    return 'presupuesto-estado-pendiente';
  }

  function renderizarElaboracion_(items) {
    const lista = $('elaboracion-lista');
    lista.innerHTML = '';
    if (!items.length) {
      const vacio = document.createElement('p');
      vacio.className = 'agenda-vacio';
      vacio.textContent = 'No hay calculos de elaboracion con ese filtro.';
      lista.appendChild(vacio);
      $('elaboracion-mensaje').textContent = '';
      return;
    }
    $('elaboracion-mensaje').textContent = items.length +
      (items.length === 1 ? ' calculo.' : ' calculos.');
    items.forEach(function (costo) {
      const tarjeta = document.createElement('button');
      tarjeta.type = 'button';
      tarjeta.className = 'presupuesto-item';
      const superior = document.createElement('div');
      superior.className = 'presupuesto-item-superior';
      const id = document.createElement('strong');
      id.textContent = costo.elaboracion_id || 'Calculo';
      const estado = document.createElement('span');
      estado.className = 'presupuesto-estado ' + estadoElaboracionClase_(costo.estado);
      estado.textContent = estadoElaboracionLegible_(costo.estado);
      superior.appendChild(id);
      superior.appendChild(estado);

      const producto = document.createElement('span');
      producto.className = 'presupuesto-cliente';
      producto.textContent = costo.nombre_producto || 'Sin producto';
      const meta = document.createElement('span');
      meta.className = 'presupuesto-meta';
      meta.textContent = [
        fechaCorta(costo.fecha),
        cantidadItem_(costo.cantidad_producida) + ' ' + (costo.unidad_producto || 'UN'),
        'Costo unit. ' + monedaPresupuesto_(costo.costo_unitario)
      ].join(' - ');
      const total = document.createElement('span');
      total.className = 'presupuesto-total';
      total.textContent = monedaPresupuesto_(costo.costo_total);
      tarjeta.appendChild(superior);
      tarjeta.appendChild(producto);
      tarjeta.appendChild(meta);
      tarjeta.appendChild(total);
      tarjeta.addEventListener('click', function () { abrirFormularioElaboracion(costo); });
      lista.appendChild(tarjeta);
    });
  }

  async function abrirFormularioElaboracion(costo) {
    let detalle = null;
    try {
      if (costo && costo.elaboracion_id) {
        detalle = await api('elaboracion.obtener', { elaboracion_id: costo.elaboracion_id });
      }
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
      else window.alert(error.message);
      return;
    }
    const cab = detalle ? detalle.costo : null;
    const edicion = !!(cab && cab.elaboracion_id);
    const estadoCab = String(cab ? cab.estado : 'CALCULADO').toUpperCase();
    const aplicado = !!cab && estadoCab === 'APLICADO';
    const calculado = !cab || estadoCab === 'CALCULADO';
    const editable = (calculado || aplicado) && puedeEscribir();
    if (!edicion && !puedeEscribir()) {
      window.alert('Tu usuario es de solo lectura.');
      return;
    }
    await cargarArticulosFormulario_();
    estado.elaboracionForm = cab ? Object.assign({}, cab) : {
      estado: 'CALCULADO',
      fecha: fechaISO(new Date())
    };
    estado.elaboracionItemsNuevos = detalle
      ? (detalle.items || []).filter(function (item) {
        return String(item.estado || 'ACTIVO').toUpperCase() !== 'ANULADO';
      })
      : [];
    estado.elaboracionIdempotencia = edicion ? '' : nuevaClave();
    estado.elaboracionGuardando = false;

    $('elaboracion-form-titulo').textContent = edicion
      ? 'Calculo ' + cab.elaboracion_id
      : 'Nuevo calculo';
    $('elaboracion-form-contexto').textContent = edicion
      ? estadoElaboracionLegible_(cab.estado) +
        (cab.fecha_aplicacion ? ' - Aplicado ' + fechaHoraCorta(cab.fecha_aplicacion) : '') +
        (aplicado ? '. Al guardar se actualizara el costo del articulo.' : '')
      : 'Calcula y luego aplica el costo al articulo.';
    $('elaboracion-form-mensaje').textContent = '';
    poblarSelectArticulos_($('elaboracion-articulo'), cab ? cab.material_id : '',
      'Crear producto nuevo al aplicar');
    $('elaboracion-nombre').value = cab ? (cab.nombre_producto || '') : '';
    $('elaboracion-unidad').value = cab ? (cab.unidad_producto || 'UN') : 'UN';
    $('elaboracion-cantidad').value = cab ? cab.cantidad_producida : 1;
    $('elaboracion-fecha').value = cab ? cab.fecha : fechaISO(new Date());
    $('elaboracion-observaciones').value = cab ? (cab.observaciones || '') : '';
    const bloqueado = !editable;
    bloquearCamposFormulario_($('form-elaboracion'), bloqueado);
    $('elaboracion-articulo').disabled = bloqueado || aplicado;
    $('elaboracion-nombre').readOnly = bloqueado || !!(cab && cab.material_id) || aplicado;
    $('elaboracion-unidad').disabled = bloqueado || !!(cab && cab.material_id) || aplicado;
    $('btn-elaboracion-guardar').classList.toggle('oculto', !editable);
    $('btn-elaboracion-agregar-item').classList.toggle('oculto', !editable);
    $('btn-elaboracion-aplicar').classList.toggle('oculto', !edicion || !calculado || !puedeEscribir());
    $('btn-elaboracion-anular').classList.toggle('oculto',
      !edicion || !calculado || !esPropietario_());
    renderizarItemsElaboracionFormulario();
    mostrarDialogo_('dialogo-elaboracion');
  }

  function completarProductoElaboracion_() {
    const articulo = articuloFormularioPorId_($('elaboracion-articulo').value);
    if (!articulo) {
      $('elaboracion-nombre').readOnly = false;
      $('elaboracion-unidad').disabled = false;
      if (!$('elaboracion-nombre').value) $('elaboracion-nombre').value = '';
      return;
    }
    $('elaboracion-nombre').value = articulo.descripcion || '';
    $('elaboracion-unidad').value = articulo.unidad || 'UN';
    $('elaboracion-nombre').readOnly = true;
    $('elaboracion-unidad').disabled = true;
  }

  function elaboracionEsEditable_() {
    const cab = estado.elaboracionForm || {};
    if (!puedeEscribir()) return false;
    if (!cab.elaboracion_id) return true;
    const estadoCab = String(cab.estado || 'CALCULADO').toUpperCase();
    return estadoCab === 'CALCULADO' || estadoCab === 'APLICADO';
  }

  function renderizarItemsElaboracionFormulario() {
    const lista = $('elaboracion-items-lista');
    lista.innerHTML = '';
    const editable = elaboracionEsEditable_();
    if (!estado.elaboracionItemsNuevos.length) {
      const vacio = document.createElement('p');
      vacio.className = 'ayuda';
      vacio.textContent = 'Agrega materiales, mano de obra y costos indirectos.';
      lista.appendChild(vacio);
    }
    estado.elaboracionItemsNuevos.forEach(function (item, indice) {
      const fila = document.createElement('div');
      fila.className = 'item-presupuesto';
      const texto = document.createElement('div');
      texto.className = 'item-presupuesto-texto';
      const descripcion = document.createElement('strong');
      descripcion.textContent = (item.tipo_legible || item.tipo) + ': ' +
        (item.descripcion || 'Costo');
      const detalle = document.createElement('span');
      detalle.textContent = cantidadItem_(item.cantidad) + ' ' + (item.unidad || 'UN') +
        ' x ' + monedaPresupuesto_(item.costo_unitario);
      texto.appendChild(descripcion);
      texto.appendChild(detalle);
      const subtotal = document.createElement('strong');
      subtotal.className = 'item-presupuesto-subtotal';
      subtotal.textContent = monedaPresupuesto_(item.subtotal);
      fila.appendChild(texto);
      fila.appendChild(subtotal);
      if (editable) {
        const acciones = document.createElement('div');
        acciones.className = 'item-presupuesto-acciones';
        const editar = document.createElement('button');
        editar.type = 'button';
        editar.className = 'btn-texto';
        editar.textContent = 'Editar';
        editar.addEventListener('click', function () { abrirFormularioElaboracionItem(item, indice); });
        const quitar = document.createElement('button');
        quitar.type = 'button';
        quitar.className = 'btn-texto';
        quitar.textContent = 'Quitar';
        quitar.addEventListener('click', function () {
          estado.elaboracionItemsNuevos.splice(indice, 1);
          renderizarItemsElaboracionFormulario();
        });
        acciones.appendChild(editar);
        acciones.appendChild(quitar);
        fila.appendChild(acciones);
      }
      lista.appendChild(fila);
    });
    const total = estado.elaboracionItemsNuevos.reduce(function (suma, item) {
      return suma + (Number(item.subtotal) || 0);
    }, 0);
    const cantidad = Number($('elaboracion-cantidad').value) || 0;
    $('elaboracion-items-total').textContent = 'Total: ' + monedaPresupuesto_(total);
    $('elaboracion-costo-unitario').textContent = 'Costo por unidad: ' +
      monedaPresupuesto_(cantidad > 0 ? total / cantidad : 0);
  }

  async function abrirFormularioElaboracionItem(item, indice) {
    await cargarArticulosFormulario_();
    estado.elaboracionItemEditando = (indice === undefined || indice === null) ? null : indice;
    const edicion = estado.elaboracionItemEditando !== null;
    $('elaboracion-item-titulo').textContent = edicion ? 'Editar costo' : 'Agregar costo';
    $('elaboracion-item-tipo').value = item ? item.tipo : 'MATERIAL';
    poblarSelectArticulos_($('elaboracion-item-articulo'), item ? item.material_id : '',
      'Sin articulo vinculado');
    $('elaboracion-item-descripcion').value = item ? (item.descripcion || '') : '';
    $('elaboracion-item-cantidad').value = item ? item.cantidad : 1;
    $('elaboracion-item-unidad').value = item ? (item.unidad || 'UN') : 'UN';
    $('elaboracion-item-costo').value = item ? item.costo_unitario : 0;
    $('elaboracion-item-mensaje').textContent = '';
    actualizarTipoItemElaboracion_();
    actualizarSubtotalElaboracionItem();
    mostrarDialogo_('dialogo-elaboracion-item');
  }

  function actualizarTipoItemElaboracion_() {
    const tipo = $('elaboracion-item-tipo').value;
    const material = tipo === 'MATERIAL';
    $('elaboracion-item-articulo').disabled = !material;
    if (!material) {
      $('elaboracion-item-articulo').value = '';
      if (tipo === 'MANO_DE_OBRA') $('elaboracion-item-unidad').value = 'HORA';
      if (tipo === 'COSTO_INDIRECTO') $('elaboracion-item-unidad').value = 'GLOBAL';
    }
  }

  function completarArticuloItemElaboracion_() {
    const articulo = articuloFormularioPorId_($('elaboracion-item-articulo').value);
    if (!articulo) return;
    $('elaboracion-item-descripcion').value = articulo.descripcion || '';
    $('elaboracion-item-unidad').value = articulo.unidad || 'UN';
    if (!(Number($('elaboracion-item-costo').value) > 0)) {
      $('elaboracion-item-costo').value = articulo.precio_ultimo || 0;
    }
    actualizarSubtotalElaboracionItem();
  }

  function actualizarSubtotalElaboracionItem() {
    const cantidad = Number($('elaboracion-item-cantidad').value) || 0;
    const costo = Number($('elaboracion-item-costo').value) || 0;
    $('elaboracion-item-subtotal').textContent = 'Subtotal: ' + monedaPresupuesto_(cantidad * costo);
  }

  function tipoElaboracionLegible_(tipo) {
    const nombres = {
      MATERIAL: 'Material',
      MANO_DE_OBRA: 'Mano de obra',
      COSTO_INDIRECTO: 'Costo indirecto'
    };
    return nombres[String(tipo || '').toUpperCase()] || String(tipo || '');
  }

  function guardarItemElaboracion(evento) {
    evento.preventDefault();
    const tipo = $('elaboracion-item-tipo').value;
    const articulo = tipo === 'MATERIAL'
      ? articuloFormularioPorId_($('elaboracion-item-articulo').value)
      : null;
    const descripcion = $('elaboracion-item-descripcion').value.trim() ||
      (articulo ? articulo.descripcion : '');
    const cantidad = Number($('elaboracion-item-cantidad').value) || 0;
    const costo = Number($('elaboracion-item-costo').value) || 0;
    if (!descripcion) {
      $('elaboracion-item-mensaje').textContent = 'Falta la descripcion.';
      return;
    }
    if (!(cantidad > 0)) {
      $('elaboracion-item-mensaje').textContent = 'La cantidad debe ser mayor a cero.';
      return;
    }
    if (costo < 0) {
      $('elaboracion-item-mensaje').textContent = 'El costo no es valido.';
      return;
    }
    const item = {
      detalle_id: estado.elaboracionItemEditando !== null
        ? (estado.elaboracionItemsNuevos[estado.elaboracionItemEditando] || {}).detalle_id || ''
        : '',
      tipo: tipo,
      material_id: articulo ? articulo.material_id : '',
      descripcion: descripcion,
      cantidad: cantidad,
      unidad: articulo ? articulo.unidad : ($('elaboracion-item-unidad').value || 'UN'),
      costo_unitario: costo,
      subtotal: cantidad * costo,
      tipo_legible: tipoElaboracionLegible_(tipo)
    };
    if (estado.elaboracionItemEditando !== null) {
      estado.elaboracionItemsNuevos[estado.elaboracionItemEditando] = item;
    } else {
      estado.elaboracionItemsNuevos.push(item);
    }
    ocultarDialogo_('dialogo-elaboracion-item');
    renderizarItemsElaboracionFormulario();
  }

  async function guardarElaboracion(evento) {
    evento.preventDefault();
    if (!elaboracionEsEditable_() || estado.elaboracionGuardando) return;
    const cab = estado.elaboracionForm || {};
    const nombre = $('elaboracion-nombre').value.trim();
    const cantidad = Number($('elaboracion-cantidad').value) || 0;
    if (!nombre) {
      $('elaboracion-form-mensaje').textContent = 'Falta el nombre del producto.';
      return;
    }
    if (!(cantidad > 0)) {
      $('elaboracion-form-mensaje').textContent = 'La cantidad producida debe ser mayor a cero.';
      return;
    }
    if (!estado.elaboracionItemsNuevos.length) {
      $('elaboracion-form-mensaje').textContent = 'Agrega al menos un costo.';
      return;
    }
    const payload = {
      costo: {
        elaboracion_id: cab.elaboracion_id || '',
        material_id: $('elaboracion-articulo').value || '',
        nombre_producto: nombre,
        unidad_producto: $('elaboracion-unidad').value || 'UN',
        cantidad_producida: cantidad,
        fecha: $('elaboracion-fecha').value,
        observaciones: $('elaboracion-observaciones').value.trim()
      },
      items: estado.elaboracionItemsNuevos.map(function (item) {
        return {
          detalle_id: item.detalle_id || '',
          tipo: item.tipo,
          material_id: item.material_id || '',
          descripcion: item.descripcion,
          cantidad: item.cantidad,
          unidad: item.unidad,
          costo_unitario: item.costo_unitario
        };
      })
    };
    if (!cab.elaboracion_id) payload.idempotencia = estado.elaboracionIdempotencia;
    const eraAplicado = String(cab.estado || '').toUpperCase() === 'APLICADO';
    estado.elaboracionGuardando = true;
    $('btn-elaboracion-guardar').disabled = true;
    $('elaboracion-form-mensaje').textContent = 'Guardando...';
    try {
      await api(cab.elaboracion_id ? 'elaboracion.actualizar' : 'elaboracion.crear', payload);
      if (eraAplicado) estado.articulosFormularioCargados = false;
      cerrarFormularioElaboracion();
      cargarElaboracion();
    } catch (error) {
      $('elaboracion-form-mensaje').textContent = error.message;
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
    } finally {
      estado.elaboracionGuardando = false;
      $('btn-elaboracion-guardar').disabled = false;
    }
  }

  function cerrarFormularioElaboracion() {
    ocultarDialogo_('dialogo-elaboracion');
    estado.elaboracionForm = null;
    estado.elaboracionItemsNuevos = [];
    estado.elaboracionItemEditando = null;
    estado.elaboracionGuardando = false;
  }

  async function aplicarElaboracionFormulario() {
    const cab = estado.elaboracionForm || {};
    if (!cab.elaboracion_id) return;
    if (!puedeEscribir()) {
      window.alert('Tu usuario es de solo lectura.');
      return;
    }
    if (!window.confirm('Aplicar este costo al articulo del producto?')) return;
    try {
      const respuesta = await api('elaboracion.aplicar', { elaboracion_id: cab.elaboracion_id });
      estado.articulosFormularioCargados = false;
      window.alert('Costo aplicado. Articulo: ' +
        (respuesta.costo.material_id || '') + ' - ' +
        (respuesta.costo.nombre_producto || '') + '.');
      cerrarFormularioElaboracion();
      cargarElaboracion();
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
      else $('elaboracion-form-mensaje').textContent = error.message;
    }
  }

  async function anularElaboracionFormulario() {
    const cab = estado.elaboracionForm || {};
    if (!cab.elaboracion_id) return;
    if (!esPropietario_()) {
      window.alert('Solo el propietario puede anular calculos.');
      return;
    }
    const motivo = window.prompt('Motivo de anulacion (opcional):', '');
    if (motivo === null) return;
    try {
      await api('elaboracion.anular', { elaboracion_id: cab.elaboracion_id, motivo: motivo });
      cerrarFormularioElaboracion();
      cargarElaboracion();
    } catch (error) {
      if (error.codigo === 'SESION_INVALIDA' || error.codigo === 'SESION_VENCIDA') manejarError(error);
      else $('elaboracion-form-mensaje').textContent = error.message;
    }
  }

  function renderizarRemitosEconomia_(remitos) {
    const totalesNodo = $('economia-remitos-totales');
    const lista = $('economia-remitos');
    if (!totalesNodo || !lista) return;
    totalesNodo.innerHTML = '';
    lista.innerHTML = '';
    const totales = (remitos && remitos.totales) || {};
    [
      ['Entregado', totales.entregado, ''],
      ['Cobrado remitos', totales.cobrado, 'ok'],
      ['Pend. cobro remitos', totales.pendiente_cobro, ''],
      ['Recibido', totales.recibido, ''],
      ['Pagado remitos', totales.pagado, 'ok'],
      ['Pend. pago remitos', totales.pendiente_pago, '']
    ].forEach(function (definicion) {
      const tarjeta = document.createElement('div');
      tarjeta.className = 'economia-total ' + (definicion[2] || '');
      const etiqueta = document.createElement('span');
      etiqueta.textContent = definicion[0];
      const valor = document.createElement('strong');
      valor.textContent = monedaPresupuesto_(definicion[1]);
      tarjeta.appendChild(etiqueta);
      tarjeta.appendChild(valor);
      totalesNodo.appendChild(tarjeta);
    });

    const items = (remitos && remitos.remitos) || [];
    if (!items.length) {
      lista.appendChild(textoVacioEconomia_('No hay remitos en el periodo.'));
      return;
    }
    items.forEach(function (remito) {
      const tarjeta = document.createElement('article');
      tarjeta.className = 'economia-item';
      const titulo = document.createElement('strong');
      titulo.textContent = (remito.remito_id || '') + ' - ' +
        (remito.entidad_nombre || 'Sin entidad');
      const meta = document.createElement('span');
      meta.className = 'economia-meta';
      meta.textContent = remitoTipoLegible_(remito.tipo) + ' - ' +
        estadoRemitoLegible_(remito.estado) +
        (remito.pago_parcial ? ' - Parcial' : '') +
        ' - ' + fechaCorta(remito.fecha) +
        ' - Pagado ' + monedaPresupuesto_(remito.pagado) +
        ' - Saldo ' + monedaPresupuesto_(remito.saldo);
      const total = document.createElement('strong');
      total.className = 'economia-saldo';
      total.textContent = 'Total ' + monedaPresupuesto_(remito.total);

      const acciones = document.createElement('div');
      acciones.className = 'economia-acciones';
      if (puedeEscribir() && Number(remito.saldo) > 0) {
        const pagar = document.createElement('button');
        pagar.type = 'button';
        pagar.className = 'btn-secundario';
        pagar.textContent = remito.tipo === 'RECEPCION_PROVEEDOR'
          ? 'Pagar saldo'
          : 'Cobrar saldo';
        pagar.addEventListener('click', function (evento) {
          evento.stopPropagation();
          prepararPagoRemitoEconomia_(remito);
        });
        acciones.appendChild(pagar);
      }

      tarjeta.appendChild(titulo);
      tarjeta.appendChild(meta);
      tarjeta.appendChild(total);
      if (acciones.children.length) tarjeta.appendChild(acciones);
      tarjeta.addEventListener('click', function () { abrirFormularioRemito(remito); });
      lista.appendChild(tarjeta);
    });
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})();
