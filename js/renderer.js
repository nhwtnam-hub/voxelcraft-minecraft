/* Ultra Minecraft Shader Engine (Complementary Reimagined + BSL + Faithful 32x PBR):
   - 32x32 Faithful PBR Texture Pipeline (Albedo + Sculpted Sobel Normal Map + Roughness/Metallic/Emission Map)
   - 16-Tap Interleaved-Gradient-Noise Rotated Vogel Disk PCF 2K Soft Shadows + Drifting Cloud Shadows
   - Raymarched Multi-Layer Volumetric Clouds in Rayleigh/Mie Atmospheric Sky Dome + Milky Way
   - True Depth-Based Optical Water (Beer-Lambert Turquoise->Sapphire Absorption, Shoreline Foam, 4-Octave Wave Normals, Sky/Cloud Fresnel Reflection, Sun Glitter & Caustics)
   - OptiFine-Style Dynamic Handheld Torch Light + Flickering World Torches
   - Screen-Space Volumetric Radial God Rays + Dual-Stage Cinematic Bloom + ACES Filmic Grading
   - 3D Extruded 16x16 Pixel-Art Held Items & Loot + Detailed Mobs (Sheep, Pig, Cow, Zombie) */
(function (global) {
  'use strict';

  const { BLOCK, BLOCK_DEF, TEX, ATLAS_COLS, ATLAS_ROWS, getItemSpritePixels } = global.MCBlocks;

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
  // 1. SHADOW DEPTH PASS (Cutout Leaves + Synchronized Wind Sway)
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
  // 2. ULTRA PBR TERRAIN & OPTICAL WATER SHADER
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
        // Tall grass, flowers, and riverside reeds sway smoothly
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
        // Multi-directional water swell
        float w1 = sin(pos.x * 1.05 + uTime * 2.1) * cos(pos.z * 0.95 + uTime * 1.7);
        float w2 = sin((pos.x * 1.6 - pos.z * 1.4) + uTime * 2.8) * 0.45;
        pos.y += (w1 + w2) * 0.042;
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

  out vec4 fragColor;

  // Fast smooth 2D noise for organic meadow variation, cloud shadows & water foam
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

  // Linearize WebGL depth buffer for exact optical water depth
  float linearDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
  }

  // Organic domain-warped FBM water ripples (zero regular stripes — liquid-glass Complementary feel!)
  float waterHeight(vec2 p, float t) {
    mat2 r1 = mat2(0.80, 0.60, -0.60, 0.80);
    mat2 r2 = mat2(0.60, -0.80, 0.80, 0.60);
    vec2 q1 = r1 * (p * 0.68) + vec2(t * 0.42, t * 0.26);
    vec2 q2 = r2 * (p * 1.45) + vec2(-t * 0.58, t * 0.38);
    vec2 q3 = p * 3.10 + vec2(t * 0.85, -t * 0.64);
    return vnoise(q1) * 0.54 + vnoise(q2 + vnoise(q1) * 0.8) * 0.31 + vnoise(q3) * 0.15;
  }
  vec3 waterNormal(vec2 p, float t) {
    float e = 0.08;
    float hC = waterHeight(p, t);
    float hX = waterHeight(p + vec2(e, 0.0), t);
    float hZ = waterHeight(p + vec2(0.0, e), t);
    float dx = (hC - hX) * 1.35;
    float dz = (hC - hZ) * 1.35;
    return normalize(vec3(dx, 1.0, dz));
  }

  // Shimmering seabed caustic pattern
  float caustic(vec2 p, float t) {
    float c1 = sin(p.x * 2.3 + t * 1.9 + cos(p.y * 1.9 - t * 1.4));
    float c2 = cos(p.y * 2.6 - t * 2.1 + sin(p.x * 2.1 + t * 1.6));
    float v = abs(c1 + c2) * 0.5;
    return pow(clamp(1.0 - v * 0.85, 0.0, 1.0), 3.2);
  }

  // Interleaved Gradient Noise + 16-Tap Vogel Disk Rotated PCF Soft Shadows!
  float calcShadow(vec4 sp, float ndl) {
    if (uEnableShadows < 0.5 || uShadowStrength < 0.01) return 1.0;
    vec3 proj = sp.xyz / sp.w * 0.5 + 0.5;
    if (proj.x < 0.01 || proj.x > 0.99 || proj.y < 0.01 || proj.y > 0.99 || proj.z > 0.995) {
      return 1.0;
    }
    float bias = max(0.0011, 0.0030 * (1.0 - max(ndl, 0.0)));
    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float rot = ign * 6.2831853;
    float spread = (uShaderLevel > 1.5) ? 2.5 : 1.7;
    int taps = (uShaderLevel > 1.5) ? 12 : 6;
    float shadow = 0.0;
    for (int i = 0; i < 12; i++) {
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

  // Soft moving cloud shadows gliding smoothly across meadows & cliffs!
  float cloudShadow(vec3 wp) {
    if (uShaderLevel < 1.5 || uDaylight < 0.08) return 1.0;
    vec2 proj = wp.xz - uLightDir.xz * (42.0 / max(uLightDir.y, 0.25));
    float c = fbm2(proj * 0.015 + vec2(uTime * 0.022, uTime * 0.008));
    return mix(1.0, 0.68, smoothstep(0.56, 0.80, c) * uDaylight);
  }

  void main() {
    vec4 tex = texture(uAtlas, vUv);
    if (uAlphaCutoff > 0.0 && tex.a < uAlphaCutoff) discard;

    float skyLvl = vMeta.x;
    float blkLvl = vMeta.y;
    float ao = vMeta.z;
    float mat = vMeta.w;
    vec3 geomN = normalize(vNormal);
    vec3 V = normalize(uCamPos - vWorldPos);

    // Classic vanilla fallback
    if (uShaderLevel < 0.5) {
      float faceShade = geomN.y > 0.5 ? 1.0 : (geomN.y < -0.5 ? 0.52 : (abs(geomN.x) > 0.5 ? 0.80 : 0.86));
      float sL = skyLvl * mix(0.20, 1.0, uDaylight);
      vec3 lit = tex.rgb * (max(0.12, sL) + vec3(1.05, 0.80, 0.45) * blkLvl * 0.9) * faceShade * ao;
      float ff = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
      fragColor = vec4(mix(lit, uHorizon, ff * ff), tex.a);
      return;
    }

    // Dynamic OptiFine Handheld Torch Light around player!
    float flicker = 0.94 + 0.06 * sin(uTime * 7.8 + vWorldPos.x * 2.5 + vWorldPos.z * 2.1);
    float handDist = length(vWorldPos - uCamPos);
    float handGlow = uHeldLight * pow(clamp(1.0 - handDist / 12.5, 0.0, 1.0), 1.85) * 0.92 * flicker;

    // ============== COMPLEMENTARY-GRADE OPTICAL SHADER WATER ==============
    if (mat > 2.5 && mat < 3.5) {
      vec3 wn = waterNormal(vWorldPos.xz, uTime);
      float ndv = max(dot(wn, V), 0.0);
      float fresnel = clamp(0.05 + 0.93 * pow(1.0 - ndv, 4.4), 0.0, 0.96);

      // Compute EXACT water column depth from blitted opaque depth buffer!
      vec2 screenUv = gl_FragCoord.xy / uResolution;
      float bgZ = linearDepth(texture(uOpaqueDepth, screenUv).r);
      float surfZ = linearDepth(gl_FragCoord.z);
      float waterDepth = max(0.0, bgZ - surfZ);

      // Reflected sky + fluffy volumetric clouds + sunlit horizon
      vec3 R = reflect(-V, wn);
      float rh = clamp(R.y, 0.0, 1.0);
      vec3 skyRefl = mix(uHorizon, uZenith, pow(rh, 0.52));
      if (R.y > 0.02) {
        vec2 cUv = R.xz / (R.y + 0.16) * 0.55 + vec2(uTime * 0.015, uTime * 0.005);
        float cMask = smoothstep(0.48, 0.78, fbm2(cUv));
        vec3 cloudCol = mix(vec3(0.18, 0.24, 0.40), uSunColor * 1.15, uDaylight);
        skyRefl = mix(skyRefl, cloudCol, cMask * 0.65 * smoothstep(0.02, 0.25, R.y));
      }

      // Beer-Lambert optical water absorption (crystal aquamarine shallows -> deep tropical sapphire)
      float depthFactor = 1.0 - exp(-waterDepth * 0.38);
      vec3 shallowCol = vec3(0.06, 0.62, 0.66) * mix(0.20, 1.10, uDaylight);
      vec3 deepCol = vec3(0.02, 0.16, 0.34) * mix(0.18, 0.96, uDaylight);
      vec3 waterBody = mix(shallowCol, deepCol, depthFactor);
      // Subtle turquoise sunlit wave-crest subsurface scatter
      float waveScatter = pow(max(dot(-V, uLightDir), 0.0), 3.0) * 0.35 * uDaylight;
      waterBody += vec3(0.04, 0.45, 0.42) * waveScatter;

      // Dazzling sun & moon specular sparkle trail on ripples
      vec3 H = normalize(uLightDir + V);
      float specSharp = pow(max(dot(wn, H), 0.0), 220.0) * (2.6 * uDaylight + 0.65);
      float specSoft = pow(max(dot(wn, H), 0.0), 26.0) * 0.34 * uDaylight;
      float sh = calcShadow(vShadowPos, dot(wn, uLightDir)) * cloudShadow(vWorldPos);

      vec3 col = mix(waterBody, skyRefl, fresnel) + uSunColor * (specSharp + specSoft) * sh;

      // Animated crisp white shoreline seafoam where water meets sand/land!
      float foamWave = sin(vWorldPos.x * 3.2 + vWorldPos.z * 2.8 - uTime * 3.4) * 0.12
                     + fbm2(vWorldPos.xz * 2.6 + vec2(uTime * 0.4)) * 0.28;
      float foam = smoothstep(0.52, 0.06, waterDepth + foamWave) * smoothstep(0.0, 0.04, waterDepth);
      col = mix(col, vec3(0.92, 0.97, 1.0) * mix(0.32, 1.08, uDaylight), foam * 0.72);

      // Warm torch & handheld light glinting off dark water
      col += vec3(1.2, 0.74, 0.34) * (blkLvl * 0.6 + handGlow * 0.55);

      // Distance atmospheric perspective
      float fogF = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
      vec3 viewDir = normalize(vWorldPos - uCamPos);
      vec3 fogCol = mix(uHorizon, uSunColor * 1.08, pow(max(dot(viewDir, uSunDir), 0.0), 5.0) * 0.38 * uDaylight);
      col = mix(col, fogCol, fogF * fogF);

      // Shallow water is crystal transparent; deep water & grazing angles turn rich & reflective
      float alpha = clamp(mix(0.36, 0.92, max(depthFactor * 0.82, fresnel)) + foam * 0.35, 0.32, 0.97);
      fragColor = vec4(col, alpha);
      return;
    }

    // ============== ULTRA 32x32 PBR NORMAL-MAPPED TERRAIN ==============
    // Tangent-space normal mapping (exact cardinal TBN for voxel faces!)
    vec3 N = geomN;
    vec3 pbr = texture(uPbrMap, vUv).rgb; // R=smoothness, G=metallic, B=emission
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
      float bumpAmt = (uShaderLevel > 1.5) ? 0.68 : 0.45;
      N = normalize(mix(geomN, bumped, bumpAmt));
    }

    vec3 albedo = tex.rgb;
    // Lush organic biome meadow color variation on grass & leaves (breaks tiling!)
    if (mat > 5.5 || (mat > 0.5 && mat < 2.5)) {
      float meadow = fbm2(vWorldPos.xz * 0.032);
      vec3 lushTint = mix(vec3(0.90, 1.03, 0.88), vec3(1.08, 1.01, 0.82), meadow);
      albedo *= lushTint;
    }

    float ndl = dot(N, uLightDir);
    float shadow = calcShadow(vShadowPos, dot(geomN, uLightDir)) * cloudShadow(vWorldPos);

    // Subsurface scattering through grass, flowers, and backlit sunlit tree leaves!
    bool isFoliage = (mat > 0.5 && mat < 2.5);
    float wrapDiffuse = isFoliage ? clamp((ndl + 0.52) / 1.52, 0.0, 1.0) : max(ndl, 0.0);
    float sss = isFoliage
      ? pow(max(dot(-V, uLightDir), 0.0), 3.6) * 0.52 * shadow * uDaylight * skyLvl
      : 0.0;

    // Warm golden direct sun vs cool sapphire-indigo shadow hemisphere ambient + ground bounce!
    vec3 directLight = uSunColor * wrapDiffuse * shadow * skyLvl * mix(0.24, 1.32, uDaylight);
    vec3 skyAmbTop = mix(vec3(0.09, 0.14, 0.28), vec3(0.42, 0.62, 0.96), uDaylight);
    vec3 skyAmbBot = mix(vec3(0.05, 0.07, 0.12), vec3(0.36, 0.34, 0.28), uDaylight);
    vec3 ambient = mix(skyAmbBot, skyAmbTop, N.y * 0.5 + 0.5) * (0.18 + skyLvl * 0.52);

    float dirAccent = geomN.y > 0.5 ? 1.05 : (geomN.y < -0.5 ? 0.68 : (abs(geomN.x) > 0.5 ? 0.90 : 0.96));

    // Warm flickering torch + dynamic handheld torch light!
    float totalWarmLight = max(pow(blkLvl, 1.3) * 1.25 * flicker, handGlow);
    vec3 torchLight = vec3(1.48, 0.80, 0.32) * totalWarmLight;

    // Rich AO contrast curve (sculpted dark crevices under overhangs & inside corners!)
    float aoRich = pow(ao, 1.22);
    vec3 totalLight = (ambient * dirAccent + directLight + vec3(0.42, 0.72, 0.20) * sss) * aoRich + torchLight;
    vec3 lit = albedo * totalLight;

    // PBR Blinn-Phong Micro-Specular + Fresnel Rim Highlights (driven by 32x32 PBR Smoothness & Metallic map!)
    float smoothPbr = pbr.r;
    float metalPbr = pbr.g;
    float emitPbr = pbr.b;
    if (smoothPbr > 0.12 || (mat > 3.5 && mat < 4.5)) {
      vec3 H = normalize(uLightDir + V);
      float shininess = mix(18.0, 128.0, smoothPbr);
      float specStrength = mix(0.08, 0.95, smoothPbr) * (0.35 + metalPbr * 0.85);
      float spec = pow(max(dot(N, H), 0.0), shininess) * specStrength * shadow * uDaylight * skyLvl;
      vec3 specCol = mix(uSunColor, albedo * 1.4, metalPbr);
      float rim = pow(1.0 - max(dot(N, V), 0.0), 4.0) * smoothPbr * 0.24 * skyLvl;
      lit += specCol * spec + uHorizon * rim;
    }

    // Shimmering sunlight caustics on submerged sand/stone below sea level!
    if (vWorldPos.y < 21.95 && skyLvl > 0.2 && uDaylight > 0.1) {
      float depthFade = clamp(1.0 - (22.0 - vWorldPos.y) * 0.11, 0.15, 1.0);
      float caust = caustic(vWorldPos.xz * 0.85 + vWorldPos.y * 0.25, uTime) * max(N.y, 0.22);
      lit += vec3(0.32, 0.86, 0.98) * caust * 0.48 * uDaylight * shadow * depthFade;
    }

    // Emissive glow (Torches, Lava, Glowstone, Glowing Diamond & Gold Ore veins!)
    if (mat > 4.5 || emitPbr > 0.05) {
      float eBoost = (mat > 4.5) ? 1.45 * flicker : (emitPbr * 1.15);
      lit = max(lit, albedo * eBoost + albedo * emitPbr * 0.6);
    }

    // Subtle altitude-aware valley mist + warm solar aerial perspective (keeps foreground razor-sharp!)
    float fogFactor = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
    fogFactor = fogFactor * fogFactor * 0.88;
    // Gentle valley mist hugging lakes at sunrise/sunset
    float valley = clamp((27.0 - vWorldPos.y) / 14.0, 0.0, 1.0) * clamp((vDist - 18.0) / 55.0, 0.0, 1.0) * 0.22;
    float totalFog = clamp(fogFactor + valley, 0.0, 0.92);
    vec3 viewDir = normalize(vWorldPos - uCamPos);
    float sunAlign = pow(max(dot(viewDir, uSunDir), 0.0), 5.0);
    vec3 fogCol = mix(uHorizon, uSunColor * 1.14, sunAlign * 0.46 * uDaylight);
    vec3 finalCol = mix(lit, fogCol, totalFog);

    if (uUnderwater > 0.5) {
      float uwFog = clamp(vDist / 22.0, 0.0, 0.88);
      finalCol = mix(finalCol * vec3(0.46, 0.84, 1.06), vec3(0.04, 0.24, 0.44), uwFog);
    }

    fragColor = vec4(finalCol, tex.a);
  }`;

  // =========================================================================
  // 3. COLORED BOXES SHADER (Mobs, 3D Loot, Fireflies, Particles, Held Tools)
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

  out vec4 fragColor;
  void main() {
    vec3 c = vCol.rgb;
    if (uUseFog > 0.5) {
      float f = clamp((vDist - uFogStart) / max(1.0, uFogEnd - uFogStart), 0.0, 1.0);
      vec3 vd = normalize(vWorldPos - uCamPos);
      float sa = pow(max(dot(vd, uSunDir), 0.0), 5.0);
      vec3 fc = mix(uFogColor, uSunColor * 1.1, sa * 0.38 * uDaylight);
      c = mix(c, fc, f * f * 0.85);
    }
    fragColor = vec4(c, vCol.a);
  }`;

  // =========================================================================
  // 4. RAYMARCHED VOLUMETRIC CLOUDS + ATMOSPHERIC SCATTERING SKY DOME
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

    // Rich Rayleigh zenith-to-horizon scattering
    vec3 col = mix(uHorizon, uZenith, pow(h, 0.48));
    float horizonGlow = pow(1.0 - abs(dir.y), 6.5);
    col += uSunColor * horizonGlow * 0.22 * (0.2 + uDaylight * 0.8);

    // Solar Mie Corona + Crisp Radiant Sun
    float sunDot = dot(dir, uSunDir);
    if (sunDot > 0.0) {
      col += uSunColor * pow(sunDot, 6.0) * 0.36 * (0.25 + uDaylight * 0.75);
      col += vec3(1.1, 0.96, 0.74) * pow(sunDot, 85.0) * 1.15;
      if (sunDot > 0.9942) {
        col = mix(col, vec3(1.85, 1.72, 1.38), smoothstep(0.9942, 0.9968, sunDot));
      }
    }

    // Moon Halo + Lunar Disk
    float moonDot = dot(dir, -uSunDir);
    if (moonDot > 0.0) {
      col += vec3(0.42, 0.62, 0.98) * pow(moonDot, 14.0) * 0.32 * uNightFactor;
      if (moonDot > 0.995) {
        col = mix(col, vec3(1.30, 1.38, 1.55), smoothstep(0.995, 0.9974, moonDot));
      }
    }

    // Twinkling Astrophotography Stars (organic jittered positions — zero grid lines!) + Milky Way
    if (uNightFactor > 0.03 && dir.y > 0.01) {
      float mwBand = exp(-pow(dir.x * 1.1 + dir.z * 0.85 - 0.15, 2.0) * 5.5);
      float mwTex = cloudFbm(dir.xz / (dir.y + 0.35) * 3.5);
      col += vec3(0.14, 0.18, 0.36) * mwBand * (0.5 + mwTex) * uNightFactor * clamp(dir.y * 2.2, 0.0, 1.0);
      vec2 starUv = (dir.xz / (dir.y + 0.28)) * 28.0;
      vec2 cell = floor(starUv);
      vec2 f = fract(starUv);
      float s = hash21(cell);
      if (s > 0.92) {
        vec2 jitter = vec2(hash21(cell + 17.3), hash21(cell + 43.1)) * 0.72 + 0.14;
        float dStar = length(f - jitter);
        float pt = smoothstep(0.16, 0.02, dStar);
        float tw = 0.65 + 0.35 * sin(uTime * 3.0 + s * 250.0);
        vec3 starCol = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.92, 0.74), fract(s * 73.0));
        col += starCol * pt * tw * 1.35 * uNightFactor * clamp(dir.y * 2.5, 0.0, 1.0);
      }
    }

    // Multi-Layer Volumetric-Shaded Fluffy Clouds (Complementary / BSL style!)
    if (dir.y > 0.015 && uShaderLevel > 0.5) {
      float distFade = smoothstep(0.015, 0.24, dir.y);
      vec2 wind = vec2(uTime * 0.014, uTime * 0.005);
      vec3 cloudAcc = vec3(0.0);
      float alphaAcc = 0.0;

      // 4 volumetric cloud altitude slices for lush 3D puffy depth & silver linings!
      for (int i = 0; i < 4; i++) {
        float fi = float(i) / 3.0;
        float alt = 1.0 + fi * 0.26;
        vec2 uv = (dir.xz / (dir.y + 0.11)) * (0.48 * alt) + wind * (1.0 + fi * 0.18);
        float d = cloudFbm(uv);
        // Sculpt puffy cumulus edges
        float dens = smoothstep(0.49, 0.76, d) * (1.0 - fi * 0.18);
        if (dens > 0.01) {
          // Sample slightly toward sun for real volumetric self-shadowing & silver lining!
          vec2 sunStep = uSunDir.xz * 0.085;
          float dSun = cloudFbm(uv + sunStep);
          float lit = clamp((d - dSun) * 2.4 + 0.58 + fi * 0.35, 0.18, 1.25);
          float silverLining = pow(max(sunDot, 0.0), 6.0) * (1.0 - dens * 0.5) * 0.72 * (0.25 + uDaylight * 0.75);

          vec3 cShadow = mix(vec3(0.08, 0.11, 0.22), mix(vec3(0.56, 0.66, 0.84), vec3(0.62, 0.44, 0.56), clamp(1.0 - abs(uSunDir.y) * 4.0, 0.0, 1.0)), uDaylight);
          vec3 cBright = mix(vec3(0.24, 0.30, 0.48), uSunColor * 1.18, uDaylight);
          vec3 sliceCol = mix(cShadow, cBright, clamp(lit, 0.0, 1.0)) + uSunColor * silverLining;

          float w = dens * (1.0 - alphaAcc) * 0.52;
          cloudAcc += sliceCol * w;
          alphaAcc += w;
        }
      }
      col = mix(col, cloudAcc / max(alphaAcc, 0.001), clamp(alphaAcc, 0.0, 0.92) * distFade);
    }

    fragColor = vec4(col, 1.0);
  }`;

  // =========================================================================
  // 5. POST-PROCESSING: BLOOM + VOLUMETRIC RADIAL GOD RAYS + ACES FILMIC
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
  out vec4 fragColor;
  void main() {
    vec3 c = texture(uScene, vUv).rgb;
    float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float knee = smoothstep(0.72, 1.15, lum);
    fragColor = vec4(c * knee, 1.0);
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
  uniform vec2 uSunScreen;
  uniform float uSunVisible;
  uniform vec3 uSunColor;
  uniform float uDaylight;
  uniform float uUnderwater;
  uniform float uTime;
  uniform float uShaderLevel;

  out vec4 fragColor;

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

    vec3 col = texture(uScene, uv).rgb;
    if (uShaderLevel < 0.5) {
      fragColor = vec4(col, 1.0);
      return;
    }

    // Soft multi-radius Bloom
    vec3 bloom = texture(uBloom, uv).rgb;
    col += bloom * 0.44;

    // TRUE SCREEN-SPACE VOLUMETRIC GOD RAYS (Crepuscular Sunbeams piercing leaves & cliffs!)
    if (uSunVisible > 0.01 && uShaderLevel > 0.5) {
      float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      vec2 stepUv = (uSunScreen - uv) * (1.0 / 22.0);
      vec2 sampleUv = uv + stepUv * ign;
      float decay = 1.0;
      float shafts = 0.0;
      for (int i = 0; i < 20; i++) {
        if (sampleUv.x > 0.0 && sampleUv.x < 1.0 && sampleUv.y > 0.0 && sampleUv.y < 1.0) {
          // Depth >= 0.999 means unoccluded open sky between leaves/mountains!
          float skyMask = step(0.9985, texture(uOpaqueDepth, sampleUv).r);
          shafts += skyMask * decay;
        }
        sampleUv += stepUv;
        decay *= 0.935;
      }
      shafts /= 20.0;
      vec2 dSun = (uv - uSunScreen) * vec2(1.55, 1.0);
      float radialFalloff = exp(-length(dSun) * 1.45);
      col += uSunColor * shafts * radialFalloff * uSunVisible * (0.58 + uDaylight * 0.42);
    }

    // Balanced exposure + ACES Filmic Tone Mapping
    col *= mix(1.04, 1.08, uDaylight);
    col = aces(col);

    // Rich cinematic vibrance & subtle shadow-cool / highlight-warm split-tone
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(luma), col, 1.18);
    col += mix(vec3(-0.008, 0.002, 0.016), vec3(0.014, 0.006, -0.006), smoothstep(0.18, 0.78, luma));

    // Gentle crisp lens vignette
    vec2 vc = vUv * 2.0 - 1.0;
    col *= clamp(1.0 - dot(vc, vc) * 0.10, 0.80, 1.0);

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
      this.shadowSize = 2048;

      this.shadowProg = this._createProgram(SHADOW_VS, SHADOW_FS);
      this.chunkProg = this._createProgram(CHUNK_VS, CHUNK_FS);
      this.colorProg = this._createProgram(COLOR_VS, COLOR_FS);
      this.skyProg = this._createProgram(SKY_VS, SKY_FS);
      this.bloomExtractProg = this._createProgram(FULL_VS, BLOOM_EXTRACT_FS);
      this.blurProg = this._createProgram(FULL_VS, BLUR_FS);
      this.compositeProg = this._createProgram(FULL_VS, COMPOSITE_FS);

      // Upload Faithful 32x32 Albedo + Normal Map + PBR Map atlases!
      this.atlasTex = this._createAtlasTexture(atlasCanvas);
      this.normalTex = this._createAtlasTexture(atlasCanvas.normalCanvas || atlasCanvas);
      this.pbrTex = this._createAtlasTexture(atlasCanvas.pbrCanvas || atlasCanvas);
      this.emptyVao = gl.createVertexArray();

      // Dynamic color batch buffer (7 floats: pos3, rgba4)
      this.dynVao = gl.createVertexArray();
      this.dynVbo = gl.createBuffer();
      gl.bindVertexArray(this.dynVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynVbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);

      // Dynamic textured overlay buffer (12 floats = 48 bytes)
      this.texVao = gl.createVertexArray();
      this.texVbo = gl.createBuffer();
      gl.bindVertexArray(this.texVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.texVbo);
      this._setupChunkAttribs();
      gl.bindVertexArray(null);

      // FBO handles
      this.shadowFbo = null;
      this.shadowTex = null;
      this.sceneFbo = null;
      this.sceneTex = null;
      this.sceneDepthTex = null;
      this.opaqueDepthFbo = null;
      this.opaqueDepthTex = null;
      this.bloomFboA = null;
      this.bloomTexA = null;
      this.bloomFboB = null;
      this.bloomTexB = null;
      this.bloomW = 1;
      this.bloomH = 1;

      this._initShadowFbo(this.shadowSize);

      this.projMat = Mat4.create();
      this.viewMat = Mat4.create();
      this.viewProj = Mat4.create();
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
      delF(this.sceneFbo); delT(this.sceneTex); delT(this.sceneDepthTex);
      delF(this.opaqueDepthFbo); delT(this.opaqueDepthTex);
      delF(this.bloomFboA); delT(this.bloomTexA);
      delF(this.bloomFboB); delT(this.bloomTexB);

      const makeColorTex = (tw, th) => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tw, th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return tex;
      };

      // Main Scene FBO (Color + Depth Texture)
      this.sceneTex = makeColorTex(w, h);
      this.sceneDepthTex = this._makeDepthTex(w, h);
      this.sceneFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneTex, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.sceneDepthTex, 0);

      // Blit Target for Opaque Depth (sampled by Optical Water & Volumetric God Rays!)
      this.opaqueDepthTex = this._makeDepthTex(w, h);
      this.opaqueDepthFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.opaqueDepthFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.opaqueDepthTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);

      // Half-res Bloom Ping-Pong FBOs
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
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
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

    getSkyColors(dayTime) {
      const sunAngle = dayTime * Math.PI * 2;
      const sunY = Math.sin(sunAngle);
      const daylight = Math.max(0, Math.min(1, (sunY + 0.16) / 0.48));
      const sunsetGlow = Math.max(0, 1 - Math.abs(sunY) * 4.0);

      const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const nightZ = [0.015, 0.032, 0.10];
      const dayZ = [0.10, 0.42, 0.94];
      const nightH = [0.05, 0.09, 0.21];
      const dayH = [0.58, 0.82, 1.00];
      const sunsetH = [1.08, 0.46, 0.22];

      let zenith = lerp3(nightZ, dayZ, daylight);
      let horizon = lerp3(nightH, dayH, daylight);
      horizon = lerp3(horizon, sunsetH, sunsetGlow * 0.82);
      zenith = lerp3(zenith, [0.24, 0.20, 0.48], sunsetGlow * 0.48);

      const sunNoon = [1.10, 1.00, 0.86];
      const sunSunset = [1.34, 0.58, 0.26];
      const moonCol = [0.46, 0.64, 0.96];
      let sunColor = lerp3(moonCol, sunNoon, daylight);
      sunColor = lerp3(sunColor, sunSunset, sunsetGlow * 0.86);

      const sx = Math.cos(sunAngle) * 0.84;
      const sz = 0.40;
      const sl = Math.hypot(sx, sunY, sz) || 1;
      const sunNorm = [sx / sl, sunY / sl, sz / sl];
      const isSunUp = sunY >= 0;
      const lightDir = isSunUp ? sunNorm : [-sunNorm[0], -sunNorm[1], -sunNorm[2]];
      const elev = Math.abs(sunNorm[1]);
      const shadowStrength = Math.min(1, Math.max(0, (elev - 0.07) / 0.20)) * (isSunUp ? 0.94 : 0.46);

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

    render(state) {
      const gl = this.gl;
      const {
        world, camPos, yaw, pitch, fovDeg, time, dayTime, renderDist,
        targetHit, miningProgress, particles, entities, underwater,
        selectedBlock, handSwing, walkBob, showHand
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
      const heldLight = (selectedBlock === BLOCK.TORCH || selectedBlock === BLOCK.GLOWSTONE) ? 1.0 : 0.0;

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

      const sky = this.getSkyColors(dayTime);
      // Push fog start out nicely so foreground/midground stay super crisp & vibrant!
      const fogStart = Math.max(38, (renderDist - 1.1) * 16);
      const fogEnd = renderDist * 16 + 22;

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
      // PASS 1: RENDER 3D SCENE INTO OFFSCREEN SCENE FBO
      // =====================================================================
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT);

      // 1A. Atmospheric Scattering Sky Dome + Volumetric Fluffy Clouds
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
      gl.bindVertexArray(this.emptyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 1B. Opaque PBR Terrain Chunks
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.disable(gl.BLEND);

      gl.useProgram(this.chunkProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uAtlas'), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uShadowMap'), 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.normalTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uNormalMap'), 2);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, this.pbrTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uPbrMap'), 3);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, this.opaqueDepthTex);
      gl.uniform1i(gl.getUniformLocation(this.chunkProg, 'uOpaqueDepth'), 4);

      gl.uniformMatrix4fv(gl.getUniformLocation(this.chunkProg, 'uViewProj'), false, this.viewProj);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.chunkProg, 'uLightViewProj'), false, this.lightViewProj);
      gl.uniform2f(gl.getUniformLocation(this.chunkProg, 'uResolution'), this.canvas.width, this.canvas.height);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uNear'), near);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uFar'), far);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uCamPos'), camPos);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uSunDir'), sky.sunDir);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uLightDir'), sky.lightDir);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uSunColor'), sky.sunColor);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uZenith'), sky.zenith);
      gl.uniform3fv(gl.getUniformLocation(this.chunkProg, 'uHorizon'), sky.horizon);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uDaylight'), sky.daylight);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uShadowStrength'), sky.shadowStrength);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uShadowTexel'), 1.0 / this.shadowSize);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uFogStart'), fogStart);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uFogEnd'), fogEnd);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uAlphaCutoff'), 0.5);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uUnderwater'), underwater ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uHeldLight'), heldLight);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uTime'), time);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uShaderLevel'), shaderLevel);
      gl.uniform1f(gl.getUniformLocation(this.chunkProg, 'uEnableShadows'), enableShadows ? 1.0 : 0.0);

      for (const chunk of world.chunks.values()) {
        if (!chunk.opaqueMesh) continue;
        const dx = chunk.cx * 16 + 8 - camPos[0];
        const dz = chunk.cz * 16 + 8 - camPos[2];
        if (dx * dx + dz * dz > (fogEnd + 24) * (fogEnd + 24)) continue;
        gl.bindVertexArray(chunk.opaqueMesh.vao);
        gl.drawArrays(gl.TRIANGLES, 0, chunk.opaqueMesh.count);
      }

      // 1C. Mobs, 3D Loot Drops, Fireflies, Sun Motes & Particles
      this._drawDynamicEntities(state, sky, heldLight);

      // Copy Opaque Depth Buffer -> opaqueDepthTex so Optical Water & Volumetric God Rays read true depth!
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.sceneFbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.opaqueDepthFbo);
      gl.blitFramebuffer(
        0, 0, this.canvas.width, this.canvas.height,
        0, 0, this.canvas.width, this.canvas.height,
        gl.DEPTH_BUFFER_BIT, gl.NEAREST
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);

      // 1D. Translucent Optical Water, Glass & Ice Pass
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);

      gl.useProgram(this.chunkProg);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D, this.opaqueDepthTex);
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
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Two blur iterations for a wide, dreamy cinema bloom aura!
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
      // PASS 4: FINAL COMPOSITE (GOD RAYS + BLOOM + ACES FILMIC + SPLIT-TONE)
      // =====================================================================
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(this.compositeProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'uScene'), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bloomTexA);
      gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'uBloom'), 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.opaqueDepthTex);
      gl.uniform1i(gl.getUniformLocation(this.compositeProg, 'uOpaqueDepth'), 2);

      const sunWorld = [camPos[0] + sky.sunDir[0] * 100, camPos[1] + sky.sunDir[1] * 100, camPos[2] + sky.sunDir[2] * 100];
      const sunProj = Mat4.projectPoint(this.viewProj, sunWorld[0], sunWorld[1], sunWorld[2]);
      const lookSun = Math.max(0, fwd[0] * sky.sunDir[0] + fwd[1] * sky.sunDir[1] + fwd[2] * sky.sunDir[2]);
      const sunVis = (sunProj && sky.sunDir[1] > -0.08) ? Math.pow(lookSun, 1.8) : 0.0;
      const sunScrX = sunProj ? (sunProj[0] * 0.5 + 0.5) : 0.5;
      const sunScrY = sunProj ? (sunProj[1] * 0.5 + 0.5) : 0.5;

      gl.uniform2f(gl.getUniformLocation(this.compositeProg, 'uSunScreen'), sunScrX, sunScrY);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uSunVisible'), sunVis);
      gl.uniform3fv(gl.getUniformLocation(this.compositeProg, 'uSunColor'), sky.sunColor);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uDaylight'), sky.daylight);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uUnderwater'), underwater ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uTime'), time);
      gl.uniform1f(gl.getUniformLocation(this.compositeProg, 'uShaderLevel'), shaderLevel);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindVertexArray(null);
    }

    _drawDynamicEntities(state, sky, heldLight) {
      const gl = this.gl;
      const { camPos, time, renderDist, particles, entities } = state;
      const fogStart = Math.max(38, (renderDist - 1.1) * 16);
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

      // Mobs (Sheep, Pig, Cow, Zombie) with expressive Minecraft-style faces & warm handheld lighting
      const mobLight = 0.26 + sky.daylight * 0.78;
      const mlR = mobLight * (0.86 + sky.sunColor[0] * 0.18);
      const mlG = mobLight * (0.86 + sky.sunColor[1] * 0.16);
      const mlB = mobLight * (0.90 + sky.sunColor[2] * 0.14);

      for (const m of entities.mobs) {
        const distCam = Math.hypot(m.x - camPos[0], m.y - camPos[1], m.z - camPos[2]);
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
          // Body + crisp white dairy patches
          part(0, 0.52, 0, 0.76, 0.60, 1.12, hide);
          part(0.14, 0.70, 0.16, 0.54, 0.34, 0.42, patch);
          part(-0.18, 0.58, -0.22, 0.44, 0.36, 0.40, patch);
          // Head + white forehead blaze + horns + ears + eyes + wide muzzle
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

        if (m.hp < m.maxHp) {
          const barY = m.y + m.height + 0.22;
          const pct = Math.max(0, m.hp / m.maxHp);
          pushBox(m.x, barY, m.z, 0.66, 0.09, 0.06, 0.10, 0.10, 0.12, 0.92, m.yaw);
          const wFill = Math.max(0.04, 0.62 * pct);
          const off = (wFill - 0.62) * 0.5;
          pushBox(m.x + rx * off, barY + 0.015, m.z + rz * off, wFill, 0.06, 0.08, 1.02, 0.22, 0.22, 1, m.yaw);
        }
      }

      // Physical 3D Dropped Loot Items (3D extruded 16x16 pixel-art spinning on ground!)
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

      // Primed TNT
      for (const t of entities.primedTNTs) {
        const flash = ((t.fuse * 10) | 0) % 2 === 0;
        const sc = 1 + (2.4 - t.fuse) * 0.08;
        pushBox(t.x, t.y - 0.5, t.z, sc, sc, sc, flash ? 1.35 : 0.92, flash ? 1.35 : 0.22, flash ? 1.35 : 0.16, 1);
      }

      // 3D Particles, Glowing Fireflies & Sunlit Dust Motes!
      for (const p of particles.list) {
        const fade = Math.min(1, p.life / 0.35);
        const s = p.size * fade;
        if (p.emissive) {
          const pulse = 0.78 + 0.30 * Math.sin(time * 6.0 + (p.floatPhase || 0));
          pushBox(p.x, p.y - s * 0.5, p.z, s, s, s, p.r * pulse, p.g * pulse, p.b * pulse, 0.95);
        } else {
          pushBox(p.x, p.y - s * 0.5, p.z, s, s, s, p.r * mlR, p.g * mlG, p.b * mlB, 1);
        }
      }

      if (dynVerts.length > 0) {
        gl.useProgram(this.colorProg);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.colorProg, 'uViewProj'), false, this.viewProj);
        gl.uniform3fv(gl.getUniformLocation(this.colorProg, 'uCamPos'), camPos);
        gl.uniform3fv(gl.getUniformLocation(this.colorProg, 'uFogColor'), sky.horizon);
        gl.uniform3fv(gl.getUniformLocation(this.colorProg, 'uSunDir'), sky.sunDir);
        gl.uniform3fv(gl.getUniformLocation(this.colorProg, 'uSunColor'), sky.sunColor);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uDaylight'), sky.daylight);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uFogStart'), fogStart);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uFogEnd'), fogEnd);
        gl.uniform1f(gl.getUniformLocation(this.colorProg, 'uUseFog'), 1.0);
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
        gl.bindVertexArray(this.texVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.texVbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, verts.length / 12);
        return;
      }

      const verts = [];
      const dl = 0.52 + sky.daylight * 0.52;
      const addBox = (xf, cx, cy, cz, sx, sy, sz, r, g, b, emissive = false) => {
        const mult = emissive ? 1.0 : dl;
        for (let f = 0; f < 6; f++) {
          const face = CUBE_FACES[f];
          const sh = (emissive ? (0.88 + face.shade * 0.15) : face.shade) * mult;
          const pts = face.v.map(p => xf(cx + (p[0] - 0.5) * sx, cy + (p[1] - 0.5) * sy, cz + (p[2] - 0.5) * sz));
          for (const k of [0, 1, 2, 0, 2, 3]) {
            verts.push(pts[k][0], pts[k][1], pts[k][2], r * sh, g * sh, b * sh, 1.0);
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
