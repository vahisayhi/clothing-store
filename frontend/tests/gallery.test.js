import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultColor, galleryFor } from '../src/utils/gallery.js';

const images = [
  { id: 1, color: 'White' },
  { id: 2, color: 'White' },
  { id: 3, color: 'Black' },
  { id: 4, color: 'Black' },
  { id: 5, color: 'Grey' },
  { id: 6, color: null },
  { id: 7, color: null },
];
const ids = (list) => list.map((image) => image.id);

test('selecting White shows only the White images', () => {
  assert.deepEqual(ids(galleryFor(images, 'White')), [1, 2]);
});

test('selecting Black shows only the Black images', () => {
  assert.deepEqual(ids(galleryFor(images, 'Black')), [3, 4]);
});

test('selecting Grey shows only the Grey images', () => {
  assert.deepEqual(ids(galleryFor(images, 'Grey')), [5]);
});

test('a color without its own images falls back to the shared images', () => {
  assert.deepEqual(ids(galleryFor(images, 'Red')), [6, 7]);
});

test('a color with neither own nor shared images gives an empty gallery (placeholder fallback)', () => {
  const onlyOthers = images.filter((image) => image.color !== null);
  assert.deepEqual(galleryFor(onlyOthers, 'Red'), []);
  assert.deepEqual(galleryFor([], 'White'), []);
});

test('images of another color never appear', () => {
  for (const color of ['White', 'Black', 'Grey', 'Red']) {
    assert.ok(galleryFor(images, color).every((image) => image.color === color || image.color === null));
  }
  assert.ok(galleryFor(images, 'White').every((image) => image.color !== 'Black'));
});

test('a color with its own images does not include shared images', () => {
  assert.ok(galleryFor(images, 'White').every((image) => image.color === 'White'));
});

test('the original (deterministic) order is preserved', () => {
  const shuffled = [images[3], images[2], images[1], images[0]];
  assert.deepEqual(ids(galleryFor(shuffled, 'Black')), [4, 3]);
});

test('no selected color shows only shared images; a missing color field counts as shared', () => {
  assert.deepEqual(ids(galleryFor(images, null)), [6, 7]);
  assert.deepEqual(ids(galleryFor([{ id: 9 }], 'White')), [9]);
});

test('the default color is the first in-stock color, else the first, else null', () => {
  assert.equal(defaultColor({ colors: [{ name: 'White', inStock: false }, { name: 'Black', inStock: true }] }), 'Black');
  assert.equal(defaultColor({ colors: [{ name: 'White', inStock: false }] }), 'White');
  assert.equal(defaultColor({ colors: [] }), null);
});