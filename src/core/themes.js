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
    ground: '#e8e1cc', field: '#e3e0b6', urban: '#e6ddc9', green: '#cfe0a2', wood: '#aac98b', pitch: '#bad78f',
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
    ground: '#a9a692', field: '#bdb98c', urban: '#bdb8aa', green: '#8fae6a', wood: '#5f8250', pitch: '#7da35e',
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
    ground: '#d9d9d6', field: '#e2e2dc', urban: '#d4d4ce', green: '#cfdcc0', wood: '#b6c9a6', pitch: '#c4d6b3',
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

export const ALL_THEMES = { spielzeug, realistisch, einsatz };
