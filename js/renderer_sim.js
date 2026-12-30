/* TerraReal 3D — Photorealistic True RGBA16F HDR WebGL2 Cinema Engine
   Implements all 12 real-world cinematic rendering techniques on continuous smooth geometry:
   1. Procedural Noise (world-space FBM micro-variation, cloud noise, water ripples, rain puddles)
   2. Tangent-Space Normal Mapping (triplanar alpine cliffs + screen-space cotangent PBR props)
   3. Roughness / Metallic / Emission PBR Maps (GGX specular + dynamic wet shore & mirror rain puddles)
   4. Ambient Occlusion (baked structural AO + real-time 8-tap depth-reconstructed SSAO)
   5. HDRI Atmospheric Sky (Rayleigh/Mie scattering, 4-layer volumetric clouds, sun, moon, Milky Way)
   6. Soft Shadows (2048x2048 16-tap Vogel Disk PCF + texel snapping + drifting cloud shadows)
   7. Planar Mirror Reflection (dedicated half-res mirrored camera FBO clipped at waterline)
   8. Subsurface Scattering (backlit translucent emerald-gold glow through oak, pine & meadow flora)
   9. Particles (billowing chimney smoke, sunlit pollen, glowing night fireflies, rain streaks & splashes)
   10. Volumetric Light (48-tap crepuscular God Rays streaming over alpine ridges & trees)
   11. Motion Blur (per-pixel depth-reprojection camera & sprint velocity blur)
   12. Color Grade (velvet dual-pass HDR Bloom + ACES Filmic + Kodak cinematic color grading) */
