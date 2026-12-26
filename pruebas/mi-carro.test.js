// «Mi carro» (M1): las fechas en días de Colombia, lo que dice la portada, el aceite con lo que dice
// el sticker, la copia de respaldo (que puede venir de cualquier parte) y el carro A del día del
// choque. Los números son los del boceto (_fuentes-ia/bocetos-mi-carro): si cambian, cambia lo que
// Joan aprobó.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLORES,
  COLOR_POR_DEFECTO,
  DOCUMENTOS,
  NO_ES_COPIA,
  carroLimpio,
  cambioLimpio,
  conMiCarro,
  debePrellenar,
  deRespaldo,
  descripcionDelCarro,
  diaSiguiente,
  diasEntre,
  esDeMiCarro,
  esFecha,
  estadoDelAceite,
  estadoDelCarro,
  estadoDelDocumento,
  fechaCorta,
  fechaEnPalabras,
  hoyEnColombia,
  kilometrajeConocido,
  kmDeTexto,
  miles,
  nombreDelArchivo,
  notaDelTresD,
  paraRespaldo,
  revisarPlaca,
  sinMiCarro,
  sumarDias,
  ultimoCambio,
} from '../js/mi-carro.js';
import { carroNuevo, carrosDelReporte, debeLeerLaPlaca, estadoDeLaPlaca, resumenDelCarro } from '../js/carros.js';

// El 25-nov-2026 a las 8:10 de la mañana en Bogotá: el día de los bocetos.
const DIA_DEL_BOCETO = new Date('2026-11-25T13:10:00Z');
const MAZDA = { marca: 'Mazda', linea: '3 (1ª gen BK) hatchback', carroceria: 'hatchback', medidas: { largo: 4485, ancho: 1750, alto: 1500, entreEjes: 2639 } };

function elRayo(cambios = {}) {
  return carroLimpio(
    {
      placa: 'hzk 482',
      linea: MAZDA,
      modelo: '2008',
      nombre: 'El Rayo',
      color: { clave: 'rojo' },
      fechas: { soat: { estado: 'fecha', fecha: '2026-12-18' }, tecno: { estado: 'fecha', fecha: '2027-03-03' }, seguro: { estado: 'fecha', fecha: '2026-11-09' } },
      kilometraje: { km: 82240, fecha: '2026-11-12' },
      aceite: [{ fecha: '2026-09-14', km: 78000, aceite: '5W-30 sintético', donde: 'Lubriteca de ejemplo', proximoKm: 83000 }],
      ...cambios,
    },
    { ahora: DIA_DEL_BOCETO },
  );
}

// --- Fechas ---------------------------------------------------------------------------------------

test('el día se cuenta en Colombia: las 10 de la noche del 2-dic en Bogotá son el 2-dic', () => {
  assert.equal(hoyEnColombia(new Date('2026-12-03T03:00:00Z')), '2026-12-02');
  assert.equal(hoyEnColombia(new Date('2026-12-03T05:00:00Z')), '2026-12-03');
});

test('una fecha tiene que existir en el calendario', () => {
  assert.ok(esFecha('2026-12-18'));
  assert.ok(esFecha('2028-02-29'));
  for (const mala of ['2026-02-31', '2027-02-29', '2026-2-3', '18/12/2026', '', null, 20261218, '1949-12-31', '2026-13-01']) assert.equal(esFecha(mala), false, String(mala));
});

test('los días entre dos fechas y el día siguiente cruzan meses, años y bisiestos', () => {
  assert.equal(diasEntre('2026-11-25', '2026-12-18'), 23);
  assert.equal(diasEntre('2026-11-25', '2027-03-03'), 98);
  assert.equal(diasEntre('2026-11-25', '2026-11-09'), -16);
  assert.equal(diaSiguiente('2026-12-31'), '2027-01-01');
  assert.equal(diaSiguiente('2028-02-28'), '2028-02-29');
  assert.equal(sumarDias('2027-01-05', -15), '2026-12-21');
});

