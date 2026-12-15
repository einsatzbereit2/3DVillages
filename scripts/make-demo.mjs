// Erzeugt ein erfundenes Demo-Dorf im Overpass-Format (data/<ort>/raw/osm.json),
// damit sich der Rest der Pipeline ohne Internet testen lässt.  →  npm run demo
import fs from 'node:fs';
import { makeProjection, mulberry32 } from './lib/geo.mjs';

import { loadPlace } from './lib/place.mjs';
const place = loadPlace();
const cfg = place.cfg;
const P = makeProjection(cfg.bbox);
const rng = mulberry32(42);
const rr = (a, b) => a + rng() * (b - a);

let nextId = 1000;
const els = [];
const geom = (pts) => pts.map(([x, z]) => { const [lat, lon] = P.unproject(x, z); return { lat, lon }; });
const way = (pts, tags) => els.push({ type: 'way', id: nextId++, tags, geometry: geom(pts) });
const node = (x, z, tags) => { const [lat, lon] = P.unproject(x, z); els.push({ type: 'node', id: nextId++, lat, lon, tags }); };
const rect = (cx, cz, w, d) => [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2], [cx - w / 2, cz - d / 2]];
const circle = (cx, cz, r, n = 28) => { const o = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; o.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return o; };

// Felder & Wald
way(rect(0, 0, 3600, 3400), { landuse: 'farmland' });
way(rect(0, 0, 1180, 760), { landuse: 'residential' });
way([[500, -420], [900, -420], [950, -250], [520, -230], [500, -420]], { natural: 'wood' });
way(rect(-250, 180, 110, 90), { leisure: 'park', name: 'Dorfpark (Demo)' });
way(circle(330, 330, 55), { natural: 'water' });
way(rect(-420, 100, 60, 40), { leisure: 'pitch', sport: 'soccer' });
way(rect(-420, 160, 24, 12), { leisure: 'pitch', sport: 'tennis' });
way(rect(-380, 160, 24, 12), { leisure: 'pitch', sport: 'tennis' });
way(rect(-340, 150, 28, 15), { leisure: 'pitch', sport: 'basketball' });
way(rect(-300, 150, 16, 12), { leisure: 'pitch', sport: 'beachvolleyball' });
way([[-440, 230], [-300, 215], [-300, 275], [-440, 260], [-440, 230]].map(([x, z]) => [x, z]), { amenity: 'parking' });
way(rect(-370, 330, 40, 20), { amenity: 'parking' });
way([[-200, 400], [-100, 395], [0, 405], [100, 398]], { natural: 'tree_row' });

// Bach
way([[-1700, 520], [-900, 470], [-300, 560], [300, 520], [900, 600], [1700, 540]], { waterway: 'stream', name: 'Demobach' });

// Straßennetz
const XS = [-450, -300, -150, 0, 150, 300, 450];
const ZS = [-240, -120, 0, 120, 240];
way([[-1700, 0], [-80, 0], [80, 0], [1700, 0]], { highway: 'tertiary', name: 'Hauptstraße' });
way([[0, -900], [0, 60], [0, 900]], { highway: 'secondary', name: 'Bahnstraße' });
// Schutzwege: liegen wie in OSM auf einem Punkt der Straße
node(-80, 0, { highway: 'crossing', crossing: 'uncontrolled', crossing_ref: 'zebra' });
node(80, 0, { highway: 'crossing', crossing: 'marked' });
node(0, 60, { highway: 'crossing', crossing: 'traffic_signals' });
const NAMES = ['Gartengasse', 'Feldgasse', 'Kirchengasse', 'Schulgasse', 'Wiesengasse', 'Lindengasse', 'Rosengasse'];
XS.filter((x) => x !== 0).forEach((x, i) => way([[x, -300], [x, 300]], { highway: 'residential', name: NAMES[i % NAMES.length] }));
const ZN = { '-240': 'Nordweg', '-120': 'Obere Dorfstraße', '120': 'Untere Dorfstraße', '240': 'Südweg' };
ZS.filter((z) => z !== 0).forEach((z) => way([[-520, z], [520, z]], { highway: 'residential', name: ZN[z] }));
way([[-1700, -380], [1700, -380]], { railway: 'rail' });
way([[0, -380], [0, -300]], { highway: 'service' });
way([[-420, 0], [-420, 100], [-300, 100]], { highway: 'footway' });
// Schnellstraße mit Mittelstreifen, Brücke darüber, Tunnel (Prüfung von Breite, Laternen, Deck, Portalen)
way([[-700, -440], [700, -440]], { highway: 'motorway', oneway: 'yes', lanes: '2' });
way([[700, -454], [-700, -454]], { highway: 'motorway', oneway: 'yes', lanes: '2' });
for (let x = -600; x <= 600; x += 60) node(x, -447, { highway: 'street_lamp' });
way([[100, -600], [100, -490]], { highway: 'tertiary' });
way([[100, -490], [100, -404]], { highway: 'tertiary', bridge: 'yes', layer: '1' });
way([[100, -404], [100, -300]], { highway: 'tertiary' });
way([[-300, -700], [-300, -640]], { highway: 'tertiary', tunnel: 'yes' });

