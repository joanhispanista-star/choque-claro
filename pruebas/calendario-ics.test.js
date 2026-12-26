// «Ponerlo en mi calendario»: el archivo .ics que abre el calendario del teléfono y los enlaces de
// Google Calendar para Android. Se prueba cuándo avisa cada fecha y lo que un calendario exige
// (RFC 5545): renglones de máximo 75 bytes, CRLF y lo escapado. Que el iPhone abra el archivo desde
// el ícono, y Android los enlaces, se prueba en los teléfonos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { armarIcs, doblar, enlacesDeGoogle, escapar, eventosDelCarro, notaDelCalendario } from '../js/calendario-ics.js';
import { carroLimpio } from '../js/mi-carro.js';

const AHORA = new Date('2026-11-25T13:10:00Z');
const carro = carroLimpio(
  {
    placa: 'HZK482',
    nombre: 'El Rayo',
    fechas: { soat: { estado: 'fecha', fecha: '2026-12-18' }, tecno: { estado: 'fecha', fecha: '2027-03-03' }, seguro: { estado: 'fecha', fecha: '2026-11-09' } },
    aceite: [{ fecha: '2026-09-14', km: 78000, proximoKm: 83000, proximaFecha: '2027-03-14' }],
  },
  { ahora: AHORA },
);

// Deshace el doblado y parte en renglones, como lo hace un calendario.
const renglones = (ics) => ics.replace(/\r\n /g, '').split('\r\n').filter(Boolean);

test('cada fecha son dos días en el calendario, el aviso 15 días antes y el día; lo vencido no va y se dice', () => {
  const { eventos, fuera } = eventosDelCarro(carro, AHORA);
  assert.deepEqual(
    eventos.map((e) => [e.fecha, e.titulo]),
    [
      ['2026-12-03', 'El SOAT de El Rayo (HZK 482) se vence el 18 dic. 2026'],
      ['2026-12-18', 'Vence el SOAT de El Rayo (HZK 482)'],
      ['2027-02-16', 'La tecnomecánica de El Rayo (HZK 482) se vence el 3 mar. 2027'],
      ['2027-03-03', 'Vence la tecnomecánica de El Rayo (HZK 482)'],
      ['2027-02-27', 'El cambio de aceite de El Rayo (HZK 482) toca el 14 mar. 2027'],
      ['2027-03-14', 'Toca el cambio de aceite de El Rayo (HZK 482)'],
    ],
  );
  assert.deepEqual(fuera, ['Seguro todo riesgo (ya venció)']);
});

// Hoy es 25-nov-2026. PT9H son las 9 a. m. de ese día; -PT15H, las 9 a. m. de la víspera.
test('si faltan menos de 15 días el aviso es mañana, y nunca suenan dos a la vez', () => {
  const conSoat = (fecha) => eventosDelCarro({ placa: 'HZK482', nombre: 'El Rayo', fechas: { soat: { estado: 'fecha', fecha } } }, AHORA);
  const dias = (fecha) => conSoat(fecha).eventos.map((e) => [e.fecha, e.alarma]);
  assert.deepEqual(dias('2026-12-12'), [['2026-11-27', 'PT9H'], ['2026-12-12', '-PT15H']], 'faltan 17: 15 días antes');
  assert.deepEqual(dias('2026-12-10'), [['2026-11-26', 'PT9H'], ['2026-12-10', '-PT15H']], 'faltan 15 justos: el de hoy ya no sirve');
  assert.deepEqual(dias('2026-11-28'), [['2026-11-26', 'PT9H'], ['2026-11-28', '-PT15H']]);
  assert.deepEqual(dias('2026-11-27'), [['2026-11-26', 'PT9H'], ['2026-11-27', 'PT9H']], 'la víspera ya es la del aviso');
  assert.deepEqual(dias('2026-11-26'), [['2026-11-26', 'PT9H']], 'se vence mañana: un solo día');
  assert.deepEqual(conSoat('2026-11-25'), { eventos: [], fuera: ['SOAT (se vence hoy)'] });
  assert.deepEqual(conSoat('2026-11-24'), { eventos: [], fuera: ['SOAT (ya venció)'] });
});