test('las fechas se escriben como en el boceto, y los kilómetros con punto de miles', () => {
  assert.equal(fechaCorta('2026-12-18'), '18 dic. 2026');
  assert.equal(fechaCorta('2027-03-03'), '3 mar. 2027');
  assert.equal(fechaEnPalabras('2026-11-12', '2026-12-02'), '12 de noviembre');
  assert.equal(fechaEnPalabras('2025-11-12', '2026-12-02'), '12 de noviembre de 2025');
  assert.equal(miles(83000), '83.000');
  assert.equal(miles(760), '760');
  assert.equal(miles(1234567), '1.234.567');
});

// --- La placa y el carro --------------------------------------------------------------------------------

test('la placa: la de carro pasa, la de moto no (todavía no hay moto en 3D), la rara pasa con aviso', () => {
  assert.deepEqual(revisarPlaca('hzk 482'), { placa: 'HZK482', error: null, aviso: null });
  assert.equal(revisarPlaca('  ').error, 'Escribe la placa.');
  assert.match(revisarPlaca('ABC12D').error, /moto/);
  const rara = revisarPlaca('AB1234');
  assert.equal(rara.error, null);
  assert.match(rara.aviso, /No parece una placa colombiana/);
});

test('lo que se cuenta del carro: línea, modelo y color, en ese orden', () => {
  const carro = elRayo();
  assert.equal(descripcionDelCarro(carro), 'Mazda 3 (1ª gen BK) hatchback · 2008 · rojo');
  assert.equal(descripcionDelCarro({ ...carro, color: { clave: 'otro', nombre: 'Otro color', hex: '#123456' } }), 'Mazda 3 (1ª gen BK) hatchback · 2008');
  assert.equal(descripcionDelCarro({ placa: 'ABC123', color: COLORES[0] }), 'rojo');
});

test('el 3D dice lo que es: sin línea, medidas típicas; una van o un camión, que no tiene su forma', () => {
  assert.match(notaDelTresD({ linea: null }), /medidas típicas, no la copia de tu carro/);
  assert.equal(notaDelTresD(elRayo(), 'hatchback'), 'Es un hatchback con las medidas de tu línea, no la copia exacta. Se gira con el dedo.');
  assert.equal(notaDelTresD(elRayo(), 'sedán').startsWith('Es un hatchback'), true);
  const van = { linea: { marca: 'Chevrolet', linea: 'N300 (Cargo / Pasajeros)', carroceria: 'suv' } };
  assert.equal(notaDelTresD(van, 'van'), 'Tu Chevrolet N300 (Cargo / Pasajeros) todavía no tiene su forma en 3D: se dibuja como una camioneta (SUV), con sus medidas. Se gira con el dedo.');
  const camion = { linea: { marca: 'Kia', linea: 'K2700', carroceria: 'sedan' } };
  assert.match(notaDelTresD(camion, 'otro'), /se dibuja como un sedán/);
});

// --- Las fechas que se vencen -----------------------------------------------------------------------

test('las tres fechas del boceto: el SOAT en 23 días, la tecnomecánica en 98 y el seguro vencido hace 16', () => {
  const { documentos } = estadoDelCarro(elRayo(), DIA_DEL_BOCETO);
  const [soat, tecno, seguro] = documentos;
  assert.deepEqual([soat.tipo, soat.numero, soat.unidad, soat.detalle], ['pronto', '23', 'días', 'Vence el 18 dic. 2026']);
  assert.deepEqual([tecno.tipo, tecno.numero, tecno.unidad, tecno.detalle], ['al-dia', '98', 'días', 'Vence el 3 mar. 2027']);
  assert.deepEqual([seguro.tipo, seguro.numero, seguro.unidad, seguro.detalle], ['vencido', '16', 'días atrás', 'Venció el 9 nov. 2026']);
});

