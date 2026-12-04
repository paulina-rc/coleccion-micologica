// Generador del QR de las etiquetas de la colección.
import QRCode from 'qrcode';
import { PAGES, url } from '../core/paths.js';

// URL de la ficha pública que va dentro del QR. Tiene que ser absoluta:
// el lector del celular no conoce el sitio y una ruta relativa no abre nada.
// El dominio sale de window.location y la ruta de BASE_URL, así que al migrar
// al hosting de la UNED este archivo no cambia.
// Siempre código + qr_token, nunca un id interno: la etiqueta impresa
// no se puede corregir después.
export function profileUrl(code, qrToken) {
  if (!code || !qrToken) {
    throw new Error('No se puede generar el QR: falta el código de la recolecta o su clave QR.');
  }
  const path = url(PAGES.profile, { c: `${code}-${qrToken}` });
  return new URL(path, window.location.origin).href;
}

// QR como texto SVG. Vectorial para que se imprima nítido en cualquier tamaño.
export function qrSvg(text) {
  return QRCode.toString(text, {
    type: 'svg',
    // Nivel Q (recupera ~25 % del código): las etiquetas pueden mancharse
    // o doblarse en la colección y el QR tiene que seguir leyéndose.
    errorCorrectionLevel: 'Q',
    // 4 módulos de zona blanca alrededor, el mínimo que piden los lectores
    // para encontrar el código junto a otros elementos de la etiqueta.
    margin: 4,
    color: { dark: '#000000', light: '#ffffff' },
  });
}