test('el aceite que toca hoy, o que ya pasó, tampoco va', () => {
  const conAceite = (proximaFecha) => eventosDelCarro({ placa: 'HZK482', aceite: [{ fecha: '2026-09-14', km: 78000, proximaFecha }] }, AHORA);
  assert.deepEqual(conAceite('2026-11-25'), { eventos: [], fuera: ['Aceite (toca hoy)'] });
  assert.deepEqual(conAceite('2026-11-24'), { eventos: [], fuera: ['Aceite (la fecha ya pasó)'] });
  assert.deepEqual(conAceite('2026-11-26').eventos.map((e) => e.titulo), ['Toca el cambio de aceite de tu carro (HZK 482)']);
});

test('el aceite anotado solo por kilómetros no tiene día para el calendario, y se dice', () => {
  const porKilometros = { placa: 'HZK482', aceite: [{ fecha: '2026-09-14', km: 78000, proximoKm: 83000 }] };
  assert.deepEqual(eventosDelCarro(porKilometros, AHORA), { eventos: [], fuera: ['Aceite (va por kilómetros, sin fecha)'] });
});

test('el archivo: CRLF, renglones de máximo 75 bytes, día entero y una sola alarma por evento', () => {
  const { eventos } = eventosDelCarro(carro, AHORA);
  const ics = armarIcs(eventos, AHORA);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.doesNotMatch(ics.replace(/\r\n/g, ''), /\n|\r/, 'ningún salto suelto');
  for (const fisico of ics.split('\r\n')) assert.ok(new TextEncoder().encode(fisico).length <= 75, fisico);
  const r = renglones(ics);
  // Outlook solo usa la primera alarma de cada evento: con dos, una se perdía.
  const porEvento = r.join('\n').split('BEGIN:VEVENT').slice(1).map((e) => e.split('\n').filter((x) => x.startsWith('TRIGGER:')));
  assert.deepEqual(porEvento, [['TRIGGER:PT9H'], ['TRIGGER:-PT15H'], ['TRIGGER:PT9H'], ['TRIGGER:-PT15H'], ['TRIGGER:PT9H'], ['TRIGGER:-PT15H']]);
  assert.ok(r.includes('DTSTART;VALUE=DATE:20261203'));
  assert.ok(r.includes('SUMMARY:El SOAT de El Rayo (HZK 482) se vence el 18 dic. 2026'));
  assert.ok(r.includes('DTSTART;VALUE=DATE:20261218'));
  assert.ok(r.includes('DTEND;VALUE=DATE:20261219'));
  assert.ok(r.includes('SUMMARY:Vence el SOAT de El Rayo (HZK 482)'));
  assert.ok(r.includes('DTSTAMP:20261125T131000Z'));
  const uids = r.filter((x) => x.startsWith('UID:'));
  assert.equal(new Set(uids).size, 6);
  // El del día es el mismo que se publicó el 3-dic: a quien ya lo puso no se le repite.
  assert.ok(uids.includes('UID:soat-HZK482-2026-12-18@choque-claro'));
  assert.ok(uids.includes('UID:soat-HZK482-2026-12-18-antes@choque-claro'));
});

test('lo que un calendario lee como separador va escapado', () => {
  assert.equal(escapar('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
  const ics = armarIcs([{ uid: 'x', fecha: '2026-12-18', titulo: 'Vence el SOAT de Mi carro, el; viejo', descripcion: 'uno\ndos', alarma: 'PT9H' }], AHORA);
  const r = renglones(ics);
  assert.ok(r.includes('SUMMARY:Vence el SOAT de Mi carro\\, el\\; viejo'));
  assert.ok(r.includes('DESCRIPTION:uno\\ndos'));
});

test('un renglón largo con tildes se parte sin romper una letra, y se vuelve a armar igual', () => {
  const largo = 'DESCRIPTION:' + 'Ñandú, camión y tecnomecánica vencida: revísala con tus papeles. '.repeat(4);
  const doblado = doblar(largo);
  const pedazos = doblado.split('\r\n');
  assert.ok(pedazos.length > 2);
  const decodificador = new TextDecoder('utf-8', { fatal: true });
  for (const [i, p] of pedazos.entries()) {
    const bytes = new TextEncoder().encode(p);
    assert.ok(bytes.length <= 75);
    assert.doesNotThrow(() => decodificador.decode(bytes));
    if (i > 0) assert.ok(p.startsWith(' '));
  }
  assert.equal(doblado.replace(/\r\n /g, ''), largo);
  assert.equal(doblar('corto'), 'corto');
});

test('sin fechas por venir, el archivo no trae eventos', () => {
  const vacio = carroLimpio({ placa: 'ABC123' }, { ahora: AHORA });
  const { eventos, fuera } = eventosDelCarro(vacio, AHORA);
  assert.deepEqual([eventos, fuera], [[], []]);
  assert.doesNotMatch(armarIcs(eventos, AHORA), /VEVENT/);
});

test('en Android, un enlace por fecha: su aviso, a las 9 de la mañana y sin la placa', () => {
  const enlaces = enlacesDeGoogle(carro, AHORA);
  assert.deepEqual(
    enlaces.map((e) => e.texto),
    ['SOAT: avisa el 3 dic. 2026', 'Tecnomecánica: avisa el 16 feb. 2027', 'Aceite: avisa el 27 feb. 2027'],
  );
  const url = new URL(enlaces[0].href);
  assert.equal(url.origin + url.pathname, 'https://calendar.google.com/calendar/render');
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    action: 'TEMPLATE',
    text: 'El SOAT de El Rayo se vence el 18 dic. 2026',
    dates: '20261203T090000/20261203T093000',
    details: 'Lo anotaste en Choque Claro, con la fecha que pusiste tú: revísala con tus papeles.',
    crm: 'AVAILABLE',
  });
  for (const { href } of enlaces) assert.doesNotMatch(href, /HZK|482/);
});

