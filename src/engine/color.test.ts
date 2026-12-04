import test from 'node:test';
import assert from 'node:assert/strict';
import { computeHarmonies, hexToHsb, hexToRgb, hsbToHex, normalizeHex, rgbToHex } from './color';

test('hex normalization handles shorthand and invalid strings cleanly', () => {
  assert.equal(normalizeHex('#f0a'), '#FF00AA');
  assert.equal(normalizeHex('c84b31'), '#C84B31');
  assert.equal(normalizeHex('not-a-color'), '#1F1D1A');
});

test('RGB <-> HEX <-> HSB round-trip stays accurate', () => {
  const original = '#C84B31';
  const rgb = hexToRgb(original);
  assert.deepEqual(rgb, { r: 200, g: 75, b: 49 });
  assert.equal(rgbToHex(rgb), original);

  const hsb = hexToHsb(original);
  const back = hexToRgb(hsbToHex(hsb));
  assert.ok(Math.abs(back.r - rgb.r) <= 3);
  assert.ok(Math.abs(back.g - rgb.g) <= 3);
  assert.ok(Math.abs(back.b - rgb.b) <= 3);
});

test('computeHarmonies returns valid hex swatches across all palettes', () => {
  const h = computeHarmonies('#2D5B88');
  assert.equal(h.complementary.length, 2);
  assert.equal(h.analogous.length, 3);
  assert.equal(h.triadic.length, 3);
  assert.equal(h.shades.length, 5);
  for (const hex of [...h.complementary, ...h.analogous, ...h.triadic, ...h.shades]) {
    assert.match(hex, /^#[0-9A-F]{6}$/);
  }
});
