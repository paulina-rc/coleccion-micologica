// Lo que comparten el mapa del formulario (location-map.js) y el de la ficha
// pública (area-map.js).
// Leaflet (BSD-2, versión fija en package.json) dibuja el mapa y las
// imágenes del mapa (teselas) vienen de OpenStreetMap: gratis, sin clave
// ni tarjeta. Su política pide mostrar la atribución y no hacer
// descargas masivas; una página que carga un mapa a la vez la cumple.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '../css/map.css';

export function addTiles(map) {
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
}

// Marcador dibujado con CSS (map.css) en vez de la imagen de Leaflet:
// la imagen por defecto se pierde al compilar con Vite y así además
// lleva los colores UNED.
export function pinIcon() {
  return L.divIcon({
    className: 'map-pin',
    html: '<span></span>',
    iconSize: [28, 28],
    iconAnchor: [14, 28], // la punta del marcador queda sobre el punto
  });
}
