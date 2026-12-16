import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { readExif, describe, edgeLine } from './exif.js';

const jpeg = (exif) =>
  sharp(Buffer.alloc(30 * 20 * 3, 90), { raw: { width: 30, height: 20, channels: 3 } }).jpeg().withExif(exif).toBuffer();

test('reads camera, exposure, date and GPS from a JPEG', async () => {
  const buf = await jpeg({
    IFD0: { Make: 'Canon', Model: 'Canon EOS R6' },
    IFD2: { FNumber: '28/10', ExposureTime: '1/250', ISOSpeedRatings: '400', FocalLength: '35/1', DateTimeOriginal: '2026:11:02 17:42:10', LensModel: 'RF35mm F1.8 MACRO IS STM' },
    IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '42/1 21/1 3000/100', GPSLongitudeRef: 'W', GPSLongitude: '71/1 5/1 2400/100' },
  });
  const d = describe(readExif(buf));
  assert.equal(d.camera, 'Canon EOS R6'); // no doubled make
  assert.equal(d.lens, 'RF35mm F1.8 MACRO IS STM');
  assert.equal(d.aperture, 'f/2.8');
  assert.equal(d.shutter, '1/250');
  assert.equal(d.iso, 'ISO 400');
  assert.equal(d.focal, '35mm');
  assert.equal(d.date.iso, '2026-11-02T17:42');
  assert.ok(Math.abs(d.gps.lat - 42.35833) < 1e-4);
  assert.ok(d.gps.lon < -71);
  assert.equal(edgeLine(d), 'F/2.8  1/250  ISO400  35MM');
});

test('long exposures and prefixing make', async () => {
  const d = describe(readExif(await jpeg({ IFD0: { Make: 'SONY', Model: 'ILCE-7M4' }, IFD2: { ExposureTime: '25/10', FNumber: '8/1' } })));
  assert.equal(d.camera, 'SONY ILCE-7M4');
  assert.equal(d.shutter, '2.5s');
  assert.equal(d.aperture, 'f/8');
  assert.equal(d.iso, null); // missing stays missing
});

test('non-JPEG and EXIF-less input give empty results', async () => {
  assert.deepEqual(readExif(new Uint8Array([1, 2, 3])), {});
  const plain = await sharp(Buffer.alloc(300, 0), { raw: { width: 10, height: 10, channels: 3 } }).jpeg().toBuffer();
  assert.equal(describe(readExif(plain)).camera, null);
});