test('hoy, mañana y ayer se dicen como se dicen', () => {
  const [soat] = DOCUMENTOS;
  const hoy = '2026-12-02';
  assert.deepEqual(['numero', 'detalle'].map((k) => estadoDelDocumento(soat, { estado: 'fecha', fecha: hoy }, hoy)[k]), ['Hoy', 'Vence hoy, 2 dic. 2026']);
  assert.equal(estadoDelDocumento(soat, { estado: 'fecha', fecha: '2026-12-03' }, hoy).unidad, 'día');
  assert.equal(estadoDelDocumento(soat, { estado: 'fecha', fecha: '2026-12-01' }, hoy).unidad, 'día atrás');
  assert.equal(estadoDelDocumento(soat, { estado: 'fecha', fecha: '2027-01-01' }, hoy).tipo, 'pronto', '30 días todavía es pronto');
  assert.equal(estadoDelDocumento(soat, { estado: 'fecha', fecha: '2027-01-02' }, hoy).tipo, 'al-dia');
});

test('«No sé», «No tengo» y «Aún no le toca» no inventan una fecha', () => {
  const [soat, tecno, seguro] = DOCUMENTOS;
  const hoy = '2026-12-02';
  assert.equal(estadoDelDocumento(soat, { estado: 'no-se' }, hoy).detalle, 'Falta la fecha');
  assert.equal(estadoDelDocumento(seguro, { estado: 'no-tengo' }, hoy).tipo, 'no-tengo');
  assert.equal(estadoDelDocumento(tecno, { estado: 'no-le-toca' }, hoy).detalle, 'Dijiste que aún no le toca');
  assert.equal(estadoDelDocumento(soat, undefined, hoy).tipo, 'sin-fecha');
});

test('la portada: con algo vencido se empolva y lo dice; si no, lo que vence primero', () => {
  const vencido = estadoDelCarro(elRayo(), DIA_DEL_BOCETO);
  assert.equal(vencido.general, 'vencido');
  assert.equal(vencido.empolvado, true);
  assert.deepEqual(vencido.aviso, { tipo: 'vencido', texto: 'El seguro venció hace 16 días' });

  const sinSeguro = estadoDelCarro(elRayo({ fechas: { soat: { estado: 'fecha', fecha: '2026-12-18' }, tecno: { estado: 'fecha', fecha: '2027-03-03' }, seguro: { estado: 'no-tengo' } } }), DIA_DEL_BOCETO);
  assert.equal(sinSeguro.empolvado, false);
  assert.deepEqual(sinSeguro.aviso, { tipo: 'pronto', texto: 'El SOAT vence en 23 días' });
});

test('dos vencidos: manda el SOAT y se dice que hay más', () => {
  const carro = elRayo({ fechas: { soat: { estado: 'fecha', fecha: '2026-11-20' }, tecno: { estado: 'fecha', fecha: '2027-03-03' }, seguro: { estado: 'fecha', fecha: '2026-11-24' } } });
  assert.equal(estadoDelCarro(carro, DIA_DEL_BOCETO).aviso.texto, 'El SOAT venció hace 5 días (y 1 más)');
  const ayer = elRayo({ fechas: { soat: { estado: 'fecha', fecha: '2026-12-18' }, tecno: { estado: 'fecha', fecha: '2026-11-24' }, seguro: { estado: 'no-tengo' } } });
  assert.equal(estadoDelCarro(ayer, DIA_DEL_BOCETO).aviso.texto, 'La tecnomecánica venció ayer');
});

