// «Ponerlo en mi calendario» (M1): las fechas de «Mi carro» en un archivo .ics que el teléfono abre
// con su calendario. Puro: se prueba en Node (pruebas/calendario-ics.test.js).
//
// Por qué un archivo y no avisos de la app: una página no puede sonar con la app cerrada (eso pide
// un servidor y permisos que Safari casi no da). El calendario del teléfono sí: el aviso queda allá
// aunque Choque Claro no se vuelva a abrir. Falta probar en el iPhone que el archivo abra desde el
// ícono de la pantalla de inicio (PLAN.md, «Mi carro»).
//
// Cada fecha son dos eventos, el aviso y el día, y no uno con dos alarmas (así se publicó el 3-dic):
// hay reportes de que Google Calendar bota las alarmas del archivo que importa, y entonces solo se
// veía el día en que ya se venció. Y Outlook usa la primera alarma de cada evento y ninguna más
// (Microsoft, [MS-STANOICAL], V0068): por eso cada uno lleva una sola.
//
// El formato es el iCalendar (RFC 5545): renglones de máximo 75 bytes, CRLF, y las comas, los punto y
// coma y las barras escapadas. Los eventos son de día entero y la alarma se cuenta desde la
// medianoche con que empieza el día: a las 9 de la mañana de ese día, o de la víspera.
import { DOCUMENTOS, diaSiguiente, diasEntre, esFecha, fechaCorta, hoyEnColombia, sumarDias, ultimoCambio } from './mi-carro.js';
import { normalizarPlaca, placaParaMostrar } from './carros.js';

const AVISO_DIAS = 15;
const ESE_DIA = 'PT9H';
const LA_VISPERA = '-PT15H';

// Los eventos que van al calendario y lo que se queda por fuera: lo vencido, y lo que se vence hoy,
// que ya no hay cómo avisarlo.
export function eventosDelCarro(carro, ahora = new Date(), { conPlaca = true } = {}) {
  const hoy = hoyEnColombia(ahora);
  const manana = sumarDias(hoy, 1);
  const placa = normalizarPlaca(carro?.placa);
  const de = (carro?.nombre || 'tu carro') + (conPlaca ? ` (${placaParaMostrar(placa)})` : '');
  const ultimo = ultimoCambio(carro);
  const fechas = [
    ...DOCUMENTOS.map(({ clave, nombre, el }) => {
      const dato = carro?.fechas?.[clave];
      return {
        clave,
        nombre,
        fecha: dato?.estado === 'fecha' ? dato.fecha : null,
        antes: `${el[0].toUpperCase()}${el.slice(1)} de ${de} se vence el`,
        elDia: `Vence ${el} de ${de}`,
        esHoy: 'se vence hoy',
        yaPaso: 'ya venció',
        descripcion: 'Lo anotaste en Choque Claro, con la fecha que pusiste tú: revísala con tus papeles.',
      };
    }),
    {
      clave: 'aceite',
      nombre: 'Aceite',
      fecha: ultimo?.proximaFecha,
      antes: `El cambio de aceite de ${de} toca el`,
      elDia: `Toca el cambio de aceite de ${de}`,
      esHoy: 'toca hoy',
      yaPaso: 'la fecha ya pasó',
      descripcion: 'Lo anotaste en Choque Claro, con la fecha del sticker del último cambio.',
    },
  ].filter((f) => esFecha(f.fecha));

  const eventos = [];
  const fuera = [];
  for (const { clave, nombre, fecha, antes, elDia, esHoy, yaPaso, descripcion } of fechas) {
    if (fecha <= hoy) {
      fuera.push(`${nombre} (${fecha === hoy ? esHoy : yaPaso})`);
      continue;
    }
    const quince = sumarDias(fecha, -AVISO_DIAS);
    const aviso = quince > manana ? quince : manana;
    // El del día conserva el uid que se publicó el 3-dic, para que el calendario que ya lo tenga no
    // lo repita.
    const uid = `${clave}-${placa}-${fecha}`;
    const deLaFecha = { clave, nombre, cumple: fecha, descripcion };
    if (aviso < fecha) eventos.push({ ...deLaFecha, uid: `${uid}-antes`, fecha: aviso, titulo: `${antes} ${fechaCorta(fecha)}`, alarma: ESE_DIA });
    // Si la víspera ya la ocupa el aviso, o es hoy, suena el mismo día.
    eventos.push({ ...deLaFecha, uid, fecha, titulo: elDia, alarma: sumarDias(fecha, -1) > aviso ? LA_VISPERA : ESE_DIA });
  }
  // Sin fecha no hay día que poner. Se dice, porque la portada promete el aviso también para el aceite.
  if (ultimo?.proximoKm && !esFecha(ultimo.proximaFecha)) fuera.push('Aceite (va por kilómetros, sin fecha)');
  return { eventos, fuera };
}

