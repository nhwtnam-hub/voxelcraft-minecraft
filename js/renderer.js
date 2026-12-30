/* VoxelCraft Ultra 5.0 Shader Engine — All 12 Cinematic 3D Graphics Techniques:
   1. Procedural Noise (32x32 tileable FBM + world-space micro-detail variation)
   2. Normal Maps (512x512 sculpted Sobel tangent-space relief + animated puddle ripples)
   3. Roughness Maps (PBR smoothness + wet shoreline damping + glossy rain puddles vs matte dry stone)
   4. Ambient Occlusion (Per-vertex voxel corner AO + real-time depth-based SSAO contact crevices)
   5. HDRI Sky (Rayleigh/Mie atmospheric scattering + 4-layer volumetric clouds + weather moods + Milky Way)
   6. Soft Shadows (2K shadow map + 16-tap rotated Vogel disk PCF + drifting cloud shadows)
   7. Planar Reflection (Dedicated mirrored-camera FBO reflecting real 3D trees, hills, builds & mobs in water!)
   8. Subsurface Scattering (Luminous backlit emerald-gold translucency through leaves, grass & water crests)
   9. Particles (Rain streaks, surface impact splash rebounds, wading water spray, pollen, fireflies, debris)
   10. Volumetric Light (36-tap dithered crepuscular god-ray sunbeams piercing leaves & mountain ridges)
   11. Motion Blur (Per-pixel depth-reprojection camera velocity blur + radial sprint speed blur)
   12. Color Grade (ACES Filmic + weather-adaptive cinematic split-tone & micro-contrast + dual-pass Bloom) */
