// El carro de «Mi carro» en 3D: el carro nuevo del Taller (generico/carro-nuevo.js) con la luz, la
// pose y la sombra del boceto que aprobó Joan el 25-nov (_fuentes-ia/bocetos-mi-carro/carro.html).
// Se gira con el dedo y no se toca nada: marcar daños es del paso 6.
//
// Dos usos. Verlo mientras se elige el color y el nombre (`mostrar`), y sacarle la foto que pintan la
// portada, «Su estado» y el paso 5 (`foto`): un PNG con fondo transparente, siempre en la pose del
// boceto. La portada pinta esa foto y no el 3D: abrir la app no puede costar armar un carro de
// cientos de miles de triángulos cada vez.
//
// El fondo es transparente: lo pone la tarjeta (css, .mi-carro-tarjeta), igual en el 3D y en la foto.
// Se dibuja solo cuando algo cambia (el dedo, el color, el tamaño), no sesenta veces por segundo.
import * as THREE from 'three';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { construirCarroNuevo } from './generico/carro-nuevo.js';

export const SIN_3D_MI_CARRO = 'Este navegador no puede mostrar el carro en 3D. Tu carro se guarda igual, sin el dibujo.';

// La pose del boceto: de tres cuartos por delante, un poco desde arriba. `distancia` acerca la
// cámara sobre lo que encuadraría el carro entero con holgura (2,25 veces su lado más largo).
const LENTE = 26;
const ANGULO = -0.92;
const ALTO_DE_LA_CAMARA = 0.95;
const DISTANCIA = 0.7;
// La foto: la proporción del boceto (1200 × 760), del tamaño que se ve nítido a lo ancho de un
// iPhone sin pasar de unos 400 KB.
export const FOTO = { ancho: 960, alto: 608 };

function sombraDeContacto() {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 256;
  const x = lienzo.getContext('2d');
  const g = x.createRadialGradient(128, 128, 20, 128, 128, 126);
  g.addColorStop(0, 'rgba(20,24,29,.55)');
  g.addColorStop(0.6, 'rgba(20,24,29,.25)');
  g.addColorStop(1, 'rgba(20,24,29,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(lienzo);
}

function liberar(objeto) {
  objeto.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const materiales = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of materiales) {
      for (const clave of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'alphaMap']) m[clave]?.dispose?.();
      m.dispose();
    }
  });
}

