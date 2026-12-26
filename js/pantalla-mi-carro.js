// «Mi carro» (M1, 2-dic-2026): registrarlo a mano, sus fechas, su color y su nombre en 3D, y «Su
// estado» con el calendario y la copia. Lo que se decide (qué vence, qué se guarda, qué dice la
// portada) está en mi-carro.js y se prueba en Node; aquí solo se pinta y se pregunta.
//
// Lo que no hace, a propósito (PLAN.md, «M1, el diseño»): no escanea la tarjeta de propiedad (la
// librería se baja con el sí de Joan, y falta probar con una tarjeta de verdad); no calcula la
// tecnomecánica (la norma se lee de dos maneras); no consulta el RUNT (lo abre la persona).
//
// Un carro nuevo pasa por tres vistas (los datos, las fechas, el color) y se guarda al final: un
// carro a medias no sale en la portada. Cambiar algo después abre solo esa vista y guarda ahí.
import { abiertaDesdeInicio, esAndroid, esIOS } from './instalacion.js';
import { armarIcs, enlacesDeGoogle, eventosDelCarro, notaDelCalendario } from './calendario-ics.js';
import {
  COLORES,
  COLOR_POR_DEFECTO,
  CONSULTA_DEL_RUNT,
  DOCUMENTOS,
  NO_ES_COPIA,
  REGLA_DE_LA_TECNO,
  RESPUESTAS,
  carroLimpio,
  colorLimpio,
  deRespaldo,
  descripcionDelCarro,
  esFecha,
  estadoDelCarro,
  fechaCorta,
  hoyEnColombia,
  kilometrajeConocido,
  kmDeTexto,
  miles,
  nombreDelArchivo,
  notaDelTresD,
  paraRespaldo,
  placaParaMostrar,
  revisarPlaca,
  tituloDelCarro,
} from './mi-carro.js';
import { CARROCERIAS, normalizarCarroceria } from './carrocerias.js';
import { detalle } from './reporte-en-curso.js';

const SUGERENCIAS = 6;
const ESPERA_AL_ESCRIBIR_MS = 150;
// Armar el carro cuesta medio segundo: si la persona toca tres colores seguidos, se arma el último.
const ESPERA_DEL_COLOR_MS = 120;
const VISTAS = ['cargando', 'safari', 'datos', 'fechas', 'color', 'estado'];
const DE_TRES = { datos: '1 de 3', fechas: '2 de 3', color: '3 de 3' };
// El punto y el número de cada renglón toman el color de cómo está la fecha.
const CLASES = { vencido: 'mc-mal', pronto: 'mc-pronto', 'al-dia': 'mc-bien' };

function el(etiqueta, clase = '', texto = null) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto !== null) e.textContent = texto;
  return e;
}

// Deja que el navegador pinte («Armando tu carro…») antes de un trabajo que traba la página.
const unCuadro = () => new Promise((resolver) => requestAnimationFrame(() => setTimeout(resolver, 0)));

export const altDeLaFoto = (carro, { empolvado = false } = {}) => `${tituloDelCarro(carro)} en 3D${empolvado ? ', empolvado: algo venció' : ''}`;

// La foto del carro en un <img>. Cada URL de un Blob lo retiene en memoria hasta que se suelta: se
// crea una por foto y se suelta la anterior. `sinFoto`: lo que se ve mientras no hay foto (el carro
// se guardó sin 3D, o se está rehaciendo).
export function fotoEnPantalla(img, sinFoto, urls = globalThis.URL) {
  let blob = null;
  let url = null;
  return {
    poner(nueva, { polvo = false, alt = '' } = {}) {
      if (nueva !== blob) {
        if (url) urls.revokeObjectURL(url);
        blob = nueva || null;
        url = blob ? urls.createObjectURL(blob) : null;
        if (url) img.src = url;
        else img.removeAttribute('src');
      }
      img.hidden = !url;
      // `sinFoto` es un <svg>, y un SVG no tiene la propiedad `hidden`: asignarla no hace nada y el
      // dibujo salía junto a la foto (recorrido del 2-dic). El atributo sí vale en los dos.
      sinFoto?.toggleAttribute('hidden', !!url);
      img.classList.toggle('polvo', !!polvo);
      img.alt = alt;
    },
  };
}