// Häuser: je Zelle zwei Reihen entlang der Nord- und Südkante
let counter = {};
for (let xi = 0; xi < XS.length - 1; xi++) {
  for (let zi = 0; zi < ZS.length - 1; zi++) {
    if (rng() < 0.08) continue;
    const x0 = XS[xi], x1 = XS[xi + 1], z0 = ZS[zi], z1 = ZS[zi + 1];
    for (const [side, zc, street] of [['n', z0 + 17, ZN[z0] || 'Hauptstraße'], ['s', z1 - 17, ZN[z1] || 'Hauptstraße']]) {
      for (let x = x0 + 22; x < x1 - 16; x += rr(22, 28)) {
        const w = rr(9, 13), d = rr(7, 10);
        const tags = { building: rng() < 0.12 ? 'garage' : rng() < 0.15 ? 'apartments' : 'house' };
        if (tags.building !== 'garage') {
          counter[street] = (counter[street] || 0) + 1;
          tags['addr:street'] = street; tags['addr:housenumber'] = String(counter[street]);
          if (tags.building === 'apartments') tags['building:levels'] = String(3 + Math.floor(rng() * 2));
        }
        way(rect(x, zc, w, d), tags);
        if (rng() < 0.7) node(x + rr(-12, 12), zc + (side === 'n' ? -14 : 14) * rr(1, 1.3), { natural: 'tree' });
      }
    }
  }
}

// Besondere Gebäude
way(rect(45, -40, 14, 30), { building: 'church', name: 'Pfarrkirche (Demo)', height: '24', 'addr:street': 'Kirchengasse', 'addr:housenumber': '1' });
way(rect(-165, 38, 26, 16), { building: 'yes', amenity: 'fire_station', name: 'Feuerwehrhaus (Demo)', 'addr:street': 'Hauptstraße', 'addr:housenumber': '12', 'building:levels': '2' });
way(rect(110, 38, 30, 16), { building: 'yes', amenity: 'townhall', name: 'Gemeindeamt (Demo)', 'addr:street': 'Hauptstraße', 'addr:housenumber': '2', height: '11' });
way(rect(190, -35, 36, 18), { building: 'school', name: 'Volksschule (Demo)', 'building:levels': '3' });
way(rect(60, -360, 22, 8), { building: 'yes', name: 'Bahnhof (Demo)' });
way(rect(-620, 30, 40, 26), { building: 'industrial', name: 'Gewerbehalle (Demo)', 'building:levels': '1' });

// Bäume entlang der Hauptstraße
for (let x = -480; x <= 480; x += 24) { node(x, -6, { natural: 'tree' }); node(x + 8, 6, { natural: 'tree' }); }

// Hydranten alle ~110 m an den Straßen
for (const z of [0, -120, 120]) for (let x = -440; x <= 440; x += 110) node(x + rr(-8, 8), z + 4, { emergency: 'fire_hydrant', 'fire_hydrant:type': 'underground', 'fire_hydrant:diameter': '100' });
for (const x of [-300, 0, 300]) for (const z of [-200, 200]) node(x + 4, z, { emergency: 'fire_hydrant', 'fire_hydrant:type': 'pillar', 'fire_hydrant:diameter': '80' });
node(-165, 30, { amenity: 'fire_station', name: 'Feuerwehr (Demo)' });
way(rect(120, 60, 22, 14), { building: 'yes', amenity: 'police', name: 'Polizei (Demo)', 'building:levels': '2' });
node(200, 70, { amenity: 'restaurant', name: 'Gasthaus (Demo)' });
node(240, 80, { amenity: 'cafe', name: 'Café (Demo)' });
node(-100, 110, { tourism: 'museum', name: 'Heimatmuseum (Demo)' });
node(-250, 120, { historic: 'wayside_cross' });
node(300, 150, { tourism: 'picnic_site', name: 'Rastplatz (Demo)' });
node(-60, 70, { emergency: 'ambulance_station', name: 'Rettung (Demo)' });
way(rect(-20, -60, 20, 14), { building: 'yes', amenity: 'pharmacy', name: 'Apotheke (Demo)' });
way(rect(60, -60, 20, 14), { building: 'yes', amenity: 'doctors', name: 'Dr. Muster (Demo)' });
node(60, -60, { amenity: 'dentist', name: 'Zahnarzt (Demo)' });
node(40, 90, { emergency: 'siren' });
node(-300, 8, { emergency: 'phone' });

