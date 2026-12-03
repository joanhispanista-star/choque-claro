// Dónde vive «Mi carro» en el teléfono: su propia base de IndexedDB, aparte de la de los reportes
// (reporte-bd.js). Aparte a propósito: agregarle un almacén a la base de los reportes obligaba a
// subirle la versión, y esa base ya tiene reportes de verdad en teléfonos de verdad.
//
// iOS cierra la base sin avisar cuando la página pasa a segundo plano: cada operación va por
// conexionViva, que reabre y repite (conexion-bd.js). La foto del 3D se guarda como bytes y no como
// Blob, por las fallas de Safari con los Blob en IndexedDB (también ahí).
//
// `crearMiCarroEnCurso` es lo que usan las pantallas: lee una vez, guarda, y avisa a quien escuche
// (la portada se repinta sola cuando se guarda el carro en otra pantalla).
import { aBlob, aBytes, conTope, conexionViva } from './conexion-bd.js';
import { ID } from './mi-carro.js';

export const NOMBRE_BD_MI_CARRO = 'choque-claro-mi-carro';
const VERSION_BD = 1;

function pedir(peticion) {
  return new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error || new Error('Falló la base de tu carro'));
  });
}

export function abrirBaseDeMiCarro({ indexedDB: fabrica = globalThis.indexedDB, nombre = NOMBRE_BD_MI_CARRO } = {}) {
  if (!fabrica) return Promise.reject(new Error('Este navegador no tiene dónde guardar tu carro (IndexedDB)'));
  const abrir = () =>
    new Promise((resolver, rechazar) => {
      let peticion;
      try {
        peticion = fabrica.open(nombre, VERSION_BD);
      } catch (e) {
        rechazar(e);
        return;
      }
      peticion.onupgradeneeded = () => {
        const bd = peticion.result;
        if (!bd.objectStoreNames.contains('carros')) bd.createObjectStore('carros', { keyPath: 'id' });
      };
      peticion.onerror = () => rechazar(peticion.error || new Error('No se pudo abrir la base de tu carro'));
      peticion.onblocked = () => rechazar(new Error('La base de tu carro está abierta en otra pestaña con una versión vieja: ciérrala'));
      peticion.onsuccess = () => resolver(peticion.result);
    });

  return conTope(abrir(), 10000).then((bd) => {
    const conexion = conexionViva(bd, abrir, { tope: 15000 });
    const almacen = (modo = 'readonly') => conexion.actual.transaction('carros', modo).objectStore('carros');
    return {
      leer: conexion.protegida(async () => {
        const fila = await pedir(almacen().get(ID));
        if (!fila) return null;
        return { ...fila, imagen: fila.imagen ? aBlob(fila.imagen) : null };
      }),
      // La foto se pasa a bytes ANTES de abrir la transacción: una transacción que espera una promesa
      // ajena se cierra sola. Si se cae la conexión, protegida repite esto entero, y se puede.
      guardar: conexion.protegida(async (carro) => {
        const imagen = carro.imagen ? await aBytes(carro.imagen) : null;
        await pedir(almacen('readwrite').put({ ...carro, id: ID, imagen }));
      }),
      borrar: conexion.protegida(() => pedir(almacen('readwrite').delete(ID))),
      cerrar: () => conexion.cerrar(),
    };
  });
}

export function crearMiCarroEnCurso({ abrir = () => abrirBaseDeMiCarro() } = {}) {
  let base = null;
  let actual;
  let cargado = false;
  const oyentes = new Set();

  async function laBase() {
    if (!base) base = abrir().catch((e) => {
      base = null;
      throw e;
    });
    return base;
  }

  function avisar() {
    for (const oyente of oyentes) {
      try {
        oyente(actual);
      } catch (e) {
        console.warn('Un oyente de «Mi carro» falló:', e);
      }
    }
  }

  return {
    // El carro guardado (o null). La primera vez lo lee de la base; después, de memoria, salvo que se
    // pida `deNuevo` (otra pestaña o el ícono pudieron cambiarlo).
    async cargar({ deNuevo = false } = {}) {
      if (cargado && !deNuevo) return actual;
      const bd = await laBase();
      actual = await bd.leer();
      cargado = true;
      return actual;
    },
    actual: () => (cargado ? actual : undefined),
    async guardar(carro) {
      const bd = await laBase();
      await bd.guardar(carro);
      actual = carro;
      cargado = true;
      avisar();
      return carro;
    },
    async borrar() {
      const bd = await laBase();
      await bd.borrar();
      actual = null;
      cargado = true;
      avisar();
    },
    alCambiar(oyente) {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
  };
}
