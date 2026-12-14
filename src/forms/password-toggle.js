// Botón con un ojo para ver la contraseña mientras se escribe.
// El campo debe estar en <div class="field"> con <label for>, no dentro del
// <label>: si no, el texto del botón pasaría a ser parte del nombre del campo.

const ATTRS =
  'viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const EYE =
  '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
// El ícono muestra lo que hace el botón: ojo = mostrar, ojo tachado = ocultar.
const SHOW_ICON = `<svg ${ATTRS}>${EYE}</svg>`;
const HIDE_ICON = `<svg ${ATTRS}>${EYE}<path d="M4 4l16 16"/></svg>`;

export function addPasswordToggle(input) {
  const hadFocus = document.activeElement === input;

  const wrapper = document.createElement('div');
  wrapper.className = 'field__password';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'field__toggle';
  input.replaceWith(wrapper);
  wrapper.append(input, button);
  // Mover un campo en la página le quita el foco; puede tenerlo si la
  // persona empezó a escribir antes de que cargara este archivo.
  if (hadFocus) input.focus();

  // Con type="text" el navegador trataría la contraseña como texto normal:
  // mayúscula inicial en el celular y corrector, que puede enviarla a un
  // servicio externo.
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');

  function setVisible(visible) {
    // Al cambiar el type, el navegador puede mover el cursor. Solo se
    // devuelve si el campo tiene el foco: en Safari, setSelectionRange()
    // se lo daría aunque la persona esté en el botón.
    const { selectionStart, selectionEnd, selectionDirection } = input;
    input.type = visible ? 'text' : 'password';
    if (document.activeElement === input) {
      input.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
    }

    button.innerHTML = visible ? HIDE_ICON : SHOW_ICON;
    button.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
  }

  // Sin esto, al tocar el ojo el campo pierde el foco y en el celular se
  // cierra el teclado. Con Tab el botón sí recibe el foco.
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', () => setVisible(input.type === 'password'));
  // Al enviar vuelve a ocultarse: no queda a la vista mientras responde el
  // servidor y el navegador la reconoce como contraseña para guardarla.
  input.form?.addEventListener('submit', () => setVisible(false));

  setVisible(false);
}
