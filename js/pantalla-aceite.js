// «Aceite» (M1, 2-dic-2026): el último cambio, los anteriores y lo que dice el manual, todo escrito
// por la persona. La app no recomienda un aceite: no tiene los manuales verificados, y un consejo
// equivocado daña un motor (el boceto del 25-nov lo dice así: «no te voy a adivinar»).
//
// Con el próximo cambio que trae el sticker del vidrio (en kilómetros o en fecha), «Su estado» dice
// cuánto falta (mi-carro.js, estadoDelAceite). Sin él, no lo adivina.
import { carroLimpio, esFecha, fechaCorta, hoyEnColombia, kmDeTexto, manualLimpio, miles, tituloDelCarro, ultimoCambio } from './mi-carro.js';
import { detalle } from './reporte-en-curso.js';

function el(etiqueta, clase = '', texto = null) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto !== null) e.textContent = texto;
  return e;
}

function fila(nombre, valor) {
  const div = el('div');
  div.append(el('dt', '', nombre), el('dd', '', valor));
  return div;
}

// Lo que el sticker dice del próximo: «83.000 km o 14 mar. 2027».
function proximoDe(cambio) {
  const partes = [cambio.proximoKm != null ? `${miles(cambio.proximoKm)} km` : '', cambio.proximaFecha ? fechaCorta(cambio.proximaFecha) : ''].filter(Boolean);
  return partes.join(' o ');
}