export function crearVisorDeMiCarro(lienzo) {
  let renderizador;
  try {
    renderizador = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true });
  } catch {
    throw new Error(SIN_3D_MI_CARRO);
  }
  const proporcion = () => Math.min(globalThis.devicePixelRatio || 1, 2);
  renderizador.setPixelRatio(proporcion());
  renderizador.setClearColor(0x000000, 0);
  renderizador.toneMapping = THREE.ACESFilmicToneMapping;
  renderizador.toneMappingExposure = 1.05;

  const escena = new THREE.Scene();
  function crearEntorno() {
    if (escena.environment) escena.environment.dispose();
    const pmrem = new THREE.PMREMGenerator(renderizador);
    escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }
  crearEntorno();
  escena.add(new THREE.HemisphereLight(0xffffff, 0x3a4048, 0.6));
  const sol = new THREE.DirectionalLight(0xffffff, 1.1);
  sol.position.set(3, 6, -4);
  escena.add(sol);
  const relleno = new THREE.DirectionalLight(0xffffff, 0.4);
  relleno.position.set(-4, 1.5, 5);
  escena.add(relleno);

  const camara = new THREE.PerspectiveCamera(LENTE, FOTO.ancho / FOTO.alto, 0.1, 60);
  const controles = new OrbitControls(camara, lienzo);
  controles.enablePan = false;
  controles.enableDamping = false;
  // Sin acercar: en el computador, la rueda del ratón sobre el carro se robaba el bajar la página.
  controles.enableZoom = false;
  controles.minPolarAngle = 0.25;
  controles.maxPolarAngle = Math.PI / 2 - 0.04; // nunca por debajo del piso
  controles.addEventListener('change', () => pedirCuadro());

  const texturaDeSombra = sombraDeContacto();
  const estado = { carro: null, sombra: null, clave: null, forma: null, cuadro: 0, pausado: false, ancho: 0, alto: 0, pose: null, destruido: false };

  function pedirCuadro() {
    if (estado.cuadro || estado.pausado || estado.destruido) return;
    estado.cuadro = requestAnimationFrame(() => {
      estado.cuadro = 0;
      renderizador.render(escena, camara);
    });
  }

  // La pose del boceto para el carro que esté puesto: dónde va la cámara y hacia dónde mira.
  function poseDelBoceto() {
    const caja = new THREE.Box3().setFromObject(estado.carro.grupo);
    const tamano = caja.getSize(new THREE.Vector3());
    const centro = caja.getCenter(new THREE.Vector3());
    const r = Math.max(tamano.x, tamano.z) * 2.25 * DISTANCIA;
    return {
      caja,
      tamano,
      mira: new THREE.Vector3(centro.x, centro.y - 0.03, centro.z),
      posicion: new THREE.Vector3(centro.x + Math.cos(ANGULO) * r, centro.y + ALTO_DE_LA_CAMARA, centro.z + Math.sin(ANGULO) * r),
      radio: r,
    };
  }

  function ajustarTamano() {
    const caja = lienzo.getBoundingClientRect();
    const ancho = Math.round(caja.width);
    const alto = Math.round(caja.height);
    // Oculto mide cero: se espera a que se vea.
    if (!ancho || !alto || (ancho === estado.ancho && alto === estado.alto)) return;
    estado.ancho = ancho;
    estado.alto = alto;
    renderizador.setPixelRatio(proporcion());
    renderizador.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    pedirCuadro();
  }
  const observador = new ResizeObserver(ajustarTamano);
  observador.observe(lienzo);

  // En Android, al irse a otra app y volver, Chrome puede tirar el contexto WebGL: three.js lo
  // recupera, pero el entorno se pierde y nadie pide un cuadro nuevo (pasó en el taller).
  const alRecuperar = () => {
    crearEntorno();
    pedirCuadro();
  };
  lienzo.addEventListener('webglcontextrestored', alRecuperar);

  function quitarElCarro() {
    if (estado.carro) {
      escena.remove(estado.carro.grupo);
      liberar(estado.carro.grupo);
      estado.carro = null;
    }
    if (estado.sombra) {
      escena.remove(estado.sombra);
      estado.sombra.geometry.dispose();
      estado.sombra.material.dispose();
      estado.sombra = null;
    }
  }

  function aLaPose() {
    if (!estado.pose) return;
    camara.position.copy(estado.pose.posicion);
    controles.target.copy(estado.pose.mira);
    controles.update();
    pedirCuadro();
  }

  function pausar() {
    estado.pausado = true;
    if (estado.cuadro) cancelAnimationFrame(estado.cuadro);
    estado.cuadro = 0;
  }

  return {
    // Pone el carro: su carrocería y sus medidas (la línea del catálogo, o las típicas), su color y
    // su placa. Si nada cambió, no lo vuelve a armar: armarlo cuesta medio segundo en un teléfono.
    // `girarALaPose`: deja la cámara en la pose del boceto (al entrar). Al cambiar solo el color, el
    // carro queda como lo dejó el dedo. Devuelve si lo armó.
    mostrar({ carroceria = 'sedan', medidas = null, color = '#8b9096', placa = '' } = {}, { girarALaPose = false } = {}) {
      if (estado.destruido) return false;
      const forma = JSON.stringify([carroceria, medidas, placa]);
      const clave = JSON.stringify([forma, color]);
      if (clave === estado.clave) {
        if (girarALaPose) aLaPose();
        return false;
      }
      const mismaForma = forma === estado.forma;
      quitarElCarro();
      estado.carro = construirCarroNuevo({ colorBase: new THREE.Color(color).getHex(), carroceria, medidas: medidas || undefined, placa });
      escena.add(estado.carro.grupo);
      estado.clave = clave;
      estado.forma = forma;
      const pose = poseDelBoceto();
      estado.pose = pose;
      const sombra = new THREE.Mesh(
        new THREE.PlaneGeometry(pose.tamano.x * 1.25, pose.tamano.z * 1.5),
        new THREE.MeshBasicMaterial({ map: texturaDeSombra, transparent: true, depthWrite: false }),
      );
      sombra.rotation.x = -Math.PI / 2;
      sombra.position.set(pose.mira.x, pose.caja.min.y + 0.004, pose.mira.z);
      escena.add(sombra);
      estado.sombra = sombra;
      controles.target.copy(pose.mira);
      if (girarALaPose || !mismaForma) camara.position.copy(pose.posicion);
      controles.update();
      ajustarTamano();
      pedirCuadro();
      return true;
    },

    aLaPose,

    // La foto para la portada: el carro puesto, en la pose del boceto, sin importar cómo lo dejó el
    // dedo. Se dibuja en el mismo lienzo a otro tamaño y se copia en la misma tarea, antes de que el
    // navegador pinte: la persona nunca ve ese cuadro. Devuelve un Blob PNG, o null sin carro.
    async foto() {
      if (!estado.carro || estado.destruido) return null;
      const pose = estado.pose;
      const camaraDeFoto = new THREE.PerspectiveCamera(LENTE, FOTO.ancho / FOTO.alto, 0.1, 60);
      camaraDeFoto.position.copy(pose.posicion);
      camaraDeFoto.lookAt(pose.mira);
      const copia = document.createElement('canvas');
      copia.width = FOTO.ancho;
      copia.height = FOTO.alto;
      if (estado.cuadro) {
        cancelAnimationFrame(estado.cuadro);
        estado.cuadro = 0;
      }
      renderizador.setPixelRatio(1);
      renderizador.setSize(FOTO.ancho, FOTO.alto, false);
      renderizador.render(escena, camaraDeFoto);
      copia.getContext('2d').drawImage(lienzo, 0, 0);
      renderizador.setPixelRatio(proporcion());
      // Con el lienzo oculto (la foto que se rehace desde «Su estado») no hay nada que volver a
      // pintar: se pinta cuando se vea, al medirlo.
      if (estado.ancho) {
        renderizador.setSize(estado.ancho, estado.alto, false);
        renderizador.render(escena, camara);
      }
      return new Promise((resolver) => copia.toBlob((blob) => resolver(blob), 'image/png'));
    },

    pausar,
    reanudar() {
      estado.pausado = false;
      ajustarTamano();
      pedirCuadro();
    },
    destruir() {
      if (estado.destruido) return;
      pausar();
      estado.destruido = true;
      observador.disconnect();
      lienzo.removeEventListener('webglcontextrestored', alRecuperar);
      controles.dispose();
      quitarElCarro();
      texturaDeSombra.dispose();
      escena.environment?.dispose();
      renderizador.dispose();
      // Safari deja pocos contextos WebGL vivos a la vez: este se suelta ya, no cuando el recolector
      // quiera. La pantalla pone un lienzo nuevo para el próximo.
      renderizador.forceContextLoss();
    },
    // Para las pruebas en el navegador.
    hayCarro: () => !!estado.carro,
  };
}
