/* VoxelCraft Ultra Cinema — 64x64 Photorealistic PBR Atlases (1024x1024 Albedo + Normal + Roughness/Metallic/Emissive)
   with rich botanical & geological color palettes + 16x16 3D-extruded Minecraft Item Sprites */
(function (global) {
  'use strict';

  const TILE = 64; // 64x64 Faithful/Patrix photorealistic resolution!
  const ATLAS_COLS = 16;
  const ATLAS_ROWS = 16;
  const ATLAS_SIZE = TILE * ATLAS_COLS; // 1024x1024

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
    LANTERN: 39,
    LILY_PAD: 40,
    DARK_PLANKS: 41,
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
    LANTERN: 45,
    LILY_PAD: 46,
    DARK_PLANKS: 47,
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
      flatTop: false,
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
  def(BLOCK.DARK_PLANKS, 'Gỗ lợp mái', { faces: [TEX.DARK_PLANKS, TEX.DARK_PLANKS, TEX.DARK_PLANKS], hardness: 1.3, sound: 'wood' });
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
  def(BLOCK.LANTERN, 'Đèn lồng', { faces: [TEX.LANTERN, TEX.LANTERN, TEX.LANTERN], solid: false, opaque: false, cross: true, light: 15, hardness: 0.4, sound: 'glass' });
  def(BLOCK.LILY_PAD, 'Lá sen', { faces: [TEX.LILY_PAD, TEX.LILY_PAD, TEX.LILY_PAD], solid: false, opaque: false, flatTop: true, hardness: 0.05, sound: 'grass' });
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
    { out: BLOCK.DARK_PLANKS, count: 4, ingredients: [{ id: BLOCK.WOOD_SPRUCE, count: 1 }] },
    { out: BLOCK.STICK, count: 4, ingredients: [{ id: BLOCK.PLANKS_OAK, count: 2 }] },
    { out: BLOCK.CRAFTING_TABLE, count: 1, ingredients: [{ id: BLOCK.PLANKS_OAK, count: 4 }] },
    { out: BLOCK.TORCH, count: 4, ingredients: [{ id: BLOCK.COAL, count: 1 }, { id: BLOCK.STICK, count: 1 }] },
    { out: BLOCK.LANTERN, count: 2, ingredients: [{ id: BLOCK.TORCH, count: 1 }, { id: BLOCK.IRON_INGOT, count: 1 }] },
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
    BLOCK.PLANKS_OAK, BLOCK.DARK_PLANKS, BLOCK.WOOD_OAK, BLOCK.WOOD_BIRCH, BLOCK.WOOD_SPRUCE,
    BLOCK.LEAVES_OAK, BLOCK.LEAVES_SPRUCE, BLOCK.SAND, BLOCK.SANDSTONE,
    BLOCK.BRICKS, BLOCK.GLASS, BLOCK.BOOKSHELF, BLOCK.WOOL_WHITE,
    BLOCK.TORCH, BLOCK.LANTERN, BLOCK.GLOWSTONE, BLOCK.TNT, BLOCK.CRAFTING_TABLE,
    BLOCK.SNOW, BLOCK.ICE, BLOCK.CACTUS, BLOCK.GRAVEL,
    BLOCK.COAL_ORE, BLOCK.IRON_ORE, BLOCK.GOLD_ORE, BLOCK.DIAMOND_ORE,
    BLOCK.FLOWER_RED, BLOCK.FLOWER_YELLOW, BLOCK.FLOWER_BLUE, BLOCK.SUGAR_CANE,
    BLOCK.LILY_PAD, BLOCK.TALL_GRASS, BLOCK.BEDROCK, BLOCK.IRON_PICKAXE, BLOCK.STONE_SWORD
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

  function makeTileableNoise(seed, gridSize) {
    const rng = tileRng(seed);
    const grid = new Float32Array(gridSize * gridSize);
    for (let i = 0; i < grid.length; i++) grid[i] = rng();
    return (x, y) => {
      const fx = ((x % TILE + TILE) % TILE) / TILE * gridSize;
      const fy = ((y % TILE + TILE) % TILE) / TILE * gridSize;
      const x0 = Math.floor(fx) % gridSize, y0 = Math.floor(fy) % gridSize;
      const x1 = (x0 + 1) % gridSize, y1 = (y0 + 1) % gridSize;
      const tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
      const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
      const a = grid[y0 * gridSize + x0], b = grid[y0 * gridSize + x1];
      const c = grid[y1 * gridSize + x0], d = grid[y1 * gridSize + x1];
      return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
    };
  }

  // Build THREE synchronized 1024x1024 Photorealistic 64x64 PBR Atlases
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

    function putTile(index, drawFn, bumpStrength = 2.4) {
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
      const rand = tileRng(index * 19 + 137);
      const n4 = makeTileableNoise(index * 7 + 1, 4);
      const n8 = makeTileableNoise(index * 11 + 3, 8);
      const n16 = makeTileableNoise(index * 17 + 5, 16);
      const n32 = makeTileableNoise(index * 23 + 9, 32);

      const fbm = (x, y) => n4(x, y) * 0.38 + n8(x, y) * 0.30 + n16(x, y) * 0.20 + n32(x, y) * 0.12;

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

      drawFn(setPx, fbm, n8, n16, n32, rand);

      // Sculpted Sobel tangent-space Normal Map
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const xm = (x + TILE - 1) & 63, xp = (x + 1) & 63;
          const ym = (y + TILE - 1) & 63, yp = (y + 1) & 63;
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

    // 0: Grass Top (deep natural botanical meadow — realistic emerald/olive, NOT neon!)
    putTile(TEX.GRASS_TOP, (px, fbm, n8, n16, n32, rand) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const fine = n32(x, y * 1.4);
          const h = 0.35 + v * 0.40 + fine * 0.25;
          px(x, y, 56 + v * 36 + fine * 12, 108 + v * 46 + fine * 16, 38 + v * 18, 255, h, 26);
        }
      }
      // Fine overlapping sunlit grass blades
      for (let i = 0; i < 190; i++) {
        const bx = (rand() * TILE) | 0, by = (rand() * TILE) | 0;
        const len = 2 + ((rand() * 4) | 0);
        const lean = rand() < 0.5 ? 0 : (rand() < 0.5 ? -1 : 1);
        for (let s = 0; s < len; s++) {
          const t = s / len;
          px((bx + lean * (s > 1 ? 1 : 0) + TILE) & 63, (by - s + TILE) & 63,
            62 + t * 44, 114 + t * 56, 36 + t * 20, 255, 0.55 + t * 0.42, 34);
        }
      }
    }, 2.4);

    // 1: Grass Side (rich moist soil + detailed hanging moss/grass blades)
    putTile(TEX.GRASS_SIDE, (px, fbm, n8, n16, n32) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y);
          const p = n16(x, y);
          let r = 88 + v * 42, g = 60 + v * 28, b = 38 + v * 18;
          let h = 0.32 + v * 0.38;
          if (p > 0.78) { r += 26; g += 22; b += 18; h = 0.80; }
          else if (p < 0.22) { r -= 18; g -= 14; b -= 10; h = 0.16; }
          px(x, y, r, g, b, 255, h, 14);
        }
      }
      for (let x = 0; x < TILE; x++) {
        const wave = Math.sin(x * 0.34) * 4.5 + Math.cos(x * 0.82) * 3.0 + Math.sin(x * 1.9) * 1.5;
        const depth = Math.round(14 + wave);
        for (let y = 0; y < depth; y++) {
          const v = fbm(x, y);
          const edge = (y >= depth - 2) ? -18 : (y < 2 ? 12 : 0);
          px(x, y, 56 + v * 34 + edge, 108 + v * 46 + edge, 36 + v * 18, 255, 0.90 - y * 0.018, 28);
        }
        // Dark ambient contact shadow right under overhanging turf
        for (let s = 0; s < 3 && depth + s < TILE; s++) {
          const v = fbm(x, depth + s);
          const dim = 0.55 + s * 0.15;
          px(x, depth + s, (82 + v * 30) * dim, (56 + v * 22) * dim, (36 + v * 14) * dim, 255, 0.18, 10);
        }
      }
    }, 3.0);

    // 2: Dirt (layered organic loam with roots & stones)
    putTile(TEX.DIRT, (px, fbm, n8, n16, n32) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x, y), p = n16(x, y), f = n32(x, y);
          let r = 90 + v * 42 + (f - 0.5) * 14, g = 62 + v * 30 + (f - 0.5) * 10, b = 40 + v * 20;
          let h = 0.35 + v * 0.4 + (f - 0.5) * 0.15;
          if (p > 0.79) { r += 28; g += 24; b += 20; h = 0.84; }
          else if (p < 0.20) { r -= 20; g -= 15; b -= 11; h = 0.16; }
          px(x, y, r, g, b, 255, h, 14);
        }
      }
    }, 2.8);

    // 3: Stone (realistic fractured slate/granite strata with micro-fissures)
    putTile(TEX.STONE, (px, fbm, n8, n16, n32) => {
      for (let y = 0; y < TILE; y++) {
        const strata = Math.sin(y * 0.24 + Math.sin(y * 0.09) * 2.0) * 10;
        for (let x = 0; x < TILE; x++) {
          const v = fbm(x * 0.9, y * 1.45);
          const f = n32(x, y);
          const crack = Math.abs(n8(x * 0.85, y * 1.15) - 0.5) < 0.025 ? -26 : 0;
          const base = 104 + v * 38 + strata + (f - 0.5) * 16 + crack;
          const h = 0.45 + v * 0.36 + (crack < 0 ? -0.30 : (f - 0.5) * 0.12);
          px(x, y, base, base + 2, base + 6, 255, h, 34);
        }
      }
    }, 2.8);

    // 4 & 44: Sculpted Patrix-style Cobblestone & Mossy Cobblestone
    function drawCobble(tileIdx, mossy) {
      putTile(tileIdx, (px, fbm, n8, n16, n32) => {
        const pts = [
          [9, 9], [28, 7], [50, 11],
          [16, 28], [38, 26], [58, 30],
          [8, 49], [29, 47], [50, 52]
        ];
        for (let y = 0; y < TILE; y++) {
          for (let x = 0; x < TILE; x++) {
            let d1 = 999, d2 = 999, best = 0;
            for (let i = 0; i < pts.length; i++) {
              let dx = Math.abs(x - pts[i][0]); if (dx > 32) dx = 64 - dx;
              let dy = Math.abs(y - pts[i][1]); if (dy > 32) dy = 64 - dy;
              const warp = (n16(x, y) - 0.5) * 2.2;
              const d = Math.hypot(dx * 0.94, dy * 1.08) + warp;
              if (d < d1) { d2 = d1; d1 = d; best = i; }
              else if (d < d2) { d2 = d; }
            }
            const edge = d2 - d1;
            const v = fbm(x, y);
            const tint = ((best * 37) % 26) - 13;
            if (edge < 2.2) {
              if (mossy && (v > 0.34 || edge < 1.4)) {
                px(x, y, 42 + v * 28, 92 + v * 42, 32 + v * 16, 255, 0.22, 18);
              } else {
                px(x, y, 46 + v * 16, 48 + v * 16, 54 + v * 16, 255, 0.08, 10);
              }
            } else {
              const bevel = Math.min(1, (edge - 2.2) / 5.5);
              const stoneV = 94 + bevel * 42 + v * 26 + tint;
              const mossPatch = mossy && n8(x, y) > 0.58 && bevel < 0.72;
              if (mossPatch) {
                px(x, y, 50 + v * 28, 104 + v * 40, 36 + v * 16, 255, 0.52 + bevel * 0.25, 22);
              } else {
                px(x, y, stoneV, stoneV + 2, stoneV + 5, 255, 0.42 + bevel * 0.50 + v * 0.08, 36);
              }
            }
          }
        }
      }, 4.5);
    }
    drawCobble(TEX.COBBLESTONE, false);
    drawCobble(TEX.MOSSY_COBBLE, true);

    // 5: Sand (silky warm coastal sand dunes with crystalline quartz glints)
    putTile(TEX.SAND, (px, fbm, n8, n16, n32) => {
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          const ripple = Math.sin(y * 0.30 + Math.sin(x * 0.18) * 1.6) * 0.5 + 0.5;
          const g = n32(x, y);
          const v = ripple * 0.58 + g * 0.42;
          const glint = g > 0.92 ? 22 : 0;
          px(x, y, 202 + v * 26 + glint, 184 + v * 24 + glint, 134 + v * 22 + glint, 255, 0.34 + ripple * 0.42 + g * 0.14, glint ? 120 : 24);
        }
      }
    }, 2.0);

    // 6 & 7: Sandstone
    putTile(TEX.SANDSTONE_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y);
        const rim = (x < 3 || x > 60 || y < 3 || y > 60) ? -18 : 0;
        px(x, y, 198 + v * 24 + rim, 178 + v * 22 + rim, 124 + v * 18 + rim, 255, rim ? 0.25 : 0.65 + v * 0.2, 26);
      }
    }, 2.8);
    putTile(TEX.SANDSTONE_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y);
        const gr = (y === 12 || y === 13 || y === 44) ? -32 : (y === 14 ? 18 : 0);
        const bl = (y > 14 && y < 44 && x % 16 === 0) ? -22 : 0;
        const d = gr + bl;
        px(x, y, 198 + v * 24 + d, 178 + v * 22 + d, 122 + v * 18 + d, 255, 0.6 + d * 0.012 + v * 0.15, 26);
      }
    }, 3.6);

    // 8 & 9: Oak Log (deep photorealistic sculpted bark ridges!)
    putTile(TEX.OAK_LOG_SIDE, (px, fbm, n8, n16, n32) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const ridge = Math.sin(x * 0.62 + n8(x, y) * 3.8) * 0.5 + 0.5;
        const fine = n32(x * 2, y * 0.5);
        const h = Math.pow(ridge, 1.35) * 0.68 + fbm(x * 1.4, y * 0.45) * 0.22 + fine * 0.10;
        px(x, y, 56 + h * 58, 40 + h * 42, 24 + h * 26, 255, h, 16);
      }
    }, 4.5);
    putTile(TEX.OAK_LOG_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const dx = x - 31.5, dy = y - 31.5;
        const dist = Math.max(Math.abs(dx), Math.abs(dy)) * 0.6 + Math.hypot(dx, dy) * 0.4;
        const v = fbm(x, y);
        if (dist > 27) px(x, y, 64 + v * 28, 46 + v * 20, 28 + v * 14, 255, 0.30 + v * 0.2, 14);
        else {
          const ring = Math.sin(dist * 1.15) * 0.5 + 0.5;
          px(x, y, 144 + ring * 44 + v * 18, 110 + ring * 38 + v * 14, 66 + ring * 26 + v * 10, 255, 0.52 + ring * 0.32, 24);
        }
      }
    }, 2.8);

    // 10 & 47: Sculpted Oak Planks & Dark Timber Roof Planks
    function drawPlanks(tileIdx, baseRgb) {
      putTile(tileIdx, (px, fbm, n8, n16, n32) => {
        for (let y = 0; y < TILE; y++) {
          const plank = (y / 16) | 0;
          const ly = y % 16;
          const j1 = (plank % 2 === 0) ? 32 : 12;
          const j2 = (j1 + 32) & 63;
          for (let x = 0; x < TILE; x++) {
            const grain = fbm(x * 0.25, y * 1.9) * 0.7 + n32(x * 0.4, y * 2.5) * 0.3;
            const groove = (ly === 0 || ly === 15 || x === j1 || x === j2);
            const bevelTop = (ly === 1 && !groove);
            const shade = groove ? -42 : (bevelTop ? 16 : 0);
            const pTint = ((plank * 17) % 16) - 8;
            const h = groove ? 0.12 : (bevelTop ? 0.85 : 0.60 + grain * 0.18);
            px(x, y, baseRgb[0] + grain * 32 + shade + pTint, baseRgb[1] + grain * 26 + shade + pTint, baseRgb[2] + grain * 18 + shade, 255, h, groove ? 10 : 42);
          }
        }
      }, 4.0);
    }
    drawPlanks(TEX.OAK_PLANKS, [148, 110, 64]);
    drawPlanks(TEX.DARK_PLANKS, [72, 50, 34]);

    // 11: Photorealistic Layered Botanical Oak Leaves (crisp natural foliage clusters!)
    putTile(TEX.OAK_LEAVES, (px, fbm, n8, n16, n32, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0, 0, 0);
      for (let layer = 0; layer < 3; layer++) {
        const count = layer === 0 ? 58 : (layer === 1 ? 52 : 40);
        for (let i = 0; i < count; i++) {
          const cx = (rand() * TILE) | 0, cy = (rand() * TILE) | 0;
          const rx = 3 + ((rand() * 4) | 0), ry = 3 + ((rand() * 4) | 0);
          for (let dy = -ry; dy <= ry; dy++) {
            for (let dx = -rx; dx <= rx; dx++) {
              const d = Math.abs(dx) / rx + Math.abs(dy) / ry;
              if (d > 1.15) continue;
              const tx = (cx + dx + TILE) & 63, ty = (cy + dy + TILE) & 63;
              const vein = (dx === 0 && dy > -ry + 1) ? 10 : 0;
              const edge = d > 0.80;
              const topLit = dy < 0 && !edge;
              let r, g, b, h;
              if (layer === 0) {
                r = edge ? 22 : 34; g = edge ? 56 : 78; b = edge ? 18 : 24; h = 0.22;
              } else if (layer === 1) {
                r = edge ? 34 : (topLit ? 58 : 46);
                g = edge ? 78 : (topLit ? 118 : 98);
                b = edge ? 24 : (topLit ? 34 : 28);
                h = topLit ? 0.65 : 0.48;
              } else {
                r = edge ? 46 : (topLit ? 86 : 66);
                g = edge ? 98 : (topLit ? 148 : 124);
                b = edge ? 30 : (topLit ? 46 : 36);
                h = topLit ? 0.96 : 0.78;
              }
              px(tx, ty, r + vein, g + vein, b + vein * 0.5, 255, h, topLit ? 52 : 24);
            }
          }
        }
      }
    }, 3.2);

    // 12: Water
    putTile(TEX.WATER, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y);
        px(x, y, 28 + v * 26, 120 + v * 36, 198 + v * 28, 190, 0.5 + v * 0.2, 235);
      }
    }, 1.0);

    // 13: Glass (refined architectural pane with dark wood/iron mullion frame & crisp specular streak)
    putTile(TEX.GLASS, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const frame = (x <= 2 || x >= 61 || y <= 2 || y >= 61);
        const mullion = (x === 31 || x === 32 || y === 31 || y === 32);
        const streak = ((x + y >= 22 && x + y <= 26) || (x + y >= 86 && x + y <= 88)) && x > 6 && x < 57 && y > 6 && y < 57;
        if (frame) px(x, y, 186, 212, 224, 240, 0.88, 225);
        else if (mullion) px(x, y, 148, 182, 198, 165, 0.72, 200);
        else if (streak) px(x, y, 242, 252, 255, 175, 0.62, 250);
        else px(x, y, 180, 228, 246, 38, 0.5, 250);
      }
    }, 2.0);

    // 14: Kiln-Fired Red Bricks with deep sculpted mortar
    putTile(TEX.BRICKS, (px, fbm) => {
      for (let y = 0; y < TILE; y++) {
        const bRow = (y / 16) | 0, ly = y % 16;
        for (let x = 0; x < TILE; x++) {
          const ox = (x + (bRow % 2) * 16) % 32;
          const v = fbm(x, y);
          if (ly <= 1 || ox <= 1) {
            px(x, y, 192 + v * 18, 184 + v * 16, 172 + v * 14, 255, 0.12, 12);
          } else {
            const bTone = (((bRow * 7 + ((x + (bRow % 2) * 16) >> 5) * 13) % 24) - 12);
            const bev = ly === 2 ? 18 : (ly === 15 ? -18 : 0);
            px(x, y, 144 + v * 28 + bTone + bev, 60 + v * 18 + bev * 0.5, 48 + v * 14, 255, 0.68 + bev * 0.008 + v * 0.14, 32);
          }
        }
      }
    }, 4.8);

    // 15..18: Sculpted Metallic & Emissive Ores
    function drawOre(tileIdx, colorRgb, brightRgb, smoothVal, metalVal, emitVal) {
      putTile(tileIdx, (px, fbm) => {
        for (let y = 0; y < TILE; y++) {
          const strata = Math.sin(y * 0.24) * 10;
          for (let x = 0; x < TILE; x++) {
            const v = fbm(x * 0.9, y * 1.45);
            const base = 104 + v * 38 + strata;
            px(x, y, base, base + 2, base + 6, 255, 0.45 + v * 0.3, 30);
          }
        }
        const veins = [[13, 14, 6.2], [40, 16, 7.0], [22, 42, 6.6], [48, 44, 6.2], [30, 27, 5.2]];
        for (const [cx, cy, rad] of veins) {
          for (let y = Math.floor(cy - rad - 1); y <= Math.ceil(cy + rad + 1); y++) {
            for (let x = Math.floor(cx - rad - 1); x <= Math.ceil(cx + rad + 1); x++) {
              const d = Math.hypot((x - cx) * 0.9, (y - cy) * 1.15);
              if (d < rad) {
                const rim = d > rad - 1.5;
                const core = d < rad * 0.50;
                const c = core ? brightRgb : (rim ? [colorRgb[0] * 0.52, colorRgb[1] * 0.52, colorRgb[2] * 0.52] : colorRgb);
                px(x & 63, y & 63, c[0], c[1], c[2], 255, core ? 0.98 : 0.78, smoothVal, metalVal, core ? emitVal : emitVal * 0.45);
              }
            }
          }
        }
      }, 3.6);
    }
    drawOre(TEX.COAL_ORE, [30, 32, 38], [62, 66, 74], 75, 20, 0);
    drawOre(TEX.IRON_ORE, [196, 152, 120], [244, 212, 186], 170, 165, 0);
    drawOre(TEX.GOLD_ORE, [226, 174, 34], [255, 242, 124], 225, 235, 38);
    drawOre(TEX.DIAMOND_ORE, [44, 214, 232], [188, 255, 255], 250, 140, 125);

    // 19..25: Bedrock, Snow, Ice, Birch, Spruce Leaves
    putTile(TEX.BEDROCK, (px, fbm, n8) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), r = Math.abs(n8(x, y) - 0.5) * 2;
        const c = 28 + v * 56 + r * 38;
        px(x, y, c, c + 1, c + 4, 255, v * 0.5 + r * 0.5, 22);
      }
    }, 4.2);
    putTile(TEX.SNOW_TOP, (px, fbm, n8, n16, n32) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), sp = n32(x, y) > 0.90 ? 1 : 0;
        px(x, y, 224 + v * 26 + sp * 12, 236 + v * 16 + sp * 10, 248 + v * 8, 255, 0.5 + v * 0.3, sp ? 210 : 52);
      }
    }, 1.5);
    putTile(TEX.SNOW_GRASS_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y);
        px(x, y, 90 + v * 40, 62 + v * 28, 40 + v * 18, 255, 0.4 + v * 0.3, 14);
      }
      for (let x = 0; x < TILE; x++) {
        const d = Math.round(18 + Math.sin(x * 0.28) * 5 + Math.cos(x * 0.65) * 3);
        for (let y = 0; y < d; y++) {
          const v = fbm(x, y);
          px(x, y, 224 + v * 24, 236 + v * 16, 248 + v * 8, 255, 0.92 - y * 0.01, 58);
        }
      }
    }, 3.0);
    putTile(TEX.ICE, (px, fbm, n8) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y);
        const cr = Math.abs(Math.sin((x + y * 0.8) * 0.16 + n8(x, y) * 2.2)) < 0.07 ? 38 : 0;
        px(x, y, 126 + v * 36 + cr, 194 + v * 32 + cr, 246 + v * 10, 212, 0.55 + (cr ? 0.28 : 0), 245);
      }
    }, 2.4);
    putTile(TEX.BIRCH_LOG_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x * 0.45, y * 1.6);
        px(x, y, 206 + v * 34, 202 + v * 32, 192 + v * 28, 255, 0.65 + v * 0.15, 22);
      }
      const knots = [[8, 10, 18], [36, 22, 20], [12, 38, 16], [40, 52, 18], [4, 56, 14], [30, 5, 12]];
      for (const [kx, ky, kw] of knots) {
        for (let dx = 0; dx < kw; dx++) {
          const f = (dx < 2 || dx >= kw - 2) ? 50 : 0;
          px((kx + dx) & 63, ky, 38 + f, 36 + f, 34 + f, 255, 0.25, 12);
          px((kx + dx) & 63, (ky + 1) & 63, 46 + f, 44 + f, 42 + f, 255, 0.28, 12);
          if (dx > 2 && dx < kw - 3) px((kx + dx) & 63, (ky + 2) & 63, 76, 72, 68, 255, 0.36, 12);
        }
      }
    }, 3.2);
    putTile(TEX.BIRCH_LOG_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const dist = Math.hypot(x - 31.5, y - 31.5), v = fbm(x, y);
        if (dist > 27) px(x, y, 220 + v * 18, 216 + v * 18, 206 + v * 16, 255, 0.4, 18);
        else {
          const ring = Math.sin(dist * 1.1) * 0.5 + 0.5;
          px(x, y, 182 + ring * 34 + v * 14, 162 + ring * 30 + v * 10, 120 + ring * 24, 255, 0.55 + ring * 0.25, 22);
        }
      }
    }, 2.4);
    putTile(TEX.SPRUCE_LEAVES, (px, fbm, n8, n16, n32, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0, 0, 0);
      for (let i = 0; i < 160; i++) {
        const cx = (rand() * TILE) | 0, cy = (rand() * TILE) | 0;
        const rx = 3 + ((rand() * 3) | 0), ry = 2 + ((rand() * 4) | 0);
        const lit = rand();
        for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
          if (Math.abs(dx) / rx + Math.abs(dy) / ry > 1.1) continue;
          px((cx + dx + TILE) & 63, (cy + dy + TILE) & 63, 20 + lit * 28, 52 + lit * 48, 36 + lit * 28, 255, 0.3 + lit * 0.65, 34);
        }
      }
    }, 3.0);

    // 26..31: Cactus, TNT, Crafting Table
    putTile(TEX.CACTUS_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const rib = Math.sin(x * Math.PI / 8) * 0.5 + 0.5, v = fbm(x, y);
        px(x, y, 32 + rib * 28 + v * 14, 94 + rib * 44 + v * 20, 38 + rib * 22 + v * 12, 255, 0.35 + rib * 0.55, 22);
      }
    }, 3.6);
    putTile(TEX.CACTUS_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), e = (x < 4 || x > 59 || y < 4 || y > 59) ? -22 : 0;
        px(x, y, 44 + v * 22 + e, 114 + v * 30 + e, 48 + v * 16 + e, 255, 0.6 + v * 0.2, 22);
      }
    }, 2.4);
    putTile(TEX.TNT_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y);
        if (y >= 20 && y <= 43) px(x, y, 228 + v * 18, 224 + v * 18, 214 + v * 16, 255, 0.72, 24);
        else {
          const st = Math.sin(x * Math.PI / 4) * 14;
          px(x, y, 188 + st + v * 20, 40 + v * 14, 32 + v * 12, 255, 0.5 + st * 0.015, 30);
        }
      }
      const tnt16 = [[2,6],[3,6],[4,6],[3,7],[3,8],[3,9],[6,6],[6,7],[6,8],[6,9],[7,7],[8,8],[9,6],[9,7],[9,8],[9,9],[11,6],[12,6],[13,6],[12,7],[12,8],[12,9]];
      for (const [tx, ty] of tnt16) for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) px(tx * 4 + dx, ty * 4 + dy, 24, 24, 28, 255, 0.65, 18);
    }, 2.8);
    putTile(TEX.TNT_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), c = x >= 20 && x <= 43 && y >= 20 && y <= 43;
        if (c) px(x, y, 38 + v * 18, 38 + v * 18, 42 + v * 18, 255, 0.35, 15);
        else px(x, y, 182 + v * 24, 42 + v * 14, 32 + v * 12, 255, 0.68, 28);
      }
      for (let y = 28; y <= 35; y++) for (let x = 28; x <= 35; x++) px(x, y, 236, 224, 186, 255, 0.9, 25);
    }, 2.8);
    putTile(TEX.CRAFTING_TOP, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), rim = x < 6 || x > 57 || y < 6 || y > 57;
        const grid = !rim && (Math.abs(x - 22) < 1 || Math.abs(x - 41) < 1 || Math.abs(y - 22) < 1 || Math.abs(y - 41) < 1);
        if (rim) px(x, y, 86 + v * 22, 56 + v * 18, 30 + v * 12, 255, 0.80, 24);
        else if (grid) px(x, y, 58, 36, 18, 255, 0.18, 10);
        else px(x, y, 164 + v * 26, 122 + v * 22, 72 + v * 16, 255, 0.62, 30);
      }
    }, 3.6);
    putTile(TEX.CRAFTING_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y);
        if (y < 8 || y > 58) px(x, y, 82 + v * 20, 54 + v * 14, 28 + v * 10, 255, 0.78, 22);
        else px(x, y, 154 + v * 26, 114 + v * 22, 68 + v * 16, 255, 0.58, 28);
      }
      for (let y = 16; y <= 48; y++) for (let dx = 0; dx < 4; dx++) px(16 + dx, y, 178 - dx * 12, 186 - dx * 12, 196 - dx * 12, 255, 0.9, 170, 150);
      for (let x = 36; x <= 52; x++) for (let y = 20; y <= 26; y++) px(x, y, 118, 124, 134, 255, 0.9, 160, 150);
      for (let y = 27; y <= 50; y++) for (let dx = 0; dx < 4; dx++) px(43 + dx, y, 92 - dx * 6, 60 - dx * 4, 32 - dx * 2, 255, 0.85, 20);
    }, 3.2);

    // 32: Torch (64x64 blazing golden flame + sculpted wood post!)
    putTile(TEX.TORCH, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 24; y < 64; y++) for (let x = 28; x <= 35; x++) {
        const edge = x === 28 || x === 35;
        const grain = (y % 6 === 0) ? -14 : 0;
        px(x, y, (edge ? 82 : 128) + grain, (edge ? 56 : 90) + grain, (edge ? 30 : 48) + grain, 255, 0.65, 20);
      }
      for (let y = 20; y <= 25; y++) for (let x = 28; x <= 35; x++) px(x, y, 36, 28, 24, 255, 0.7, 20, 0, 60);
      for (let y = 7; y <= 21; y++) {
        const hw = y <= 10 ? 3 : (y <= 16 ? 7 : 5);
        for (let x = 31 - hw; x <= 32 + hw; x++) {
          const d = Math.hypot((x - 31.5) * 1.1, (y - 15) * 0.85);
          if (d < 3.0) px(x, y, 255, 254, 224, 255, 1.0, 255, 0, 255);
          else if (d < 5.5) px(x, y, 255, 196, 62, 255, 0.95, 255, 0, 245);
          else if (d < 7.5) px(x, y, 255, 108, 18, 220, 0.85, 200, 0, 210);
        }
      }
    }, 1.0);

    // 45: Glowing Iron Lantern (warm golden medieval cottage & pier lantern!)
    putTile(TEX.LANTERN, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      // Hanging chain at top
      for (let y = 0; y < 18; y++) {
        if ((y % 4) < 3) { px(31, y, 52, 56, 64, 255, 0.8, 150, 180); px(32, y, 76, 82, 92, 255, 0.85, 150, 180); }
      }
      // Dark wrought-iron cap & base + glowing amber-gold glass core
      for (let y = 18; y <= 58; y++) {
        const isCap = y <= 24 || y >= 52;
        const hw = (y >= 20 && y <= 54) ? 12 : 8;
        for (let x = 32 - hw; x <= 31 + hw; x++) {
          const isBar = isCap || x <= 32 - hw + 2 || x >= 31 + hw - 2 || Math.abs(x - 31.5) < 1.2;
          if (isBar) {
            px(x, y, 42, 46, 54, 255, 0.82, 160, 190, 0);
          } else {
            const dy = Math.abs(y - 38) / 14;
            const dx = Math.abs(x - 31.5) / 10;
            const core = Math.max(0, 1 - Math.hypot(dx, dy));
            px(x, y, 255, 172 + core * 78, 52 + core * 145, 255, 0.95, 230, 0, 255);
          }
        }
      }
    }, 1.5);

    // 46: Floating Lily Pad (lush scalloped lotus leaf with little pink blossom!)
    putTile(TEX.LILY_PAD, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 4; y < 60; y++) for (let x = 4; x < 60; x++) {
        const dx = x - 32, dy = y - 32;
        const r = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        if (r < 25 + Math.sin(ang * 5) * 1.4 && !(ang > -0.32 && ang < 0.32)) {
          const v = fbm(x, y);
          const vein = Math.abs(Math.sin(ang * 6)) < 0.08 ? 16 : 0;
          const rim = r > 22 ? -18 : 0;
          px(x, y, 36 + v * 24 + rim, 98 + v * 36 + vein + rim, 34 + v * 16, 255, 0.65 + vein * 0.01, 48);
        }
      }
      // Delicate pink lotus bud in center
      for (let y = 26; y <= 38; y++) for (let x = 26; x <= 38; x++) {
        const d = Math.hypot(x - 32, y - 32);
        if (d < 5.5) {
          if (d < 2.2) px(x, y, 255, 224, 96, 255, 0.95, 60);
          else px(x, y, 242, 134, 168, 255, 0.88, 50);
        }
      }
    }, 1.8);

    // 33..35, 42, 43: Tall Grass, Poppy, Dandelion, Blue Orchid, Sugar Cane
    putTile(TEX.TALL_GRASS, (px, fbm, n8, n16, n32, rand) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let b = 0; b < 14; b++) {
        const bx = 6 + ((b * 4 + rand() * 3) | 0);
        const h = 24 + ((rand() * 32) | 0);
        const lean = (bx < 32 ? -1 : 1) * (0.08 + rand() * 0.10);
        for (let i = 0; i < h; i++) {
          const cx = Math.round(bx + lean * i * i * 0.045);
          const cy = 63 - i;
          const t = i / h;
          const r = 42 + t * 58, g = 92 + t * 76, bl = 28 + t * 28;
          px(cx, cy, r, g, bl, 255, 0.5 + t * 0.4, 34);
          if (i < h * 0.72) px(cx + 1, cy, r * 0.82, g * 0.85, bl * 0.82, 255, 0.45 + t * 0.3, 28);
        }
      }
    }, 1.6);

    putTile(TEX.FLOWER_RED, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 32; y < 64; y++) { px(31, y, 42, 108, 36, 255); px(32, y, 56, 132, 44, 255); px(33, y, 36, 94, 30, 255); }
      for (let i = 0; i < 10; i++) { px(30 - i, 48 - (i >> 1), 54, 134, 42, 255); px(34 + i, 44 - (i >> 1), 50, 126, 40, 255); }
      for (let y = 14; y <= 34; y++) for (let x = 22; x <= 42; x++) {
        const d = Math.hypot(x - 32, y - 24);
        if (d < 9.5) {
          if (d < 2.8) px(x, y, 32, 18, 20, 255);
          else if (y < 24) px(x, y, 236, 56, 48, 255, 0.9, 44);
          else px(x, y, 188, 28, 30, 255, 0.75, 32);
        }
      }
    }, 1.5);

    putTile(TEX.FLOWER_YELLOW, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 36; y < 64; y++) { px(31, y, 44, 114, 38, 255); px(32, y, 58, 138, 46, 255); }
      for (let y = 18; y <= 36; y++) for (let x = 22; x <= 42; x++) {
        const d = Math.hypot(x - 32, y - 27);
        if (d < 8.8) {
          if (d < 3.2) px(x, y, 255, 244, 148, 255, 0.95, 52);
          else px(x, y, 242, 192, 30, 255, 0.85, 40);
        }
      }
    }, 1.5);

    putTile(TEX.FLOWER_BLUE, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (let y = 26; y < 64; y++) { px(31, y, 38, 102, 48, 255); px(32, y, 52, 126, 58, 255); }
      for (const [bx, by] of [[31, 18], [22, 26], [40, 24], [28, 33], [38, 35]]) {
        for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
          if (Math.abs(dx) + Math.abs(dy) <= 4) {
            const c = Math.abs(dx) + Math.abs(dy) <= 1;
            px(bx + dx, by + dy, c ? 220 : 48, c ? 250 : 186, c ? 255 : 244, 255, 0.9, 55, 0, c ? 70 : 18);
          }
        }
      }
    }, 1.5);

    putTile(TEX.SUGAR_CANE, (px) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
      for (const sx of [12, 26, 40, 51]) {
        for (let y = 0; y < TILE; y++) {
          const node = (y % 18) <= 1;
          for (let dx = 0; dx < 5; dx++) {
            const lit = dx === 1 || dx === 2 ? 22 : (dx === 4 ? -22 : 0);
            px(sx + dx, y, (node ? 128 : 82) + lit, (node ? 176 : 144) + lit, (node ? 70 : 48) + lit * 0.5, 255, 0.65 + lit * 0.008, 32);
          }
        }
      }
    }, 1.8);

    // 36..41: Lava, Gravel, Spruce Log, Bookshelf, Glowstone, Wool
    putTile(TEX.LAVA, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x * 1.1, y * 1.1);
        if (v > 0.62) px(x, y, 255, 242, 128, 255, 0.95, 120, 0, 255);
        else if (v > 0.36) px(x, y, 248, 120, 22, 255, 0.7, 90, 0, 240);
        else px(x, y, 142, 34, 14, 255, 0.3, 40, 0, 150);
      }
    }, 1.8);
    putTile(TEX.GRAVEL, (px, fbm, n8, n16) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), p = n16(x, y);
        const t = 88 + v * 52 + (p > 0.65 ? 28 : p < 0.3 ? -26 : 0);
        px(x, y, t, t - 2, t - 3, 255, 0.35 + p * 0.55, 26);
      }
    }, 3.6);
    putTile(TEX.SPRUCE_LOG_SIDE, (px, fbm, n8) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const ridge = Math.sin(x * 0.72 + n8(x, y) * 3.0) * 0.5 + 0.5;
        const h = ridge * 0.62 + fbm(x * 1.5, y * 0.45) * 0.38;
        px(x, y, 42 + h * 42, 30 + h * 30, 18 + h * 18, 255, h, 15);
      }
    }, 4.2);
    putTile(TEX.BOOKSHELF_SIDE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x * 0.3, y * 1.5);
        px(x, y, 148 + v * 26, 110 + v * 22, 64 + v * 16, 255, 0.72, 30);
      }
      const cols = [[172, 42, 40], [40, 102, 168], [42, 134, 62], [192, 144, 38], [126, 56, 152], [164, 78, 38]];
      for (const shelfY of [8, 36]) {
        for (let bx = 4; bx < 60; bx += 6) {
          const c = cols[((bx * 3 + shelfY) / 6 | 0) % cols.length];
          const bh = 16 + ((bx + shelfY) % 6);
          for (let y = shelfY + (20 - bh); y < shelfY + 20; y++) {
            for (let dx = 0; dx < 6; dx++) {
              const e = dx === 5 ? -26 : (dx === 0 ? 14 : 0);
              const gold = (y === shelfY + 8 || y === shelfY + 16);
              if (gold) px(bx + dx, y, 236, 210, 136, 255, 0.85, 140, 120);
              else px(bx + dx, y, c[0] + e, c[1] + e, c[2] + e, 255, dx === 5 ? 0.3 : 0.78, 38);
            }
          }
        }
      }
    }, 3.6);
    putTile(TEX.GLOWSTONE, (px, fbm, n8) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const v = fbm(x, y), cr = n8(x, y);
        if (cr > 0.50) px(x, y, 255, 240, 160, 255, 0.92, 150, 0, 255);
        else if (cr > 0.26) px(x, y, 224 + v * 28, 166 + v * 32, 66 + v * 22, 255, 0.65, 85, 0, 225);
        else px(x, y, 128 + v * 24, 82 + v * 18, 34 + v * 12, 255, 0.25, 30, 0, 100);
      }
    }, 3.2);
    putTile(TEX.WOOL_WHITE, (px, fbm) => {
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
        const weave = (((x >> 2) + (y >> 2)) & 1) ? 9 : -9;
        const v = fbm(x, y), c = 222 + v * 22 + weave;
        px(x, y, c, c, c - 4, 255, 0.5 + weave * 0.02 + v * 0.15, 12);
      }
    }, 2.2);

    // 48..55: Mining Cracks
    for (let stage = 0; stage < 8; stage++) {
      putTile(TEX.CRACK_0 + stage, (px, fbm, n8, n16, n32, rand) => {
        for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px(x, y, 0, 0, 0, 0);
        const rays = 3 + stage, len = 8 + stage * 4.2;
        for (let r = 0; r < rays; r++) {
          const ang = (r / rays) * Math.PI * 2 + 0.35;
          let cx = 31.5, cy = 31.5;
          for (let s = 0; s < len; s++) {
            cx += Math.cos(ang) * 1.15 + (rand() - 0.5) * 1.3;
            cy += Math.sin(ang) * 1.15 + (rand() - 0.5) * 1.3;
            const ix = cx | 0, iy = cy | 0;
            px(ix, iy, 10, 10, 14, 235);
            px(ix + 1, iy, 16, 16, 20, 195);
            px(ix, iy + 1, 18, 18, 22, 185);
          }
        }
      }, 0.5);
    }

    albedoCanvas.normalCanvas = normalCanvas;
    albedoCanvas.pbrCanvas = pbrCanvas;
    return albedoCanvas;
  }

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
    } else if (defObj.cross || defObj.flatTop) {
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

  // Authentic 16x16 Minecraft Pixel-Art Item Sprites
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
    '................','................','............OO..','...........OWO..',
    '..........OwWO..','.........OwWO...','........OwWO....','.......OwWO.....',
    '......OwWO......','.....OwWO.......','....OwWO........','...OwWO.........',
    '..OwWO..........','..OWO...........','..OO............','................'
  ];

  const COAL_GRID = [
    '................','................','................','......OOOO......',
    '....OODDDDO.....','...ODDLLDDDO....','..ODLLDDDDDDO...','..ODDDDDDDHDO...',
    '..ODDDDHHHDO....','...ODDDDDDDO....','...OODDDDDDO....','.....OODDDO.....',
    '......OOOO......','................','................','................'
  ];

  const IRON_GRID = [
    '................','................','................','................',
    '.......OOOOO....','.....OOHHHHHO...','....OHHHHHLLHO..','...OHHLLLLLLDO..',
    '..OHLLLLLLDDDO..','..OLLLLDDDDDO...','..OLDDDDDDDO....','...OODDDDDO.....',
    '.....OOOOO......','................','................','................'
  ];

  const DIAMOND_GRID = [
    '................','................','......OOOO......','....OOHHHHO.....',
    '...OHHWWWLLO....','..OHHWLLLLLDO...','..OHLLLLLLLDO...','..OLLLLLLLLDO...',
    '..ODLLLLLLDDO...','...ODLLLLDDO....','....ODLLDDO.....','.....ODDDO......',
    '......ODO.......','.......O........','................','................'
  ];

  const MEAT_GRID = [
    '................','................','................','.....OOOOOO.....',
    '...OODDDDDDO....','..ODDLLLLLLDO...','..ODLLFFLLLLDO..','.ODLLFWWFLLLDO..',
    '.ODLLLFFLLLLDO..','.ODLLLLLLLLDDO..','..ODLLLLLLDDO...','..OODDDDDDDO....',
    '....OOOOOOO.....','................','................','................'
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

    if ((defObj.cross || defObj.flatTop) && atlasCanvas) {
      const tIdx = defObj.faces[0];
      const sx = (tIdx % ATLAS_COLS) * TILE;
      const sy = ((tIdx / ATLAS_COLS) | 0) * TILE;
      const ctx = atlasCanvas.getContext('2d');
      const img = ctx.getImageData(sx, sy, TILE, TILE).data;
      const step = TILE / 16;
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const idx = ((y * step + 1) * TILE + (x * step + 1)) * 4;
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