test('en Android, lo que se vence mañana avisa mañana; sin fechas por venir no hay enlaces', () => {
  const conSoat = (fecha) => enlacesDeGoogle({ placa: 'HZK482', fechas: { soat: { estado: 'fecha', fecha } } }, AHORA);
  const [enlace] = conSoat('2026-11-26');
  assert.equal(enlace.texto, 'SOAT: avisa el 26 nov. 2026');
  assert.equal(new URL(enlace.href).searchParams.get('text'), 'Vence el SOAT de tu carro');
  assert.deepEqual(conSoat('2026-11-25'), []);
});

test('la nota empieza por lo que hay que hacer, cuenta fechas y no eventos, y no promete que suene', () => {
  const deCarro = eventosDelCarro(carro, AHORA);
  assert.equal(
    notaDelCalendario(deCarro, 'bajado'),
    'Abre el archivo que se bajó y agrégalo a tu calendario. Van 3 fechas, cada una con su aviso 15 días antes y el día en que se cumple. Por fuera: Seguro todo riesgo (ya venció). Si tu calendario no suena, el aviso igual se ve ahí.',
  );
  const una = { eventos: deCarro.eventos.slice(0, 2), fuera: [] };
  assert.equal(
    notaDelCalendario(una, 'compartido'),
    'Si guardaste el archivo, ábrelo y agrégalo a tu calendario. Va 1 fecha con su aviso 15 días antes y el día en que se cumple. Si tu calendario no suena, el aviso igual se ve ahí.',
  );
  assert.equal(notaDelCalendario(deCarro, 'cancelado'), '');
});

test('la nota dice cuáles avisan mañana, porque ya faltan menos de 15 días', () => {
  const fechas = { soat: { estado: 'fecha', fecha: '2026-11-26' }, tecno: { estado: 'fecha', fecha: '2026-12-09' }, seguro: { estado: 'fecha', fecha: '2026-12-11' } };
  const nota = notaDelCalendario(eventosDelCarro({ placa: 'HZK482', fechas }, AHORA), 'bajado');
  assert.match(nota, /se cumple\. Con aviso mañana, porque ya falta menos: SOAT, Tecnomecánica\. Si tu/);
});

test('en Android la nota dice qué le llega a Google', () => {
  assert.equal(
    notaDelCalendario(eventosDelCarro(carro, AHORA), 'enlaces'),
    'Toca cada fecha: se abre Google Calendar con el aviso escrito y solo falta guardarlo. Suena como tus otros eventos. Por fuera: Seguro todo riesgo (ya venció). A Google le llegan el nombre de tu carro y la fecha, no la placa.',
  );
});

test('sin nada que poner, la nota dice por qué', () => {
  assert.equal(notaDelCalendario({ eventos: [], fuera: [] }), 'No hay fechas por venir para el calendario: pon primero las fechas de tu carro.');
  assert.equal(notaDelCalendario({ eventos: [], fuera: ['SOAT (se vence hoy)'] }), 'No hay fechas por venir para el calendario. Por fuera: SOAT (se vence hoy).');
});
