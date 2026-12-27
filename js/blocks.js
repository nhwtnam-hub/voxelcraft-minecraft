/* Block Definitions, Recipes, 32x32 Faithful PBR Atlases (Albedo + Normal + Roughness/Spec/Emissive)
   and 16x16 Authentic Minecraft Item Sprites */
(function (global) {
  'use strict';

  const TILE = 32; // Upgraded to crisp 32x32 Faithful PBR resolution!
  const ATLAS_COLS = 16;
  const ATLAS_ROWS = 16;
  const ATLAS_SIZE = TILE * ATLAS_COLS; // 512x512

  const BLOCK = {
    AIR: 0,
    GRASS: 1,
    DIRT: 2,
    STONE: 3,
    COBBLESTONE: 4,
    SAND: 5,
    SANDSTONE: 6,
    WOOD_OAK: 7,
    PLANKS_OAK: 8,
    LEAVES_OAK: 9,
    WATER: 10,
    GLASS: 11,
    BRICKS: 12,
    COAL_ORE: 13,
    IRON_ORE: 14,
    GOLD_ORE: 15,
    DIAMOND_ORE: 16,
    BEDROCK: 17,
    SNOW_GRASS: 18,
    SNOW: 19,
    ICE: 20,
    WOOD_BIRCH: 21,
    LEAVES_SPRUCE: 22,
    CACTUS: 23,
    TNT: 24,
    CRAFTING_TABLE: 25,
    TORCH: 26,
    TALL_GRASS: 27,
    FLOWER_RED: 28,
    FLOWER_YELLOW: 29,
    LAVA: 30,
    GRAVEL: 31,
    WOOD_SPRUCE: 32,
    BOOKSHELF: 33,
    GLOWSTONE: 34,
    WOOL_WHITE: 35,
    FLOWER_BLUE: 36,
    SUGAR_CANE: 37,
    MOSSY_COBBLE: 38,
    // Non-placeable items / tools (IDs >= 100)
    STICK: 100,
    COAL: 101,
    IRON_INGOT: 102,
    DIAMOND: 103,
    WOOD_PICKAXE: 104,
    STONE_PICKAXE: 105,
    IRON_PICKAXE: 106,
    WOOD_SWORD: 107,
    STONE_SWORD: 108,
    COOKED_MEAT: 109
  };

  const TEX = {
    GRASS_TOP: 0,
    GRASS_SIDE: 1,
    DIRT: 2,
    STONE: 3,
    COBBLESTONE: 4,
    SAND: 5,
    SANDSTONE_TOP: 6,
    SANDSTONE_SIDE: 7,
    OAK_LOG_SIDE: 8,
    OAK_LOG_TOP: 9,
    OAK_PLANKS: 10,
    OAK_LEAVES: 11,
    WATER: 12,
    GLASS: 13,
    BRICKS: 14,
    COAL_ORE: 15,
    IRON_ORE: 16,
    GOLD_ORE: 17,
    DIAMOND_ORE: 18,
    BEDROCK: 19,
    SNOW_TOP: 20,
    SNOW_GRASS_SIDE: 21,
    ICE: 22,
    BIRCH_LOG_SIDE: 23,
    BIRCH_LOG_TOP: 24,
    SPRUCE_LEAVES: 25,
    CACTUS_SIDE: 26,
    CACTUS_TOP: 27,
    TNT_SIDE: 28,
    TNT_TOP: 29,
    CRAFTING_TOP: 30,
    CRAFTING_SIDE: 31,
    TORCH: 32,
    TALL_GRASS: 33,
    FLOWER_RED: 34,
    FLOWER_YELLOW: 35,
    LAVA: 36,
    GRAVEL: 37,
    SPRUCE_LOG_SIDE: 38,
    BOOKSHELF_SIDE: 39,
    GLOWSTONE: 40,
    WOOL_WHITE: 41,
    FLOWER_BLUE: 42,
    SUGAR_CANE: 43,
    MOSSY_COBBLE: 44,
    CRACK_0: 48
  };

  const BLOCK_DEF = {};
  function def(id, name, opts) {
    BLOCK_DEF[id] = Object.assign({
      id,
      name,
      solid: true,
      opaque: true,
      transparent: false,
      cross: false,
      fluid: false,
      light: 0,
      hardness: 1.0,
      sound: 'stone',
      drop: id,
      toolType: 'any',
      faces: [0, 0, 0],
      isItem: false
    }, opts);
  }

  def(BLOCK.AIR, 'Không khí', { solid: false, opaque: false, hardness: 0 });
  def(BLOCK.GRASS, 'Đất cỏ', { faces: [TEX.GRASS_TOP, TEX.DIRT, TEX.GRASS_SIDE], hardness: 0.6, sound: 'grass', drop: BLOCK.DIRT });
  def(BLOCK.DIRT, 'Đất', { faces: [TEX.DIRT, TEX.DIRT, TEX.DIRT], hardness: 0.55, sound: 'grass' });
  def(BLOCK.STONE, 'Đá', { faces: [TEX.STONE, TEX.STONE, TEX.STONE], hardness: 1.8, sound: 'stone', drop: BLOCK.COBBLESTONE, toolType: 'pickaxe' });
  def(BLOCK.COBBLESTONE, 'Đá cuội', { faces: [TEX.COBBLESTONE, TEX.COBBLESTONE, TEX.COBBLESTONE], hardness: 2.0, sound: 'stone', toolType: 'pickaxe' });
  def(BLOCK.SAND, 'Cát', { faces: [TEX.SAND, TEX.SAND, TEX.SAND], hardness: 0.5, sound: 'sand' });
  def(BLOCK.SANDSTONE, 'Sa thạch', { faces: [TEX.SANDSTONE_TOP, TEX.SANDSTONE_TOP, TEX.SANDSTONE_SIDE], hardness: 1.2, sound: 'stone', toolType: 'pickaxe' });
  def(BLOCK.WOOD_OAK, 'Gỗ sồi', { faces: [TEX.OAK_LOG_TOP, TEX.OAK_LOG_TOP, TEX.OAK_LOG_SIDE], hardness: 1.5, sound: 'wood' });
  def(BLOCK.PLANKS_OAK, 'Ván gỗ sồi', { faces: [TEX.OAK_PLANKS, TEX.OAK_PLANKS, TEX.OAK_PLANKS], hardness: 1.2, sound: 'wood' });
  def(BLOCK.LEAVES_OAK, 'Lá sồi', { faces: [TEX.OAK_LEAVES, TEX.OAK_LEAVES, TEX.OAK_LEAVES], hardness: 0.25, sound: 'grass', opaque: false, cutout: true });
  def(BLOCK.WATER, 'Nước', { faces: [TEX.WATER, TEX.WATER, TEX.WATER], solid: false, opaque: false, transparent: true, fluid: true, hardness: 100, sound: 'water' });
  def(BLOCK.GLASS, 'Kính', { faces: [TEX.GLASS, TEX.GLASS, TEX.GLASS], opaque: false, transparent: true, hardness: 0.4, sound: 'glass' });
  def(BLOCK.BRICKS, 'Gạch đỏ', { faces: [TEX.BRICKS, TEX.BRICKS, TEX.BRICKS], hardness: 2.0, sound: 'stone', toolType: 'pickaxe' });
  def(BLOCK.COAL_ORE, 'Quặng than', { faces: [TEX.COAL_ORE, TEX.COAL_ORE, TEX.COAL_ORE], hardness: 2.2, sound: 'stone', drop: BLOCK.COAL, toolType: 'pickaxe' });
  def(BLOCK.IRON_ORE, 'Quặng sắt', { faces: [TEX.IRON_ORE, TEX.IRON_ORE, TEX.IRON_ORE], hardness: 2.6, sound: 'stone', drop: BLOCK.IRON_INGOT, toolType: 'pickaxe' });
  def(BLOCK.GOLD_ORE, 'Quặng vàng', { faces: [TEX.GOLD_ORE, TEX.GOLD_ORE, TEX.GOLD_ORE], hardness: 2.8, sound: 'stone', toolType: 'pickaxe' });
  def(BLOCK.DIAMOND_ORE, 'Quặng kim cương', { faces: [TEX.DIAMOND_ORE, TEX.DIAMOND_ORE, TEX.DIAMOND_ORE], hardness: 3.4, sound: 'stone', drop: BLOCK.DIAMOND, toolType: 'pickaxe' });
  def(BLOCK.BEDROCK, 'Đá nền', { faces: [TEX.BEDROCK, TEX.BEDROCK, TEX.BEDROCK], hardness: 9999, sound: 'stone' });
  def(BLOCK.SNOW_GRASS, 'Đất tuyết', { faces: [TEX.SNOW_TOP, TEX.DIRT, TEX.SNOW_GRASS_SIDE], hardness: 0.6, sound: 'sand', drop: BLOCK.DIRT });
  def(BLOCK.SNOW, 'Khối tuyết', { faces: [TEX.SNOW_TOP, TEX.SNOW_TOP, TEX.SNOW_TOP], hardness: 0.35, sound: 'sand' });
  def(BLOCK.ICE, 'Băng', { faces: [TEX.ICE, TEX.ICE, TEX.ICE], opaque: false, transparent: true, hardness: 0.5, sound: 'glass' });
  def(BLOCK.WOOD_BIRCH, 'Gỗ bạch dương', { faces: [TEX.BIRCH_LOG_TOP, TEX.BIRCH_LOG_TOP, TEX.BIRCH_LOG_SIDE], hardness: 1.5, sound: 'wood' });
  def(BLOCK.LEAVES_SPRUCE, 'Lá thông', { faces: [TEX.SPRUCE_LEAVES, TEX.SPRUCE_LEAVES, TEX.SPRUCE_LEAVES], hardness: 0.25, sound: 'grass', opaque: false, cutout: true });
  def(BLOCK.CACTUS, 'Xương rồng', { faces: [TEX.CACTUS_TOP, TEX.CACTUS_TOP, TEX.CACTUS_SIDE], hardness: 0.5, sound: 'grass' });
  def(BLOCK.TNT, 'Thuốc nổ TNT', { faces: [TEX.TNT_TOP, TEX.TNT_TOP, TEX.TNT_SIDE], hardness: 0.2, sound: 'grass' });
  def(BLOCK.CRAFTING_TABLE, 'Bàn chế tạo', { faces: [TEX.CRAFTING_TOP, TEX.OAK_PLANKS, TEX.CRAFTING_SIDE], hardness: 1.4, sound: 'wood' });
  def(BLOCK.TORCH, 'Đuốc', { faces: [TEX.TORCH, TEX.TORCH, TEX.TORCH], solid: false, opaque: false, cross: true, light: 15, hardness: 0.1, sound: 'wood' });
  def(BLOCK.TALL_GRASS, 'Cỏ cao', { faces: [TEX.TALL_GRASS, TEX.TALL_GRASS, TEX.TALL_GRASS], solid: false, opaque: false, cross: true, hardness: 0.05, sound: 'grass', drop: 0 });
  def(BLOCK.FLOWER_RED, 'Hoa anh túc', { faces: [TEX.FLOWER_RED, TEX.FLOWER_RED, TEX.FLOWER_RED], solid: false, opaque: false, cross: true, hardness: 0.05, sound: 'grass' });
  def(BLOCK.FLOWER_YELLOW, 'Hoa bồ công anh', { faces: [TEX.FLOWER_YELLOW, TEX.FLOWER_YELLOW, TEX.FLOWER_YELLOW], solid: false, opaque: false, cross: true, hardness: 0.05, sound: 'grass' });
  def(BLOCK.LAVA, 'Dung nham', { faces: [TEX.LAVA, TEX.LAVA, TEX.LAVA], solid: false, opaque: false, transparent: true, fluid: true, light: 15, hardness: 100, sound: 'water' });
  def(BLOCK.GRAVEL, 'Sỏi', { faces: [TEX.GRAVEL, TEX.GRAVEL, TEX.GRAVEL], hardness: 0.6, sound: 'sand' });
  def(BLOCK.WOOD_SPRUCE, 'Gỗ thông', { faces: [TEX.OAK_LOG_TOP, TEX.OAK_LOG_TOP, TEX.SPRUCE_LOG_SIDE], hardness: 1.5, sound: 'wood' });
  def(BLOCK.BOOKSHELF, 'Kệ sách', { faces: [TEX.OAK_PLANKS, TEX.OAK_PLANKS, TEX.BOOKSHELF_SIDE], hardness: 1.2, sound: 'wood' });
  def(BLOCK.GLOWSTONE, 'Đá phát sáng', { faces: [TEX.GLOWSTONE, TEX.GLOWSTONE, TEX.GLOWSTONE], light: 15, hardness: 0.6, sound: 'glass' });
  def(BLOCK.WOOL_WHITE, 'Len trắng', { faces: [TEX.WOOL_WHITE, TEX.WOOL_WHITE, TEX.WOOL_WHITE], hardness: 0.6, sound: 'grass' });
  def(BLOCK.FLOWER_BLUE, 'Hoa lan xanh', { faces: [TEX.FLOWER_BLUE, TEX.FLOWER_BLUE, TEX.FLOWER_BLUE], solid: false, opaque: false, cross: true, hardness: 0.05, sound: 'grass' });
  def(BLOCK.SUGAR_CANE, 'Cây mía', { faces: [TEX.SUGAR_CANE, TEX.SUGAR_CANE, TEX.SUGAR_CANE], solid: false, opaque: false, cross: true, hardness: 0.15, sound: 'grass' });
  def(BLOCK.MOSSY_COBBLE, 'Đá rêu cổ', { faces: [TEX.MOSSY_COBBLE, TEX.MOSSY_COBBLE, TEX.MOSSY_COBBLE], hardness: 2.0, sound: 'stone', toolType: 'pickaxe' });

  // Items & Tools
  def(BLOCK.STICK, 'Que gỗ', { isItem: true, solid: false, iconType: 'stick' });
  def(BLOCK.COAL, 'Than đá', { isItem: true, solid: false, iconType: 'coal' });
  def(BLOCK.IRON_INGOT, 'Thỏi sắt', { isItem: true, solid: false, iconType: 'iron' });
  def(BLOCK.DIAMOND, 'Kim cương', { isItem: true, solid: false, iconType: 'diamond' });
  def(BLOCK.WOOD_PICKAXE, 'Cúp gỗ', { isItem: true, solid: false, iconType: 'pick_wood', miningMult: 2.2, damage: 3 });
  def(BLOCK.STONE_PICKAXE, 'Cúp đá', { isItem: true, solid: false, iconType: 'pick_stone', miningMult: 3.8, damage: 4 });
  def(BLOCK.IRON_PICKAXE, 'Cúp sắt', { isItem: true, solid: false, iconType: 'pick_iron', miningMult: 6.0, damage: 5 });
  def(BLOCK.WOOD_SWORD, 'Kiếm gỗ', { isItem: true, solid: false, iconType: 'sword_wood', miningMult: 1.2, damage: 6 });
  def(BLOCK.STONE_SWORD, 'Kiếm đá', { isItem: true, solid: false, iconType: 'sword_stone', miningMult: 1.3, damage: 8 });
  def(BLOCK.COOKED_MEAT, 'Thịt nướng', { isItem: true, solid: false, iconType: 'meat', food: 6 });

  const RECIPES = [
    { out: BLOCK.PLANKS_OAK, count: 4, ingredients: [{ id: BLOCK.WOOD_OAK, count: 1 }] },
    { out: BLOCK.PLANKS_OAK, count: 4, ingredients: [{ id: BLOCK.WOOD_BIRCH, count: 1 }] },
    { out: BLOCK.PLANKS_OAK, count: 4, ingredients: [{ id: BLOCK.WOOD_SPRUCE, count: 1 }] },
    { out: BLOCK.STICK, count: 4, ingredients: [{ id: BLOCK.PLANKS_OAK, count: 2 }] },
    { out: BLOCK.CRAFTING_TABLE, count: 1, ingredients: [{ id: BLOCK.PLANKS_OAK, count: 4 }] },
    { out: BLOCK.TORCH, count: 4, ingredients: [{ id: BLOCK.COAL, count: 1 }, { id: BLOCK.STICK, count: 1 }] },
    { out: BLOCK.WOOD_PICKAXE, count: 1, ingredients: [{ id: BLOCK.PLANKS_OAK, count: 3 }, { id: BLOCK.STICK, count: 2 }] },
    { out: BLOCK.STONE_PICKAXE, count: 1, ingredients: [{ id: BLOCK.COBBLESTONE, count: 3 }, { id: BLOCK.STICK, count: 2 }] },
    { out: BLOCK.IRON_PICKAXE, count: 1, ingredients: [{ id: BLOCK.IRON_INGOT, count: 3 }, { id: BLOCK.STICK, count: 2 }] },
    { out: BLOCK.WOOD_SWORD, count: 1, ingredients: [{ id: BLOCK.PLANKS_OAK, count: 2 }, { id: BLOCK.STICK, count: 1 }] },
    { out: BLOCK.STONE_SWORD, count: 1, ingredients: [{ id: BLOCK.COBBLESTONE, count: 2 }, { id: BLOCK.STICK, count: 1 }] },
    { out: BLOCK.GLASS, count: 2, ingredients: [{ id: BLOCK.SAND, count: 2 }] },
    { out: BLOCK.BRICKS, count: 2, ingredients: [{ id: BLOCK.DIRT, count: 2 }, { id: BLOCK.COBBLESTONE, count: 2 }] },
    { out: BLOCK.MOSSY_COBBLE, count: 2, ingredients: [{ id: BLOCK.COBBLESTONE, count: 2 }, { id: BLOCK.LEAVES_OAK, count: 1 }] },
    { out: BLOCK.BOOKSHELF, count: 1, ingredients: [{ id: BLOCK.PLANKS_OAK, count: 6 }] },
    { out: BLOCK.GLOWSTONE, count: 2, ingredients: [{ id: BLOCK.TORCH, count: 2 }, { id: BLOCK.GLASS, count: 1 }] },
    { out: BLOCK.TNT, count: 1, ingredients: [{ id: BLOCK.SAND, count: 4 }, { id: BLOCK.COAL, count: 2 }] }
  ];

  const CREATIVE_PALETTE = [
    BLOCK.GRASS, BLOCK.DIRT, BLOCK.STONE, BLOCK.COBBLESTONE, BLOCK.MOSSY_COBBLE,
    BLOCK.PLANKS_OAK, BLOCK.WOOD_OAK, BLOCK.WOOD_BIRCH, BLOCK.WOOD_SPRUCE,
    BLOCK.LEAVES_OAK, BLOCK.LEAVES_SPRUCE, BLOCK.SAND, BLOCK.SANDSTONE,
    BLOCK.BRICKS, BLOCK.GLASS, BLOCK.BOOKSHELF, BLOCK.WOOL_WHITE,
    BLOCK.TORCH, BLOCK.GLOWSTONE, BLOCK.TNT, BLOCK.CRAFTING_TABLE,
    BLOCK.SNOW, BLOCK.ICE, BLOCK.CACTUS, BLOCK.GRAVEL,
    BLOCK.COAL_ORE, BLOCK.IRON_ORE, BLOCK.GOLD_ORE, BLOCK.DIAMOND_ORE,
    BLOCK.FLOWER_RED, BLOCK.FLOWER_YELLOW, BLOCK.FLOWER_BLUE, BLOCK.SUGAR_CANE,
    BLOCK.TALL_GRASS, BLOCK.BEDROCK, BLOCK.IRON_PICKAXE, BLOCK.STONE_SWORD
  ];

  function tileRng(seed) {
    let s = (seed * 73856093) ^ 0x9e3779b9;
    return () => {
      s = (Math.imul(s ^ (s >>> 15), 0x85ebca6b) + 0xc2b2ae35) | 0;
      return ((s >>> 0) % 10000) / 10000;
    };
  }

  function hexToRgb(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  function clampByte(n) {
    return n < 0 ? 0 : n > 255 ? 255 : n | 0;
  }

  // Smooth tileable 2D value noise for lush organic 32x32 textures (never harsh static!)
  function makeTileableNoise(seed, gridSize) {
    const rng = tileRng(seed);
    const grid = new Float32Array(gridSize * gridSize);
    for (let i = 0; i < grid.length; i++) grid[i] = rng();
    return (x, y) => {
      const fx = (x / TILE) * gridSize;
      const fy = (y / TILE) * gridSize;
      const x0 = Math.floor(fx) % gridSize, y0 = Math.floor(fy) % gridSize;
      const x1 = (x0 + 1) % gridSize, y1 = (y0 + 1) % gridSize;
      const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
      const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
      const a = grid[y0 * gridSize + x0], b = grid[y0 * gridSize + x1];
      const c = grid[y1 * gridSize + x0], d = grid[y1 * gridSize + x1];
      return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
    };
  }

  // Build THREE synchronized 512x512 Faithful 32x32 PBR Atlases:
  // 1) albedoCanvas (RGBA color + alpha)
  // 2) normalCanvas (RGB tangent-space normal map from sculpted per-tile heightmap!)
  // 3) pbrCanvas    (R = smoothness/specular, G = metallic, B = emission, A = 255)
  function buildTextureAtlas() {
    const albedoCanvas = document.createElement('canvas');
    albedoCanvas.width = ATLAS_SIZE;
    albedoCanvas.height = ATLAS_SIZE;
    const aCtx = albedoCanvas.getContext('2d');
    aCtx.imageSmoothingEnabled = false;

    const normalCanvas = document.createElement('canvas');
    normalCanvas.width = ATLAS_SIZE;
    normalCanvas.height = ATLAS_SIZE;
    const nCtx = normalCanvas.getContext('2d');
    nCtx.fillStyle = 'rgb(128,128,255)';
    nCtx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

    const pbrCanvas = document.createElement('canvas');
    pbrCanvas.width = ATLAS_SIZE;
    pbrCanvas.height = ATLAS_SIZE;
    const pCtx = pbrCanvas.getContext('2d');
    pCtx.fillStyle = 'rgb(20,0,0)';
    pCtx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);

    function putTile(index, drawFn, bumpStrength = 1.8) {
      const col = index % ATLAS_COLS;
      const row = (index / ATLAS_COLS) | 0;
      const aImg = aCtx.createImageData(TILE, TILE);
      const nImg = nCtx.createImageData(TILE, TILE);
      const pImg = pCtx.createImageData(TILE, TILE);
      const aData = aImg.data;
      const nData = nImg.data;
      const pData = pImg.data;
      const heights = new Float32Array(TILE * TILE);
      heights.fill(0.5);
      const rand = tileRng(index * 13 + 101);
      const n4 = makeTileableNoise(index * 7 + 1, 4);
      const n8 = makeTileableNoise(index * 11 + 3, 8);
      const n16 = makeTileableNoise(index * 17 + 5, 16);

      const fbm = (x, y) => n4(x, y) * 0.45 + n8(x, y) * 0.35 + n16(x, y) * 0.20;

      const setPx = (x, y, r, g, b, a = 255, h = null, smooth = 18, metal = 0, emit = 0) => {
        if (x < 0 || x >= TILE || y < 0 || y >= TILE) return;
        const pIdx = y * TILE + x;
        const idx = pIdx * 4;
        aData[idx] = clampByte(r);
        aData[idx + 1] = clampByte(g);
        aData[idx + 2] = clampByte(b);
        aData[idx + 3] = clampByte(a);
        heights[pIdx] = (h !== null) ? h : ((r * 0.3 + g * 0.59 + b * 0.11) / 255);
        pData[idx] = clampByte(smooth);
        pData[idx + 1] = clampByte(metal);
        pData[idx + 2] = clampByte(emit);
        pData[idx + 3] = 255;
      };

      drawFn(setPx, fbm, n8, n16, rand);

      // Compute crisp Sobel tangent-space Normal Map from the tile's sculpted heightfield!
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const xm = (x + TILE - 1) & (TILE - 1);
          const xp = (x + 1) & (TILE - 1);
          const ym = (y + TILE - 1) & (TILE - 1);
          const yp = (y + 1) & (TILE - 1);
          const hL = heights[y * TILE + xm], hR = heights[y * TILE + xp];
          const hU = heights[ym * TILE + x], hD = heights[yp * TILE + x];
          let dx = (hL - hR) * bumpStrength;
          let dy = (hU - hD) * bumpStrength;
          let dz = 1.0;
          const inv = 1 / Math.hypot(dx, dy, dz);
          dx *= inv; dy *= inv; dz *= inv;
          const idx = (y * TILE + x) * 4;
          nData[idx] = clampByte((dx * 0.5 + 0.5) * 255);
          nData[idx + 1] = clampByte((dy * 0.5 + 0.5) * 255);
          nData[idx + 2] = clampByte((dz * 0.5 + 0.5) * 255);
          nData[idx + 3] = 255;
        }
      }

      aCtx.putImageData(aImg, col * TILE, row * TILE);
      nCtx.putImageData(nImg, col * TILE, row * TILE);
      pCtx.putImageData(pImg, col * TILE, row * TILE);
    }

    // 0: Grass Top (Faithful 32x lush layered clover/blade tufts!)
    putTile(TEX.GRASS_TOP, (px, fbm, n8, n16, rand) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const blade = n16(x, y * 1.5);
          const h = 0.4 + v * 0.35 + blade * 0.25;
          const r = 74 + v * 36 + blade * 16;
          const g = 148 + v * 46 + blade * 18;
          const b = 42 + v * 20;
          px(x, y, r, g, b, 255, h, 26);
        }
      }
      // Crisp sunlit grass blade tufts
      for (let i = 0; i < 42; i++) {
        const bx = (rand() * TILE) | 0, by = (rand() * TILE) | 0;
        px(bx, by, 134, 206, 74, 255, 0.92, 34);
        px(bx, (by + 1) & 31, 66, 132, 38, 255, 0.35, 16);
      }
    }, 1.9);

    // 1: Grass Side (rich layered loam dirt + lush overhanging scalloped grass fringe!)
    putTile(TEX.GRASS_SIDE, (px, fbm, n8, n16, rand) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const peb = n16(x, y) > 0.78 ? 1 : 0;
          let r = 114 + v * 42, g = 76 + v * 30, b = 48 + v * 20;
          let h = 0.35 + v * 0.35;
          if (peb) { r += 24; g += 22; b += 20; h = 0.78; }
          px(x, y, r, g, b, 255, h, 14);
        }
      }
      for (let x = 0; x < TILE; x++) {
        const wave = Math.sin(x * 0.65) * 2.2 + Math.cos(x * 1.45) * 1.5;
        const depth = Math.round(7.5 + wave);
        for (let y = 0; y < depth; y++) {
          const v = fbm(x, y);
          const edgeShadow = (y === depth - 1) ? -22 : (y === 0 ? 14 : 0);
          px(x, y, 82 + v * 32 + edgeShadow, 158 + v * 44 + edgeShadow, 46 + v * 16, 255, 0.88 - y * 0.03, 30);
        }
        // Subtle shadow directly under overhanging grass lip
        if (depth < TILE) {
          const v = fbm(x, depth);
          px(x, depth, 76 + v * 25, 48 + v * 18, 28 + v * 12, 255, 0.22, 10);
        }
      }
    }, 2.4);

    // 2: Dirt (organic warm soil with subtle pebbles & roots)
    putTile(TEX.DIRT, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const p = n16(x, y);
          let r = 116 + v * 42, g = 78 + v * 30, b = 50 + v * 20;
          let h = 0.35 + v * 0.4;
          if (p > 0.80) { r += 28; g += 24; b += 22; h = 0.82; }
          else if (p < 0.18) { r -= 22; g -= 16; b -= 12; h = 0.2; }
          px(x, y, r, g, b, 255, h, 14);
        }
      }
    }, 2.1);

    // 3: Stone (layered geological rock strata + subtle fissures)
    putTile(TEX.STONE, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        const strata = Math.sin(y * 0.42) * 8;
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y * 1.4);
          const fine = n16(x, y);
          const crack = (Math.abs(n8(x * 0.9, y * 1.2) - 0.5) < 0.035) ? -22 : 0;
          const base = 112 + v * 34 + strata + (fine - 0.5) * 14 + crack;
          const h = 0.45 + v * 0.35 + (crack < 0 ? -0.25 : 0);
          px(x, y, base, base + 2, base + 6, 255, h, 28);
        }
      }
    }, 2.0);

    // 4: Cobblestone (sculpted rounded Voronoi-like stones with deep mortar grooves!)
    function drawCobble(tileIdx, mossy) {
      putTile(tileIdx, (px, fbm, n8, n16, rand) => {
        const pts = [
          [5, 5], [15, 4], [26, 6],
          [8, 15], [20, 14], [30, 16],
          [4, 25], [14, 24], [25, 26]
        ];
        for (let y = 0; y < TILE; y++) {
          for (let x = 0; x < TILE; x++) {
            let d1 = 999, d2 = 999, best = 0;
            for (let i = 0; i < pts.length; i++) {
              let dx = Math.abs(x - pts[i][0]); if (dx > 16) dx = 32 - dx;
              let dy = Math.abs(y - pts[i][1]); if (dy > 16) dy = 32 - dy;
              const d = Math.hypot(dx * 0.95, dy * 1.1);
              if (d < d1) { d2 = d1; d1 = d; best = i; }
              else if (d < d2) { d2 = d; }
            }
            const edge = d2 - d1;
            const v = fbm(x, y);
            const tint = ((best * 37) % 24) - 12;
            if (edge < 1.35) {
              // Deep mortar groove (or lush green moss in mossy cobble!)
              if (mossy && (v > 0.34 || edge < 0.9)) {
                px(x, y, 54 + v * 28, 118 + v * 46, 40 + v * 18, 255, 0.25, 20);
              } else {
                px(x, y, 56 + v * 16, 58 + v * 16, 63 + v * 16, 255, 0.12, 10);
              }
            } else {
              const bevel = Math.min(1, (edge - 1.35) / 3.0);
              const stoneV = 104 + bevel * 36 + v * 24 + tint;
              const mossPatch = mossy && n8(x, y) > 0.62 && bevel < 0.72;
              if (mossPatch) {
                px(x, y, 64 + v * 30, 134 + v * 42, 46 + v * 18, 255, 0.55 + bevel * 0.25, 22);
              } else {
                px(x, y, stoneV, stoneV + 2, stoneV + 5, 255, 0.45 + bevel * 0.45 + v * 0.1, 32);
              }
            }
          }
        }
      }, 3.4);
    }
    drawCobble(TEX.COBBLESTONE, false);
    drawCobble(TEX.MOSSY_COBBLE, true);

    // 5: Sand (silky wind-swept desert ripples + warm sun sparkles!)
    putTile(TEX.SAND, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const ripple = Math.sin(y * 0.6 + Math.sin(x * 0.35) * 1.4) * 0.5 + 0.5;
          const grain = n16(x, y);
          const v = ripple * 0.6 + grain * 0.4;
          const glint = grain > 0.91 ? 18 : 0;
          px(x, y, 214 + v * 26 + glint, 198 + v * 24 + glint, 146 + v * 22 + glint, 255, 0.35 + ripple * 0.4 + grain * 0.15, glint ? 95 : 22);
        }
      }
    }, 1.5);

    // 6: Sandstone Top
    putTile(TEX.SANDSTONE_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const border = (x < 2 || x > 29 || y < 2 || y > 29) ? -14 : 0;
          px(x, y, 206 + v * 24 + border, 188 + v * 22 + border, 132 + v * 18 + border, 255, border ? 0.3 : 0.65 + v * 0.2, 24);
        }
      }
    }, 2.2);

    // 7: Sandstone Side (carved Egyptian-style layered sandstone bands)
    putTile(TEX.SANDSTONE_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const groove = (y === 6 || y === 7 || y === 22) ? -28 : (y === 8 ? 16 : 0);
          const brickLine = (y > 7 && y < 22 && x % 8 === 0) ? -18 : 0;
          const d = groove + brickLine;
          px(x, y, 206 + v * 22 + d, 186 + v * 20 + d, 130 + v * 18 + d, 255, 0.6 + d * 0.012 + v * 0.15, 24);
        }
      }
    }, 2.8);

    // 8: Oak Log Side (deep sculpted vertical bark fissures!)
    putTile(TEX.OAK_LOG_SIDE, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const ridge = Math.sin(x * 1.15 + n8(x, y) * 3.0) * 0.5 + 0.5;
          const v = fbm(x * 1.5, y * 0.45);
          const h = ridge * 0.65 + v * 0.35;
          px(x, y, 72 + h * 54, 52 + h * 40, 32 + h * 26, 255, h, 14);
        }
      }
    }, 3.2);

    // 9: Oak Log Top (sculpted growth rings!)
    putTile(TEX.OAK_LOG_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const dx = x - 15.5, dy = y - 15.5;
          const dist = Math.max(Math.abs(dx), Math.abs(dy)) * 0.65 + Math.hypot(dx, dy) * 0.35;
          const v = fbm(x, y);
          if (dist > 13.4) {
            px(x, y, 78 + v * 26, 56 + v * 20, 34 + v * 14, 255, 0.35 + v * 0.2, 14);
          } else {
            const ring = Math.sin(dist * 2.1) * 0.5 + 0.5;
            px(x, y, 152 + ring * 44 + v * 16, 118 + ring * 38 + v * 14, 72 + ring * 26 + v * 10, 255, 0.55 + ring * 0.3, 20);
          }
        }
      }
    }, 2.2);

    // 10: Oak Planks (crisp beveled wooden planks with grain & subtle nails)
    putTile(TEX.OAK_PLANKS, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        const plank = (y / 8) | 0;
        const ly = y % 8;
        const joint = (plank % 2 === 0) ? 16 : 6;
        const joint2 = (joint + 16) & 31;
        for (let x = 0; x < TILE; x++) {
          const grain = fbm(x * 0.35, y * 1.8);
          const isGroove = (ly === 0 || x === joint || x === joint2);
          const isHighlight = (ly === 1 && !isGroove);
          const shade = isGroove ? -42 : (isHighlight ? 18 : 0);
          const plankTint = ((plank * 17) % 14) - 7;
          const h = isGroove ? 0.15 : (isHighlight ? 0.82 : 0.62 + grain * 0.14);
          px(x, y, 166 + grain * 30 + shade + plankTint, 128 + grain * 24 + shade + plankTint, 76 + grain * 16 + shade, 255, h, isGroove ? 10 : 32);
        }
      }
    }, 3.0);

    // 11: Oak Leaves (crisp Faithful-32x overlapping sculpted leaf clusters with organic daylight gaps!)
    putTile(TEX.OAK_LEAVES, (px, fbm, n8, n16, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0, 0, 0);
      // Stamp 58 crisp overlapping diamond/oval leaves in 3 depth layers
      for (let layer = 0; layer < 3; layer++) {
        const count = layer === 0 ? 26 : (layer === 1 ? 22 : 16);
        for (let i = 0; i < count; i++) {
          const cx = (rand() * TILE) | 0;
          const cy = (rand() * TILE) | 0;
          const rx = 2 + ((rand() * 2) | 0);
          const ry = 2 + ((rand() * 2) | 0);
          for (let dy = -ry; dy <= ry; dy++) {
            for (let dx = -rx; dx <= rx; dx++) {
              const d = Math.abs(dx) / rx + Math.abs(dy) / ry;
              if (d > 1.15) continue;
              const tx = (cx + dx + TILE) & 31;
              const ty = (cy + dy + TILE) & 31;
              const edge = d > 0.78;
              const topLit = dy < 0 && !edge;
              let r, g, b, h;
              if (layer === 0) {
                r = edge ? 26 : 38; g = edge ? 74 : 104; b = edge ? 20 : 28; h = 0.25;
              } else if (layer === 1) {
                r = edge ? 38 : (topLit ? 72 : 56);
                g = edge ? 102 : (topLit ? 156 : 132);
                b = edge ? 26 : (topLit ? 40 : 34);
                h = topLit ? 0.68 : 0.52;
              } else {
                r = edge ? 52 : (topLit ? 108 : 82);
                g = edge ? 128 : (topLit ? 192 : 166);
                b = edge ? 34 : (topLit ? 54 : 44);
                h = topLit ? 0.96 : 0.78;
              }
              px(tx, ty, r, g, b, 255, h, topLit ? 46 : 24);
            }
          }
        }
      }
    }, 2.6);

    // 12: Water (subtle gentle ripple pattern for alpha/specular blending)
    putTile(TEX.WATER, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          px(x, y, 36 + v * 28, 134 + v * 40, 212 + v * 30, 195, 0.5 + v * 0.2, 220);
        }
      }
    }, 0.8);

    // 13: Glass (sleek framed architectural pane with subtle bevel & diagonal highlight)
    putTile(TEX.GLASS, (px) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const edge = (x <= 1 || x >= 30 || y <= 1 || y >= 30);
          const inner = (x === 2 || x === 29 || y === 2 || y === 29);
          const streak = ((x + y >= 10 && x + y <= 13) || (x + y === 44)) && x > 4 && x < 27 && y > 4 && y < 27;
          if (edge) px(x, y, 218, 240, 248, 235, 0.85, 220);
          else if (inner) px(x, y, 152, 202, 220, 165, 0.65, 210);
          else if (streak) px(x, y, 240, 252, 255, 190, 0.6, 240);
          else px(x, y, 185, 232, 248, 44, 0.5, 245);
        }
      }
    }, 1.5);

    // 14: Bricks (sculpted kiln-fired red bricks with recessed cream mortar!)
    putTile(TEX.BRICKS, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        const bRow = (y / 8) | 0;
        const ly = y % 8;
        for (let x = 0; x < TILE; x++) {
          const ox = (x + (bRow % 2) * 8) % 16;
          const v = fbm(x, y);
          if (ly === 0 || ox === 0) {
            px(x, y, 206 + v * 18, 198 + v * 16, 184 + v * 14, 255, 0.15, 12);
          } else {
            const brickTone = (((bRow * 7 + ((x + (bRow % 2) * 8) >> 4) * 13) % 24) - 12);
            const topBevel = ly === 1 ? 18 : (ly === 7 ? -16 : 0);
            px(x, y, 156 + v * 28 + brickTone + topBevel, 66 + v * 18 + topBevel * 0.5, 52 + v * 14, 255, 0.65 + (topBevel * 0.008) + v * 0.15, 28);
          }
        }
      }
    }, 3.6);

    // Helper for sculpted gleaming ores embedded in rock!
    function drawOre(tileIdx, colorRgb, brightRgb, smoothVal, metalVal, emitVal) {
      putTile(tileIdx, (px, fbm, n8, n16) => {
        for (let y = 0; y < TILE; y++) {
          const strata = Math.sin(y * 0.42) * 8;
          for (let x = 0; x < TILE; x++) {
            const v = fbm(x, y * 1.4);
            const base = 112 + v * 34 + strata;
            px(x, y, base, base + 2, base + 6, 255, 0.45 + v * 0.3, 26);
          }
        }
        const veins = [[6, 7, 3.2], [20, 8, 3.6], [11, 21, 3.4], [24, 22, 3.2], [15, 13, 2.6]];
        for (const [cx, cy, rad] of veins) {
          for (let y = Math.floor(cy - rad - 1); y <= Math.ceil(cy + rad + 1); y++) {
            for (let x = Math.floor(cx - rad - 1); x <= Math.ceil(cx + rad + 1); x++) {
              const d = Math.hypot((x - cx) * 0.9, (y - cy) * 1.15);
              if (d < rad) {
                const rim = d > rad - 0.9;
                const core = d < rad * 0.52;
                const c = core ? brightRgb : (rim ? [colorRgb[0] * 0.55, colorRgb[1] * 0.55, colorRgb[2] * 0.55] : colorRgb);
                px(x & 31, y & 31, c[0], c[1], c[2], 255, core ? 0.96 : 0.78, smoothVal, metalVal, core ? emitVal : emitVal * 0.4);
              }
            }
          }
        }
      }, 2.8);
    }
    drawOre(TEX.COAL_ORE, [34, 36, 42], [64, 68, 76], 70, 20, 0);
    drawOre(TEX.IRON_ORE, [196, 154, 124], [240, 210, 184], 150, 140, 0);
    drawOre(TEX.GOLD_ORE, [224, 174, 34], [255, 240, 118], 210, 220, 28);
    drawOre(TEX.DIAMOND_ORE, [48, 214, 228], [182, 255, 255], 245, 120, 95);

    // 19: Bedrock
    putTile(TEX.BEDROCK, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const ridge = Math.abs(n8(x, y) - 0.5) * 2;
          const c = 32 + v * 58 + ridge * 38;
          px(x, y, c, c + 1, c + 4, 255, v * 0.5 + ridge * 0.5, 22);
        }
      }
    }, 3.5);

    // 20: Snow Top (glistening crystalline snowdrifts!)
    putTile(TEX.SNOW_TOP, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const spark = n16(x, y) > 0.89 ? 1 : 0;
          px(x, y, 226 + v * 26 + spark * 12, 238 + v * 16 + spark * 10, 248 + v * 8, 255, 0.5 + v * 0.3, spark ? 190 : 48);
        }
      }
    }, 1.2);

    // 21: Snow Grass Side
    putTile(TEX.SNOW_GRASS_SIDE, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          px(x, y, 114 + v * 40, 76 + v * 28, 48 + v * 20, 255, 0.4 + v * 0.3, 14);
        }
      }
      for (let x = 0; x < TILE; x++) {
        const depth = Math.round(9 + Math.sin(x * 0.55) * 2.5 + Math.cos(x * 1.2) * 1.5);
        for (let y = 0; y < depth; y++) {
          const v = fbm(x, y);
          px(x, y, 226 + v * 24, 238 + v * 16, 248 + v * 8, 255, 0.92 - y * 0.02, 55);
        }
      }
    }, 2.4);

    // 22: Ice (crystal blue fractured glacial ice!)
    putTile(TEX.ICE, (px, fbm, n8) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const crack = Math.abs(Math.sin((x + y * 0.8) * 0.32 + n8(x, y) * 2.0)) < 0.08 ? 36 : 0;
          px(x, y, 128 + v * 36 + crack, 196 + v * 32 + crack, 246 + v * 10, 212, 0.55 + (crack ? 0.25 : 0), 235);
        }
      }
    }, 1.8);

    // 23: Birch Log Side (white papery bark with horizontal dark knots)
    putTile(TEX.BIRCH_LOG_SIDE, (px, fbm, n8, n16, rand) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x * 0.5, y * 1.5);
          px(x, y, 212 + v * 32, 208 + v * 30, 198 + v * 26, 255, 0.65 + v * 0.15, 20);
        }
      }
      const knots = [[4, 5, 9], [18, 11, 10], [6, 19, 8], [20, 26, 9], [2, 28, 7], [15, 2, 6]];
      for (const [kx, ky, kw] of knots) {
        for (let dx = 0; dx < kw; dx++) {
          const hFade = (dx === 0 || dx === kw - 1) ? 45 : 0;
          px((kx + dx) & 31, ky, 44 + hFade, 42 + hFade, 40 + hFade, 255, 0.28, 12);
          if (dx > 1 && dx < kw - 2) px((kx + dx) & 31, (ky + 1) & 31, 78, 74, 70, 255, 0.35, 12);
        }
      }
    }, 2.4);

    // 24: Birch Log Top
    putTile(TEX.BIRCH_LOG_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const dist = Math.hypot(x - 15.5, y - 15.5);
          const v = fbm(x, y);
          if (dist > 13.5) px(x, y, 224 + v * 18, 220 + v * 18, 210 + v * 16, 255, 0.4, 18);
          else {
            const ring = Math.sin(dist * 2.0) * 0.5 + 0.5;
            px(x, y, 188 + ring * 34 + v * 12, 168 + ring * 30 + v * 10, 124 + ring * 24, 255, 0.55 + ring * 0.25, 22);
          }
        }
      }
    }, 2.0);

    // 25: Spruce Leaves (deep alpine pine needle clusters)
    putTile(TEX.SPRUCE_LEAVES, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const cl = n8(x, y) * 0.65 + n16(x, y) * 0.35;
          if (cl < 0.21) px(x, y, 0, 0, 0, 0, 0, 0);
          else {
            const hl = (cl - 0.21) / 0.79;
            px(x, y, 24 + hl * 36, 68 + hl * 62, 46 + hl * 36, 255, 0.3 + hl * 0.65, 32);
          }
        }
      }
    }, 2.4);

    // 26 & 27: Cactus
    putTile(TEX.CACTUS_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const rib = Math.sin(x * Math.PI / 4) * 0.5 + 0.5;
          const v = fbm(x, y);
          px(x, y, 36 + rib * 30 + v * 14, 108 + rib * 46 + v * 20, 42 + rib * 24 + v * 12, 255, 0.35 + rib * 0.55, 22);
          if (x % 8 === 0 && y % 9 === 4) px(x, y, 26, 44, 22, 255, 0.95, 15);
        }
      }
    }, 3.0);
    putTile(TEX.CACTUS_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const edge = (x < 2 || x > 29 || y < 2 || y > 29) ? -22 : 0;
          px(x, y, 48 + v * 24 + edge, 128 + v * 32 + edge, 52 + v * 18 + edge, 255, 0.6 + v * 0.2, 22);
        }
      }
    }, 2.2);

    // 28 & 29: TNT
    putTile(TEX.TNT_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          if (y >= 10 && y <= 21) {
            px(x, y, 232 + v * 18, 228 + v * 18, 218 + v * 16, 255, 0.72, 24);
          } else {
            const stick = Math.sin(x * Math.PI / 2) * 14;
            px(x, y, 198 + stick + v * 20, 42 + v * 14, 34 + v * 12, 255, 0.5 + stick * 0.015, 30);
          }
        }
      }
      const tnt16 = [
        [2,6],[3,6],[4,6],[3,7],[3,8],[3,9],
        [6,6],[6,7],[6,8],[6,9],[7,7],[8,8],[9,6],[9,7],[9,8],[9,9],
        [11,6],[12,6],[13,6],[12,7],[12,8],[12,9]
      ];
      for (const [tx, ty] of tnt16) {
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
          px(tx * 2 + dx, ty * 2 + dy, 24, 24, 28, 255, 0.65, 18);
        }
      }
    }, 2.4);
    putTile(TEX.TNT_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const center = x >= 10 && x <= 21 && y >= 10 && y <= 21;
          if (center) px(x, y, 42 + v * 18, 42 + v * 18, 46 + v * 18, 255, 0.35, 15);
          else px(x, y, 188 + v * 26, 44 + v * 14, 34 + v * 12, 255, 0.68, 28);
        }
      }
      for (let y = 14; y <= 17; y++) for (let x = 14; x <= 17; x++) px(x, y, 236, 224, 186, 255, 0.9, 25);
    }, 2.5);

    // 30 & 31: Crafting Table
    putTile(TEX.CRAFTING_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const rim = x < 3 || x > 28 || y < 3 || y > 28;
          const grid = !rim && (x === 11 || x === 20 || y === 11 || y === 20);
          if (rim) px(x, y, 92 + v * 24, 60 + v * 18, 32 + v * 12, 255, 0.78, 24);
          else if (grid) px(x, y, 66, 42, 20, 255, 0.2, 10);
          else px(x, y, 178 + v * 24, 134 + v * 20, 78 + v * 16, 255, 0.62, 28);
        }
      }
    }, 3.0);
    putTile(TEX.CRAFTING_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          if (y < 4 || y > 29) px(x, y, 88 + v * 20, 58 + v * 14, 30 + v * 10, 255, 0.75, 22);
          else px(x, y, 168 + v * 26, 126 + v * 22, 74 + v * 16, 255, 0.58, 26);
        }
      }
      for (let y = 8; y <= 24; y++) { px(8, y, 180, 188, 198, 255, 0.9, 160, 140); px(9, y, 142, 150, 160, 255, 0.85, 140, 120); }
      for (let x = 18; x <= 26; x++) for (let y = 10; y <= 13; y++) px(x, y, 118, 124, 134, 255, 0.9, 150, 140);
      for (let y = 14; y <= 25; y++) { px(22, y, 96, 64, 34, 255, 0.85, 20); px(23, y, 78, 50, 24, 255, 0.8, 20); }
    }, 2.6);

    // 32: Torch (32x32 crisp wooden post + fiery layered glowing flame!)
    putTile(TEX.TORCH, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 12; y < 32; y++) {
        for (let x = 14; x <= 17; x++) {
          const wood = (x === 14) ? [102, 72, 38] : (x === 17) ? [86, 58, 28] : ((y % 4 === 0) ? [124, 88, 48] : [146, 106, 58]);
          px(x, y, wood[0], wood[1], wood[2], 255, 0.65, 18);
        }
      }
      // Charred coal tip
      for (let y = 10; y <= 12; y++) for (let x = 14; x <= 17; x++) px(x, y, 42, 34, 30, 255, 0.7, 20, 0, 40);
      // Glowing layered flame
      for (let y = 4; y <= 10; y++) {
        const hw = y <= 5 ? 1 : (y <= 8 ? 3 : 2);
        for (let x = 15 - hw; x <= 16 + hw; x++) {
          const core = x >= 15 && x <= 16 && y >= 6 && y <= 9;
          const mid = x >= 14 && x <= 17 && y >= 5 && y <= 9;
          if (core) px(x, y, 255, 252, 210, 255, 1.0, 255, 0, 255);
          else if (mid) px(x, y, 255, 198, 66, 255, 0.95, 255, 0, 240);
          else px(x, y, 255, 118, 24, 225, 0.85, 200, 0, 200);
        }
      }
    }, 1.0);

    // 33: Tall Grass (graceful curved lush meadow grass blades!)
    putTile(TEX.TALL_GRASS, (px, fbm, n8, n16, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      const blades = [4, 7, 10, 13, 16, 19, 22, 25, 27];
      for (const bx of blades) {
        const h = 13 + ((rand() * 14) | 0);
        const lean = (bx < 16 ? -1 : 1) * (0.14 + rand() * 0.14);
        for (let i = 0; i < h; i++) {
          const cx = Math.round(bx + lean * i * i * 0.08);
          const cy = 31 - i;
          const t = i / h;
          const r = 52 + t * 72, g = 122 + t * 88, b = 34 + t * 36;
          px(cx, cy, r, g, b, 255, 0.5 + t * 0.4, 34);
          if (i < h * 0.65) px(cx + 1, cy, r * 0.82, g * 0.84, b * 0.82, 255, 0.45 + t * 0.3, 28);
        }
      }
    }, 1.4);

    // 34: Red Poppy Flower (detailed 32x32 stem, leaves & vibrant petals)
    putTile(TEX.FLOWER_RED, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 16; y < 32; y++) { px(15, y, 48, 128, 42, 255); px(16, y, 64, 152, 52, 255); }
      for (let i = 0; i < 5; i++) { px(14 - i, 24 - (i >> 1), 62, 154, 48, 255); px(17 + i, 22 - (i >> 1), 58, 148, 46, 255); }
      for (let y = 8; y <= 16; y++) for (let x = 11; x <= 20; x++) {
        const d = Math.hypot(x - 15.5, y - 12);
        if (d < 4.6) {
          if (d < 1.5) px(x, y, 36, 20, 22, 255);
          else if (y < 12) px(x, y, 248, 72, 62, 255, 0.9, 40);
          else px(x, y, 206, 32, 34, 255, 0.75, 32);
        }
      }
    }, 1.2);

    // 35: Yellow Dandelion
    putTile(TEX.FLOWER_YELLOW, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 18; y < 32; y++) { px(15, y, 52, 134, 44, 255); px(16, y, 68, 158, 54, 255); }
      for (let i = 0; i < 4; i++) { px(14 - i, 25 - (i >> 1), 66, 156, 50, 255); px(17 + i, 24 - (i >> 1), 60, 148, 48, 255); }
      for (let y = 10; y <= 18; y++) for (let x = 11; x <= 20; x++) {
        const d = Math.hypot(x - 15.5, y - 14);
        if (d < 4.3) {
          if (d < 1.6) px(x, y, 255, 248, 160, 255, 0.95, 50);
          else px(x, y, 248, 204, 34, 255, 0.85, 38);
        }
      }
    }, 1.2);

    // 42: Blue Orchid (dreamy azure sky-flower!)
    putTile(TEX.FLOWER_BLUE, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 14; y < 32; y++) { px(15, y, 42, 118, 56, 255); px(16, y, 56, 142, 68, 255); }
      const blossoms = [[15, 9], [11, 13], [20, 12], [14, 16], [19, 17]];
      for (const [bx, by] of blossoms) {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) + Math.abs(dy) <= 2) {
            const center = dx === 0 && dy === 0;
            px(bx + dx, by + dy, center ? 210 : 54, center ? 248 : 196, center ? 255 : 248, 255, 0.9, 55, 0, center ? 55 : 15);
          }
        }
      }
    }, 1.2);

    // 43: Sugar Cane / Riverside Reeds
    putTile(TEX.SUGAR_CANE, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      const stalks = [6, 13, 20, 25];
      for (const sx of stalks) {
        for (let y = 0; y < TILE; y++) {
          const node = (y % 9 === 0);
          px(sx, y, node ? 142 : 98, node ? 196 : 168, node ? 84 : 62, 255, 0.65, 28);
          px(sx + 1, y, node ? 168 : 124, node ? 218 : 194, node ? 104 : 76, 255, 0.8, 34);
          px(sx + 2, y, node ? 116 : 74, node ? 166 : 136, node ? 64 : 46, 255, 0.55, 22);
          if (y % 9 === 2 && sx < 24) {
            px(sx + 3, y, 114, 184, 72, 255);
            px(sx + 4, y - 1, 128, 198, 82, 255);
          }
        }
      }
    }, 1.5);

    // 36: Lava (molten glowing magma veins!)
    putTile(TEX.LAVA, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x * 1.1, y * 1.1);
          if (v > 0.62) px(x, y, 255, 242, 128, 255, 0.95, 120, 0, 255);
          else if (v > 0.36) px(x, y, 248, 124, 24, 255, 0.7, 90, 0, 235);
          else px(x, y, 148, 36, 14, 255, 0.3, 40, 0, 140);
        }
      }
    }, 1.6);

    // 37: Gravel (rounded multi-tone river pebbles)
    putTile(TEX.GRAVEL, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y), p = n16(x, y);
          const tone = 92 + v * 52 + (p > 0.65 ? 28 : p < 0.3 ? -26 : 0);
          px(x, y, tone, tone - 2, tone - 3, 255, 0.35 + p * 0.55, 26);
        }
      }
    }, 2.8);

    // 38: Spruce Log Side
    putTile(TEX.SPRUCE_LOG_SIDE, (px, fbm, n8) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const ridge = Math.sin(x * 1.3 + n8(x, y) * 2.4) * 0.5 + 0.5;
          const v = fbm(x * 1.5, y * 0.5);
          const h = ridge * 0.6 + v * 0.4;
          px(x, y, 48 + h * 42, 34 + h * 30, 22 + h * 18, 255, h, 14);
        }
      }
    }, 3.2);

    // 39: Bookshelf Side (rich wood shelves + colorful gold-trimmed books!)
    putTile(TEX.BOOKSHELF_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x * 0.4, y * 1.5);
          px(x, y, 166 + v * 26, 126 + v * 22, 74 + v * 16, 255, 0.72, 26);
        }
      }
      const cols = [[184, 44, 42], [44, 114, 182], [46, 146, 68], [202, 154, 40], [136, 62, 162], [176, 86, 42]];
      for (const shelfY of [4, 18]) {
        for (let bx = 2; bx < 30; bx += 3) {
          const c = cols[((bx * 3 + shelfY) / 3 | 0) % cols.length];
          const bh = 8 + ((bx + shelfY) % 3);
          for (let y = shelfY + (10 - bh); y < shelfY + 10; y++) {
            for (let dx = 0; dx < 3; dx++) {
              const edge = dx === 2 ? -24 : (dx === 0 ? 14 : 0);
              const gold = (y === shelfY + 4 || y === shelfY + 8);
              if (gold) px(bx + dx, y, 236, 214, 146, 255, 0.85, 120, 100);
              else px(bx + dx, y, c[0] + edge, c[1] + edge, c[2] + edge, 255, dx === 2 ? 0.35 : 0.78, 36);
            }
          }
        }
      }
    }, 3.0);

    // 40: Glowstone (radiant amber crystal clusters!)
    putTile(TEX.GLOWSTONE, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const crystal = n8(x, y);
          if (crystal > 0.52) px(x, y, 255, 242, 164, 255, 0.9, 140, 0, 255);
          else if (crystal > 0.28) px(x, y, 224 + v * 28, 172 + v * 32, 72 + v * 22, 255, 0.65, 80, 0, 215);
          else px(x, y, 134 + v * 24, 88 + v * 18, 36 + v * 12, 255, 0.25, 30, 0, 95);
        }
      }
    }, 2.6);

    // 41: White Wool (soft woven fabric knit!)
    putTile(TEX.WOOL_WHITE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const weave = (((x >> 1) + (y >> 1)) & 1) ? 8 : -8;
          const v = fbm(x, y);
          const c = 224 + v * 22 + weave;
          px(x, y, c, c, c - 3, 255, 0.5 + weave * 0.02 + v * 0.15, 10);
        }
      }
    }, 1.8);

    // 48..55: Mining Cracks (32x32 crisp fractured lines)
    for (let stage = 0; stage < 8; stage++) {
      putTile(TEX.CRACK_0 + stage, (px, fbm, n8, n16, rand) => {
        for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
        const rays = 3 + stage;
        const len = 4 + stage * 2.1;
        for (let r = 0; r < rays; r++) {
          const angle = (r / rays) * Math.PI * 2 + 0.35;
          let cx = 15.5, cy = 15.5;
          for (let s = 0; s < len; s++) {
            cx += Math.cos(angle) * 1.1 + (rand() - 0.5) * 1.1;
            cy += Math.sin(angle) * 1.1 + (rand() - 0.5) * 1.1;
            const ix = cx | 0, iy = cy | 0;
            px(ix, iy, 10, 10, 14, 230);
            px(ix + 1, iy, 18, 18, 22, 185);
            if (stage > 3) px(ix, iy + 1, 20, 20, 26, 175);
          }
        }
      }, 0.5);
    }

    // Attach normal & PBR canvases right onto albedoCanvas so existing callers stay 100% compatible!
    albedoCanvas.normalCanvas = normalCanvas;
    albedoCanvas.pbrCanvas = pbrCanvas;
    return albedoCanvas;
  }

  // Render crisp 2D isometric icon for hotbar/inventory
  const iconCache = new Map();
  function getBlockIconDataURL(blockId, atlasCanvas) {
    if (iconCache.has(blockId)) return iconCache.get(blockId);
    const defObj = BLOCK_DEF[blockId];
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    if (!defObj) return '';

    if (defObj.isItem) {
      drawItemIcon(ctx, defObj.iconType);
    } else if (defObj.cross) {
      const tIdx = defObj.faces[0];
      const sx = (tIdx % ATLAS_COLS) * TILE;
      const sy = ((tIdx / ATLAS_COLS) | 0) * TILE;
      ctx.drawImage(atlasCanvas, sx, sy, TILE, TILE, 5, 5, 38, 38);
    } else {
      const [topIdx, , sideIdx] = defObj.faces;
      const drawFace = (idx, a, b, c2, d, e, f, shade) => {
        const sx = (idx % ATLAS_COLS) * TILE;
        const sy = ((idx / ATLAS_COLS) | 0) * TILE;
        ctx.save();
        ctx.setTransform(a, b, c2, d, e, f);
        ctx.drawImage(atlasCanvas, sx, sy, TILE, TILE, 0, 0, 16, 16);
        if (shade > 0) {
          ctx.fillStyle = `rgba(0,0,0,${shade})`;
          ctx.fillRect(0, 0, 16, 16);
        }
        ctx.restore();
      };
      drawFace(topIdx, 1.15, 0.58, -1.15, 0.58, 24, 6, 0.0);
      drawFace(sideIdx, 1.15, 0.58, 0, 1.32, 5.6, 15.3, 0.16);
      drawFace(sideIdx, 1.15, -0.58, 0, 1.32, 24, 24.5, 0.34);
    }

    const url = c.toDataURL();
    iconCache.set(blockId, url);
    return url;
  }

  // Authentic 16x16 Minecraft-style Pixel-Art Item Sprites
  const PICKAXE_GRID = [
    '................',
    '.....OOOOOO.....',
    '....OHHHHHHO....',
    '...OODDDDHHHO...',
    '....O....OOHHO..',
    '.........OwOHO..',
    '........OwWOHO..',
    '.......OwWO.OHO.',
    '......OwWO..OHO.',
    '.....OwWO...OHO.',
    '....OwWO.....OO.',
    '...OwWO.........',
    '..OwWO..........',
    '.OwWO...........',
    '.OWO............',
    '..O.............'
  ];

  const SWORD_GRID = [
    '.............OOO',
    '............OHLO',
    '...........OHHLO',
    '..........OHHLO.',
    '.........OHHLO..',
    '........OHHLO...',
    '.......OHHLO....',
    '..OO..OHHLO.....',
    '..OGGOHHLO......',
    '...OGGHLO.......',
    '....OGGO........',
    '...OwOGO........',
    '..OwWOGGO.......',
    '.OwWO..OO.......',
    '.OGO............',
    '.OO.............'
  ];

  const STICK_GRID = [
    '................',
    '................',
    '............OO..',
    '...........OWO..',
    '..........OwWO..',
    '.........OwWO...',
    '........OwWO....',
    '.......OwWO.....',
    '......OwWO......',
    '.....OwWO.......',
    '....OwWO........',
    '...OwWO.........',
    '..OwWO..........',
    '..OWO...........',
    '..OO............',
    '................'
  ];

  const COAL_GRID = [
    '................',
    '................',
    '................',
    '......OOOO......',
    '....OODDDDO.....',
    '...ODDLLDDDO....',
    '..ODLLDDDDDDO...',
    '..ODDDDDDDHDO...',
    '..ODDDDHHHDO....',
    '...ODDDDDDDO....',
    '...OODDDDDDO....',
    '.....OODDDO.....',
    '......OOOO......',
    '................',
    '................',
    '................'
  ];

  const IRON_GRID = [
    '................',
    '................',
    '................',
    '................',
    '.......OOOOO....',
    '.....OOHHHHHO...',
    '....OHHHHHLLHO..',
    '...OHHLLLLLLDO..',
    '..OHLLLLLLDDDO..',
    '..OLLLLDDDDDO...',
    '..OLDDDDDDDO....',
    '...OODDDDDO.....',
    '.....OOOOO......',
    '................',
    '................',
    '................'
  ];

  const DIAMOND_GRID = [
    '................',
    '................',
    '......OOOO......',
    '....OOHHHHO.....',
    '...OHHWWWLLO....',
    '..OHHWLLLLLDO...',
    '..OHLLLLLLLDO...',
    '..OLLLLLLLLDO...',
    '..ODLLLLLLDDO...',
    '...ODLLLLDDO....',
    '....ODLLDDO.....',
    '.....ODDDO......',
    '......ODO.......',
    '.......O........',
    '................',
    '................'
  ];

  const MEAT_GRID = [
    '................',
    '................',
    '................',
    '.....OOOOOO.....',
    '...OODDDDDDO....',
    '..ODDLLLLLLDO...',
    '..ODLLFFLLLLDO..',
    '.ODLLFWWFLLLDO..',
    '.ODLLLFFLLLLDO..',
    '.ODLLLLLLLLDDO..',
    '..ODLLLLLLDDO...',
    '..OODDDDDDDO....',
    '....OOOOOOO.....',
    '................',
    '................',
    '................'
  ];

  const ITEM_SPRITE_DEFS = {
    pick_wood:  { grid: PICKAXE_GRID, pal: { O: '#2d1c0c', H: '#c99b5b', D: '#8c6234', w: '#6e4722', W: '#9e6f3a' } },
    pick_stone: { grid: PICKAXE_GRID, pal: { O: '#2e3034', H: '#b4b8be', D: '#787c82', w: '#6e4722', W: '#9e6f3a' } },
    pick_iron:  { grid: PICKAXE_GRID, pal: { O: '#3d424a', H: '#f2f6fa', D: '#a2aab4', w: '#6e4722', W: '#9e6f3a' } },
    sword_wood: { grid: SWORD_GRID,   pal: { O: '#2d1c0c', H: '#cfa262', L: '#9c703c', G: '#6b441e', w: '#5e3b1b', W: '#8f6030' } },
    sword_stone:{ grid: SWORD_GRID,   pal: { O: '#2d3035', H: '#c2c6cc', L: '#858990', G: '#5c5f66', w: '#5e3b1b', W: '#8f6030' } },
    stick:      { grid: STICK_GRID,   pal: { O: '#3b2410', w: '#7a4e24', W: '#b07b42' } },
    coal:       { grid: COAL_GRID,    pal: { O: '#101216', D: '#22252b', L: '#3b3f48', H: '#545964' } },
    iron:       { grid: IRON_GRID,    pal: { O: '#424750', H: '#ffffff', L: '#d4dae2', D: '#8e96a2' } },
    diamond:    { grid: DIAMOND_GRID, pal: { O: '#135c66', W: '#e6ffff', H: '#7ef8ff', L: '#2edce8', D: '#1b9aa8' } },
    meat:       { grid: MEAT_GRID,    pal: { O: '#3b150c', D: '#732c18', L: '#a84726', F: '#e08b5a', W: '#f6d2b0' } }
  };

  const spritePixelCache = new Map();
  function getItemSpritePixels(blockId, atlasCanvas) {
    if (spritePixelCache.has(blockId)) return spritePixelCache.get(blockId);
    const defObj = BLOCK_DEF[blockId];
    if (!defObj) return null;

    const pixels = [];
    if (defObj.isItem && defObj.iconType && ITEM_SPRITE_DEFS[defObj.iconType]) {
      const sp = ITEM_SPRITE_DEFS[defObj.iconType];
      for (let y = 0; y < 16; y++) {
        const row = sp.grid[y];
        for (let x = 0; x < 16; x++) {
          const hex = sp.pal[row[x]];
          if (!hex) continue;
          const rgb = hexToRgb(hex);
          pixels.push({ x, y, r: rgb[0] / 255, g: rgb[1] / 255, b: rgb[2] / 255 });
        }
      }
      spritePixelCache.set(blockId, pixels);
      return pixels;
    }

    if (defObj.cross && atlasCanvas) {
      const tIdx = defObj.faces[0];
      const sx = (tIdx % ATLAS_COLS) * TILE;
      const sy = ((tIdx / ATLAS_COLS) | 0) * TILE;
      const ctx = atlasCanvas.getContext('2d');
      const img = ctx.getImageData(sx, sy, TILE, TILE).data;
      // Downsample 32x32 tile to 16x16 crisp voxels for held flowers/reeds
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const idx = ((y * 2) * TILE + (x * 2)) * 4;
          if (img[idx + 3] > 128) {
            pixels.push({ x, y, r: img[idx] / 255, g: img[idx + 1] / 255, b: img[idx + 2] / 255 });
          }
        }
      }
      spritePixelCache.set(blockId, pixels);
      return pixels;
    }

    return null;
  }

  function drawItemIcon(ctx, type) {
    const sp = ITEM_SPRITE_DEFS[type];
    if (!sp) return;
    for (let y = 0; y < 16; y++) {
      const row = sp.grid[y];
      for (let x = 0; x < 16; x++) {
        const hex = sp.pal[row[x]];
        if (!hex) continue;
        ctx.fillStyle = hex;
        ctx.fillRect(x * 3, y * 3, 3, 3);
      }
    }
  }

  global.MCBlocks = {
    TILE,
    ATLAS_COLS,
    ATLAS_ROWS,
    ATLAS_SIZE,
    BLOCK,
    TEX,
    BLOCK_DEF,
    RECIPES,
    CREATIVE_PALETTE,
    buildTextureAtlas,
    getBlockIconDataURL,
    getItemSpritePixels
  };
})(window);
