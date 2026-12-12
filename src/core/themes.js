// Themes: Farben (Palette) + Licht + Nebel + Himmel + Unschärfe.
// Die Welt kennt nur Klassen (Wand, Dach, Straße …); das Theme ordnet ihnen Farben zu und lässt sich
// zur Laufzeit wechseln. Jedes Theme ist ein eigener benannter Export, damit ein Build nur die Themes
// mitnimmt, die main.js tatsächlich übergibt (z. B. enthält der öffentliche Build kein Einsatz-Theme).

const light = (o) => ({
  hemiDay: 2.0, hemiNight: 0.7, sun: 4.4, moon: 1.2, exposure: 1.0,
  hemiSky: '#fff4e0', hemiGround: '#cfc4a8', sunDay: '#fff1d6', sunWarm: '#ff9a4d', moon_color: '#8fa6d8',
  ...o,
});

// Spielzeug: warme Miniatur, weiche Schatten, starke Tilt-Shift-Unschärfe
export const spielzeug = {
  id: 'spielzeug',
  label: 'Spielzeug',
  palette: {
    ground: '#e8e1cc', tunnel: '#2a2b30', landfill: '#cdbfa3', allot: '#bcd48a', field: '#e3e0b6', urban: '#e6ddc9', resi: '#efdcb8', comm: '#d9cde0', indus: '#c3cdd6', golf: '#a9d57a', fairway: '#c5e98f', tee: '#cdeb9a', ggreen: '#d6f2a3', green: '#cfe0a2', wood: '#aac98b', pitch: '#bad78f',
    cemetery: '#c3d9a4', playground: '#ecd9a0',
    parking: '#cdc7b6', court: '#d98e78', mark: '#ffffff', devices: ['#e4572e', '#f2b134', '#3a86c8', '#4caf6a', '#d2b46a'],
    water: '#9fd2dd', stream: '#8fc8d6',
    roads: ['#fffaf0', '#fbf6ea', '#f1ebdc', '#d9cfb6'], // Hauptstraße, Nebenstraße, Zufahrt, Weg
    rail: '#8f887b',
    walls: [
      ['#f4e9d2', '#efdfc4', '#f6ecda', '#ebdcc0', '#f1e5cd', '#eedfca'], // Wohnen
      ['#e3ddd2', '#d9d3c7', '#e8e2d6', '#d4cec2', '#dfd9cd', '#cfc9bd'], // Gewerbe/Industrie
      ['#f7f1e4', '#f2e9d6', '#faf5ea', '#efe5d0', '#f5eddc', '#f0e6d2'], // Öffentlich/Kirche
      ['#d8d2c6', '#cec8bc', '#dcd6ca', '#c9c3b7', '#d3cdc1', '#d6d0c4'], // Nebengebäude
    ],
    roofs: ['#c4573b', '#b04a33', '#9c4a3a', '#c9694a', '#8a5a4c', '#a35a44'],
    roofsGray: ['#a9a49a', '#9b968d', '#b3aea3', '#8f8a82'],
    treeTrunk: '#7a5a3e', treeCrown: '#8dbb70',
  },
  sky: { day: '#dfeaf0', night: '#0f1526', dusk: '#f0b48c' },
  fog: [2600, 7500],
  tilt: 1.0,
  light: light({}),
};

