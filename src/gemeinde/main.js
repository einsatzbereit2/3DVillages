// Öffentliche Variante für die Gemeindewebseite. Enthält ausschließlich öffentliche Kartendaten.
import { createApp } from '../core/app.js';

createApp({
  container: document.getElementById('app'),
  dataUrl: './data/scene.json',
  mode: 'gemeinde',
  title: 'Little Leopoldsdorf',
  subtitle: 'Der Ort als Miniatur im Browser',
});
