/* Photorealistic Real-World PBR Texture Generator (128x128 per tile -> 512x512 4x4 Atlases):
   Produces synchronized Albedo, Tangent-Space Normal Map, and Roughness/Metallic/Emission Map
   for Terrain Splatting (Grass, Sand, Cliff Rock, Footpath) and 3D Props (Bark, Timber, Shingles,
   Stone, Pine Boughs, Broadleaf Clusters, Wild Grass Blades, Wildflowers, Lily Pads, Lantern) */
(function (global) {
  'use strict';

  const TILE = 128;
  const COLS = 4;
  const ROWS = 4;
  const SIZE = TILE * COLS; // 512x512

  const RTEX = {
    GRASS: 0,
    SAND: 1,
    ROCK: 2,
    PATH: 3,
    BARK: 4,
    WOOD: 5,
    ROOF: 6,
    STONE_WALL: 7,
    OAK_BRANCH: 8,
    PINE_BOUGH: 9,
    GRASS_TUFT: 10,
    WILDFLOWERS: 11,
    SNOW: 12,
    BOAT_WOOD: 13,
    LANTERN: 14,
    LILY_PAD: 15
  };

  function makeRng(seed) {
    let s = (seed * 73856093) ^ 0x9e3779b9;
    return () => {
      s = (Math.imul(s ^ (s >>> 15), 0x85ebca6b) + 0xc2b2ae35) | 0;
      return ((s >>> 0) % 100000) / 100000;
    };
  }

  function clampB(v) { return v < 0 ? 0 : v > 255 ? 255 : v | 0; }

  function makeTileNoise(seed, grid) {
    const rng = makeRng(seed);
    const g = new Float32Array(grid * grid);
    for (let i = 0; i < g.length; i++) g[i] = rng();
    return (x, y) => {
      const fx = (((x % TILE) + TILE) % TILE) / TILE * grid;
      const fy = (((y % TILE) + TILE) % TILE) / TILE * grid;
      const x0 = Math.floor(fx) % grid, y0 = Math.floor(fy) % grid;
      const x1 = (x0 + 1) % grid, y1 = (y0 + 1) % grid;
      const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
      const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
      const a = g[y0 * grid + x0], b = g[y0 * grid + x1];
      const c = g[y1 * grid + x0], d = g[y1 * grid + x1];
      return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
    };
  }

  function buildRealTextures() {
    const albedo = document.createElement('canvas');
    albedo.width = SIZE; albedo.height = SIZE;
    const aCtx = albedo.getContext('2d');

    const normal = document.createElement('canvas');
    normal.width = SIZE; normal.height = SIZE;
    const nCtx = normal.getContext('2d');
    nCtx.fillStyle = 'rgb(128,128,255)';
    nCtx.fillRect(0, 0, SIZE, SIZE);

    const pbr = document.createElement('canvas');
    pbr.width = SIZE; pbr.height = SIZE;
    const pCtx = pbr.getContext('2d');
    pCtx.fillStyle = 'rgb(200,0,0)'; // R = roughness (0..255), G = metallic, B = emission
    pCtx.fillRect(0, 0, SIZE, SIZE);

    function drawTile(idx, fn, bump = 3.2) {
      const col = idx % COLS, row = (idx / COLS) | 0;
      const aImg = aCtx.createImageData(TILE, TILE);
      const nImg = nCtx.createImageData(TILE, TILE);
      const pImg = pCtx.createImageData(TILE, TILE);
      const aD = aImg.data, nD = nImg.data, pD = pImg.data;
      const H = new Float32Array(TILE * TILE);
      H.fill(0.5);

      const rand = makeRng(idx * 31 + 77);
      const n4 = makeTileNoise(idx * 5 + 1, 4);
      const n8 = makeTileNoise(idx * 7 + 2, 8);
      const n16 = makeTileNoise(idx * 11 + 3, 16);
      const n32 = makeTileNoise(idx * 13 + 4, 32);
      const n64 = makeTileNoise(idx * 17 + 5, 64);
      const fbm = (x, y) => n4(x, y) * 0.34 + n8(x, y) * 0.28 + n16(x, y) * 0.20 + n32(x, y) * 0.12 + n64(x, y) * 0.06;

      // rough: 0 (mirror) .. 255 (matte)
      const px = (x, y, r, g, b, a = 255, h = null, rough = 215, metal = 0, emit = 0) => {
        if (x < 0 || x >= TILE || y < 0 || y >= TILE) return;
        const k = y * TILE + x;
        const o = k * 4;
        aD[o] = clampB(r); aD[o + 1] = clampB(g); aD[o + 2] = clampB(b); aD[o + 3] = clampB(a);
        H[k] = h !== null ? h : ((r * 0.3 + g * 0.59 + b * 0.11) / 255);
        pD[o] = clampB(rough); pD[o + 1] = clampB(metal); pD[o + 2] = clampB(emit); pD[o + 3] = 255;
      };

      fn(px, fbm, n8, n16, n32, n64, rand);

      // Compute Sobel tangent-space Normal Map
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const xm = (x + TILE - 1) & 127, xp = (x + 1) & 127;
          const ym = (y + TILE - 1) & 127, yp = (y + 1) & 127;
          const dx = (H[y * TILE + xm] - H[y * TILE + xp]) * bump;
          const dy = (H[ym * TILE + x] - H[yp * TILE + x]) * bump;
          const inv = 1 / Math.hypot(dx, dy, 1.0);
          const o = (y * TILE + x) * 4;
          nD[o] = clampB((dx * inv * 0.5 + 0.5) * 255);
          nD[o + 1] = clampB((dy * inv * 0.5 + 0.5) * 255);
          nD[o + 2] = clampB((inv * 0.5 + 0.5) * 255);
          nD[o + 3] = 255;
        }
      }

      aCtx.putImageData(aImg, col * TILE, row * TILE);
      nCtx.putImageData(nImg, col * TILE, row * TILE);
      pCtx.putImageData(pImg, col * TILE, row * TILE);
    }

    // 0: Natural Botanical Meadow Grass (rich olive-emerald soil & layered organic grass tufts)
    drawTile(RTEX.GRASS, (px, fbm, n8, n16, n32, n64, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), f = n64(x, y);
        const clover = n16(x, y) > 0.68 ? 1 : 0;
        const r = 46 + v * 36 + (clover ? 8 : 0) + (f - 0.5) * 10;
        const g = 82 + v * 48 + (clover ? 14 : 0) + (f - 0.5) * 14;
        const b = 30 + v * 18;
        px(x, y, r, g, b, 255, 0.35 + v * 0.35 + f * 0.15, 222);
      }
      for (let i = 0; i < 650; i++) {
        const bx = (rand() * TILE) | 0, by = (rand() * TILE) | 0;
        const len = 3 + ((rand() * 6) | 0);
        const lean = (rand() - 0.5) * 1.4;
        for (let s = 0; s < len; s++) {
          const t = s / len;
          const tx = (bx + Math.round(lean * s) + TILE) & 127;
          const ty = (by - s + TILE) & 127;
          px(tx, ty, 52 + t * 44, 92 + t * 56, 30 + t * 20, 255, 0.45 + t * 0.5, 198);
        }
      }
    }, 3.4);

    // 1: Coastal Golden Sand (wind-sculpted ripples + quartz glints)
    drawTile(RTEX.SAND, (px, fbm, n8, n16, n32, n64) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const rip = Math.sin(y * 0.22 + Math.sin(x * 0.10) * 2.2 + n8(x, y) * 2.4) * 0.5 + 0.5;
        const g = n64(x, y);
        const v = rip * 0.55 + fbm(x, y) * 0.30 + g * 0.15;
        const glint = g > 0.93 ? 24 : 0;
        px(x, y, 188 + v * 32 + glint, 168 + v * 30 + glint, 126 + v * 26 + glint, 255, 0.3 + rip * 0.45 + g * 0.15, glint ? 85 : 210);
      }
    }, 2.4);

    // 2: Alpine Cliff Granite / Slate Rock (fractured strata + mossy crevices!)
    drawTile(RTEX.ROCK, (px, fbm, n8, n16, n32, n64) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const warp = n8(x, y) * 14;
        const strata = Math.sin((y + warp) * 0.28) * 0.5 + 0.5;
        const v = fbm(x * 0.8, y * 1.4);
        const cr = Math.abs(n16(x, y) - 0.5) < 0.028 ? -0.32 : 0;
        const h = Math.max(0.05, strata * 0.38 + v * 0.48 + n64(x, y) * 0.14 + cr);
        const base = 66 + h * 78;
        px(x, y, base, base + 2, base + 7, 255, h, 185);
      }
    }, 5.5);

    // 3: Natural Compacted Gravel & Warm Crushed River-Stone Lakeside Footpath (fine realistic pebbles!)
    drawTile(RTEX.PATH, (px, fbm, n8, n16, n32, n64, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), g32 = n32(x, y), f = n64(x, y);
        const damp = n8(x, y) * 0.18;
        const r = 112 + v * 28 + (g32 - 0.5) * 20 + (f - 0.5) * 14 - damp * 24;
        const g = 95 + v * 24 + (g32 - 0.5) * 18 + (f - 0.5) * 12 - damp * 20;
        const b = 74 + v * 20 + (g32 - 0.5) * 14 + (f - 0.5) * 10 - damp * 16;
        px(x, y, r, g, b, 255, 0.38 + v * 0.28 + g32 * 0.22 + f * 0.12, 218);
      }
      // Scatter 520 crisp realistic tiny gravel pebbles (1.5-3.5px) in warm earth/slate tones
      for (let i = 0; i < 520; i++) {
        const cx = (rand() * TILE) | 0, cy = (rand() * TILE) | 0;
        const rad = 1.1 + rand() * 2.1;
        const tone = 82 + rand() * 78;
        const warm = (rand() - 0.4) * 16;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
          const d = Math.hypot(dx, dy);
          if (d <= rad) {
            const sh = 1.0 - (d / rad) * 0.24;
            px((cx + dx + TILE) & 127, (cy + dy + TILE) & 127,
              (tone + warm) * sh, (tone + warm * 0.45) * sh, (tone - warm * 0.35) * sh,
              255, 0.68 + (1 - d / rad) * 0.28, 178);
          }
        }
      }
    }, 4.5);

    // 4: Deep Sculpted Tree Bark (organic vertical furrows & lichen flecks)
    drawTile(RTEX.BARK, (px, fbm, n8, n16, n32, n64) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const furrow = Math.sin(x * 0.42 + n8(x, y * 0.4) * 5.2) * 0.5 + 0.5;
        const h = Math.pow(furrow, 1.4) * 0.65 + fbm(x * 1.6, y * 0.35) * 0.25 + n64(x, y) * 0.10;
        const lichen = n16(x, y) > 0.84 && h > 0.65;
        if (lichen) px(x, y, 76, 94, 62, 255, h, 235);
        else px(x, y, 48 + h * 54, 34 + h * 38, 22 + h * 24, 255, h, 235);
      }
    }, 6.0);

    // 5: Weathered Warm Cedar / Pier Planks
    drawTile(RTEX.WOOD, (px, fbm, n8, n16, n32, n64) => {
      for (let y = 0; y < TILE; y++) {
        const plank = (y / 21) | 0, ly = y % 21;
        for (let x = 0; x < TILE; x++) {
          const grain = fbm(x * 0.2, y * 2.2) * 0.75 + n64(x * 0.3, y * 2.5) * 0.25;
          const groove = ly <= 1 || ((x + (plank % 2) * 64) % 128) <= 1;
          const bevel = ly === 2 && !groove;
          const tint = ((plank * 23) % 18) - 9;
          const sh = groove ? -46 : (bevel ? 14 : 0);
          px(x, y, 134 + grain * 36 + sh + tint, 96 + grain * 28 + sh + tint * 0.7, 62 + grain * 18 + sh * 0.6,
            255, groove ? 0.10 : (bevel ? 0.84 : 0.58 + grain * 0.20), groove ? 245 : 175);
        }
      }
    }, 5.2);

    // 6: Architectural Dark Slate Roof Shingles
    drawTile(RTEX.ROOF, (px, fbm, n8, n16, n32, n64) => {
      for (let y = 0; y < TILE; y++) {
        const row = (y / 16) | 0, ly = y % 16;
        for (let x = 0; x < TILE; x++) {
          const ox = (x + (row % 2) * 16) % 32;
          const gap = ly <= 1 || ox <= 1;
          const v = fbm(x, y);
          const tilt = (ly / 16) * 0.35;
          const s = (gap ? 24 : 46 + v * 24 + (((row * 11 + (x >> 5) * 7) % 14) - 7));
          px(x, y, s + 4, s + 6, s + 12, 255, gap ? 0.12 : 0.45 + tilt + v * 0.15, gap ? 240 : 145);
        }
      }
    }, 5.0);

    // 7: Dressed Natural Stone Masonry Wall
    drawTile(RTEX.STONE_WALL, (px, fbm, n8, n16, n32, n64) => {
      for (let y = 0; y < TILE; y++) {
        const row = (y / 21) | 0, ly = y % 21;
        for (let x = 0; x < TILE; x++) {
          const ox = (x + (row % 2) * 24) % 48;
          const mortar = ly <= 2 || ox <= 2;
          const v = fbm(x, y);
          if (mortar) px(x, y, 76 + v * 18, 74 + v * 18, 70 + v * 16, 255, 0.15, 240);
          else {
            const st = 108 + v * 42 + (((row * 13 + (x >> 5) * 19) % 24) - 12);
            px(x, y, st + 4, st + 2, st - 2, 255, 0.60 + v * 0.32, 185);
          }
        }
      }
    }, 5.2);

    // 8: Realistic Broadleaf Oak/Maple Branch Cluster (alpha-cutout for organic tree crowns!)
    drawTile(RTEX.OAK_BRANCH, (px, fbm, n8, n16, n32, n64, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0, 0, 220);
      // Woody inner twig cross
      for (let i = 16; i < 112; i++) {
        const w = 2;
        for (let d = -w; d <= w; d++) {
          px(64 + d, i, 64, 46, 28, 255, 0.4, 230);
          px(i, 64 + d, 64, 46, 28, 255, 0.4, 230);
        }
      }
      // Paint 140 realistic organic oval/teardrop leaves radiating around center
      for (let i = 0; i < 155; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = Math.pow(rand(), 0.65) * 48;
        const cx = 64 + Math.cos(ang) * dist;
        const cy = 64 + Math.sin(ang) * dist;
        const lAng = ang + (rand() - 0.5) * 1.1;
        const ca = Math.cos(lAng), sa = Math.sin(lAng);
        const len = 7 + rand() * 8, wid = 4 + rand() * 4.5;
        const tone = rand();
        for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
          const lx = dx * ca + dy * sa;
          const ly = -dx * sa + dy * ca;
          const e = (lx * lx) / (len * len) + (ly * ly) / (wid * wid);
          if (e < 1.0) {
            const tx = Math.round(cx + dx), ty = Math.round(cy + dy);
            const vein = Math.abs(ly) < 0.8 ? 14 : 0;
            const shade = (1 - e * 0.35) * (0.62 + tone * 0.48);
            const warmTip = tone > 0.78 ? 18 : 0;
            px(tx, ty, (42 + warmTip) * shade + vein, (108 + warmTip * 0.6) * shade + vein, 30 * shade, 255, 0.35 + shade * 0.6, 175);
          }
        }
      }
    }, 3.0);

    // 9: Lush Full-Bodied Alpine Spruce / Pine Needle Bough (dense overlapping conifer fronds!)
    drawTile(RTEX.PINE_BOUGH, (px, fbm, n8, n16, n32, n64, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0, 0, 220);
      // Rich dark conifer inner core + 30 lush radiating feathered bough twigs so trees look thick & natural
      for (let b = 0; b < 30; b++) {
        const ang = (b / 30) * Math.PI * 2 + (rand() - 0.5) * 0.24;
        const maxR = 46 + rand() * 14;
        for (let r = 2; r < maxR; r += 1.0) {
          const bx = 64 + Math.cos(ang) * r;
          const by = 64 + Math.sin(ang) * r;
          if (r < maxR * 0.65) px(bx | 0, by | 0, 44, 34, 22, 255, 0.40, 232);
          for (const side of [-1, 1]) {
            const nAng = ang + side * (0.58 + (rand() - 0.5) * 0.32);
            const nLen = (8 + rand() * 9) * (1 - (r / maxR) * 0.35);
            const bright = 0.48 + (r / maxR) * 0.56 + (rand() - 0.5) * 0.22;
            for (let s = 0; s < nLen; s++) {
              const nx = Math.round(bx + Math.cos(nAng) * s);
              const ny = Math.round(by + Math.sin(nAng) * s);
              px(nx, ny, 22 * bright, 62 * bright, 38 * bright, 255, 0.35 + bright * 0.55, 195);
              px(nx + 1, ny, 18 * bright, 52 * bright, 32 * bright, 255, 0.32 + bright * 0.52, 195);
              px(nx, ny + 1, 20 * bright, 56 * bright, 34 * bright, 255, 0.32 + bright * 0.52, 195);
            }
          }
        }
      }
    }, 3.4);

    // 10: Graceful Curved Tall Meadow Grass Blades (alpha-cutout!)
    drawTile(RTEX.GRASS_TUFT, (px, fbm, n8, n16, n32, n64, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0, 0, 210);
      for (let i = 0; i < 24; i++) {
        const bx = 10 + rand() * 108;
        const h = 48 + rand() * 70;
        const curve = (rand() - 0.5) * 0.55;
        const wBase = 2.0 + rand() * 1.8;
        for (let s = 0; s < h; s++) {
          const t = s / h;
          const cx = bx + curve * s * s * 0.012;
          const cy = 127 - s;
          const hw = Math.max(0.5, wBase * (1 - t * 0.85));
          const r = 42 + t * 72, g = 84 + t * 88, b = 26 + t * 28;
          for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
            px(Math.round(cx + dx), cy, r, g, b, 255, 0.4 + t * 0.55, 185);
          }
        }
      }
    }, 2.0);

    // 11: Meadow Wildflowers (grass stems + vibrant poppies, golden buttercups & azure blooms!)
    drawTile(RTEX.WILDFLOWERS, (px, fbm, n8, n16, n32, n64, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0, 0, 210);
      const palettes = [
        [[235, 62, 54], [255, 128, 92]],
        [[248, 206, 44], [255, 244, 148]],
        [[72, 178, 248], [190, 238, 255]],
        [[245, 242, 236], [255, 224, 96]]
      ];
      for (let i = 0; i < 14; i++) {
        const bx = 14 + rand() * 100;
        const h = 44 + rand() * 64;
        const curve = (rand() - 0.5) * 0.4;
        let topX = bx, topY = 127 - h;
        for (let s = 0; s < h; s++) {
          const cx = bx + curve * s * s * 0.01;
          const cy = 127 - s;
          topX = cx; topY = cy;
          px(Math.round(cx), cy, 46, 108, 36, 255, 0.5, 200);
          px(Math.round(cx) + 1, cy, 58, 126, 44, 255, 0.55, 200);
        }
        const pal = palettes[i % palettes.length];
        const rad = 5 + rand() * 4;
        for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) {
          const d = Math.hypot(dx, dy);
          if (d < rad) {
            const c = d < rad * 0.42 ? pal[1] : pal[0];
            px(Math.round(topX + dx), Math.round(topY + dy), c[0], c[1], c[2], 255, 0.9, 170);
          }
        }
      }
    }, 2.0);

    // 12: Sparkling Alpine Snow
    drawTile(RTEX.SNOW, (px, fbm, n8, n16, n32, n64) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), sp = n64(x, y) > 0.92;
        px(x, y, 224 + v * 28 + (sp ? 16 : 0), 234 + v * 20 + (sp ? 12 : 0), 246 + v * 10, 255, 0.45 + v * 0.4, sp ? 45 : 195);
      }
    }, 1.8);

    // 13: Rich Varnished Mahogany Boat Wood
    drawTile(RTEX.BOAT_WOOD, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const g = fbm(x * 0.22, y * 2.2);
        const strip = (y % 16 === 0) ? -32 : 0;
        px(x, y, 108 + g * 34 + strip, 58 + g * 22 + strip * 0.6, 34 + g * 14, 255, 0.55 + g * 0.2, 95);
      }
    }, 3.0);

    // 14: Glowing Warm Glass Lantern Core
    drawTile(RTEX.LANTERN, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const bar = x < 10 || x > 117 || y < 14 || y > 113 || (Math.abs(x - 64) < 4);
        if (bar) px(x, y, 32, 34, 40, 255, 0.85, 85, 200, 0);
        else {
          const d = Math.hypot((x - 64) / 56, (y - 64) / 52);
          const core = Math.max(0, 1 - d);
          px(x, y, 255, 168 + core * 86, 56 + core * 160, 255, 0.95, 40, 0, 255);
        }
      }
    }, 1.5);

    // 15: Realistic Floating Water Lily Pad + Pink Lotus Blossom
    drawTile(RTEX.LILY_PAD, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0, 0, 180);
      for (let y = 6; y < 122; y++) for (let x = 6; x < 122; x++) {
        const dx = x - 64, dy = y - 64, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
        if (r < 52 + Math.sin(ang * 7) * 2.5 && !(ang > -0.26 && ang < 0.26)) {
          const v = fbm(x, y);
          const vein = Math.abs(Math.sin(ang * 8)) < 0.06 ? 16 : 0;
          px(x, y, 32 + v * 26, 86 + v * 38 + vein, 30 + v * 16, 255, 0.65 + vein * 0.01, 140);
        }
      }
      for (let y = 48; y <= 80; y++) for (let x = 48; x <= 80; x++) {
        const d = Math.hypot(x - 64, y - 64);
        if (d < 13) {
          if (d < 4.5) px(x, y, 255, 224, 92, 255, 0.95, 130);
          else px(x, y, 244, 142, 178, 255, 0.90, 150);
        }
      }
    }, 2.0);

    return { albedo, normal, pbr };
  }

  global.RealTextures = {
    TILE, COLS, ROWS, SIZE, RTEX, buildRealTextures
  };
})(window);
