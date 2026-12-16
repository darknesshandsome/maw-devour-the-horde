// Orthographic mesh baker for MAW. Combat uses the finished atlas.
// Model space is in hundredths of a collision radius. +X is the ship's bow.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { hulls, parts, mounts, cell, columns } = require('../models.js');
const { build, raster } = require('../hulls.js');
const clamp = (x, max = 1) => Math.max(0, Math.min(max, x));
const bytes = x => Math.round(clamp(x, 255));
const unit = (x, y, z) => {
  const m = Math.hypot(x, y, z) || 1;
  return [x / m, y / m, z / m];
};
const key = unit(-.32, -.83, .66), half = unit(key[0], key[1], key[2] + 1);
const fill = unit(.84, .51, .28);
const directions = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
function bake(mesh, extent, side = cell, samples = 3) {
  const size = side * samples, { z, id, normals, scale } = raster(mesh, extent, size);
  const count = side * side, color = new Float32Array(count * 4), relief = new Float32Array(count * 4);
  const radiance = new Float32Array(count * 3);
  const taps = directions.map(([u, v]) => [2.5, 8, 18, 35].map(r => {
    const dx = Math.round(u * r * scale);
    return { dx, offset: Math.round(v * r * scale) * size + dx };
  }));
  // A linear index alone wraps taps across the left/right silhouette.
  const height = (i, x, tap) => x + tap.dx < 0 || x + tap.dx >= size ? -Infinity : (z[i + tap.offset] ?? -Infinity);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = x + y * size, face = id[i];
    if (face < 0) continue;
    const j = Math.floor(x / samples) + Math.floor(y / samples) * side;
    const [nx, ny, nz] = normals[face], mat = mesh[face][3];
    let occlusion = 0, edge = 0;
    for (const [a, b, c, d] of taps) {
      const near = height(i, x, a) - z[i];
      if (near < -4) edge += .125;
      occlusion += clamp(Math.max(0, near / 7, (height(i, x, b) - z[i]) / 15,
        (height(i, x, c) - z[i]) / 31, (height(i, x, d) - z[i]) / 60));
    }
    let shadow = 1;
    for (let r = 5; r < 72; r *= 1.58) {
      const dx = Math.round(key[0] * r * scale);
      if (x + dx < 0 || x + dx >= size) break;
      if (z[i + dx + size * Math.round(key[1] * r * scale)] > z[i] + r * key[2] + 2) {
        shadow = .34; break;
      }
    }
    const grain = ((Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)) >>> 24) / 255 - .5;
    const wear = ((Math.imul(x >> 3, 2246822519) ^ Math.imul(y >> 2, 3266489917)) >>> 24) / 255 - .5;
    const ao = Math.max(.28, 1 - .14 * occlusion);
    const diffuse = clamp(key[0] * nx + key[1] * ny + key[2] * nz);
    const rim = clamp(fill[0] * nx + fill[1] * ny + fill[2] * nz);
    const shine = clamp(half[0] * nx + half[1] * ny + half[2] * nz) ** 43;
    const sheen = mat.spec * (.36 + .64 * shadow) * ao *
      (shine * 123 + edge * 175 + 72 * clamp(1 - nz) ** 3 + 64 * rim ** 8);
    const light = ao * (.096 + .095 * nz + .91 * diffuse * shadow + .25 * rim + (grain + wear * .65) * mat.grain);
    const gain = mat.emit;
    for (let k = 0; k < 3; k++) {
      const base = mat.rgb[k];
      const reflected = (base * light + sheen * (.74 + .26 * base / 255) + (k === 2 ? 12 : 2) * nz * ao);
      color[j * 4 + k] += Math.min(255, reflected * (1 - Math.min(1, gain)) + gain * base);
      radiance[j * 3 + k] += base * gain;
    }
    color[j * 4 + 3]++;
    relief[j * 4] += nx;
    relief[j * 4 + 1] += ny;
    relief[j * 4 + 2] += mat.spec * ao * (1 - clamp(gain));
    relief[j * 4 + 3]++;
  }
  const pixels = Buffer.alloc(count * 4), data = Buffer.alloc(count * 4);
  const bloom = scatter(radiance, side, samples * samples);
  for (let i = 0; i < count; i++) {
    const p = 4 * i, coverage = color[p + 3] / (samples * samples);
    const glow = Math.max(bloom[i * 3], bloom[i * 3 + 1], bloom[i * 3 + 2]);
    const alpha = coverage + (1 - coverage) * clamp(glow / 235);
    for (let k = 0; k < 3; k++) {
      pixels[p + k] = alpha > .004 ? bytes((color[p + k] / (samples * samples) + bloom[i * 3 + k]) / alpha) : 0;
    }
    pixels[p + 3] = bytes(alpha * 255);
    const weight = Math.max(1, relief[p + 3]);
    data[p] = bytes(128 + 127 * relief[p] / weight);
    data[p + 1] = bytes(128 + 127 * relief[p + 1] / weight);
    data[p + 2] = bytes(255 * relief[p + 2] / (samples * samples));
    data[p + 3] = 255;
  }
  return { pixels, data };
}

