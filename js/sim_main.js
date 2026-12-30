/* TerraReal 3D — Real-World Open-World Simulator Main Loop, Physics, Drone Camera & Interactive UI */
(function () {
  'use strict';

  const WATER_Y = 0.0;
  const EYE_HEIGHT = 1.72;

  const WEATHER_LABELS = [
    { name: 'Nắng đẹp', btn: '☀ Nắng đẹp' },
    { name: 'Sau cơn mưa', btn: '💧 Sau mưa' },
    { name: 'Mưa rào', btn: '🌧 Mưa rào' },
    { name: 'Sương mù', btn: '🌫 Sương mù' }
  ];

  const TIME_PRESETS = [
    { t: 0.295, label: 'Bình minh vàng (07:05)' },
    { t: 0.50, label: 'Trưa nắng Alps (12:00)' },
    { t: 0.715, label: 'Hoàng hôn ven hồ (17:10)' },
    { t: 0.94, label: 'Đêm sao & Đom đóm (22:35)' }
  ];

  // Hand-crafted postcard camera viewpoints (Keys 1-4)
  const VIEWPOINTS = [
    { name: 'Đồi Ngắm Hồ', x: -10.0, y: null, z: 25.5, yaw: 0.25, pitch: -0.09, fly: false },
    { name: 'Cầu Gỗ Ven Hồ', x: -3.5, y: null, z: 8.8, yaw: 0.36, pitch: -0.04, fly: false },
    { name: 'Biệt Thự Ven Hồ', x: 14.4, y: null, z: -17.2, yaw: -2.42, pitch: -0.07, fly: false },
    { name: 'Flycam Trên Cao', x: -16.5, y: 24.0, z: 36.0, yaw: 0.32, pitch: -0.34, fly: true }
  ];

  const canvas = document.getElementById('sim-canvas');
  const overlay = document.getElementById('overlay');
  const btnEnter = document.getElementById('btn-enter');
  const hudClock = document.getElementById('hud-clock');
  const hudWeather = document.getElementById('hud-weather');
  const hudAlt = document.getElementById('hud-alt');
  const hudMode = document.getElementById('hud-mode');
  const hudFps = document.getElementById('hud-fps');
  const hudHdr = document.getElementById('hud-hdr');
  const timeSlider = document.getElementById('time-slider');
  const timePhaseLabel = document.getElementById('time-phase-label');
  const btnTimePlay = document.getElementById('btn-time-play');
  const btnWeather = document.getElementById('btn-weather');
  const btnFly = document.getElementById('btn-fly');
  const btnLantern = document.getElementById('btn-lantern');
  const btnBlur = document.getElementById('btn-blur');
  const btnAudio = document.getElementById('btn-audio');
  const btnMusic = document.getElementById('btn-music');
  const btnPhoto = document.getElementById('btn-photo');
  const toastEl = document.getElementById('toast');
  const reticleEl = document.getElementById('reticle');
  const photoExitEl = document.getElementById('photo-exit');
  const viewBtns = Array.from(document.querySelectorAll('.view-pills .chip-btn'));
  const timePresetBtns = Array.from(document.querySelectorAll('.preset-group .chip-btn'));

  // Instantiate procedural smooth 3D world & true RGBA16F HDR renderer
  const world = new window.RealWorld(2026);
  const renderer = new window.RealRenderer(canvas, world);
  const audio = window.MCAudio;

  if (hudHdr) hudHdr.textContent = renderer.isHDR ? 'HDR 16F' : 'LDR 8B';

  // Simulator State
  const state = {
    started: false,
    pointerLocked: false,
    dragging: false,
    lastMouseX: 0,
    lastMouseY: 0,
    flyMode: false,
    weather: 0,         // 0=Sunny, 1=After Rain, 2=Rainstorm, 3=Mist
    timeOfDay: 0.305,   // Starts in breathtaking Golden Morning (07:19)
    timeCycle: true,
    timePresetIdx: 0,
    lanternOn: false,
    motionBlurEnabled: true,
    photoMode: false,
    audioOn: true,
    musicOn: true,
    time: 0,
    fov: 64,
    sprinting: false
  };

  // Player & Camera Physics State
  const startGround = world.getGroundHeight(VIEWPOINTS[0].x, VIEWPOINTS[0].z);
  const player = {
    x: VIEWPOINTS[0].x,
    y: startGround,
    z: VIEWPOINTS[0].z,
    vx: 0, vy: 0, vz: 0,
    yaw: VIEWPOINTS[0].yaw,
    pitch: VIEWPOINTS[0].pitch,
    onGround: true,
    inWater: false,
    wasInWater: false,
    stepDist: 0,
    bobPhase: 0
  };

  const keys = Object.create(null);
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2200);
  }

  function formatClock(t) {
    const mins = Math.floor(((t % 1 + 1) % 1) * 1440);
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function phaseName(t) {
    const h = ((t % 1 + 1) % 1) * 24;
    if (h >= 5.2 && h < 8.5) return 'Bình minh vàng';
    if (h >= 8.5 && h < 15.5) return 'Nắng trong Alps';
    if (h >= 15.5 && h < 18.8) return 'Hoàng hôn rực rỡ';
    if (h >= 18.8 && h < 20.5) return 'Chạng vạng xanh';
    return 'Đêm đầy sao';
  }

  function syncHudStatic() {
    const wl = WEATHER_LABELS[state.weather];
    hudWeather.textContent = wl.name;
    btnWeather.textContent = wl.btn;
    btnWeather.classList.toggle('active', state.weather !== 0);
    hudMode.textContent = state.flyMode ? 'Flycam' : 'Đi bộ';
    btnFly.classList.toggle('active', state.flyMode);
    btnLantern.classList.toggle('active', state.lanternOn);
    btnBlur.classList.toggle('active', state.motionBlurEnabled);
    btnTimePlay.classList.toggle('active', state.timeCycle);
    btnTimePlay.textContent = state.timeCycle ? '❚❚' : '▶';
    btnAudio.classList.toggle('active', state.audioOn);
    btnAudio.textContent = state.audioOn ? '🔊' : '🔇';
    btnMusic.classList.toggle('active', state.musicOn);
    btnPhoto.classList.toggle('active', state.photoMode);
    document.body.classList.toggle('photo-mode', state.photoMode);
    photoExitEl.classList.toggle('hidden', !state.photoMode);
  }

  function teleportView(idx) {
    const vp = VIEWPOINTS[idx];
    if (!vp) return;
    state.flyMode = vp.fly;
    player.x = vp.x;
    player.z = vp.z;
    const g = world.getGroundHeight(vp.x, vp.z);
    player.y = vp.y !== null ? vp.y : g;
    player.vx = player.vy = player.vz = 0;
    player.yaw = vp.yaw;
    player.pitch = vp.pitch;
    player.onGround = !vp.fly;
    viewBtns.forEach((b, i) => b.classList.toggle('active', i === idx));
    syncHudStatic();
    showToast(`Góc nhìn: ${vp.name}`);
  }

  function cycleWeather() {
    state.weather = (state.weather + 1) % WEATHER_LABELS.length;
    syncHudStatic();
    showToast(`Thời tiết: ${WEATHER_LABELS[state.weather].name}`);
  }

  function setTimeOfDay(t, msg) {
    state.timeOfDay = ((t % 1) + 1) % 1;
    timeSlider.value = Math.round(state.timeOfDay * 1000);
    if (msg) showToast(msg);
  }

  function cycleLightingPreset() {
    state.timePresetIdx = (state.timePresetIdx + 1) % TIME_PRESETS.length;
    const p = TIME_PRESETS[state.timePresetIdx];
    setTimeOfDay(p.t, `Ánh sáng: ${p.label}`);
  }

  function toggleFly() {
    state.flyMode = !state.flyMode;
    player.vy = 0;
    if (state.flyMode && player.y < world.getGroundHeight(player.x, player.z) + 1.5) {
      player.y += 2.2;
    }
    syncHudStatic();
    showToast(state.flyMode ? 'Chế độ Flycam Tự Do (Space nâng / C hạ)' : 'Chế độ Đi Bộ Mặt Đất');
  }

  function toggleLantern() {
    state.lanternOn = !state.lanternOn;
    syncHudStatic();
    showToast(state.lanternOn ? 'Đã bật đèn cầm tay ấm' : 'Đã tắt đèn cầm tay');
  }

  function togglePhotoMode() {
    state.photoMode = !state.photoMode;
    syncHudStatic();
  }

  function safePointerLock() {
    if (!canvas.requestPointerLock) return;
    try {
      const res = canvas.requestPointerLock();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (_) {}
  }

  // Enter simulator CTA
  function enterWorld(wantPointerLock = true) {
    state.started = true;
    overlay.classList.add('dismissed');
    audio.init();
    audio.setMuted(!state.audioOn);
    audio.setMusicEnabled(state.musicOn);
    if (wantPointerLock) safePointerLock();
  }

  btnEnter.addEventListener('click', () => enterWorld(true));

  // Mouse look (both Pointer Lock AND smooth click-drag fallback!)
  canvas.addEventListener('mousedown', (e) => {
    if (!state.started) {
      enterWorld(false);
    }
    audio.init();
    if (e.button === 0) {
      state.dragging = true;
      state.lastMouseX = e.clientX;
      state.lastMouseY = e.clientY;
    }
  });
  canvas.addEventListener('dblclick', () => {
    if (!state.pointerLocked) safePointerLock();
  });
  window.addEventListener('mouseup', () => { state.dragging = false; });
  window.addEventListener('mousemove', (e) => {
    const sens = 0.0022;
    if (state.pointerLocked) {
      player.yaw += e.movementX * sens;
      player.pitch = Math.max(-1.42, Math.min(1.42, player.pitch - e.movementY * sens));
    } else if (state.dragging) {
      const dx = e.clientX - state.lastMouseX;
      const dy = e.clientY - state.lastMouseY;
      state.lastMouseX = e.clientX;
      state.lastMouseY = e.clientY;
      player.yaw += dx * sens * 1.35;
      player.pitch = Math.max(-1.42, Math.min(1.42, player.pitch - dy * sens * 1.35));
    }
  });

  document.addEventListener('pointerlockchange', () => {
    state.pointerLocked = document.pointerLockElement === canvas;
    reticleEl.classList.toggle('hidden', !state.pointerLocked || state.photoMode);
  });

  // Keyboard shortcuts & smooth controls
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const code = e.code;
    keys[code] = true;

    if (code === 'Escape' && state.photoMode) {
      togglePhotoMode();
      return;
    }
    if (code === 'KeyR') { cycleWeather(); }
    else if (code === 'KeyG') { cycleLightingPreset(); }
    else if (code === 'KeyF') { toggleFly(); }
    else if (code === 'KeyL') { toggleLantern(); }
    else if (code === 'KeyH') { togglePhotoMode(); }
    else if (code === 'KeyM') {
      state.motionBlurEnabled = !state.motionBlurEnabled;
      syncHudStatic();
      showToast(state.motionBlurEnabled ? 'Motion Blur: Bật' : 'Motion Blur: Tắt');
    }
    else if (code === 'KeyT') {
      state.timeCycle = !state.timeCycle;
      syncHudStatic();
      showToast(state.timeCycle ? 'Tự động trôi thời gian: Bật' : 'Tạm dừng đồng hồ mặt trời');
    }
    else if (code === 'KeyV') {
      state.audioOn = !state.audioOn;
      audio.setMuted(!state.audioOn);
      syncHudStatic();
      showToast(state.audioOn ? 'Âm thanh thiên nhiên: Bật' : 'Âm thanh: Tắt');
    }
    else if (code === 'KeyN') {
      state.musicOn = !state.musicOn;
      audio.setMusicEnabled(state.musicOn);
      syncHudStatic();
      showToast(state.musicOn ? 'Nhạc nền Piano: Bật' : 'Nhạc nền Piano: Tắt');
    }
    else if (code === 'Digit1') teleportView(0);
    else if (code === 'Digit2') teleportView(1);
    else if (code === 'Digit3') teleportView(2);
    else if (code === 'Digit4') teleportView(3);
  });

  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  // UI Button Listeners
  btnWeather.addEventListener('click', () => { audio.init(); cycleWeather(); });
  btnFly.addEventListener('click', () => { audio.init(); toggleFly(); });
  btnLantern.addEventListener('click', () => { audio.init(); toggleLantern(); });
  btnBlur.addEventListener('click', () => {
    state.motionBlurEnabled = !state.motionBlurEnabled;
    syncHudStatic();
  });
  btnTimePlay.addEventListener('click', () => {
    state.timeCycle = !state.timeCycle;
    syncHudStatic();
  });
  btnAudio.addEventListener('click', () => {
    audio.init();
    state.audioOn = !state.audioOn;
    audio.setMuted(!state.audioOn);
    syncHudStatic();
  });
  btnMusic.addEventListener('click', () => {
    audio.init();
    state.musicOn = !state.musicOn;
    audio.setMusicEnabled(state.musicOn);
    syncHudStatic();
  });
  btnPhoto.addEventListener('click', togglePhotoMode);

  timeSlider.addEventListener('input', () => {
    state.timeOfDay = parseInt(timeSlider.value, 10) / 1000;
    state.timeCycle = false;
    syncHudStatic();
  });

  viewBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.init();
      teleportView(parseInt(btn.dataset.view, 10));
    });
  });

  timePresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.init();
      setTimeOfDay(parseFloat(btn.dataset.time), `Ánh sáng: ${btn.textContent}`);
    });
  });

  window.addEventListener('resize', () => {
    renderer.resize(window.innerWidth, window.innerHeight);
  });

  syncHudStatic();

  // ===========================================================================
  // PHYSICS & SIMULATION LOOP
  // ===========================================================================
  let lastTs = performance.now();
  let fpsAccum = 0, fpsFrames = 0;

  function stepPhysics(dt) {
    // Smooth arrow-key camera panning (great for relaxed exploration!)
    const turnSpd = 1.45;
    if (keys['ArrowLeft']) player.yaw -= turnSpd * dt;
    if (keys['ArrowRight']) player.yaw += turnSpd * dt;
    if (keys['ArrowUp']) player.pitch = Math.min(1.42, player.pitch + turnSpd * 0.72 * dt);
    if (keys['ArrowDown']) player.pitch = Math.max(-1.42, player.pitch - turnSpd * 0.72 * dt);

    // Subtle idle cinematic drift on welcome screen before entering
    if (!state.started) {
      player.yaw = VIEWPOINTS[0].yaw + Math.sin(state.time * 0.14) * 0.11;
      player.pitch = VIEWPOINTS[0].pitch + Math.cos(state.time * 0.11) * 0.02;
    }

    const fwdX = Math.sin(player.yaw), fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw), rightZ = Math.sin(player.yaw);

    let mx = 0, mz = 0;
    if (keys['KeyW']) { mx += fwdX; mz += fwdZ; }
    if (keys['KeyS']) { mx -= fwdX; mz -= fwdZ; }
    if (keys['KeyD']) { mx += rightX; mz += rightZ; }
    if (keys['KeyA']) { mx -= rightX; mz -= rightZ; }
    const mLen = Math.hypot(mx, mz);
    if (mLen > 0) { mx /= mLen; mz /= mLen; }

    state.sprinting = !!(keys['ShiftLeft'] || keys['ShiftRight']) && mLen > 0;
    const targetFov = state.sprinting ? 72.0 : (state.flyMode ? 68.0 : 64.0);
    state.fov += (targetFov - state.fov) * Math.min(1, dt * 8.0);

    if (state.flyMode) {
      // Silky 3D Cinema Drone Flight
      const flySpd = state.sprinting ? 22.0 : 10.5;
      let my = 0;
      if (keys['Space'] || keys['KeyE']) my += 1;
      if (keys['KeyC'] || keys['KeyQ'] || keys['ControlLeft']) my -= 1;

      const damp = Math.exp(-dt * 7.5);
      player.vx = player.vx * damp + mx * flySpd * (1 - damp);
      player.vy = player.vy * damp + my * flySpd * 0.78 * (1 - damp);
      player.vz = player.vz * damp + mz * flySpd * (1 - damp);

      player.x = Math.max(-132, Math.min(132, player.x + player.vx * dt));
      player.z = Math.max(-132, Math.min(132, player.z + player.vz * dt));
      const minFlyY = Math.max(WATER_Y + 0.6, world.getGroundHeight(player.x, player.z) + 0.9);
      player.y = Math.max(minFlyY, Math.min(82.0, player.y + player.vy * dt));
      player.inWater = false;
      player.onGround = false;
      return;
    }

    // Ground / Swimming Physics
    const groundY = world.getGroundHeight(player.x, player.z);
    const inWater = (player.y + 0.85) < WATER_Y && world.getTerrainHeight(player.x, player.z) < WATER_Y - 0.15;
    player.inWater = inWater;
    if (inWater && !player.wasInWater) {
      audio.playSplash(true);
      world.spawnWaterSplash(player.x, WATER_Y, player.z, 14);
    }
    player.wasInWater = inWater;

    const moveSpd = inWater ? (state.sprinting ? 4.4 : 2.9) : (state.sprinting ? 7.8 : 4.3);
    const accel = player.onGround ? 14.0 : 5.5;
    player.vx += (mx * moveSpd - player.vx) * Math.min(1, dt * accel);
    player.vz += (mz * moveSpd - player.vz) * Math.min(1, dt * accel);

    if (inWater) {
      // Natural buoyant swimming
      let swimY = -0.35;
      if (keys['Space']) swimY = 3.2;
      else if (keys['KeyC'] || keys['ControlLeft']) swimY = -2.8;
      player.vy += (swimY - player.vy) * Math.min(1, dt * 5.0);
    } else {
      player.vy -= 21.5 * dt; // Natural Earth gravity
      if (keys['Space'] && player.onGround) {
        player.vy = 7.4;
        player.onGround = false;
        audio.playJump();
      }
    }

    const nextX = player.x + player.vx * dt;
    const nextZ = player.z + player.vz * dt;
    const resolved = world.resolveHorizontalCollision(nextX, nextZ, player.y, 0.42);
    const stepDelta = Math.hypot(resolved.x - player.x, resolved.z - player.z);
    player.x = resolved.x;
    player.z = resolved.z;

    const newGround = world.getGroundHeight(player.x, player.z);
    const prevVy = player.vy;
    player.y += player.vy * dt;

    if (player.y <= newGround) {
      if (!player.onGround && prevVy < -5.0 && !inWater) {
        const mat = world.getSurfaceMaterial(player.x, player.z, newGround);
        audio.playLand(mat, Math.abs(prevVy));
      }
      player.y = newGround;
      player.vy = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }

    // Footsteps & realistic subtle camera stride bob
    if ((player.onGround || inWater) && stepDelta > 0.002) {
      player.bobPhase += stepDelta * (state.sprinting ? 2.4 : 2.1);
      player.stepDist += stepDelta;
      const strideLen = state.sprinting ? 2.15 : 1.75;
      if (player.stepDist >= strideLen) {
        player.stepDist = 0;
        const mat = inWater ? 'water' : world.getSurfaceMaterial(player.x, player.z, player.y);
        audio.playStep(mat, state.sprinting);
        if (mat === 'water') world.spawnWaterSplash(player.x, WATER_Y, player.z, 5);
      }
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    state.time += dt;

    // Gentle real-world time progression (1 full day ≈ 9.5 minutes when playing)
    if (state.timeCycle) {
      state.timeOfDay = (state.timeOfDay + dt * 0.00175) % 1.0;
      timeSlider.value = Math.round(state.timeOfDay * 1000);
    }

    stepPhysics(dt);

    const bobY = (!state.flyMode && player.onGround && !player.inWater)
      ? Math.sin(player.bobPhase * 2.0) * 0.032 * Math.min(1, Math.hypot(player.vx, player.vz) / 4.0)
      : 0;

    const cam = {
      x: player.x,
      y: player.y + (state.flyMode ? 0.0 : EYE_HEIGHT) + bobY,
      z: player.z,
      yaw: player.yaw,
      pitch: player.pitch
    };

    // Update animated world (bobbing boat, grazing deer, soaring birds, smoke/pollen/fireflies/rain)
    world.update(dt, state.weather, state.timeOfDay, cam);

    // Update continuous reactive Web Audio nature soundscape!
    const isNight = state.timeOfDay < 0.22 || state.timeOfDay > 0.78;
    const distToWater = Math.max(0, Math.abs(world.getTerrainHeight(cam.x, cam.z) - WATER_Y));
    const nearWater = Math.max(0, 1.0 - distToWater / 6.5);
    audio.updateAmbience(dt, {
      underwater: cam.y < WATER_Y,
      inCave: false,
      nearWater,
      isNight,
      altitude: Math.max(0, cam.y + 18),
      holdingTorch: state.lanternOn,
      raining: state.weather === 2
    });
    audio.updateMusic(dt, isNight);

    // Render True RGBA16F HDR Frame
    renderer.render({
      cam,
      timeOfDay: state.timeOfDay,
      weather: state.weather,
      time: state.time,
      fov: state.fov,
      lanternOn: state.lanternOn,
      motionBlurEnabled: state.motionBlurEnabled,
      sprinting: state.sprinting
    });

    // Update live HUD clock, altitude & FPS
    hudClock.textContent = formatClock(state.timeOfDay);
    timePhaseLabel.textContent = phaseName(state.timeOfDay);
    hudAlt.textContent = `Độ cao ${cam.y.toFixed(1)}m`;

    fpsAccum += dt;
    fpsFrames++;
    if (fpsAccum >= 0.4) {
      hudFps.textContent = `${Math.round(fpsFrames / fpsAccum)} FPS`;
      fpsAccum = 0;
      fpsFrames = 0;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