// El primer evento de cada fecha es su aviso (o el día mismo, si se cumple mañana).
const unoPorFecha = (eventos) => eventos.filter((e, i) => eventos.findIndex((x) => x.clave === e.clave) === i);

export function escapar(texto) {
  return String(texto).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

const codificador = new TextEncoder();

// Un renglón de más de 75 bytes se parte, y cada pedazo de después empieza con un espacio (que
// cuenta dentro de los 75). Se cuenta en bytes de UTF-8 y sin partir una letra con tilde.
export function doblar(renglon) {
  if (codificador.encode(renglon).length <= 75) return renglon;
  const pedazos = [];
  let actual = '';
  let largo = 0;
  let tope = 75;
  for (const letra of renglon) {
    const n = codificador.encode(letra).length;
    if (largo + n > tope) {
      pedazos.push(actual);
      actual = '';
      largo = 0;
      tope = 74;
    }
    actual += letra;
    largo += n;
  }
  pedazos.push(actual);
  return pedazos.join('\r\n ');
}

const compacta = (ymd) => ymd.replace(/-/g, '');

export function armarIcs(eventos, ahora = new Date()) {
  const sello = ahora.toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '');
  const renglones = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Choque Claro//Mi carro//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of eventos) {
    renglones.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}@choque-claro`,
      `DTSTAMP:${sello}`,
      `DTSTART;VALUE=DATE:${compacta(e.fecha)}`,
      `DTEND;VALUE=DATE:${compacta(diaSiguiente(e.fecha))}`,
      `SUMMARY:${escapar(e.titulo)}`,
      `DESCRIPTION:${escapar(e.descripcion)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapar(e.titulo)}`,
      `TRIGGER:${e.alarma}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  renglones.push('END:VCALENDAR');
  return renglones.map(doblar).join('\r\n') + '\r\n';
}

// En Android no es seguro que haya con qué abrir el archivo: va un enlace por fecha, que abre Google
// Calendar con el aviso escrito. Con hora, y no de todo el día como en el archivo: el enlace no puede
// pedir una alarma, así que suena con la que la persona tenga puesta. En Google son dos ajustes
// aparte, y solo del de los eventos con hora se sabe que viene encendido. La placa no va: esto pasa
// por internet, y con el nombre del carro se entiende.
export function enlacesDeGoogle(carro, ahora = new Date()) {
  return unoPorFecha(eventosDelCarro(carro, ahora, { conPlaca: false }).eventos).map((e) => {
    const dia = compacta(e.fecha);
    const datos = new URLSearchParams({ action: 'TEMPLATE', text: e.titulo, dates: `${dia}T090000/${dia}T093000`, details: e.descripcion, crm: 'AVAILABLE' });
    return { texto: `${e.nombre}: avisa el ${fechaCorta(e.fecha)}`, href: `https://calendar.google.com/calendar/render?${datos}` };
  });
}

// Lo que dice la pantalla al poner las fechas en el calendario. `como`: 'enlaces' (Android), o lo que
// contestó entregarArchivo ('bajado', 'compartido', 'cancelado').
export function notaDelCalendario({ eventos, fuera }, como) {
  const primeros = unoPorFecha(eventos);
  const n = primeros.length;
  const porFuera = fuera.length ? [`Por fuera: ${fuera.join(', ')}.`] : [];
  if (!n) return porFuera.length ? `No hay fechas por venir para el calendario. ${porFuera[0]}` : 'No hay fechas por venir para el calendario: pon primero las fechas de tu carro.';
  if (como === 'cancelado') return '';
  if (como === 'enlaces') {
    return [
      'Toca cada fecha: se abre Google Calendar con el aviso escrito y solo falta guardarlo. Suena como tus otros eventos.',
      ...porFuera,
      'A Google le llegan el nombre de tu carro y la fecha, no la placa.',
    ].join(' ');
  }
  const manana = primeros.filter((e) => diasEntre(e.fecha, e.cumple) < AVISO_DIAS).map((e) => e.nombre);
  return [
    como === 'compartido' ? 'Si guardaste el archivo, ábrelo y agrégalo a tu calendario.' : 'Abre el archivo que se bajó y agrégalo a tu calendario.',
    `${n === 1 ? 'Va 1 fecha' : `Van ${n} fechas, cada una`} con su aviso 15 días antes y el día en que se cumple.`,
    ...(manana.length ? [`Con aviso mañana, porque ya falta menos: ${manana.join(', ')}.`] : []),
    ...porFuera,
    'Si tu calendario no suena, el aviso igual se ve ahí.',
  ].join(' ');
}
