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

// Opciones comunes al SVG y al PNG: los dos tienen que ser el mismo QR.
const QR_OPTIONS = {
  // Nivel Q (recupera ~25 % del código): las etiquetas pueden mancharse
  // o doblarse en la colección y el QR tiene que seguir leyéndose.
  errorCorrectionLevel: 'Q',
  // 4 módulos de zona blanca alrededor, el mínimo que piden los lectores
  // para encontrar el código junto a otros elementos de la etiqueta.
  margin: 4,
  color: { dark: '#000000', light: '#ffffff' },
};

// QR como texto SVG. Vectorial para que se imprima nítido en cualquier tamaño.
export function qrSvg(text) {
  return QRCode.toString(text, { ...QR_OPTIONS, type: 'svg' });
}

// El SVG se convierte en elemento con DOMParser y no con innerHTML: así
// ningún texto se interpreta como HTML. Además el texto viene de la
// librería, no de datos que escribió alguien.
export function svgElement(svgText) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  return document.importNode(doc.documentElement, true);
}

// QR como PNG (data URL) para descargar. 1024 px alcanzan para imprimirlo
// nítido a unos 4 cm y para pegarlo en Word, que no siempre acepta SVG.
export function qrPngDataUrl(text) {
  return QRCode.toDataURL(text, { ...QR_OPTIONS, type: 'image/png', width: 1024 });
}