test('si falta una fecha, la portada la pide; si todo está lejos, dice cuál vence primero', () => {
  const sinNada = estadoDelCarro(carroLimpio({ placa: 'ABC123' }, { ahora: DIA_DEL_BOCETO }), DIA_DEL_BOCETO);
  assert.equal(sinNada.general, 'incompleto');
  assert.deepEqual(sinNada.aviso, { tipo: 'falta', texto: 'Falta la fecha del SOAT' });
  const sinTecno = estadoDelCarro(carroLimpio({ placa: 'ABC123', fechas: { soat: { estado: 'fecha', fecha: '2027-06-01' }, seguro: { estado: 'no-tengo' } } }, { ahora: DIA_DEL_BOCETO }), DIA_DEL_BOCETO);
  assert.equal(sinTecno.aviso.texto, 'Falta la fecha de la tecnomecánica');
  const lejos = estadoDelCarro(carroLimpio({ placa: 'ABC123', fechas: { soat: { estado: 'fecha', fecha: '2027-03-25' }, tecno: { estado: 'no-le-toca' }, seguro: { estado: 'no-tengo' } } }, { ahora: DIA_DEL_BOCETO }), DIA_DEL_BOCETO);
  assert.equal(lejos.general, 'al-dia');
  assert.equal(lejos.empolvado, false);
  assert.deepEqual(lejos.aviso, { tipo: 'al-dia', texto: 'El SOAT vence en 120 días' });
});

// --- El aceite ------------------------------------------------------------------------------------------

test('el aceite del boceto: tocaba a los 83.000 y van 82.240: faltan 760 km', () => {
  const aceite = estadoDelAceite(elRayo(), '2026-11-25');
  assert.deepEqual([aceite.tipo, aceite.numero, aceite.unidad, aceite.detalle], ['pronto', '760', 'km', 'Toca a los 83.000 km']);
  assert.equal(aceite.nota, 'Aceite: con el kilometraje que pusiste el 12 de noviembre (82.240).');
});

test('el aceite pasado de kilómetros, o de fecha; manda el que llegue primero', () => {
  const pasado = estadoDelAceite(elRayo({ kilometraje: { km: 83240, fecha: '2026-11-24' } }), '2026-11-25');
  assert.deepEqual([pasado.tipo, pasado.numero, pasado.unidad, pasado.detalle], ['vencido', '240', 'km de más', 'Tocaba a los 83.000 km']);
  const porFecha = elRayo({ aceite: [{ fecha: '2026-06-01', km: 70000, proximoKm: 90000, proximaFecha: '2026-11-01' }] });
  const vencidoPorFecha = estadoDelAceite(porFecha, '2026-11-25');
  assert.deepEqual([vencidoPorFecha.tipo, vencidoPorFecha.numero, vencidoPorFecha.unidad, vencidoPorFecha.detalle], ['vencido', '24', 'días atrás', 'Tocaba el 1 nov. 2026']);
  assert.equal(estadoDelCarro(porFecha, DIA_DEL_BOCETO).aviso.texto, 'El seguro venció hace 16 días', 'el seguro vencido va antes que el aceite');
});

test('sin el próximo cambio la app no adivina cuándo toca', () => {
  const sinProximo = estadoDelAceite(elRayo({ aceite: [{ fecha: '2026-09-14', km: 78000 }] }), '2026-11-25');
  assert.equal(sinProximo.tipo, 'sin-proximo');
  assert.equal(sinProximo.detalle, 'Último cambio: 14 sep. 2026, a los 78.000 km');
  assert.equal(estadoDelAceite(elRayo({ aceite: [] }), '2026-11-25').tipo, 'sin-dato');
});

test('el último cambio y el kilometraje: el más reciente, y el mismo día el de más kilómetros', () => {
  const carro = { aceite: [{ fecha: '2026-01-10', km: 60000 }, { fecha: '2026-09-14', km: 78000 }, { fecha: '2026-09-14', km: 78100 }], kilometraje: { km: 70000, fecha: '2026-05-01' } };
  assert.equal(ultimoCambio(carro).km, 78100);
  assert.deepEqual(kilometrajeConocido(carro), { km: 78100, fecha: '2026-09-14' });
  assert.deepEqual(kilometrajeConocido({ ...carro, kilometraje: { km: 82240, fecha: '2026-11-12' } }), { km: 82240, fecha: '2026-11-12' });
});

