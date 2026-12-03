// «Ponerlo en mi calendario»: el archivo .ics que abre el calendario del teléfono. Lo que se prueba
// es lo que un calendario exige (RFC 5545): renglones de máximo 75 bytes, CRLF, lo escapado, y los
// avisos a las 9 de la mañana. Que el iPhone lo abra desde el ícono se prueba en el iPhone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AVISOS, armarIcs, doblar, escapar, eventosDelCarro } from '../js/calendario-ics.js';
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

test('van las fechas por venir; lo vencido se queda por fuera y se dice', () => {
  const { eventos, fuera } = eventosDelCarro(carro, AHORA);
  assert.deepEqual(
    eventos.map((e) => [e.fecha, e.titulo]),
    [
      ['2026-12-18', 'Vence el SOAT de El Rayo (HZK 482)'],
      ['2027-03-03', 'Vence la tecnomecánica de El Rayo (HZK 482)'],
      ['2027-03-14', 'Toca el cambio de aceite de El Rayo (HZK 482)'],
    ],
  );
  assert.deepEqual(fuera, ['Seguro todo riesgo: ya venció']);
});

test('el archivo: CRLF, renglones de máximo 75 bytes, día entero y dos avisos por evento', () => {
  const { eventos } = eventosDelCarro(carro, AHORA);
  const ics = armarIcs(eventos, AHORA);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.doesNotMatch(ics.replace(/\r\n/g, ''), /\n|\r/, 'ningún salto suelto');
  for (const fisico of ics.split('\r\n')) assert.ok(new TextEncoder().encode(fisico).length <= 75, fisico);
  const r = renglones(ics);
  assert.equal(r.filter((x) => x === 'BEGIN:VEVENT').length, 3);
  assert.equal(r.filter((x) => x === 'BEGIN:VALARM').length, 6);
  assert.ok(r.includes('DTSTART;VALUE=DATE:20261218'));
  assert.ok(r.includes('DTEND;VALUE=DATE:20261219'));
  assert.ok(r.includes('SUMMARY:Vence el SOAT de El Rayo (HZK 482)'));
  for (const aviso of AVISOS) assert.equal(r.filter((x) => x === `TRIGGER:${aviso}`).length, 3);
  assert.ok(r.includes('DTSTAMP:20261125T131000Z'));
  const uids = r.filter((x) => x.startsWith('UID:'));
  assert.equal(new Set(uids).size, 3);
  assert.ok(uids.includes('UID:soat-HZK482-2026-12-18@choque-claro'));
});

test('lo que un calendario lee como separador va escapado', () => {
  assert.equal(escapar('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
  const ics = armarIcs([{ uid: 'x', fecha: '2026-12-18', titulo: 'Vence el SOAT de Mi carro, el; viejo', descripcion: 'uno\ndos' }], AHORA);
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