// Realistisch: gedeckte Farben, Asphalt, ruhigerer Himmel, kaum Unschärfe
export const realistisch = {
  id: 'realistisch',
  label: 'Realistisch',
  palette: {
    ground: '#a9a692', tunnel: '#2a2b30', landfill: '#8f8670', allot: '#86a35a', field: '#bdb98c', urban: '#bdb8aa', resi: '#c9b99a', comm: '#b3a8b8', indus: '#9fa8b0', golf: '#7fae58', fairway: '#9cc96f', tee: '#a4d078', ggreen: '#b0d983', green: '#8fae6a', wood: '#5f8250', pitch: '#7da35e',
    cemetery: '#86a06c', playground: '#b9a77c',
    parking: '#a8a69f', court: '#a56a58', mark: '#e6e6de', devices: ['#b8502f', '#c9993a', '#4d7aa3', '#5b8a4f', '#cdbb88'],
    water: '#5f8ea0', stream: '#6a98a8',
    roads: ['#6f6f6c', '#7d7d79', '#8a8984', '#b3a58a'],
    rail: '#5c5a56',
    walls: [
      ['#e9e0d0', '#e3d5bd', '#ece5d9', '#dccfb8', '#e6dac6', '#d9d1c3'],
      ['#c9c6bf', '#bdbab2', '#d1cec7', '#b3b0a8', '#c4c1ba', '#aeaba3'],
      ['#efe9dc', '#e8dfcb', '#f2ede3', '#e2d8c3', '#ebe3d2', '#e6dccb'],
      ['#b9b4a9', '#aeaa9f', '#c1bcb1', '#a6a196', '#b4afa4', '#bab5aa'],
    ],
    roofs: ['#9b4a37', '#7d3f30', '#5a4a45', '#6b5148', '#8a5a46', '#4a4a4c'],
    roofsGray: ['#7d7b76', '#6f6d68', '#8a8883', '#63615d'],
    treeTrunk: '#5a4632', treeCrown: '#5f8a4a',
  },
  sky: { day: '#b9d3e6', night: '#0b1020', dusk: '#e9a679' },
  fog: [3200, 9000],
  tilt: 0.3,
  light: light({ hemiDay: 1.7, sun: 4.0, hemiSky: '#f3f6fa', hemiGround: '#b5ad98', sunDay: '#fff4e2' }),
};

// Einsatz: ruhiger, heller Untergrund, klares Blau für Wasser, keine Unschärfe – damit Markierungen auffallen
export const einsatz = {
  id: 'einsatz',
  label: 'Einsatz (kontrastreich)',
  palette: {
    ground: '#d9d9d6', tunnel: '#2a2b30', landfill: '#cfcdc6', allot: '#d3d8c6', field: '#e2e2dc', urban: '#d4d4ce', resi: '#d6d1c4', comm: '#cbc7cf', indus: '#c1c7cd', golf: '#bccfa9', fairway: '#cadcb8', tee: '#d0e0c0', ggreen: '#d6e6c6', green: '#cfdcc0', wood: '#b6c9a6', pitch: '#c4d6b3',
    cemetery: '#c9d6bd', playground: '#dcd5bf',
    parking: '#c7c7c1', court: '#c9b4ab', mark: '#ffffff', devices: ['#a9aaa8', '#b9b9b5', '#999a98', '#c4c4c0', '#d8d3c0'],
    water: '#7fb4d6', stream: '#6fa6cc',
    roads: ['#ffffff', '#fbfbf8', '#f0f0ea', '#cfcfc2'],
    rail: '#6b6b6b',
    walls: [
      ['#ececea', '#e6e6e3', '#f0f0ee', '#e0e0dd', '#e9e9e6', '#e3e3e0'],
      ['#d3d3d0', '#cbcbc8', '#d9d9d6', '#c4c4c1', '#cfcfcc', '#c0c0bd'],
      ['#f6f6f4', '#f0f0ed', '#fafaf8', '#eaeae7', '#f3f3f1', '#eeeeeb'],
      ['#c7c7c4', '#bfbfbc', '#cdcdca', '#b8b8b5', '#c3c3c0', '#bcbcb9'],
    ],
    roofs: ['#8d8f94', '#7f8288', '#9a9da3', '#85888e', '#757880', '#a2a5ab'],
    roofsGray: ['#8d8f94', '#7f8288', '#9a9da3', '#85888e'],
    treeTrunk: '#6b5a47', treeCrown: '#9fbf8a',
  },
  sky: { day: '#e6ecf0', night: '#10151f', dusk: '#d9c3b0' },
  fog: [4000, 12000],
  tilt: 0.0,
  light: light({ hemiDay: 2.1, sun: 4.0, hemiSky: '#ffffff', hemiGround: '#d0d0cc', sunDay: '#fffaf0', sunWarm: '#ffc08a' }),
};