test('los kilómetros se leen como los escribe la gente', () => {
  assert.equal(kmDeTexto('82.240'), 82240);
  assert.equal(kmDeTexto(' 82240 km '), 82240);
  assert.equal(kmDeTexto('1.234.567'), 1234567);
  assert.equal(kmDeTexto('0'), 0);
  for (const malo of ['', 'mucho', '82,240', '-5', '3.000.001', '12345678', null]) assert.equal(kmDeTexto(malo), null, String(malo));
});

test('un cambio de aceite sin fecha o sin kilómetros no se guarda; el próximo tiene que ser después', () => {
  assert.equal(cambioLimpio({ km: 1000 }, '2026-12-02'), null);
  assert.equal(cambioLimpio({ fecha: '2026-12-01' }, '2026-12-02'), null);
  assert.equal(cambioLimpio({ fecha: '2026-12-05', km: 1000 }, '2026-12-02'), null, 'un cambio del futuro no');
  const raro = cambioLimpio({ fecha: '2026-12-01', km: '78.000', proximoKm: 70000, proximaFecha: '2026-11-01' }, '2026-12-02');
  assert.deepEqual([raro.km, raro.proximoKm, raro.proximaFecha], [78000, null, null]);
});

// --- Lo que se guarda -----------------------------------------------------------------------------------

test('lo que se guarda va revisado campo por campo', () => {
  const carro = carroLimpio(
    {
      placa: 'abc 123',
      modelo: 1890,
      nombre: '  La\nNave\u0007  de   Juan, que es un nombre larguísimo de verdad  ',
      color: { clave: 'fucsia' },
      fechas: { soat: { estado: 'fecha', fecha: '2026-02-31' }, tecno: { estado: 'no-tengo' }, seguro: { estado: 'no-le-toca' } },
      kilometraje: { km: 5000, fecha: '2030-01-01' },
      registrado: 'no es una fecha',
    },
    { ahora: DIA_DEL_BOCETO },
  );
  assert.equal(carro.placa, 'ABC123');
  assert.equal(carro.modelo, null);
  assert.equal(carro.nombre, 'La Nave de Juan, que es un nom');
  assert.equal(carro.nombre.length, 30);
  assert.equal(carro.color, COLOR_POR_DEFECTO);
  assert.deepEqual(carro.fechas, { soat: { estado: 'no-se', fecha: null }, tecno: { estado: 'no-se', fecha: null }, seguro: { estado: 'no-se', fecha: null } });
  assert.equal(carro.kilometraje, null, 'un kilometraje del futuro no');
  assert.equal(carro.registrado, DIA_DEL_BOCETO.toISOString());
  assert.throws(() => carroLimpio({ placa: 'ABC12D' }), /moto/);
  assert.throws(() => carroLimpio({ placa: '' }), /Escribe la placa/);
});

test('el color propio se guarda con su código; el modelo puede ser el del año que viene', () => {
  const carro = carroLimpio({ placa: 'ABC123', color: { clave: 'otro', hex: '#ABCDEF' }, modelo: 2027 }, { ahora: DIA_DEL_BOCETO });
  assert.deepEqual(carro.color, { clave: 'otro', nombre: 'Otro color', hex: '#abcdef' });
  assert.equal(carro.modelo, 2027);
  assert.equal(carroLimpio({ placa: 'ABC123', modelo: 2028 }, { ahora: DIA_DEL_BOCETO }).modelo, null);
});

// --- La copia de respaldo ----------------------------------------------------------------------------------

test('la copia va y vuelve igual, sin la foto del 3D', () => {
  const carro = { ...elRayo(), imagen: new Blob(['png']) };
  const texto = paraRespaldo(carro, DIA_DEL_BOCETO);
  assert.doesNotMatch(texto, /imagen/);
  const vuelta = deRespaldo(texto, { ahora: new Date('2026-12-02T20:00:00Z') });
  const { imagen, actualizado, ...antes } = carro;
  const { actualizado: actualizadoDespues, ...despues } = vuelta;
  assert.deepEqual(despues, antes);
  assert.equal(actualizadoDespues, '2026-12-02T20:00:00.000Z');
  assert.equal(nombreDelArchivo(carro), 'mi-carro-HZK482.json');
});

