// «Mi carro» (M1, mié 2-dic-2026): el carro de la persona, sus fechas y su aceite. Todo puro: las
// pantallas (pantalla-mi-carro.js, pantalla-aceite.js, la portada y el paso 5) pintan lo que esto
// decide, y aquí se prueba en Node (pruebas/mi-carro.test.js).
//
// Por qué existe: nadie instala una app de choques antes de chocar (PLAN.md, «Mi carro»). Un carro
// con su nombre, su color y fechas que se vencen da una razón para volver, y el día del choque el
// paso 5 ya lo tiene lleno.
//
// Lo que se guarda es lo que la persona escribió, y las pantallas lo dicen así («las fechas son las
// que tú pusiste»): la app no consulta el RUNT ni sabe si el SOAT se pagó. Tampoco adivina: sin el
// próximo cambio que trae el sticker del vidrio, no dice cuándo toca el aceite.
//
// Las fechas van como 'AAAA-MM-DD' y se cuentan en días de Colombia (UTC-5, sin horario de verano),
// igual que fechas.js: el SOAT que vence el 18 de diciembre vence ese día en Bogotá, no en Londres.
import { formatoDePlaca, normalizarPlaca, placaParaMostrar } from './carros.js';
import { normalizarCarroceria } from './carrocerias.js';

// Un solo carro por teléfono en M1: el boceto es de uno, y los cortes de la prueba del 7-dic dicen
// si hace falta más.
export const ID = 'mi-carro';
export const VERSION = 1;

// Las tres fechas que se vencen. `el`: como se nombra dentro de una frase («venció el SOAT»).
// `respuestas`: lo que se puede contestar en vez de la fecha.
export const DOCUMENTOS = [
  { clave: 'soat', nombre: 'SOAT', el: 'el SOAT', respuestas: ['no-se'] },
  { clave: 'tecno', nombre: 'Tecnomecánica', el: 'la tecnomecánica', respuestas: ['no-le-toca', 'no-se'] },
  { clave: 'seguro', nombre: 'Seguro todo riesgo', el: 'el seguro', respuestas: ['no-tengo', 'no-se'] },
];
export const RESPUESTAS = { 'no-se': 'No sé', 'no-tengo': 'No tengo', 'no-le-toca': 'Aún no le toca' };

// La ruta que usa el RUNT en sus oficios de 2026 (la vieja era consultaCiudadana/#/consultaVehiculo).
// La abre la persona, con la verificación del RUNT: la app no la lee ni la salta.
export const CONSULTA_DEL_RUNT = 'https://www.runt.gov.co/actores/ciudadano/consulta-de-vehiculos-por-placa';

// Ley 769 de 2002, art. 52 (modificado por el art. 179 de la Ley 2294 de 2023) y art. 51
// (modificado por el art. 201 del Decreto 19 de 2012), verificado el 2-dic-2026 en el texto
// compilado. La fecha NO se calcula: «a partir del quinto (5°) año» se puede leer como al empezarlo
// o al cumplirlo, y una fecha mal calculada es una multa. Se dice la regla y se manda al RUNT.
export const REGLA_DE_LA_TECNO =
  'Un carro particular nuevo hace la primera revisión «a partir del quinto año» contado desde la matrícula; uno de servicio público, al cumplir dos años. Después, cada año (Código Nacional de Tránsito, artículos 51 y 52). La fecha exacta te la da el RUNT.';

// Los colores del boceto, con el gris claro de los carros plateados. El que no esté, con «Otro».
export const COLORES = [
  { clave: 'rojo', nombre: 'Rojo', hex: '#9c1620' },
  { clave: 'azul', nombre: 'Azul', hex: '#1f4d8f' },
  { clave: 'gris', nombre: 'Gris', hex: '#8b9096' },
  { clave: 'plata', nombre: 'Plata', hex: '#c4c8cd' },
  { clave: 'blanco', nombre: 'Blanco', hex: '#eef0f2' },
  { clave: 'negro', nombre: 'Negro', hex: '#16181b' },
];
export const COLOR_POR_DEFECTO = COLORES[2];