// Grau: einfarbiges Architekturmodell (Gips/Ton) – Form und Schatten statt Farbe
export const grau = {
  id: 'grau',
  label: 'Grau (Architekturmodell)',
  palette: {
    ground: '#c9c9c7', tunnel: '#2a2b30', landfill: '#bdbab2', allot: '#c7ceb8', field: '#d2d2d0', urban: '#c4c4c2', resi: '#cdc8bb', comm: '#c6c3cc', indus: '#bcc3cb', golf: '#b9c9a8', fairway: '#c6d6b6', tee: '#cbdbbc', ggreen: '#d1e0c2', green: '#cbcbc8', wood: '#b4b5b2', pitch: '#c1c2bf',
    cemetery: '#bebfbc', playground: '#cfcfcb',
    parking: '#b6b6b4', court: '#bdbdba', mark: '#f2f2f0', devices: ['#e6e6e3', '#d8d8d5', '#cdcdca', '#dfdfdc', '#c4c4c1'],
    water: '#a9adb0', stream: '#a0a5a9',
    roads: ['#e9e9e7', '#e1e1df', '#d8d8d6', '#cfcfcd'],
    rail: '#8f8f8d',
    walls: [
      ['#f0f0ee', '#eaeae8', '#f4f4f2', '#e5e5e3', '#eeeeec', '#e8e8e6'],
      ['#e2e2e0', '#dcdcda', '#e7e7e5', '#d6d6d4', '#e0e0de', '#d9d9d7'],
      ['#f6f6f4', '#f1f1ef', '#fafaf8', '#ececea', '#f4f4f2', '#efefed'],
      ['#d6d6d4', '#d0d0ce', '#dbdbd9', '#cacac8', '#d4d4d2', '#cdcdcb'],
    ],
    roofs: ['#9d9d9b', '#92928f', '#a6a6a4', '#8a8a88', '#989896', '#aaaaa8'],
    roofsGray: ['#8f8f8d', '#858583', '#999997', '#7e7e7c'],
    treeTrunk: '#8b8b88', treeCrown: '#b8b9b5',
  },
  sky: { day: '#e4e6e8', night: '#0f1218', dusk: '#cfc7c0' },
  fog: [3200, 9000],
  tilt: 0.3,
  light: light({ hemiDay: 1.8, sun: 4.0, hemiSky: '#f4f5f6', hemiGround: '#bdbdb8', sunDay: '#fff8ee' }),
};

// Foto: so nah an einem Luftbild, wie es ohne Bilddaten geht – natürliche Farbvielfalt, Bodenrauschen,
// weiche Verschattung (Ambient Occlusion, nur in der Stufe „Hoch“), keine Miniatur-Unschärfe.
export const foto = {
  ...realistisch,
  id: 'foto',
  label: 'Foto',
  fallback: 'realistisch', // leichterer Stil, wenn das Gerät „Foto“ nicht flüssig schafft (siehe quality.js)
  palette: {
    ...realistisch.palette,
    ground: '#b9b08f', field: '#c9c28a', green: '#8fae62', wood: '#4f7a3f', golf: '#6f9f4a', fairway: '#8dbd5e', tee: '#98c668', ggreen: '#a8d374',
    water: '#5f8794', stream: '#6f98a3',
    roads: ['#6f6f70', '#7c7c7c', '#8a8985', '#b4a98f'],
    treeTrunk: '#5e4a36', treeCrown: '#5c8a45',
    walls: [
      ['#efe6d2', '#e6d9bd', '#f3efe4', '#dcc9a6', '#e9ddd0', '#d9d2c4', '#f0dfc2', '#e4cdb5'],
      ['#cfcac0', '#bdb8ad', '#d9d5cb', '#a9a49a', '#c7c2b6', '#b6b1a4'],
      ['#f3eee2', '#ebe3d0', '#f7f3ea', '#e2d8c0', '#efe8d8', '#e8dfca'],
      ['#c5bfb2', '#b5afa2', '#cdc7ba', '#a8a295', '#bdb7aa', '#c0baad'],
    ],
    roofs: ['#b4553a', '#a24a34', '#8f4636', '#bf6444', '#7d5448', '#98543f', '#6e4a42', '#a85f48'],
  },
  sky: { day: '#c9dcec', night: '#0d1220', dusk: '#e8b08a' },
  fog: [2200, 6800],
  tilt: 0,
  detail: 1,
  ao: true,
  water: true, // Glanz und Wellen auf Wasserflächen
  clouds: true, // Himmelskuppel mit Wolken
  light: light({ hemiDay: 1.5, hemiNight: 0.6, sun: 4.8, exposure: 0.95, hemiSky: '#dbe7f4', hemiGround: '#8c8670', sunDay: '#fff0d8' }),
};

export const ALL_THEMES = { spielzeug, realistisch, grau, einsatz, foto };
