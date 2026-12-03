// Dónde vive «Mi carro»: su propia base (no la de los reportes), la foto del 3D como bytes, y lo que
// pasa cuando iOS mata la conexión con la página abierta (se simula como la deja Safari: sin avisar).
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory } from 'fake-indexeddb';
import { NOMBRE_BD_MI_CARRO, abrirBaseDeMiCarro, crearMiCarroEnCurso } from '../js/mi-carro-bd.js';
import { NOMBRE_BD } from '../js/reporte-bd.js';
import { carroLimpio } from '../js/mi-carro.js';

const carro = carroLimpio({ placa: 'HZK482', nombre: 'El Rayo', color: { clave: 'rojo' } }, { ahora: new Date('2026-12-02T20:00:00Z') });

test('es otra base: la de los reportes no se toca', () => {
  assert.notEqual(NOMBRE_BD_MI_CARRO, NOMBRE_BD);
});

test('se guarda, se lee con su foto y se borra', async () => {
  const bd = await abrirBaseDeMiCarro({ indexedDB: new IDBFactory() });
  assert.equal(await bd.leer(), null);
  const foto = new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], { type: 'image/png' });
  await bd.guardar({ ...carro, imagen: foto });
  const leido = await bd.leer();
  assert.equal(leido.placa, 'HZK482');
  assert.equal(leido.nombre, 'El Rayo');
  assert.ok(leido.imagen instanceof Blob);
  assert.equal(leido.imagen.type, 'image/png');
  assert.deepEqual([...new Uint8Array(await leido.imagen.arrayBuffer())], [137, 80, 78, 71, 1, 2, 3]);
  await bd.guardar({ ...carro, nombre: 'La Nave', imagen: null });
  assert.equal((await bd.leer()).nombre, 'La Nave');
  assert.equal((await bd.leer()).imagen, null);
  await bd.borrar();
  assert.equal(await bd.leer(), null);
  bd.cerrar();
});

test('si iOS mata la conexión, se reabre y se guarda igual', async () => {
  const real = new IDBFactory();
  const abiertas = [];
  const fabrica = {
    open(...datos) {
      const peticion = real.open(...datos);
      peticion.addEventListener('success', () => abiertas.push(peticion.result));
      return peticion;
    },
  };
  const bd = await abrirBaseDeMiCarro({ indexedDB: fabrica });
  abiertas[abiertas.length - 1].transaction = () => {
    throw new DOMException('Connection to Indexed Database server lost. Refresh the page to try again', 'UnknownError');
  };
  await bd.guardar({ ...carro, imagen: null });
  assert.equal((await bd.leer()).placa, 'HZK482');
  assert.equal(abiertas.length, 2);
  bd.cerrar();
});

test('las pantallas comparten un solo carro en curso, y la portada se entera cuando cambia', async () => {
  const fabrica = new IDBFactory();
  let lecturas = 0;
  const abrir = async () => {
    const bd = await abrirBaseDeMiCarro({ indexedDB: fabrica });
    return { ...bd, leer: async () => (lecturas++, bd.leer()) };
  };
  const enCurso = crearMiCarroEnCurso({ abrir });
  assert.equal(enCurso.actual(), undefined, 'antes de cargar no se sabe');
  assert.equal(await enCurso.cargar(), null);
  await enCurso.cargar();
  assert.equal(lecturas, 1, 'la segunda vez sale de memoria');
  const vistos = [];
  const quitar = enCurso.alCambiar((c) => vistos.push(c?.placa ?? null));
  await enCurso.guardar(carro);
  assert.equal(enCurso.actual().placa, 'HZK482');
  await enCurso.cargar({ deNuevo: true });
  assert.equal(lecturas, 2);
  assert.equal(enCurso.actual().placa, 'HZK482');
  await enCurso.borrar();
  quitar();
  await enCurso.guardar(carro);
  assert.deepEqual(vistos, ['HZK482', null]);
});

test('si la base no abre, cargar falla (y la siguiente vez lo vuelve a intentar)', async () => {
  let intentos = 0;
  const enCurso = crearMiCarroEnCurso({
    abrir: async () => {
      intentos++;
      throw new Error('sin IndexedDB');
    },
  });
  await assert.rejects(enCurso.cargar(), /sin IndexedDB/);
  await assert.rejects(enCurso.cargar(), /sin IndexedDB/);
  assert.equal(intentos, 2);
});