// Entregar un archivo hecho aquí (la copia, el calendario). `compartir`: por la hoja del teléfono
// (Guardar en Archivos, WhatsApp, Drive) donde se pueda; si no, se baja. Android no comparte
// archivos .json desde una página: ahí se baja.
export async function entregarArchivo(archivo, { ventana = globalThis, compartir = false } = {}) {
  const nav = ventana.navigator;
  if (compartir && nav?.canShare?.({ files: [archivo] })) {
    try {
      await nav.share({ files: [archivo] });
      return 'compartido';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelado';
      // Otro error (el gesto se venció, el sistema no quiso): se baja.
    }
  }
  const url = ventana.URL.createObjectURL(archivo);
  const enlace = ventana.document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.name;
  enlace.hidden = true;
  ventana.document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => ventana.URL.revokeObjectURL(url), 60000);
  return 'bajado';
}

const anoMaximo = () => Number(hoyEnColombia().slice(0, 4)) + 1;

// El modelo escrito: null si no se escribió, false si no es un año que pueda tener un carro.
function modeloEscrito(texto) {
  const t = String(texto || '').trim();
  if (!t) return null;
  const n = Number(t);
  return /^\d{4}$/.test(t) && n >= 1950 && n <= anoMaximo() ? n : false;
}

export function iniciarPantallaMiCarro(raiz, { miCarro, ventana = globalThis }) {
  const $ = (selector) => raiz.querySelector(selector);
  const paso = raiz.ownerDocument.querySelector('#paso');
  const estado = {
    activa: false,
    vista: 'cargando',
    // 'nuevo': las tres vistas seguidas, y se guarda al final. 'cambiar': una vista, y se guarda ahí.
    modo: 'nuevo',
    borrador: null,
    // La carrocería como la trae el catálogo, antes de reducirla a las cuatro que se dibujan: una van
    // se dibuja como camioneta, y la nota del 3D lo tiene que decir (mi-carro.js, notaDelTresD).
    carroceriaDelCatalogo: null,
    safariVisto: false,
    avisoDePlacaVisto: null,
    visor: null,
    abriendoVisor: null,
    sinTresD: false,
    turnoVisor: 0,
    turnoBusqueda: 0,
    esperaBusqueda: 0,
    esperaColor: 0,
    guardando: false,
    rehaciendoFoto: false,
    copiaPorAbrir: null,
  };
  const foto = fotoEnPantalla($('#mc-foto'), $('#mc-sin-foto'));
  $('#mc-runt').href = CONSULTA_DEL_RUNT;

  function aviso(id, texto) {
    const p = $('#' + id);
    p.textContent = texto || '';
    p.hidden = !texto;
  }

  function mostrarVista(nombre) {
    estado.vista = nombre;
    for (const vista of VISTAS) $('#mc-' + vista).hidden = vista !== nombre;
    paso.textContent = estado.modo === 'nuevo' && DE_TRES[nombre] ? `Mi carro · ${DE_TRES[nombre]}` : 'Mi carro';
    if (nombre === 'color') ponerCarroEnElVisor({ girarALaPose: true });
    else estado.visor?.pausar();
    ventana.scrollTo?.(0, 0);
  }

  // --- Empezar o cambiar ------------------------------------------------------------------------

  function empezarNuevo() {
    estado.modo = 'nuevo';
    estado.borrador = { placa: '', linea: null, modelo: null, nombre: '', color: COLOR_POR_DEFECTO, fechas: {} };
    estado.carroceriaDelCatalogo = null;
    abrirDatos();
  }

  function cambiar(vista) {
    const carro = miCarro.actual();
    if (!carro) return empezarNuevo();
    const { imagen, ...datos } = carro;
    estado.modo = 'cambiar';
    // Una copia: lo que se toque y se cancele no le cambia nada al carro guardado.
    estado.borrador = JSON.parse(JSON.stringify(datos));
    if (vista === 'datos') abrirDatos();
    else if (vista === 'fechas') abrirFechas();
    else abrirColor();
  }

  function cancelar() {
    estado.borrador = null;
    estado.modo = 'nuevo';
    mostrarEstado();
  }

  // Guarda el carro y muestra «Su estado». `imagen`: la foto del 3D (null: se rehace al mostrarlo).
  async function guardar(datos, { imagen = null, error = 'mc-error' } = {}) {
    let carro;
    try {
      carro = carroLimpio(datos);
    } catch (e) {
      aviso(error, e.message);
      return false;
    }
    carro.imagen = imagen;
    estado.guardando = true;
    try {
      await miCarro.guardar(carro);
    } catch (e) {
      aviso(error, `No se pudo guardar tu carro en este teléfono (${detalle(e)}).`);
      return false;
    } finally {
      estado.guardando = false;
    }
    estado.borrador = null;
    estado.modo = 'nuevo';
    if (estado.activa) mostrarEstado();
    return true;
  }

  // --- Los datos: la placa, la línea y el modelo ----------------------------------------------------

  function abrirDatos() {
    const b = estado.borrador;
    $('#mc-placa').value = b.placa ? placaParaMostrar(b.placa) : '';
    $('#mc-modelo').value = b.modelo ? String(b.modelo) : '';
    $('#mc-linea-buscar').value = '';
    $('#mc-linea-sugerencias').replaceChildren();
    aviso('mc-placa-aviso', '');
    aviso('mc-datos-error', '');
    estado.avisoDePlacaVisto = null;
    pintarLinea();
    const nuevo = estado.modo === 'nuevo';
    $('#mc-datos-seguir').textContent = nuevo ? 'Siguiente: las fechas' : 'Guardar';
    $('#mc-datos-cancelar').hidden = nuevo;
    $('#mc-datos-copia').hidden = !nuevo;
    mostrarVista('datos');
  }

  function pintarLinea() {
    const linea = estado.borrador?.linea;
    const elegida = $('#mc-linea-elegida');
    elegida.hidden = !linea;
    $('#mc-linea-quitar').hidden = !linea;
    $('#mc-linea-campo').hidden = !!linea;
    if (linea) elegida.textContent = `${linea.marca} ${linea.linea} · ${CARROCERIAS[normalizarCarroceria(linea.carroceria)].nombre}`;
  }

  async function buscarLinea(texto) {
    const turno = ++estado.turnoBusqueda;
    const caja = $('#mc-linea-sugerencias');
    if (texto.trim().length < 2) {
      caja.replaceChildren();
      return;
    }
    let catalogo;
    try {
      catalogo = await import('./catalogo.js');
    } catch (error) {
      caja.replaceChildren(el('p', 'nota', `No se pudo abrir el catálogo (${detalle(error)}).`));
      return;
    }
    if (turno !== estado.turnoBusqueda || !estado.borrador) return;
    const encontradas = catalogo.buscarLinea(texto, SUGERENCIAS);
    if (!encontradas.length) {
      caja.replaceChildren(el('p', 'nota', 'No está en el catálogo. Sigue sin ella: es opcional, y el 3D sale con medidas típicas.'));
      return;
    }
    caja.replaceChildren(
      ...encontradas.map((entrada) => {
        const boton = el('button', 'sugerencia');
        boton.type = 'button';
        const datos = [CARROCERIAS[normalizarCarroceria(entrada.carroceria)].nombre, entrada.anos].filter(Boolean).join(' · ');
        boton.append(el('strong', '', catalogo.nombreDeLinea(entrada)), el('span', '', datos));
        boton.addEventListener('click', () => {
          if (!estado.borrador) return;
          estado.borrador.linea = catalogo.datosDeEntrada(entrada);
          estado.carroceriaDelCatalogo = entrada.carroceria ?? null;
          $('#mc-linea-buscar').value = '';
          caja.replaceChildren();
          pintarLinea();
        });
        return boton;
      }),
    );
  }

  $('#mc-linea-buscar').addEventListener('input', (evento) => {
    clearTimeout(estado.esperaBusqueda);
    estado.esperaBusqueda = setTimeout(() => buscarLinea(evento.target.value), ESPERA_AL_ESCRIBIR_MS);
  });
  // Enter en el buscador no manda el formulario: busca.
  $('#mc-linea-buscar').addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') evento.preventDefault();
  });
  $('#mc-linea-quitar').addEventListener('click', () => {
    if (!estado.borrador) return;
    estado.borrador.linea = null;
    estado.carroceriaDelCatalogo = null;
    pintarLinea();
    $('#mc-linea-buscar').focus();
  });
  $('#mc-placa').addEventListener('input', () => {
    aviso('mc-placa-aviso', '');
    aviso('mc-datos-error', '');
  });

  $('#mc-datos').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const b = estado.borrador;
    if (!b || estado.guardando) return;
    const { placa, error, aviso: rara } = revisarPlaca($('#mc-placa').value);
    if (error) {
      aviso('mc-datos-error', error);
      $('#mc-placa').focus();
      return;
    }
    // Una placa rara se deja, pero se dice una vez: el segundo toque sigue.
    if (rara && estado.avisoDePlacaVisto !== placa) {
      estado.avisoDePlacaVisto = placa;
      aviso('mc-placa-aviso', rara);
      return;
    }
    const modelo = modeloEscrito($('#mc-modelo').value);
    if (modelo === false) {
      aviso('mc-datos-error', `El modelo es el año del carro, como 2008: entre 1950 y ${anoMaximo()}.`);
      $('#mc-modelo').focus();
      return;
    }
    const antes = miCarro.actual();
    b.placa = placa;
    b.modelo = modelo;
    if (estado.modo === 'nuevo') return abrirFechas();
    // La placa va pintada en el carro, y la línea le cambia la forma: con cualquiera de las dos, la
    // foto se rehace. El modelo no se ve.
    const mismaFoto = antes && antes.placa === placa && JSON.stringify(antes.linea) === JSON.stringify(b.linea);
    await guardar(b, { imagen: mismaFoto ? antes.imagen : null, error: 'mc-datos-error' });
  });

  // --- Las fechas -------------------------------------------------------------------------------------

  function abrirFechas() {
    $('#mc-documentos').replaceChildren(...DOCUMENTOS.map(tarjetaDeDocumento));
    const nuevo = estado.modo === 'nuevo';
    $('#mc-fechas-seguir').textContent = nuevo ? 'Siguiente: su color y su nombre' : 'Guardar';
    $('#mc-fechas-cancelar').hidden = nuevo;
    aviso('mc-fechas-error', '');
    mostrarVista('fechas');
  }

  // La fecha es un botón que abre el calendario del teléfono (el <input type=date> va encima,
  // transparente: en el iPhone así se abre su rueda), y al lado lo que se puede contestar en vez.
  function tarjetaDeDocumento(doc) {
    const tarjeta = el('div', 'mc-doc');
    const opciones = el('div', 'mc-opciones');
    const fecha = el('label', 'mc-opcion mc-fecha');
    const texto = el('span');
    const entrada = el('input');
    entrada.type = 'date';
    entrada.min = '1990-01-01';
    entrada.max = '2100-12-31';
    entrada.setAttribute('aria-label', `Cuándo vence: ${doc.nombre}`);
    fecha.append(texto, entrada);
    const botones = doc.respuestas.map((respuesta) => {
      const b = el('button', 'mc-opcion', RESPUESTAS[respuesta]);
      b.type = 'button';
      b.dataset.respuesta = respuesta;
      return b;
    });
    opciones.append(fecha, ...botones);
    tarjeta.append(el('strong', '', doc.nombre), opciones);
    if (doc.clave === 'tecno') {
      const regla = el('details', 'mc-regla');
      regla.append(el('summary', '', '¿Cuándo le toca la primera?'), el('p', 'nota', REGLA_DE_LA_TECNO));
      tarjeta.append(regla);
    }

    const pintar = () => {
      const dato = estado.borrador?.fechas?.[doc.clave];
      const conFecha = dato?.estado === 'fecha' && esFecha(dato.fecha);
      texto.textContent = conFecha ? fechaCorta(dato.fecha) : 'Elegir la fecha';
      entrada.value = conFecha ? dato.fecha : '';
      fecha.classList.toggle('elegida', conFecha);
      for (const b of botones) {
        const si = dato?.estado === b.dataset.respuesta;
        b.classList.toggle('elegida', si);
        b.setAttribute('aria-pressed', String(si));
      }
    };
    const poner = (valor) => {
      if (!estado.borrador) return;
      const fechas = { ...estado.borrador.fechas };
      if (valor) fechas[doc.clave] = valor;
      else delete fechas[doc.clave];
      estado.borrador.fechas = fechas;
      pintar();
    };
    entrada.addEventListener('change', () => poner(esFecha(entrada.value) ? { estado: 'fecha', fecha: entrada.value } : null));
    // En el computador el calendario se abre con el ícono; así se abre tocando donde sea. En el
    // iPhone no hace falta: tocar el campo ya abre la rueda.
    entrada.addEventListener('click', () => {
      if (esIOS(ventana.navigator)) return;
      try {
        entrada.showPicker?.();
      } catch {
        // Ya estaba abierto, o el navegador no lo deja: queda el ícono.
      }
    });
    for (const b of botones) b.addEventListener('click', () => poner({ estado: b.dataset.respuesta, fecha: null }));
    pintar();
    return tarjeta;
  }

  $('#mc-fechas-seguir').addEventListener('click', async () => {
    const b = estado.borrador;
    if (!b || estado.guardando) return;
    if (estado.modo === 'nuevo') return abrirColor();
    await guardar(b, { imagen: miCarro.actual()?.imagen ?? null, error: 'mc-fechas-error' });
  });

  // --- El color y el nombre ---------------------------------------------------------------------------

  const botonesDeColor = COLORES.map((color) => {
    const b = el('button', 'mc-color');
    b.type = 'button';
    b.dataset.color = color.clave;
    b.style.setProperty('--c', color.hex);
    b.setAttribute('aria-label', color.nombre);
    b.title = color.nombre;
    b.addEventListener('click', () => elegirColor({ clave: color.clave }));
    return b;
  });
  const otro = el('label', 'mc-color mc-otro');
  otro.title = 'Otro color';
  const otroEntrada = el('input');
  otroEntrada.type = 'color';
  otroEntrada.setAttribute('aria-label', 'Otro color');
  otro.append(otroEntrada);
  otroEntrada.addEventListener('change', () => elegirColor({ clave: 'otro', hex: otroEntrada.value }));
  $('#mc-colores').append(...botonesDeColor, otro);

  function pintarColores() {
    const color = colorLimpio(estado.borrador?.color);
    for (const b of botonesDeColor) b.setAttribute('aria-pressed', String(b.dataset.color === color.clave));
    const esOtro = color.clave === 'otro';
    otro.classList.toggle('elegida', esOtro);
    if (esOtro) {
      otro.style.setProperty('--c', color.hex);
      otroEntrada.value = color.hex;
    } else otro.style.removeProperty('--c');
  }

  function elegirColor(color) {
    if (!estado.borrador) return;
    estado.borrador.color = colorLimpio(color);
    pintarColores();
    clearTimeout(estado.esperaColor);
    estado.esperaColor = setTimeout(() => ponerCarroEnElVisor(), ESPERA_DEL_COLOR_MS);
  }

  async function abrirColor() {
    const b = estado.borrador;
    $('#mc-nombre').value = b.nombre || '';
    $('#mc-color-placa').textContent = placaParaMostrar(b.placa);
    pintarColores();
    aviso('mc-color-error', '');
    $('#mc-color-cancelar').hidden = estado.modo === 'nuevo';
    const guardarBoton = $('#mc-color-guardar');
    guardarBoton.disabled = false;
    guardarBoton.textContent = 'Guardar';
    $('#mc-nota-3d').textContent = notaDelTresD(b, estado.carroceriaDelCatalogo);
    mostrarVista('color');
    // Un carro ya guardado no trae la carrocería del catálogo: se busca, para la nota del 3D.
    if (b.linea && !estado.carroceriaDelCatalogo) {
      try {
        const catalogo = await import('./catalogo.js');
        estado.carroceriaDelCatalogo = catalogo.entradaDe(b.linea.marca, b.linea.linea)?.carroceria ?? null;
      } catch {
        return;
      }
      if (estado.vista === 'color' && estado.borrador === b) $('#mc-nota-3d').textContent = notaDelTresD(b, estado.carroceriaDelCatalogo);
    }
  }

  const datosDelVisor = (c) => ({
    carroceria: normalizarCarroceria(c.linea?.carroceria),
    medidas: c.linea?.medidas ?? null,
    color: colorLimpio(c.color).hex,
    placa: placaParaMostrar(c.placa),
  });

  // three.js y el carro (casi 1 MB) se piden la primera vez que hacen falta: la portada no los carga.
  function prenderVisor() {
    if (estado.sinTresD) return Promise.resolve(null);
    if (!estado.abriendoVisor) {
      estado.abriendoVisor = import('./visor-mi-carro.js')
        .then((modulo) => {
          const visor = modulo.crearVisorDeMiCarro($('#mc-lienzo'));
          // Se salió mientras bajaba: no se deja un 3D prendido detrás de otra pantalla.
          if (!estado.activa) {
            estado.visor = visor;
            apagarVisor();
            return null;
          }
          estado.visor = visor;
          return visor;
        })
        .catch((error) => {
          estado.sinTresD = true;
          estado.abriendoVisor = null;
          const texto = String(error?.message || '').startsWith('Este navegador') ? error.message : `No se pudo abrir el carro en 3D (${detalle(error)}). Tu carro se guarda igual, sin el dibujo.`;
          aviso('mc-sin-3d', texto);
          $('#mc-vivo').hidden = true;
          return null;
        });
    }
    return estado.abriendoVisor;
  }

  async function ponerCarroEnElVisor({ girarALaPose = false } = {}) {
    const turno = ++estado.turnoVisor;
    const armando = $('#mc-armando');
    armando.hidden = false;
    const visor = await prenderVisor();
    if (turno !== estado.turnoVisor) return;
    if (!visor) {
      armando.hidden = true;
      return;
    }
    await unCuadro();
    if (turno !== estado.turnoVisor || estado.visor !== visor || !estado.borrador || estado.vista !== 'color') return;
    try {
      visor.mostrar(datosDelVisor(estado.borrador), { girarALaPose });
      visor.reanudar();
    } catch (error) {
      aviso('mc-color-error', `No se pudo armar el carro en 3D (${detalle(error)}).`);
    }
    armando.hidden = true;
  }

  $('#mc-color-guardar').addEventListener('click', async () => {
    const b = estado.borrador;
    if (!b || estado.guardando) return;
    b.nombre = $('#mc-nombre').value;
    const boton = $('#mc-color-guardar');
    boton.disabled = true;
    boton.textContent = 'Guardando…';
    clearTimeout(estado.esperaColor);
    let imagen = null;
    const visor = await prenderVisor();
    if (visor) {
      try {
        await unCuadro();
        visor.mostrar(datosDelVisor(b));
        imagen = await visor.foto();
      } catch (error) {
        console.warn('No salió la foto del 3D; el carro se guarda sin ella:', error);
      }
    }
    const listo = await guardar(b, { imagen, error: 'mc-color-error' });
    if (!listo) {
      boton.disabled = false;
      boton.textContent = 'Guardar';
    }
  });

  for (const id of ['#mc-datos-cancelar', '#mc-fechas-cancelar', '#mc-color-cancelar']) $(id).addEventListener('click', cancelar);

  // --- Su estado ---------------------------------------------------------------------------------------

  function mostrarEstado() {
    const carro = miCarro.actual();
    if (!carro) return empezarNuevo();
    for (const id of ['#mc-km-formulario', '#mc-borrar-seguro', '#mc-copia-seguro']) $(id).hidden = true;
    aviso('mc-calendario-nota', '');
    pintarEnlaces([]);
    aviso('mc-copia-estado', '');
    pintarEstado(carro);
    mostrarVista('estado');
    if (!carro.imagen) rehacerFoto(carro);
  }

  function pintarEstado(carro) {
    const e = estadoDelCarro(carro, new Date());
    foto.poner(carro.imagen, { polvo: e.empolvado, alt: altDeLaFoto(carro, e) });
    $('#mc-estado-nombre').textContent = tituloDelCarro(carro);
    $('#mc-estado-placa').textContent = placaParaMostrar(carro.placa);
    aviso('mc-estado-descripcion', descripcionDelCarro(carro));
    $('#mc-renglones').replaceChildren(...e.documentos.map((d) => renglon(d)), renglon(e.aceite, { aceite: true }));
    aviso('mc-nota-aceite', e.aceite.nota);
  }

  function renglon(item, { aceite = false } = {}) {
    const li = el('li');
    const fila = el(aceite ? 'a' : 'div', `mc-renglon ${CLASES[item.tipo] || 'mc-gris'}`);
    if (aceite) {
      fila.href = '#aceite';
      fila.dataset.ir = 'aceite';
    }
    const punto = el('span', 'mc-punto');
    punto.setAttribute('aria-hidden', 'true');
    const texto = el('span');
    texto.append(el('b', '', item.nombre), el('small', '', item.detalle));
    const der = el('span', 'mc-der');
    if (item.numero) {
      der.append(item.numero);
      if (item.unidad) der.append(el('small', '', item.unidad));
    } else if (aceite) der.append(el('small', '', item.tipo === 'sin-dato' ? 'Anotar ›' : 'Ver ›'));
    fila.append(punto, texto, der);
    li.append(fila);
    return li;
  }

  // Un carro sin foto (vino de una copia, o se le cambió la placa o la línea): se arma el 3D en el
  // lienzo de la vista del color, que está oculto, y se le saca la foto. Si el navegador no tiene
  // 3D, se queda con el dibujo de siempre.
  async function rehacerFoto(carro) {
    if (estado.rehaciendoFoto || estado.sinTresD) return;
    estado.rehaciendoFoto = true;
    // Se compara lo que la foto pinta (carrocería, medidas, color, placa), no el objeto: volver a
    // leer la base trae otro objeto con el mismo carro, y por eso la foto se perdía (recorrido del
    // 2-dic).
    const forma = JSON.stringify(datosDelVisor(carro));
    const sigueSiendoEl = () => {
      const ahora = miCarro.actual();
      return !!ahora && JSON.stringify(datosDelVisor(ahora)) === forma;
    };
    try {
      const visor = await prenderVisor();
      if (!visor) return;
      await unCuadro();
      if (!sigueSiendoEl() || estado.visor !== visor) return;
      visor.mostrar(datosDelVisor(carro), { girarALaPose: true });
      const imagen = await visor.foto();
      // Si mientras tanto le cambiaron el color, la placa o la línea, la foto ya no es de él. Lo
      // demás (un kilometraje anotado en esos dos segundos) se guarda como esté ahora, con la foto.
      if (!imagen || !sigueSiendoEl()) return;
      await miCarro.guardar({ ...miCarro.actual(), imagen });
      if (estado.activa && estado.vista === 'estado') pintarEstado(miCarro.actual());
    } catch (error) {
      console.warn('No se pudo rehacer la foto de tu carro:', error);
    } finally {
      estado.rehaciendoFoto = false;
    }
  }

  // El calendario: un archivo .ics con las fechas por venir. En Android, un enlace de Google Calendar
  // por fecha, y el archivo queda de segundo para quien use otro calendario (calendario-ics.js).
  $('#mc-calendario').addEventListener('click', () => {
    const carro = miCarro.actual();
    if (!carro) return;
    const enlaces = esAndroid(ventana.navigator) ? enlacesDeGoogle(carro) : [];
    pintarEnlaces(enlaces);
    if (enlaces.length) aviso('mc-calendario-nota', notaDelCalendario(eventosDelCarro(carro), 'enlaces'));
    else entregarCalendario(carro);
  });

  function pintarEnlaces(enlaces) {
    const caja = $('#mc-calendario-enlaces');
    caja.hidden = !enlaces.length;
    caja.replaceChildren(
      ...enlaces.map(({ texto, href }) => {
        const enlace = el('a', 'boton boton-suave', texto);
        Object.assign(enlace, { href, target: '_blank', rel: 'noopener' });
        return enlace;
      }),
    );
    if (!enlaces.length) return;
    const archivo = el('button', 'boton boton-claro', 'Uso otro calendario: bajar el archivo');
    archivo.type = 'button';
    archivo.addEventListener('click', () => entregarCalendario(miCarro.actual()));
    caja.append(archivo);
  }

  // Desde el ícono del iPhone no se puede bajar un archivo: se entrega por la hoja de compartir.
  async function entregarCalendario(carro) {
    const ahora = new Date();
    const deCarro = eventosDelCarro(carro, ahora);
    if (!deCarro.eventos.length) {
      aviso('mc-calendario-nota', notaDelCalendario(deCarro));
      return;
    }
    const archivo = new File([armarIcs(deCarro.eventos, ahora)], nombreDelArchivo(carro, 'ics'), { type: 'text/calendar' });
    try {
      const como = await entregarArchivo(archivo, { ventana, compartir: esIOS(ventana.navigator) && abiertaDesdeInicio(ventana) });
      aviso('mc-calendario-nota', notaDelCalendario(deCarro, como));
    } catch (error) {
      aviso('mc-calendario-nota', `No se pudo armar el archivo del calendario (${detalle(error)}).`);
    }
  }

  $('#mc-km').addEventListener('click', () => {
    const carro = miCarro.actual();
    const formulario = $('#mc-km-formulario');
    if (!carro) return;
    formulario.hidden = !formulario.hidden;
    if (formulario.hidden) return;
    const conocido = kilometrajeConocido(carro);
    const campo = $('#mc-km-texto');
    campo.value = '';
    campo.placeholder = conocido ? miles(conocido.km) : 'Ej.: 82.240';
    aviso('mc-km-error', '');
    campo.focus();
  });
  $('#mc-km-cancelar').addEventListener('click', () => {
    $('#mc-km-formulario').hidden = true;
  });
  $('#mc-km-formulario').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const carro = miCarro.actual();
    if (!carro) return;
    const km = kmDeTexto($('#mc-km-texto').value);
    if (km === null) {
      aviso('mc-km-error', 'Escribe los kilómetros que marca el tablero, solo el número: 82240 u 82.240.');
      return;
    }
    try {
      await miCarro.guardar({ ...carroLimpio({ ...carro, kilometraje: { km, fecha: hoyEnColombia() } }), imagen: carro.imagen ?? null });
    } catch (error) {
      aviso('mc-km-error', `No se pudo guardar (${detalle(error)}).`);
      return;
    }
    $('#mc-km-formulario').hidden = true;
    pintarEstado(miCarro.actual());
  });

  $('#mc-cambiar-fechas').addEventListener('click', () => cambiar('fechas'));
  $('#mc-cambiar-color').addEventListener('click', () => cambiar('color'));
  $('#mc-cambiar-datos').addEventListener('click', () => cambiar('datos'));

  // --- La copia -----------------------------------------------------------------------------------------

  $('#mc-copia-guardar').addEventListener('click', async () => {
    const carro = miCarro.actual();
    if (!carro) return;
    const archivo = new File([paraRespaldo(carro, new Date())], nombreDelArchivo(carro), { type: 'application/json' });
    try {
      const como = await entregarArchivo(archivo, { ventana, compartir: true });
      const textos = {
        compartido: `Listo. La copia es el archivo «${archivo.name}»: guárdala donde la encuentres después.`,
        bajado: `Se bajó «${archivo.name}». Guárdala donde la encuentres después (tus archivos, tu correo, tu WhatsApp).`,
        cancelado: '',
      };
      aviso('mc-copia-estado', textos[como]);
    } catch (error) {
      aviso('mc-copia-estado', `No se pudo guardar la copia (${detalle(error)}).`);
    }
  });

  const abrirArchivo = () => $('#mc-copia-archivo').click();
  $('#mc-copia-abrir').addEventListener('click', abrirArchivo);
  $('#mc-datos-copia').addEventListener('click', abrirArchivo);
  $('#mc-copia-archivo').addEventListener('change', async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!archivo) return;
    const donde = estado.vista === 'estado' ? 'mc-copia-estado' : 'mc-datos-error';
    let carro;
    try {
      if (archivo.size > 200000) throw new Error(NO_ES_COPIA);
      carro = deRespaldo(await archivo.text());
    } catch (error) {
      aviso(donde, error.message);
      return;
    }
    const actual = miCarro.actual();
    // Encima de un carro guardado, se pregunta: la copia lo reemplaza entero.
    if (actual) {
      estado.copiaPorAbrir = carro;
      $('#mc-copia-seguro-texto').textContent = `Tu carro guardado (${placaParaMostrar(actual.placa)}) se cambia por el de la copia (${placaParaMostrar(carro.placa)}), con sus fechas y su aceite.`;
      $('#mc-copia-seguro').hidden = false;
      $('#mc-copia-si').focus();
      return;
    }
    await guardar(carro, { error: donde });
  });
  $('#mc-copia-si').addEventListener('click', async () => {
    const carro = estado.copiaPorAbrir;
    estado.copiaPorAbrir = null;
    $('#mc-copia-seguro').hidden = true;
    if (carro) await guardar(carro, { error: 'mc-copia-estado' });
  });
  $('#mc-copia-no').addEventListener('click', () => {
    estado.copiaPorAbrir = null;
    $('#mc-copia-seguro').hidden = true;
  });

  // --- Borrar -----------------------------------------------------------------------------------------

  $('#mc-borrar').addEventListener('click', () => {
    $('#mc-borrar-seguro').hidden = false;
    $('#mc-borrar-si').focus();
  });
  $('#mc-borrar-no').addEventListener('click', () => {
    $('#mc-borrar-seguro').hidden = true;
  });
  $('#mc-borrar-si').addEventListener('click', async () => {
    try {
      await miCarro.borrar();
    } catch (error) {
      aviso('mc-error', `No se pudo borrar tu carro (${detalle(error)}).`);
      return;
    }
    $('#mc-borrar-seguro').hidden = true;
    estado.borrador = null;
    ventana.location.hash = 'inicio';
  });

  // --- El aviso de Safari ---------------------------------------------------------------------------------

  $('#mc-safari-seguir').addEventListener('click', () => {
    estado.safariVisto = true;
    empezarNuevo();
  });

  // --- Entrar y salir ----------------------------------------------------------------------------------

  async function entrar() {
    estado.activa = true;
    aviso('mc-error', '');
    if (miCarro.actual() === undefined) mostrarVista('cargando');
    let carro;
    try {
      carro = await miCarro.cargar();
    } catch (error) {
      if (!estado.activa) return;
      mostrarVista('cargando');
      $('#mc-cargando').hidden = true;
      aviso('mc-error', `No se pudo abrir el lugar donde se guarda tu carro en este teléfono (${detalle(error)}).`);
      return;
    }
    if (!estado.activa) return;
    // Se salió a mitad de algo (el botón atrás del teléfono) y se volvió: se sigue donde iba.
    const aMedias = estado.borrador && DE_TRES[estado.vista] && (estado.modo === 'nuevo' ? !carro : !!carro);
    if (aMedias) return mostrarVista(estado.vista);
    if (carro) return mostrarEstado();
    // En Safari del iPhone, sin el ícono, lo guardado se borra a los siete días sin abrir la página:
    // un carro que dura meses se registra desde el ícono (instalacion.js).
    if (esIOS(ventana.navigator) && !abiertaDesdeInicio(ventana) && !estado.safariVisto) return mostrarVista('safari');
    empezarNuevo();
  }

  // El 3D se apaga al salir: es la pantalla que más memoria pide, y se vuelve a armar en medio
  // segundo. El lienzo se cambia por uno nuevo: el contexto WebGL del viejo se suelta con él.
  function apagarVisor() {
    const visor = estado.visor;
    estado.visor = null;
    estado.abriendoVisor = null;
    if (!visor) return;
    visor.destruir();
    const viejo = $('#mc-lienzo');
    viejo.replaceWith(viejo.cloneNode(false));
  }

  function salir() {
    estado.activa = false;
    clearTimeout(estado.esperaColor);
    estado.turnoVisor++;
    apagarVisor();
  }

  return { entrar, salir, estado: () => estado, visor: () => estado.visor };
}
