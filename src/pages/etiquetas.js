// app/etiquetas.html
// Elegir recolectas e imprimir sus etiquetas. La etiqueta en sí la arma
// src/labels/specimen-label.js; esta página solo elige cuáles y las ordena.
//
// Con ?c=CITTED-0001,CITTED-0002 las casillas vienen marcadas y la vista
// previa se genera sola: así otra página puede mandar directo a imprimir.
import { requireSession } from '../core/auth-guard.js';
import { renderHeader } from '../core/layout.js';
import { SPECIMEN_CODE } from '../core/paths.js';
import { showMessage, hideMessage } from '../core/messages.js';
import { listSpecimens, getSpecimensForLabels } from '../api/specimens.js';
import { fillSpecimenName } from '../specimens/specimen-name.js';
import { specimenLabel } from '../labels/specimen-label.js';

const { profile } = await requireSession();
// Sin pestaña marcada: "Etiquetas" todavía no está en el menú (NAV de layout.js).
renderHeader(profile, 'etiquetas');

const list = document.querySelector('#specimen-list');
const selectAll = document.querySelector('#select-all');
const generateButton = document.querySelector('#generate');
const printButton = document.querySelector('#print');
const message = document.querySelector('#labels-message');
const preview = document.querySelector('#label-preview');

// Una casilla por recolecta, en el orden del listado.
let boxes = [];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Códigos que trae la dirección. Los que no tienen el formato del código
// se ignoran: la dirección se puede escribir a mano o venir cortada.
function codesFromUrl() {
  const value = new URLSearchParams(window.location.search).get('c') ?? '';
  return value
    .split(',')
    .map((code) => code.trim())
    .filter((code) => SPECIMEN_CODE.test(code));
}

// "CITTED-0077  Mycena sp.": el nombre con la misma regla del listado y
// del detalle (specimen-name.js).
function specimenItem(specimen, checked) {
  const box = el('input');
  box.type = 'checkbox';
  box.value = specimen.code;
  box.checked = checked;
  box.addEventListener('change', updateSelectAll);

  const name = el('span', 'labels-picker__name');
  if (fillSpecimenName(name, specimen)) name.classList.add('labels-picker__name--science');

  const label = el('label', 'labels-picker__item');
  label.append(box, el('span', 'labels-picker__code', specimen.code), name);
  const item = el('li');
  item.append(label);
  return { item, box };
}

// "Seleccionar todas" marcada si están todas, a medias (indeterminate)
// si hay algunas: así se ve de un vistazo que la selección es parcial.
function updateSelectAll() {
  const checked = boxes.filter((box) => box.checked).length;
  selectAll.checked = boxes.length > 0 && checked === boxes.length;
  selectAll.indeterminate = checked > 0 && checked < boxes.length;
}

selectAll.addEventListener('change', () => {
  boxes.forEach((box) => (box.checked = selectAll.checked));
  updateSelectAll();
});

async function generate() {
  const codes = boxes.filter((box) => box.checked).map((box) => box.value);
  if (!codes.length) {
    showMessage(message, 'Seleccione al menos una recolecta.');
    return;
  }

  hideMessage(message);
  generateButton.disabled = true;
  printButton.disabled = true;
  preview.replaceChildren();
  preview.setAttribute('aria-busy', 'true');

  try {
    const specimens = await getSpecimensForLabels(codes);
    preview.replaceChildren(...specimens.map(specimenLabel));
    printButton.disabled = !specimens.length;
    if (!specimens.length) {
      showMessage(message, 'No se encontraron las recolectas seleccionadas.');
    }
  } catch (error) {
    // El detalle técnico queda en la consola (F12) para revisarlo.
    console.error('No se pudieron generar las etiquetas', error);
    showMessage(message, 'No se pudieron generar las etiquetas. Revise su conexión.');
  } finally {
    preview.removeAttribute('aria-busy');
    generateButton.disabled = false;
  }
}

generateButton.addEventListener('click', generate);
printButton.addEventListener('click', () => window.print());

async function loadList() {
  try {
    const specimens = await listSpecimens();
    const wanted = new Set(codesFromUrl());
    const items = specimens.map((specimen) => specimenItem(specimen, wanted.has(specimen.code)));
    boxes = items.map(({ box }) => box);
    list.replaceChildren(...items.map(({ item }) => item));

    if (!specimens.length) {
      showMessage(message, 'Todavía no hay recolectas registradas.', 'info');
      return;
    }

    selectAll.disabled = false;
    generateButton.disabled = false;
    updateSelectAll();

    // Con códigos válidos en la dirección, la vista previa sale sola.
    if (boxes.some((box) => box.checked)) generate();
  } catch (error) {
    console.error('No se pudo cargar el listado de recolectas', error);
    showMessage(message, 'No se pudo cargar el listado. Revise su conexión y recargue la página.');
  } finally {
    list.removeAttribute('aria-busy');
  }
}

loadList();