test('un archivo que no es la copia no entra, y no le cambia nada a la página', () => {
  for (const malo of ['', 'hola', '[]', '{"app":"Otra","que":"mi-carro","version":1,"carro":{}}', '{"app":"Choque Claro","que":"reporte","version":1,"carro":{}}', 'x'.repeat(200001)]) {
    assert.throws(() => deRespaldo(malo), (e) => e.message === NO_ES_COPIA, malo.slice(0, 40));
  }
  assert.throws(() => deRespaldo('{"app":"Choque Claro","que":"mi-carro","version":2,"carro":{"placa":"ABC123"}}'), /más nueva/);
  const conTrampa = deRespaldo('{"app":"Choque Claro","que":"mi-carro","version":1,"carro":{"placa":"ABC123","__proto__":{"pirata":1},"nombre":"<img src=x onerror=alert(1)>"}}');
  assert.equal(conTrampa.pirata, undefined);
  assert.equal({}.pirata, undefined);
  // El nombre se guarda como texto: la pantalla lo pinta con textContent, nunca como HTML.
  assert.equal(conTrampa.nombre, '<img src=x onerror=alert(1)>');
});

// --- El día del choque ---------------------------------------------------------------------------------------

test('el carro A sale lleno solo en un reporte sin carros, sin sellar y que no es el ejemplo', () => {
  const carro = elRayo();
  assert.equal(debePrellenar({ id: 'r1' }, carro), true);
  assert.equal(debePrellenar({ id: 'r1', carros: [] }, carro), true);
  assert.equal(debePrellenar({ id: 'r1', carros: [carroNuevo('A', 'tuyo')] }, carro), false, 'lo que la persona ya decidió no se pisa');
  assert.equal(debePrellenar({ id: 'r1', sello: { numero: 'CC-1' } }, carro), false);
  assert.equal(debePrellenar({ id: 'r1', lugar: { origen: 'ejemplo' } }, carro), false);
  assert.equal(debePrellenar({ id: 'r1', croquis: { ejemplo: true } }, carro), false);
  assert.equal(debePrellenar({ id: 'r1' }, null), false);
  assert.equal(debePrellenar(null, carro), false);
});

test('el carro A lleva la placa y la línea de «Mi carro», y el expediente dice de dónde salió', () => {
  const carros = conMiCarro(carrosDelReporte({}), elRayo());
  const [a, b] = carros;
  assert.equal(a.placa.texto, 'HZK482');
  assert.equal(a.placa.fuente, 'mi-carro');
  assert.deepEqual(a.linea, MAZDA);
  assert.ok(esDeMiCarro(a));
  assert.deepEqual(b, carroNuevo('B', 'otro'));
  assert.deepEqual(estadoDeLaPlaca(a), { tipo: 'lista', texto: 'HZK482', detalle: 'Tomada de «Mi carro», donde la escribiste tú.' });
  assert.equal(debeLeerLaPlaca(a, 0), false, 'la placa ya se sabe: no se lee de la foto');
  assert.deepEqual(resumenDelCarro(a, { cuantas: 0, completa: false }).lineas, ['Sin fotos todavía', 'Placa HZK 482', 'Mazda 3 (1ª gen BK) hatchback']);
});

test('«No iba en este carro» deja el carro A vacío; lo escrito a mano no se toca', () => {
  const llenos = conMiCarro(carrosDelReporte({}), elRayo());
  const [a] = sinMiCarro(llenos);
  assert.equal(a.placa.texto, '');
  assert.equal(a.placa.fuente, null);
  assert.equal(a.linea, null);
  assert.equal(estadoDeLaPlaca(a).tipo, 'pendiente');
  const escrito = [{ ...carroNuevo('A', 'tuyo'), placa: { texto: 'XYZ987', fuente: 'escrita', lectura: null, intentos: [] } }];
  assert.deepEqual(sinMiCarro(escrito), escrito);
});
