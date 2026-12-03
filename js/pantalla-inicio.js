// La portada: el choque en un botón enorme, el 123 a un toque y, debajo, lo demás. La eligió Joan
// (la A) el 25-nov-2026: casi siempre se va a abrir con calma, para aprender o preparar, y el día del
// choque hay que encontrar el botón sin leer.
//
// Solo muestra lo que ya existe. Las baldosas de «Practicar», «¿Muevo los carros?» y «Normas y
// señales» entran cuando sus pantallas estén hechas: una baldosa que no abre nada es una promesa.
//
// «Mi carro» entró el 2-dic-2026 (M1) como la B del boceto: con carro, su foto, su nombre, su placa
// y lo más urgente, debajo del choque y del 123, nunca encima. Sin carro, una baldosa.
import { abiertaDesdeInicio, esIOS } from './instalacion.js';
import { iniciarRenglonDelInicio } from './pantalla-reportes.js';
import { estadoDelCarro, placaParaMostrar, tituloDelCarro } from './mi-carro.js';
import { fotoEnPantalla } from './pantalla-mi-carro.js';

// El tiempo para que el teléfono alcance a abrir su ventana de llamar antes de cambiar de pantalla.
const ESPERA_DEL_123 = 600;

export function iniciarPantallaInicio(raiz, { reporte, abrir, sinSenal, miCarro, ventana = globalThis }) {
  const $ = (selector) => raiz.querySelector(selector);
  const renglon = iniciarRenglonDelInicio(raiz, { reporte, abrir });
  const fotoDelCarro = fotoEnPantalla($('#inicio-mi-carro-foto'), $('#inicio-mi-carro-sin-foto'));

  // «Hay heridos: llamar al 123» abre la llamada de una vez y deja detrás la pantalla de los heridos,
  // para que al volver la persona encuentre qué hacer mientras llegan.
  $('#inicio-123').addEventListener('click', () => {
    setTimeout(() => {
      ventana.location.hash = 'heridos';
    }, ESPERA_DEL_123);
  });

  $('#inicio-actualizar').addEventListener('click', (e) => {
    e.currentTarget.disabled = true;
    e.currentTarget.textContent = 'Actualizando…';
    sinSenal.actualizar();
  });

  function pintar() {
    const desdeInicio = abiertaDesdeInicio(ventana);
    $('#inicio-antes').hidden = desdeInicio;
    $('#inicio-agregar-detalle').textContent = esIOS(ventana.navigator) ? 'Abre sin señal, y Safari no borra lo tuyo' : 'Abre sin señal, en un toque';
    $('#inicio-nueva').hidden = !sinSenal.hayNueva();
  }
  sinSenal.alCambiar(pintar);

  // `carro`: undefined mientras no se sabe (no se pinta nada: ni la tarjeta ni la baldosa saltan),
  // null si no hay. Si la base de «Mi carro» no abre, sale la baldosa: su pantalla dice qué pasó.
  function pintarMiCarro(carro = miCarro.actual()) {
    $('#inicio-mi-carro').hidden = !carro;
    $('#inicio-mi-carro-nuevo').hidden = carro !== null;
    if (!carro) return;
    const e = estadoDelCarro(carro, new Date());
    fotoDelCarro.poner(carro.imagen, { polvo: e.empolvado });
    $('#inicio-mi-carro-nombre').textContent = tituloDelCarro(carro);
    $('#inicio-mi-carro-placa').textContent = placaParaMostrar(carro.placa);
    const aviso = $('#inicio-mi-carro-aviso');
    aviso.textContent = e.aviso.texto;
    aviso.className = `mc-aviso mc-aviso-${e.aviso.tipo}`;
  }
  miCarro.alCambiar((carro) => pintarMiCarro(carro));

  return {
    entrar() {
      pintar();
      pintarMiCarro();
      miCarro.cargar().then(
        (carro) => pintarMiCarro(carro),
        () => pintarMiCarro(null),
      );
      sinSenal.alVolverAlInicio();
      return renglon.entrar();
    },
    salir: () => renglon.salir(),
  };
}