// Un mes para renovar, y mil kilómetros para el aceite: lo que alcanza para pedir la cita.
export const PRONTO_DIAS = 30;
export const PRONTO_KM = 1000;

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dos = (n) => String(n).padStart(2, '0');

// --- Fechas ------------------------------------------------------------------------------------

export function hoyEnColombia(ahora = new Date()) {
  const f = new Date(ahora.getTime() - 5 * 3600000);
  return `${f.getUTCFullYear()}-${dos(f.getUTCMonth() + 1)}-${dos(f.getUTCDate())}`;
}

// Una fecha de verdad en el calendario: el 31 de febrero no pasa.
export function esFecha(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return a >= 1950 && a <= 2200 && f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

const diaDe = (ymd) => {
  const [a, m, d] = ymd.split('-').map(Number);
  return Date.UTC(a, m - 1, d) / 86400000;
};

export function diasEntre(desde, hasta) {
  return Math.round(diaDe(hasta) - diaDe(desde));
}

export function sumarDias(ymd, dias) {
  const f = new Date((diaDe(ymd) + dias) * 86400000);
  return `${f.getUTCFullYear()}-${dos(f.getUTCMonth() + 1)}-${dos(f.getUTCDate())}`;
}

export const diaSiguiente = (ymd) => sumarDias(ymd, 1);

// «18 dic. 2026», como en el boceto.
export function fechaCorta(ymd) {
  if (!esFecha(ymd)) return '';
  const [a, m, d] = ymd.split('-').map(Number);
  return `${d} ${MESES_CORTOS[m - 1]}. ${a}`;
}

// «12 de noviembre», y con el año si no es el de `hoy`.
export function fechaEnPalabras(ymd, hoy) {
  if (!esFecha(ymd)) return '';
  const [a, m, d] = ymd.split('-').map(Number);
  const sinAno = `${d} de ${MESES[m - 1]}`;
  return hoy && hoy.slice(0, 4) === ymd.slice(0, 4) ? sinAno : `${sinAno} de ${a}`;
}

// «83.000»: el punto de miles de Colombia, escrito a mano (Intl no escribe igual en Node y Safari).
export function miles(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

// --- La placa y el carro -------------------------------------------------------------------------

// Lo que se le dice a la persona sobre la placa que escribió. Una moto no se deja: el 3D, el croquis
// y los daños todavía no tienen moto (PLAN.md: carros primero; la moto se decide con la prueba).
export function revisarPlaca(texto) {
  const placa = normalizarPlaca(texto);
  const formato = formatoDePlaca(placa);
  if (formato === 'vacia') return { placa, error: 'Escribe la placa.', aviso: null };
  if (formato === 'moto') return { placa, error: 'Esa es una placa de moto (ABC12D). Por ahora «Mi carro» es solo para carros: el 3D, el croquis y los daños todavía no tienen moto.', aviso: null };
  if (formato === 'otra') return { placa, error: null, aviso: 'No parece una placa colombiana de carro (ABC123). Si es la que tiene, déjala así.' };
  return { placa, error: null, aviso: null };
}

export function tituloDelCarro(carro) {
  return carro?.nombre || 'Tu carro';
}

// «Mazda 3 (1ª gen BK) hatchback · 2008 · rojo». Lo que se sabe, en ese orden.
export function descripcionDelCarro(carro) {
  if (!carro) return '';
  const partes = [];
  if (carro.linea) partes.push(`${carro.linea.marca} ${carro.linea.linea}`);
  if (carro.modelo) partes.push(String(carro.modelo));
  if (carro.color && carro.color.clave !== 'otro') partes.push(carro.color.nombre.toLowerCase());
  return partes.join(' · ');
}

// Lo que el 3D es y lo que no: «no la copia exacta», como dice el boceto. `carroceriaDelCatalogo`:
// la que trae el catálogo antes de reducirla a las cuatro que el visor sabe dibujar (una van o un
// camión se dibujan como camioneta o sedán, y la pantalla lo tiene que decir).
const UN = { sedan: 'un sedán', hatchback: 'un hatchback', suv: 'una camioneta (SUV)', camioneta: 'una pick-up' };
export function notaDelTresD(carro, carroceriaDelCatalogo = null) {
  const tipo = normalizarCarroceria(carro?.linea?.carroceria);
  if (!carro?.linea) return `Es ${UN[tipo]} de medidas típicas, no la copia de tu carro. Con la marca y la línea sale con las medidas de la tuya. Se gira con el dedo.`;
  const original = typeof carroceriaDelCatalogo === 'string' ? carroceriaDelCatalogo.trim().toLowerCase() : '';
  if (original && normalizarCarroceria(original) !== original && !['sedán', 'hatch', 'pick-up', 'pickup', 'coupe', 'coupé'].includes(original)) {
    return `Tu ${carro.linea.marca} ${carro.linea.linea} todavía no tiene su forma en 3D: se dibuja como ${UN[tipo]}, con sus medidas. Se gira con el dedo.`;
  }
  return `Es ${UN[tipo]} con las medidas de tu línea, no la copia exacta. Se gira con el dedo.`;
}

// --- Las fechas que se vencen ----------------------------------------------------------------------

const sinNumero = { dias: null, numero: '', unidad: '' };

// Cómo está una de las tres. `tipo`: 'vencido', 'pronto', 'al-dia', 'sin-fecha', 'no-tengo' o
// 'no-le-toca'. `numero` y `unidad` van a la derecha del renglón («23 días», «16 días atrás»).
export function estadoDelDocumento(documento, dato, hoy) {
  const base = { clave: documento.clave, nombre: documento.nombre, el: documento.el, fecha: null };
  if (dato?.estado === 'fecha' && esFecha(dato.fecha)) {
    const dias = diasEntre(hoy, dato.fecha);
    const cuando = fechaCorta(dato.fecha);
    const conFecha = { ...base, fecha: dato.fecha, dias };
    if (dias < 0) return { ...conFecha, tipo: 'vencido', numero: String(-dias), unidad: dias === -1 ? 'día atrás' : 'días atrás', detalle: `Venció el ${cuando}` };
    if (dias === 0) return { ...conFecha, tipo: 'pronto', numero: 'Hoy', unidad: '', detalle: `Vence hoy, ${cuando}` };
    const unidad = dias === 1 ? 'día' : 'días';
    if (dias <= PRONTO_DIAS) return { ...conFecha, tipo: 'pronto', numero: String(dias), unidad, detalle: `Vence el ${cuando}` };
    return { ...conFecha, tipo: 'al-dia', numero: String(dias), unidad, detalle: `Vence el ${cuando}` };
  }
  if (dato?.estado === 'no-tengo') return { ...base, ...sinNumero, tipo: 'no-tengo', detalle: 'Dijiste que no tienes' };
  if (dato?.estado === 'no-le-toca') return { ...base, ...sinNumero, tipo: 'no-le-toca', detalle: 'Dijiste que aún no le toca' };
  return { ...base, ...sinNumero, tipo: 'sin-fecha', detalle: 'Falta la fecha' };
}

// --- El aceite ---------------------------------------------------------------------------------

// El último cambio anotado: el de fecha más reciente y, el mismo día, el de más kilómetros.
export function ultimoCambio(carro) {
  const cambios = Array.isArray(carro?.aceite) ? carro.aceite : [];
  return cambios.reduce((mejor, c) => (!mejor || c.fecha > mejor.fecha || (c.fecha === mejor.fecha && c.km > mejor.km) ? c : mejor), null);
}

// El kilometraje más reciente que la persona puso, en «Cambiar kilometraje» o en un cambio de aceite.
export function kilometrajeConocido(carro) {
  const vistos = [carro?.kilometraje, ...(Array.isArray(carro?.aceite) ? carro.aceite : [])].filter((k) => k && Number.isFinite(k.km) && esFecha(k.fecha));
  const ultimo = vistos.reduce((mejor, k) => (!mejor || k.fecha > mejor.fecha || (k.fecha === mejor.fecha && k.km > mejor.km) ? k : mejor), null);
  return ultimo ? { km: ultimo.km, fecha: ultimo.fecha } : null;
}

// Cuándo toca el aceite, con lo que dijo el sticker del vidrio (el próximo cambio en kilómetros o en
// fecha). Si llegan los dos, manda el que llegue primero: así lo dicen los lubricentros.
export function estadoDelAceite(carro, hoy) {
  const ultimo = ultimoCambio(carro);
  const base = { clave: 'aceite', nombre: 'Aceite', nota: '' };
  if (!ultimo) return { ...base, ...sinNumero, tipo: 'sin-dato', detalle: 'No has anotado un cambio' };
  const km = kilometrajeConocido(carro);
  const nota = km ? `Aceite: con el kilometraje que pusiste el ${fechaEnPalabras(km.fecha, hoy)} (${miles(km.km)}).` : '';
  const faltanKm = Number.isFinite(ultimo.proximoKm) && km ? ultimo.proximoKm - km.km : null;
  const faltanDias = esFecha(ultimo.proximaFecha) ? diasEntre(hoy, ultimo.proximaFecha) : null;
  if (faltanKm === null && faltanDias === null) {
    return { ...base, ...sinNumero, tipo: 'sin-proximo', nota, detalle: `Último cambio: ${fechaCorta(ultimo.fecha)}, a los ${miles(ultimo.km)} km` };
  }
  const porKm = faltanKm !== null ? { tipo: faltanKm <= 0 ? 'vencido' : faltanKm <= PRONTO_KM ? 'pronto' : 'al-dia' } : null;
  const porFecha = faltanDias !== null ? { tipo: faltanDias < 0 ? 'vencido' : faltanDias <= PRONTO_DIAS ? 'pronto' : 'al-dia' } : null;
  const peso = { vencido: 0, pronto: 1, 'al-dia': 2 };
  // Lo que se muestra: el que esté peor; si empatan, los kilómetros (el boceto: «760 km»).
  const usarKm = porKm && (!porFecha || peso[porKm.tipo] <= peso[porFecha.tipo]);
  if (usarKm) {
    const tipo = porKm.tipo;
    if (tipo === 'vencido') return { ...base, tipo, nota, dias: null, numero: miles(-faltanKm), unidad: 'km de más', detalle: `Tocaba a los ${miles(ultimo.proximoKm)} km` };
    return { ...base, tipo, nota, dias: null, numero: miles(faltanKm), unidad: 'km', detalle: `Toca a los ${miles(ultimo.proximoKm)} km` };
  }
  const tipo = porFecha.tipo;
  const cuando = fechaCorta(ultimo.proximaFecha);
  if (tipo === 'vencido') return { ...base, tipo, nota, dias: faltanDias, numero: String(-faltanDias), unidad: faltanDias === -1 ? 'día atrás' : 'días atrás', detalle: `Tocaba el ${cuando}` };
  return { ...base, tipo, nota, dias: faltanDias, numero: faltanDias === 0 ? 'Hoy' : String(faltanDias), unidad: faltanDias === 0 ? '' : faltanDias === 1 ? 'día' : 'días', detalle: `Toca el ${cuando}` };
}

// --- El carro entero -----------------------------------------------------------------------------

const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// La frase de la portada: lo más urgente primero. Un vencido antes que uno por vencer, y entre los
// vencidos el orden de DOCUMENTOS (el SOAT y la tecnomecánica traen multa; el seguro, no).
function avisoDeLaPortada(documentos, aceite) {
  const vencidos = documentos.filter((d) => d.tipo === 'vencido');
  if (vencidos.length) {
    const d = vencidos[0];
    const hace = d.dias === -1 ? 'ayer' : `hace ${-d.dias} días`;
    const mas = vencidos.length > 1 ? ` (y ${vencidos.length - 1} más)` : '';
    return { tipo: 'vencido', texto: `${mayuscula(d.el)} venció ${hace}${mas}` };
  }
  if (aceite.tipo === 'vencido') return { tipo: 'vencido', texto: 'Ya toca el cambio de aceite' };
  const prontos = documentos.filter((d) => d.tipo === 'pronto').sort((a, b) => a.dias - b.dias);
  if (prontos.length) {
    const d = prontos[0];
    const cuando = d.dias === 0 ? 'hoy' : d.dias === 1 ? 'mañana' : `en ${d.dias} días`;
    return { tipo: 'pronto', texto: `${mayuscula(d.el)} vence ${cuando}` };
  }
  if (aceite.tipo === 'pronto') return { tipo: 'pronto', texto: aceite.unidad === 'km' ? `El aceite toca en ${aceite.numero} km` : 'Ya casi toca el cambio de aceite' };
  const falta = documentos.find((d) => d.tipo === 'sin-fecha');
  if (falta) return { tipo: 'falta', texto: `Falta la fecha ${falta.el.startsWith('el ') ? 'del ' + falta.el.slice(3) : 'de ' + falta.el}` };
  const proximos = documentos.filter((d) => d.tipo === 'al-dia').sort((a, b) => a.dias - b.dias);
  if (proximos.length) return { tipo: 'al-dia', texto: `${mayuscula(proximos[0].el)} vence en ${proximos[0].dias} días` };
  return { tipo: 'al-dia', texto: 'Sin fechas por vencer' };
}

// Todo lo que pintan la portada y «Su estado». `general`: 'vencido' (se empolva), 'pronto',
// 'incompleto' (falta alguna fecha) o 'al-dia' (brilla).
export function estadoDelCarro(carro, ahora = new Date()) {
  const hoy = hoyEnColombia(ahora);
  const documentos = DOCUMENTOS.map((d) => estadoDelDocumento(d, carro?.fechas?.[d.clave], hoy));
  const aceite = estadoDelAceite(carro, hoy);
  const todos = [...documentos, aceite];
  const general = todos.some((d) => d.tipo === 'vencido') ? 'vencido' : todos.some((d) => d.tipo === 'pronto') ? 'pronto' : documentos.some((d) => d.tipo === 'sin-fecha') ? 'incompleto' : 'al-dia';
  return { hoy, documentos, aceite, general, empolvado: general === 'vencido', aviso: avisoDeLaPortada(documentos, aceite) };
}

// --- Lo que se guarda --------------------------------------------------------------------------------

// Un texto de la persona, sin saltos ni caracteres de control, y con tope: viene de un campo o de
// un archivo que pudo editar cualquiera.
const limpio = (texto, maximo) =>
  String(texto ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maximo);

const entero = (valor, minimo, maximo) => {
  const n = typeof valor === 'string' ? Number(valor.replace(/[.\s]/g, '')) : valor;
  return Number.isInteger(n) && n >= minimo && n <= maximo ? n : null;
};

const esIso = (texto) => typeof texto === 'string' && texto.length <= 40 && !Number.isNaN(Date.parse(texto));

// Lo que el carro guarda de la línea (datosDeEntrada de catalogo.js), revisado.
export function lineaLimpia(linea) {
  if (!linea || typeof linea !== 'object') return null;
  const marca = limpio(linea.marca, 40);
  const nombre = limpio(linea.linea, 90);
  if (!marca || !nombre) return null;
  const m = linea.medidas && typeof linea.medidas === 'object' ? linea.medidas : {};
  const medida = (v) => (Number.isFinite(v) && v >= 0 && v <= 20000 ? v : 0);
  return { marca, linea: nombre, carroceria: normalizarCarroceria(linea.carroceria), medidas: { largo: medida(m.largo), ancho: medida(m.ancho), alto: medida(m.alto), entreEjes: medida(m.entreEjes) } };
}

export function colorLimpio(color) {
  if (color && typeof color === 'object') {
    const deLaLista = COLORES.find((c) => c.clave === color.clave);
    if (deLaLista) return deLaLista;
    if (color.clave === 'otro' && /^#[0-9a-f]{6}$/i.test(color.hex || '')) return { clave: 'otro', nombre: 'Otro color', hex: color.hex.toLowerCase() };
  }
  return COLOR_POR_DEFECTO;
}

export function fechasLimpias(fechas) {
  const salida = {};
  for (const d of DOCUMENTOS) {
    const dato = fechas && typeof fechas === 'object' ? fechas[d.clave] : null;
    if (dato?.estado === 'fecha' && esFecha(dato.fecha)) salida[d.clave] = { estado: 'fecha', fecha: dato.fecha };
    else if (d.respuestas.includes(dato?.estado)) salida[d.clave] = { estado: dato.estado, fecha: null };
    else salida[d.clave] = { estado: 'no-se', fecha: null };
  }
  return salida;
}

export const KM_MAXIMO = 3000000;

// Los kilómetros como los escribe la persona («82.240», «82240 km»). null si no es un número que un
// tablero pueda marcar.
export function kmDeTexto(texto) {
  const solo = String(texto ?? '')
    .replace(/km/gi, '')
    .replace(/[.\s]/g, '');
  return /^\d{1,7}$/.test(solo) ? entero(Number(solo), 0, KM_MAXIMO) : null;
}

// Un cambio de aceite. La fecha y los kilómetros son lo que hace falta; lo demás, si la persona lo
// sabe. El próximo cambio solo si es después de este (un sticker mal copiado no lo vuelve vencido).
export function cambioLimpio(cambio, hoy) {
  if (!cambio || typeof cambio !== 'object') return null;
  const fecha = esFecha(cambio.fecha) ? cambio.fecha : null;
  const km = entero(cambio.km, 0, KM_MAXIMO);
  if (!fecha || km === null || (hoy && fecha > hoy)) return null;
  const proximoKm = entero(cambio.proximoKm, 0, KM_MAXIMO);
  const proximaFecha = esFecha(cambio.proximaFecha) ? cambio.proximaFecha : null;
  return {
    fecha,
    km,
    aceite: limpio(cambio.aceite, 40),
    donde: limpio(cambio.donde, 40),
    proximoKm: proximoKm !== null && proximoKm > km ? proximoKm : null,
    proximaFecha: proximaFecha && proximaFecha > fecha ? proximaFecha : null,
  };
}

export function manualLimpio(manual) {
  if (!manual || typeof manual !== 'object') return null;
  const limpioManual = { grado: limpio(manual.grado, 20), norma: limpio(manual.norma, 30), litros: limpio(manual.litros, 10), pagina: limpio(manual.pagina, 10) };
  return Object.values(limpioManual).some(Boolean) ? limpioManual : null;
}

const MAXIMO_DE_CAMBIOS = 100;

// El carro tal como se guarda, venga de la pantalla o de una copia de respaldo. Lanza un Error con
// el texto para la persona si la placa no sirve. `imagen` (la foto del 3D para la portada) no se
// toca aquí: es un Blob que pone la pantalla.
export function carroLimpio(datos, { ahora = new Date() } = {}) {
  if (!datos || typeof datos !== 'object') throw new Error('No hay datos del carro.');
  const { placa, error } = revisarPlaca(datos.placa);
  if (error) throw new Error(error);
  const hoy = hoyEnColombia(ahora);
  const anoDeHoy = Number(hoy.slice(0, 4));
  const kilometraje = datos.kilometraje && typeof datos.kilometraje === 'object' ? { km: entero(datos.kilometraje.km, 0, KM_MAXIMO), fecha: esFecha(datos.kilometraje.fecha) ? datos.kilometraje.fecha : null } : null;
  const cambios = (Array.isArray(datos.aceite) ? datos.aceite : [])
    .map((c) => cambioLimpio(c, hoy))
    .filter(Boolean)
    .sort((a, b) => (a.fecha === b.fecha ? a.km - b.km : a.fecha < b.fecha ? -1 : 1))
    .slice(-MAXIMO_DE_CAMBIOS);
  const ahoraIso = ahora.toISOString();
  return {
    id: ID,
    version: VERSION,
    registrado: esIso(datos.registrado) ? datos.registrado : ahoraIso,
    actualizado: ahoraIso,
    placa,
    linea: lineaLimpia(datos.linea),
    modelo: entero(datos.modelo, 1950, anoDeHoy + 1),
    nombre: limpio(datos.nombre, 30),
    color: colorLimpio(datos.color),
    fechas: fechasLimpias(datos.fechas),
    kilometraje: kilometraje && kilometraje.km !== null && kilometraje.fecha && kilometraje.fecha <= hoy ? kilometraje : null,
    aceite: cambios,
    manual: manualLimpio(datos.manual),
  };
}

// --- La copia de respaldo ------------------------------------------------------------------------------

// Safari borra lo guardado a los siete días sin abrir la página, y un teléfono se pierde: la copia
// es un archivo que la persona guarda donde quiera (Archivos, su WhatsApp) y que se vuelve a abrir
// desde la app. Va sin la foto del 3D: se vuelve a sacar del carro.
export const NO_ES_COPIA = 'Ese archivo no es una copia de «Mi carro». La copia es la que se guarda con «Guardar una copia», y su nombre empieza por «mi-carro».';

export function paraRespaldo(carro, ahora = new Date()) {
  const { imagen, ...resto } = carro;
  return JSON.stringify({ app: 'Choque Claro', que: 'mi-carro', version: VERSION, guardado: ahora.toISOString(), carro: resto }, null, 2);
}

export function deRespaldo(texto, { ahora = new Date() } = {}) {
  if (typeof texto !== 'string' || texto.length > 200000) throw new Error(NO_ES_COPIA);
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new Error(NO_ES_COPIA);
  }
  if (!datos || typeof datos !== 'object' || datos.app !== 'Choque Claro' || datos.que !== 'mi-carro' || !datos.carro || typeof datos.carro !== 'object') throw new Error(NO_ES_COPIA);
  if (datos.version !== VERSION) throw new Error(datos.version > VERSION ? 'Esa copia es de una versión más nueva de la app. Actualízala y vuelve a abrirla.' : NO_ES_COPIA);
  return carroLimpio(datos.carro, { ahora });
}

export function nombreDelArchivo(carro, extension = 'json') {
  return `mi-carro-${normalizarPlaca(carro?.placa) || 'sin-placa'}.${extension}`;
}

// --- El día del choque (paso 5) ----------------------------------------------------------------------

// El carro A sale lleno con la placa y la línea de «Mi carro», solo si el reporte todavía no tiene
// carros guardados: lo que la persona ya decidió en el paso 5 no se pisa. Ni en un reporte sellado
// (le cambiaría el número) ni en el ejemplo (ese carro es de mentira).
export function debePrellenar(reporte, carro) {
  if (!reporte || !carro || !normalizarPlaca(carro.placa)) return false;
  if (reporte.sello || reporte.lugar?.origen === 'ejemplo' || reporte.croquis?.ejemplo) return false;
  return !(Array.isArray(reporte.carros) && reporte.carros.length);
}

// La placa del carro A: escrita por la persona, igual que si la hubiera escrito en el paso 5, pero
// diciendo de dónde salió (carros.js, estadoDeLaPlaca, la pone en el expediente).
export function conMiCarro(carros, carro) {
  return carros.map((c) => (c.letra === 'A' && c.quien === 'tuyo' ? { ...c, placa: { texto: normalizarPlaca(carro.placa), fuente: 'mi-carro', lectura: null, intentos: [] }, linea: carro.linea ?? null } : c));
}

// «No iba en este carro»: el carro A vuelve a estar vacío, como si nunca se hubiera llenado.
export function sinMiCarro(carros) {
  return carros.map((c) => (c.letra === 'A' && c.placa?.fuente === 'mi-carro' ? { ...c, placa: { ...c.placa, texto: '', fuente: null }, linea: null } : c));
}

export const esDeMiCarro = (carro) => carro?.placa?.fuente === 'mi-carro';

export { placaParaMostrar };
