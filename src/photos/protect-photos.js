// Dificulta guardar las fotos desde las páginas públicas: sin menú de
// "Guardar imagen" (clic derecho o dejar el dedo encima) y sin arrastrarlas.
// El resto del menú sigue igual y el texto se puede copiar.
//
// Es una barrera para la mayoría, no una seguridad: una foto que se ve en la
// pantalla ya llegó al navegador, y un pantallazo no se puede impedir desde
// una página web.
const PHOTOS = '.gallery, .catalog-card__media, .home-mosaic';

export function protectPhotos() {
  for (const type of ['contextmenu', 'dragstart']) {
    document.addEventListener(type, (event) => {
      // La ficha quita la clase cuando hay sesión del equipo.
      if (!document.body.classList.contains('is-protected')) return;
      if (event.target.closest?.(PHOTOS)) event.preventDefault();
    });
  }
}