// Two separable Gaussian lobes around emissive seams, not the whole silhouette.
function scatter(source, n, divisor) {
  const output = new Float32Array(source.length), tmp = new Float32Array(source.length);
  for (const [width, weight] of [[.011, .36], [.043, .34]]) {
    const sigma = n * width, r = Math.ceil(sigma * 2.9);
    const kernel = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-.5 * ((i - r) / sigma) ** 2));
    const norm = kernel.reduce((sum, v) => sum + v, 0);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const j = 3 * (x + y * n);
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (let dx = Math.max(-r, -x); dx <= Math.min(r, n - 1 - x); dx++) sum += source[j + k + 3 * dx] * kernel[r + dx];
        tmp[j + k] = sum / norm;
      }
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const j = 3 * (x + y * n);
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (let dy = Math.max(-r, -y); dy <= Math.min(r, n - 1 - y); dy++) sum += tmp[j + k + 3 * n * dy] * kernel[r + dy];
        output[j + k] += sum / norm * weight / divisor;
      }
    }
  }
  return output;
}

function downsample(image, n) {
  const out = Buffer.alloc(n * n);
  for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) {
    const j = 4 * (x + n * y);
    for (let k = 0; k < 4; k++) {
      const p = j + k;
      out[y * n + x * 2 + k] = Math.round((image[p] + image[p + 4] + image[p + 4 * n] + image[p + 4 * n + 4]) * .25);
    }
  }
  return out;
}

function png(width, height, pixels) {
  const u32 = n => { const data = Buffer.alloc(4); data.writeUInt32BE(n >>> 0); return data; };
  function chunk(type, data) {
    const body = Buffer.concat([Buffer.from(type), data]);
    let crc = -1;
    for (const b of body) {
      crc ^= b;
      for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    return Buffer.concat([u32(data.length), body, u32(~crc)]);
  }
  const rows = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) pixels.copy(rows, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(width), u32(height), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

function atlas() {
  const ids = [...hulls, ...parts, ...mounts], width = cell * columns, rows = Math.ceil(ids.length / columns);
  const height = cell * rows + cell / 2;
  const image = Buffer.alloc(width * height * 4);
  function blit(pixels, x, y, size) {
    for (let j = 0; j < size; j++) pixels.copy(image, ((j + y) * width + x) * 4, j * size * 4, (j + 1) * size * 4);
  }
  ids.forEach((name, i) => {
    const mesh = build(name);
    const { pixels, data } = bake(mesh, parts.includes(name) ? 205 : 174);
    blit(pixels, i % columns * cell, Math.floor(i / columns) * cell, cell);
    if (i < hulls.length) blit(downsample(data, cell), i * cell / 2, rows * cell, cell / 2);
  });
  return png(width, height, image);
}

if (require.main === module) fs.writeFileSync(path.resolve(__dirname, '../assets/shipyard.png'), atlas());
module.exports = { bake, downsample, atlas };
