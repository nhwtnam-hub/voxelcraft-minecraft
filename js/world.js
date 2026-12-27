/* Voxel Chunk World, Procedural Biomes, Caves, Trees, Lighting, and AO Mesher */
(function (global) {
  'use strict';

  const { PerlinNoise, hash2D, hashString } = global.MCNoise;
  const { BLOCK, BLOCK_DEF, ATLAS_COLS, ATLAS_ROWS } = global.MCBlocks;

  const CHUNK_W = 16;
  const CHUNK_H = 72;
  const SEA_LEVEL = 22;

  // Face definitions: normal, 4 corners [x,y,z], uv [u,v], directional shade, faceSlot (0=top,1=bottom,2=side)
  const FACES = [
    { // +Y Top
      n: [0, 1, 0], slot: 0, shade: 1.0,
      v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]],
      uv: [[0, 0], [0, 1], [1, 1], [1, 0]],
      t1: [[-1, 0, 0], [-1, 0, 0], [1, 0, 0], [1, 0, 0]],
      t2: [[0, 0, -1], [0, 0, 1], [0, 0, 1], [0, 0, -1]]
    },
    { // -Y Bottom
      n: [0, -1, 0], slot: 1, shade: 0.52,
      v: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]],
      uv: [[0, 0], [0, 1], [1, 1], [1, 0]],
      t1: [[-1, 0, 0], [-1, 0, 0], [1, 0, 0], [1, 0, 0]],
      t2: [[0, 0, 1], [0, 0, -1], [0, 0, -1], [0, 0, 1]]
    },
    { // +X East
      n: [1, 0, 0], slot: 2, shade: 0.80,
      v: [[1, 1, 1], [1, 0, 1], [1, 0, 0], [1, 1, 0]],
      uv: [[0, 0], [0, 1], [1, 1], [1, 0]],
      t1: [[0, 1, 0], [0, -1, 0], [0, -1, 0], [0, 1, 0]],
      t2: [[0, 0, 1], [0, 0, 1], [0, 0, -1], [0, 0, -1]]
    },
    { // -X West
      n: [-1, 0, 0], slot: 2, shade: 0.78,
      v: [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]],
      uv: [[0, 0], [0, 1], [1, 1], [1, 0]],
      t1: [[0, 1, 0], [0, -1, 0], [0, -1, 0], [0, 1, 0]],
      t2: [[0, 0, -1], [0, 0, -1], [0, 0, 1], [0, 0, 1]]
    },
    { // +Z South
      n: [0, 0, 1], slot: 2, shade: 0.88,
      v: [[0, 1, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1]],
      uv: [[0, 0], [0, 1], [1, 1], [1, 0]],
      t1: [[-1, 0, 0], [-1, 0, 0], [1, 0, 0], [1, 0, 0]],
      t2: [[0, 1, 0], [0, -1, 0], [0, -1, 0], [0, 1, 0]]
    },
    { // -Z North
      n: [0, 0, -1], slot: 2, shade: 0.72,
      v: [[1, 1, 0], [1, 0, 0], [0, 0, 0], [0, 1, 0]],
      uv: [[0, 0], [0, 1], [1, 1], [1, 0]],
      t1: [[1, 0, 0], [1, 0, 0], [-1, 0, 0], [-1, 0, 0]],
      t2: [[0, 1, 0], [0, -1, 0], [0, -1, 0], [0, 1, 0]]
    }
  ];

  const AO_CURVE = [0.46, 0.68, 0.85, 1.0];

  class Chunk {
    constructor(cx, cz) {
      this.cx = cx;
      this.cz = cz;
      this.key = cx + ',' + cz;
      this.blocks = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W);
      // Light byte: high nibble = sky light (0..15), low nibble = block light (0..15)
      this.light = new Uint8Array(CHUNK_W * CHUNK_H * CHUNK_W);
      this.dirty = true;
      this.opaqueMesh = null;
      this.transMesh = null;
    }

    idx(x, y, z) {
      return (y * CHUNK_W + z) * CHUNK_W + x;
    }

    get(x, y, z) {
      if (y < 0 || y >= CHUNK_H) return BLOCK.AIR;
      return this.blocks[(y * CHUNK_W + z) * CHUNK_W + x];
    }

    set(x, y, z, id) {
      if (y < 0 || y >= CHUNK_H) return;
      this.blocks[(y * CHUNK_W + z) * CHUNK_W + x] = id;
    }
  }

  class World {
    constructor(seedStr) {
      this.seedStr = String(seedStr || '2026');
      this.seed = hashString(this.seedStr);
      this.heightNoise = new PerlinNoise(this.seed);
      this.detailNoise = new PerlinNoise(this.seed + 17);
      this.biomeNoise = new PerlinNoise(this.seed + 91);
      this.moistNoise = new PerlinNoise(this.seed + 233);
      this.caveNoise = new PerlinNoise(this.seed + 577);
      this.chunks = new Map();
      this.deltas = new Map(); // "x,y,z" -> blockId (player edits persisted)
      this.onChunkDispose = null;
    }

    static chunkCoord(v) {
      return Math.floor(v / CHUNK_W);
    }

    static localCoord(v) {
      return ((v % CHUNK_W) + CHUNK_W) % CHUNK_W;
    }

    getBiomeAt(wx, wz) {
      const temp = this.biomeNoise.fbm2D(wx * 0.0045, wz * 0.0045, 2, 0.5, 2.0);
      const moist = this.moistNoise.fbm2D(wx * 0.005, wz * 0.005, 2, 0.5, 2.0);
      if (temp > 0.24) return 'desert';
      if (temp < -0.22) return 'snow';
      if (moist > 0.08) return 'forest';
      return 'plains';
    }

    getBiomeLabel(wx, wz) {
      const b = this.getBiomeAt(wx, wz);
      if (b === 'desert') return 'Sa mạc';
      if (b === 'snow') return 'Rừng tuyết';
      if (b === 'forest') return 'Rừng sồi';
      return 'Đồng bằng';
    }

    getTerrainHeight(wx, wz, biome) {
      const base = this.heightNoise.fbm2D(wx * 0.009, wz * 0.009, 4, 0.48, 2.05);
      const hill = this.detailNoise.fbm2D(wx * 0.028, wz * 0.028, 2, 0.5, 2.0);
      let amp = 14;
      let offset = 25;
      if (biome === 'desert') {
        amp = 9;
        offset = 24;
      } else if (biome === 'snow') {
        amp = 22;
        offset = 29;
      } else if (biome === 'forest') {
        amp = 15;
        offset = 26;
      }
      // Make spawn area around (0,0) friendly above sea level
      const distSpawn = Math.hypot(wx, wz);
      const spawnLift = Math.max(0, 1 - distSpawn / 28) * 5;
      const h = Math.floor(offset + base * amp + hill * 4 + spawnLift);
      return Math.max(6, Math.min(CHUNK_H - 14, h));
    }

    getChunk(cx, cz) {
      return this.chunks.get(cx + ',' + cz) || null;
    }

    ensureChunk(cx, cz) {
      const key = cx + ',' + cz;
      let chunk = this.chunks.get(key);
      if (!chunk) {
        chunk = this.generateChunk(cx, cz);
        this.chunks.set(key, chunk);
        // Mark neighbors dirty so border faces cull properly
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nb = this.getChunk(cx + dx, cz + dz);
          if (nb) nb.dirty = true;
        }
      }
      return chunk;
    }

    generateChunk(cx, cz) {
      const chunk = new Chunk(cx, cz);
      const bx0 = cx * CHUNK_W;
      const bz0 = cz * CHUNK_W;
      const heights = new Int16Array(CHUNK_W * CHUNK_W);
      const biomes = new Array(CHUNK_W * CHUNK_W);

      for (let lz = 0; lz < CHUNK_W; lz++) {
        for (let lx = 0; lx < CHUNK_W; lx++) {
          const wx = bx0 + lx;
          const wz = bz0 + lz;
          const biome = this.getBiomeAt(wx, wz);
          const h = this.getTerrainHeight(wx, wz, biome);
          heights[lz * CHUNK_W + lx] = h;
          biomes[lz * CHUNK_W + lx] = biome;

          for (let y = 0; y < CHUNK_H; y++) {
            let b = BLOCK.AIR;
            if (y === 0) {
              b = BLOCK.BEDROCK;
            } else if (y <= h) {
              if (y === h) {
                if (h <= SEA_LEVEL + 1 && biome !== 'snow') {
                  b = BLOCK.SAND;
                } else if (biome === 'desert') {
                  b = BLOCK.SAND;
                } else if (biome === 'snow') {
                  b = h > 39 ? BLOCK.SNOW : BLOCK.SNOW_GRASS;
                } else {
                  b = BLOCK.GRASS;
                }
              } else if (y >= h - 3) {
                if (biome === 'desert') b = y >= h - 2 ? BLOCK.SAND : BLOCK.SANDSTONE;
                else if (h <= SEA_LEVEL + 1) b = BLOCK.SAND;
                else b = BLOCK.DIRT;
              } else {
                // Stone & Ores
                b = BLOCK.STONE;
                const oreRoll = hash2D(wx * 31 + y * 13, wz * 37 - y * 7, this.seed + 404);
                if (y < 10 && oreRoll < 0.012) b = BLOCK.DIAMOND_ORE;
                else if (y < 18 && oreRoll < 0.022) b = BLOCK.GOLD_ORE;
                else if (y < 32 && oreRoll < 0.045) b = BLOCK.IRON_ORE;
                else if (oreRoll < 0.078) b = BLOCK.COAL_ORE;
                else if (oreRoll > 0.965 && y < 22) b = BLOCK.GRAVEL;
              }

              // 3D Caves underground
              if (y > 2 && y < h - 3) {
                const c = this.caveNoise.noise3D(wx * 0.065, y * 0.085, wz * 0.065);
                if (c > 0.34) {
                  b = y <= 4 ? BLOCK.LAVA : BLOCK.AIR;
                }
              }
            } else if (y <= SEA_LEVEL) {
              b = (biome === 'snow' && y === SEA_LEVEL) ? BLOCK.ICE : BLOCK.WATER;
            }

            if (b !== BLOCK.AIR) chunk.set(lx, y, lz, b);
          }
        }
      }

      // Flora, Trees, Cacti (stay inside 2..13 for tree canopy safety)
      for (let lz = 0; lz < CHUNK_W; lz++) {
        for (let lx = 0; lx < CHUNK_W; lx++) {
          const wx = bx0 + lx;
          const wz = bz0 + lz;
          const h = heights[lz * CHUNK_W + lx];
          const biome = biomes[lz * CHUNK_W + lx];
          const topBlock = chunk.get(lx, h, lz);
          const r = hash2D(wx, wz, this.seed + 999);

          // Riverside Sugar Cane / Reeds right near shorelines!
          if (h === SEA_LEVEL && (topBlock === BLOCK.SAND || topBlock === BLOCK.GRASS) && chunk.get(lx, h + 1, lz) === BLOCK.AIR) {
            if (r < 0.032) {
              const rh = 2 + ((r * 1000) | 0) % 2;
              for (let i = 1; i <= rh; i++) chunk.set(lx, h + i, lz, BLOCK.SUGAR_CANE);
              continue;
            }
          }

          if (h <= SEA_LEVEL + 1 || h >= CHUNK_H - 10) continue;

          // Trees
          if (lx >= 2 && lx <= CHUNK_W - 3 && lz >= 2 && lz <= CHUNK_W - 3) {
            const treeChance = biome === 'forest' ? 0.036 : biome === 'snow' ? 0.018 : biome === 'plains' ? 0.008 : 0;
            if (r < treeChance && (topBlock === BLOCK.GRASS || topBlock === BLOCK.SNOW_GRASS)) {
              this._placeTree(chunk, lx, h + 1, lz, biome, wx, wz);
              continue;
            }
            if (biome === 'desert' && r < 0.012 && topBlock === BLOCK.SAND) {
              const ch = 2 + ((r * 1000) | 0) % 3;
              for (let i = 1; i <= ch; i++) chunk.set(lx, h + i, lz, BLOCK.CACTUS);
              continue;
            }
            // Occasional mossy ancient boulders in forests/plains
            if ((biome === 'forest' || biome === 'plains') && r > 0.994 && topBlock === BLOCK.GRASS) {
              chunk.set(lx, h + 1, lz, BLOCK.MOSSY_COBBLE);
              continue;
            }
          }

          // Wildflowers (Poppy, Dandelion, Blue Orchid) and Tall Grass
          if (topBlock === BLOCK.GRASS && chunk.get(lx, h + 1, lz) === BLOCK.AIR) {
            const fr = hash2D(wx + 17, wz - 29, this.seed + 777);
            if (fr < 0.105) chunk.set(lx, h + 1, lz, BLOCK.TALL_GRASS);
            else if (fr < 0.120) chunk.set(lx, h + 1, lz, BLOCK.FLOWER_RED);
            else if (fr < 0.135) chunk.set(lx, h + 1, lz, BLOCK.FLOWER_YELLOW);
            else if (fr < 0.148) chunk.set(lx, h + 1, lz, BLOCK.FLOWER_BLUE);
          }
        }
      }

      // Apply saved player deltas in this chunk
      if (this.deltas.size > 0) {
        for (const [k, blockId] of this.deltas.entries()) {
          const parts = k.split(',');
          const wx = parts[0] | 0;
          const wy = parts[1] | 0;
          const wz = parts[2] | 0;
          if (World.chunkCoord(wx) === cx && World.chunkCoord(wz) === cz) {
            chunk.set(World.localCoord(wx), wy, World.localCoord(wz), blockId);
          }
        }
      }

      this.computeChunkLight(chunk);
      return chunk;
    }

    _placeTree(chunk, x, y, z, biome, wx, wz) {
      const r = hash2D(wx * 3, wz * 7, this.seed + 123);
      if (biome === 'snow') {
        // Pine / Spruce tree
        const trunkH = 5 + ((r * 3) | 0);
        for (let i = 0; i < trunkH; i++) chunk.set(x, y + i, z, BLOCK.WOOD_SPRUCE);
        for (let ly = 2; ly <= trunkH + 1; ly++) {
          const rad = ly > trunkH - 1 ? 1 : (ly % 2 === 0 ? 2 : 1);
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
              if (dx === 0 && dz === 0 && ly < trunkH) continue;
              if (chunk.get(x + dx, y + ly, z + dz) === BLOCK.AIR) {
                chunk.set(x + dx, y + ly, z + dz, BLOCK.LEAVES_SPRUCE);
              }
            }
          }
        }
        chunk.set(x, y + trunkH + 2, z, BLOCK.LEAVES_SPRUCE);
      } else {
        // Oak or Birch
        const isBirch = r > 0.65;
        const trunkBlock = isBirch ? BLOCK.WOOD_BIRCH : BLOCK.WOOD_OAK;
        const trunkH = 4 + ((r * 3) | 0);
        for (let i = 0; i < trunkH; i++) chunk.set(x, y + i, z, trunkBlock);
        for (let dy = -2; dy <= 1; dy++) {
          const rad = dy <= 0 ? 2 : 1;
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2 && (dy === 0 || ((dx + dz) & 1))) continue;
              if (dx === 0 && dz === 0 && dy < 0) continue;
              const ty = y + trunkH + dy;
              if (ty < CHUNK_H && chunk.get(x + dx, ty, z + dz) === BLOCK.AIR) {
                chunk.set(x + dx, ty, z + dz, BLOCK.LEAVES_OAK);
              }
            }
          }
        }
      }
    }

    computeChunkLight(chunk) {
      const light = chunk.light;
      light.fill(0);
      const bQueue = [];

      // 1. Vertical sky light column pass
      for (let z = 0; z < CHUNK_W; z++) {
        for (let x = 0; x < CHUNK_W; x++) {
          let sky = 15;
          for (let y = CHUNK_H - 1; y >= 0; y--) {
            const id = chunk.get(x, y, z);
            const def = BLOCK_DEF[id];
            if (def && def.opaque) {
              sky = 0;
            } else if (id === BLOCK.WATER || id === BLOCK.LEAVES_OAK || id === BLOCK.LEAVES_SPRUCE) {
              sky = Math.max(0, sky - 2);
            }
            const emit = def ? def.light : 0;
            const idx = chunk.idx(x, y, z);
            light[idx] = (sky << 4) | emit;
            if (emit > 0) bQueue.push(x, y, z, emit);
          }
        }
      }

      // 2. Simple intra-chunk sky spill into caves/overhangs (2 horizontal passes)
      for (let pass = 0; pass < 3; pass++) {
        for (let y = 1; y < CHUNK_H - 1; y++) {
          for (let z = 0; z < CHUNK_W; z++) {
            for (let x = 0; x < CHUNK_W; x++) {
              const id = chunk.get(x, y, z);
              if (BLOCK_DEF[id] && BLOCK_DEF[id].opaque) continue;
              const idx = chunk.idx(x, y, z);
              let s = light[idx] >> 4;
              if (x > 0) s = Math.max(s, (light[chunk.idx(x - 1, y, z)] >> 4) - 1);
              if (x < 15) s = Math.max(s, (light[chunk.idx(x + 1, y, z)] >> 4) - 1);
              if (z > 0) s = Math.max(s, (light[chunk.idx(x, y, z - 1)] >> 4) - 1);
              if (z < 15) s = Math.max(s, (light[chunk.idx(x, y, z + 1)] >> 4) - 1);
              s = Math.max(s, (light[chunk.idx(x, y + 1, z)] >> 4) - 1);
              light[idx] = (s << 4) | (light[idx] & 15);
            }
          }
        }
      }

      // 3. BFS flood-fill for block light (torches, glowstone, lava)
      let head = 0;
      const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      while (head < bQueue.length) {
        const x = bQueue[head++];
        const y = bQueue[head++];
        const z = bQueue[head++];
        const lvl = bQueue[head++];
        if (lvl <= 1) continue;
        const nextLvl = lvl - 1;
        for (let d = 0; d < 6; d++) {
          const nx = x + dirs[d][0], ny = y + dirs[d][1], nz = z + dirs[d][2];
          if (nx < 0 || nx >= CHUNK_W || nz < 0 || nz >= CHUNK_W || ny < 0 || ny >= CHUNK_H) continue;
          const nid = chunk.get(nx, ny, nz);
          if (BLOCK_DEF[nid] && BLOCK_DEF[nid].opaque) continue;
          const nidx = chunk.idx(nx, ny, nz);
          if ((light[nidx] & 15) < nextLvl) {
            light[nidx] = (light[nidx] & 0xf0) | nextLvl;
            bQueue.push(nx, ny, nz, nextLvl);
          }
        }
      }
    }

    getBlock(wx, wy, wz) {
      if (wy < 0 || wy >= CHUNK_H) return BLOCK.AIR;
      const cx = World.chunkCoord(wx);
      const cz = World.chunkCoord(wz);
      const chunk = this.chunks.get(cx + ',' + cz);
      if (!chunk) return BLOCK.AIR;
      return chunk.get(World.localCoord(wx), wy | 0, World.localCoord(wz));
    }

    getLight(wx, wy, wz) {
      if (wy < 0) return 0;
      if (wy >= CHUNK_H) return 0xf0;
      const cx = World.chunkCoord(wx);
      const cz = World.chunkCoord(wz);
      const chunk = this.chunks.get(cx + ',' + cz);
      if (!chunk) return 0xf0;
      return chunk.light[chunk.idx(World.localCoord(wx), wy | 0, World.localCoord(wz))];
    }

    setBlock(wx, wy, wz, id, recordDelta = true) {
      if (wy < 1 || wy >= CHUNK_H) return false;
      const ix = Math.floor(wx), iy = Math.floor(wy), iz = Math.floor(wz);
      const cx = World.chunkCoord(ix);
      const cz = World.chunkCoord(iz);
      const chunk = this.ensureChunk(cx, cz);
      const lx = World.localCoord(ix);
      const lz = World.localCoord(iz);
      if (chunk.get(lx, iy, lz) === id) return false;
      chunk.set(lx, iy, lz, id);
      if (recordDelta) {
        this.deltas.set(ix + ',' + iy + ',' + iz, id);
      }
      this.computeChunkLight(chunk);
      chunk.dirty = true;
      if (lx === 0) { const nb = this.getChunk(cx - 1, cz); if (nb) nb.dirty = true; }
      if (lx === CHUNK_W - 1) { const nb = this.getChunk(cx + 1, cz); if (nb) nb.dirty = true; }
      if (lz === 0) { const nb = this.getChunk(cx, cz - 1); if (nb) nb.dirty = true; }
      if (lz === CHUNK_W - 1) { const nb = this.getChunk(cx, cz + 1); if (nb) nb.dirty = true; }
      return true;
    }

    isSolid(wx, wy, wz) {
      const id = this.getBlock(Math.floor(wx), Math.floor(wy), Math.floor(wz));
      const def = BLOCK_DEF[id];
      return !!(def && def.solid);
    }

    isOpaque(wx, wy, wz) {
      const id = this.getBlock(wx, wy, wz);
      const def = BLOCK_DEF[id];
      return !!(def && def.opaque);
    }

    getSpawnPoint() {
      this.ensureChunk(0, 0);
      for (let r = 0; r <= 8; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dz = -r; dz <= r; dz++) {
            const x = dx, z = dz;
            for (let y = CHUNK_H - 2; y >= SEA_LEVEL; y--) {
              const id = this.getBlock(x, y, z);
              if (BLOCK_DEF[id] && BLOCK_DEF[id].solid && id !== BLOCK.LEAVES_OAK && id !== BLOCK.LEAVES_SPRUCE) {
                return { x: x + 0.5, y: y + 1.05, z: z + 0.5 };
              }
            }
          }
        }
      }
      return { x: 0.5, y: 40, z: 0.5 };
    }

    // Stream chunks in spiral order around player, unloading distant chunks
    updateChunks(px, pz, renderDist, maxGenPerFrame = 2) {
      const pcx = World.chunkCoord(Math.floor(px));
      const pcz = World.chunkCoord(Math.floor(pz));
      let generated = 0;

      for (let r = 0; r <= renderDist && generated < maxGenPerFrame; r++) {
        for (let dx = -r; dx <= r && generated < maxGenPerFrame; dx++) {
          for (let dz = -r; dz <= r && generated < maxGenPerFrame; dz++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            if (dx * dx + dz * dz > (renderDist + 0.5) * (renderDist + 0.5)) continue;
            const cx = pcx + dx, cz = pcz + dz;
            if (!this.chunks.has(cx + ',' + cz)) {
              this.ensureChunk(cx, cz);
              generated++;
            }
          }
        }
      }

      // Unload chunks far beyond renderDist
      const unloadSq = (renderDist + 3) * (renderDist + 3);
      for (const [key, chunk] of this.chunks.entries()) {
        const dx = chunk.cx - pcx;
        const dz = chunk.cz - pcz;
        if (dx * dx + dz * dz > unloadSq) {
          if (this.onChunkDispose) this.onChunkDispose(chunk);
          this.chunks.delete(key);
        }
      }
    }

    // Build interleaved vertex arrays for a chunk:
    // stride = 12 floats (48 bytes): x, y, z, u, v, nx, ny, nz, skyLight, blockLight, ao, matType
    buildChunkGeometry(chunk) {
      const opData = [];
      const trData = [];
      const bx0 = chunk.cx * CHUNK_W;
      const bz0 = chunk.cz * CHUNK_W;
      const du = 1 / ATLAS_COLS;
      const dv = 1 / ATLAS_ROWS;
      const eps = 0.0007;

      const pushVert = (arr, x, y, z, u, v, nx, ny, nz, sky, blk, ao, mat) => {
        arr.push(x, y, z, u, v, nx, ny, nz, sky, blk, ao, mat);
      };

      const getMatType = (id) => {
        if (id === BLOCK.WATER) return 3.0;
        if (id === BLOCK.TALL_GRASS || id === BLOCK.FLOWER_RED || id === BLOCK.FLOWER_YELLOW || id === BLOCK.FLOWER_BLUE || id === BLOCK.SUGAR_CANE) return 1.0;
        if (id === BLOCK.LEAVES_OAK || id === BLOCK.LEAVES_SPRUCE) return 2.0;
        if (id === BLOCK.TORCH || id === BLOCK.GLOWSTONE || id === BLOCK.LAVA) return 5.0;
        if (id === BLOCK.GLASS || id === BLOCK.ICE || id === BLOCK.DIAMOND_ORE || id === BLOCK.GOLD_ORE || id === BLOCK.IRON_ORE) return 4.0;
        if (id === BLOCK.GRASS) return 6.0;
        return 0.0;
      };

      for (let y = 0; y < CHUNK_H; y++) {
        for (let lz = 0; lz < CHUNK_W; lz++) {
          for (let lx = 0; lx < CHUNK_W; lx++) {
            const id = chunk.get(lx, y, lz);
            if (id === BLOCK.AIR) continue;
            const def = BLOCK_DEF[id];
            if (!def) continue;

            const wx = bx0 + lx;
            const wz = bz0 + lz;
            const mat = getMatType(id);

            // Cross-quad blocks (flowers, tall grass, torches)
            if (def.cross) {
              const tIdx = def.faces[0];
              const u0 = (tIdx % ATLAS_COLS) * du + eps;
              const v0 = ((tIdx / ATLAS_COLS) | 0) * dv + eps;
              const u1 = u0 + du - eps * 2;
              const v1 = v0 + dv - eps * 2;
              const lByte = chunk.light[chunk.idx(lx, y, lz)];
              const sky = (lByte >> 4) / 15;
              const blk = Math.max(lByte & 15, def.light) / 15;
              const inset = id === BLOCK.TORCH ? 0.18 : 0.1;
              const quads = [
                [[wx + inset, y + 1, wz + inset], [wx + inset, y, wz + inset], [wx + 1 - inset, y, wz + 1 - inset], [wx + 1 - inset, y + 1, wz + 1 - inset]],
                [[wx + 1 - inset, y + 1, wz + inset], [wx + 1 - inset, y, wz + inset], [wx + inset, y, wz + 1 - inset], [wx + inset, y + 1, wz + 1 - inset]]
              ];
              for (const q of quads) {
                // Upward-biased normal so foliage catches sunlight softly from above
                const aoTop = 1.0, aoBot = 0.72;
                pushVert(opData, q[0][0], q[0][1], q[0][2], u0, v0, 0, 1, 0, sky, blk, aoTop, mat);
                pushVert(opData, q[1][0], q[1][1], q[1][2], u0, v1, 0, 1, 0, sky, blk, aoBot, mat);
                pushVert(opData, q[2][0], q[2][1], q[2][2], u1, v1, 0, 1, 0, sky, blk, aoBot, mat);
                pushVert(opData, q[0][0], q[0][1], q[0][2], u0, v0, 0, 1, 0, sky, blk, aoTop, mat);
                pushVert(opData, q[2][0], q[2][1], q[2][2], u1, v1, 0, 1, 0, sky, blk, aoBot, mat);
                pushVert(opData, q[3][0], q[3][1], q[3][2], u1, v0, 0, 1, 0, sky, blk, aoTop, mat);

                pushVert(opData, q[3][0], q[3][1], q[3][2], u1, v0, 0, 1, 0, sky, blk, aoTop, mat);
                pushVert(opData, q[2][0], q[2][1], q[2][2], u1, v1, 0, 1, 0, sky, blk, aoBot, mat);
                pushVert(opData, q[1][0], q[1][1], q[1][2], u0, v1, 0, 1, 0, sky, blk, aoBot, mat);
                pushVert(opData, q[3][0], q[3][1], q[3][2], u1, v0, 0, 1, 0, sky, blk, aoTop, mat);
                pushVert(opData, q[1][0], q[1][1], q[1][2], u0, v1, 0, 1, 0, sky, blk, aoBot, mat);
                pushVert(opData, q[0][0], q[0][1], q[0][2], u0, v0, 0, 1, 0, sky, blk, aoTop, mat);
              }
              continue;
            }

            const target = def.transparent ? trData : opData;
            const isFluid = def.fluid;

            for (let f = 0; f < 6; f++) {
              const face = FACES[f];
              const fnx = face.n[0], fny = face.n[1], fnz = face.n[2];
              const nx = wx + fnx;
              const ny = y + fny;
              const nz = wz + fnz;
              const nbId = this.getBlock(nx, ny, nz);
              const nbDef = BLOCK_DEF[nbId];

              // Face culling rules
              if (def.opaque) {
                if (nbDef && nbDef.opaque) continue;
              } else if (def.cutout) {
                if (nbDef && nbDef.opaque) continue;
              } else if (def.transparent) {
                if (nbId === id) continue;
                if (nbDef && nbDef.opaque) continue;
              }

              const tIdx = def.faces[face.slot];
              const uBase = (tIdx % ATLAS_COLS) * du;
              const vBase = ((tIdx / ATLAS_COLS) | 0) * dv;

              const lByte = this.getLight(nx, ny, nz);
              const sky = (lByte >> 4) / 15;
              const blk = Math.max(lByte & 15, def.light) / 15;

              const aos = [3, 3, 3, 3];
              if (!isFluid) {
                for (let c = 0; c < 4; c++) {
                  const t1 = face.t1[c];
                  const t2 = face.t2[c];
                  const s1 = this.isOpaque(nx + t1[0], ny + t1[1], nz + t1[2]) ? 1 : 0;
                  const s2 = this.isOpaque(nx + t2[0], ny + t2[1], nz + t2[2]) ? 1 : 0;
                  const cr = (s1 && s2) ? 1 : (this.isOpaque(nx + t1[0] + t2[0], ny + t1[1] + t2[1], nz + t1[2] + t2[2]) ? 1 : 0);
                  aos[c] = (s1 && s2) ? 0 : (3 - (s1 + s2 + cr));
                }
              }

              const fluidTopDrop = (isFluid && this.getBlock(wx, y + 1, wz) !== id) ? 0.14 : 0;
              const verts = [];
              for (let c = 0; c < 4; c++) {
                const vx = wx + face.v[c][0];
                let vy = y + face.v[c][1];
                if (fluidTopDrop && face.v[c][1] === 1) vy -= fluidTopDrop;
                const vz = wz + face.v[c][2];
                const u = uBase + (face.uv[c][0] ? du - eps : eps);
                const v = vBase + (face.uv[c][1] ? dv - eps : eps);
                verts.push([vx, vy, vz, u, v, fnx, fny, fnz, sky, blk, AO_CURVE[aos[c]], mat]);
              }

              // Flip quad diagonal to keep AO interpolation artifact-free
              const idxOrder = (aos[0] + aos[2] > aos[1] + aos[3])
                ? [0, 1, 2, 0, 2, 3]
                : [1, 2, 3, 1, 3, 0];

              for (let k = 0; k < 6; k++) {
                const pt = verts[idxOrder[k]];
                pushVert(target, pt[0], pt[1], pt[2], pt[3], pt[4], pt[5], pt[6], pt[7], pt[8], pt[9], pt[10], pt[11]);
              }
            }
          }
        }
      }

      return {
        opaque: new Float32Array(opData),
        trans: new Float32Array(trData)
      };
    }

    // 3D Amanatides-Woo DDA Voxel Raycast
    raycast(ox, oy, oz, dx, dy, dz, maxDist) {
      let x = Math.floor(ox);
      let y = Math.floor(oy);
      let z = Math.floor(oz);

      const stepX = dx > 0 ? 1 : -1;
      const stepY = dy > 0 ? 1 : -1;
      const stepZ = dz > 0 ? 1 : -1;

      const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : 1e30;
      const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : 1e30;
      const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : 1e30;

      let tMaxX = dx > 0 ? (x + 1 - ox) * tDeltaX : (ox - x) * tDeltaX;
      let tMaxY = dy > 0 ? (y + 1 - oy) * tDeltaY : (oy - y) * tDeltaY;
      let tMaxZ = dz > 0 ? (z + 1 - oz) * tDeltaZ : (oz - z) * tDeltaZ;

      let nx = 0, ny = 0, nz = 0;
      let dist = 0;

      for (let i = 0; i < 64 && dist <= maxDist; i++) {
        const id = this.getBlock(x, y, z);
        if (id !== BLOCK.AIR && id !== BLOCK.WATER && id !== BLOCK.LAVA) {
          return { x, y, z, nx, ny, nz, id, dist };
        }
        if (tMaxX < tMaxY && tMaxX < tMaxZ) {
          dist = tMaxX;
          tMaxX += tDeltaX;
          x += stepX;
          nx = -stepX; ny = 0; nz = 0;
        } else if (tMaxY < tMaxZ) {
          dist = tMaxY;
          tMaxY += tDeltaY;
          y += stepY;
          nx = 0; ny = -stepY; nz = 0;
        } else {
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          z += stepZ;
          nx = 0; ny = 0; nz = -stepZ;
        }
      }
      return null;
    }

    serializeDeltas() {
      const obj = {};
      for (const [k, v] of this.deltas.entries()) obj[k] = v;
      return obj;
    }

    loadDeltas(obj) {
      this.deltas.clear();
      if (!obj) return;
      for (const k of Object.keys(obj)) {
        this.deltas.set(k, obj[k]);
      }
    }
  }

  global.MCWorld = {
    CHUNK_W,
    CHUNK_H,
    SEA_LEVEL,
    World
  };
})(window);
