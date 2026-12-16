// Mapa de la ficha pública: globito y círculo de la zona donde se encontró el
// hongo. El punto ya llega redondeado del servidor (PublicSpecimenService), así
// que el punto exacto no está ni en el mapa ni en los datos de la página.
import L from 'leaflet';
import { addTiles, pinIcon } from './map-base.js';

export function createAreaMap(element, { latitude, longitude, radius_km: radius }) {
  const center = [latitude, longitude];
  const map = L.map(element, {
    scrollWheelZoom: false,
    // En el celular, deslizar sobre el mapa baja la página; para moverlo se
    // usan dos dedos.
    dragging: !L.Browser.mobile,
    // Más cerca no tiene sentido: parecería que señala un lugar preciso.
    maxZoom: 13,
  });
  const circle = L.circle(center, {
    radius: radius * 1000,
    color: '#0d3996',
    weight: 2,
    fillOpacity: 0.12,
    interactive: false,
  });

  map.setView(center, 10);
  addTiles(map);
  circle.addTo(map);
  L.marker(center, { icon: pinIcon(), interactive: false, keyboard: false }).addTo(map);
  // Un nivel más lejos que el círculo: se ven los pueblos de alrededor.
  map.setView(center, Math.max(map.getBoundsZoom(circle.getBounds()) - 1, 8));
}
