// La placa del carro de Joan no va en git: el repositorio es público, y estuvo aquí hasta el 26-dic-2026, entera o con
// un número de menos, en pruebas, comentarios y LEEME (llegó del Taller de Pintura con el lector de placas). Aquí tampoco
// se puede escribir cuál es: se lee del archivo privado del Taller, que está fuera de git. Donde ese archivo no está (otra
// copia, otro PC), la prueba se salta.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LA_DE_VERDAD = path.resolve(RAIZ, '..', 'TallerPintura', 'pruebas', 'fotos-reconocer', 'captiva-joan.placa.txt');
const sinComparar = !fs.existsSync(LA_DE_VERDAD) || !fs.existsSync(path.join(RAIZ, '.git'));

test('la placa de Joan no está en nada de lo que va a git: de ejemplo se usa una inventada, HRX536', { skip: sinComparar }, () => {
  const placas = fs.readFileSync(LA_DE_VERDAD, 'utf8').match(/^[A-Z]{3}[0-9]{3}$/gm) || [];
  assert.ok(placas.length > 0, 'el archivo no trae ninguna placa');
  // Con cinco de los seis basta: una lectura cortada, o con el último número cambiado, deja adivinar la entera.
  const alguna = new RegExp(placas.map((p) => p.slice(0, 3) + '[ _-]?' + p.slice(3, 5)).join('|'), 'i');
  // También los archivos nuevos que git todavía no tiene: las pruebas se corren antes de guardar el commit.
  const lista = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: RAIZ, encoding: 'utf8' });
  const archivos = lista.split('\0').filter((a) => a && fs.existsSync(path.join(RAIZ, a)));
  assert.ok(archivos.length > 100, 'git no dio la lista');
  const esTexto = (a) => !/\.(glb|mp4|onnx|wasm|jpe?g|png|webp)$/i.test(a);
  const conPlaca = archivos.filter((a) => alguna.test(a) || (esTexto(a) && alguna.test(fs.readFileSync(path.join(RAIZ, a), 'utf8'))));
  assert.deepEqual(conPlaca, [], 'la placa de verdad está escrita en estos archivos: cambiarla por HRX536');
});
