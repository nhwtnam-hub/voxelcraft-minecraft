/* Main Game Loop, Physics, Controls, Inventory, Crafting, Save/Load */
(function (global) {
  'use strict';

  const { BLOCK, BLOCK_DEF, RECIPES, CREATIVE_PALETTE, buildTextureAtlas, getBlockIconDataURL } = global.MCBlocks;
  const { World } = global.MCWorld;
  const { ParticleSystem, EntityManager } = global.MCEntities;
  const { VoxelRenderer } = global.MCRenderer;
  const audio = global.MCAudio;

  const SAVE_KEY = 'voxelcraft_save_v1';

  class VoxelCraftGame {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.atlasCanvas = buildTextureAtlas();
      this.renderer = new VoxelRenderer(this.canvas, this.atlasCanvas);
      this.particles = new ParticleSystem(320);
      this.entities = new EntityManager();

      this.mode = 'survival'; // 'survival' | 'creative'
      this.weather = 'sunny'; // 'sunny' | 'after_rain' | 'rain'
      this.sprintFactor = 0;
      this.renderDist = 5;
      this.dayTime = 0.058; // dramatic golden-hour sun angle for blazing shafts & shadows
      this.time = 0;
      this.paused = true;
      this.started = false;
      this.invOpen = false;
      this.debugVisible = false;
      this.invTab = 'craft';

      // Player state
      this.player = {
        x: 0.5, y: 36, z: 0.5,
        vx: 0, vy: 0, vz: 0,
        yaw: 0.78, pitch: -0.10,
        onGround: false,
        flying: false,
        inWater: false,
        hp: 20,
        maxHp: 20,
        hunger: 20,
        maxHunger: 20,
        fallStartY: 36,
        selectedSlot: 0
      };

      // 9 hotbar slots + 18 storage slots
      this.hotbar = new Array(9).fill(null);
      this.storage = new Array(18).fill(null);

      // Input state
      this.keys = new Set();
      this.mouseLeft = false;
      this.mouseRight = false;
      this.pointerLocked = false;
      this.dragLooking = false;
      this.lastSpaceTime = 0;

      // Mining & animation
      this.targetHit = null;
      this.miningBlockKey = null;
      this.miningTime = 0;
      this.miningRequired = 1;
      this.mineSoundTimer = 0;
      this.placeCooldown = 0;
      this.handSwing = 0;
      this.walkBob = 0;
      this.stepDist = 0;
      this.fovCurrent = 72;
      this.damageFlashTimer = 0;
      this.hungerTimer = 0;
      this.regenTimer = 0;
      this.fpsFrames = 0;
      this.fpsTimer = 0;
      this.fps = 60;
      this.toastTimer = null;
      this.envCheckTimer = 0;
      this.nearWaterFactor = 0;
      this.inCaveState = false;

      this._initWorld('2026', true);
      this._bindUI();
      this._bindInput();
      this._renderHotbar();
      this._renderStatusBars();

      this.lastTime = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _initWorld(seedStr, tryLoadSave = false) {
      if (this.world) {
        for (const chunk of this.world.chunks.values()) this.renderer.disposeChunk(chunk);
      }
      this.entities.clear();
      this.particles.list.length = 0;

      let loaded = null;
      if (tryLoadSave) {
        try {
          const raw = localStorage.getItem(SAVE_KEY);
          if (raw) loaded = JSON.parse(raw);
        } catch (e) {}
      }

      const finalSeed = (loaded && loaded.seed) ? loaded.seed : seedStr;
      this.world = new World(finalSeed);
      this.world.onChunkDispose = (chunk) => this.renderer.disposeChunk(chunk);
      document.getElementById('inp-seed').value = finalSeed;

      if (loaded && loaded.deltas) {
        this.world.loadDeltas(loaded.deltas);
      }

      // Generate initial chunks synchronously around spawn so title screen looks lush immediately
      const spawn = this.world.getSpawnPoint();
      if (loaded && loaded.player) {
        Object.assign(this.player, loaded.player);
        this.mode = loaded.mode || 'survival';
        this.dayTime = typeof loaded.dayTime === 'number' ? loaded.dayTime : 0.11;
        if (Array.isArray(loaded.hotbar)) this.hotbar = loaded.hotbar;
        if (Array.isArray(loaded.storage)) this.storage = loaded.storage;
        document.getElementById('sel-mode').value = this.mode;
      } else {
        this.player.x = spawn.x;
        this.player.y = spawn.y;
        this.player.z = spawn.z;
        this.player.vx = this.player.vy = this.player.vz = 0;
        this.player.hp = 20;
        this.player.hunger = 20;
        this.player.flying = false;
        this.player.fallStartY = spawn.y;
        this._setupStarterInventory();
      }

      // Pre-generate 3x3 chunk radius around player + build picturesque illuminated lakeside cottage & pier!
      const pcx = World.chunkCoord(Math.floor(this.player.x));
      const pcz = World.chunkCoord(Math.floor(this.player.z));
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          this.world.ensureChunk(pcx + dx, pcz + dz);
        }
      }
      this.world.buildShowcaseLakesideVillage();
      this.entities.spawnInitialMobs(this.world, this.player);
      this._renderHotbar();
      this._renderStatusBars();
    }

    _setupStarterInventory() {
      this.hotbar.fill(null);
      this.storage.fill(null);
      if (this.mode === 'creative') {
        const defaults = [
          BLOCK.GRASS, BLOCK.STONE, BLOCK.PLANKS_OAK, BLOCK.BRICKS,
          BLOCK.GLASS, BLOCK.WOOD_OAK, BLOCK.TORCH, BLOCK.TNT, BLOCK.GLOWSTONE
        ];
        defaults.forEach((id, i) => { this.hotbar[i] = { id, count: 64 }; });
      } else {
        this.hotbar[0] = { id: BLOCK.WOOD_PICKAXE, count: 1 };
        this.hotbar[1] = { id: BLOCK.WOOD_SWORD, count: 1 };
        this.hotbar[2] = { id: BLOCK.TORCH, count: 8 };
        this.hotbar[3] = { id: BLOCK.PLANKS_OAK, count: 16 };
        this.hotbar[4] = { id: BLOCK.COBBLESTONE, count: 12 };
        this.hotbar[5] = { id: BLOCK.COOKED_MEAT, count: 4 };
        this.hotbar[6] = { id: BLOCK.LANTERN, count: 6 };
      }
    }

    saveWorld() {
      try {
        const data = {
          seed: this.world.seedStr,
          mode: this.mode,
          dayTime: this.dayTime,
          player: {
            x: this.player.x, y: this.player.y, z: this.player.z,
            yaw: this.player.yaw, pitch: this.player.pitch,
            hp: this.player.hp, hunger: this.player.hunger,
            flying: this.player.flying, selectedSlot: this.player.selectedSlot
          },
          hotbar: this.hotbar,
          storage: this.storage,
          deltas: this.world.serializeDeltas()
        };
        localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        this.showToast('💾 Đã lưu thế giới thành công!');
      } catch (e) {
        this.showToast('Không thể lưu vào trình duyệt (LocalStorage bị chặn).');
      }
    }

    showToast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
    }

    _bindUI() {
      const btnPlay = document.getElementById('btn-play');
      const selMode = document.getElementById('sel-mode');
      const selShader = document.getElementById('sel-shader');
      const selWeather = document.getElementById('sel-weather');
      const selBlur = document.getElementById('sel-blur');
      const rngRender = document.getElementById('rng-render');
      const lblRender = document.getElementById('lbl-render');
      const btnTime = document.getElementById('btn-time');
      const btnMute = document.getElementById('btn-mute');
      const btnMusic = document.getElementById('btn-music');
      const btnSave = document.getElementById('btn-save');
      const btnNew = document.getElementById('btn-new');
      const btnCloseInv = document.getElementById('btn-close-inv');
      const tabCraft = document.getElementById('tab-craft');
      const tabCreative = document.getElementById('tab-creative');

      btnPlay.addEventListener('click', () => {
        audio.init();
        this.started = true;
        this.paused = false;
        this.invOpen = false;
        this._syncOverlays();
        this._requestPointerLock();
      });

      selMode.addEventListener('change', () => {
        this.mode = selMode.value;
        if (this.mode === 'survival') this.player.flying = false;
        this._renderStatusBars();
        this._renderHotbar();
        this.showToast(this.mode === 'creative' ? '✨ Chế độ Sáng tạo: Nhấn Space 2 lần để bay!' : '⚔ Chế độ Sinh tồn đã bật!');
      });

      if (selShader) {
        selShader.addEventListener('change', () => {
          this.renderer.setShaderPreset(selShader.value);
          const names = { ultra: '✨ Ultra 5.0 (12 Kỹ thuật Shader)', balanced: '🌤 Shader Cân bằng', classic: '🧱 Đồ họa Cổ điển' };
          this.showToast('Đã chuyển: ' + (names[selShader.value] || selShader.value));
        });
      }

      if (selWeather) {
        selWeather.addEventListener('change', () => {
          this.setWeather(selWeather.value);
        });
      }

      if (selBlur) {
        selBlur.addEventListener('change', () => {
          this.renderer.motionBlurEnabled = selBlur.value === 'on';
          this.showToast(this.renderer.motionBlurEnabled ? '⚡ Motion Blur: BẬT' : 'Motion Blur: TẮT');
        });
      }

      rngRender.addEventListener('input', () => {
        this.renderDist = parseInt(rngRender.value, 10);
        lblRender.textContent = this.renderDist;
      });

      btnTime.addEventListener('click', () => this.cycleLightingMood());

      btnMute.addEventListener('click', () => {
        audio.setMuted(!audio.muted);
        btnMute.textContent = audio.muted ? '🔇 Âm thanh: Tắt' : '🔊 Âm thanh: Bật';
      });

      if (btnMusic) {
        btnMusic.addEventListener('click', () => {
          audio.setMusicEnabled(!audio.musicEnabled);
          btnMusic.textContent = audio.musicEnabled ? '🎵 Nhạc nền: Bật' : '🎵 Nhạc nền: Tắt';
        });
      }

      btnSave.addEventListener('click', () => this.saveWorld());

      btnNew.addEventListener('click', () => {
        const seed = document.getElementById('inp-seed').value.trim() || String((Math.random() * 999999) | 0);
        try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
        this._initWorld(seed, false);
        this.showToast('🌍 Đã tạo thế giới mới (Seed: ' + seed + ')');
      });

      btnCloseInv.addEventListener('click', () => this.toggleInventory(false));

      tabCraft.addEventListener('click', () => {
        this.invTab = 'craft';
        this._renderInventoryModal();
      });
      tabCreative.addEventListener('click', () => {
        this.invTab = 'creative';
        this._renderInventoryModal();
      });
    }

    _requestPointerLock() {
      if (this.canvas.requestPointerLock) {
        try {
          const p = this.canvas.requestPointerLock();
          if (p && p.catch) p.catch(() => {});
        } catch (e) {}
      }
    }

    _syncOverlays() {
      const menu = document.getElementById('menu-overlay');
      const inv = document.getElementById('inv-modal');
      const cross = document.getElementById('crosshair');
      const hudBottom = document.getElementById('hud-bottom');
      const hint = document.getElementById('controls-hint');
      const btnPlay = document.getElementById('btn-play');

      btnPlay.textContent = this.started ? '▶ Tiếp tục chơi' : '▶ Bắt đầu chơi';
      menu.classList.toggle('hidden', !this.paused);
      inv.classList.toggle('hidden', !this.invOpen);

      const playing = !this.paused && !this.invOpen;
      cross.style.display = playing ? 'block' : 'none';
      hudBottom.style.display = this.started ? 'flex' : 'none';
      hint.style.display = playing ? 'block' : 'none';
    }

    toggleInventory(force) {
      if (!this.started) return;
      const next = typeof force === 'boolean' ? force : !this.invOpen;
      this.invOpen = next;
      if (next) {
        this.paused = false;
        this.keys.clear();
        this.mouseLeft = this.mouseRight = false;
        if (document.pointerLockElement) document.exitPointerLock();
        this._renderInventoryModal();
      } else {
        this._requestPointerLock();
      }
      this._syncOverlays();
    }

    _bindInput() {
      window.addEventListener('resize', () => this.renderer.resize());

      document.addEventListener('pointerlockchange', () => {
        this.pointerLocked = document.pointerLockElement === this.canvas;
        if (!this.pointerLocked && this.started && !this.invOpen && !this.paused) {
          this.paused = true;
          this.keys.clear();
          this.mouseLeft = this.mouseRight = false;
          this._syncOverlays();
        }
      });

      window.addEventListener('keydown', (e) => {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') return;

        if (e.code === 'KeyE') {
          if (this.started && !this.paused) {
            e.preventDefault();
            this.toggleInventory();
          }
          return;
        }
        if (e.code === 'Escape') {
          if (this.invOpen) {
            this.toggleInventory(false);
          } else if (this.started && !this.paused) {
            this.paused = true;
            this.keys.clear();
            this._syncOverlays();
          }
          return;
        }
        if (e.code === 'F3') {
          e.preventDefault();
          this.debugVisible = !this.debugVisible;
          document.getElementById('debug-hud').style.display = this.debugVisible ? 'block' : 'none';
          if (this.debugVisible) this._updateDebugHUD();
          return;
        }
        if (e.code === 'KeyG' && !e.repeat) {
          this.cycleLightingMood();
          return;
        }
        if (e.code === 'KeyR' && !e.repeat) {
          this.cycleWeather();
          return;
        }
        if (e.code === 'KeyM') {
          audio.setMuted(!audio.muted);
          document.getElementById('btn-mute').textContent = audio.muted ? '🔇 Âm thanh: Tắt' : '🔊 Âm thanh: Bật';
          this.showToast(audio.muted ? '🔇 Đã tắt âm thanh' : '🔊 Đã bật âm thanh');
          return;
        }

        if (this.paused || this.invOpen) return;

        // Number keys 1..9
        if (e.code.startsWith('Digit')) {
          const n = parseInt(e.code.slice(5), 10);
          if (n >= 1 && n <= 9) {
            this.player.selectedSlot = n - 1;
            this._renderHotbar();
          }
        }

        // Double-tap Space to fly in Creative mode
        if (e.code === 'Space' && !e.repeat) {
          const now = performance.now();
          if (this.mode === 'creative' && now - this.lastSpaceTime < 300) {
            this.player.flying = !this.player.flying;
            this.player.vy = 0;
            this.showToast(this.player.flying ? '🕊 Chế độ bay: BẬT' : '🕊 Chế độ bay: TẮT');
          }
          this.lastSpaceTime = now;
        }

        this.keys.add(e.code);
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (this.paused || this.invOpen) return;
        audio.init();
        if (!this.pointerLocked) {
          this._requestPointerLock();
        }
        if (e.button === 0) {
          this.mouseLeft = true;
          this._onLeftClickImmediate();
        } else if (e.button === 2) {
          this.mouseRight = true;
          this._onRightClickAction();
        }
      });

      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) {
          this.mouseLeft = false;
          this.miningTime = 0;
          this.miningBlockKey = null;
        }
        if (e.button === 2) this.mouseRight = false;
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('mousemove', (e) => {
        if (this.paused || this.invOpen) return;
        if (this.pointerLocked) {
          const sens = 0.0022;
          this.player.yaw += e.movementX * sens;
          this.player.pitch = Math.max(-1.52, Math.min(1.52, this.player.pitch - e.movementY * sens));
        }
      });

      window.addEventListener('wheel', (e) => {
        if (this.paused || this.invOpen) return;
        const dir = Math.sign(e.deltaY);
        this.player.selectedSlot = (this.player.selectedSlot + dir + 9) % 9;
        this._renderHotbar();
      }, { passive: true });
    }

    _getCameraBasis() {
      const cp = Math.cos(this.player.pitch), sp = Math.sin(this.player.pitch);
      const cy = Math.cos(this.player.yaw), sy = Math.sin(this.player.yaw);
      return {
        eye: [this.player.x, this.player.y + 1.56, this.player.z],
        fwd: [sy * cp, sp, -cy * cp]
      };
    }

    _onLeftClickImmediate() {
      this.handSwing = 1.0;
      const { eye, fwd } = this._getCameraBasis();
      const held = this.hotbar[this.player.selectedSlot];
      const def = held ? BLOCK_DEF[held.id] : null;
      const dmg = (def && def.damage) ? def.damage : 2;
      const isSword = !!(def && def.iconType && def.iconType.startsWith('sword_'));

      // Check mob hit first (physical 3D loot drops onto the ground!)
      const hitMob = this.entities.hitMobByRay(
        eye[0], eye[1], eye[2], fwd[0], fwd[1], fwd[2],
        4.8, dmg, this.particles, audio
      );
      if (hitMob) return;

      // Airy tool/sword swing whoosh
      if (!this.targetHit || this.mode === 'survival') {
        audio.playSwing(isSword);
      }

      // Instant break in creative mode
      if (this.mode === 'creative' && this.targetHit) {
        this._breakBlock(this.targetHit.x, this.targetHit.y, this.targetHit.z, this.targetHit.id);
      }
    }

    _onRightClickAction() {
      if (this.placeCooldown > 0) return;
      this.placeCooldown = 0.22;
      this.handSwing = 1.0;

      const held = this.hotbar[this.player.selectedSlot];

      // Eat food if holding meat & damaged/hungry
      if (held && held.id === BLOCK.COOKED_MEAT && this.mode === 'survival') {
        if (this.player.hp < this.player.maxHp || this.player.hunger < this.player.maxHunger) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 6);
          this.player.hunger = Math.min(this.player.maxHunger, this.player.hunger + 8);
          this._consumeSelected(1);
          audio.playEat();
          this._renderStatusBars();
          this.showToast('🍖 Đã hồi máu và thể lực!');
          return;
        }
      }

      if (!this.targetHit) return;
      const { x, y, z, nx, ny, nz, id } = this.targetHit;

      // Interact with Crafting Table
      if (id === BLOCK.CRAFTING_TABLE) {
        this.invTab = 'craft';
        this.toggleInventory(true);
        return;
      }

      // Ignite TNT on right click!
      if (id === BLOCK.TNT) {
        this.world.setBlock(x, y, z, BLOCK.AIR);
        this.entities.addPrimedTNT(x, y, z);
        audio.playFuse();
        this.showToast('💥 TNT đã kích hoạt! Chạy ngay!');
        return;
      }

      // Place held block
      if (!held) return;
      const def = BLOCK_DEF[held.id];
      if (!def || def.isItem) return;

      const px = x + nx, py = y + ny, pz = z + nz;
      // Prevent placing solid block inside player's own AABB
      if (def.solid) {
        const pMinX = this.player.x - 0.30, pMaxX = this.player.x + 0.30;
        const pMinY = this.player.y, pMaxY = this.player.y + 1.75;
        const pMinZ = this.player.z - 0.30, pMaxZ = this.player.z + 0.30;
        if (px + 1 > pMinX && px < pMaxX && py + 1 > pMinY && py < pMaxY && pz + 1 > pMinZ && pz < pMaxZ) {
          return;
        }
      }

      if (this.world.setBlock(px, py, pz, held.id)) {
        audio.playPlace(def.sound);
        if (this.mode === 'survival') {
          this._consumeSelected(1);
        }
      }
    }

    _breakBlock(bx, by, bz, id) {
      const def = BLOCK_DEF[id];
      if (!def || (this.mode === 'survival' && def.hardness >= 999)) return;
      this.world.setBlock(bx, by, bz, BLOCK.AIR);
      this.particles.spawnBlockBreak(bx, by, bz, id, 16);
      audio.playBreak(def.sound);
      if (this.mode === 'survival' && def.drop && def.drop !== BLOCK.AIR) {
        this.addItem(def.drop, 1);
        audio.playPop();
      }
      this.miningTime = 0;
      this.miningBlockKey = null;
    }

    _consumeSelected(amount) {
      const slot = this.hotbar[this.player.selectedSlot];
      if (!slot) return;
      slot.count -= amount;
      if (slot.count <= 0) this.hotbar[this.player.selectedSlot] = null;
      this._renderHotbar();
    }

    addItem(id, count) {
      const def = BLOCK_DEF[id];
      const maxStack = (def && def.isItem && (def.miningMult || def.damage)) ? 1 : 64;
      // Stack into hotbar then storage
      for (const arr of [this.hotbar, this.storage]) {
        for (let i = 0; i < arr.length; i++) {
          if (arr[i] && arr[i].id === id && arr[i].count < maxStack) {
            const add = Math.min(count, maxStack - arr[i].count);
            arr[i].count += add;
            count -= add;
            if (count <= 0) { this._renderHotbar(); return true; }
          }
        }
      }
      // Empty slot
      for (const arr of [this.hotbar, this.storage]) {
        for (let i = 0; i < arr.length; i++) {
          if (!arr[i]) {
            const add = Math.min(count, maxStack);
            arr[i] = { id, count: add };
            count -= add;
            if (count <= 0) { this._renderHotbar(); return true; }
          }
        }
      }
      this._renderHotbar();
      return false;
    }

    countItem(id) {
      let total = 0;
      for (const arr of [this.hotbar, this.storage]) {
        for (const s of arr) if (s && s.id === id) total += s.count;
      }
      return total;
    }

    removeItem(id, count) {
      for (const arr of [this.storage, this.hotbar]) {
        for (let i = 0; i < arr.length; i++) {
          if (arr[i] && arr[i].id === id) {
            const take = Math.min(count, arr[i].count);
            arr[i].count -= take;
            count -= take;
            if (arr[i].count <= 0) arr[i] = null;
            if (count <= 0) return true;
          }
        }
      }
      return false;
    }

    craftRecipe(recipe) {
      for (const ing of recipe.ingredients) {
        if (this.countItem(ing.id) < ing.count) return;
      }
      for (const ing of recipe.ingredients) {
        this.removeItem(ing.id, ing.count);
      }
      this.addItem(recipe.out, recipe.count);
      audio.playCraft();
      this._renderInventoryModal();
      this._renderHotbar();
    }

    _damagePlayer(amount) {
      if (this.mode === 'creative') return;
      this.player.hp = Math.max(0, this.player.hp - amount);
      this.damageFlashTimer = 0.35;
      audio.playHurt();
      this._renderStatusBars();
      if (this.player.hp <= 0) {
        const sp = this.world.getSpawnPoint();
        this.player.x = sp.x; this.player.y = sp.y; this.player.z = sp.z;
        this.player.vx = this.player.vy = this.player.vz = 0;
        this.player.hp = this.player.maxHp;
        this.player.hunger = this.player.maxHunger;
        this.player.fallStartY = sp.y;
        this.showToast('💀 Bạn đã hồi sinh tại điểm xuất phát!');
        this._renderStatusBars();
      }
    }

    _updatePlayerPhysics(dt) {
      const p = this.player;
      // Arrow-key camera look fallback
      const lookSpeed = 2.0;
      if (this.keys.has('ArrowLeft')) p.yaw -= lookSpeed * dt;
      if (this.keys.has('ArrowRight')) p.yaw += lookSpeed * dt;
      if (this.keys.has('ArrowUp')) p.pitch = Math.min(1.52, p.pitch + lookSpeed * dt);
      if (this.keys.has('ArrowDown')) p.pitch = Math.max(-1.52, p.pitch - lookSpeed * dt);

      let moveF = 0, moveR = 0;
      if (this.keys.has('KeyW')) moveF += 1;
      if (this.keys.has('KeyS')) moveF -= 1;
      if (this.keys.has('KeyD')) moveR += 1;
      if (this.keys.has('KeyA')) moveR -= 1;

      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const targetFov = (sprinting && moveF > 0) ? 81 : 72;
      this.fovCurrent += (targetFov - this.fovCurrent) * Math.min(1, dt * 10);
      const targetSprint = ((sprinting && moveF > 0) || (p.flying && (moveF !== 0 || moveR !== 0))) ? 1.0 : 0.0;
      this.sprintFactor += (targetSprint - this.sprintFactor) * Math.min(1, dt * 7);

      const feetBlock = this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 0.2), Math.floor(p.z));
      const headBlock = this.world.getBlock(Math.floor(p.x), Math.floor(p.y + 1.56), Math.floor(p.z));
      const wasInWater = p.inWater;
      p.inWater = (feetBlock === BLOCK.WATER || headBlock === BLOCK.WATER);
      if (p.inWater && !wasInWater) {
        audio.playSplash(true);
        this.particles.spawnWaterSplash(p.x, p.y + 0.4, p.z, 16, 1.25);
      }

      if (feetBlock === BLOCK.LAVA && this.mode === 'survival' && Math.random() < dt * 2.2) {
        this._damagePlayer(3);
      }

      // Compute horizontal wish velocity
      const sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);
      let wx = sinY * moveF + cosY * moveR;
      let wz = -cosY * moveF + sinY * moveR;
      const len = Math.hypot(wx, wz);
      if (len > 0) { wx /= len; wz /= len; }

      const speed = p.flying ? (sprinting ? 14.5 : 9.5) : p.inWater ? 3.2 : (sprinting ? 7.2 : 4.8);
      const accel = p.onGround || p.flying ? 18 : 6.5;
      p.vx += (wx * speed - p.vx) * Math.min(1, dt * accel);
      p.vz += (wz * speed - p.vz) * Math.min(1, dt * accel);

      if (p.flying) {
        let vyTarget = 0;
        if (this.keys.has('Space')) vyTarget += 7.5;
        if (this.keys.has('ControlLeft') || this.keys.has('KeyC')) vyTarget -= 7.5;
        p.vy += (vyTarget - p.vy) * Math.min(1, dt * 14);
      } else if (p.inWater) {
        p.vy -= 7.0 * dt;
        if (this.keys.has('Space')) p.vy = Math.min(4.2, p.vy + 18 * dt);
        p.vy = Math.max(-4.5, p.vy);
        p.fallStartY = p.y;
      } else {
        p.vy -= 26.0 * dt;
        p.vy = Math.max(-36, p.vy);
        if (this.keys.has('Space') && p.onGround) {
          p.vy = 8.7;
          p.onGround = false;
          audio.playJump();
        }
      }

      // Axis-separated AABB collision resolution
      const r = 0.28, h = 1.75;
      const collidesAt = (cx, cy, cz) => {
        const minX = Math.floor(cx - r), maxX = Math.floor(cx + r);
        const minY = Math.floor(cy), maxY = Math.floor(cy + h);
        const minZ = Math.floor(cz - r), maxZ = Math.floor(cz + r);
        for (let bx = minX; bx <= maxX; bx++) {
          for (let by = minY; by <= maxY; by++) {
            for (let bz = minZ; bz <= maxZ; bz++) {
              if (this.world.isSolid(bx, by, bz)) return true;
            }
          }
        }
        return false;
      };

      // Move X
      const nx = p.x + p.vx * dt;
      if (!collidesAt(nx, p.y, p.z)) p.x = nx;
      else p.vx = 0;

      // Move Z
      const nz = p.z + p.vz * dt;
      if (!collidesAt(p.x, p.y, nz)) p.z = nz;
      else p.vz = 0;

      // Move Y
      const wasOnGround = p.onGround;
      const impactVy = p.vy;
      const ny = p.y + p.vy * dt;
      if (!collidesAt(p.x, ny, p.z)) {
        p.y = ny;
        p.onGround = false;
      } else {
        if (p.vy < 0) {
          // Landed!
          if (!wasOnGround && impactVy < -4.2 && !p.inWater) {
            const underId = this.world.getBlock(Math.floor(p.x), Math.floor(ny), Math.floor(p.z));
            const uDef = BLOCK_DEF[underId];
            audio.playLand(uDef ? uDef.sound : 'stone', Math.abs(impactVy));
          }
          if (!p.flying && !p.inWater && this.mode === 'survival') {
            const fallDist = p.fallStartY - p.y;
            if (fallDist > 4.2) {
              this._damagePlayer(Math.floor(fallDist - 3.2));
            }
          }
          p.y = Math.floor(ny) + 1.0005;
          p.onGround = true;
          p.fallStartY = p.y;
        } else {
          p.y = Math.floor(ny + h) - h - 0.001;
        }
        p.vy = 0;
      }

      if (p.onGround || p.vy > 0) p.fallStartY = Math.max(p.fallStartY, p.y);
      if (p.y < -8) this._damagePlayer(99);

      // Walk bob & realistic footstep / water wading audio
      const horizSpeed = Math.hypot(p.vx, p.vz);
      if ((p.onGround || p.inWater) && horizSpeed > 0.4) {
        this.walkBob += dt * horizSpeed * 2.1;
        this.stepDist += horizSpeed * dt;
        const stepThreshold = p.inWater ? 2.2 : (sprinting ? 1.65 : 1.85);
        if (this.stepDist > stepThreshold) {
          this.stepDist = 0;
          if (p.inWater) {
            audio.playStep('water', sprinting);
            this.particles.spawnWaterSplash(p.x, p.y + 0.25, p.z, sprinting ? 10 : 6, sprinting ? 1.1 : 0.75);
          } else {
            const underId = this.world.getBlock(Math.floor(p.x), Math.floor(p.y - 0.2), Math.floor(p.z));
            const def = BLOCK_DEF[underId];
            audio.playStep(def ? def.sound : 'stone', sprinting);
            // Wet puddle water splash when running after/during rain!
            if (this.weather !== 'sunny' && sprinting) {
              this.particles.spawnWaterSplash(p.x, p.y + 0.08, p.z, 5, 0.7);
            }
          }
        }
      }
    }

    _updateMining(dt) {
      if (this.placeCooldown > 0) this.placeCooldown -= dt;
      if (this.handSwing > 0) this.handSwing = Math.max(0, this.handSwing - dt * 4.5);

      const { eye, fwd } = this._getCameraBasis();
      this.targetHit = this.world.raycast(eye[0], eye[1], eye[2], fwd[0], fwd[1], fwd[2], 5.6);

      if (this.mouseLeft && this.targetHit && this.mode === 'survival') {
        const key = `${this.targetHit.x},${this.targetHit.y},${this.targetHit.z}`;
        if (key !== this.miningBlockKey) {
          this.miningBlockKey = key;
          this.miningTime = 0;
        }
        const def = BLOCK_DEF[this.targetHit.id];
        if (!def || def.hardness >= 999) {
          this.miningTime = 0;
          return;
        }
        const held = this.hotbar[this.player.selectedSlot];
        const heldDef = held ? BLOCK_DEF[held.id] : null;
        let mult = 1.0;
        if (heldDef && heldDef.miningMult && (def.toolType === 'pickaxe' || def.hardness >= 1.2)) {
          mult = heldDef.miningMult;
        }
        this.miningRequired = Math.max(0.08, def.hardness / mult);
        this.miningTime += dt;

        // Rhythmic arm swing & chip particles
        if (this.handSwing <= 0.15) this.handSwing = 1.0;
        this.mineSoundTimer -= dt;
        if (this.mineSoundTimer <= 0) {
          this.mineSoundTimer = 0.22;
          audio.playMineHit(def.sound);
          this.particles.spawnBlockBreak(this.targetHit.x, this.targetHit.y, this.targetHit.z, this.targetHit.id, 3);
        }

        if (this.miningTime >= this.miningRequired) {
          this._breakBlock(this.targetHit.x, this.targetHit.y, this.targetHit.z, this.targetHit.id);
        }
      } else {
        this.miningTime = 0;
        this.miningBlockKey = null;
      }
    }

    _renderHotbar() {
      const container = document.getElementById('hotbar');
      container.innerHTML = '';
      for (let i = 0; i < 9; i++) {
        const slot = this.hotbar[i];
        const div = document.createElement('div');
        div.className = 'slot' + (i === this.player.selectedSlot ? ' active' : '');
        div.innerHTML = `<span class="slot-num">${i + 1}</span>`;
        if (slot) {
          const img = document.createElement('img');
          img.src = getBlockIconDataURL(slot.id, this.atlasCanvas);
          div.appendChild(img);
          if (slot.count > 1 || this.mode === 'survival') {
            const cnt = document.createElement('span');
            cnt.className = 'count';
            cnt.textContent = this.mode === 'creative' ? '∞' : slot.count;
            div.appendChild(cnt);
          }
        }
        div.addEventListener('click', () => {
          this.player.selectedSlot = i;
          this._renderHotbar();
        });
        container.appendChild(div);
      }

      const active = this.hotbar[this.player.selectedSlot];
      const lbl = document.getElementById('item-label');
      lbl.textContent = active && BLOCK_DEF[active.id] ? BLOCK_DEF[active.id].name : '';
    }

    cycleLightingMood() {
      // Clear stale ambient fireflies/motes immediately when jumping time of day
      this.particles.list = this.particles.list.filter(p => p.floatPhase === undefined);
      if (this.dayTime < 0.16) {
        this.dayTime = 0.23;
        this.showToast('☀ Trưa nắng xanh trong');
      } else if (this.dayTime < 0.38) {
        this.dayTime = 0.478;
        this.showToast('🌇 Hoàng hôn rực lửa (God Rays & Đom đóm)');
      } else if (this.dayTime < 0.60) {
        this.dayTime = 0.74;
        this.showToast('🌙 Đêm đầy sao — Cầm Đuốc (phím 3) để chiếu sáng động!');
      } else {
        this.dayTime = 0.082;
        this.showToast('🌅 Bình minh vàng rực');
      }
      this._updateDebugHUD();
    }

    setWeather(w) {
      this.weather = w;
      const sel = document.getElementById('sel-weather');
      if (sel) sel.value = w;
      const labels = {
        sunny: '☀ Thời tiết: Nắng đẹp (Nước gương + God Rays)',
        after_rain: '💧 Thời tiết: Sau cơn mưa (Vũng nước bóng gương!)',
        rain: '🌧 Thời tiết: Mưa rào (Hạt mưa + Sóng vũng + Sấm)'
      };
      this.showToast(labels[w] || w);
      this._updateDebugHUD();
    }

    cycleWeather() {
      const order = ['sunny', 'after_rain', 'rain'];
      const next = order[(order.indexOf(this.weather) + 1) % order.length];
      this.setWeather(next);
    }

    _renderStatusBars() {
      const bars = document.getElementById('status-bars');
      if (this.mode === 'creative') {
        bars.style.display = 'none';
        return;
      }
      bars.style.display = 'flex';
      const hpBar = document.getElementById('health-bar');
      const hgBar = document.getElementById('hunger-bar');

      const heartSvg = (state) => {
        const fillL = state === 'empty' ? '#2c1e22' : '#e82936';
        const fillR = state === 'full' ? '#c91b2a' : '#2c1e22';
        const hi = state === 'empty' ? '#3f2b30' : '#ff8c96';
        return `<svg class="hud-icon" viewBox="0 0 9 9" shape-rendering="crispEdges">
          <path d="M1 1h2v1h1v1h1V2h1V1h2v1h1v3H8v1H7v1H6v1H5v1H4V8H3V7H2V6H1V5H0V2h1z" fill="#120c10"/>
          <path d="M1 2h2v1h1v4H3V6H2V5H1z" fill="${fillL}"/>
          <path d="M5 3h1V2h2v3H7v1H6v1H5z" fill="${fillR}"/>
          <rect x="4" y="3" width="1" height="5" fill="${state === 'full' ? '#dc2230' : fillL}"/>
          <rect x="2" y="2" width="1" height="1" fill="${hi}"/>
        </svg>`;
      };

      const meatSvg = (full) => {
        const c1 = full ? '#b85a2b' : '#2e2420';
        const c2 = full ? '#e0854a' : '#3a2e28';
        const bone = full ? '#f4ebd8' : '#4a433d';
        return `<svg class="hud-icon" viewBox="0 0 9 9" shape-rendering="crispEdges">
          <path d="M3 1h3v1h2v3H7v1H5v1H3v1H1V6h1V4h1V2z" fill="#170f0c"/>
          <path d="M4 2h2v1h1v2H6v1H4V5H3V3h1z" fill="${c1}"/>
          <rect x="4" y="3" width="2" height="1" fill="${c2}"/>
          <rect x="2" y="6" width="1" height="1" fill="${bone}"/>
          <rect x="1" y="7" width="1" height="1" fill="${bone}"/>
        </svg>`;
      };

      let hpHtml = '';
      for (let i = 0; i < 10; i++) {
        const state = this.player.hp >= (i + 1) * 2 ? 'full' : (this.player.hp >= i * 2 + 1 ? 'half' : 'empty');
        hpHtml += heartSvg(state);
      }
      hpBar.innerHTML = hpHtml;

      let hgHtml = '';
      for (let i = 0; i < 10; i++) {
        hgHtml += meatSvg(this.player.hunger >= (i + 1) * 2);
      }
      hgBar.innerHTML = hgHtml;
    }

    _renderInventoryModal() {
      document.getElementById('tab-craft').classList.toggle('active', this.invTab === 'craft');
      document.getElementById('tab-creative').classList.toggle('active', this.invTab === 'creative');
      document.getElementById('inv-section-craft').style.display = this.invTab === 'craft' ? 'block' : 'none';
      document.getElementById('inv-section-creative').style.display = this.invTab === 'creative' ? 'block' : 'none';

      // Craft recipes
      const rList = document.getElementById('recipe-list');
      rList.innerHTML = '';
      for (const rec of RECIPES) {
        const canCraft = rec.ingredients.every(ing => this.countItem(ing.id) >= ing.count);
        const card = document.createElement('div');
        card.className = 'recipe-card ' + (canCraft ? 'craftable' : 'locked');
        const reqText = rec.ingredients.map(ing => `${BLOCK_DEF[ing.id].name} ×${ing.count}`).join(' + ');
        card.innerHTML = `
          <img src="${getBlockIconDataURL(rec.out, this.atlasCanvas)}" />
          <div class="recipe-info">
            <div class="recipe-name">${BLOCK_DEF[rec.out].name} ×${rec.count}</div>
            <div class="recipe-req">${reqText}</div>
          </div>`;
        if (canCraft) card.addEventListener('click', () => this.craftRecipe(rec));
        rList.appendChild(card);
      }

      // Creative palette
      const cList = document.getElementById('creative-list');
      cList.innerHTML = '';
      for (const id of CREATIVE_PALETTE) {
        const div = document.createElement('div');
        div.className = 'slot';
        div.title = BLOCK_DEF[id].name;
        div.innerHTML = `<img src="${getBlockIconDataURL(id, this.atlasCanvas)}" />`;
        div.addEventListener('click', () => {
          this.hotbar[this.player.selectedSlot] = { id, count: 64 };
          audio.playPop();
          this._renderHotbar();
          this._renderInventoryModal();
        });
        cList.appendChild(div);
      }

      // Hotbar preview inside modal
      const hPrev = document.getElementById('inv-hotbar');
      hPrev.innerHTML = '';
      for (let i = 0; i < 9; i++) {
        const s = this.hotbar[i];
        const div = document.createElement('div');
        div.className = 'slot' + (i === this.player.selectedSlot ? ' active' : '');
        div.innerHTML = `<span class="slot-num">${i + 1}</span>`;
        if (s) {
          div.title = BLOCK_DEF[s.id].name;
          div.innerHTML += `<img src="${getBlockIconDataURL(s.id, this.atlasCanvas)}" /><span class="count">${s.count}</span>`;
        }
        div.addEventListener('click', () => {
          this.player.selectedSlot = i;
          this._renderHotbar();
          this._renderInventoryModal();
        });
        hPrev.appendChild(div);
      }

      // Storage slots
      const sGrid = document.getElementById('inv-storage');
      sGrid.innerHTML = '';
      for (let i = 0; i < this.storage.length; i++) {
        const s = this.storage[i];
        const div = document.createElement('div');
        div.className = 'slot';
        if (s) {
          div.title = BLOCK_DEF[s.id].name;
          div.innerHTML = `<img src="${getBlockIconDataURL(s.id, this.atlasCanvas)}" /><span class="count">${s.count}</span>`;
        }
        div.addEventListener('click', () => {
          const tmp = this.hotbar[this.player.selectedSlot];
          this.hotbar[this.player.selectedSlot] = this.storage[i];
          this.storage[i] = tmp;
          audio.playPop();
          this._renderHotbar();
          this._renderInventoryModal();
        });
        sGrid.appendChild(div);
      }
    }

    _updateDebugHUD() {
      if (!this.debugVisible) return;
      const p = this.player;
      const biome = this.world.getBiomeLabel(Math.floor(p.x), Math.floor(p.z));
      const hour = Math.floor(((this.dayTime + 0.25) % 1) * 24);
      const min = Math.floor((((this.dayTime + 0.25) % 1) * 24 - hour) * 60);
      const timeStr = `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
      document.getElementById('debug-hud').innerHTML =
        `<b>VoxelCraft WebGL2</b> · ${this.fps} FPS<br>` +
        `XYZ: ${p.x.toFixed(1)} / ${p.y.toFixed(1)} / ${p.z.toFixed(1)}<br>` +
        `Quần xã: ${biome} · Giờ: ${timeStr}<br>` +
        `Chunks: ${this.world.chunks.size} · Sinh vật: ${this.entities.mobs.length} · Seed: ${this.world.seedStr}`;
    }

    _loop(now) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.time += dt;

      // FPS counter
      this.fpsFrames++;
      this.fpsTimer += dt;
      if (this.fpsTimer >= 0.5) {
        this.fps = Math.round(this.fpsFrames / this.fpsTimer);
        this.fpsFrames = 0;
        this.fpsTimer = 0;
        this._updateDebugHUD();
      }

      // Gentle day/night cycle (1 full day = 6 minutes)
      if (!this.paused) {
        this.dayTime = (this.dayTime + dt / 360) % 1;
      }

      const isNight = this.dayTime > 0.52 && this.dayTime < 0.96;
      const isRaining = this.weather === 'rain';

      if (!this.started) {
        // Cinematic slow camera orbit on title screen with ambient sun motes!
        this.player.yaw += dt * 0.14;
        this.world.updateChunks(this.player.x, this.player.z, this.renderDist, 2);
        this.particles.spawnAmbient(dt, this.world, this.player, isNight, this.dayTime, isRaining);
        this.particles.update(dt, this.world);
      } else if (!this.paused && !this.invOpen) {
        this._updatePlayerPhysics(dt);
        this._updateMining(dt);
        this.world.updateChunks(this.player.x, this.player.z, this.renderDist, 2);
        this.particles.spawnAmbient(dt, this.world, this.player, isNight, this.dayTime, isRaining);
        this.particles.update(dt, this.world);
        this.entities.update(
          dt, this.world, this.player, isNight, this.mode === 'creative',
          this.particles, audio,
          (dmg) => this._damagePlayer(dmg),
          (dropId, cnt) => {
            this.addItem(dropId, cnt);
            audio.playPop();
            const dName = BLOCK_DEF[dropId] ? BLOCK_DEF[dropId].name : 'Vật phẩm';
            this.showToast(`✨ Nhặt được: ${dName} ×${cnt}`);
          }
        );
        audio.updateMusic(dt, isNight);

        // Update live reactive nature soundscape (wind, shoreline water, cave echo, underwater filter, birds, crickets, torch crackle)
        this.envCheckTimer -= dt;
        if (this.envCheckTimer <= 0) {
          this.envCheckTimer = 0.28;
          const px = Math.floor(this.player.x), py = Math.floor(this.player.y), pz = Math.floor(this.player.z);
          let waterCount = 0;
          for (let dx = -4; dx <= 4; dx += 2) {
            for (let dz = -4; dz <= 4; dz += 2) {
              if (this.world.getBlock(px + dx, 22, pz + dz) === BLOCK.WATER ||
                  this.world.getBlock(px + dx, py, pz + dz) === BLOCK.WATER) {
                waterCount++;
              }
            }
          }
          this.nearWaterFactor = Math.min(1, waterCount / 8);
          const skyL = this.world.getLight(px, py + 1, pz) >> 4;
          this.inCaveState = skyL <= 4;
        }
        const heldNow = this.hotbar[this.player.selectedSlot];
        const eyeUw = this.world.getBlock(Math.floor(this.player.x), Math.floor(this.player.y + 1.56), Math.floor(this.player.z)) === BLOCK.WATER;
        audio.updateAmbience(dt, {
          underwater: eyeUw,
          inCave: this.inCaveState,
          nearWater: this.nearWaterFactor,
          isNight,
          altitude: this.player.y,
          holdingTorch: !!(heldNow && (heldNow.id === BLOCK.TORCH || heldNow.id === BLOCK.LANTERN)),
          raining: isRaining
        });

        // Survival natural health regeneration & gentle hunger drain
        if (this.mode === 'survival') {
          this.hungerTimer += dt;
          if (this.hungerTimer > 28) {
            this.hungerTimer = 0;
            if (this.player.hunger > 0) {
              this.player.hunger--;
              this._renderStatusBars();
            }
          }
          if (this.player.hunger >= 14 && this.player.hp < this.player.maxHp) {
            this.regenTimer += dt;
            if (this.regenTimer > 4.5) {
              this.regenTimer = 0;
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
              this._renderStatusBars();
            }
          }
        }
      }

      // Red damage flash decay
      if (this.damageFlashTimer > 0) {
        this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
        document.getElementById('damage-flash').style.opacity = String(this.damageFlashTimer * 2.2);
      } else {
        document.getElementById('damage-flash').style.opacity = '0';
      }

      const eyePos = [this.player.x, this.player.y + 1.56, this.player.z];
      const underwater = this.world.getBlock(Math.floor(eyePos[0]), Math.floor(eyePos[1]), Math.floor(eyePos[2])) === BLOCK.WATER;
      const held = this.hotbar[this.player.selectedSlot];

      this.renderer.render({
        world: this.world,
        camPos: eyePos,
        yaw: this.player.yaw,
        pitch: this.player.pitch,
        fovDeg: this.fovCurrent,
        time: this.time,
        dayTime: this.dayTime,
        renderDist: this.renderDist,
        targetHit: (this.started && !this.paused && !this.invOpen) ? this.targetHit : null,
        miningProgress: this.miningRequired > 0 ? Math.min(1, this.miningTime / this.miningRequired) : 0,
        particles: this.particles,
        entities: this.entities,
        underwater,
        selectedBlock: held ? held.id : BLOCK.AIR,
        handSwing: this.handSwing,
        walkBob: this.walkBob,
        showHand: this.started && !this.paused && !this.invOpen,
        weather: this.weather,
        sprintFactor: this.sprintFactor
      });

      requestAnimationFrame((t) => this._loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    try {
      window.voxelCraft = new VoxelCraftGame();
    } catch (err) {
      document.body.innerHTML = `<div style="padding:40px;color:#fff;font-family:sans-serif">
        <h2>Không thể khởi động WebGL2</h2><p>${err.message}</p></div>`;
      console.error(err);
    }
  });
})(window);