export function iniciarPantallaAceite(raiz, { miCarro }) {
  const $ = (selector) => raiz.querySelector(selector);
  const paso = raiz.ownerDocument.querySelector('#paso');
  const estado = { activa: false, quitando: null };

  function aviso(id, texto) {
    const p = $('#' + id);
    p.textContent = texto || '';
    p.hidden = !texto;
  }

  async function guardarCarro(datos) {
    const carro = miCarro.actual();
    await miCarro.guardar({ ...carroLimpio(datos), imagen: carro?.imagen ?? null });
    pintar(miCarro.actual());
  }

  function pintar(carro) {
    $('#aceite-sin-carro').hidden = !!carro;
    $('#aceite-con-carro').hidden = !carro;
    if (!carro) return;
    paso.textContent = `Aceite · ${tituloDelCarro(carro)}`;
    estado.quitando = null;
    const ultimo = ultimoCambio(carro);
    $('#aceite-ninguno').hidden = !!ultimo;
    $('#aceite-ultimo').hidden = !ultimo;
    $('#aceite-quitar-ultimo').hidden = !ultimo;
    $('#aceite-quitar-ultimo').textContent = 'Quitar el último cambio';
    if (ultimo) {
      const filas = [fila('Fecha', fechaCorta(ultimo.fecha)), fila('Kilometraje', `${miles(ultimo.km)} km`)];
      if (ultimo.aceite) filas.push(fila('Aceite', ultimo.aceite));
      if (ultimo.donde) filas.push(fila('Dónde', ultimo.donde));
      filas.push(fila('El próximo', proximoDe(ultimo) || 'Sin anotar'));
      $('#aceite-ultimo').replaceChildren(...filas);
    }
    const nombre = carro.linea ? `del ${carro.linea.marca} ${carro.linea.linea}${carro.modelo ? ' ' + carro.modelo : ''}` : 'de tu carro';
    $('#aceite-cual-texto').textContent = `La app no tiene el manual ${nombre}, y no te va a adivinar: un aceite equivocado daña un motor. Míralo en el manual del propietario o en la tapa del aceite del motor.`;
    pintarManual(carro.manual);
    pintarHistorial(carro, ultimo);
  }

  function pintarManual(manual) {
    $('#aceite-manual-dice').hidden = !manual;
    $('#aceite-manual-escribir').textContent = manual ? 'Cambiar lo que dice mi manual' : 'Escribir lo que dice mi manual';
    if (!manual) return;
    const partes = [manual.grado && `Grado ${manual.grado}`, manual.norma && `norma ${manual.norma}`, manual.litros && `${manual.litros} litros`].filter(Boolean);
    $('#aceite-manual-texto').textContent = partes.join(', ') || 'Sin el grado ni la norma';
    $('#aceite-manual-pagina').textContent = `${manual.pagina ? `Manual del propietario, página ${manual.pagina}. ` : ''}Lo escribiste tú.`;
  }

  // Los anteriores, del más nuevo al más viejo. Quitar pide dos toques: un dedo que se resbala no
  // borra un cambio.
  function pintarHistorial(carro, ultimo) {
    const anteriores = carro.aceite.filter((c) => c !== ultimo).reverse();
    $('#aceite-historial-titulo').hidden = !anteriores.length;
    $('#aceite-historial').replaceChildren(
      ...anteriores.map((cambio) => {
        const li = el('li', 'mc-historial-fila');
        const texto = el('span');
        texto.append(el('b', '', fechaCorta(cambio.fecha)), el('small', '', [`${miles(cambio.km)} km`, cambio.aceite, cambio.donde].filter(Boolean).join(' · ')));
        const quitar = el('button', 'boton boton-claro boton-chico', 'Quitar');
        quitar.type = 'button';
        quitar.addEventListener('click', () => quitarCambio(cambio, quitar));
        li.append(texto, quitar);
        return li;
      }),
    );
  }

  async function quitarCambio(cambio, boton) {
    if (estado.quitando !== cambio) {
      estado.quitando = cambio;
      boton.textContent = '¿Quitarlo? Toca otra vez';
      return;
    }
    estado.quitando = null;
    const carro = miCarro.actual();
    if (!carro) return;
    try {
      await guardarCarro({ ...carro, aceite: carro.aceite.filter((c) => c !== cambio) });
    } catch (error) {
      aviso('aceite-error', `No se pudo quitar (${detalle(error)}).`);
    }
  }

  $('#aceite-quitar-ultimo').addEventListener('click', (evento) => {
    const carro = miCarro.actual();
    const ultimo = carro && ultimoCambio(carro);
    if (ultimo) quitarCambio(ultimo, evento.currentTarget);
  });

  // --- Anotar un cambio ------------------------------------------------------------------------------

  $('#aceite-anotar').addEventListener('click', () => {
    const formulario = $('#aceite-formulario');
    formulario.hidden = !formulario.hidden;
    if (formulario.hidden) return;
    formulario.reset();
    const hoy = hoyEnColombia();
    $('#aceite-fecha').value = hoy;
    $('#aceite-fecha').max = hoy;
    aviso('aceite-formulario-error', '');
    $('#aceite-km').focus();
  });
  $('#aceite-cancelar').addEventListener('click', () => {
    $('#aceite-formulario').hidden = true;
  });

  // Lo que no cuadra se dice; no se arregla por detrás. Un próximo cambio antes de este volvería
  // «vencido» un aceite recién cambiado.
  function problemaDelCambio({ fecha, km, proximoTexto, proximoKm, proximaFecha }) {
    if (!esFecha(fecha)) return 'Pon la fecha del cambio.';
    if (fecha > hoyEnColombia()) return 'La fecha del cambio no puede ser después de hoy.';
    if (km === null) return 'Escribe los kilómetros que marcaba el tablero, solo el número: 78000 o 78.000.';
    if (proximoTexto && proximoKm === null) return 'Los kilómetros del próximo cambio, solo el número: 83000 u 83.000.';
    if (proximoKm !== null && proximoKm <= km) return 'El próximo cambio va con más kilómetros que este: revisa el sticker.';
    if (proximaFecha && (!esFecha(proximaFecha) || proximaFecha <= fecha)) return 'La fecha del próximo cambio va después de la de este.';
    return null;
  }

  $('#aceite-formulario').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const carro = miCarro.actual();
    if (!carro) return;
    const proximoTexto = $('#aceite-proximo-km').value.trim();
    const cambio = {
      fecha: $('#aceite-fecha').value,
      km: kmDeTexto($('#aceite-km').value),
      aceite: $('#aceite-que').value,
      donde: $('#aceite-donde').value,
      proximoKm: proximoTexto ? kmDeTexto(proximoTexto) : null,
      proximaFecha: $('#aceite-proxima-fecha').value || null,
    };
    const problema = problemaDelCambio({ ...cambio, proximoTexto });
    if (problema) {
      aviso('aceite-formulario-error', problema);
      return;
    }
    try {
      await guardarCarro({ ...carro, aceite: [...carro.aceite, cambio] });
    } catch (error) {
      aviso('aceite-formulario-error', `No se pudo guardar (${detalle(error)}).`);
      return;
    }
    $('#aceite-formulario').hidden = true;
  });

  // --- Lo que dice el manual ----------------------------------------------------------------------------

  $('#aceite-manual-escribir').addEventListener('click', () => {
    const formulario = $('#aceite-manual-formulario');
    formulario.hidden = !formulario.hidden;
    if (formulario.hidden) return;
    const m = miCarro.actual()?.manual || {};
    $('#manual-grado').value = m.grado || '';
    $('#manual-norma').value = m.norma || '';
    $('#manual-litros').value = m.litros || '';
    $('#manual-pagina').value = m.pagina || '';
    $('#manual-grado').focus();
  });
  $('#aceite-manual-cancelar').addEventListener('click', () => {
    $('#aceite-manual-formulario').hidden = true;
  });
  $('#aceite-manual-formulario').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const carro = miCarro.actual();
    if (!carro) return;
    const manual = manualLimpio({ grado: $('#manual-grado').value, norma: $('#manual-norma').value, litros: $('#manual-litros').value, pagina: $('#manual-pagina').value });
    try {
      await guardarCarro({ ...carro, manual });
    } catch (error) {
      aviso('aceite-error', `No se pudo guardar (${detalle(error)}).`);
      return;
    }
    $('#aceite-manual-formulario').hidden = true;
  });

  async function entrar() {
    estado.activa = true;
    aviso('aceite-error', '');
    $('#aceite-formulario').hidden = true;
    $('#aceite-manual-formulario').hidden = true;
    let carro;
    try {
      carro = await miCarro.cargar();
    } catch (error) {
      $('#aceite-sin-carro').hidden = true;
      $('#aceite-con-carro').hidden = true;
      aviso('aceite-error', `No se pudo abrir el lugar donde se guarda tu carro en este teléfono (${detalle(error)}).`);
      return;
    }
    if (estado.activa) pintar(carro);
  }

  function salir() {
    estado.activa = false;
  }

  return { entrar, salir, estado: () => estado };
}