(function (global) {
  'use strict';

  const { BLOCK, BLOCK_DEF, TEX, ATLAS_COLS, ATLAS_ROWS, getItemSpritePixels } = global.MCBlocks;
  const WATER_PLANE_Y = 21.86;

  const Mat4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    perspective(out, fovy, aspect, near, far) {
      const f = 1.0 / Math.tan(fovy * 0.5);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) / (near - far);
      out[11] = -1;
      out[14] = (2 * far * near) / (near - far);
      return out;
    },
    ortho(out, left, right, bottom, top, near, far) {
      const lr = 1 / (left - right);
      const bt = 1 / (bottom - top);
      const nf = 1 / (near - far);
      out.fill(0);
      out[0] = -2 * lr;
      out[5] = -2 * bt;
      out[10] = 2 * nf;
      out[12] = (left + right) * lr;
      out[13] = (top + bottom) * bt;
      out[14] = (far + near) * nf;
      out[15] = 1;
      return out;
    },
    lookAt(out, eye, center, up) {
      let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
      let len = Math.hypot(zx, zy, zz) || 1;
      zx /= len; zy /= len; zz /= len;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      len = Math.hypot(xx, xy, xz) || 1;
      xx /= len; xy /= len; xz /= len;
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
    multiply(out, a, b) {
      const r = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let row = 0; row < 4; row++) {
          r[c * 4 + row] =
            a[row] * b[c * 4] +
            a[4 + row] * b[c * 4 + 1] +
            a[8 + row] * b[c * 4 + 2] +
            a[12 + row] * b[c * 4 + 3];
        }
      }
      out.set(r);
      return out;
    },
    invert(out, a) {
      const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
      const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
      const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
      const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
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
    },
    projectPoint(mat, x, y, z) {
      const cx = mat[0] * x + mat[4] * y + mat[8] * z + mat[12];
      const cy = mat[1] * x + mat[5] * y + mat[9] * z + mat[13];
      const cz = mat[2] * x + mat[6] * y + mat[10] * z + mat[14];
      const cw = mat[3] * x + mat[7] * y + mat[11] * z + mat[15];
      if (cw <= 0.001) return null;
      return [cx / cw, cy / cw, cz / cw];
    }
  };

  // =========================================================================
  // 1. SHADOW DEPTH PASS (Cutout Leaves + Wind Sway)
  // =========================================================================
  const SHADOW_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec2 aUv;
  layout(location = 2) in vec3 aNormal;
  layout(location = 3) in vec4 aMeta;

  uniform mat4 uLightViewProj;
  uniform float uTime;
  uniform float uShaderLevel;

  out vec2 vUv;

  void main() {
    vec3 pos = aPos;
    float mat = aMeta.w;
    if (uShaderLevel > 0.5) {
      if (mat > 0.5 && mat < 1.5 && fract(pos.y + 0.001) > 0.15) {
        float w = sin(uTime * 2.5 + pos.x * 0.72 + pos.z * 0.52) * 0.075;
        pos.x += w; pos.z += w * 0.6;
      } else if (mat > 1.5 && mat < 2.5) {
        pos.x += sin(uTime * 1.9 + pos.x * 0.52 + pos.y * 0.72) * 0.036;
        pos.z += cos(uTime * 1.6 + pos.z * 0.52 + pos.y * 0.62) * 0.036;
      }
    }
    gl_Position = uLightViewProj * vec4(pos, 1.0);
    vUv = aUv;
  }`;

  const SHADOW_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uAtlas;
  void main() {
    if (texture(uAtlas, vUv).a < 0.5) discard;
  }`;

  // =========================================================================
  // 2. ULTRA PBR TERRAIN + ROUGHNESS PUDDLES + PLANAR REFLECTION WATER SHADER
  // =========================================================================
  const CHUNK_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec2 aUv;
  layout(location = 2) in vec3 aNormal;
  layout(location = 3) in vec4 aMeta;

  uniform mat4 uViewProj;
  uniform mat4 uLightViewProj;
  uniform vec3 uCamPos;
  uniform float uTime;
  uniform float uShaderLevel;

  out vec3 vWorldPos;
  out vec2 vUv;
  out vec3 vNormal;
  out vec4 vMeta;
  out vec4 vShadowPos;
  out float vDist;

  void main() {
    vec3 pos = aPos;
    float mat = aMeta.w;

    if (uShaderLevel > 0.5) {
      if (mat > 0.5 && mat < 1.5) {
        if (fract(pos.y + 0.001) > 0.15) {
          float gust = sin(uTime * 1.2 + pos.x * 0.18 + pos.z * 0.15) * 0.4 + 0.85;
          float wave = (sin(uTime * 2.5 + pos.x * 0.72 + pos.z * 0.52) * 0.085
                     + sin(uTime * 4.4 + pos.x * 1.45 - pos.z * 1.15) * 0.025) * gust;
          pos.x += wave;
          pos.z += wave * 0.65;
        }
      } else if (mat > 1.5 && mat < 2.5) {
        float lw = sin(uTime * 1.9 + pos.x * 0.55 + pos.y * 0.72 + pos.z * 0.45) * 0.036;
        pos.x += lw;
        pos.y += sin(uTime * 2.4 + pos.x * 0.8 + pos.z * 0.8) * 0.018;
        pos.z += cos(uTime * 1.6 + pos.z * 0.55 + pos.y * 0.65) * 0.036;
      } else if (mat > 2.5 && mat < 3.5) {
        float w1 = sin(pos.x * 1.05 + uTime * 2.1) * cos(pos.z * 0.95 + uTime * 1.7);
        float w2 = sin((pos.x * 1.6 - pos.z * 1.4) + uTime * 2.8) * 0.45;
        pos.y += (w1 + w2) * 0.038;
      }
    }

    gl_Position = uViewProj * vec4(pos, 1.0);
    vWorldPos = pos;
    vUv = aUv;
    vNormal = aNormal;
    vMeta = aMeta;
    vShadowPos = uLightViewProj * vec4(pos + aNormal * 0.065, 1.0);
    vDist = length(pos - uCamPos);
  }`;

  const CHUNK_FS = `#version 300 es
  precision highp float;
  in vec3 vWorldPos;
  in vec2 vUv;
  in vec3 vNormal;
  in vec4 vMeta;
  in vec4 vShadowPos;
  in float vDist;

  uniform sampler2D uAtlas;
  uniform sampler2D uShadowMap;
  uniform sampler2D uNormalMap;
  uniform sampler2D uPbrMap;
  uniform sampler2D uOpaqueDepth;
  uniform sampler2D uReflTex;
  uniform vec2 uResolution;
  uniform float uNear;
  uniform float uFar;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uLightDir;
  uniform vec3 uSunColor;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform float uDaylight;
  uniform float uShadowStrength;
  uniform float uShadowTexel;
  uniform float uFogStart;
  uniform float uFogEnd;
  uniform float uAlphaCutoff;
  uniform float uUnderwater;
  uniform float uHeldLight;
  uniform float uTime;
  uniform float uShaderLevel;
  uniform float uEnableShadows;
  uniform float uClipPlaneY;
  uniform float uHasPlanarRefl;
  uniform float uWetness;
  uniform float uRaining;

  out vec4 fragColor;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float fbm2(vec2 p) {
    return vnoise(p) * 0.65 + vnoise(p * 2.07 + vec2(5.2, 1.3)) * 0.35;
  }

  float linearDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
  }

  // Organic domain-warped FBM liquid-glass water ripples (zero regular stripes!)
  float waterHeight(vec2 p, float t) {
    mat2 r1 = mat2(0.80, 0.60, -0.60, 0.80);
    mat2 r2 = mat2(0.60, -0.80, 0.80, 0.60);
    vec2 q1 = r1 * (p * 0.66) + vec2(t * 0.40, t * 0.24);
    vec2 q2 = r2 * (p * 1.42) + vec2(-t * 0.56, t * 0.36);
    vec2 q3 = p * 3.05 + vec2(t * 0.82, -t * 0.62);
    return vnoise(q1) * 0.54 + vnoise(q2 + vnoise(q1) * 0.8) * 0.31 + vnoise(q3) * 0.15;
  }
  vec3 waterNormal(vec2 p, float t) {
    float e = 0.08;
    float hC = waterHeight(p, t);
    float hX = waterHeight(p + vec2(e, 0.0), t);
    float hZ = waterHeight(p + vec2(0.0, e), t);
    float dx = (hC - hX) * 1.25;
    float dz = (hC - hZ) * 1.25;
    // Animated raindrop splash rings rippling across water & wet puddles when raining!
    if (uRaining > 0.5) {
      vec2 rc = floor(p * 1.8);
      vec2 rf = fract(p * 1.8) - 0.5;
      float ph = fract(t * 1.6 + hash21(rc));
      float d = length(rf);
      float ring = sin((d - ph * 0.5) * 42.0) * exp(-abs(d - ph * 0.45) * 18.0) * (1.0 - ph);
      vec2 rd = rf / max(d, 0.001);
      dx += rd.x * ring * 0.22;
      dz += rd.y * ring * 0.22;
    }
    return normalize(vec3(dx, 1.0, dz));
  }

  float caustic(vec2 p, float t) {
    float c1 = sin(p.x * 2.3 + t * 1.9 + cos(p.y * 1.9 - t * 1.4));
    float c2 = cos(p.y * 2.6 - t * 2.1 + sin(p.x * 2.1 + t * 1.6));
    float v = abs(c1 + c2) * 0.5;
    return pow(clamp(1.0 - v * 0.85, 0.0, 1.0), 3.2);
  }

  // #6: 16-Tap Interleaved-Gradient-Noise Rotated Vogel Disk Soft Shadows!
  float calcShadow(vec4 sp, float ndl) {
    if (uEnableShadows < 0.5 || uShadowStrength < 0.01) return 1.0;
    vec3 proj = sp.xyz / sp.w * 0.5 + 0.5;
    if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 0.995) {
      return 1.0;
    }
    float bias = max(0.0011, 0.0030 * (1.0 - max(ndl, 0.0)));
    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float rot = ign * 6.2831853;
    float spread = (uShaderLevel > 1.5) ? 2.85 : 1.7;
    int taps = (uShaderLevel > 1.5) ? 16 : 6;
    float shadow = 0.0;
    for (int i = 0; i < 16; i++) {
      if (i >= taps) break;
      float r = sqrt((float(i) + 0.5) / float(taps)) * spread * uShadowTexel;
      float a = float(i) * 2.3999632 + rot;
      vec2 off = vec2(cos(a), sin(a)) * r;
      float d = texture(uShadowMap, proj.xy + off).r;
      shadow += (proj.z - bias > d) ? 0.0 : 1.0;
    }
    shadow /= float(taps);
    vec2 edge = smoothstep(0.0, 0.12, proj.xy) * smoothstep(0.0, 0.12, 1.0 - proj.xy);
    return mix(1.0, shadow, edge.x * edge.y * uShadowStrength);
  }

  float cloudShadow(vec3 wp) {
    if (uShaderLevel < 1.5 || uDaylight < 0.08) return 1.0;
    vec2 proj = wp.xz - uLightDir.xz * (42.0 / max(uLightDir.y, 0.25));
    float c = fbm2(proj * 0.015 + vec2(uTime * 0.022, uTime * 0.008));
    return mix(1.0, 0.66, smoothstep(0.54, 0.78, c) * uDaylight);
  }

  // Sample procedural HDRI Sky + Clouds (used by glossy wet rain puddles & glass reflections)
  vec3 sampleHdriSky(vec3 R) {
    float rh = clamp(R.y, 0.0, 1.0);
    vec3 skyRefl = mix(uHorizon, uZenith, pow(rh, 0.50));
    if (R.y > 0.02) {
      vec2 cUv = R.xz / (R.y + 0.16) * 0.52 + vec2(uTime * 0.014, uTime * 0.005);
      float cMask = smoothstep(0.46, 0.76, fbm2(cUv));
      vec3 cloudCol = mix(vec3(0.16, 0.22, 0.36), uSunColor * 1.15, uDaylight);
      skyRefl = mix(skyRefl, cloudCol, cMask * 0.68 * smoothstep(0.02, 0.24, R.y));
    }
    float sd = max(dot(R, uSunDir), 0.0);
    skyRefl += uSunColor * pow(sd, 32.0) * 0.85 * uDaylight;
    return skyRefl;
  }

  void main() {
    // Planar reflection clip plane discards submerged blocks below water!
    if (uClipPlaneY > -900.0 && vWorldPos.y < uClipPlaneY) discard;

    vec4 tex = texture(uAtlas, vUv);
    if (uAlphaCutoff > 0.0 && tex.a < uAlphaCutoff) discard;

    float skyLvl = vMeta.x;
    float blkLvl = vMeta.y;
    float ao = vMeta.z;
    float mat = vMeta.w;
    vec3 geomN = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);

    if (uShaderLevel < 0.5) {
      float faceShade = geomN.y > 0.5 ? 1.0 : (geomN.y < -0.5 ? 0.52 : (abs(geomN.x) > 0.5 ? 0.80 : 0.86));
      float sL = skyLvl * mix(0.20, 1.0, uDaylight);
      vec3 lit = tex.rgb * (max(0.12, sL) + vec3(1.05, 0.80, 0.45) * blkLvl * 0.9) * faceShade * ao;
      float ff = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
      fragColor = vec4(mix(lit, uHorizon, ff * ff), tex.a);
      return;
    }

    float flicker = 0.94 + 0.06 * sin(uTime * 7.8 + vWorldPos.x * 2.5 + vWorldPos.z * 2.1);
    float handDist = length(vWorldPos - uCamPos);
    float handGlow = uHeldLight * pow(clamp(1.0 - handDist / 12.5, 0.0, 1.0), 1.85) * 0.95 * flicker;

  // #7 TRUE PLANAR MIRROR REFLECTION OPTICAL WATER + HDR SUN GLITTER PATH
    if (mat > 2.5 && mat < 3.5) {
      vec3 wn = waterNormal(vWorldPos.xz, uTime);
      float ndv = max(dot(wn, V), 0.0);
      // Realistic water Schlick Fresnel (crystal clear looking down, sharp mirror looking across!)
      float fresnel = clamp(0.14 + 0.85 * pow(1.0 - ndv, 3.4), 0.12, 0.97);

      vec2 screenUv = gl_FragCoord.xy / uResolution;
      float bgZ = linearDepth(texture(uOpaqueDepth, screenUv).r);
      float surfZ = linearDepth(gl_FragCoord.z);
      float waterDepth = max(0.0, bgZ - surfZ);

      // Crisp 3D Planar Mirror Reflection (trees, cottage, glowing lanterns, mountains & sunset!)
      vec3 reflCol;
      if (uHasPlanarRefl > 0.5) {
        float distortAmt = 0.022 * clamp(1.0 - vDist / 90.0, 0.30, 1.0);
        vec2 reflUv = vec2(screenUv.x, 1.0 - screenUv.y) + vec2(wn.x, wn.z) * distortAmt;
        reflUv = clamp(reflUv, vec2(0.004), vec2(0.996));
        reflCol = texture(uReflTex, reflUv).rgb;
      } else {
        reflCol = sampleHdriSky(reflect(-V, wn));
      }

      // Rich Beer-Lambert optical water depth color (crystal aquamarine shallows -> deep moody emerald-navy)
      float depthFactor = 1.0 - exp(-waterDepth * 0.44);
      vec3 shallowCol = vec3(0.04, 0.54, 0.56) * mix(0.10, 0.88, uDaylight);
      vec3 deepCol = vec3(0.012, 0.095, 0.21) * mix(0.10, 0.78, uDaylight);
      vec3 waterBody = mix(shallowCol, deepCol, depthFactor);
      float waveSss = pow(max(dot(-V, uLightDir), 0.0), 3.2) * 0.45 * uDaylight;
      waterBody += vec3(0.04, 0.52, 0.46) * waveSss;

      // Blazing HDR Sun & Moon Glitter Reflection Trail across waves!
      vec3 H = normalize(uLightDir + V);
      float specPeak = pow(max(dot(wn, H), 0.0), 320.0) * (7.5 * uDaylight + 1.4);
      float specBroad = pow(max(dot(wn, H), 0.0), 36.0) * (0.75 * uDaylight + 0.12);
      float sh = calcShadow(vShadowPos, dot(wn, uLightDir)) * cloudShadow(vWorldPos);

      vec3 col = mix(waterBody, reflCol, fresnel) + uSunColor * (specPeak + specBroad) * sh;

      // Subtle organic shoreline foam hugging sand & rocks
      float foamWave = sin(vWorldPos.x * 3.2 + vWorldPos.z * 2.8 - uTime * 3.4) * 0.10
                     + fbm2(vWorldPos.xz * 2.6 + vec2(uTime * 0.4)) * 0.22;
      float foam = smoothstep(0.42, 0.05, waterDepth + foamWave) * smoothstep(0.0, 0.03, waterDepth);
      col = mix(col, vec3(0.88, 0.95, 1.0) * mix(0.22, 0.98, uDaylight), foam * 0.65);

      // Warm glowing lantern/torch sheen on water
      col += vec3(1.75, 0.82, 0.26) * (pow(blkLvl, 1.75) * 0.78 + handGlow * 0.65);

      float fogF = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
      vec3 viewDir = normalize(vWorldPos - uCamPos);
      vec3 fogCol = mix(uHorizon, uSunColor * 1.15, pow(max(dot(viewDir, uSunDir), 0.0), 4.5) * 0.42 * uDaylight);
      col = mix(col, fogCol, fogF * fogF * 0.82);

      float alpha = clamp(mix(0.34, 0.96, max(depthFactor * 0.80, fresnel)) + foam * 0.35, 0.30, 0.98);
      fragColor = vec4(col, alpha);
      return;
    }

    // ============== #1 NOISE + #2 NORMAL MAP + #3 ROUGHNESS MAP + WET PUDDLES ==============
    vec3 N = geomN;
    vec3 pbr = texture(uPbrMap, vUv).rgb; // R=smoothness, G=metallic, B=emission
    float smoothPbr = pbr.r;
    float metalPbr = pbr.g;
    float emitPbr = pbr.b;

    if (mat < 0.5 || mat > 3.5) {
      vec3 nm = texture(uNormalMap, vUv).rgb * 2.0 - 1.0;
      vec3 T, B;
      if (abs(geomN.y) > 0.5) {
        T = vec3(1.0, 0.0, 0.0);
        B = vec3(0.0, 0.0, geomN.y > 0.0 ? 1.0 : -1.0);
      } else if (abs(geomN.x) > 0.5) {
        T = vec3(0.0, 0.0, geomN.x > 0.0 ? -1.0 : 1.0);
        B = vec3(0.0, -1.0, 0.0);
      } else {
        T = vec3(geomN.z > 0.0 ? 1.0 : -1.0, 0.0, 0.0);
        B = vec3(0.0, -1.0, 0.0);
      }
      vec3 bumped = normalize(T * nm.x + B * nm.y + geomN * nm.z);
      float bumpAmt = (uShaderLevel > 1.5) ? 0.74 : 0.48;
      N = normalize(mix(geomN, bumped, bumpAmt));
    }

    // #1 World-space micro-detail procedural noise breaks repetition across large hills/walls!
    vec3 albedo = tex.rgb;
    float microNoise = fbm2(vWorldPos.xz * 0.24 + vWorldPos.y * 0.19);
    albedo *= (0.93 + microNoise * 0.14);

    // Organic lush biome meadow variation on grass & foliage
    if (mat > 5.5 || (mat > 0.5 && mat < 2.5)) {
      float meadow = fbm2(vWorldPos.xz * 0.032);
      vec3 lushTint = mix(vec3(0.89, 1.04, 0.87), vec3(1.09, 1.00, 0.80), meadow);
      albedo *= lushTint;
    }

    // #3 Dynamic Roughness Map: Wet Shoreline + Glossy Rain Puddles (mirror-wet vs matte-dry!)
    float shoreWet = smoothstep(23.1, 21.95, vWorldPos.y) * step(21.85, vWorldPos.y);
    float puddleNoise = fbm2(vWorldPos.xz * 0.14 + vec2(3.7, 9.2));
    float rainPuddle = smoothstep(0.50, 0.66, puddleNoise) * uWetness * step(0.85, geomN.y) * step(0.65, skyLvl);
    float dampSurface = max(shoreWet * 0.75, uWetness * 0.45 * step(0.65, skyLvl));
    float wetness = max(dampSurface, rainPuddle);

    // Wet surfaces darken richly (warm damp golden tone along beaches, glossy deep wet on rain puddles!)
    albedo *= mix(vec3(1.0), vec3(0.78, 0.74, 0.66), shoreWet * 0.85);
    albedo *= mix(1.0, 0.68, max(rainPuddle, uWetness * 0.45 * step(0.65, skyLvl)));
    smoothPbr = mix(smoothPbr, 0.96, max(rainPuddle, shoreWet * 0.42));
    if (rainPuddle > 0.05) {
      vec3 puddleN = (uRaining > 0.5) ? waterNormal(vWorldPos.xz * 1.4, uTime) : vec3(0.0, 1.0, 0.0);
      N = normalize(mix(N, puddleN, rainPuddle * 0.92));
    }

    float ndl = dot(N, uLightDir);
    float shadow = calcShadow(vShadowPos, dot(geomN, uLightDir)) * cloudShadow(vWorldPos);

    // #8 Enhanced Subsurface Scattering (luminous emerald-gold sunlight glowing through backlit foliage!)
    bool isFoliage = (mat > 0.5 && mat < 2.5);
    float wrapDiffuse = isFoliage ? clamp((ndl + 0.55) / 1.55, 0.0, 1.0) : max(ndl, 0.0);
    float sss = isFoliage
      ? (pow(max(dot(-V, uLightDir), 0.0), 3.0) * 0.72 + 0.16 * max(uLightDir.y, 0.0)) * shadow * uDaylight * skyLvl
      : 0.0;

    // 8:1 PHOTOREALISTIC CINEMA LIGHTING RATIO (Deep Cool Shadows vs Blazing Golden HDR Sunlight!)
    float weatherSunDim = mix(1.0, 0.48, uRaining);
    vec3 directLight = uSunColor * wrapDiffuse * shadow * skyLvl * mix(0.20, 2.65, uDaylight) * weatherSunDim;
    vec3 skyAmbTop = mix(vec3(0.045, 0.075, 0.18), vec3(0.24, 0.42, 0.76), uDaylight);
    vec3 skyAmbBot = mix(vec3(0.025, 0.038, 0.08), vec3(0.22, 0.20, 0.16), uDaylight);
    vec3 ambient = mix(skyAmbBot, skyAmbTop, N.y * 0.5 + 0.5) * (0.10 + skyLvl * 0.30);

    float dirAccent = geomN.y > 0.5 ? 1.06 : (geomN.y < -0.5 ? 0.62 : (abs(geomN.x) > 0.5 ? 0.88 : 0.95));

    // Cozy sculpted amber-orange lantern / torch / glowstone illumination (preserves wood & stone grain!)
    float totalWarmLight = max(pow(blkLvl, 1.85) * 1.55 * flicker, handGlow * 1.35);
    vec3 torchLight = vec3(1.95, 0.82, 0.24) * totalWarmLight;

    float aoRich = pow(ao, 1.42);
    vec3 totalLight = (ambient * dirAccent + directLight + vec3(0.75, 1.08, 0.24) * sss * 1.35) * aoRich + torchLight;
    vec3 lit = albedo * totalLight;

    // #3 + #5 PBR Roughness Specular + Mirror Puddle HDRI Reflection!
    if (smoothPbr > 0.12 || (mat > 3.5 && mat < 4.5)) {
      vec3 H = normalize(uLightDir + V);
      float shininess = mix(18.0, 220.0, smoothPbr);
      float specStrength = mix(0.10, 2.4, smoothPbr) * (0.45 + metalPbr * 0.95);
      float spec = pow(max(dot(N, H), 0.0), shininess) * specStrength * shadow * uDaylight * skyLvl * weatherSunDim;
      vec3 specCol = mix(uSunColor, albedo * 1.4, metalPbr);
      lit += specCol * spec;

      float puddleFresnel = clamp(0.08 + 0.90 * pow(1.0 - max(dot(N, V), 0.0), 3.6), 0.0, 0.96);
      vec3 envRefl = sampleHdriSky(reflect(-V, N));
      float reflAmt = max(rainPuddle * puddleFresnel * 0.92, smoothPbr * puddleFresnel * 0.34 * skyLvl);
      lit = mix(lit, envRefl, clamp(reflAmt, 0.0, 0.90));
    }

    // Underwater sunlight caustics on submerged seabed
    if (vWorldPos.y < 21.95 && skyLvl > 0.2 && uDaylight > 0.1) {
      float depthFade = clamp(1.0 - (22.0 - vWorldPos.y) * 0.11, 0.15, 1.0);
      float caust = caustic(vWorldPos.xz * 0.85 + vWorldPos.y * 0.25, uTime) * max(N.y, 0.22);
      lit += vec3(0.32, 0.92, 1.05) * caust * 0.65 * uDaylight * shadow * depthFade;
    }

    // True HDR Emissive Bloom Sources (Lanterns, Torches, Glowstone, Lava, Glowing Diamond Ore!)
    if (mat > 4.5 || emitPbr > 0.05) {
      float eBoost = (mat > 4.5) ? 3.2 * flicker : (emitPbr * 2.4);
      lit = max(lit, albedo * eBoost + albedo * emitPbr * 1.1);
    }

    // Crisp Atmospheric Aerial Perspective (keeps foreground & midground punchy, soft golden haze only in distance!)
    float fogFactor = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
    fogFactor = fogFactor * fogFactor * mix(0.76, 0.92, uRaining);
    float valley = clamp((25.5 - vWorldPos.y) / 14.0, 0.0, 1.0) * clamp((vDist - 26.0) / 62.0, 0.0, 1.0) * (0.16 + uWetness * 0.14);
    float totalFog = clamp(fogFactor + valley, 0.0, 0.90);
    vec3 viewDir = normalize(vWorldPos - uCamPos);
    float sunAlign = pow(max(dot(viewDir, uSunDir), 0.0), 5.0);
    vec3 fogCol = mix(uHorizon, uSunColor * 1.12, sunAlign * 0.44 * uDaylight * weatherSunDim);
    vec3 finalCol = mix(lit, fogCol, totalFog);

    if (uUnderwater > 0.5) {
      float uwFog = clamp(vDist / 22.0, 0.0, 0.88);
      finalCol = mix(finalCol * vec3(0.46, 0.84, 1.06), vec3(0.04, 0.24, 0.44), uwFog);
    }

    fragColor = vec4(finalCol, tex.a);
  }`;

  // =========================================================================
  // 3. COLORED BOXES SHADER (Mobs, 3D Loot, Rain Streaks, Water Spray, Fireflies)
  // =========================================================================
  const COLOR_VS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aPos;
  layout(location = 1) in vec4 aCol;

  uniform mat4 uViewProj;
  uniform vec3 uCamPos;
  out vec4 vCol;
  out float vDist;
  out vec3 vWorldPos;

  void main() {
    gl_Position = uViewProj * vec4(aPos, 1.0);
    vCol = aCol;
    vDist = length(aPos - uCamPos);
    vWorldPos = aPos;
  }`;

  const COLOR_FS = `#version 300 es
  precision highp float;
  in vec4 vCol;
  in float vDist;
  in vec3 vWorldPos;
  uniform vec3 uCamPos;
  uniform vec3 uFogColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uDaylight;
  uniform float uFogStart;
  uniform float uFogEnd;
  uniform float uUseFog;
  uniform float uClipPlaneY;

  out vec4 fragColor;
  void main() {
    if (uClipPlaneY > -900.0 && vWorldPos.y < uClipPlaneY) discard;
    vec3 c = vCol.rgb;
    if (uUseFog > 0.5) {
      float f = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
      vec3 vd = normalize(vWorldPos - uCamPos);
      float sa = pow(max(dot(vd, uSunDir), 0.0), 5.0);
      vec3 fc = mix(uFogColor, uSunColor * 1.1, sa * 0.36 * uDaylight);
      c = mix(c, fc, f * f * 0.85);
    }
    fragColor = vec4(c, vCol.a);
  }`;

  // =========================================================================
  // 4. #5 HDRI ATMOSPHERIC SKY + 4-LAYER VOLUMETRIC CLOUDS + ASTRO STARFIELD
  // =========================================================================
  const SKY_VS = `#version 300 es
  precision highp float;
  const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  out vec2 vNdc;
  void main() {
    vNdc = POS[gl_VertexID];
    gl_Position = vec4(vNdc, 0.9999, 1.0);
  }`;

  const SKY_FS = `#version 300 es
  precision highp float;
  in vec2 vNdc;
  uniform vec3 uCamFwd;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform float uTanHalfFov;
  uniform float uAspect;
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uDaylight;
  uniform float uNightFactor;
  uniform float uTime;
  uniform float uShaderLevel;
  uniform float uRaining;

  out vec4 fragColor;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
  float cloudFbm(vec2 p) {
    float v = 0.0, a = 0.52;
    mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = m * p * 2.08 + vec2(3.1, 1.7);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(uCamFwd + uCamRight * (vNdc.x * uAspect * uTanHalfFov) + uCamUp * (vNdc.y * uTanHalfFov));
    float h = clamp(dir.y, 0.0, 1.0);

    vec3 col = mix(uHorizon, uZenith, pow(h, 0.48));
    float horizonGlow = pow(1.0 - abs(dir.y), 6.5);
    col += uSunColor * horizonGlow * 0.22 * (0.2 + uDaylight * 0.8) * (1.0 - uRaining * 0.55);

    float sunDot = dot(dir, uSunDir);
    if (sunDot > 0.0) {
      float rainDim = 1.0 - uRaining * 0.65;
      col += uSunColor * pow(sunDot, 5.5) * 0.55 * (0.25 + uDaylight * 0.75) * rainDim;
      col += vec3(1.4, 1.12, 0.78) * pow(sunDot, 72.0) * 1.85 * rainDim;
      if (sunDot > 0.9942 && uRaining < 0.5) {
        col = mix(col, vec3(7.5, 6.2, 4.2), smoothstep(0.9942, 0.9968, sunDot));
      }
    }

    float moonDot = dot(dir, -uSunDir);
    if (moonDot > 0.0 && uRaining < 0.5) {
      col += vec3(0.42, 0.62, 0.98) * pow(moonDot, 14.0) * 0.32 * uNightFactor;
      if (moonDot > 0.995) {
        col = mix(col, vec3(1.30, 1.38, 1.55), smoothstep(0.995, 0.9974, moonDot));
      }
    }

    // Astrophotography Stars + Milky Way
    if (uNightFactor > 0.03 && dir.y > 0.01 && uRaining < 0.5) {
      float mwBand = exp(-pow(dir.x * 1.1 + dir.z * 0.85 - 0.15, 2.0) * 5.5);
      float mwTex = cloudFbm(dir.xz / (dir.y + 0.35) * 3.5);
      col += vec3(0.14, 0.18, 0.36) * mwBand * (0.5 + mwTex) * uNightFactor * clamp(dir.y * 2.2, 0.0, 1.0);
      vec2 starUv = (dir.xz / (dir.y + 0.28)) * 28.0;
      vec2 cell = floor(starUv);
      vec2 f = fract(starUv);
      float s = hash21(cell);
      if (s > 0.92) {
        vec2 jitter = vec2(hash21(cell + 17.3), hash21(cell + 43.1)) * 0.72 + 0.14;
        float pt = smoothstep(0.16, 0.02, length(f - jitter));
        float tw = 0.65 + 0.35 * sin(uTime * 3.0 + s * 250.0);
        vec3 starCol = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.92, 0.74), fract(s * 73.0));
        col += starCol * pt * tw * 1.35 * uNightFactor * clamp(dir.y * 2.5, 0.0, 1.0);
      }
    }

    // 4-Layer Volumetric Fluffy Clouds (adapts to storm cover during rain!)
    if (dir.y > 0.015 && uShaderLevel > 0.5) {
      float distFade = smoothstep(0.015, 0.24, dir.y);
      vec2 wind = vec2(uTime * 0.016, uTime * 0.006);
      vec3 cloudAcc = vec3(0.0);
      float alphaAcc = 0.0;
      float coverLo = mix(0.49, 0.30, uRaining);
      float coverHi = mix(0.76, 0.62, uRaining);

      for (int i = 0; i < 4; i++) {
        float fi = float(i) / 3.0;
        float alt = 1.0 + fi * 0.26;
        vec2 uv = (dir.xz / (dir.y + 0.11)) * (0.48 * alt) + wind * (1.0 + fi * 0.18);
        float d = cloudFbm(uv);
        float dens = smoothstep(coverLo, coverHi, d) * (1.0 - fi * 0.18);
        if (dens > 0.01) {
          vec2 sunStep = uSunDir.xz * 0.085;
          float dSun = cloudFbm(uv + sunStep);
          float lit = clamp((d - dSun) * 2.4 + 0.58 + fi * 0.35, 0.16, 1.25);
          float silverLining = pow(max(sunDot, 0.0), 6.0) * (1.0 - dens * 0.5) * 0.76 * (0.25 + uDaylight * 0.75) * (1.0 - uRaining * 0.5);

          vec3 cShadow = mix(vec3(0.08, 0.11, 0.22), mix(vec3(0.54, 0.64, 0.82), vec3(0.62, 0.44, 0.56), clamp(1.0 - abs(uSunDir.y) * 4.0, 0.0, 1.0)), uDaylight);
          cShadow = mix(cShadow, vec3(0.24, 0.29, 0.38) * (0.25 + uDaylight * 0.75), uRaining);
          vec3 cBright = mix(vec3(0.24, 0.30, 0.48), uSunColor * 1.18, uDaylight);
          cBright = mix(cBright, vec3(0.52, 0.58, 0.66) * (0.25 + uDaylight * 0.75), uRaining);
          vec3 sliceCol = mix(cShadow, cBright, clamp(lit, 0.0, 1.0)) + uSunColor * silverLining;

          float w = dens * (1.0 - alphaAcc) * 0.55;
          cloudAcc += sliceCol * w;
          alphaAcc += w;
        }
      }
      col = mix(col, cloudAcc / max(alphaAcc, 0.001), clamp(alphaAcc, 0.0, 0.94) * distFade);
    }

    fragColor = vec4(col, 1.0);
  }`;

  // =========================================================================
  // 5. POST-PROCESSING: #4 SSAO + #10 VOLUMETRIC GOD RAYS + #11 MOTION BLUR + #12 COLOR GRADE
  // =========================================================================
  const FULL_VS = `#version 300 es
  precision highp float;
  const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  out vec2 vUv;
  void main() {
    vec2 p = POS[gl_VertexID];
    vUv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
  }`;

  const BLOOM_EXTRACT_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uScene;
  uniform float uIsHdr;
  out vec4 fragColor;
  void main() {
    vec3 c = texture(uScene, vUv).rgb;
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float lo = (uIsHdr > 0.5) ? 1.02 : 0.70;
    float hi = (uIsHdr > 0.5) ? 2.40 : 1.12;
    float knee = smoothstep(lo, hi, lum);
    // Softly cap extreme HDR bloom spikes so halos glow like velvet cinema silk
    vec3 outC = min(c, vec3(5.0)) * knee;
    fragColor = vec4(outC, 1.0);
  }`;

  const BLUR_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uDir;
  out vec4 fragColor;
  void main() {
    vec3 sum = texture(uTex, vUv).rgb * 0.227027;
    vec2 o1 = uDir * 1.384615;
    vec2 o2 = uDir * 3.230769;
    sum += (texture(uTex, vUv + o1).rgb + texture(uTex, vUv - o1).rgb) * 0.316216;
    sum += (texture(uTex, vUv + o2).rgb + texture(uTex, vUv - o2).rgb) * 0.070270;
    fragColor = vec4(sum, 1.0);
  }`;

  const COMPOSITE_FS = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uScene;
  uniform sampler2D uBloom;
  uniform sampler2D uOpaqueDepth;
  uniform mat4 uInvViewProj;
  uniform mat4 uPrevViewProj;
  uniform vec2 uResolution;
  uniform float uNear;
  uniform float uFar;
  uniform vec2 uSunScreen;
  uniform float uSunVisible;
  uniform vec3 uSunColor;
  uniform float uDaylight;
  uniform float uUnderwater;
  uniform float uTime;
  uniform float uShaderLevel;
  uniform float uMotionBlur;
  uniform float uSprintFactor;
  uniform float uWetness;
  uniform float uRaining;

  out vec4 fragColor;

  float linearDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
  }

  vec3 aces(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main() {
    vec2 uv = vUv;
    if (uUnderwater > 0.5 && uShaderLevel > 0.5) {
      uv.x += sin(uv.y * 22.0 + uTime * 3.5) * 0.0032;
      uv.y += cos(uv.x * 18.0 + uTime * 3.0) * 0.0032;
    }

    float rawDepth = texture(uOpaqueDepth, uv).r;
    if (uShaderLevel < 0.5) {
      fragColor = vec4(texture(uScene, uv).rgb, 1.0);
      return;
    }

    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

    // ============== #11 PER-PIXEL CAMERA + SPRINT MOTION BLUR ==============
    vec3 col;
    if (uMotionBlur > 0.5 && rawDepth > 0.001) {
      vec2 vel = vec2(0.0);
      if (rawDepth < 0.999) {
        vec4 clipPos = vec4(uv * 2.0 - 1.0, rawDepth * 2.0 - 1.0, 1.0);
        vec4 worldH = uInvViewProj * clipPos;
        vec3 worldP = worldH.xyz / max(abs(worldH.w), 0.0001);
        vec4 prevClip = uPrevViewProj * vec4(worldP, 1.0);
        vec2 prevUv = (prevClip.xy / max(abs(prevClip.w), 0.0001)) * 0.5 + 0.5;
        vel = (uv - prevUv) * 0.42;
      }
      // Subtle radial edge speed blur when sprinting or flying fast!
      vec2 radial = (uv - 0.5) * uSprintFactor * 0.018;
      vel += radial;
      // Keep bottom-right held tool crisp by tapering blur near foreground bottom-right corner
      float vLen = length(vel);
      if (vLen > 0.0018) {
        vel = vel * (min(vLen, 0.026) / vLen);
        vec3 acc = vec3(0.0);
        for (int i = 0; i < 6; i++) {
          float t = (float(i) + ign) / 6.0 - 0.5;
          vec2 suv = clamp(uv + vel * t, vec2(0.002), vec2(0.998));
          acc += texture(uScene, suv).rgb;
        }
        col = acc / 6.0;
      } else {
        col = texture(uScene, uv).rgb;
      }
    } else {
      col = texture(uScene, uv).rgb;
    }

    // ============== #4 REAL-TIME SCREEN-SPACE AMBIENT OCCLUSION (SSAO) ==============
    if (uShaderLevel > 1.5 && rawDepth < 0.996) {
      float zCenter = linearDepth(rawDepth);
      if (zCenter > 0.6 && zCenter < 42.0) {
        float occ = 0.0;
        float radPx = clamp(24.0 / zCenter, 3.0, 14.0);
        vec2 texel = radPx / uResolution;
        float rot = ign * 6.2831853;
        for (int i = 0; i < 8; i++) {
          float a = float(i) * 0.785398 + rot;
          vec2 off = vec2(cos(a), sin(a)) * texel * (0.55 + 0.45 * float(i & 1));
          float zSample = linearDepth(texture(uOpaqueDepth, clamp(uv + off, vec2(0.002), vec2(0.998))).r);
          float diff = zCenter - zSample;
          if (diff > 0.06 && diff < 1.35) {
            occ += smoothstep(1.35, 0.08, diff);
          }
        }
        float aoFactor = 1.0 - (occ / 8.0) * 0.34 * smoothstep(42.0, 16.0, zCenter);
        col *= aoFactor;
      }
    }

    // Dual-Pass Velvet HDR Cinema Bloom
    vec3 bloom = texture(uBloom, uv).rgb;
    col += bloom * 0.42;

    // ============== #10 DRAMATIC 48-TAP VOLUMETRIC CREPUSCULAR GOD RAYS ==============
    if (uSunVisible > 0.01 && uRaining < 0.85) {
      vec2 stepUv = (uSunScreen - uv) * (1.0 / 48.0);
      vec2 sampleUv = uv + stepUv * ign;
      float decay = 1.0;
      float shafts = 0.0;
      for (int i = 0; i < 48; i++) {
        if (sampleUv.x > 0.0 && sampleUv.x < 1.0 && sampleUv.y > 0.0 && sampleUv.y < 1.0) {
          float skyMask = step(0.9975, texture(uOpaqueDepth, sampleUv).r);
          shafts += skyMask * decay;
        }
        sampleUv += stepUv;
        decay *= 0.958;
      }
      shafts /= 48.0;
      vec2 dSun = (uv - uSunScreen) * vec2(1.35, 1.0);
      float radialFalloff = exp(-length(dSun) * 1.12);
      float rainAtten = 1.0 - uRaining * 0.65;
      col += uSunColor * shafts * radialFalloff * uSunVisible * (1.15 + uDaylight * 0.55) * rainAtten;
    }

    // ============== #12 TRUE HDR ACES FILMIC + CINEMA COLOR GRADING ==============
    col *= mix(0.95, 1.02, uDaylight);
    col = aces(col);

    // Rich photographic saturation & subtle S-curve film punch
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float sat = mix(1.16, 1.05, uRaining);
    col = mix(vec3(luma), col, sat);
    col = mix(col, col * col * (3.0 - 2.0 * col), 0.16);

    // Kodak Warm Golden Highlights / Deep Cool Teal-Indigo Shadows
    vec3 coolShadow = mix(vec3(-0.012, 0.005, 0.024), vec3(-0.008, 0.008, 0.032), uWetness);
    vec3 warmHigh = mix(vec3(0.022, 0.009, -0.010), vec3(0.004, 0.008, 0.014), uRaining);
    col += mix(coolShadow, warmHigh, smoothstep(0.15, 0.78, luma));

    // Crisp cinema lens vignette
    vec2 vc = vUv * 2.0 - 1.0;
    col *= clamp(1.0 - dot(vc, vc) * 0.13, 0.76, 1.0);

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }`;

  const CUBE_FACES = [
    { n: [0, 1, 0], shade: 1.0, v: [[0,1,0],[0,1,1],[1,1,1],[1,1,0]] },
    { n: [0,-1, 0], shade: 0.55, v: [[0,0,1],[0,0,0],[1,0,0],[1,0,1]] },
    { n: [1, 0, 0], shade: 0.82, v: [[1,1,1],[1,0,1],[1,0,0],[1,1,0]] },
    { n: [-1,0, 0], shade: 0.78, v: [[0,1,0],[0,0,0],[0,0,1],[0,1,1]] },
    { n: [0, 0, 1], shade: 0.88, v: [[0,1,1],[0,0,1],[1,0,1],[1,1,1]] },
    { n: [0, 0,-1], shade: 0.72, v: [[1,1,0],[1,0,0],[0,0,0],[0,1,0]] }
  ];

  class VoxelRenderer {
    constructor(canvas, atlasCanvas) {
      this.canvas = canvas;
      this.atlasCanvas = atlasCanvas;
      const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL2.');
      this.gl = gl;

      this.shaderPreset = 'ultra';
      this.motionBlurEnabled = true;
      this.shadowSize = 2048;
      // Enable TRUE 16-bit Floating-Point HDR Framebuffers when supported by GPU!
      this.hasHdrFbo = !!(gl.getExtension('EXT_color_buffer_float') && gl.getExtension('OES_texture_float_linear'));

      this.shadowProg = this._createProgram(SHADOW_VS, SHADOW_FS);
      this.chunkProg = this._createProgram(CHUNK_VS, CHUNK_FS);
      this.colorProg = this._createProgram(COLOR_VS, COLOR_FS);
      this.skyProg = this._createProgram(SKY_VS, SKY_FS);
      this.bloomExtractProg = this._createProgram(FULL_VS, BLOOM_EXTRACT_FS);
      this.blurProg = this._createProgram(FULL_VS, BLUR_FS);
      this.compositeProg = this._createProgram(FULL_VS, COMPOSITE_FS);

      this.atlasTex = this._createAtlasTexture(atlasCanvas);
      this.normalTex = this._createAtlasTexture(atlasCanvas.normalCanvas || atlasCanvas);
      this.pbrTex = this._createAtlasTexture(atlasCanvas.pbrCanvas || atlasCanvas);
      this.emptyVao = gl.createVertexArray();

      this.dynVao = gl.createVertexArray();
      this.dynVbo = gl.createBuffer();
      gl.bindVertexArray(this.dynVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);

      this.texVao = gl.createVertexArray();
      this.texVbo = gl.createBuffer();
      gl.bindVertexArray(this.texVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.texVbo);
      this._setupChunkAttribs();
      gl.bindVertexArray(null);

      // Framebuffers
      this.shadowFbo = null; this.shadowTex = null;
      this.sceneFbo = null; this.sceneTex = null; this.sceneDepthTex = null;
      this.opaqueDepthFbo = null; this.opaqueDepthTex = null;
      this.reflFbo = null; this.reflTex = null; this.reflDepth = null;
      this.reflW = 1; this.reflH = 1;
      this.bloomFboA = null; this.bloomTexA = null;
      this.bloomFboB = null; this.bloomTexB = null;
      this.bloomW = 1; this.bloomH = 1;

      this._initShadowFbo(this.shadowSize);

      this.projMat = Mat4.create();
      this.viewMat = Mat4.create();
      this.viewProj = Mat4.create();
      this.invViewProj = Mat4.create();
      this.prevViewProj = Mat4.create();
      this.hasPrevViewProj = false;
      this.reflViewMat = Mat4.create();
      this.reflViewProj = Mat4.create();
      this.lightProj = Mat4.create();
      this.lightView = Mat4.create();
      this.lightViewProj = Mat4.create();
      this.resize();
    }

    setShaderPreset(preset) {
      this.shaderPreset = preset || 'ultra';
      const targetShadow = preset === 'balanced' ? 1024 : 2048;
      if (preset !== 'classic' && this.shadowSize !== targetShadow) {
        this.shadowSize = targetShadow;
        this._initShadowFbo(this.shadowSize);
      }
    }

    _setupChunkAttribs() {
      const gl = this.gl;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 48, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 48, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 48, 20);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 48, 32);
    }

    _makeDepthTex(w, h) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, w, h, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    _initShadowFbo(size) {
      const gl = this.gl;
      if (this.shadowFbo) gl.deleteFramebuffer(this.shadowFbo);
      if (this.shadowTex) gl.deleteTexture(this.shadowTex);
      this.shadowTex = this._makeDepthTex(size, size);
      this.shadowFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    _initPostFbos(w, h) {
      const gl = this.gl;
      const delF = (f) => { if (f) gl.deleteFramebuffer(f); };
      const delT = (t) => { if (t) gl.deleteTexture(t); };
      const delR = (r) => { if (r) gl.deleteRenderbuffer(r); };
      delF(this.sceneFbo); delT(this.sceneTex); delT(this.sceneDepthTex);
      delF(this.opaqueDepthFbo); delT(this.opaqueDepthTex);
      delF(this.reflFbo); delT(this.reflTex); delR(this.reflDepth);
      delF(this.bloomFboA); delT(this.bloomTexA);
      delF(this.bloomFboB); delT(this.bloomTexB);

      const makeColorTex = (tw, th) => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (this.hasHdrFbo) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, tw, th, 0, gl.RGBA, gl.HALF_FLOAT, null);
        } else {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tex;
      };

      // Main Scene FBO
      this.sceneTex = makeColorTex(w, h);
      this.sceneDepthTex = this._makeDepthTex(w, h);
      this.sceneFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sceneDepthTex, 0);

      // Opaque Depth Blit Target (for Optical Water Depth, SSAO, God Rays & Motion Blur!)
      this.opaqueDepthTex = this._makeDepthTex(w, h);
      this.opaqueDepthFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.opaqueDepthFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.opaqueDepthTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);

      // #7 Half-Res Planar Mirror Reflection FBO!
      this.reflW = Math.max(1, (w >> 1));
      this.reflH = Math.max(1, (h >> 1));
      this.reflTex = makeColorTex(this.reflW, this.reflH);
      this.reflDepth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.reflDepth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, this.reflW, this.reflH);
      this.reflFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.reflFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.reflTex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.reflDepth);

      // Half-Res Bloom FBOs
      this.bloomW = Math.max(1, (w >> 1));
      this.bloomH = Math.max(1, (h >> 1));
      this.bloomTexA = makeColorTex(this.bloomW, this.bloomH);
      this.bloomFboA = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTexA, 0);

      this.bloomTexB = makeColorTex(this.bloomW, this.bloomH);
      this.bloomFboB = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bloomTexB, 0);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    _compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error('Shader error: ' + gl.getShaderInfoLog(sh));
      }
      return sh;
    }

    _createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const p = gl.createProgram();
      gl.attachShader(p, this._compile(gl.VERTEX_SHADER, vsSrc));
      gl.attachShader(p, this._compile(gl.FRAGMENT_SHADER, fsSrc));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error('Program link error: ' + gl.getProgramInfoLog(p));
      }
      return p;
    }

    _createAtlasTexture(canvas) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      // Bounded 3-level mipmaps (64->32->16->8px) eliminate distant pixel shimmer with zero cross-tile bleeding!
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h || !this.sceneFbo) {
        this.canvas.width = w;
        this.canvas.height = h;
        this._initPostFbos(w, h);
      }
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    uploadChunkMesh(chunk, world) {
      const gl = this.gl;
      const geom = world.buildChunkGeometry(chunk);

      const uploadPart = (oldMesh, data) => {
        if (oldMesh) {
          gl.deleteBuffer(oldMesh.vbo);
          gl.deleteVertexArray(oldMesh.vao);
        }
        if (data.length === 0) return null;
        const vao = gl.createVertexArray();
        const vbo = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        this._setupChunkAttribs();
        gl.bindVertexArray(null);
        return { vao, vbo, count: data.length / 12 };
      };

      chunk.opaqueMesh = uploadPart(chunk.opaqueMesh, geom.opaque);
      chunk.transMesh = uploadPart(chunk.transMesh, geom.trans);
      chunk.dirty = false;
    }

    disposeChunk(chunk) {
      const gl = this.gl;
      if (chunk.opaqueMesh) {
        gl.deleteBuffer(chunk.opaqueMesh.vbo);
        gl.deleteVertexArray(chunk.opaqueMesh.vao);
        chunk.opaqueMesh = null;
      }
      if (chunk.transMesh) {
        gl.deleteBuffer(chunk.transMesh.vbo);
        gl.deleteVertexArray(chunk.transMesh.vao);
        chunk.transMesh = null;
      }
    }

    getSkyColors(dayTime, raining = 0) {
      const sunAngle = dayTime * Math.PI * 2;
      const sunY = Math.sin(sunAngle);
      const daylight = Math.max(0, Math.min(1, (sunY + 0.16) / 0.48));
      const sunsetGlow = Math.max(0, 1 - Math.abs(sunY) * 4.0) * (1 - raining * 0.65);

      const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const nightZ = [0.015, 0.032, 0.10];
      const dayZ = [0.10, 0.42, 0.94];
      const nightH = [0.05, 0.09, 0.21];
      const dayH = [0.58, 0.82, 1.00];
      const sunsetH = [1.08, 0.46, 0.22];

      let zenith = lerp3(nightZ, dayZ, daylight);
      let horizon = lerp3(nightH, dayH, daylight);
      horizon = lerp3(horizon, sunsetH, sunsetGlow * 0.84);
      zenith = lerp3(zenith, [0.24, 0.20, 0.48], sunsetGlow * 0.50);

      if (raining > 0.01) {
        const stormZ = [0.18 * (0.2 + daylight * 0.8), 0.24 * (0.2 + daylight * 0.8), 0.34 * (0.2 + daylight * 0.8)];
        const stormH = [0.36 * (0.2 + daylight * 0.8), 0.43 * (0.2 + daylight * 0.8), 0.52 * (0.2 + daylight * 0.8)];
        zenith = lerp3(zenith, stormZ, raining * 0.78);
        horizon = lerp3(horizon, stormH, raining * 0.78);
      }

      const sunNoon = [1.10, 1.00, 0.86];
      const sunSunset = [1.38, 0.58, 0.26];
      const moonCol = [0.46, 0.64, 0.96];
      let sunColor = lerp3(moonCol, sunNoon, daylight);
      sunColor = lerp3(sunColor, sunSunset, sunsetGlow * 0.88);

      const sx = Math.cos(sunAngle) * 0.84;
      const sz = 0.40;
      const sl = Math.hypot(sx, sunY, sz) || 1;
      const sunNorm = [sx / sl, sunY / sl, sz / sl];
      const isSunUp = sunY >= 0;
      const lightDir = isSunUp ? sunNorm : [-sunNorm[0], -sunNorm[1], -sunNorm[2]];
      const elev = Math.abs(sunNorm[1]);
      const shadowStrength = Math.min(1, Math.max(0, (elev - 0.07) / 0.20)) * (isSunUp ? 0.94 : 0.46) * (1 - raining * 0.55);

      return {
        zenith,
        horizon,
        sunColor,
        daylight,
        nightFactor: Math.max(0, 1 - daylight * 1.35),
        sunDir: sunNorm,
        lightDir,
        shadowStrength
      };
    }

    _drawSky(fwd, right, up, fovRad, aspect, sky, time, shaderLevel, raining) {
      const gl = this.gl;
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.useProgram(this.skyProg);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uCamFwd'), fwd);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uCamRight'), right);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uCamUp'), up);
      gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uTanHalfFov'), Math.tan(fovRad * 0.5));
      gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uAspect'), aspect);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uZenith'), sky.zenith);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uHorizon'), sky.horizon);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uSunColor'), sky.sunColor);
      gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uSunDir'), sky.sunDir);
      gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uDaylight'), sky.daylight);
      gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uNightFactor'), sky.nightFactor);
      gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uTime'), time);
      gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uShaderLevel'), shaderLevel);
      gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uRaining'), raining);
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    _bindChunkUniforms(viewProj, camPos, sky, opts) {
      const gl = this.gl;
      gl.useProgram(this.chunkProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uAtlas'), 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uShadowMap'), 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.normalTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uNormalMap'), 2);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.pbrTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uPbrMap'), 3);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.opaqueDepthTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uOpaqueDepth'), 4);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.reflTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uReflTex'), 5);

      gl.uniformMatrix4fv(gl.getUniformLocation(this.chunkProg, 'uViewProj'), false, viewProj);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.chunkProg, 'uLightViewProj'), false, this.lightViewProj);
      gl.uniform2f(gl.getUniformLocation(this.chunkProg, 'uResolution'), opts.resW, opts.resH);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uNear'), opts.near);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uFar'), opts.far);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uCamPos'), camPos);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uSunDir'), sky.sunDir);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uLightDir'), sky.lightDir);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uSunColor'), sky.sunColor);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uZenith'), sky.zenith);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uHorizon'), sky.horizon);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uDaylight'), sky.daylight);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uShadowStrength'), sky.shadowStrength);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uShadowTexel'), 1.0 / this.shadowSize);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uFogStart'), opts.fogStart);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uFogEnd'), opts.fogEnd);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uAlphaCutoff'), opts.alphaCutoff);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uUnderwater'), opts.underwater ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uHeldLight'), opts.heldLight);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uTime'), opts.time);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uShaderLevel'), opts.shaderLevel);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uEnableShadows'), opts.enableShadows ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uClipPlaneY'), opts.clipPlaneY);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uHasPlanarRefl'), opts.hasPlanarRefl ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uWetness'), opts.wetness);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uRaining'), opts.raining);
    }

    render(state) {
      const gl = this.gl;
      const {
        world, camPos, yaw, pitch, fovDeg, time, dayTime, renderDist,
        targetHit, miningProgress, particles, entities, underwater,
        selectedBlock, handSwing, walkBob, showHand,
        weather = 'sunny', sprintFactor = 0
      } = state;

      let rebuilt = 0;
      for (const chunk of world.chunks.values()) {
        if (chunk.dirty && rebuilt < 3) {
          this.uploadChunkMesh(chunk, world);
          rebuilt++;
        }
      }

      const shaderLevel = this.shaderPreset === 'classic' ? 0.0 : (this.shaderPreset === 'balanced' ? 1.0 : 2.0);
      const enableShadows = this.shaderPreset !== 'classic';
      const heldLight = (selectedBlock === BLOCK.TORCH || selectedBlock === BLOCK.LANTERN || selectedBlock === BLOCK.GLOWSTONE) ? 1.0 : 0.0;
      const wetness = weather === 'rain' ? 1.0 : (weather === 'after_rain' ? 0.88 : 0.0);
      const raining = weather === 'rain' ? 1.0 : 0.0;

      const near = 0.08;
      const far = renderDist * 16 + 110;
      const aspect = this.canvas.width / Math.max(1, this.canvas.height);
      const fovRad = (fovDeg * Math.PI) / 180;
      Mat4.perspective(this.projMat, fovRad, aspect, near, far);

      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const fwd = [sy * cp, sp, -cy * cp];
      const right = [cy, 0, sy];
      const up = [-sy * sp, cp, cy * sp];
      const center = [camPos[0] + fwd[0], camPos[1] + fwd[1], camPos[2] + fwd[2]];
      Mat4.lookAt(this.viewMat, camPos, center, up);
      Mat4.multiply(this.viewProj, this.projMat, this.viewMat);
      Mat4.invert(this.invViewProj, this.viewProj);
      if (!this.hasPrevViewProj) {
        this.prevViewProj.set(this.viewProj);
        this.hasPrevViewProj = true;
      }

      const sky = this.getSkyColors(dayTime, raining);
      const fogStart = Math.max(36, (renderDist - 1.1) * 16) * (1 - raining * 0.28);
      const fogEnd = (renderDist * 16 + 22) * (1 - raining * 0.22);

      // =====================================================================
      // PASS 0: 2K REAL-TIME SUN/MOON SHADOW MAP
      // =====================================================================
      if (enableShadows && sky.shadowStrength > 0.02) {
        const box = 52;
        const snap = (box * 2) / this.shadowSize * 8;
        const scx = Math.round(camPos[0] / snap) * snap;
        const scy = Math.round(camPos[1] / snap) * snap;
        const scz = Math.round(camPos[2] / snap) * snap;
        const eyeL = [
          scx + sky.lightDir[0] * 65,
          scy + sky.lightDir[1] * 65,
          scz + sky.lightDir[2] * 65
        ];
        Mat4.ortho(this.lightProj, -box, box, -box, box, 5, 165);
        Mat4.lookAt(this.lightView, eyeL, [scx, scy, scz], [0, 1, 0]);
        Mat4.multiply(this.lightViewProj, this.lightProj, this.lightView);

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
        gl.viewport(0, 0, this.shadowSize, this.shadowSize);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.4, 2.2);

        gl.useProgram(this.shadowProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
        gl.uniform1i(gl.getUniformLocation(this.shadowProg, 'uAtlas'), 0);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.shadowProg, 'uLightViewProj'), false, this.lightViewProj);
        gl.uniform1f(gl.getUniformLocation(this.shadowProg, 'uTime'), time);
        gl.uniform1f(gl.getUniformLocation(this.shadowProg, 'uShaderLevel'), shaderLevel);

        const shadowMaxDistSq = (box + 22) * (box + 22);
        for (const chunk of world.chunks.values()) {
          if (!chunk.opaqueMesh) continue;
          const dx = chunk.cx * 16 + 8 - camPos[0];
          const dz = chunk.cz * 16 + 8 - camPos[2];
          if (dx * dx + dz * dz > shadowMaxDistSq) continue;
          gl.bindVertexArray(chunk.opaqueMesh.vao);
          gl.drawArrays(gl.TRIANGLES, 0, chunk.opaqueMesh.count);
        }
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }

      // =====================================================================
      // PASS 0.5: #7 TRUE PLANAR MIRROR REFLECTION FBO (Mirrors real 3D world!)
      // =====================================================================
      const doPlanarRefl = (shaderLevel > 0.5) && !underwater && (camPos[1] > WATER_PLANE_Y - 0.1);
      if (doPlanarRefl) {
        const reflCam = [camPos[0], 2 * WATER_PLANE_Y - camPos[1], camPos[2]];
        const reflFwd = [sy * cp, -sp, -cy * cp];
        const reflUp = [sy * sp, cp, -cy * sp];
        const reflCenter = [reflCam[0] + reflFwd[0], reflCam[1] + reflFwd[1], reflCam[2] + reflFwd[2]];
        Mat4.lookAt(this.reflViewMat, reflCam, reflCenter, reflUp);
        Mat4.multiply(this.reflViewProj, this.projMat, this.reflViewMat);

        gl.bindFramebuffer(gl.FRAMEBUFFER, this.reflFbo);
        gl.viewport(0, 0, this.reflW, this.reflH);
        gl.clear(gl.DEPTH_BUFFER_BIT);

        // Sky + Volumetric Clouds mirrored
        this._drawSky(reflFwd, right, reflUp, fovRad, aspect, sky, time, shaderLevel, raining);

        // Opaque Terrain above water plane clipped cleanly at WATER_PLANE_Y!
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        gl.disable(gl.BLEND);

        this._bindChunkUniforms(this.reflViewProj, reflCam, sky, {
          resW: this.reflW, resH: this.reflH, near, far, fogStart, fogEnd,
          alphaCutoff: 0.5, underwater: false, heldLight, time,
          shaderLevel: Math.min(shaderLevel, 1.0), enableShadows,
          clipPlaneY: WATER_PLANE_Y - 0.12, hasPlanarRefl: false, wetness, raining
        });

        for (const chunk of world.chunks.values()) {
          if (!chunk.opaqueMesh) continue;
          const dx = chunk.cx * 16 + 8 - camPos[0];
          const dz = chunk.cz * 16 + 8 - camPos[2];
          if (dx * dx + dz * dz > (fogEnd + 16) * (fogEnd + 16)) continue;
          gl.bindVertexArray(chunk.opaqueMesh.vao);
          gl.drawArrays(gl.TRIANGLES, 0, chunk.opaqueMesh.count);
        }

        // Mirror Mobs standing on the shore into the lake too!
        this._drawDynamicEntities(state, sky, heldLight, this.reflViewProj, reflCam, WATER_PLANE_Y - 0.12, true);
      }

      // =====================================================================
      // PASS 1: RENDER MAIN 3D SCENE INTO SCENE FBO
      // =====================================================================
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT);

      // 1A. HDRI Sky Dome + Volumetric Clouds
      this._drawSky(fwd, right, up, fovRad, aspect, sky, time, shaderLevel, raining);

      // 1B. Opaque PBR Terrain Chunks (with Normal Map, Wet Puddle Roughness, 16-tap Soft Shadows & SSS)
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.disable(gl.BLEND);

      this._bindChunkUniforms(this.viewProj, camPos, sky, {
        resW: this.canvas.width, resH: this.canvas.height, near, far, fogStart, fogEnd,
        alphaCutoff: 0.5, underwater, heldLight, time,
        shaderLevel, enableShadows, clipPlaneY: -9999.0, hasPlanarRefl: doPlanarRefl, wetness, raining
      });

      for (const chunk of world.chunks.values()) {
        if (!chunk.opaqueMesh) continue;
        const dx = chunk.cx * 16 + 8 - camPos[0];
        const dz = chunk.cz * 16 + 8 - camPos[2];
        if (dx * dx + dz * dz > (fogEnd + 24) * (fogEnd + 24)) continue;
        gl.bindVertexArray(chunk.opaqueMesh.vao);
        gl.drawArrays(gl.TRIANGLES, 0, chunk.opaqueMesh.count);
      }

      // 1C. Mobs, 3D Loot Drops, Rain Streaks, Water Spray, Fireflies & Particles
      this._drawDynamicEntities(state, sky, heldLight, this.viewProj, camPos, -9999.0, false);

      // Blit Opaque Depth -> opaqueDepthTex (for Optical Water Depth, SSAO, God Rays & Motion Blur!)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.sceneFbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.opaqueDepthFbo);
      gl.blitFramebuffer(
        0, 0, this.canvas.width, this.canvas.height,
        0, 0, this.canvas.width, this.canvas.height,
        gl.DEPTH_BUFFER_BIT, gl.NEAREST
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);

      // 1D. Translucent Planar-Mirror Optical Water, Glass & Ice Pass
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);

      gl.useProgram(this.chunkProg);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.opaqueDepthTex);
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.reflTex);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uAlphaCutoff'), 0.0);
      for (const chunk of world.chunks.values()) {
        if (!chunk.transMesh) continue;
        const dx = chunk.cx * 16 + 8 - camPos[0];
        const dz = chunk.cz * 16 + 8 - camPos[2];
        if (dx * dx + dz * dz > (fogEnd + 24) * (fogEnd + 24)) continue;
        gl.bindVertexArray(chunk.transMesh.vao);
        gl.drawArrays(gl.TRIANGLES, 0, chunk.transMesh.count);
      }
      gl.depthMask(true);

      // 1E. Block Wireframe & Mining Crack Overlay
      if (targetHit) {
        this._drawBlockWireframe(targetHit.x, targetHit.y, targetHit.z);
        if (miningProgress > 0.02) {
          this._drawMiningCrack(targetHit.x, targetHit.y, targetHit.z, miningProgress);
        }
      }

      // 1F. First-Person 3D Extruded Held Item / Torch / Hand
      if (showHand) {
        this._drawHeldItem(selectedBlock, handSwing, walkBob, aspect, sky, time);
      }

      // =====================================================================
      // PASS 2 & 3: HALF-RES DUAL-PASS BLOOM
      // =====================================================================
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(this.emptyVao);

      if (shaderLevel > 0.5) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
        gl.viewport(0, 0, this.bloomW, this.bloomH);
        gl.useProgram(this.bloomExtractProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
        gl.uniform1i(gl.getUniformLocation(this.bloomExtractProg, 'uScene'), 0);
        gl.uniform1f(gl.getUniformLocation(this.bloomExtractProg, 'uIsHdr'), this.hasHdrFbo ? 1.0 : 0.0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        for (let pass = 0; pass < 2; pass++) {
          const radius = pass === 0 ? 1.5 : 2.8;
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboB);
          gl.useProgram(this.blurProg);
          gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
          gl.uniform1i(gl.getUniformLocation(this.blurProg, 'uTex'), 0);
          gl.uniform2f(gl.getUniformLocation(this.blurProg, 'uDir'), radius / this.bloomW, 0.0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);

          gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomFboA);
          gl.bindTexture(gl.TEXTURE_2D, this.bloomTexB);
          gl.uniform2f(gl.getUniformLocation(this.blurProg, 'uDir'), 0.0, radius / this.bloomH);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }

      // =====================================================================
      // PASS 4: COMPOSITE (SSAO + 36-TAP GOD RAYS + MOTION BLUR + BLOOM + COLOR GRADE)
      // =====================================================================
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.compositeProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'uScene'), 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
      gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'uBloom'), 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.opaqueDepthTex);
      gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'uOpaqueDepth'), 2);

      gl.uniformMatrix4fv(gl.getUniformLocation(this.compositeProg, 'uInvViewProj'), false, this.invViewProj);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.compositeProg, 'uPrevViewProj'), false, this.prevViewProj);
      gl.uniform2f(gl.getUniformLocation(this.compositeProg, 'uResolution'), this.canvas.width, this.canvas.height);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uNear'), near);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uFar'), far);

      const sunWorld = [camPos[0] + sky.sunDir[0] * 100, camPos[1] + sky.sunDir[1] * 100, camPos[2] + sky.sunDir[2] * 100];
      const sunProj = Mat4.projectPoint(this.viewProj, sunWorld[0], sunWorld[1], sunWorld[2]);
      const lookSun = Math.max(0, fwd[0] * sky.sunDir[0] + fwd[1] * sky.sunDir[1] + fwd[2] * sky.sunDir[2]);
      const sunVis = (sunProj && sky.sunDir[1] > -0.08) ? Math.pow(lookSun, 1.55) : 0.0;
      const sunScrX = sunProj ? (sunProj[0] * 0.5 + 0.5) : 0.5;
      const sunScrY = sunProj ? (sunProj[1] * 0.5 + 0.5) : 0.5;

      gl.uniform2f(gl.getUniformLocation(this.compositeProg, 'uSunScreen'), sunScrX, sunScrY);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uSunVisible'), sunVis);
      gl.uniform3fv(gl.getUniformLocation(this.compositeProg, 'uSunColor'), sky.sunColor);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uDaylight'), sky.daylight);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uUnderwater'), underwater ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uTime'), time);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uShaderLevel'), shaderLevel);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uMotionBlur'), this.motionBlurEnabled ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uSprintFactor'), sprintFactor);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uWetness'), wetness);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uRaining'), raining);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Save current viewProj for next frame's depth-reprojection motion blur!
      this.prevViewProj.set(this.viewProj);
      gl.bindVertexArray(null);
    }

    _drawDynamicEntities(state, sky, heldLight, viewProj, camPos, clipPlaneY, mobsOnly) {
      const gl = this.gl;
      const { time, renderDist, particles, entities } = state;
      const fogStart = Math.max(36, (renderDist - 1.1) * 16);
      const fogEnd = renderDist * 16 + 24;
      const dynVerts = [];

      const pushBox = (x, y, z, sx, sy, sz, r, g, b, a, rotY = 0) => {
        const cosR = rotY ? Math.cos(rotY) : 1;
        const sinR = rotY ? Math.sin(rotY) : 0;
        for (let f = 0; f < 6; f++) {
          const face = CUBE_FACES[f];
          const sh = face.shade;
          const cr = r * sh, cg = g * sh, cb = b * sh;
          const pts = [];
          for (let i = 0; i < 4; i++) {
            const lx = (face.v[i][0] - 0.5) * sx;
            const ly = face.v[i][1] * sy;
            const lz = (face.v[i][2] - 0.5) * sz;
            const rx = lx * cosR + lz * sinR;
            const rz = -lx * sinR + lz * cosR;
            pts.push([x + rx, y + ly, z + rz]);
          }
          for (const k of [0, 1, 2, 0, 2, 3]) {
            const p = pts[k];
            dynVerts.push(p[0], p[1], p[2], cr, cg, cb, a);
          }
        }
      };

      const mobLight = 0.26 + sky.daylight * 0.78;
      const mlR = mobLight * (0.86 + sky.sunColor[0] * 0.18);
      const mlG = mobLight * (0.86 + sky.sunColor[1] * 0.16);
      const mlB = mobLight * (0.90 + sky.sunColor[2] * 0.14);

      for (const m of entities.mobs) {
        if (mobsOnly && m.y < WATER_PLANE_Y - 0.5) continue;
        const distCam = Math.hypot(m.x - state.camPos[0], m.y - state.camPos[1], m.z - state.camPos[2]);
        const hTorch = heldLight * Math.pow(Math.max(0, 1 - distCam / 12), 1.8);
        const tr = mlR + hTorch * 0.9, tg = mlG + hTorch * 0.52, tb = mlB + hTorch * 0.22;
        const tint = (r, g, b) => [r * tr, g * tg, b * tb];
        const white = tint(0.97, 0.97, 0.97);
        const dark = tint(0.08, 0.08, 0.10);

        const hurt = m.hurtTimer > 0;
        const swing = Math.sin(m.walkPhase) * 0.14;
        const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
        const rx = Math.cos(m.yaw), rz = -Math.sin(m.yaw);
        const part = (lx, ly, lz, sx, sy, sz, col) => {
          pushBox(
            m.x + rx * lx + fx * lz,
            m.y + ly,
            m.z + rz * lx + fz * lz,
            sx, sy, sz, col[0], col[1], col[2], 1, m.yaw
          );
        };

        if (m.type === 'sheep') {
          const wool = hurt ? [1.15, 0.30, 0.30] : tint(0.95, 0.94, 0.89);
          const skin = hurt ? [1.15, 0.30, 0.30] : tint(0.86, 0.72, 0.62);
          const nose = hurt ? [1.15, 0.30, 0.30] : tint(0.90, 0.56, 0.58);
          for (const [lx, lz, s] of [[-0.22, 0.28, swing], [0.22, 0.28, -swing], [-0.22, -0.28, -swing], [0.22, -0.28, swing]]) {
            part(lx, 0, lz + s, 0.18, 0.45, 0.18, skin);
          }
          if (m.sheared) part(0, 0.44, 0, 0.58, 0.46, 0.86, skin);
          else part(0, 0.42, 0, 0.74, 0.56, 0.98, wool);
          part(0, 0.65, 0.55, 0.44, 0.42, 0.46, skin);
          if (!m.sheared) part(0, 0.97, 0.53, 0.48, 0.13, 0.48, wool);
          part(-0.24, 0.87, 0.52, 0.08, 0.11, 0.12, skin);
          part(0.24, 0.87, 0.52, 0.08, 0.11, 0.12, skin);
          part(-0.12, 0.82, 0.785, 0.11, 0.08, 0.03, white);
          part(0.12, 0.82, 0.785, 0.11, 0.08, 0.03, white);
          part(-0.14, 0.825, 0.798, 0.055, 0.065, 0.03, dark);
          part(0.14, 0.825, 0.798, 0.055, 0.065, 0.03, dark);
          part(0, 0.71, 0.79, 0.16, 0.08, 0.04, nose);
          part(0, 0.67, 0.792, 0.09, 0.03, 0.03, tint(0.46, 0.28, 0.28));
        } else if (m.type === 'pig') {
          const pink = hurt ? [1.15, 0.28, 0.28] : tint(0.96, 0.64, 0.68);
          const snout = hurt ? [1.15, 0.30, 0.30] : tint(0.90, 0.54, 0.60);
          const nostril = hurt ? [0.8, 0.2, 0.2] : tint(0.40, 0.16, 0.20);
          for (const [lx, lz, s] of [[-0.22, 0.26, swing], [0.22, 0.26, -swing], [-0.22, -0.26, -swing], [0.22, -0.26, swing]]) {
            part(lx, 0, lz + s, 0.18, 0.35, 0.18, pink);
          }
          part(0, 0.32, 0, 0.66, 0.48, 0.90, pink);
          part(0, 0.50, 0.50, 0.44, 0.42, 0.44, pink);
          part(-0.24, 0.78, 0.48, 0.08, 0.12, 0.13, snout);
          part(0.24, 0.78, 0.48, 0.08, 0.12, 0.13, snout);
          part(-0.13, 0.70, 0.725, 0.11, 0.08, 0.03, white);
          part(0.13, 0.70, 0.725, 0.11, 0.08, 0.03, white);
          part(-0.155, 0.705, 0.738, 0.055, 0.07, 0.03, dark);
          part(0.155, 0.705, 0.738, 0.055, 0.07, 0.03, dark);
          part(0, 0.55, 0.755, 0.22, 0.15, 0.10, snout);
          part(-0.055, 0.60, 0.81, 0.045, 0.055, 0.03, nostril);
          part(0.055, 0.60, 0.81, 0.045, 0.055, 0.03, nostril);
        } else if (m.type === 'cow') {
          const hide = hurt ? [1.15, 0.28, 0.28] : tint(0.32, 0.24, 0.18);
          const patch = hurt ? [1.15, 0.45, 0.45] : tint(0.92, 0.91, 0.88);
          const muzzle = hurt ? [1.15, 0.35, 0.35] : tint(0.76, 0.68, 0.66);
          const horn = tint(0.76, 0.74, 0.68);
          for (const [lx, lz, s] of [[-0.24, 0.34, swing], [0.24, 0.34, -swing], [-0.24, -0.34, -swing], [0.24, -0.34, swing]]) {
            part(lx, 0, lz + s, 0.20, 0.54, 0.20, hide);
          }
          part(0, 0.52, 0, 0.76, 0.60, 1.12, hide);
          part(0.14, 0.70, 0.16, 0.54, 0.34, 0.42, patch);
          part(-0.18, 0.58, -0.22, 0.44, 0.36, 0.40, patch);
          part(0, 0.78, 0.66, 0.48, 0.46, 0.44, hide);
          part(0, 0.98, 0.885, 0.16, 0.18, 0.03, patch);
          part(-0.24, 1.16, 0.62, 0.07, 0.16, 0.07, horn);
          part(0.24, 1.16, 0.62, 0.07, 0.16, 0.07, horn);
          part(-0.28, 1.02, 0.60, 0.10, 0.10, 0.10, hide);
          part(0.28, 1.02, 0.60, 0.10, 0.10, 0.10, hide);
          part(-0.14, 0.98, 0.886, 0.11, 0.08, 0.03, white);
          part(0.14, 0.98, 0.886, 0.11, 0.08, 0.03, white);
          part(-0.16, 0.985, 0.898, 0.055, 0.07, 0.03, dark);
          part(0.16, 0.985, 0.898, 0.055, 0.07, 0.03, dark);
          part(0, 0.79, 0.90, 0.36, 0.17, 0.08, muzzle);
          part(-0.09, 0.85, 0.945, 0.055, 0.055, 0.03, dark);
          part(0.09, 0.85, 0.945, 0.055, 0.055, 0.03, dark);
        } else if (m.type === 'zombie') {
          const skin = hurt ? [1.15, 0.3, 0.3] : tint(0.34, 0.62, 0.32);
          const hair = hurt ? [0.85, 0.22, 0.22] : tint(0.16, 0.34, 0.15);
          const shirt = hurt ? [1.15, 0.3, 0.3] : tint(0.18, 0.52, 0.64);
          const pants = hurt ? [1.15, 0.3, 0.3] : tint(0.22, 0.25, 0.52);
          const zEye = sky.nightFactor > 0.4 ? [0.45, 0.95, 0.35] : [0.05, 0.09, 0.05];
          const zMouth = tint(0.13, 0.25, 0.13);
          part(-0.14, 0, swing, 0.24, 0.68, 0.24, pants);
          part(0.14, 0, -swing, 0.24, 0.68, 0.24, pants);
          part(0, 0.68, 0, 0.52, 0.68, 0.28, shirt);
          part(-0.36, 1.06, 0.28, 0.20, 0.20, 0.62, skin);
          part(0.36, 1.06, 0.28, 0.20, 0.20, 0.62, skin);
          part(0, 1.36, 0, 0.46, 0.46, 0.46, skin);
          part(0, 1.73, -0.01, 0.48, 0.11, 0.48, hair);
          part(0, 1.64, 0.235, 0.34, 0.04, 0.03, hair);
          part(-0.11, 1.56, 0.236, 0.11, 0.075, 0.03, zEye);
          part(0.11, 1.56, 0.236, 0.11, 0.075, 0.03, zEye);
          part(0, 1.50, 0.236, 0.07, 0.06, 0.03, tint(0.24, 0.46, 0.22));
          part(0, 1.41, 0.236, 0.20, 0.055, 0.03, zMouth);
        }

        if (!mobsOnly && m.hp < m.maxHp) {
          const barY = m.y + m.height + 0.22;
          const pct = Math.max(0, m.hp / m.maxHp);
          pushBox(m.x, barY, m.z, 0.66, 0.09, 0.06, 0.10, 0.10, 0.12, 0.92, m.yaw);
          const wFill = Math.max(0.04, 0.62 * pct);
          const off = (wFill - 0.62) * 0.5;
          pushBox(m.x + rx * off, barY + 0.015, m.z + rz * off, wFill, 0.06, 0.08, 1.02, 0.22, 0.22, 1, m.yaw);
        }
      }

      if (!mobsOnly) {
        for (const d of entities.drops) {
          const bob = Math.sin(time * 3.6 + d.x + d.z) * 0.08;
          const spin = time * 2.4 + d.age;
          const iy = d.y + 0.24 + bob;
          const lit = 0.56 + sky.daylight * 0.50;
          const pixels = getItemSpritePixels(d.id, this.atlasCanvas);
          if (pixels && pixels.length > 0) {
            const cosR = Math.cos(spin), sinR = Math.sin(spin);
            const xformDrop = (lx, ly, lz) => [
              d.x + lx * cosR + lz * sinR,
              iy + ly,
              d.z - lx * sinR + lz * cosR
            ];
            this._emitExtrudedSprite(dynVerts, pixels, xformDrop, lit, 0.025, 0.032, false);
          } else if (d.id === BLOCK.WOOL_WHITE) {
            pushBox(d.x, d.y + 0.12 + bob, d.z, 0.28, 0.28, 0.28, 0.96 * lit, 0.96 * lit, 0.93 * lit, 1, spin);
          } else {
            pushBox(d.x, d.y + 0.12 + bob, d.z, 0.26, 0.26, 0.26, 0.88 * lit, 0.82 * lit, 0.62 * lit, 1, spin);
          }
        }

        for (const t of entities.primedTNTs) {
          const flash = ((t.fuse * 10) | 0) % 2 === 0;
          const sc = 1 + (2.4 - t.fuse) * 0.08;
          pushBox(t.x, t.y - 0.5, t.z, sc, sc, sc, flash ? 1.35 : 0.92, flash ? 1.35 : 0.22, flash ? 1.35 : 0.16, 1);
        }

        // #9 Particles: Rain Streaks, Water Spray, Fireflies, Pollen & Debris!
        for (const p of particles.list) {
          const fade = Math.min(1, p.life / 0.30);
          const s = p.size * (p.isRain ? 1.0 : fade);
          const alpha = p.alpha !== undefined ? p.alpha * fade : 1.0;
          if (p.isRain) {
            pushBox(p.x, p.y, p.z, s * 0.8, p.stretchY || 0.55, s * 0.8, p.r * (0.4 + sky.daylight * 0.65), p.g * (0.4 + sky.daylight * 0.65), p.b * (0.45 + sky.daylight * 0.6), alpha);
          } else if (p.emissive) {
            const pulse = 0.78 + 0.30 * Math.sin(time * 6.0 + (p.floatPhase || 0));
            pushBox(p.x, p.y - s * 0.5, p.z, s, s, s, p.r * pulse, p.g * pulse, p.b * pulse, 0.95);
          } else {
            pushBox(p.x, p.y - s * 0.5, p.z, s, s, s, p.r * mlR, p.g * mlG, p.b * mlB, alpha);
          }
        }
      }

      if (dynVerts.length > 0) {
        gl.useProgram(this.colorProg);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.colorProg, 'uViewProj'), false, viewProj);
        gl.uniform3fv(gl.getUniformLocation(this.colorProg, 'uCamPos'), camPos);
        gl.uniform3fv(gl.getUniformLocation(this.colorProg, 'uFogColor'), sky.horizon);
        gl.uniform3fv(gl.getUniformLocation(this.colorProg, 'uSunDir'), sky.sunDir);
        gl.uniform3fv(gl.getUniformLocation(this.colorProg, 'uSunColor'), sky.sunColor);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uDaylight'), sky.daylight);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uFogStart'), fogStart);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uFogEnd'), fogEnd);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uUseFog'), 1.0);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uClipPlaneY'), clipPlaneY);
        gl.bindVertexArray(this.dynVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dynVerts), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, dynVerts.length / 7);
      }
    }

    _drawBlockWireframe(bx, by, bz) {
      const gl = this.gl;
      const e = 0.004;
      const x0 = bx - e, y0 = by - e, z0 = bz - e;
      const x1 = bx + 1 + e, y1 = by + 1 + e, z1 = bz + 1 + e;
      const c = [0.05, 0.05, 0.07, 0.85];
      const edges = [
        [x0,y0,z0],[x1,y0,z0], [x1,y0,z0],[x1,y0,z1], [x1,y0,z1],[x0,y0,z1], [x0,y0,z1],[x0,y0,z0],
        [x0,y1,z0],[x1,y1,z0], [x1,y1,z0],[x1,y1,z1], [x1,y1,z1],[x0,y1,z1], [x0,y1,z1],[x0,y1,z0],
        [x0,y0,z0],[x0,y1,z0], [x1,y0,z0],[x1,y1,z0], [x1,y0,z1],[x1,y1,z1], [x0,y0,z1],[x0,y1,z1]
      ];
      const data = new Float32Array(edges.length * 7);
      for (let i = 0; i < edges.length; i++) {
        const o = i * 7;
        data[o] = edges[i][0]; data[o + 1] = edges[i][1]; data[o + 2] = edges[i][2];
        data[o + 3] = c[0]; data[o + 4] = c[1]; data[o + 5] = c[2]; data[o + 6] = c[3];
      }
      gl.useProgram(this.colorProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.colorProg, 'uViewProj'), false, this.viewProj);
      gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uUseFog'), 0.0);
      gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uClipPlaneY'), -9999.0);
      gl.bindVertexArray(this.dynVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.LINES, 0, edges.length);
    }

    _drawMiningCrack(bx, by, bz, progress) {
      const gl = this.gl;
      const stage = Math.min(7, Math.floor(progress * 8));
      const tIdx = TEX.CRACK_0 + stage;
      const du = 1 / ATLAS_COLS, dv = 1 / ATLAS_ROWS;
      const u0 = (tIdx % ATLAS_COLS) * du + 0.001;
      const v0 = ((tIdx / ATLAS_COLS) | 0) * dv + 0.001;
      const u1 = u0 + du - 0.002;
      const v1 = v0 + dv - 0.002;
      const uv = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]];
      const pad = 0.006;
      const verts = [];
      for (let f = 0; f < 6; f++) {
        const face = CUBE_FACES[f];
        const pts = face.v.map((p, i) => [
          bx + (p[0] ? 1 + pad : -pad),
          by + (p[1] ? 1 + pad : -pad),
          bz + (p[2] ? 1 + pad : -pad),
          uv[i][0], uv[i][1]
        ]);
        for (const k of [0, 1, 2, 0, 2, 3]) {
          verts.push(pts[k][0], pts[k][1], pts[k][2], pts[k][3], pts[k][4], face.n[0], face.n[1], face.n[2], 1.0, 0.0, 1.0, 0.0);
        }
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(this.chunkProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.chunkProg, 'uViewProj'), false, this.viewProj);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uAlphaCutoff'), 0.05);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uEnableShadows'), 0.0);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uClipPlaneY'), -9999.0);
      gl.bindVertexArray(this.texVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.texVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, verts.length / 12);
      gl.depthMask(true);
    }

    _emitExtrudedSprite(verts, pixels, xform, dl, scale = 0.036, thick = 0.038, flipX = false) {
      const occ = new Uint8Array(256);
      for (let i = 0; i < pixels.length; i++) occ[pixels[i].y * 16 + pixels[i].x] = 1;
      const hz = thick * 0.5;
      const pushQuad = (p0, p1, p2, p3, r, g, b, sh) => {
        const cr = r * sh * dl, cg = g * sh * dl, cb = b * sh * dl;
        const t0 = xform(p0[0], p0[1], p0[2]);
        const t1 = xform(p1[0], p1[1], p1[2]);
        const t2 = xform(p2[0], p2[1], p2[2]);
        const t3 = xform(p3[0], p3[1], p3[2]);
        verts.push(
          t0[0], t0[1], t0[2], cr, cg, cb, 1,
          t1[0], t1[1], t1[2], cr, cg, cb, 1,
          t2[0], t2[1], t2[2], cr, cg, cb, 1,
          t0[0], t0[1], t0[2], cr, cg, cb, 1,
          t2[0], t2[1], t2[2], cr, cg, cb, 1,
          t3[0], t3[1], t3[2], cr, cg, cb, 1
        );
      };

      for (let i = 0; i < pixels.length; i++) {
        const p = pixels[i];
        const px = p.x, py = p.y;
        const gx = flipX ? (15 - px) : px;
        const x0 = (gx - 8) * scale;
        const x1 = x0 + scale;
        const y1 = (8 - py) * scale;
        const y0 = y1 - scale;

        pushQuad([x0, y1, hz], [x0, y0, hz], [x1, y0, hz], [x1, y1, hz], p.r, p.g, p.b, 1.0);
        pushQuad([x1, y1, -hz], [x1, y0, -hz], [x0, y0, -hz], [x0, y1, -hz], p.r, p.g, p.b, 0.86);

        const hasRight = flipX ? (px > 0 && occ[py * 16 + px - 1]) : (px < 15 && occ[py * 16 + px + 1]);
        const hasLeft = flipX ? (px < 15 && occ[py * 16 + px + 1]) : (px > 0 && occ[py * 16 + px - 1]);
        const hasTop = py > 0 && occ[(py - 1) * 16 + px];
        const hasBot = py < 15 && occ[(py + 1) * 16 + px];

        if (!hasRight) pushQuad([x1, y1, hz], [x1, y0, hz], [x1, y0, -hz], [x1, y1, -hz], p.r, p.g, p.b, 0.78);
        if (!hasLeft)  pushQuad([x0, y1, -hz], [x0, y0, -hz], [x0, y0, hz], [x0, y1, hz], p.r, p.g, p.b, 0.72);
        if (!hasTop)   pushQuad([x0, y1, -hz], [x0, y1, hz], [x1, y1, hz], [x1, y1, -hz], p.r, p.g, p.b, 1.06);
        if (!hasBot)   pushQuad([x0, y0, hz], [x0, y0, -hz], [x1, y0, -hz], [x1, y0, hz], p.r, p.g, p.b, 0.56);
      }
    }

    _drawHeldItem(blockId, swing, bob, aspect, sky, time) {
      const gl = this.gl;
      const def = BLOCK_DEF[blockId];
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);

      const handProj = Mat4.create();
      Mat4.perspective(handProj, (60 * Math.PI) / 180, aspect, 0.05, 10);

      const swingSin = Math.sin(swing * Math.PI);
      const bobX = Math.cos(bob) * 0.022;
      const bobY = Math.abs(Math.sin(bob)) * 0.026;

      const makeXform = (ox, oy, oz, rx, ry, rz) => {
        const cx = Math.cos(rx), sx = Math.sin(rx);
        const cy = Math.cos(ry), sy = Math.sin(ry);
        const cz = Math.cos(rz), sz = Math.sin(rz);
        return (lx, ly, lz) => {
          const x0 = lx * cz - ly * sz;
          const y0 = lx * sz + ly * cz;
          const y1 = y0 * cx - lz * sx;
          const z1 = y0 * sx + lz * cx;
          const x2 = x0 * cy + z1 * sy;
          const z2 = -x0 * sy + z1 * cy;
          return [x2 + ox, y1 + oy, z2 + oz];
        };
      };

      if (def && !def.isItem && !def.cross && blockId !== BLOCK.AIR) {
        const xform = makeXform(
          0.56 + bobX - swingSin * 0.22,
          -0.44 - bobY + swingSin * 0.12,
          -0.96 - swingSin * 0.18,
          0.16 - swingSin * 0.78,
          -0.68 + swingSin * 0.55,
          0.0
        );
        const du = 1 / ATLAS_COLS, dv = 1 / ATLAS_ROWS;
        const verts = [];
        const s = 0.34;
        const slotMap = [0, 1, 2, 2, 2, 2];
        for (let f = 0; f < 6; f++) {
          const face = CUBE_FACES[f];
          const tIdx = def.faces[slotMap[f]];
          const u0 = (tIdx % ATLAS_COLS) * du + 0.001;
          const v0 = ((tIdx / ATLAS_COLS) | 0) * dv + 0.001;
          const u1 = u0 + du - 0.002;
          const v1 = v0 + dv - 0.002;
          const uvs = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]];
          const pts = face.v.map((p, i) => {
            const tp = xform((p[0] - 0.5) * s, (p[1] - 0.5) * s, (p[2] - 0.5) * s);
            return [tp[0], tp[1], tp[2], uvs[i][0], uvs[i][1]];
          });
          for (const k of [0, 1, 2, 0, 2, 3]) {
            verts.push(pts[k][0], pts[k][1], pts[k][2], pts[k][3], pts[k][4], face.n[0], face.n[1], face.n[2], 1.0, def.light / 15, 1.0, 0.0);
          }
        }
        gl.useProgram(this.chunkProg);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.chunkProg, 'uViewProj'), false, handProj);
        gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uDaylight'), Math.max(0.45, sky.daylight));
        gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uFogStart'), 999);
        gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uFogEnd'), 1000);
        gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uAlphaCutoff'), 0.1);
        gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uUnderwater'), 0.0);
        gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uEnableShadows'), 0.0);
        gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uShaderLevel'), 0.0);
        gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uClipPlaneY'), -9999.0);
        gl.bindVertexArray(this.texVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.texVbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, verts.length / 12);
        return;
      }

      const verts = [];
      const dl = 0.36 + sky.daylight * 0.62;
      const sunTintR = dl * (0.76 + sky.sunColor[0] * 0.28);
      const sunTintG = dl * (0.76 + sky.sunColor[1] * 0.26);
      const sunTintB = dl * (0.82 + sky.sunColor[2] * 0.20);
      const addBox = (xf, cx, cy, cz, sx, sy, sz, r, g, b, emissive = false) => {
        for (let f = 0; f < 6; f++) {
          const face = CUBE_FACES[f];
          const sh = emissive ? (0.9 + face.shade * 0.15) : face.shade;
          const mr = emissive ? 1.0 : sunTintR, mg = emissive ? 1.0 : sunTintG, mb = emissive ? 1.0 : sunTintB;
          const pts = face.v.map(p => xf(cx + (p[0] - 0.5) * sx, cy + (p[1] - 0.5) * sy, cz + (p[2] - 0.5) * sz));
          for (const k of [0, 1, 2, 0, 2, 3]) {
            verts.push(pts[k][0], pts[k][1], pts[k][2], r * sh * mr, g * sh * mg, b * sh * mb, 1.0);
          }
        }
      };

      if (blockId === BLOCK.TORCH) {
        const xf = makeXform(
          0.52 + bobX - swingSin * 0.16,
          -0.38 - bobY + swingSin * 0.08,
          -0.88 - swingSin * 0.14,
          0.22 - swingSin * 0.65,
          -0.45 + swingSin * 0.35,
          0.10
        );
        const pw = 0.042;
        const woodPalette = [
          [0.44, 0.30, 0.16], [0.56, 0.39, 0.21], [0.49, 0.34, 0.18], [0.62, 0.44, 0.24]
        ];
        for (let row = 0; row < 8; row++) {
          const cy = -0.18 + row * pw;
          for (let ix = 0; ix < 2; ix++) {
            for (let iz = 0; iz < 2; iz++) {
              const col = woodPalette[(row * 3 + ix * 2 + iz) % woodPalette.length];
              addBox(xf, (ix - 0.5) * pw, cy, (iz - 0.5) * pw, pw, pw, pw, col[0], col[1], col[2], false);
            }
          }
        }
        const collarY = -0.18 + 8 * pw;
        for (let ix = 0; ix < 2; ix++) {
          for (let iz = 0; iz < 2; iz++) {
            const glowSide = (ix + iz) % 2 === 0;
            addBox(xf, (ix - 0.5) * pw, collarY, (iz - 0.5) * pw, pw * 1.03, pw, pw * 1.03,
              glowSide ? 0.32 : 0.18, glowSide ? 0.20 : 0.16, glowSide ? 0.12 : 0.15, false);
          }
        }
        const flameBase = collarY + pw;
        const flick = Math.sin(time * 13.0) * 0.012;
        const flick2 = Math.cos(time * 9.5) * 0.010;
        addBox(xf, 0, flameBase, 0, pw * 2.08, pw * 0.95, pw * 2.08, 1.35, 0.56, 0.12, true);
        addBox(xf, flick * 0.5, flameBase + pw * 0.85, flick2 * 0.5, pw * 1.65, pw * 1.15, pw * 1.65, 1.55, 0.90, 0.20, true);
        addBox(xf, flick, flameBase + pw * 1.55, -flick2 * 0.6, pw * 1.05, pw * 1.1, pw * 1.05, 1.75, 1.60, 0.92, true);
        const sparkPhase = (time * 1.4) % 1.0;
        const sparkSize = pw * 0.55 * (1.0 - sparkPhase);
        addBox(xf, Math.sin(time * 5.0) * 0.03, flameBase + pw * 1.8 + sparkPhase * 0.16, Math.cos(time * 4.2) * 0.02,
          sparkSize, sparkSize, sparkSize, 1.6, 0.95, 0.25, true);
      } else {
        const pixels = getItemSpritePixels(blockId, this.atlasCanvas);
        if (pixels && pixels.length > 0) {
          const isTool = def && def.iconType && (def.iconType.startsWith('pick_') || def.iconType.startsWith('sword_') || def.iconType === 'stick');
          const xf = isTool
            ? makeXform(
                0.56 + bobX - swingSin * 0.26,
                -0.27 - bobY - swingSin * 0.10,
                -0.92 - swingSin * 0.18,
                0.10 - swingSin * 0.98,
                -0.86 + swingSin * 0.42,
                0.08 + swingSin * 0.25
              )
            : makeXform(
                0.50 + bobX - swingSin * 0.20,
                -0.38 - bobY + swingSin * 0.08,
                -0.86 - swingSin * 0.16,
                0.06 - swingSin * 0.65,
                -0.52 + swingSin * 0.35,
                0.0
              );
          this._emitExtrudedSprite(verts, pixels, xf, dl, isTool ? 0.039 : 0.033, 0.040, isTool);
        } else {
          const xf = makeXform(
            0.56 + bobX - swingSin * 0.24,
            -0.52 - bobY + swingSin * 0.14,
            -0.82 - swingSin * 0.18,
            0.48 - swingSin * 0.85,
            -0.58 + swingSin * 0.45,
            0.26
          );
          addBox(xf, 0, 0.08, 0, 0.17, 0.44, 0.17, 0.80, 0.59, 0.45, false);
          addBox(xf, -0.02, 0.26, -0.02, 0.14, 0.10, 0.14, 0.84, 0.63, 0.49, false);
          addBox(xf, 0, -0.18, 0, 0.19, 0.18, 0.19, 0.11, 0.64, 0.72, false);
        }
      }

      gl.useProgram(this.colorProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.colorProg, 'uViewProj'), false, handProj);
      gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uUseFog'), 0.0);
      gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uClipPlaneY'), -9999.0);
      gl.bindVertexArray(this.dynVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, verts.length / 7);
    }
  }

  global.MCRenderer = {
    VoxelRenderer
  };
})(window);