(function (global) {
  'use strict';

  const WATER_Y = 0.0;

  // Minimal 4x4 Float32 Matrix Math (column-major WebGL order)
  const Mat4 = {
    create() { return new Float32Array(16); },
    perspective(out, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy * 0.5);
      const nf = 1.0 / (near - far);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    ortho(out, l, r, b, t, n, f) {
      out.fill(0);
      out[0] = 2 / (r - l);
      out[5] = 2 / (t - b);
      out[10] = -2 / (f - n);
      out[12] = -(r + l) / (r - l);
      out[13] = -(t + b) / (t - b);
      out[14] = -(f + n) / (f - n);
      out[15] = 1;
      return out;
    },
    lookAt(out, eye, center, up) {
      let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
      let zl = Math.hypot(zx, zy, zz) || 1;
      zx /= zl; zy /= zl; zz /= zl;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      let xl = Math.hypot(xx, xy, xz) || 1;
      xx /= xl; xy /= xl; xz /= xl;
      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;
      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
      out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
      out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
      out[15] = 1;
      return out;
    },
    mul(out, a, b) {
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      return out;
    },
    invert(out, m) {
      const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
      const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
      const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
      const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
      const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (!det) return out;
      det = 1.0 / det;
      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    }
  };

  // ===========================================================================
  // SHARED GLSL 300 ES FUNCTIONS (Noise, Sky, Soft Shadows, PBR, Point Lights)
  // ===========================================================================
  const COMMON_GLSL = `
  precision highp float;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm3(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }
  float fbm4(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.04;
      a *= 0.5;
    }
    return v;
  }

  // Sample 4x4 PBR atlas tile cleanly with inset to prevent mipmap border bleed
  vec2 tileUv(float tileIdx, vec2 uv) {
    float col = mod(floor(tileIdx + 0.5), 4.0);
    float row = floor((tileIdx + 0.5) * 0.25);
    vec2 f = fract(uv);
    vec2 safe = mix(vec2(0.014), vec2(0.986), f);
    return (vec2(col, row) + safe) * 0.25;
  }

  // Atmospheric HDRI Sky Gradient (shared by Sky shader, Fog, Reflections & Glass)
  vec3 computeSkyColor(vec3 dir, vec3 sunDir, vec3 skyZen, vec3 skyHor, vec3 sunCol, float sunsetAmt, float rainAmt, float fogAmt) {
    float y = clamp(dir.y, -0.25, 1.0);
    float hFactor = pow(1.0 - clamp(y, 0.0, 1.0), 3.2);
    vec3 col = mix(skyZen, skyHor, hFactor);

    // Warm golden-rose Mie scatter band around the sun
    float sunDot = max(dot(normalize(dir), normalize(sunDir)), 0.0);
    float mieBroad = pow(sunDot, 4.0) * (0.28 + sunsetAmt * 0.55) * (1.0 - rainAmt * 0.72);
    float mieTight = pow(sunDot, 48.0) * (0.65 + sunsetAmt * 0.85) * (1.0 - rainAmt * 0.85);
    col += sunCol * (mieBroad * 0.45 + mieTight * 0.95);

    // Soft silver-grey overcast blend in rain/fog
    float overcast = max(rainAmt * 0.75, fogAmt * 0.45);
    vec3 greySky = mix(vec3(0.18, 0.21, 0.26), vec3(0.46, 0.50, 0.55), clamp(sunDir.y * 2.5 + 0.35, 0.0, 1.0));
    col = mix(col, greySky, overcast * (0.55 + 0.35 * (1.0 - hFactor)));
    return max(col, vec3(0.004));
  }

  // GGX Microfacet Specular BRDF
  float ggxSpec(vec3 N, vec3 V, vec3 L, float rough) {
    vec3 H = normalize(V + L);
    float NdotH = max(dot(N, H), 0.0);
    float a = max(0.035, rough * rough);
    float a2 = a * a;
    float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
    return a2 / (3.14159265 * d * d + 0.0001);
  }
  `;

  const SHADOW_FUNC_GLSL = `
  uniform sampler2D uShadowMap;
  uniform mat4 uLightSpace;
  uniform float uShadowStrength;

  // 16-Tap Vogel Disk Soft Shadow PCF with per-pixel blue-noise rotation
  float calcSoftShadow(vec3 worldPos, vec3 N, vec3 L, float time) {
    vec4 ls = uLightSpace * vec4(worldPos + N * 0.09, 1.0);
    vec3 proj = ls.xyz / ls.w * 0.5 + 0.5;
    if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 0.999) {
      return 1.0;
    }
    float bias = max(0.0014 * (1.0 - max(dot(N, L), 0.0)), 0.00045);
    float rnd = hash12(gl_FragCoord.xy) * 6.2831853;
    float c = cos(rnd), s = sin(rnd);
    mat2 rot = mat2(c, -s, s, c);
    vec2 texel = vec2(1.0 / 2048.0);
    float radius = 2.6;
    float lit = 0.0;
    for (int i = 0; i < 16; i++) {
      float fi = float(i);
      float r = sqrt((fi + 0.5) / 16.0);
      float th = fi * 2.3999632;
      vec2 off = rot * (vec2(cos(th), sin(th)) * r * radius) * texel;
      float d = texture(uShadowMap, proj.xy + off).r;
      lit += (proj.z - bias <= d) ? 1.0 : 0.0;
    }
    float sh = lit / 16.0;
    // Gentle drifting volumetric cloud shadows sweeping across the alpine valley!
    float cloud = fbm3(worldPos.xz * 0.016 + vec2(time * 0.018, time * 0.009));
    float cloudShadow = mix(1.0, 0.72, smoothstep(0.56, 0.78, cloud));
    return mix(1.0, sh * cloudShadow, uShadowStrength);
  }
  `;

  const POINT_LIGHTS_GLSL = `
  uniform vec4 uPointLights[8]; // xyz = pos, w = radius
  uniform float uLampBoost;     // warm radiance multiplier (rises at sunset/night)
  uniform vec4 uHandLight;      // xyz = player lantern pos, w = active intensity

  vec3 calcWarmPointLights(vec3 worldPos, vec3 N, vec3 V, float rough, float wet) {
    vec3 acc = vec3(0.0);
    vec3 lampCol = vec3(2.25, 1.02, 0.34);
    if (uLampBoost > 0.02) {
      for (int i = 0; i < 8; i++) {
        float rad = uPointLights[i].w;
        if (rad <= 0.1) continue;
        vec3 toL = uPointLights[i].xyz - worldPos;
        float dist = length(toL);
        if (dist > rad) continue;
        vec3 L = toL / max(dist, 0.001);
        float atten = pow(clamp(1.0 - dist / rad, 0.0, 1.0), 1.9);
        float ndl = max(dot(N, L), 0.15);
        float spec = ggxSpec(N, V, L, mix(rough, 0.16, wet)) * (0.06 + wet * 0.25);
        acc += lampCol * uLampBoost * atten * (ndl * 0.85 + spec);
      }
    }
    if (uHandLight.w > 0.01) {
      vec3 toH = uHandLight.xyz - worldPos;
      float d = length(toH);
      if (d < 16.0) {
        vec3 L = toH / max(d, 0.001);
        float att = pow(clamp(1.0 - d / 16.0, 0.0, 1.0), 1.75) * uHandLight.w;
        float ndl = max(dot(N, L), 0.22);
        acc += vec3(2.15, 1.12, 0.44) * att * ndl;
      }
    }
    return acc;
  }
  `;

  // ===========================================================================
  // 1. HDRI ATMOSPHERIC SKY + 4-LAYER VOLUMETRIC CLOUDS + SUN/MOON/STARS
  // ===========================================================================
  const SKY_VS = `#version 300 es
  out vec2 vUv;
  void main() {
    vec2 p = vec2((gl_VertexID & 1) * 4 - 1, (gl_VertexID & 2) * 2 - 1);
    vUv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.9999, 1.0);
  }`;

  const SKY_FS = `#version 300 es
  ${COMMON_GLSL}
  in vec2 vUv;
  out vec4 fragColor;

  uniform mat4 uInvViewProj;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uSkyZen;
  uniform vec3 uSkyHor;
  uniform vec3 uSunCol;
  uniform float uSunsetAmt;
  uniform float uNightAmt;
  uniform float uRainAmt;
  uniform float uFogAmt;
  uniform float uTime;

  void main() {
    vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec4 wp = uInvViewProj * ndc;
    vec3 dir = normalize(wp.xyz / wp.w - uCamPos);

    vec3 col = computeSkyColor(dir, uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);

    // Blazing HDR Sun Disc + Solar Corona
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunMask = smoothstep(0.9986, 0.9995, sunDot) * smoothstep(-0.08, 0.04, uSunDir.y) * (1.0 - uRainAmt * 0.92);
    float corona = pow(sunDot, 160.0) * 1.45 * smoothstep(-0.1, 0.06, uSunDir.y) * (1.0 - uRainAmt * 0.85);
    col += uSunCol * (sunMask * 7.8 + corona);

    // Luminous Silver Moon + Astrophotography Jittered Starfield & Milky Way at Night!
    if (uNightAmt > 0.02 && dir.y > 0.0) {
      vec3 moonDir = normalize(-uSunDir);
      float mDot = max(dot(dir, moonDir), 0.0);
      float moonDisc = smoothstep(0.9990, 0.99945, mDot) * smoothstep(0.0, 0.12, moonDir.y);
      float moonHalo = pow(mDot, 70.0) * 0.42 * smoothstep(-0.05, 0.12, moonDir.y);
      col += vec3(0.75, 0.85, 1.05) * (moonDisc * 3.8 + moonHalo) * uNightAmt * (1.0 - uRainAmt * 0.85);

      // Jittered crisp stars (zero grid artifacts!)
      vec2 skyCoord = dir.xz / (dir.y + 0.18) * 38.0;
      vec2 cell = floor(skyCoord);
      vec2 local = fract(skyCoord);
      vec2 jit = hash22(cell);
      float dStar = length(local - (0.18 + jit * 0.64));
      float bright = hash12(cell + 17.3);
      if (bright > 0.945) {
        float tw = 0.65 + 0.35 * sin(uTime * (2.5 + bright * 4.0) + bright * 90.0);
        float st = smoothstep(0.11, 0.015, dStar) * (bright - 0.945) * 28.0 * tw;
        vec3 stCol = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.92, 0.78), jit.x);
        col += stCol * st * uNightAmt * smoothstep(0.02, 0.28, dir.y) * (1.0 - uRainAmt * 0.9);
      }
      // Subtle diagonal Milky Way stardust band
      float mwBand = exp(-pow((dir.x * 0.7 + dir.z * 0.7 - 0.15) * 2.6, 2.0));
      float mwNoise = fbm3(dir.xz * 5.0 + 3.0);
      col += vec3(0.07, 0.09, 0.16) * mwBand * mwNoise * uNightAmt * smoothstep(0.05, 0.35, dir.y) * (1.0 - uRainAmt);
    }

    // 4-Layer Volumetric Alpine Clouds (adapt smoothly from sunny cumulus -> sunset gold -> storm overcast!)
    if (dir.y > 0.015) {
      float cloudFade = smoothstep(0.015, 0.18, dir.y);
      vec2 uv = dir.xz / (dir.y + 0.16) * 1.15;
      vec2 drift = vec2(uTime * 0.011, uTime * 0.004);

      float warp = fbm3(uv * 1.3 + drift * 0.7);
      float c1 = fbm4(uv * 1.65 + drift + warp * 0.35);
      float c2 = fbm3(uv * 3.4 - drift * 1.4 + warp * 0.2);
      float cover = mix(0.46, 0.22, uRainAmt) - uFogAmt * 0.08;
      float density = smoothstep(cover, cover + 0.34, c1 * 0.72 + c2 * 0.28);

      // Estimate lit top vs shadowed cloud belly toward sun
      vec2 sunStep = uSunDir.xz / max(abs(uSunDir.y) + 0.25, 0.25) * 0.10;
      float cSun = fbm3((uv + sunStep) * 1.65 + drift + warp * 0.35);
      float selfShadow = clamp((c1 - cSun) * 2.8 + 0.55, 0.18, 1.0);
      float silverLining = pow(sunDot, 12.0) * (1.0 - density * 0.55) * (1.0 - uRainAmt * 0.75);

      vec3 dayTop = mix(vec3(1.12, 1.10, 1.08), vec3(1.45, 0.84, 0.46), uSunsetAmt);
      vec3 dayBot = mix(vec3(0.42, 0.48, 0.58), vec3(0.44, 0.30, 0.36), uSunsetAmt);
      vec3 nightTop = vec3(0.11, 0.14, 0.22);
      vec3 nightBot = vec3(0.04, 0.05, 0.09);

      vec3 cTop = mix(dayTop, nightTop, uNightAmt);
      vec3 cBot = mix(dayBot, nightBot, uNightAmt);
      // Dark moody storm bellies in rainstorm
      cTop = mix(cTop, vec3(0.36, 0.40, 0.46), uRainAmt * 0.82);
      cBot = mix(cBot, vec3(0.14, 0.17, 0.22), uRainAmt * 0.86);

      vec3 cloudCol = mix(cBot, cTop, selfShadow) + uSunCol * silverLining * 0.75;
      col = mix(col, cloudCol, density * cloudFade * mix(0.84, 0.96, uRainAmt));
    }

    fragColor = vec4(col, 1.0);
  }`;

  // ===========================================================================
  // 2. CONTINUOUS TERRAIN SHADER (Triplanar Rock, Splatting, Snow, Rain Puddles)
  // ===========================================================================
  const TERRAIN_VS = `#version 300 es
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec3 aNorm;
  layout(location = 2) in vec4 aSplat;

  uniform mat4 uViewProj;
  out vec3 vWorldPos;
  out vec3 vNorm;
  out vec4 vSplat;

  void main() {
    vWorldPos = aPos;
    vNorm = aNorm;
    vSplat = aSplat;
    gl_Position = uViewProj * vec4(aPos, 1.0);
  }`;

  const TERRAIN_FS = `#version 300 es
  ${COMMON_GLSL}
  ${SHADOW_FUNC_GLSL}
  ${POINT_LIGHTS_GLSL}

  in vec3 vWorldPos;
  in vec3 vNorm;
  in vec4 vSplat;
  out vec4 fragColor;

  uniform sampler2D uAlbedo;
  uniform sampler2D uNormal;
  uniform sampler2D uPbr;

  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uLightDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyZen;
  uniform vec3 uSkyHor;
  uniform float uSunsetAmt;
  uniform float uNightAmt;
  uniform float uWetness;
  uniform float uRainAmt;
  uniform float uFogAmt;
  uniform float uTime;
  uniform float uClipBelowWater;

  // Sample PBR tile smoothly
  void sampleTile(float tile, vec2 uv, out vec3 alb, out vec3 nrm, out float rough) {
    vec2 tuv = tileUv(tile, uv);
    alb = texture(uAlbedo, tuv).rgb;
    nrm = texture(uNormal, tuv).rgb * 2.0 - 1.0;
    rough = texture(uPbr, tuv).r;
  }

  // Triplanar sampling for steep vertical alpine granite cliffs (zero stretching!)
  void sampleTriplanarRock(vec3 p, vec3 n, out vec3 alb, out vec3 nrm, out float rough) {
    vec3 w = pow(abs(n), vec3(4.0));
    w /= max(w.x + w.y + w.z, 0.0001);
    vec3 aX, aY, aZ, nX, nY, nZ;
    float rX, rY, rZ;
    sampleTile(2.0, p.zy * 0.16, aX, nX, rX);
    sampleTile(2.0, p.xz * 0.16, aY, nY, rY);
    sampleTile(2.0, p.xy * 0.16, aZ, nZ, rZ);
    alb = aX * w.x + aY * w.y + aZ * w.z;
    nrm = normalize(nX * w.x + nY * w.y + nZ * w.z);
    rough = rX * w.x + rY * w.y + rZ * w.z;
  }

  void main() {
    if (uClipBelowWater > 0.5 && vWorldPos.y < -0.06) discard;

    vec3 Nbase = normalize(vNorm);
    vec2 uvG = vWorldPos.xz * 0.28;
    vec2 uvS = vWorldPos.xz * 0.24;
    vec2 uvP = vWorldPos.xz * 0.34;

    vec3 aGrass, nGrass; float rGrass;
    vec3 aSand, nSand; float rSand;
    vec3 aRock, nRock; float rRock;
    vec3 aPath, nPath; float rPath;
    vec3 aSnow, nSnow; float rSnow;

    sampleTile(0.0, uvG, aGrass, nGrass, rGrass);
    sampleTile(1.0, uvS, aSand, nSand, rSand);
    sampleTriplanarRock(vWorldPos, Nbase, aRock, nRock, rRock);
    sampleTile(3.0, uvP, aPath, nPath, rPath);
    sampleTile(12.0, vWorldPos.xz * 0.18, aSnow, nSnow, rSnow);

    // Rich macro-scale botanical variation so meadows feel truly alive & non-repetitive!
    float macro = fbm3(vWorldPos.xz * 0.045);
    float micro = vnoise(vWorldPos.xz * 0.42);
    aGrass *= mix(vec3(0.74, 0.84, 0.66), vec3(1.16, 1.12, 0.84), macro);
    aRock *= mix(vec3(0.76, 0.78, 0.82), vec3(1.08, 1.04, 0.98), macro * 0.7 + micro * 0.3);

    vec4 sp = vSplat;
    // Organic Alpine Mountain Crags & Snowlines (high-freq ridge noise breaks up mesh normals into crisp Matterhorn granite + snowdrifts!)
    float mtnDetail = fbm4(vWorldPos.xz * 0.14) - 0.5;
    float snowLine = 18.5 + (macro - 0.5) * 7.5 + mtnDetail * 5.0;
    float snowMask = smoothstep(snowLine, snowLine + 4.8, vWorldPos.y) * smoothstep(0.54, 0.78, Nbase.y + mtnDetail * 0.18);

    vec3 alb = aGrass * sp.x + aSand * sp.y + aRock * sp.z + aPath * sp.w;
    vec3 tn = normalize(nGrass * sp.x + nSand * sp.y + nRock * sp.z + nPath * sp.w);
    float rough = rGrass * sp.x + rSand * sp.y + rRock * sp.z + rPath * sp.w;

    alb = mix(alb, aSnow, snowMask);
    tn = normalize(mix(tn, nSnow, snowMask));
    rough = mix(rough, rSnow, snowMask);

    // Perturb terrain surface normal using tangent frame + high-freq alpine cliff detail normals (zero mesh faceting!)
    vec3 T = normalize(vec3(Nbase.y, -Nbase.x, 0.0) + vec3(0.0, 0.0, 0.0001));
    vec3 B = normalize(cross(Nbase, T));
    float cliffAmt = smoothstep(10.0, 26.0, vWorldPos.y);
    float dX = (fbm3(vWorldPos.xz * 0.22 + vec2(0.4, 0.0)) - fbm3(vWorldPos.xz * 0.22 - vec2(0.4, 0.0))) * cliffAmt * 1.15;
    float dZ = (fbm3(vWorldPos.xz * 0.22 + vec2(0.0, 0.4)) - fbm3(vWorldPos.xz * 0.22 - vec2(0.0, 0.4))) * cliffAmt * 1.15;
    vec3 N = normalize(T * (tn.x * 0.78 + dX) + B * (tn.y * 0.78 + dZ) + Nbase * max(tn.z, 0.24));

    // Warm wet shoreline sand/rocks near water level
    float shoreWet = (1.0 - smoothstep(-0.15, 0.78, vWorldPos.y)) * (1.0 - snowMask);
    // Dynamic Mirror Rain Puddles on flat ground & footpaths (After Rain & Rainstorm!)
    float puddleNoise = fbm3(vWorldPos.xz * 0.22 + vec2(3.1, 7.4));
    float puddleMask = smoothstep(0.46, 0.66, puddleNoise) * smoothstep(0.86, 0.96, Nbase.y) *
                       smoothstep(0.25, 1.2, vWorldPos.y) * (1.0 - snowMask) * uWetness;
    float wet = clamp(max(shoreWet * 0.85, uWetness * 0.62), 0.0, 1.0);

    // Wet surfaces darken warmly (reduced diffuse albedo, lower roughness)
    alb *= mix(vec3(1.0), vec3(0.66, 0.63, 0.58), wet * 0.72);
    alb *= mix(1.0, 0.74, puddleMask);
    rough = mix(rough, 0.24, wet * 0.75);
    rough = mix(rough, 0.045, puddleMask);

    // Mirror puddles flatten normal + ripple gently during rainstorm!
    if (puddleMask > 0.05) {
      vec3 flatN = vec3(0.0, 1.0, 0.0);
      if (uRainAmt > 0.1) {
        vec2 rc = floor(vWorldPos.xz * 2.4);
        vec2 rf = fract(vWorldPos.xz * 2.4) - 0.5;
        float ph = fract(uTime * 1.9 + hash12(rc));
        float ring = sin((length(rf) - ph * 0.45) * 44.0) * exp(-length(rf) * 7.0) * (1.0 - ph);
        flatN = normalize(vec3(rf.x * ring * 0.4, 1.0, rf.y * ring * 0.4));
      }
      N = normalize(mix(N, flatN, puddleMask));
    }

    // sRGB -> Linear
    vec3 linAlb = pow(max(alb, vec3(0.001)), vec3(2.2));
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(uLightDir);

    // 8:1 Cinema Light-to-Shadow Ratio + 16-tap Soft Shadows
    float shadow = calcSoftShadow(vWorldPos, Nbase, L, uTime);
    float ndl = max(dot(N, L), 0.0);
    float skyAO = clamp(0.55 + 0.45 * N.y, 0.25, 1.0);
    vec3 ambCol = mix(uSkyHor * 0.45, uSkyZen * 0.85, clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 ambient = linAlb * ambCol * mix(0.32, 0.16, uNightAmt) * skyAO;

    float directStrength = mix(2.35, 0.34, uNightAmt) * (1.0 - uRainAmt * 0.68);
    vec3 directCol = mix(uSunCol, vec3(0.52, 0.66, 0.96), uNightAmt);
    vec3 direct = linAlb * directCol * ndl * shadow * directStrength;

    // Physical GGX Specular + Mirror Sky Reflection on Glossy Wet Puddles!
    float spec = ggxSpec(N, V, L, rough) * ndl * shadow;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 specCol = directCol * spec * mix(0.06, 0.55, max(wet, puddleMask)) * directStrength * 0.45;
    vec3 envRefl = computeSkyColor(reflect(-V, N), uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);
    vec3 puddleRefl = envRefl * (0.04 + 0.92 * fres) * (puddleMask * 0.88 + wet * 0.18);

    // Warm Villa & Pier Lantern Point Lights!
    vec3 pointLight = linAlb * calcWarmPointLights(vWorldPos, N, V, rough, max(wet, puddleMask));

    // Underwater subtle seabed caustic tint when below water
    vec3 color = ambient + direct + specCol + puddleRefl + pointLight;
    if (vWorldPos.y < 0.0) {
      float depth = -vWorldPos.y;
      float caust = sin(vWorldPos.x * 2.3 + uTime * 2.2) * cos(vWorldPos.z * 2.1 - uTime * 1.9);
      color += vec3(0.14, 0.34, 0.36) * max(caust, 0.0) * exp(-depth * 0.45) * (1.0 - uNightAmt) * 0.45;
      color *= exp(-depth * vec3(0.28, 0.09, 0.06));
    }

    // Smooth Exponential Atmospheric Aerial Perspective (distant Alps melt into sky!)
    float dist = length(uCamPos - vWorldPos);
    float fogDens = mix(0.0046, 0.0145, max(uFogAmt, uRainAmt * 0.55));
    float fog = 1.0 - exp(-pow(dist * fogDens, 1.32));
    vec3 viewDir = normalize(vWorldPos - uCamPos);
    vec3 fogCol = computeSkyColor(vec3(viewDir.x, max(viewDir.y, 0.03), viewDir.z), uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);
    // Warm sunlit mist scatter toward sun
    fogCol += uSunCol * pow(max(dot(viewDir, normalize(uSunDir)), 0.0), 6.0) * (0.22 + uSunsetAmt * 0.4) * (1.0 - uRainAmt * 0.8) * (1.0 - uNightAmt);
    color = mix(color, fogCol, clamp(fog, 0.0, 0.94));

    fragColor = vec4(color, 1.0);
  }`;

  // ===========================================================================
  // 3. SMOOTH PBR PROPS, TREES, FOLIAGE, VILLA, PIER, BOAT & LANTERNS
  // ===========================================================================
  const PROP_VS = `#version 300 es
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec2 aUv;
  layout(location = 2) in vec3 aNorm;
  layout(location = 3) in vec4 aMeta; // x=tile, y=ao, z=flag, w=windAmt

  uniform mat4 uViewProj;
  uniform float uTime;
  uniform float uWindBoost;

  out vec3 vWorldPos;
  out vec2 vUv;
  out vec3 vNorm;
  out vec4 vMeta;

  void main() {
    vec3 p = aPos;
    float flag = aMeta.z;
    float wind = aMeta.w;
    if (wind > 0.001) {
      if (flag > 4.5 && flag < 5.5) {
        // Floating lily pad gentle wave bobbing
        p.y += sin(uTime * 1.55 + p.x * 0.7 + p.z * 0.6) * 0.028 * uWindBoost;
      } else if (flag > 1.5 && flag < 2.5) {
        // Meadow grass blades & wildflowers rippling in rolling gusts!
        float gust = sin(uTime * 2.1 + p.x * 0.35 + p.z * 0.28) + 0.45 * sin(uTime * 4.3 + p.x * 0.9 - p.z * 0.7);
        p.x += gust * 0.11 * wind * uWindBoost;
        p.z += cos(uTime * 1.8 + p.z * 0.4) * 0.07 * wind * uWindBoost;
      } else {
        // Tree canopy organic swaying breeze
        float sw = sin(uTime * 1.35 + p.x * 0.24 + p.y * 0.32 + p.z * 0.21);
        p.x += sw * 0.14 * wind * uWindBoost;
        p.z += cos(uTime * 1.15 + p.z * 0.26) * 0.09 * wind * uWindBoost;
      }
    }
    vWorldPos = p;
    vUv = aUv;
    vNorm = aNorm;
    vMeta = aMeta;
    gl_Position = uViewProj * vec4(p, 1.0);
  }`;

  const PROP_FS = `#version 300 es
  ${COMMON_GLSL}
  ${SHADOW_FUNC_GLSL}
  ${POINT_LIGHTS_GLSL}

  in vec3 vWorldPos;
  in vec2 vUv;
  in vec3 vNorm;
  in vec4 vMeta;
  out vec4 fragColor;

  uniform sampler2D uAlbedo;
  uniform sampler2D uNormal;
  uniform sampler2D uPbr;

  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uLightDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyZen;
  uniform vec3 uSkyHor;
  uniform float uSunsetAmt;
  uniform float uNightAmt;
  uniform float uWetness;
  uniform float uRainAmt;
  uniform float uFogAmt;
  uniform float uTime;
  uniform float uClipBelowWater;

  // Screen-space cotangent frame for normal mapping on arbitrary smooth 3D meshes!
  vec3 perturbNormal(vec3 N, vec3 p, vec2 uv, vec3 mapN) {
    vec3 dp1 = dFdx(p);
    vec3 dp2 = dFdy(p);
    vec2 duv1 = dFdx(uv);
    vec2 duv2 = dFdy(uv);
    vec3 dp2perp = cross(dp2, N);
    vec3 dp1perp = cross(N, dp1);
    vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
    vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
    float invMax = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-6);
    mat3 TBN = mat3(T * invMax, B * invMax, N);
    return normalize(TBN * mapN);
  }

  void main() {
    if (uClipBelowWater > 0.5 && vWorldPos.y < -0.06) discard;

    float tile = vMeta.x;
    float ao = vMeta.y;
    float flag = vMeta.z;

    vec2 tuv = tileUv(tile, vUv);
    vec4 albS = texture(uAlbedo, tuv);
    bool isCutout = (flag > 0.5 && flag < 2.5) || (flag > 4.5 && flag < 5.5);
    if (isCutout && albS.a < 0.36) discard;

    vec3 mapN = texture(uNormal, tuv).rgb * 2.0 - 1.0;
    vec3 pbrS = texture(uPbr, tuv).rgb; // R=rough, G=metal, B=emit

    vec3 Ngeom = normalize(vNorm);
    if (!gl_FrontFacing && isCutout) Ngeom = -Ngeom;
    // Flip back-face normal gently upward on foliage so double-sided leaves never turn black
    if (isCutout) Ngeom = normalize(mix(Ngeom, vec3(0.0, 1.0, 0.0), 0.32));

    vec3 N = isCutout ? Ngeom : perturbNormal(Ngeom, vWorldPos, vUv, vec3(mapN.xy * 0.65, max(mapN.z, 0.3)));
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(uLightDir);

    vec3 alb = albS.rgb;
    // Natural organic botanical hue variation across trees & meadows!
    if (flag > 0.5 && flag < 2.5) {
      float tintN = vnoise(vWorldPos.xz * 0.09);
      alb *= mix(vec3(0.84, 0.90, 0.78), vec3(1.16, 1.06, 0.82), tintN);
    }

    float rough = pbrS.r;
    float emitMap = pbrS.b;

    // Wet sheen on timber pier, stone walls, roofs & boulders after rain!
    float wet = (!isCutout && flag < 2.5) ? uWetness * smoothstep(0.2, 0.85, Ngeom.y) : 0.0;
    alb *= mix(1.0, 0.72, wet * 0.65);
    rough = mix(rough, 0.14, wet * 0.80);

    vec3 linAlb = pow(max(alb, vec3(0.001)), vec3(2.2));
    float shadow = (flag > 1.5 && flag < 2.5) ? mix(0.65, 1.0, calcSoftShadow(vWorldPos, vec3(0.0, 1.0, 0.0), L, uTime))
                                             : calcSoftShadow(vWorldPos, Ngeom, L, uTime);

    float ndl = isCutout ? max(dot(N, L) * 0.65 + 0.35, 0.0) : max(dot(N, L), 0.0);
    vec3 ambCol = mix(uSkyHor * 0.48, uSkyZen * 0.86, clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 ambient = linAlb * ambCol * mix(0.34, 0.16, uNightAmt) * ao;

    float directStrength = mix(2.35, 0.34, uNightAmt) * (1.0 - uRainAmt * 0.68);
    vec3 directCol = mix(uSunCol, vec3(0.52, 0.66, 0.96), uNightAmt);
    vec3 direct = linAlb * directCol * ndl * shadow * directStrength * mix(0.65, 1.0, ao);

    // Subsurface Scattering (SSS) glowing emerald-gold light transmitted through sunlit leaves & wildflowers!
    vec3 sss = vec3(0.0);
    if (flag > 0.5 && flag < 2.5) {
      float back = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0);
      float wrap = max(0.0, dot(N, L) * 0.5 + 0.5);
      sss = linAlb * vec3(1.25, 1.38, 0.45) * directCol * (back * 1.15 + wrap * 0.25) * shadow * (1.0 - uNightAmt) * (1.0 - uRainAmt * 0.7) * 0.78;
    }

    // GGX Specular + Wet Sky Reflections on roofs/piers/boats
    float spec = ggxSpec(N, V, L, rough) * max(dot(N, L), 0.0) * shadow;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 specCol = directCol * spec * mix(0.07, 0.48, wet) * directStrength * 0.42;
    if (wet > 0.05) {
      vec3 envRefl = computeSkyColor(reflect(-V, N), uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);
      specCol += envRefl * (0.04 + 0.85 * fres) * wet * 0.48;
    }

    vec3 pointLight = linAlb * calcWarmPointLights(vWorldPos, N, V, rough, wet);
    vec3 color = ambient + direct + sss + specCol + pointLight;

    // Flag 3: HDR Emissive Vintage Brass Lantern Core!
    if (flag > 2.5 && flag < 3.5) {
      float glow = emitMap * mix(0.85, 2.85, clamp(uSunsetAmt * 0.75 + uNightAmt, 0.0, 1.0));
      color = mix(color, vec3(3.8, 2.15, 0.72) * (0.55 + glow * 0.65), emitMap);
    }
    // Flag 4: Cozy Warm Lamp-Lit Villa Interior visible behind Glass Windows (rich wood warmth, never blown out!)
    if (flag > 3.5 && flag < 4.5) {
      float cozy = mix(0.14, 1.35, clamp(uSunsetAmt * 0.75 + uNightAmt, 0.0, 1.0));
      color += linAlb * vec3(1.95, 1.02, 0.36) * cozy;
    }

    // Aerial Perspective Fog
    float dist = length(uCamPos - vWorldPos);
    float fogDens = mix(0.0046, 0.0145, max(uFogAmt, uRainAmt * 0.55));
    float fog = 1.0 - exp(-pow(dist * fogDens, 1.32));
    vec3 viewDir = normalize(vWorldPos - uCamPos);
    vec3 fogCol = computeSkyColor(vec3(viewDir.x, max(viewDir.y, 0.03), viewDir.z), uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);
    fogCol += uSunCol * pow(max(dot(viewDir, normalize(uSunDir)), 0.0), 6.0) * (0.22 + uSunsetAmt * 0.4) * (1.0 - uRainAmt * 0.8) * (1.0 - uNightAmt);
    color = mix(color, fogCol, clamp(fog, 0.0, 0.94));

    fragColor = vec4(color, 1.0);
  }`;

  // ===========================================================================
  // 4. ARCHITECTURAL REFLECTIVE VILLA GLASS SHADER
  // ===========================================================================
  const GLASS_VS = `#version 300 es
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec2 aUv;
  layout(location = 2) in vec3 aNorm;
  layout(location = 3) in vec4 aMeta;
  uniform mat4 uViewProj;
  out vec3 vWorldPos;
  out vec3 vNorm;
  void main() {
    vWorldPos = aPos;
    vNorm = aNorm;
    gl_Position = uViewProj * vec4(aPos, 1.0);
  }`;

  const GLASS_FS = `#version 300 es
  ${COMMON_GLSL}
  in vec3 vWorldPos;
  in vec3 vNorm;
  out vec4 fragColor;

  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyZen;
  uniform vec3 uSkyHor;
  uniform float uSunsetAmt;
  uniform float uNightAmt;
  uniform float uRainAmt;
  uniform float uFogAmt;

  void main() {
    vec3 N = normalize(vNorm);
    vec3 V = normalize(uCamPos - vWorldPos);
    if (dot(N, V) < 0.0) N = -N;
    float fres = 0.10 + 0.85 * pow(1.0 - max(dot(N, V), 0.0), 3.6);
    vec3 reflDir = reflect(-V, N);
    vec3 env = computeSkyColor(reflDir, uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);
    float sunSpec = ggxSpec(N, V, normalize(uSunDir), 0.05) * (1.0 - uNightAmt) * (1.0 - uRainAmt * 0.85);
    vec3 glassTint = vec3(0.14, 0.22, 0.28);
    vec3 col = mix(glassTint, env * 1.15, fres) + uSunCol * sunSpec * 0.8;
    float alpha = clamp(mix(0.24, 0.68, fres), 0.18, 0.72);
    fragColor = vec4(col, alpha);
  }`;

  // ===========================================================================
  // 5. ORGANIC WILDLIFE SHADER (Grazing Deer & Soaring Alpine Birds)
  // ===========================================================================
  const ENTITY_VS = `#version 300 es
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec3 aNorm;
  layout(location = 2) in vec3 aCol;
  layout(location = 3) in float aRough;
  uniform mat4 uViewProj;
  out vec3 vWorldPos;
  out vec3 vNorm;
  out vec3 vCol;
  out float vRough;
  void main() {
    vWorldPos = aPos;
    vNorm = aNorm;
    vCol = aCol;
    vRough = aRough;
    gl_Position = uViewProj * vec4(aPos, 1.0);
  }`;

  const ENTITY_FS = `#version 300 es
  ${COMMON_GLSL}
  ${SHADOW_FUNC_GLSL}
  ${POINT_LIGHTS_GLSL}
  in vec3 vWorldPos;
  in vec3 vNorm;
  in vec3 vCol;
  in float vRough;
  out vec4 fragColor;

  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uLightDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyZen;
  uniform vec3 uSkyHor;
  uniform float uSunsetAmt;
  uniform float uNightAmt;
  uniform float uRainAmt;
  uniform float uFogAmt;
  uniform float uTime;
  uniform float uClipBelowWater;

  void main() {
    if (uClipBelowWater > 0.5 && vWorldPos.y < -0.06) discard;
    vec3 N = normalize(vNorm);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(uLightDir);
    vec3 linAlb = pow(max(vCol, vec3(0.01)), vec3(2.2));
    float sh = calcSoftShadow(vWorldPos, N, L, uTime);
    float ndl = max(dot(N, L), 0.0);
    vec3 ambCol = mix(uSkyHor * 0.5, uSkyZen * 0.85, clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
    float dStr = mix(2.25, 0.35, uNightAmt) * (1.0 - uRainAmt * 0.65);
    vec3 dCol = mix(uSunCol, vec3(0.54, 0.68, 0.96), uNightAmt);
    // Warm fur/feather rim light when backlit!
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * max(dot(N, L) * 0.5 + 0.5, 0.0);
    vec3 col = linAlb * ambCol * mix(0.36, 0.18, uNightAmt)
             + linAlb * dCol * ndl * sh * dStr
             + dCol * rim * 0.32 * sh * (1.0 - uNightAmt)
             + linAlb * calcWarmPointLights(vWorldPos, N, V, vRough, 0.0);

    float dist = length(uCamPos - vWorldPos);
    float fogDens = mix(0.0046, 0.0145, max(uFogAmt, uRainAmt * 0.55));
    float fog = 1.0 - exp(-pow(dist * fogDens, 1.32));
    vec3 vd = normalize(vWorldPos - uCamPos);
    vec3 fogCol = computeSkyColor(vec3(vd.x, max(vd.y, 0.03), vd.z), uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);
    fragColor = vec4(mix(col, fogCol, clamp(fog, 0.0, 0.94)), 1.0);
  }`;

  // ===========================================================================
  // 6. MIRROR ALPINE WATER SHADER (Planar Reflection + Optical Beer-Lambert + Foam)
  // ===========================================================================
  const WATER_VS = `#version 300 es
  layout(location = 0) in vec3 aPos;
  uniform mat4 uViewProj;
  uniform float uTime;
  uniform float uRainAmt;
  out vec3 vWorldPos;
  void main() {
    vec3 p = aPos;
    float amp = mix(0.022, 0.055, uRainAmt);
    p.y += sin(p.x * 0.42 + uTime * 1.45) * cos(p.z * 0.38 - uTime * 1.15) * amp;
    vWorldPos = p;
    gl_Position = uViewProj * vec4(p, 1.0);
  }`;

  const WATER_FS = `#version 300 es
  ${COMMON_GLSL}
  in vec3 vWorldPos;
  out vec4 fragColor;

  uniform sampler2D uReflTex;
  uniform sampler2D uOpaqueDepth;
  uniform vec2 uResolution;
  uniform float uNear;
  uniform float uFar;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uLightDir;
  uniform vec3 uSunCol;
  uniform vec3 uSkyZen;
  uniform vec3 uSkyHor;
  uniform float uSunsetAmt;
  uniform float uNightAmt;
  uniform float uRainAmt;
  uniform float uFogAmt;
  uniform float uTime;
  uniform vec4 uPointLights[8];
  uniform float uLampBoost;

  float linearizeDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
  }

  // Organic domain-warped FBM liquid heightfield (zero parallel stripe artifacts!)
  float waterHeight(vec2 p, float t) {
    vec2 w = vec2(
      vnoise(p * 0.24 + vec2(t * 0.14, -t * 0.11)),
      vnoise(p * 0.24 + vec2(-t * 0.12, t * 0.15) + 4.3)
    ) * 1.15;
    float h = 0.0;
    h += vnoise((p + w) * 0.55 + vec2(t * 0.32, t * 0.22)) * 0.50;
    mat2 r1 = mat2(0.76, -0.65, 0.65, 0.76);
    h += vnoise(r1 * (p - w * 0.6) * 1.25 + vec2(-t * 0.42, t * 0.35)) * 0.30;
    mat2 r2 = mat2(-0.52, -0.85, 0.85, -0.52);
    h += vnoise(r2 * p * 2.7 + vec2(t * 0.75, -t * 0.62)) * 0.16;
    if (uRainAmt > 0.05) {
      vec2 rc = floor(p * 1.45);
      vec2 rf = fract(p * 1.45) - 0.5;
      float ph = fract(t * 1.65 + hash12(rc));
      float d = length(rf);
      h += sin((d - ph * 0.46) * 40.0) * exp(-d * 6.5) * (1.0 - ph) * 0.35 * uRainAmt;
    }
    return h;
  }

  void main() {
    vec2 scrUv = gl_FragCoord.xy / uResolution;
    float sceneZ = linearizeDepth(texture(uOpaqueDepth, scrUv).r);
    float waterZ = linearizeDepth(gl_FragCoord.z);
    float waterDepth = max(0.0, sceneZ - waterZ);

    // Compute smooth finite-difference organic liquid normal (calmer mirror clarity on sunny days, lively ripples in rain!)
    float dist = length(uCamPos - vWorldPos);
    float eps = 0.16 + dist * 0.004;
    float hC = waterHeight(vWorldPos.xz, uTime);
    float hX = waterHeight(vWorldPos.xz + vec2(eps, 0.0), uTime);
    float hZ = waterHeight(vWorldPos.xz + vec2(0.0, eps), uTime);
    float bump = mix(0.11, 0.36, uRainAmt) * mix(1.0, 0.38, smoothstep(25.0, 95.0, dist));
    vec3 N = normalize(vec3((hC - hX) / eps * bump, 1.0, (hC - hZ) / eps * bump));
    vec3 V = normalize(uCamPos - vWorldPos);
    if (uCamPos.y < 0.0) N = -N;

    // Exact Planar Mirror Reflection FBO Lookup! (Razor-sharp alpine mountain, forest & glowing villa reflection!)
    vec2 reflUv = vec2(scrUv.x, 1.0 - scrUv.y) + N.xz * clamp(0.020 * (1.0 - dist * 0.003), 0.008, 0.024);
    reflUv = clamp(reflUv, vec2(0.003), vec2(0.997));
    vec3 planarRefl = texture(uReflTex, reflUv).rgb;
    vec3 skyFallback = computeSkyColor(reflect(-V, N), uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);
    float usePlanar = step(0.02, uCamPos.y) * smoothstep(0.0, 0.06, scrUv.y) * smoothstep(1.0, 0.94, scrUv.y);
    vec3 reflCol = mix(skyFallback, planarRefl, usePlanar * 0.95);

    // Beer-Lambert Optical Water Absorption (crystal turquoise shallows -> deep alpine emerald/sapphire)
    vec3 shallowCol = mix(vec3(0.06, 0.28, 0.26), vec3(0.018, 0.062, 0.098), uNightAmt);
    vec3 deepCol = mix(vec3(0.010, 0.055, 0.105), vec3(0.003, 0.010, 0.024), uNightAmt);
    float absorb = 1.0 - exp(-waterDepth * 0.58);
    vec3 waterBody = mix(shallowCol, deepCol, absorb);

    // Physical Schlick Fresnel (grazing angles become a liquid alpine mirror!)
    float fres = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.2);
    fres = clamp(fres * mix(1.0, 0.85, uRainAmt), 0.05, 0.97);
    vec3 col = mix(waterBody, reflCol, fres);

    // HDR Blazing Sun Glitter Reflection Column!
    vec3 L = normalize(uLightDir);
    float sunVis = (1.0 - uRainAmt * 0.88);
    vec3 dCol = mix(uSunCol, vec3(0.55, 0.72, 1.0), uNightAmt);
    float specSharp = ggxSpec(N, V, L, 0.032) * mix(1.8, 0.35, uNightAmt) * sunVis;
    float specBroad = ggxSpec(N, V, L, 0.14) * mix(0.28, 0.06, uNightAmt) * sunVis;
    col += dCol * (min(specSharp, 6.5) + specBroad);

    // Shimmering Golden Reflection Columns from Pier & Villa Lanterns!
    if (uLampBoost > 0.05) {
      for (int i = 0; i < 8; i++) {
        float rad = uPointLights[i].w;
        if (rad <= 0.1) continue;
        vec3 toL = uPointLights[i].xyz - vWorldPos;
        float ld = length(toL);
        if (ld > 46.0) continue;
        vec3 pL = toL / max(ld, 0.001);
        float pSpec = ggxSpec(N, V, pL, 0.085);
        float att = exp(-ld * 0.065);
        col += vec3(2.4, 1.15, 0.36) * min(pSpec, 4.0) * att * uLampBoost * 0.55;
      }
    }

    // Subtle Organic Broken Shoreline Lap Ripples (crystal seamless sand-to-water transition — ZERO thick white ring!)
    float foamNoise = fbm3(vWorldPos.xz * 2.1 + vec2(uTime * 0.25, -uTime * 0.18));
    float shoreBand = (1.0 - smoothstep(0.02, 0.26, waterDepth)) * smoothstep(0.0, 0.04, waterDepth);
    float foam = shoreBand * smoothstep(0.50, 0.82, foamNoise + 0.15) * (0.28 + uRainAmt * 0.30);
    vec3 foamCol = mix(vec3(0.86, 0.92, 0.95), vec3(0.16, 0.22, 0.32), uNightAmt);
    col = mix(col, foamCol, foam);

    // Seamless crystal-clear optical shoreline transparency (reveals golden wet sand right down to water's edge!)
    float alpha = clamp(smoothstep(0.0, 0.52, waterDepth) * 0.78 + fres * 0.28 + foam * 0.35, 0.04, 0.98);

    // Aerial Perspective Fog
    float fogDens = mix(0.0046, 0.0145, max(uFogAmt, uRainAmt * 0.55));
    float fog = 1.0 - exp(-pow(dist * fogDens, 1.32));
    vec3 vd = normalize(vWorldPos - uCamPos);
    vec3 fogCol = computeSkyColor(vec3(vd.x, max(vd.y, 0.03), vd.z), uSunDir, uSkyZen, uSkyHor, uSunCol, uSunsetAmt, uRainAmt, uFogAmt);
    col = mix(col, fogCol, clamp(fog, 0.0, 0.94));

    fragColor = vec4(col, alpha);
  }`;

  // ===========================================================================
  // 7. 2K SHADOW DEPTH PASS (Terrain, Solid Props & Alpha-Cutout Tree Canopy)
  // ===========================================================================
  const SHADOW_VS = `#version 300 es
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec2 aUv;
  layout(location = 3) in vec4 aMeta;
  uniform mat4 uLightSpace;
  uniform float uHasCutout;
  uniform float uTime;
  uniform float uWindBoost;
  out vec2 vUv;
  out float vTile;
  void main() {
    vec3 p = aPos;
    if (uHasCutout > 0.5 && aMeta.w > 0.001) {
      float sw = sin(uTime * 1.35 + p.x * 0.24 + p.y * 0.32 + p.z * 0.21);
      p.x += sw * 0.14 * aMeta.w * uWindBoost;
    }
    vUv = aUv;
    vTile = aMeta.x;
    gl_Position = uLightSpace * vec4(p, 1.0);
  }`;

  const SHADOW_FS = `#version 300 es
  precision highp float;
  uniform sampler2D uAlbedo;
  uniform float uHasCutout;
  in vec2 vUv;
  in float vTile;
  void main() {
    if (uHasCutout > 0.5) {
      float col = mod(floor(vTile + 0.5), 4.0);
      float row = floor((vTile + 0.5) * 0.25);
      vec2 tuv = (vec2(col, row) + mix(vec2(0.014), vec2(0.986), fract(vUv))) * 0.25;
      if (texture(uAlbedo, tuv).a < 0.42) discard;
    }
  }`;

  // ===========================================================================
  // 8. ATMOSPHERIC PARTICLES (Smoke, Sunlit Pollen, Fireflies, Rain, Splashes)
  // ===========================================================================
  const PARTICLE_VS = `#version 300 es
  layout(location = 0) in vec4 aPosSize;
  layout(location = 1) in vec4 aColor;
  uniform mat4 uViewProj;
  uniform float uProjScale;
  out vec4 vColor;
  void main() {
    vColor = aColor;
    vec4 clip = uViewProj * vec4(aPosSize.xyz, 1.0);
    gl_Position = clip;
    gl_PointSize = clamp(aPosSize.w * uProjScale / max(clip.w, 0.5), 1.5, 48.0);
  }`;

  const PARTICLE_FS = `#version 300 es
  precision highp float;
  in vec4 vColor;
  out vec4 fragColor;
  void main() {
    vec2 d = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(d, d);
    if (r2 > 1.0) discard;
    float soft = pow(1.0 - r2, 1.65);
    fragColor = vec4(vColor.rgb, vColor.a * soft);
  }`;

  // ===========================================================================
  // 9. DUAL-PASS HDR BLOOM + FINAL CINEMA COMPOSITE (SSAO, Motion Blur, God Rays, ACES)
  // ===========================================================================
  const FULL_VS = `#version 300 es
  out vec2 vUv;
  void main() {
    vec2 p = vec2((gl_VertexID & 1) * 4 - 1, (gl_VertexID & 2) * 2 - 1);
    vUv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
  }`;

  const BLOOM_THRESH_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uScene;
  void main() {
    vec3 c = texture(uScene, vUv).rgb;
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float soft = smoothstep(0.92, 1.85, lum);
    fragColor = vec4(c * soft, 1.0);
  }`;

  const BLOOM_BLUR_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;
  uniform sampler2D uTex;
  uniform vec2 uDir;
  void main() {
    float w[5] = float[](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
    vec3 acc = texture(uTex, vUv).rgb * w[0];
    for (int i = 1; i < 5; i++) {
      vec2 off = uDir * float(i) * 1.65;
      acc += texture(uTex, clamp(vUv + off, vec2(0.002), vec2(0.998))).rgb * w[i];
      acc += texture(uTex, clamp(vUv - off, vec2(0.002), vec2(0.998))).rgb * w[i];
    }
    fragColor = vec4(acc, 1.0);
  }`;

  const COMPOSITE_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  out vec4 fragColor;

  uniform sampler2D uScene;
  uniform sampler2D uDepth;
  uniform sampler2D uBloom;
  uniform vec2 uResolution;
  uniform float uNear;
  uniform float uFar;
  uniform mat4 uInvViewProj;
  uniform mat4 uPrevViewProj;
  uniform vec2 uSunScreen;
  uniform float uSunVis;
  uniform vec3 uSunCol;
  uniform float uSunsetAmt;
  uniform float uNightAmt;
  uniform float uMotionBlurAmt;
  uniform float uUnderwater;
  uniform float uTime;

  float linDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  // ACES Filmic Cinema Tone Mapping
  vec3 acesFilm(vec3 x) {
    const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    float depthRaw = texture(uDepth, vUv).r;
    float centerZ = linDepth(depthRaw);

    // 1. Per-Pixel Depth-Reprojection Motion Blur (camera rotation + sprinting/drone velocity!)
    vec3 col = texture(uScene, vUv).rgb;
    if (uMotionBlurAmt > 0.01 && depthRaw < 0.9999) {
      vec4 clipPos = vec4(vUv * 2.0 - 1.0, depthRaw * 2.0 - 1.0, 1.0);
      vec4 worldH = uInvViewProj * clipPos;
      vec3 worldP = worldH.xyz / worldH.w;
      vec4 prevClip = uPrevViewProj * vec4(worldP, 1.0);
      vec2 prevUv = (prevClip.xy / max(prevClip.w, 0.001)) * 0.5 + 0.5;
      vec2 vel = (vUv - prevUv) * uMotionBlurAmt;
      float vLen = length(vel);
      if (vLen > 0.0012) {
        vel = vel / vLen * min(vLen, 0.028);
        vec3 accum = col;
        for (int i = 1; i <= 5; i++) {
          float t = float(i) / 5.0 - 0.5;
          accum += texture(uScene, clamp(vUv + vel * t, vec2(0.002), vec2(0.998))).rgb;
        }
        col = accum / 6.0;
      }
    }

    // 2. Real-Time 8-Tap Depth-Hemisphere SSAO (grounds rocks, trees, grass & architecture!)
    if (depthRaw < 0.9992 && centerZ < 95.0) {
      float rnd = hash12(gl_FragCoord.xy) * 6.2831853;
      float radiusPx = clamp(24.0 / max(centerZ, 1.2), 2.5, 16.0);
      vec2 stepUv = radiusPx / uResolution;
      float occ = 0.0;
      for (int i = 0; i < 8; i++) {
        float ang = rnd + float(i) * 0.78539816;
        vec2 off = vec2(cos(ang), sin(ang)) * stepUv * (0.45 + 0.55 * mod(float(i), 2.0));
        float sz = linDepth(texture(uDepth, clamp(vUv + off, vec2(0.002), vec2(0.998))).r);
        float dz = centerZ - sz;
        if (dz > 0.08 && dz < 2.2) {
          occ += smoothstep(2.2, 0.08, dz);
        }
      }
      float ao = 1.0 - (occ / 8.0) * 0.44 * (1.0 - smoothstep(45.0, 95.0, centerZ));
      col *= ao;
    }

    // 3. 48-Tap Volumetric Crepuscular God Rays streaming over alpine ridges & pine crowns!
    if (uSunVis > 0.01) {
      vec2 delta = (vUv - uSunScreen) * (0.86 / 48.0);
      float jit = hash12(gl_FragCoord.xy + fract(uTime));
      vec2 cur = vUv - delta * jit;
      float decay = 1.0;
      float rays = 0.0;
      for (int i = 0; i < 48; i++) {
        cur -= delta;
        if (cur.x >= 0.0 && cur.x <= 1.0 && cur.y >= 0.0 && cur.y <= 1.0) {
          float sd = texture(uDepth, cur).r;
          rays += step(0.9993, sd) * decay;
        }
        decay *= 0.962;
      }
      float sunDist = length((vUv - uSunScreen) * vec2(uResolution.x / uResolution.y, 1.0));
      float falloff = exp(-sunDist * 1.45);
      col += uSunCol * (rays / 48.0) * falloff * uSunVis * mix(0.62, 1.15, uSunsetAmt);
    }

    // 4. Velvet HDR Bloom Composite
    vec3 bloom = texture(uBloom, vUv).rgb;
    col += bloom * mix(0.32, 0.44, max(uSunsetAmt, uNightAmt));

    // Underwater subtle turquoise caustic immersion tint when diving below lake surface
    if (uUnderwater > 0.5) {
      col *= vec3(0.45, 0.84, 0.96);
      float rip = sin(vUv.x * 24.0 + uTime * 3.0) * cos(vUv.y * 18.0 - uTime * 2.4) * 0.03;
      col += vec3(0.02, 0.08, 0.11) + rip;
    }

    // 5. Exposure + ACES Filmic Tone Mapping + Kodak Cinema Color Grading!
    float exposure = mix(1.06, 1.24, uNightAmt);
    col = acesFilm(col * exposure);

    // Subtle filmic S-curve + shadow/highlight split-toning (cool shadows, golden sunlit highlights)
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    vec3 coolShadows = col * vec3(0.95, 0.98, 1.05);
    vec3 warmHighs = col * mix(vec3(1.04, 1.01, 0.96), vec3(1.09, 1.00, 0.90), uSunsetAmt);
    col = mix(coolShadows, warmHighs, smoothstep(0.18, 0.78, luma));
    // Vibrant yet natural botanical saturation lift
    col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, 1.12);

    // Gentle cinema lens vignette
    vec2 vc = vUv * 2.0 - 1.0;
    col *= 1.0 - dot(vc, vc) * 0.12;

    // Linear -> sRGB gamma
    col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
    fragColor = vec4(col, 1.0);
  }`;

  // ===========================================================================
  // REAL-WORLD WEBGL2 RENDERER CLASS
  // ===========================================================================
  class RealRenderer {
    constructor(canvas, world) {
      this.canvas = canvas;
      this.world = world;
      const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance', alpha: false });
      if (!gl) throw new Error('WebGL2 is required for TerraReal 3D');
      this.gl = gl;

      // Enable true 16-bit HDR floating-point render targets (with graceful fallback to RGBA8)
      const extFloat = gl.getExtension('EXT_color_buffer_float');
      gl.getExtension('OES_texture_float_linear');
      this.hdrFormat = extFloat ? gl.RGBA16F : gl.RGBA8;
      this.hdrType = extFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
      this.isHDR = !!extFloat;

      // Compile shader programs
      this.progSky = this._prog(SKY_VS, SKY_FS, 'SKY');
      this.progTerrain = this._prog(TERRAIN_VS, TERRAIN_FS, 'TERRAIN');
      this.progProp = this._prog(PROP_VS, PROP_FS, 'PROP');
      this.progGlass = this._prog(GLASS_VS, GLASS_FS, 'GLASS');
      this.progEntity = this._prog(ENTITY_VS, ENTITY_FS, 'ENTITY');
      this.progWater = this._prog(WATER_VS, WATER_FS, 'WATER');
      this.progShadow = this._prog(SHADOW_VS, SHADOW_FS, 'SHADOW');
      this.progParticle = this._prog(PARTICLE_VS, PARTICLE_FS, 'PARTICLE');
      this.progBloomThresh = this._prog(FULL_VS, BLOOM_THRESH_FS, 'BLOOM_THRESH');
      this.progBloomBlur = this._prog(FULL_VS, BLOOM_BLUR_FS, 'BLOOM_BLUR');
      this.progComposite = this._prog(FULL_VS, COMPOSITE_FS, 'COMPOSITE');

      // Upload procedural 512x512 4x4 PBR Texture Atlases (mipmapped up to level 3!)
      const texCanvases = global.RealTextures.buildRealTextures();
      this.texAlbedo = this._uploadAtlas(texCanvases.albedo);
      this.texNormal = this._uploadAtlas(texCanvases.normal);
      this.texPbr = this._uploadAtlas(texCanvases.pbr);

      // Build static & dynamic VAOs
      this._initGeometry(world);

      // Allocate shadow FBO (2048x2048) & screen-sized HDR/Reflection/Bloom FBOs
      this.width = 0;
      this.height = 0;
      this._initShadowFbo();
      this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);

      // Reusable matrices
      this.proj = Mat4.create();
      this.view = Mat4.create();
      this.viewProj = Mat4.create();
      this.invViewProj = Mat4.create();
      this.prevViewProj = Mat4.create();
      this.reflView = Mat4.create();
      this.reflViewProj = Mat4.create();
      this.invReflViewProj = Mat4.create();
      this.lightProj = Mat4.create();
      this.lightView = Mat4.create();
      this.lightSpace = Mat4.create();
      this.hasPrev = false;

      // Pack 8 warm world point lights into flat Float32Array
      this.pointLightArr = new Float32Array(8 * 4);
      for (let i = 0; i < Math.min(8, world.pointLights.length); i++) {
        const pl = world.pointLights[i];
        this.pointLightArr[i * 4] = pl.x;
        this.pointLightArr[i * 4 + 1] = pl.y;
        this.pointLightArr[i * 4 + 2] = pl.z;
        this.pointLightArr[i * 4 + 3] = pl.r;
      }

      // Empty VAO for full-screen triangles
      this.emptyVao = gl.createVertexArray();
    }

    _prog(vsSrc, fsSrc, label) {
      const gl = this.gl;
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          throw new Error(`[${label}] ${type === gl.VERTEX_SHADER ? 'VS' : 'FS'} compile error:\n` + gl.getShaderInfoLog(s));
        }
        return s;
      };
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(`[${label}] link error:\n` + gl.getProgramInfoLog(p));
      }
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      // Cache all active uniform locations
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        if (!info) continue;
        const name = info.name.replace(/\[0\]$/, '');
        u[name] = gl.getUniformLocation(p, name);
      }
      return { p, u };
    }

    _uploadAtlas(canvas) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      // Cap mipmaps at level 3 (16x16 per tile) so distant grass & roofs stay ultra-crisp with zero tile bleeding!
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    _initGeometry(world) {
      const gl = this.gl;

      // 1. Terrain VAO (pos3, norm3, splat4 = 10 floats)
      this.terrainVao = gl.createVertexArray();
      gl.bindVertexArray(this.terrainVao);
      const tVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, tVbo);
      gl.bufferData(gl.ARRAY_BUFFER, world.terrainMesh.verts, gl.STATIC_DRAW);
      const tIbo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tIbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, world.terrainMesh.indices, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24);
      this.terrainIdxCount = world.terrainMesh.indices.length;

      // 2. Water VAO (pos3)
      this.waterVao = gl.createVertexArray();
      gl.bindVertexArray(this.waterVao);
      const wVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, wVbo);
      gl.bufferData(gl.ARRAY_BUFFER, world.waterMesh.verts, gl.STATIC_DRAW);
      const wIbo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wIbo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, world.waterMesh.indices, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
      this.waterIdxCount = world.waterMesh.indices.length;

      // Helper for 12-float Prop VAOs (pos3, uv2, norm3, meta4)
      const makePropVao = (arr, dynamic = false) => {
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        const vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        if (arr) gl.bufferData(gl.ARRAY_BUFFER, arr, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 48, 12);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 48, 20);
        gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, 32);
        return { vao, vbo, count: arr ? arr.length / 12 : 0 };
      };

      this.vaoOpaque = makePropVao(world.propOpaque);
      this.vaoCanopy = makePropVao(world.propCanopy);
      this.vaoFlora = makePropVao(world.propFlora);
      this.vaoGlass = makePropVao(world.propGlass);
      this.vaoBoat = makePropVao(null, true);

      // Dynamic Wildlife Entity VAO (10 floats: pos3, norm3, col3, rough1)
      this.entityVao = gl.createVertexArray();
      gl.bindVertexArray(this.entityVao);
      this.entityVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.entityVbo);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 40, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 40, 36);

      // Dynamic Particle VAO (8 floats: pos3+size1, rgba4)
      this.particleVao = gl.createVertexArray();
      gl.bindVertexArray(this.particleVao);
      this.particleVbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.particleVbo);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);

      gl.bindVertexArray(null);
    }

    _makeColorTex(w, h, internalFmt, type) {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, gl.RGBA, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    _makeDepthTex(w, h) {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    _initShadowFbo() {
      const gl = this.gl;
      this.shadowFbo = gl.createFramebuffer();
      this.shadowTex = this._makeDepthTex(2048, 2048);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    _destroyTargets() {
      const gl = this.gl;
      const fbos = ['sceneFbo', 'opaqueDepthFbo', 'reflFbo', 'bloomFboA', 'bloomFboB'];
      const texs = ['sceneColorTex', 'sceneDepthTex', 'opaqueDepthTex', 'reflColorTex', 'reflDepthTex', 'bloomTexA', 'bloomTexB'];
      for (const k of fbos) if (this[k]) { gl.deleteFramebuffer(this[k]); this[k] = null; }
      for (const k of texs) if (this[k]) { gl.deleteTexture(this[k]); this[k] = null; }
    }

    resize(cssW, cssH) {
      const gl = this.gl;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(320, Math.round(cssW * dpr));
      const h = Math.max(200, Math.round(cssH * dpr));
      if (w === this.width && h === this.height) return;
      this.width = w;
      this.height = h;
      this.canvas.width = w;
      this.canvas.height = h;

      this._destroyTargets();

      // 1. Main True RGBA16F HDR Scene FBO
      this.sceneFbo = gl.createFramebuffer();
      this.sceneColorTex = this._makeColorTex(w, h, this.hdrFormat, this.hdrType);
      this.sceneDepthTex = this._makeDepthTex(w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneColorTex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sceneDepthTex, 0);

      // 2. Opaque Depth Blit FBO (for Water Beer-Lambert optical depth & shoreline foam)
      this.opaqueDepthFbo = gl.createFramebuffer();
      this.opaqueDepthTex = this._makeDepthTex(w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.opaqueDepthFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.opaqueDepthTex, 0);

      // 3. Half-Res Planar Mirror Reflection FBO
      this.rw = Math.max(160, w >> 1);
      this.rh = Math.max(100, h >> 1);
      this.reflFbo = gl.createFramebuffer();
      this.reflColorTex = this._makeColorTex(this.rw, this.rh, this.hdrFormat, this.hdrType);
      this.reflDepthTex = this._makeDepthTex(this.rw, this.rh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.reflFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.reflColorTex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.reflDepthTex, 0);

      // 4. Half-Res Dual-Pass Bloom FBOs
      this.bw = Math.max(160, w >> 1);
      this.bh = Math.max(100, h >> 1);
      this.bloomFboA = gl.createFramebuffer();
      this.bloomTexA = this._makeColorTex(this.bw, this.bh, this.hdrFormat, this.hdrType);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTexA, 0);

      this.bloomFboB = gl.createFramebuffer();
      this.bloomTexB = this._makeColorTex(this.bw, this.bh, this.hdrFormat, this.hdrType);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTexB, 0);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // Compute atmospheric sun direction, sky zenith/horizon, sunset/night factors from timeOfDay (0..1)
    _computeAtmosphere(timeOfDay, weather) {
      // timeOfDay: 0.25 = 06:00 Sunrise, 0.50 = 12:00 Noon, 0.75 = 18:00 Sunset, 0.0/1.0 = Midnight
      const ang = (timeOfDay - 0.25) * Math.PI * 2;
      // Place sun arcing gracefully across the north-east -> south-west alpine sky so it shines across the lake!
      const sunY = Math.sin(ang);
      const sunHor = Math.cos(ang);
      const sx = sunHor * 0.86;
      const sz = -0.52 - Math.abs(sunHor) * 0.22; // Biased behind lake/Alps for dramatic golden reflections & God Rays!
      const sl = Math.hypot(sx, sunY, sz) || 1;
      const sunDir = [sx / sl, sunY / sl, sz / sl];

      const dayAmt = Math.max(0, Math.min(1, (sunY + 0.14) / 0.36));
      const nightAmt = 1.0 - dayAmt;
      const sunsetAmt = Math.exp(-Math.pow((sunY - 0.09) / 0.19, 2)) * (1.0 - nightAmt * 0.75);

      const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

      // Rich realistic alpine sky palette (Day -> Golden Sunset -> Deep Starry Night)
      let skyZen = mix3([0.09, 0.28, 0.68], [0.16, 0.22, 0.44], sunsetAmt);
      skyZen = mix3(skyZen, [0.008, 0.015, 0.042], nightAmt);

      let skyHor = mix3([0.56, 0.78, 0.98], [1.28, 0.54, 0.22], sunsetAmt);
      skyHor = mix3(skyHor, [0.024, 0.040, 0.082], nightAmt);

      let sunCol = mix3([1.45, 1.36, 1.18], [1.95, 0.88, 0.36], sunsetAmt);
      sunCol = mix3(sunCol, [0.22, 0.30, 0.48], nightAmt);

      // Active directional shadow caster: Sun by day, silvery Moon by night
      const lightDir = sunY >= -0.02 ? sunDir : [-sunDir[0], Math.max(0.18, -sunDir[1]), -sunDir[2]];

      // Weather presets: 0=Sunny, 1=After Rain (glossy puddles!), 2=Rainstorm, 3=Morning Mist
      const wetness = weather === 1 ? 0.92 : (weather === 2 ? 1.0 : (weather === 3 ? 0.35 : 0.0));
      const rainAmt = weather === 2 ? 1.0 : 0.0;
      const fogAmt = weather === 3 ? 1.0 : (weather === 2 ? 0.45 : (weather === 1 ? 0.16 : 0.0));
      const windBoost = weather === 2 ? 2.15 : (weather === 1 ? 1.25 : 1.0);
      const lampBoost = Math.min(1.65, 0.25 + sunsetAmt * 0.95 + nightAmt * 1.45 + rainAmt * 0.45);
      const shadowStrength = (1.0 - rainAmt * 0.72) * (1.0 - fogAmt * 0.35);

      return { sunDir, lightDir, skyZen, skyHor, sunCol, sunsetAmt, nightAmt, wetness, rainAmt, fogAmt, windBoost, lampBoost, shadowStrength };
    }

    _bindTextures() {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texAlbedo);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.texNormal);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texPbr);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    }

    _setCommonEnvUniforms(u, atm, camPos, handLight, time, clipBelow) {
      const gl = this.gl;
      if (u.uAlbedo !== undefined) gl.uniform1i(u.uAlbedo, 0);
      if (u.uNormal !== undefined) gl.uniform1i(u.uNormal, 1);
      if (u.uPbr !== undefined) gl.uniform1i(u.uPbr, 2);
      if (u.uShadowMap !== undefined) gl.uniform1i(u.uShadowMap, 3);
      if (u.uLightSpace !== undefined) gl.uniformMatrix4fv(u.uLightSpace, false, this.lightSpace);
      if (u.uShadowStrength !== undefined) gl.uniform1f(u.uShadowStrength, atm.shadowStrength);
      if (u.uCamPos !== undefined) gl.uniform3fv(u.uCamPos, camPos);
      if (u.uSunDir !== undefined) gl.uniform3fv(u.uSunDir, atm.sunDir);
      if (u.uLightDir !== undefined) gl.uniform3fv(u.uLightDir, atm.lightDir);
      if (u.uSunCol !== undefined) gl.uniform3fv(u.uSunCol, atm.sunCol);
      if (u.uSkyZen !== undefined) gl.uniform3fv(u.uSkyZen, atm.skyZen);
      if (u.uSkyHor !== undefined) gl.uniform3fv(u.uSkyHor, atm.skyHor);
      if (u.uSunsetAmt !== undefined) gl.uniform1f(u.uSunsetAmt, atm.sunsetAmt);
      if (u.uNightAmt !== undefined) gl.uniform1f(u.uNightAmt, atm.nightAmt);
      if (u.uWetness !== undefined) gl.uniform1f(u.uWetness, atm.wetness);
      if (u.uRainAmt !== undefined) gl.uniform1f(u.uRainAmt, atm.rainAmt);
      if (u.uFogAmt !== undefined) gl.uniform1f(u.uFogAmt, atm.fogAmt);
      if (u.uWindBoost !== undefined) gl.uniform1f(u.uWindBoost, atm.windBoost);
      if (u.uTime !== undefined) gl.uniform1f(u.uTime, time);
      if (u.uClipBelowWater !== undefined) gl.uniform1f(u.uClipBelowWater, clipBelow ? 1.0 : 0.0);
      if (u.uPointLights !== undefined) gl.uniform4fv(u.uPointLights, this.pointLightArr);
      if (u.uLampBoost !== undefined) gl.uniform1f(u.uLampBoost, atm.lampBoost);
      if (u.uHandLight !== undefined) gl.uniform4fv(u.uHandLight, handLight);
    }

    _drawWorldScene(viewProj, invViewProj, camPos, atm, handLight, time, isReflection) {
      const gl = this.gl;

      // 1. HDRI Atmospheric Sky + 4-Layer Volumetric Clouds
      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.useProgram(this.progSky.p);
      const us = this.progSky.u;
      gl.uniformMatrix4fv(us.uInvViewProj, false, invViewProj);
      gl.uniform3fv(us.uCamPos, camPos);
      gl.uniform3fv(us.uSunDir, atm.sunDir);
      gl.uniform3fv(us.uSkyZen, atm.skyZen);
      gl.uniform3fv(us.uSkyHor, atm.skyHor);
      gl.uniform3fv(us.uSunCol, atm.sunCol);
      gl.uniform1f(us.uSunsetAmt, atm.sunsetAmt);
      gl.uniform1f(us.uNightAmt, atm.nightAmt);
      gl.uniform1f(us.uRainAmt, atm.rainAmt);
      gl.uniform1f(us.uFogAmt, atm.fogAmt);
      gl.uniform1f(us.uTime, time);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      this._bindTextures();

      // 2. Continuous Terrain (Triplanar Alpine Cliffs, Grass, Sand, Footpath, Snow, Rain Puddles)
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.useProgram(this.progTerrain.p);
      gl.uniformMatrix4fv(this.progTerrain.u.uViewProj, false, viewProj);
      this._setCommonEnvUniforms(this.progTerrain.u, atm, camPos, handLight, time, isReflection);
      gl.bindVertexArray(this.terrainVao);
      gl.drawElements(gl.TRIANGLES, this.terrainIdxCount, gl.UNSIGNED_INT, 0);

      // 3. Solid Opaque Props (Tree Trunks, Villa, Pier, Boulders, Bobbing Rowboat, Lanterns)
      gl.useProgram(this.progProp.p);
      gl.uniformMatrix4fv(this.progProp.u.uViewProj, false, viewProj);
      this._setCommonEnvUniforms(this.progProp.u, atm, camPos, handLight, time, isReflection);

      gl.disable(gl.CULL_FACE); // Keeps thin deck planks, boat hulls & roof soffits solid from every angle
      gl.bindVertexArray(this.vaoOpaque.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.vaoOpaque.count);
      if (this.vaoBoat.count > 0) {
        gl.bindVertexArray(this.vaoBoat.vao);
        gl.drawArrays(gl.TRIANGLES, 0, this.vaoBoat.count);
      }

      // 4. Tree Canopy & Ground Meadow Flora (Alpha-Cutout + Wind Sway + Subsurface Scattering!)
      gl.bindVertexArray(this.vaoCanopy.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.vaoCanopy.count);
      if (!isReflection) {
        // Ground wildflowers & lily pads (skipped in distant mirror reflection for extra crisp FPS)
        gl.bindVertexArray(this.vaoFlora.vao);
        gl.drawArrays(gl.TRIANGLES, 0, this.vaoFlora.count);
      }

      // 5. Smooth Organic Wildlife (Grazing Alpine Deer & Soaring Sky Birds)
      if (this.entityVertCount > 0) {
        gl.useProgram(this.progEntity.p);
        gl.uniformMatrix4fv(this.progEntity.u.uViewProj, false, viewProj);
        this._setCommonEnvUniforms(this.progEntity.u, atm, camPos, handLight, time, isReflection);
        gl.bindVertexArray(this.entityVao);
        gl.drawArrays(gl.TRIANGLES, 0, this.entityVertCount);
      }

      // 6. Architectural Reflective Villa Glass Windows (Alpha-blended)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.progGlass.p);
      gl.uniformMatrix4fv(this.progGlass.u.uViewProj, false, viewProj);
      this._setCommonEnvUniforms(this.progGlass.u, atm, camPos, handLight, time, isReflection);
      gl.bindVertexArray(this.vaoGlass.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.vaoGlass.count);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    render(state) {
      const gl = this.gl;
      const { cam, timeOfDay, weather, time, fov, lanternOn, motionBlurEnabled } = state;
      const near = 0.12, far = 380.0;
      const aspect = this.width / this.height;
      const atm = this._computeAtmosphere(timeOfDay, weather);

      // Upload dynamic frame buffers (Bobbing Boat, Wildlife Entities, Atmospheric Particles)
      const boatData = this.world.boatBuilder.trim();
      this.vaoBoat.count = boatData.length / 12;
      if (this.vaoBoat.count > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vaoBoat.vbo);
        gl.bufferData(gl.ARRAY_BUFFER, boatData, gl.DYNAMIC_DRAW);
      }
      const entData = this.world.entityBuilder.trim();
      this.entityVertCount = entData.length / 10;
      if (this.entityVertCount > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.entityVbo);
        gl.bufferData(gl.ARRAY_BUFFER, entData, gl.DYNAMIC_DRAW);
      }
      if (this.world.particleCount > 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.particleVbo);
        gl.bufferData(gl.ARRAY_BUFFER, this.world.particleData.subarray(0, this.world.particleCount * 8), gl.DYNAMIC_DRAW);
      }

      // Build Main Camera Matrices
      const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      const fwd = [sy * cp, sp, -cy * cp];
      const up = [-sy * sp, cp, cy * sp];
      const eye = [cam.x, cam.y, cam.z];
      const target = [cam.x + fwd[0], cam.y + fwd[1], cam.z + fwd[2]];

      Mat4.perspective(this.proj, (fov || 64) * Math.PI / 180, aspect, near, far);
      Mat4.lookAt(this.view, eye, target, up);
      Mat4.mul(this.viewProj, this.proj, this.view);
      Mat4.invert(this.invViewProj, this.viewProj);
      if (!this.hasPrev) {
        this.prevViewProj.set(this.viewProj);
        this.hasPrev = true;
      }

      const handLight = [
        cam.x + fwd[0] * 0.55 + cy * 0.25,
        cam.y - 0.18,
        cam.z + fwd[2] * 0.55 + sy * 0.25,
        lanternOn ? 1.15 : 0.0
      ];

      // -----------------------------------------------------------------------
      // PASS 1: 2048x2048 TEXEL-SNAPPED DIRECTIONAL SHADOW MAP
      // -----------------------------------------------------------------------
      const shRad = 72.0;
      const snap = (shRad * 2) / 2048.0;
      const scx = Math.round(cam.x / snap) * snap;
      const scz = Math.round(cam.z / snap) * snap;
      const lEye = [scx + atm.lightDir[0] * 110, 12 + atm.lightDir[1] * 110, scz + atm.lightDir[2] * 110];
      Mat4.ortho(this.lightProj, -shRad, shRad, -shRad, shRad, 1.0, 260.0);
      Mat4.lookAt(this.lightView, lEye, [scx, 12, scz], [0, 1, 0]);
      Mat4.mul(this.lightSpace, this.lightProj, this.lightView);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, 2048, 2048);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(2.0, 3.0);
      gl.disable(gl.CULL_FACE);

      gl.useProgram(this.progShadow.p);
      gl.uniformMatrix4fv(this.progShadow.u.uLightSpace, false, this.lightSpace);
      gl.uniform1f(this.progShadow.u.uTime, time);
      gl.uniform1f(this.progShadow.u.uWindBoost, atm.windBoost);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.texAlbedo);
      gl.uniform1i(this.progShadow.u.uAlbedo, 0);

      // Opaque terrain, villa, pier, trunks, boat & deer
      gl.uniform1f(this.progShadow.u.uHasCutout, 0.0);
      gl.bindVertexArray(this.terrainVao);
      gl.drawElements(gl.TRIANGLES, this.terrainIdxCount, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(this.vaoOpaque.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.vaoOpaque.count);
      if (this.vaoBoat.count > 0) {
        gl.bindVertexArray(this.vaoBoat.vao);
        gl.drawArrays(gl.TRIANGLES, 0, this.vaoBoat.count);
      }
      if (this.entityVertCount > 0) {
        gl.bindVertexArray(this.entityVao);
        gl.drawArrays(gl.TRIANGLES, 0, this.entityVertCount);
      }
      // Alpha-cutout tree canopy casts genuine dappled leaf shadows!
      gl.uniform1f(this.progShadow.u.uHasCutout, 1.0);
      gl.bindVertexArray(this.vaoCanopy.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.vaoCanopy.count);
      gl.disable(gl.POLYGON_OFFSET_FILL);

      // -----------------------------------------------------------------------
      // PASS 2: HALF-RES PLANAR MIRROR REFLECTION FBO (Mirrored across y = 0)
      // -----------------------------------------------------------------------
      if (cam.y >= WATER_Y - 0.05) {
        const rEye = [cam.x, 2 * WATER_Y - cam.y, cam.z];
        const rFwd = [fwd[0], -fwd[1], fwd[2]];
        const rUp = [-up[0], up[1], -up[2]];
        Mat4.lookAt(this.reflView, rEye, [rEye[0] + rFwd[0], rEye[1] + rFwd[1], rEye[2] + rFwd[2]], rUp);
        Mat4.mul(this.reflViewProj, this.proj, this.reflView);
        Mat4.invert(this.invReflViewProj, this.reflViewProj);

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.reflFbo);
        gl.viewport(0, 0, this.rw, this.rh);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        this._drawWorldScene(this.reflViewProj, this.invReflViewProj, rEye, atm, handLight, time, true);
      }

      // -----------------------------------------------------------------------
      // PASS 3: MAIN TRUE RGBA16F HDR SCENE PASS
      // -----------------------------------------------------------------------
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      gl.viewport(0, 0, this.width, this.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this._drawWorldScene(this.viewProj, this.invViewProj, eye, atm, handLight, time, false);

      // Blit opaque depth buffer for exact optical Water depth & shoreline contact foam!
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.sceneFbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.opaqueDepthFbo);
      gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);

      // -----------------------------------------------------------------------
      // PASS 4: MIRROR ALPINE LAKE WATER + ATMOSPHERIC PARTICLES
      // -----------------------------------------------------------------------
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      gl.viewport(0, 0, this.width, this.height);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.CULL_FACE);

      gl.useProgram(this.progWater.p);
      const uw = this.progWater.u;
      gl.uniformMatrix4fv(uw.uViewProj, false, this.viewProj);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.reflColorTex);
      gl.uniform1i(uw.uReflTex, 4);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.opaqueDepthTex);
      gl.uniform1i(uw.uOpaqueDepth, 5);
      gl.uniform2f(uw.uResolution, this.width, this.height);
      gl.uniform1f(uw.uNear, near);
      gl.uniform1f(uw.uFar, far);
      this._setCommonEnvUniforms(uw, atm, eye, handLight, time, false);
      gl.bindVertexArray(this.waterVao);
      gl.drawElements(gl.TRIANGLES, this.waterIdxCount, gl.UNSIGNED_INT, 0);

      // Atmospheric particles (Chimney Smoke, Sunlit Pollen, Fireflies, Rain Streaks, Splashes)
      if (this.world.particleCount > 0) {
        gl.depthMask(false);
        gl.useProgram(this.progParticle.p);
        gl.uniformMatrix4fv(this.progParticle.u.uViewProj, false, this.viewProj);
        gl.uniform1f(this.progParticle.u.uProjScale, this.height * 0.85);
        gl.bindVertexArray(this.particleVao);
        gl.drawArrays(gl.POINTS, 0, this.world.particleCount);
        gl.depthMask(true);
      }
      gl.disable(gl.BLEND);

      // -----------------------------------------------------------------------
      // PASS 5: VELVET DUAL-PASS HDR BLOOM (Threshold -> Blur H -> Blur V)
      // -----------------------------------------------------------------------
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(this.emptyVao);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
      gl.viewport(0, 0, this.bw, this.bh);
      gl.useProgram(this.progBloomThresh.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTex);
      gl.uniform1i(this.progBloomThresh.u.uScene, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB);
      gl.useProgram(this.progBloomBlur.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
      gl.uniform1i(this.progBloomBlur.u.uTex, 0);
      gl.uniform2f(this.progBloomBlur.u.uDir, 1.0 / this.bw, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bloomTexB);
      gl.uniform2f(this.progBloomBlur.u.uDir, 0.0, 1.0 / this.bh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // -----------------------------------------------------------------------
      // PASS 6: FINAL CINEMA COMPOSITE (SSAO + Motion Blur + God Rays + Bloom + ACES)
      // -----------------------------------------------------------------------
      // Project sun into screen UV for 48-tap Volumetric Crepuscular God Rays
      const sunFar = [cam.x + atm.sunDir[0] * 220, cam.y + atm.sunDir[1] * 220, cam.z + atm.sunDir[2] * 220];
      const vp = this.viewProj;
      const sunClipX = vp[0] * sunFar[0] + vp[4] * sunFar[1] + vp[8] * sunFar[2] + vp[12];
      const sunClipY = vp[1] * sunFar[0] + vp[5] * sunFar[1] + vp[9] * sunFar[2] + vp[13];
      const sunClipW = vp[3] * sunFar[0] + vp[7] * sunFar[1] + vp[11] * sunFar[2] + vp[15];
      const sunScrX = sunClipW > 0.001 ? (sunClipX / sunClipW) * 0.5 + 0.5 : -2.0;
      const sunScrY = sunClipW > 0.001 ? (sunClipY / sunClipW) * 0.5 + 0.5 : -2.0;
      const facingSun = Math.max(0, fwd[0] * atm.sunDir[0] + fwd[1] * atm.sunDir[1] + fwd[2] * atm.sunDir[2]);
      const sunVis = (sunClipW > 0.001 && atm.sunDir[1] > -0.06)
        ? Math.pow(facingSun, 1.8) * (1.0 - atm.rainAmt * 0.92) * (1.0 - atm.nightAmt * 0.95)
        : 0.0;

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);
      gl.useProgram(this.progComposite.p);
      const uc = this.progComposite.u;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTex);
      gl.uniform1i(uc.uScene, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.sceneDepthTex);
      gl.uniform1i(uc.uDepth, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
      gl.uniform1i(uc.uBloom, 2);
      gl.uniform2f(uc.uResolution, this.width, this.height);
      gl.uniform1f(uc.uNear, near);
      gl.uniform1f(uc.uFar, far);
      gl.uniformMatrix4fv(uc.uInvViewProj, false, this.invViewProj);
      gl.uniformMatrix4fv(uc.uPrevViewProj, false, this.prevViewProj);
      gl.uniform2f(uc.uSunScreen, sunScrX, sunScrY);
      gl.uniform1f(uc.uSunVis, sunVis);
      gl.uniform3fv(uc.uSunCol, atm.sunCol);
      gl.uniform1f(uc.uSunsetAmt, atm.sunsetAmt);
      gl.uniform1f(uc.uNightAmt, atm.nightAmt);
      gl.uniform1f(uc.uMotionBlurAmt, motionBlurEnabled ? (state.sprinting ? 1.15 : 0.72) : 0.0);
      gl.uniform1f(uc.uUnderwater, cam.y < WATER_Y ? 1.0 : 0.0);
      gl.uniform1f(uc.uTime, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Save current ViewProj for next frame's depth-reprojection motion blur
      this.prevViewProj.set(this.viewProj);
    }
  }

  global.RealRenderer = RealRenderer;
})(window);
