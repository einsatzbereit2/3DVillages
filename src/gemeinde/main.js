// Öffentliche Variante für die Gemeindewebseite. Enthält ausschließlich öffentliche Kartendaten.
// Ort, Titel und Standard-Stil kommen aus places/<ort>/place.json (siehe vite.config.js).
import { createApp } from '../core/app.js';
import { spielzeug, realistisch, grau, foto } from '../core/themes.js';

createApp({
  container: document.getElementById('app'),
  dataUrl: './data/scene.json',
  mode: 'gemeinde',
  title: __PLACE__.title,
  subtitle: __PLACE__.subtitle,
  themes: [spielzeug, realistisch, foto, grau],
  defaultTheme: __PLACE__.theme,
  ui: __PLACE__.ui,
  render: __PLACE__.render,
  events: __PLACE__.events, // Ereignisse mit Zeitraum (places/<ort>/events.json)
});
