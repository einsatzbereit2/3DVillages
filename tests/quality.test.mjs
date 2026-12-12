// Tests für die automatische Anpassung an das Gerät (src/core/quality.js). Aufruf: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { weakDevice, nextStep } from '../src/core/quality.js';
import { foto, realistisch, spielzeug } from '../src/core/themes.js';

test('Gerät: Software-Grafik, WebGL 1, kleine Texturen und wenig Speicher gelten als schwach', () => {
  assert.equal(weakDevice({ renderer: 'Google SwiftShader' }), 'software');
  assert.equal(weakDevice({ renderer: 'llvmpipe (LLVM 15.0.7, 256 bits)' }), 'software');
  assert.equal(weakDevice({ renderer: 'Microsoft Basic Render Driver' }), 'software');
  assert.equal(weakDevice({ renderer: 'Adreno 610', webgl2: false }), 'webgl1');
  assert.equal(weakDevice({ renderer: 'Mali-400', maxTexture: 2048 }), 'texture');
  assert.equal(weakDevice({ renderer: 'Mali-G52', memory: 2 }), 'memory');
});
test('Gerät: normale Grafikkarten und unbekannte Angaben gelten als stark genug', () => {
  assert.equal(weakDevice({ renderer: 'ANGLE (AMD, AMD Radeon 860M Graphics, OpenGL ES 3.2)', maxTexture: 16384, memory: 8 }), '');
  assert.equal(weakDevice({ renderer: 'Apple GPU' }), '');
  assert.equal(weakDevice({ renderer: '', memory: undefined }), '');
});
test('Ruckeln: Hoch → Mittel → leichterer Stil → Niedrig → nichts mehr', () => {
  const ids = ['spielzeug', 'realistisch', 'foto', 'grau'];
  assert.deepEqual(nextStep({ level: 'hoch', theme: foto, themeIds: ids }), { level: 'mittel' });
  assert.deepEqual(nextStep({ level: 'mittel', theme: foto, themeIds: ids }), { theme: 'realistisch' });
  assert.deepEqual(nextStep({ level: 'mittel', theme: realistisch, themeIds: ids }), { level: 'niedrig' });
  assert.equal(nextStep({ level: 'niedrig', theme: realistisch, themeIds: ids }), null);
  assert.deepEqual(nextStep({ level: 'niedrig', theme: foto, themeIds: ids }), { theme: 'realistisch' });
});
test('Ruckeln: kein Stilwechsel nach „trotzdem“, ohne Ersatzstil oder wenn der Ersatz fehlt', () => {
  const ids = ['spielzeug', 'realistisch', 'foto'];
  assert.deepEqual(nextStep({ level: 'mittel', theme: foto, themeIds: ids, allowTheme: false }), { level: 'niedrig' });
  assert.deepEqual(nextStep({ level: 'mittel', theme: spielzeug, themeIds: ids }), { level: 'niedrig' });
  assert.deepEqual(nextStep({ level: 'mittel', theme: foto, themeIds: ['foto', 'grau'] }), { level: 'niedrig' });
});
test('Stile: jeder Ersatzstil existiert und ist selbst leichter (kein Kreis)', () => {
  assert.equal(foto.fallback, 'realistisch');
  assert.equal(realistisch.fallback, undefined);
});