// Friedhof, Spielplatz, Haltestellen, Laternen, Service-Punkte, ein Geschäft
way(rect(-700, -500, 260, 160), { landuse: 'industrial' });
way(rect(-600, 250, 140, 110), { landuse: 'commercial' });
way(rect(560, 300, 300, 200), { leisure: 'golf_course', name: 'Golfplatz (Demo)' });
way(rect(600, 320, 20, 14), { golf: 'bunker' });
way(rect(580, 360, 220, 40), { golf: 'fairway' });
way(rect(790, 372, 16, 16), { golf: 'green' });
way(rect(570, 364, 8, 8), { golf: 'tee' });
way(rect(-330, 330, 150, 90), { landuse: 'allotments', name: 'Kleingärten (Demo)' });
way(rect(380, -520, 180, 110), { landuse: 'landfill', name: 'Deponie (Demo)' });
way(rect(-90, 300, 120, 70), { landuse: 'cemetery', name: 'Friedhof (Demo)' });
way(rect(95, 300, 60, 50), { leisure: 'playground', name: 'Spielplatz (Demo)' });
node(-20, 8, { highway: 'bus_stop', name: 'Hauptstraße (Demo)', route_ref: '250;251' });
node(20, -8, { highway: 'bus_stop', name: 'Hauptstraße (Demo)' });
node(300, 6, { highway: 'bus_stop', name: 'Schule (Demo)' });
node(60, -372, { railway: 'halt', name: 'Bahnhof (Demo)' });
node(112, 56, { emergency: 'defibrillator', description: 'Beim Gemeindeamt' });
node(-300, 60, { amenity: 'recycling', recycling_type: 'container' });
node(200, 20, { amenity: 'drinking_water' });
node(-200, 20, { amenity: 'toilets' });
node(80, 56, { amenity: 'charging_station', operator: 'Demo-Strom' });
node(150, 18, { amenity: 'pharmacy', name: 'Dorf-Apotheke (Demo)' });
node(250, 20, { amenity: 'school', name: 'Volksschule (Demo)' });
node(-250, -20, { amenity: 'kindergarten', name: 'Kindergarten (Demo)' });
node(120, -22, { shop: 'supermarket', name: 'Nahversorger (Demo)' });
node(-40, 24, { amenity: 'townhall', name: 'Gemeindeamt (Demo)' });
node(40, 24, { amenity: 'post_office', name: 'Postamt (Demo)' });
node(70, -24, { amenity: 'bank', name: 'Raiffeisenbank (Demo)' });
node(-70, 16, { amenity: 'restaurant', name: 'Gasthaus zur Linde (Demo)' });
node(10, 22, { shop: 'bakery', name: 'Bäckerei Muster (Demo)' });
for (const z of [0, 120, -120]) for (let x = -440; x <= 440; x += 40) node(x, z - 5, { highway: 'street_lamp' });
// Kleine Dinge (Etappe 56): Zäune, Hecke um den Park, Friedhofsmauer, Leitplanke, Bänke, Mistkübel, Poller
way([[-440, 16], [-300, 16]], { barrier: 'fence' });
way([[-140, -16], [-20, -16]], { barrier: 'fence', height: '1.8' });
way(rect(-250, 180, 116, 96), { barrier: 'hedge' });
way(rect(-90, 300, 126, 76), { barrier: 'wall' });
way([[-600, -432], [600, -432]], { barrier: 'guard_rail' });
for (const x of [-280, -250, -220]) node(x, 160, { amenity: 'bench' });
node(-250, 205, { amenity: 'bench', direction: '180' });
node(-235, 160, { amenity: 'waste_basket' });
way([[-30, 14], [-10, 14]], { barrier: 'bollard' });
node(30, 14, { barrier: 'bollard' });

fs.mkdirSync(place.raw, { recursive: true });
fs.writeFileSync(`${place.raw}/osm.json`, JSON.stringify({ version: 0.6, generator: 'make-demo', elements: els }));
console.log(`Demo-Daten geschrieben: ${els.length} Elemente → ${place.raw}/osm.json`);
