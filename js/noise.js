/* Procedural Seeded Noise & PRNG for VoxelCraft */
(function (global) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  class PerlinNoise {
    constructor(seed) {
      const rng = mulberry32(seed || 1337);
      const p = new Uint8Array(256);
      for (let i = 0; i < 256; i++) p[i] = i;
      for (let i = 255; i > 0; i--) {
        const j = (rng() * (i + 1)) | 0;
        const tmp = p[i];
        p[i] = p[j];
        p[j] = tmp;
      }
      this.perm = new Uint8Array(512);
      this.perm12 = new Uint8Array(512);
      for (let i = 0; i < 512; i++) {
        this.perm[i] = p[i & 255];
        this.perm12[i] = this.perm[i] % 12;
      }
    }

    static fade(t) {
      return t * t * t * (t * (t * 6 - 15) + 10);
    }

    static lerp(a, b, t) {
      return a + t * (b - a);
    }

    static grad2(hash, x, y) {
      const h = hash & 7;
      const u = h < 4 ? x : y;
      const v = h < 4 ? y : x;
      return ((h & 1) ? -u : u) + ((h & 2) ? -2.0 * v : 2.0 * v) * 0.5;
    }

    static grad3(hash, x, y, z) {
      const h = hash & 15;
      const u = h < 8 ? x : y;
      const v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
      return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
    }

    noise2D(x, y) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const u = PerlinNoise.fade(xf);
      const v = PerlinNoise.fade(yf);
      const perm = this.perm;
      const aa = perm[perm[X] + Y];
      const ab = perm[perm[X] + Y + 1];
      const ba = perm[perm[X + 1] + Y];
      const bb = perm[perm[X + 1] + Y + 1];

      const x1 = PerlinNoise.lerp(PerlinNoise.grad2(aa, xf, yf), PerlinNoise.grad2(ba, xf - 1, yf), u);
      const x2 = PerlinNoise.lerp(PerlinNoise.grad2(ab, xf, yf - 1), PerlinNoise.grad2(bb, xf - 1, yf - 1), u);
      return PerlinNoise.lerp(x1, x2, v);
    }

    noise3D(x, y, z) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;
      const Z = Math.floor(z) & 255;
      const xf = x - Math.floor(x);
      const yf = y - Math.floor(y);
      const zf = z - Math.floor(z);
      const u = PerlinNoise.fade(xf);
      const v = PerlinNoise.fade(yf);
      const w = PerlinNoise.fade(zf);
      const perm = this.perm;

      const A = perm[X] + Y;
      const AA = perm[A] + Z;
      const AB = perm[A + 1] + Z;
      const B = perm[X + 1] + Y;
      const BA = perm[B] + Z;
      const BB = perm[B + 1] + Z;

      return PerlinNoise.lerp(
        PerlinNoise.lerp(
          PerlinNoise.lerp(PerlinNoise.grad3(perm[AA], xf, yf, zf), PerlinNoise.grad3(perm[BA], xf - 1, yf, zf), u),
          PerlinNoise.lerp(PerlinNoise.grad3(perm[AB], xf, yf - 1, zf), PerlinNoise.grad3(perm[BB], xf - 1, yf - 1, zf), u),
          v
        ),
        PerlinNoise.lerp(
          PerlinNoise.lerp(PerlinNoise.grad3(perm[AA + 1], xf, yf, zf - 1), PerlinNoise.grad3(perm[BA + 1], xf - 1, yf, zf - 1), u),
          PerlinNoise.lerp(PerlinNoise.grad3(perm[AB + 1], xf, yf - 1, zf - 1), PerlinNoise.grad3(perm[BB + 1], xf - 1, yf - 1, zf - 1), u),
          v
        ),
        w
      );
    }

    fbm2D(x, y, octaves, persistence, lacunarity) {
      let total = 0;
      let amp = 1;
      let freq = 1;
      let maxVal = 0;
      for (let i = 0; i < octaves; i++) {
        total += this.noise2D(x * freq, y * freq) * amp;
        maxVal += amp;
        amp *= persistence;
        freq *= lacunarity;
      }
      return total / maxVal;
    }
  }

  function hash2D(x, z, seed) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  global.MCNoise = {
    mulberry32,
    hashString,
    PerlinNoise,
    hash2D
  };
})(window);
