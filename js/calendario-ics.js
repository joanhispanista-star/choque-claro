// «Ponerlo en mi calendario» (M1): las fechas de «Mi carro» en un archivo .ics que el teléfono abre
// con su calendario. Puro: se prueba en Node (pruebas/calendario-ics.test.js).
//
// Por qué un archivo y no avisos de la app: una página no puede sonar con la app cerrada (eso pide
// un servidor y permisos que Safari casi no da). El calendario del teléfono sí: el aviso queda allá
// y suena aunque Choque Claro no se vuelva a abrir. Falta probar en el iPhone que el archivo abra
// desde el ícono de la pantalla de inicio (PLAN.md, «Mi carro»).
//
// El formato es el iCalendar (RFC 5545): renglones de máximo 75 bytes, CRLF, y las comas, los punto y
// coma y las barras escapadas. Los eventos son de día entero; los avisos, a las 9 de la mañana: 15
// días antes (-P14DT15H: medianoche del día, menos 14 días y 15 horas) y la víspera (-PT15H), que
// es como los escribe el propio calendario del iPhone («1 día antes, 9:00»).
import { DOCUMENTOS, diaSiguiente, esFecha, hoyEnColombia, tituloDelCarro, ultimoCambio } from './mi-carro.js';
import { normalizarPlaca, placaParaMostrar } from './carros.js';

export const AVISOS = ['-P14DT15H', '-PT15H'];

// Los eventos que van al calendario y lo que se queda por fuera (lo ya vencido no sirve como aviso).
export function eventosDelCarro(carro, ahora = new Date()) {
  const hoy = hoyEnColombia(ahora);
  const placa = normalizarPlaca(carro?.placa);
  const de = `${tituloDelCarro(carro)} (${placaParaMostrar(placa)})`;
  const eventos = [];
  const fuera = [];
  for (const d of DOCUMENTOS) {
    const dato = carro?.fechas?.[d.clave];
    if (dato?.estado !== 'fecha' || !esFecha(dato.fecha)) continue;
    if (dato.fecha < hoy) {
      fuera.push(`${d.nombre}: ya venció`);
      continue;
    }
    eventos.push({
      uid: `${d.clave}-${placa}-${dato.fecha}`,
      fecha: dato.fecha,
      titulo: `Vence ${d.el} de ${de}`,
      descripcion: `Lo anotaste en Choque Claro, con la fecha que pusiste tú: revísala con tus papeles.`,
    });
  }
  const ultimo = ultimoCambio(carro);
  if (ultimo && esFecha(ultimo.proximaFecha)) {
    if (ultimo.proximaFecha < hoy) fuera.push('Aceite: la fecha ya pasó');
    else eventos.push({ uid: `aceite-${placa}-${ultimo.proximaFecha}`, fecha: ultimo.proximaFecha, titulo: `Toca el cambio de aceite de ${de}`, descripcion: 'Lo anotaste en Choque Claro, con la fecha del sticker del último cambio.' });
  }
  return { eventos, fuera };
}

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
      ...AVISOS.flatMap((aviso) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(e.titulo)}`, `TRIGGER:${aviso}`, 'END:VALARM']),
      'END:VEVENT',
    );
  }
  renglones.push('END:VCALENDAR');
  return renglones.map(doblar).join('\r\n') + '\r\n';
}
