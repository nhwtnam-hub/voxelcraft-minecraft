/* TerraReal 3D — Continuous Real-World Alpine Lake, Forests, Villa, Pier & Wildlife Generator
   Zero voxels / zero blocks: smooth continuous heightfield terrain, tapered branching oak & pine trees,
   swaying wildflower meadows, sculpted mossy boulders, modern-rustic glass-and-timber lakeside villa,
   weathered wooden pier, bobbing mahogany rowboat, grazing deer, soaring birds & atmospheric particles. */
(function (global) {
  'use strict';

  const WATER_Y = 0.0;
  const WORLD_HALF = 148;
  const GRID_N = 184; // 184x184 continuous smooth terrain mesh

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Dynamic mesh builder for static/dynamic textured PBR props (12 floats/vert: pos3, uv2, norm3, meta4)
  class PropBuilder {
    constructor(capVerts = 32768) {
      this.data = new Float32Array(capVerts * 12);
      this.count = 0;
    }
    _ensure(addVerts) {
      const need = (this.count + addVerts) * 12;
      if (need <= this.data.length) return;
      let next = this.data.length * 2;
      while (next < need) next *= 2;
      const buf = new Float32Array(next);
      buf.set(this.data.subarray(0, this.count * 12));
      this.data = buf;
    }
    vert(x, y, z, u, v, nx, ny, nz, tile, ao, flag, wind) {
      this._ensure(1);
      const o = this.count * 12;
      const d = this.data;
      d[o] = x; d[o + 1] = y; d[o + 2] = z;
      d[o + 3] = u; d[o + 4] = v;
      d[o + 5] = nx; d[o + 6] = ny; d[o + 7] = nz;
      d[o + 8] = tile; d[o + 9] = ao; d[o + 10] = flag; d[o + 11] = wind;
      this.count++;
    }
    tri(a, b, c, tile, aoA, aoB, aoC, flag = 0, windA = 0, windB = 0, windC = 0) {
      this.vert(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], tile, aoA, flag, windA);
      this.vert(b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], tile, aoB, flag, windB);
      this.vert(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], tile, aoC, flag, windC);
    }
    // Flat-normal quad (p0, p1, p2, p3 CCW)
    quad(p0, p1, p2, p3, u0, v0, u1, v1, tile, ao = 1.0, flag = 0, wBot = 0, wTop = 0, aoTop = null) {
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
      const vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      const aT = aoTop !== null ? aoTop : ao;
      this.vert(p0[0], p0[1], p0[2], u0, v0, nx, ny, nz, tile, ao, flag, wBot);
      this.vert(p1[0], p1[1], p1[2], u1, v0, nx, ny, nz, tile, ao, flag, wBot);
      this.vert(p2[0], p2[1], p2[2], u1, v1, nx, ny, nz, tile, aT, flag, wTop);
      this.vert(p0[0], p0[1], p0[2], u0, v0, nx, ny, nz, tile, ao, flag, wBot);
      this.vert(p2[0], p2[1], p2[2], u1, v1, nx, ny, nz, tile, aT, flag, wTop);
      this.vert(p3[0], p3[1], p3[2], u0, v1, nx, ny, nz, tile, aT, flag, wTop);
    }
    // Oriented architectural box (center cx,cy,cz, half-sizes hx,hy,hz, optional Y rotation)
    box(cx, cy, cz, hx, hy, hz, tile, uvScale = 0.5, rotY = 0, aoBot = 0.85, aoTop = 1.0, flag = 0) {
      const ca = Math.cos(rotY), sa = Math.sin(rotY);
      const pt = (lx, ly, lz) => [
        cx + lx * ca + lz * sa,
        cy + ly,
        cz - lx * sa + lz * ca
      ];
      const uX = hx * 2 * uvScale, uY = hy * 2 * uvScale, uZ = hz * 2 * uvScale;
      // +Z front
      this.quad(pt(-hx, -hy, hz), pt(hx, -hy, hz), pt(hx, hy, hz), pt(-hx, hy, hz), 0, 0, uX, uY, tile, aoBot, flag, 0, 0, aoTop);
      // -Z back
      this.quad(pt(hx, -hy, -hz), pt(-hx, -hy, -hz), pt(-hx, hy, -hz), pt(hx, hy, -hz), 0, 0, uX, uY, tile, aoBot, flag, 0, 0, aoTop);
      // +X right
      this.quad(pt(hx, -hy, hz), pt(hx, -hy, -hz), pt(hx, hy, -hz), pt(hx, hy, hz), 0, 0, uZ, uY, tile, aoBot, flag, 0, 0, aoTop);
      // -X left
      this.quad(pt(-hx, -hy, -hz), pt(-hx, -hy, hz), pt(-hx, hy, hz), pt(-hx, hy, -hz), 0, 0, uZ, uY, tile, aoBot, flag, 0, 0, aoTop);
      // +Y top
      this.quad(pt(-hx, hy, hz), pt(hx, hy, hz), pt(hx, hy, -hz), pt(-hx, hy, -hz), 0, 0, uX, uZ, tile, aoTop, flag, 0, 0, aoTop);
      // -Y bottom
      this.quad(pt(-hx, -hy, -hz), pt(hx, -hy, -hz), pt(hx, -hy, hz), pt(-hx, -hy, hz), 0, 0, uX, uZ, tile, aoBot * 0.72, flag, 0, 0, aoBot * 0.72);
    }
    // Smooth tapered cylinder from p0 to p1 (for trunks, limbs, pilings, railings, oars)
    cylinder(p0, p1, r0, r1, segs, tile, uvLen = 1.0, ao0 = 0.72, ao1 = 0.96, flag = 0, w0 = 0, w1 = 0) {
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      const len = Math.hypot(dx, dy, dz) || 1;
      const ax = dx / len, ay = dy / len, az = dz / len;
      // Orthonormal basis (bx, by, bz) and (cx, cy, cz)
      let rx = Math.abs(ay) > 0.9 ? 1 : 0, ry = Math.abs(ay) > 0.9 ? 0 : 1, rz = 0;
      let bx = ay * rz - az * ry, by = az * rx - ax * rz, bz = ax * ry - ay * rx;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl; by /= bl; bz /= bl;
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;

      for (let i = 0; i < segs; i++) {
        const t0 = (i / segs) * Math.PI * 2;
        const t1 = ((i + 1) / segs) * Math.PI * 2;
        const c0 = Math.cos(t0), s0 = Math.sin(t0);
        const c1 = Math.cos(t1), s1 = Math.sin(t1);
        const n0x = bx * c0 + cx * s0, n0y = by * c0 + cy * s0, n0z = bz * c0 + cz * s0;
        const n1x = bx * c1 + cx * s1, n1y = by * c1 + cy * s1, n1z = bz * c1 + cz * s1;
        const u0 = i / segs, u1 = (i + 1) / segs;
        const v1 = len * uvLen;

        const a0 = [p0[0] + n0x * r0, p0[1] + n0y * r0, p0[2] + n0z * r0, u0, 0, n0x, n0y, n0z];
        const a1 = [p0[0] + n1x * r0, p0[1] + n1y * r0, p0[2] + n1z * r0, u1, 0, n1x, n1y, n1z];
        const b1 = [p1[0] + n1x * r1, p1[1] + n1y * r1, p1[2] + n1z * r1, u1, v1, n1x, n1y, n1z];
        const b0 = [p1[0] + n0x * r1, p1[1] + n0y * r1, p1[2] + n0z * r1, u0, v1, n0x, n0y, n0z];
        this.tri(a0, a1, b1, tile, ao0, ao0, ao1, flag, w0, w0, w1);
        this.tri(a0, b1, b0, tile, ao0, ao1, ao1, flag, w0, w1, w1);
      }
    }
    trim() { return this.data.subarray(0, this.count * 12); }
  }

  // Smooth vertex-colored entity builder for organic wildlife (deer, soaring birds)
  // 10 floats/vert: pos3, norm3, col3, rough1
  class EntityBuilder {
    constructor(capVerts = 8192) {
      this.data = new Float32Array(capVerts * 10);
      this.count = 0;
    }
    reset() { this.count = 0; }
    _ensure(addVerts) {
      const need = (this.count + addVerts) * 10;
      if (need <= this.data.length) return;
      const buf = new Float32Array(Math.max(need, this.data.length * 2));
      buf.set(this.data.subarray(0, this.count * 10));
      this.data = buf;
    }
    vert(x, y, z, nx, ny, nz, r, g, b, rough) {
      this._ensure(1);
      const o = this.count * 10, d = this.data;
      d[o] = x; d[o + 1] = y; d[o + 2] = z;
      d[o + 3] = nx; d[o + 4] = ny; d[o + 5] = nz;
      d[o + 6] = r; d[o + 7] = g; d[o + 8] = b; d[o + 9] = rough;
      this.count++;
    }
    ellipsoid(cx, cy, cz, rx, ry, rz, yaw, pitch, r, g, b, rough = 0.82, latN = 5, lonN = 8) {
      const cyw = Math.cos(yaw), syw = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const xform = (lx, ly, lz) => {
        // pitch around X, then yaw around Y
        const py = ly * cp - lz * sp, pz = ly * sp + lz * cp;
        return [cx + lx * cyw + pz * syw, cy + py, cz - lx * syw + pz * cyw];
      };
      const nform = (lx, ly, lz) => {
        const py = ly * cp - lz * sp, pz = ly * sp + lz * cp;
        const nx = lx * cyw + pz * syw, ny = py, nz = -lx * syw + pz * cyw;
        const l = Math.hypot(nx, ny, nz) || 1;
        return [nx / l, ny / l, nz / l];
      };
      for (let i = 0; i < latN; i++) {
        const th0 = -Math.PI * 0.5 + (i / latN) * Math.PI;
        const th1 = -Math.PI * 0.5 + ((i + 1) / latN) * Math.PI;
        const ct0 = Math.cos(th0), st0 = Math.sin(th0);
        const ct1 = Math.cos(th1), st1 = Math.sin(th1);
        for (let j = 0; j < lonN; j++) {
          const ph0 = (j / lonN) * Math.PI * 2;
          const ph1 = ((j + 1) / lonN) * Math.PI * 2;
          const c0 = Math.cos(ph0), s0 = Math.sin(ph0);
          const c1 = Math.cos(ph1), s1 = Math.sin(ph1);

          const p00 = xform(rx * ct0 * c0, ry * st0, rz * ct0 * s0);
          const p10 = xform(rx * ct0 * c1, ry * st0, rz * ct0 * s1);
          const p11 = xform(rx * ct1 * c1, ry * st1, rz * ct1 * s1);
          const p01 = xform(rx * ct1 * c0, ry * st1, rz * ct1 * s0);

          const n00 = nform(ct0 * c0 / rx, st0 / ry, ct0 * s0 / rz);
          const n10 = nform(ct0 * c1 / rx, st0 / ry, ct0 * s1 / rz);
          const n11 = nform(ct1 * c1 / rx, st1 / ry, ct1 * s1 / rz);
          const n01 = nform(ct1 * c0 / rx, st1 / ry, ct1 * s0 / rz);

          // Subtle dorsal-ventral shading for lifelike volume
          const sA = 0.88 + 0.16 * st0, sB = 0.88 + 0.16 * st1;
          this.vert(p00[0], p00[1], p00[2], n00[0], n00[1], n00[2], r * sA, g * sA, b * sA, rough);
          this.vert(p10[0], p10[1], p10[2], n10[0], n10[1], n10[2], r * sA, g * sA, b * sA, rough);
          this.vert(p11[0], p11[1], p11[2], n11[0], n11[1], n11[2], r * sB, g * sB, b * sB, rough);

          this.vert(p00[0], p00[1], p00[2], n00[0], n00[1], n00[2], r * sA, g * sA, b * sA, rough);
          this.vert(p11[0], p11[1], p11[2], n11[0], n11[1], n11[2], r * sB, g * sB, b * sB, rough);
          this.vert(p01[0], p01[1], p01[2], n01[0], n01[1], n01[2], r * sB, g * sB, b * sB, rough);
        }
      }
    }
    limb(p0, p1, r0, r1, r, g, b, rough = 0.82, segs = 5) {
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      const len = Math.hypot(dx, dy, dz) || 1;
      const ax = dx / len, ay = dy / len, az = dz / len;
      let rx = Math.abs(ay) > 0.9 ? 1 : 0, ry = Math.abs(ay) > 0.9 ? 0 : 1, rz = 0;
      let bx = ay * rz - az * ry, by = az * rx - ax * rz, bz = ax * ry - ay * rx;
      const bl = Math.hypot(bx, by, bz) || 1;
      bx /= bl; by /= bl; bz /= bl;
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      for (let i = 0; i < segs; i++) {
        const t0 = (i / segs) * Math.PI * 2, t1 = ((i + 1) / segs) * Math.PI * 2;
        const n0x = bx * Math.cos(t0) + cx * Math.sin(t0), n0y = by * Math.cos(t0) + cy * Math.sin(t0), n0z = bz * Math.cos(t0) + cz * Math.sin(t0);
        const n1x = bx * Math.cos(t1) + cx * Math.sin(t1), n1y = by * Math.cos(t1) + cy * Math.sin(t1), n1z = bz * Math.cos(t1) + cz * Math.sin(t1);
        const a0 = [p0[0] + n0x * r0, p0[1] + n0y * r0, p0[2] + n0z * r0];
        const a1 = [p0[0] + n1x * r0, p0[1] + n1y * r0, p0[2] + n1z * r0];
        const b1 = [p1[0] + n1x * r1, p1[1] + n1y * r1, p1[2] + n1z * r1];
        const b0 = [p1[0] + n0x * r1, p1[1] + n0y * r1, p1[2] + n0z * r1];
        this.vert(a0[0], a0[1], a0[2], n0x, n0y, n0z, r, g, b, rough);
        this.vert(a1[0], a1[1], a1[2], n1x, n1y, n1z, r, g, b, rough);
        this.vert(b1[0], b1[1], b1[2], n1x, n1y, n1z, r, g, b, rough);
        this.vert(a0[0], a0[1], a0[2], n0x, n0y, n0z, r, g, b, rough);
        this.vert(b1[0], b1[1], b1[2], n1x, n1y, n1z, r, g, b, rough);
        this.vert(b0[0], b0[1], b0[2], n0x, n0y, n0z, r, g, b, rough);
      }
    }
    triFlat(a, b, c, r, g, bCol, rough = 0.78) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      this.vert(a[0], a[1], a[2], nx, ny, nz, r, g, bCol, rough);
      this.vert(b[0], b[1], b[2], nx, ny, nz, r, g, bCol, rough);
      this.vert(c[0], c[1], c[2], nx, ny, nz, r, g, bCol, rough);
    }
    trim() { return this.data.subarray(0, this.count * 10); }
  }

  // Footpath spline control points: overlook -> pier -> right cove -> villa!
  const PATH_PTS = [
    [-14, 29], [-10, 25], [-6.5, 20.5], [-3.5, 16.5],
    [3.5, 17.5], [13.5, 15.8], [23.5, 11.2], [30.5, 3.0],
    [31.5, -6.5], [27.5, -14.8], [21.0, -18.5], [18.0, -19.0]
  ];

  // Key landmarks
  const VILLA = { x: 18.0, z: -22.5, y: 2.35, yaw: -0.32 }; // Facing lake & overlook!
  const PIER = { x: -3.5, zStart: 16.8, zEnd: 2.2, halfW: 1.55, deckY: 0.72 };
  const BOAT = { x: -7.1, z: 5.2, yaw: 0.38 };

  class RealWorld {
    constructor(seed = 2026) {
      this.seed = seed;
      this.noiseA = new global.MCNoise.PerlinNoise(seed);
      this.noiseB = new global.MCNoise.PerlinNoise(seed + 1337);
      this.rng = global.MCNoise.mulberry32(seed ^ 0x5f3759df);

      // Solid cylindrical/box colliders for walking smoothly without clipping walls/trees
      this.colliders = [];
      // Warm emissive point lights (up to 8: pier lanterns, path lamps, villa porch & interior)
      this.pointLights = [];
      // Chimney top for animated rising smoke
      this.chimneyPos = [VILLA.x + 2.5, VILLA.y + 8.6, VILLA.z - 2.0];

      // Build static geometry buffers
      this.terrainMesh = this._buildTerrainMesh();
      this.waterMesh = this._buildWaterMesh();

      const opaque = new PropBuilder(65536);
      const canopy = new PropBuilder(65536);
      const flora = new PropBuilder(98304);
      const glass = new PropBuilder(2048);

      this._buildPier(opaque);
      this._buildVilla(opaque, glass);
      this._buildBoulders(opaque);
      this._buildForest(opaque, canopy);
      this._buildMeadowFlora(flora);
      this._buildLilyPads(flora);

      this.propOpaque = opaque.trim();
      this.propCanopy = canopy.trim();
      this.propFlora = flora.trim();
      this.propGlass = glass.trim();

      // Dynamic animated buffers (rebuilt smoothly each frame)
      this.boatBuilder = new PropBuilder(4096);
      this.entityBuilder = new EntityBuilder(12000);
      this.time = 0;

      // Initialize wildlife
      this._initWildlife();
      // Initialize atmospheric particle pool (smoke, pollen/fireflies, rain, water spray)
      this._initParticles();
      this.update(0.016, 0, 0, 12, { x: -10, y: 5, z: 25 });
    }

    // Distance to footpath polyline
    getPathFactor(x, z) {
      let minD = 999;
      for (let i = 0; i < PATH_PTS.length - 1; i++) {
        const ax = PATH_PTS[i][0], az = PATH_PTS[i][1];
        const bx = PATH_PTS[i + 1][0], bz = PATH_PTS[i + 1][1];
        const vx = bx - ax, vz = bz - az;
        const l2 = vx * vx + vz * vz;
        const t = clamp(((x - ax) * vx + (z - az) * vz) / (l2 || 1), 0, 1);
        const px = ax + vx * t, pz = az + vz * t;
        const d = Math.hypot(x - px, z - pz);
        if (d < minD) minD = d;
      }
      return 1.0 - smoothstep(1.05, 2.55, minD);
    }

    // Continuous Alpine Lake, Meadow & Mountain Heightfield
    getTerrainHeight(x, z) {
      const nA = this.noiseA, nB = this.noiseB;

      // Domain-warped grand sweeping alpine lake & western fjord arm (never a small oval pond!)
      const wx = x + nA.fbm2D(x * 0.024, z * 0.024, 2, 0.5, 2.0) * 13.0;
      const wz = z + nB.fbm2D(x * 0.024 + 19, z * 0.024 - 11, 2, 0.5, 2.0) * 10.5;
      const lx1 = (wx - 2.0) / 40.0;
      const lz1 = (wz + 7.5) / 24.5;
      const lakeR1 = Math.hypot(lx1, lz1);
      // Sweeping secondary alpine bay curving westward toward the mountain pass!
      const lx2 = (wx + 42.0) / 36.0;
      const lz2 = (wz + 14.0) / 18.0;
      const lakeR2 = Math.hypot(lx2, lz2);
      const lakeR = Math.min(lakeR1, lakeR2);

      // Gentle rolling valley floor & lakeside meadows
      const rolling =
        nA.fbm2D(x * 0.015, z * 0.015, 4, 0.5, 2.05) * 4.8 +
        nB.fbm2D(x * 0.045, z * 0.045, 3, 0.45, 2.1) * 1.15;

      // Carve organic lake basin with realistic shallow sandy shelf & deep sapphire center
      let h = 2.6 + rolling;
      const basinMask = 1.0 - smoothstep(0.68, 1.32, lakeR);
      const deepCenter = 1.0 - smoothstep(0.15, 0.96, lakeR);
      h = lerp(h, -0.55 + rolling * 0.25, basinMask);
      h -= deepCenter * 5.2;

      // Dramatic Jagged Swiss/Banff Alpine Mountain Range in background (-Z) & flanks
      const northDist = clamp((-z - 34.0) / 88.0, 0, 1.4);
      const sideDist = clamp((Math.hypot(x * 0.9, (z + 8) * 0.72) - 46.0) / 78.0, 0, 1.4);
      // Scenic sunlit valley pass near x = -14 so Golden Hour God Rays stream across the lake!
      const passDip = 1.0 - 0.56 * Math.exp(-Math.pow((x + 14.0) / 26.0, 2));
      const mtnMask = Math.max(Math.pow(northDist, 1.45) * passDip, Math.pow(sideDist, 1.65) * 0.76);

      if (mtnMask > 0.001) {
        // Ridged multifractal alpine peaks (sharp crests, eroded gullies!)
        const r1 = 1.0 - Math.abs(nA.noise2D(x * 0.017 + 4.2, z * 0.017 - 2.8));
        const r2 = 1.0 - Math.abs(nB.noise2D(x * 0.036 - 8.1, z * 0.036 + 5.5));
        const r3 = 1.0 - Math.abs(nA.noise2D(x * 0.075 + 1.5, z * 0.075 + 9.2));
        const ridge = r1 * r1 * 0.62 + r2 * r2 * 0.27 + r3 * r3 * 0.11;
        h += mtnMask * (16.0 + ridge * 46.0);
      }

      // Gently shape the Pier shoreline bank at (-3.5, 16.8) -> water at (-3.5, 11.0)
      const dPier = Math.hypot((x - PIER.x) / 6.5, (z - 15.8) / 5.5);
      if (dPier < 1.8) {
        const tPier = 1.0 - smoothstep(0.4, 1.75, dPier);
        const shoreSlope = clamp((z - 13.8) * 0.24, -1.3, 1.15);
        h = lerp(h, shoreSlope, tPier * 0.85);
      }

      // Sculpt scenic Overlook Knoll around spawn (-10, 25.5) so initial panorama frames lake + pier + villa + Alps
      const dSpawn = Math.hypot((x + 10.0) / 11.0, (z - 25.5) / 10.0);
      if (dSpawn < 1.6) {
        const tSp = 1.0 - smoothstep(0.35, 1.55, dSpawn);
        h = lerp(h, 3.05 + rolling * 0.22, tSp * 0.72);
      }

      // Level scenic lakeside peninsula terrace for the Glass-and-Timber Villa at (18, -22.5)
      const dVilla = Math.hypot((x - VILLA.x) / 10.5, (z - VILLA.z) / 9.2);
      if (dVilla < 1.7) {
        const tV = 1.0 - smoothstep(0.58, 1.55, dVilla);
        h = lerp(h, VILLA.y, tV);
      }

      // Subtle graded indent along the lakeside footpath
      const pf = this.getPathFactor(x, z);
      if (pf > 0.01 && h > 0.35) {
        h -= pf * 0.09;
      }

      return h;
    }

    getTerrainNormal(x, z) {
      const eps = 0.65;
      const hL = this.getTerrainHeight(x - eps, z);
      const hR = this.getTerrainHeight(x + eps, z);
      const hD = this.getTerrainHeight(x, z - eps);
      const hU = this.getTerrainHeight(x, z + eps);
      const nx = hL - hR, ny = 2.0 * eps, nz = hD - hU;
      const l = Math.hypot(nx, ny, nz) || 1;
      return [nx / l, ny / l, nz / l];
    }

    // Walkable surface height including Wooden Pier & Villa Terrace Deck!
    getGroundHeight(x, z) {
      let h = this.getTerrainHeight(x, z);
      // Wooden Lakeside Pier deck
      if (Math.abs(x - PIER.x) <= PIER.halfW + 0.15 && z >= PIER.zEnd - 0.15 && z <= PIER.zStart + 0.35) {
        h = Math.max(h, PIER.deckY);
      }
      // Villa outer wrap-around deck & entry steps (in villa local space)
      const dx = x - VILLA.x, dz = z - VILLA.z;
      const ca = Math.cos(-VILLA.yaw), sa = Math.sin(-VILLA.yaw);
      const lx = dx * ca + dz * sa;
      const lz = -dx * sa + dz * ca;
      if (Math.abs(lx) <= 6.8 && lz >= -5.2 && lz <= 6.8) {
        h = Math.max(h, VILLA.y + 0.62);
      }
      // Private stone lake dock in front of villa
      if (Math.abs(lx + 1.8) <= 2.3 && lz >= 6.8 && lz <= 10.2) {
        const stepT = clamp((lz - 6.8) / 3.4, 0, 1);
        h = Math.max(h, lerp(VILLA.y + 0.4, 0.55, stepT));
      }
      return h;
    }

    getSurfaceMaterial(x, z, footY) {
      if (footY < WATER_Y + 0.08 && this.getTerrainHeight(x, z) < WATER_Y + 0.05) {
        // Check not standing on pier
        if (!(Math.abs(x - PIER.x) <= PIER.halfW + 0.2 && z >= PIER.zEnd && z <= PIER.zStart + 0.3)) {
          return 'water';
        }
      }
      if (Math.abs(x - PIER.x) <= PIER.halfW + 0.2 && z >= PIER.zEnd - 0.2 && z <= PIER.zStart + 0.35) {
        return 'wood';
      }
      const dx = x - VILLA.x, dz = z - VILLA.z;
      const ca = Math.cos(-VILLA.yaw), sa = Math.sin(-VILLA.yaw);
      const lx = dx * ca + dz * sa, lz = -dx * sa + dz * ca;
      if (Math.abs(lx) <= 6.8 && lz >= -5.2 && lz <= 6.8) return 'wood';
      if (this.getPathFactor(x, z) > 0.38) return 'stone';
      const th = this.getTerrainHeight(x, z);
      const n = this.getTerrainNormal(x, z);
      if (th < 1.15) return 'sand';
      if (n[1] < 0.78 || th > 19.0) return 'stone';
      return 'grass';
    }

    resolveHorizontalCollision(x, z, y, radius = 0.42) {
      let rx = x, rz = z;
      // Keep inside scenic world perimeter
      const lim = WORLD_HALF - 16;
      rx = clamp(rx, -lim, lim);
      rz = clamp(rz, -lim, lim);

      // Villa main interior house walls (walk on deck around exterior!)
      const dx = rx - VILLA.x, dz = rz - VILLA.z;
      const ca = Math.cos(-VILLA.yaw), sa = Math.sin(-VILLA.yaw);
      let lx = dx * ca + dz * sa;
      let lz = -dx * sa + dz * ca;
      const hx = 4.95 + radius, hz = 3.55 + radius;
      if (y < VILLA.y + 6.5 && Math.abs(lx) < hx && lz > -3.95 - radius && lz < 3.15 + radius) {
        const penL = (hx) - Math.abs(lx);
        const penF = (3.15 + radius) - lz;
        const penB = lz - (-3.95 - radius);
        if (penL < penF && penL < penB) lx = lx >= 0 ? hx : -hx;
        else if (penF < penB) lz = 3.15 + radius;
        else lz = -3.95 - radius;
        const cb = Math.cos(VILLA.yaw), sb = Math.sin(VILLA.yaw);
        rx = VILLA.x + lx * cb + lz * sb;
        rz = VILLA.z - lx * sb + lz * cb;
      }

      // Smooth push-out from solid boulders & thick trunks
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        const ddx = rx - c.x, ddz = rz - c.z;
        const minR = c.r + radius;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 < minR * minR && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = (minR - d) / d;
          rx += ddx * push;
          rz += ddz * push;
        }
      }
      return { x: rx, z: rz };
    }

    // -------------------------------------------------------------------------
    // 1. CONTINUOUS TERRAIN MESH (184 x 184 -> 10 floats/vert: pos3, norm3, splat4)
    // -------------------------------------------------------------------------
    _buildTerrainMesh() {
      const N = GRID_N;
      const verts = new Float32Array((N + 1) * (N + 1) * 10);
      const step = (WORLD_HALF * 2) / N;

      for (let gz = 0; gz <= N; gz++) {
        const z = -WORLD_HALF + gz * step;
        for (let gx = 0; gx <= N; gx++) {
          const x = -WORLD_HALF + gx * step;
          const y = this.getTerrainHeight(x, z);
          const [nx, ny, nz] = this.getTerrainNormal(x, z);

          // Organic terrain splat weights: x=Grass, y=Sand/Shore, z=Alpine Cliff Rock, w=Footpath
          const nVar = this.noiseA.fbm2D(x * 0.06, z * 0.06, 2, 0.5, 2.0) * 0.55;
          const slope = 1.0 - ny;
          let rock = smoothstep(0.16, 0.34, slope + nVar * 0.06) + smoothstep(16.5, 26.0, y + nVar * 3.0) * 0.72;
          rock = clamp(rock, 0, 1);
          const sand = (1.0 - smoothstep(-0.35, 1.35 + nVar * 0.45, y)) * (1.0 - rock * 0.75);
          const path = y > 0.32 ? this.getPathFactor(x, z) * (1.0 - rock * 0.85) : 0.0;
          let grass = Math.max(0.0, 1.0 - sand - rock - path);
          const sum = grass + sand + rock + path || 1.0;

          const o = (gz * (N + 1) + gx) * 10;
          verts[o] = x; verts[o + 1] = y; verts[o + 2] = z;
          verts[o + 3] = nx; verts[o + 4] = ny; verts[o + 5] = nz;
          verts[o + 6] = grass / sum;
          verts[o + 7] = sand / sum;
          verts[o + 8] = rock / sum;
          verts[o + 9] = path / sum;
        }
      }

      const indices = new Uint32Array(N * N * 6);
      let k = 0;
      for (let gz = 0; gz < N; gz++) {
        for (let gx = 0; gx < N; gx++) {
          const i00 = gz * (N + 1) + gx;
          const i10 = i00 + 1;
          const i01 = i00 + (N + 1);
          const i11 = i01 + 1;
          indices[k++] = i00; indices[k++] = i01; indices[k++] = i10;
          indices[k++] = i10; indices[k++] = i01; indices[k++] = i11;
        }
      }
      return { verts, indices };
    }

    // Subdivided smooth lake water plane covering the entire basin & western fjord bay
    _buildWaterMesh() {
      const wn = 96;
      const minX = -96, maxX = 72, minZ = -58, maxZ = 34;
      const verts = new Float32Array((wn + 1) * (wn + 1) * 3);
      for (let gz = 0; gz <= wn; gz++) {
        const z = lerp(minZ, maxZ, gz / wn);
        for (let gx = 0; gx <= wn; gx++) {
          const x = lerp(minX, maxX, gx / wn);
          const o = (gz * (wn + 1) + gx) * 3;
          verts[o] = x; verts[o + 1] = WATER_Y; verts[o + 2] = z;
        }
      }
      const indices = new Uint32Array(wn * wn * 6);
      let k = 0;
      for (let gz = 0; gz < wn; gz++) {
        for (let gx = 0; gx < wn; gx++) {
          const i00 = gz * (wn + 1) + gx;
          indices[k++] = i00; indices[k++] = i00 + wn + 1; indices[k++] = i00 + 1;
          indices[k++] = i00 + 1; indices[k++] = i00 + wn + 1; indices[k++] = i00 + wn + 2;
        }
      }
      return { verts, indices };
    }

    // -------------------------------------------------------------------------
    // 2. WEATHERED WOODEN LAKESIDE PIER + BENCH + GLOWING LANTERN POSTS
    // -------------------------------------------------------------------------
    _buildPier(b) {
      const RT = global.RealTextures.RTEX;
      const px = PIER.x, hw = PIER.halfW, y = PIER.deckY;

      // Longitudinal stringer beams under deck
      b.box(px - hw + 0.28, y - 0.14, (PIER.zStart + PIER.zEnd) * 0.5, 0.12, 0.12, (PIER.zStart - PIER.zEnd) * 0.5, RT.WOOD, 0.6, 0, 0.65, 0.78);
      b.box(px + hw - 0.28, y - 0.14, (PIER.zStart + PIER.zEnd) * 0.5, 0.12, 0.12, (PIER.zStart - PIER.zEnd) * 0.5, RT.WOOD, 0.6, 0, 0.65, 0.78);
      b.box(px, y - 0.14, (PIER.zStart + PIER.zEnd) * 0.5, 0.10, 0.11, (PIER.zStart - PIER.zEnd) * 0.5, RT.WOOD, 0.6, 0, 0.62, 0.75);

      // Individual beveled wooden planks with micro-variation for genuine photoreal silhouette
      const plankStep = 0.34;
      let idx = 0;
      for (let z = PIER.zEnd + 0.16; z <= PIER.zStart; z += plankStep) {
        const jitterY = ((idx * 37) % 7 - 3) * 0.003;
        b.box(px, y - 0.035 + jitterY, z, hw, 0.04, 0.145, RT.WOOD, 0.55, 0, 0.80, 0.98);
        idx++;
      }

      // Round timber pilings standing down into the lakebed
      for (let z = PIER.zEnd + 0.35; z <= PIER.zStart - 0.4; z += 3.35) {
        for (const side of [-1, 1]) {
          const lx = px + side * (hw - 0.12);
          const bedY = Math.min(-0.6, this.getTerrainHeight(lx, z) - 0.5);
          const topY = (z < PIER.zEnd + 1.0 || Math.abs(z - 9.0) < 1.2) ? y + 1.05 : y + 0.58;
          b.cylinder([lx, bedY, z], [lx, topY, z], 0.14, 0.115, 8, RT.BARK, 0.45, 0.55, 0.94);
          // Cap block
          b.box(lx, topY + 0.03, z, 0.14, 0.04, 0.14, RT.WOOD, 1.2, 0, 0.85, 1.0);
        }
      }

      // Wooden lakeside bench near the end of the pier (facing the sunrise/Alps!)
      const bz = PIER.zEnd + 2.1, bx = px + 0.78;
      b.box(bx, y + 0.42, bz, 0.28, 0.045, 0.95, RT.WOOD, 0.8, 0, 0.82, 0.98);
      b.box(bx + 0.24, y + 0.76, bz, 0.04, 0.26, 0.95, RT.WOOD, 0.8, 0.08, 0.84, 1.0);
      b.box(bx, y + 0.20, bz - 0.72, 0.24, 0.20, 0.06, RT.STONE_WALL, 1.0, 0, 0.7, 0.88);
      b.box(bx, y + 0.20, bz + 0.72, 0.24, 0.20, 0.06, RT.STONE_WALL, 1.0, 0, 0.7, 0.88);

      // Glowing vintage dock lantern posts (cast real point lights + shimmer in water!)
      const addLampPost = (x, baseY, z, h = 2.15) => {
        b.cylinder([x, baseY, z], [x, baseY + h, z], 0.085, 0.06, 7, RT.ROOF, 0.6, 0.7, 0.9);
        // Overhanging bracket arm
        b.box(x, baseY + h - 0.05, z, 0.26, 0.045, 0.05, RT.ROOF, 1.0, 0, 0.8, 0.92);
        // Lantern roof cap
        b.box(x, baseY + h + 0.16, z, 0.20, 0.04, 0.20, RT.ROOF, 1.2, 0, 0.85, 0.95);
        // Glowing amber glass lantern core (flag = 3 -> HDR emissive!)
        b.box(x, baseY + h - 0.02, z, 0.14, 0.17, 0.14, RT.LANTERN, 1.0 / 0.28, 0, 1.0, 1.0, 3);
        this.pointLights.push({ x, y: baseY + h - 0.02, z, r: 15.5, intensity: 1.0 });
      };

      addLampPost(px + hw - 0.15, y, PIER.zEnd + 0.45, 2.05);
      addLampPost(px - hw + 0.15, y, PIER.zEnd + 7.2, 2.05);
      const shoreY = this.getTerrainHeight(px + 2.4, PIER.zStart + 0.6);
      addLampPost(px + 2.4, shoreY - 0.1, PIER.zStart + 0.6, 2.15);
      // Trail overlook lantern positioned neatly along the left edge so central lake vista is unobstructed!
      const ovY = this.getTerrainHeight(-12.6, 22.0);
      addLampPost(-12.6, ovY - 0.1, 22.0, 2.05);
    }

    // -------------------------------------------------------------------------
    // 3. MODERN-RUSTIC ALPINE GLASS-AND-TIMBER LAKESIDE VILLA
    // -------------------------------------------------------------------------
    _buildVilla(b, glass) {
      const RT = global.RealTextures.RTEX;
      const vx = VILLA.x, vy = VILLA.y, vz = VILLA.z, yaw = VILLA.yaw;
      const ca = Math.cos(yaw), sa = Math.sin(yaw);
      const toW = (lx, ly, lz) => [
        vx + lx * ca + lz * sa,
        vy + ly,
        vz - lx * sa + lz * ca
      ];
      const boxL = (lx, ly, lz, hx, hy, hz, tile, uv = 0.45, aoB = 0.80, aoT = 1.0, flag = 0, target = b) => {
        const p = toW(lx, ly, lz);
        target.box(p[0], p[1], p[2], hx, hy, hz, tile, uv, yaw, aoB, aoT, flag);
      };

      // 1. Dressed Natural Stone Foundation embedded solidly into lakeside slope
      boxL(0, -0.45, 0.6, 6.7, 1.05, 5.9, RT.STONE_WALL, 0.35, 0.55, 0.88);
      // Private stone terrace steps leading right down to lake water!
      for (let s = 0; s < 5; s++) {
        boxL(-1.8, 0.35 - s * 0.42, 6.8 + s * 0.72, 2.1, 0.28, 0.45, RT.STONE_WALL, 0.4, 0.65, 0.92);
      }

      // 2. Cantilevered Warm Cedar Wrap-Around Deck
      boxL(0, 0.56, 0.8, 6.95, 0.10, 6.15, RT.WOOD, 0.45, 0.78, 0.98);
      // Timber deck support columns reaching down to ground
      for (const sx of [-6.4, -2.2, 2.2, 6.4]) {
        const pBot = toW(sx, -2.2, 6.5);
        const pTop = toW(sx, 0.52, 6.5);
        b.cylinder(pBot, pTop, 0.16, 0.15, 8, RT.BARK, 0.4, 0.58, 0.85);
      }

      // Slender modern timber + dark steel deck railings (open at stone stair entry)
      const rail = (x0, z0, x1, z1) => {
        const p0 = toW(x0, 1.48, z0), p1 = toW(x1, 1.48, z1);
        b.cylinder(p0, p1, 0.055, 0.055, 6, RT.WOOD, 0.6, 0.85, 0.98);
        const m0 = toW(x0, 1.04, z0), m1 = toW(x1, 1.04, z1);
        b.cylinder(m0, m1, 0.028, 0.028, 5, RT.ROOF, 0.6, 0.8, 0.9);
        const len = Math.hypot(x1 - x0, z1 - z0);
        const posts = Math.max(2, Math.round(len / 2.2));
        for (let i = 0; i <= posts; i++) {
          const t = i / posts;
          const px = lerp(x0, x1, t), pz = lerp(z0, z1, t);
          b.cylinder(toW(px, 0.62, pz), toW(px, 1.50, pz), 0.05, 0.05, 6, RT.ROOF, 0.5, 0.75, 0.92);
        }
      };
      rail(-6.7, 6.6, -4.1, 6.6);
      rail(0.6, 6.6, 6.7, 6.6);
      rail(-6.7, -5.0, -6.7, 6.6);
      rail(6.7, -5.0, 6.7, 6.6);

      // 3. Main Architectural Timber & Stone Villa Body (Back Wall, Side Walls, Corner Piers)
      // Rear solid cedar wall
      boxL(0, 2.75, -3.75, 4.95, 2.15, 0.24, RT.WOOD, 0.35, 0.72, 0.96);
      // Left timber/stone side walls (framing panoramic side windows)
      boxL(-4.85, 2.75, -2.1, 0.22, 2.15, 1.55, RT.WOOD, 0.35, 0.74, 0.96);
      boxL(-4.85, 2.75, 2.4, 0.22, 2.15, 0.75, RT.STONE_WALL, 0.38, 0.74, 0.96);
      // Right timber/stone side walls
      boxL(4.85, 2.75, -2.1, 0.22, 2.15, 1.55, RT.WOOD, 0.35, 0.74, 0.96);
      boxL(4.85, 2.75, 2.4, 0.22, 2.15, 0.75, RT.STONE_WALL, 0.38, 0.74, 0.96);
      // Front lakeside facade architectural beams & timber mullions framing huge glass view!
      boxL(0, 4.78, 3.05, 5.05, 0.22, 0.24, RT.WOOD, 0.35, 0.75, 0.95);
      boxL(-4.75, 2.75, 3.05, 0.32, 2.15, 0.26, RT.WOOD, 0.4, 0.75, 0.95);
      boxL(4.75, 2.75, 3.05, 0.32, 2.15, 0.26, RT.WOOD, 0.4, 0.75, 0.95);
      boxL(-1.55, 2.75, 3.05, 0.14, 2.15, 0.18, RT.ROOF, 0.6, 0.78, 0.95);
      boxL(1.55, 2.75, 3.05, 0.14, 2.15, 0.18, RT.ROOF, 0.6, 0.78, 0.95);
      // Low stone wainscoting under front left & right panoramic windows
      boxL(-3.15, 1.02, 3.02, 1.50, 0.42, 0.20, RT.STONE_WALL, 0.45, 0.75, 0.92);
      boxL(3.15, 1.02, 3.02, 1.50, 0.42, 0.20, RT.STONE_WALL, 0.45, 0.75, 0.92);

      // 4. Cozy Warm Glowing Interior Room (flag = 4: warm amber interior radiance behind glass!)
      boxL(0, 2.65, -2.95, 4.45, 1.95, 0.10, RT.WOOD, 0.35, 0.95, 1.0, 4); // warm back wall
      boxL(0, 4.48, -0.3, 4.55, 0.10, 3.05, RT.WOOD, 0.35, 0.95, 1.0, 4);  // warm lit ceiling
      boxL(0, 0.72, -0.3, 4.55, 0.08, 3.15, RT.WOOD, 0.4, 0.85, 0.95, 4);  // warm oak floor
      // Horizontal sleek dark-steel window transoms + interior stone fireplace hearth for architectural depth!
      boxL(-3.15, 2.95, 3.05, 1.52, 0.06, 0.14, RT.ROOF, 0.6, 0.8, 0.95);
      boxL(3.15, 2.95, 3.05, 1.52, 0.06, 0.14, RT.ROOF, 0.6, 0.8, 0.95);
      boxL(0.0, 3.85, 3.05, 1.52, 0.07, 0.14, RT.ROOF, 0.6, 0.8, 0.95);
      boxL(2.85, 2.25, -2.25, 0.95, 1.55, 0.65, RT.STONE_WALL, 0.45, 0.72, 0.94); // cozy interior fireplace column!
      // Hanging warm modern pendant lamp inside the living room
      boxL(0, 3.65, 0.4, 0.36, 0.24, 0.36, RT.LANTERN, 1.0, 1.0, 1.0, 3);
      const interiorPos = toW(0, 3.2, 0.4);
      this.pointLights.push({ x: interiorPos[0], y: interiorPos[1], z: interiorPos[2], r: 19.0, intensity: 1.15 });

      // 5. True Angled Pitched Overhanging Dark Slate Shingle Roof (2 dramatic slopes + timber gable!)
      const ridgeH = 7.75, eaveH = 4.65, eaveX = 6.45, zFront = 4.65, zBack = -4.95;
      const roofQuad = (a, bP, c, d, tile, uMax, vMax, aoA = 0.86, aoB = 1.0) => {
        b.quad(toW(a[0], a[1], a[2]), toW(bP[0], bP[1], bP[2]), toW(c[0], c[1], c[2]), toW(d[0], d[1], d[2]),
          0, 0, uMax, vMax, tile, aoA, 0, 0, 0, aoB);
      };
      // Left roof slope (top + underside soffit)
      roofQuad([-eaveX, eaveH, zFront], [0, ridgeH, zFront], [0, ridgeH, zBack], [-eaveX, eaveH, zBack], RT.ROOF, 4.2, 5.0, 0.85, 1.0);
      roofQuad([0, ridgeH - 0.18, zFront], [-eaveX, eaveH - 0.18, zFront], [-eaveX, eaveH - 0.18, zBack], [0, ridgeH - 0.18, zBack], RT.WOOD, 3.2, 4.2, 0.58, 0.70);
      // Right roof slope (top + underside soffit)
      roofQuad([0, ridgeH, zFront], [eaveX, eaveH, zFront], [eaveX, eaveH, zBack], [0, ridgeH, zBack], RT.ROOF, 4.2, 5.0, 1.0, 0.85);
      roofQuad([eaveX, eaveH - 0.18, zFront], [0, ridgeH - 0.18, zFront], [0, ridgeH - 0.18, zBack], [eaveX, eaveH - 0.18, zBack], RT.WOOD, 3.2, 4.2, 0.70, 0.58);
      // Roof fascia trim beams
      boxL(0, ridgeH + 0.04, (zFront + zBack) * 0.5, 0.22, 0.16, (zFront - zBack) * 0.5 + 0.1, RT.ROOF, 0.5, 0.85, 1.0);

      // Front & Back Triangular Timber + Glass A-Frame Gables!
      const pGL = toW(-4.85, 4.78, -3.72), pGR = toW(4.85, 4.78, -3.72), pGT = toW(0, ridgeH - 0.25, -3.72);
      const gU = [pGR[0] - pGL[0], pGR[1] - pGL[1], pGR[2] - pGL[2]];
      const gV = [pGT[0] - pGL[0], pGT[1] - pGL[1], pGT[2] - pGL[2]];
      let gnx = gU[1] * gV[2] - gU[2] * gV[1], gny = gU[2] * gV[0] - gU[0] * gV[2], gnz = gU[0] * gV[1] - gU[1] * gV[0];
      const gl = Math.hypot(gnx, gny, gnz) || 1;
      gnx /= gl; gny /= gl; gnz /= gl;
      // Back solid gable
      b.tri([pGL[0], pGL[1], pGL[2], 0, 0, -gnx, -gny, -gnz], [pGT[0], pGT[1], pGT[2], 1.5, 1.4, -gnx, -gny, -gnz], [pGR[0], pGR[1], pGR[2], 3, 0, -gnx, -gny, -gnz], RT.WOOD, 0.82, 0.96, 0.82);
      // Front dramatic glass-and-timber A-frame gable window!
      const fGL = toW(-4.65, 4.82, 3.04), fGR = toW(4.65, 4.82, 3.04), fGT = toW(0, ridgeH - 0.35, 3.04);
      glass.tri([fGL[0], fGL[1], fGL[2], 0, 0, gnx, gny, gnz], [fGR[0], fGR[1], fGR[2], 2, 0, gnx, gny, gnz], [fGT[0], fGT[1], fGT[2], 1, 1, gnx, gny, gnz], RT.LANTERN, 1, 1, 1, 0);
      // Heavy front timber porch columns supporting overhanging roof eaves
      for (const sx of [-5.2, 5.2]) {
        b.cylinder(toW(sx, 0.62, 4.25), toW(sx, 5.15, 4.25), 0.17, 0.16, 8, RT.WOOD, 0.45, 0.72, 0.94);
      }

      // 6. Tall Dressed Stone Chimney (emits animated rising smoke wisps!)
      boxL(3.2, 4.55, -2.1, 0.78, 4.05, 0.78, RT.STONE_WALL, 0.4, 0.74, 0.98);
      boxL(3.2, 8.70, -2.1, 0.90, 0.14, 0.90, RT.ROOF, 0.8, 0.85, 1.0);
      this.chimneyPos = toW(3.2, 8.95, -2.1);

      // 7. Panoramic Floor-to-Ceiling Reflective Architectural Glass Windows (separate translucent pass!)
      // Front panoramic windows (3 large bays)
      boxL(-3.15, 3.02, 3.04, 1.46, 1.56, 0.03, RT.LANTERN, 1.0, 1, 1, 0, glass);
      boxL(0.0, 2.75, 3.04, 1.42, 1.98, 0.03, RT.LANTERN, 1.0, 1, 1, 0, glass);
      boxL(3.15, 3.02, 3.04, 1.46, 1.56, 0.03, RT.LANTERN, 1.0, 1, 1, 0, glass);
      // Side panoramic glass windows
      boxL(-4.85, 2.85, 0.55, 0.03, 1.65, 1.08, RT.LANTERN, 1.0, 1, 1, 0, glass);
      boxL(4.85, 2.85, 0.55, 0.03, 1.65, 1.08, RT.LANTERN, 1.0, 1, 1, 0, glass);

      // 8. Warm Brass Porch & Private Dock Lanterns (glowing amber reflections on the lake!)
      const villaLamp = (lx, ly, lz, rad = 16.0) => {
        boxL(lx, ly + 0.18, lz, 0.18, 0.04, 0.18, RT.ROOF, 1.0, 0.85, 0.95);
        boxL(lx, ly, lz, 0.13, 0.18, 0.13, RT.LANTERN, 1.0 / 0.26, 1.0, 1.0, 3);
        const w = toW(lx, ly, lz);
        this.pointLights.push({ x: w[0], y: w[1], z: w[2], r: rad, intensity: 1.05 });
      };
      villaLamp(-5.2, 3.35, 4.52, 17.0);
      villaLamp(5.2, 3.35, 4.52, 17.0);
      // Private dock lantern right by water's edge!
      const dockBase = toW(-3.6, 0.2, 8.8);
      b.cylinder([dockBase[0], dockBase[1] - 0.8, dockBase[2]], [dockBase[0], dockBase[1] + 2.0, dockBase[2]], 0.08, 0.06, 7, RT.ROOF, 0.5, 0.72, 0.9);
      b.box(dockBase[0], dockBase[1] + 2.0, dockBase[2], 0.13, 0.17, 0.13, RT.LANTERN, 3.8, 0, 1.0, 1.0, 3);
      this.pointLights.push({ x: dockBase[0], y: dockBase[1] + 2.0, z: dockBase[2], r: 15.0, intensity: 0.95 });
    }

    // -------------------------------------------------------------------------
    // 4. SCULPTED SMOOTH MOSSY BOULDERS ALONG SHORELINE & ALPINE MEADOWS
    // -------------------------------------------------------------------------
    _buildBoulders(b) {
      const RT = global.RealTextures.RTEX;
      const rng = this.rng;

      const addBoulder = (cx, cz, rx, ry, rz, seed) => {
        const gy = this.getTerrainHeight(cx, cz);
        const cy = gy + ry * 0.36;
        const latN = 6, lonN = 9;
        const pOf = (th, ph) => {
          const ct = Math.cos(th), st = Math.sin(th), cp = Math.cos(ph), sp = Math.sin(ph);
          const dx = ct * cp, dy = st, dz = ct * sp;
          const disp = 0.82 + 0.34 * this.noiseB.fbm2D(dx * 1.9 + seed, dz * 1.9 + dy * 1.5 - seed, 3, 0.5, 2.0);
          const flatBot = dy < -0.35 ? 0.78 : 1.0;
          return [cx + dx * rx * disp, cy + dy * ry * disp * flatBot, cz + dz * rz * disp, dx, dy, dz];
        };
        for (let i = 0; i < latN; i++) {
          const th0 = -Math.PI * 0.5 + (i / latN) * Math.PI;
          const th1 = -Math.PI * 0.5 + ((i + 1) / latN) * Math.PI;
          for (let j = 0; j < lonN; j++) {
            const ph0 = (j / lonN) * Math.PI * 2;
            const ph1 = ((j + 1) / lonN) * Math.PI * 2;
            const a = pOf(th0, ph0), bp = pOf(th0, ph1), c = pOf(th1, ph1), d = pOf(th1, ph0);
            const u0 = j / lonN * 2, u1 = (j + 1) / lonN * 2, v0 = i / latN * 1.5, v1 = (i + 1) / latN * 1.5;
            const ao0 = clamp(0.55 + (i / latN) * 0.45, 0.5, 1.0);
            const ao1 = clamp(0.55 + ((i + 1) / latN) * 0.45, 0.5, 1.0);
            b.tri([a[0], a[1], a[2], u0, v0, a[3], a[4], a[5]], [bp[0], bp[1], bp[2], u1, v0, bp[3], bp[4], bp[5]], [c[0], c[1], c[2], u1, v1, c[3], c[4], c[5]], RT.ROCK, ao0, ao0, ao1);
            b.tri([a[0], a[1], a[2], u0, v0, a[3], a[4], a[5]], [c[0], c[1], c[2], u1, v1, c[3], c[4], c[5]], [d[0], d[1], d[2], u0, v1, d[3], d[4], d[5]], RT.ROCK, ao0, ao1, ao1);
          }
        }
        if (rx > 0.85) this.colliders.push({ x: cx, z: cz, r: Math.max(rx, rz) * 0.72 });
      };

      // Hero shoreline boulder clusters framing foreground & lakeside coves
      const heroRocks = [
        [-14.5, 18.2, 1.65, 1.05, 1.35], [-16.2, 16.5, 1.15, 0.78, 0.95],
        [4.8, 13.8, 1.45, 0.88, 1.25], [6.4, 12.6, 0.95, 0.62, 0.85],
        [-21.5, 6.2, 2.3, 1.45, 1.85], [-24.0, -9.5, 2.6, 1.65, 2.1],
        [27.5, -13.0, 1.8, 1.15, 1.5], [10.8, -22.5, 1.65, 0.95, 1.4],
        [34.0, 8.5, 2.1, 1.35, 1.75], [-13.5, -27.5, 2.4, 1.5, 1.9]
      ];
      for (let i = 0; i < heroRocks.length; i++) {
        const r = heroRocks[i];
        addBoulder(r[0], r[1], r[2], r[3], r[4], i * 4.7 + 1.3);
      }
      for (let i = 0; i < 42; i++) {
        const x = (rng() - 0.5) * 165, z = (rng() - 0.5) * 165;
        const h = this.getTerrainHeight(x, z);
        if (h < -0.25 || h > 22) continue;
        if (this.getPathFactor(x, z) > 0.15) continue;
        if (Math.hypot(x - VILLA.x, z - VILLA.z) < 12) continue;
        if (Math.hypot(x + 10, z - 25.5) < 6) continue;
        const s = 0.65 + rng() * 1.45;
        addBoulder(x, z, s * (0.9 + rng() * 0.4), s * (0.55 + rng() * 0.35), s * (0.9 + rng() * 0.4), i * 3.1 + 19.2);
      }
    }

    // -------------------------------------------------------------------------
    // 5. ORGANIC MULTI-LAYERED ALPINE PINE & BROADLEAF OAK FORESTS (ZERO BLOCKS!)
    // -------------------------------------------------------------------------
    _buildForest(opaque, canopy) {
      const RT = global.RealTextures.RTEX;
      const rng = this.rng;

      // Helper: place an angled 3D foliage card centered at (cx, cy, cz)
      const foliageCard = (cx, cy, cz, hw, hh, yaw, pitch, roll, tile, aoInner, aoOuter, wind) => {
        const cyw = Math.cos(yaw), syw = Math.sin(yaw);
        const cp = Math.cos(pitch), sp = Math.sin(pitch);
        const cr = Math.cos(roll), sr = Math.sin(roll);
        const rot = (lx, ly, lz) => {
          // roll Z -> pitch X -> yaw Y
          const rx = lx * cr - ly * sr, ry = lx * sr + ly * cr;
          const px = rx, py = ry * cp - lz * sp, pz = ry * sp + lz * cp;
          return [cx + px * cyw + pz * syw, cy + py, cz - px * syw + pz * cyw];
        };
        const p0 = rot(-hw, -hh, 0), p1 = rot(hw, -hh, 0), p2 = rot(hw, hh, 0), p3 = rot(-hw, hh, 0);
        // Outward sunlit normal blended slightly upward for lush volumetric lighting!
        const n = rot(0, 0.35, 1.0);
        let nx = n[0] - cx, ny = n[1] - cy, nz = n[2] - cz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;

        canopy.vert(p0[0], p0[1], p0[2], 0, 1, nx, ny, nz, tile, aoInner, 1, wind * 0.7);
        canopy.vert(p1[0], p1[1], p1[2], 1, 1, nx, ny, nz, tile, aoInner, 1, wind * 0.7);
        canopy.vert(p2[0], p2[1], p2[2], 1, 0, nx, ny, nz, tile, aoOuter, 1, wind);
        canopy.vert(p0[0], p0[1], p0[2], 0, 1, nx, ny, nz, tile, aoInner, 1, wind * 0.7);
        canopy.vert(p2[0], p2[1], p2[2], 1, 0, nx, ny, nz, tile, aoOuter, 1, wind);
        canopy.vert(p3[0], p3[1], p3[2], 0, 0, nx, ny, nz, tile, aoOuter, 1, wind);
      };

      const addPine = (x, z, scale) => {
        const gy = this.getTerrainHeight(x, z);
        const h = (9.2 + rng() * 5.8) * scale;
        const leanX = (rng() - 0.5) * 0.45;
        const leanZ = (rng() - 0.5) * 0.45;
        const rBase = 0.28 * scale;

        // Multi-segment gently leaning tapered pine trunk (ends cleanly inside spire crown!)
        const p0 = [x, gy - 0.7, z];
        const p1 = [x + leanX * 0.35, gy + h * 0.40, z + leanZ * 0.35];
        const p2 = [x + leanX * 0.85, gy + h * 0.82, z + leanZ * 0.85];
        opaque.cylinder(p0, p1, rBase * 1.25, rBase * 0.72, 7, RT.BARK, 0.38, 0.52, 0.78);
        opaque.cylinder(p1, p2, rBase * 0.72, rBase * 0.12, 6, RT.BARK, 0.38, 0.78, 0.90);
        this.colliders.push({ x, z, r: rBase * 1.15 });

        // 10-12 thick overlapping conical spruce skirts (full-bodied real alpine conifer silhouette!)
        const tiers = 10 + ((rng() * 3) | 0);
        for (let t = 0; t < tiers; t++) {
          const frac = t / (tiers - 1);
          const ty = gy + lerp(h * 0.15, h * 0.95, frac);
          const tx = x + leanX * frac;
          const tz = z + leanZ * frac;
          const radius = lerp(3.1, 0.48, Math.pow(frac, 0.88)) * scale;
          const cards = t < tiers - 2 ? 6 : 4;
          const aoIn = lerp(0.50, 0.82, frac);
          const aoOut = lerp(0.84, 1.0, frac);

          for (let c = 0; c < cards; c++) {
            const ang = (c / cards) * Math.PI * 2 + t * 0.88 + (rng() - 0.5) * 0.38;
            const bx = tx + Math.cos(ang) * radius * 0.42;
            const bz = tz + Math.sin(ang) * radius * 0.42;
            // Steep natural spruce cone pitch (0.48..0.68 rad) so fronds overlap tightly with zero bare gaps!
            const droop = 0.48 + rng() * 0.22;
            foliageCard(bx, ty - radius * 0.18 + (rng() - 0.5) * 0.25, bz, radius * 0.88, radius * 0.92, ang + Math.PI * 0.5, droop, (rng() - 0.5) * 0.28, RT.PINE_BOUGH, aoIn, aoOut, 0.18 + frac * 0.42);
          }
        }
        // Lush tapered spire crown completely wrapping trunk tip
        const apex = [x + leanX, gy + h * 0.98, z + leanZ];
        for (let k = 0; k < 3; k++) {
          foliageCard(apex[0], apex[1], apex[2], 0.85 * scale, 1.25 * scale, k * 1.047 + rng() * 0.4, 0.12, 0, RT.PINE_BOUGH, 0.78, 1.0, 0.58);
        }
      };

      const addOak = (x, z, scale) => {
        const gy = this.getTerrainHeight(x, z);
        const h = (5.8 + rng() * 3.0) * scale;
        const leanX = (rng() - 0.5) * 0.9;
        const leanZ = (rng() - 0.5) * 0.9;
        const rBase = 0.38 * scale;

        const p0 = [x, gy - 0.65, z];
        const pMid = [x + leanX * 0.4, gy + h * 0.48, z + leanZ * 0.4];
        const pTop = [x + leanX, gy + h * 0.82, z + leanZ];
        opaque.cylinder(p0, pMid, rBase * 1.32, rBase * 0.78, 8, RT.BARK, 0.35, 0.52, 0.80);
        opaque.cylinder(pMid, pTop, rBase * 0.78, rBase * 0.45, 7, RT.BARK, 0.35, 0.78, 0.90);
        this.colliders.push({ x, z, r: rBase * 1.15 });

        // 4 spreading gnarled primary limbs with lush multi-angle broadleaf bouquets!
        const limbs = 4;
        const centers = [[pTop[0], gy + h * 1.02, pTop[2], 2.55 * scale]];
        for (let l = 0; l < limbs; l++) {
          const ang = (l / limbs) * Math.PI * 2 + rng() * 0.7;
          const reach = (1.9 + rng() * 1.1) * scale;
          const ly = gy + h * (0.80 + rng() * 0.24);
          const tip = [pMid[0] + Math.cos(ang) * reach, ly, pMid[2] + Math.sin(ang) * reach];
          opaque.cylinder(pMid, tip, rBase * 0.48, rBase * 0.18, 6, RT.BARK, 0.45, 0.74, 0.90);
          centers.push([tip[0], tip[1] + 0.55 * scale, tip[2], (1.95 + rng() * 0.6) * scale]);
        }

        // Lush intersecting organic broadleaf clusters around each limb tip
        for (let ci = 0; ci < centers.length; ci++) {
          const [cx, cy, cz, rad] = centers[ci];
          const numCards = ci === 0 ? 7 : 5;
          for (let k = 0; k < numCards; k++) {
            const a = (k / numCards) * Math.PI * 2 + rng() * 0.8;
            const d = rad * (0.18 + rng() * 0.42);
            const px = cx + Math.cos(a) * d;
            const py = cy + (rng() - 0.35) * rad * 0.55;
            const pz = cz + Math.sin(a) * d;
            const sz = rad * (0.62 + rng() * 0.32);
            foliageCard(px, py, pz, sz, sz * 0.92, a + (rng() - 0.5) * 0.9, (rng() - 0.5) * 0.95, (rng() - 0.5) * 0.6, RT.OAK_BRANCH, 0.56, 1.0, 0.38 + rng() * 0.32);
          }
        }
      };

      // Hero framing trees (hand-placed for postcard-worthy initial vista!)
      addOak(-17.8, 22.8, 1.15);   // Graceful overhanging oak framing the left foreground
      addPine(-24.0, 16.5, 1.15);
      addPine(-27.5, 8.5, 1.25);
      addOak(11.5, 20.5, 1.05);    // Framing right foreground without blocking lake or villa
      addPine(32.5, -18.5, 1.22);  // Tall alpine pine beside the villa
      addPine(28.0, -29.0, 1.32);  // Framing behind the villa
      addPine(8.5, -29.5, 1.18);
      addOak(28.5, -5.5, 1.05);

      // Procedural forest wrap around lake coves, rolling meadows & alpine foothills (~142 trees!)
      let placed = 0, tries = 0;
      while (placed < 142 && tries < 2200) {
        tries++;
        const x = (rng() - 0.5) * 215;
        const z = (rng() - 0.5) * 205 - 8;
        const h = this.getTerrainHeight(x, z);
        if (h < 1.25 || h > 22.5) continue;
        const n = this.getTerrainNormal(x, z);
        if (n[1] < 0.72) continue;
        if (this.getPathFactor(x, z) > 0.08) continue;
        // Keep sightline corridor from Overlook (-10, 25.5) across Pier & Lake to Villa (18, -22.5) crystal clear!
        if (x > -15.5 && x < 11.0 && z > 10.0 && z < 30.0) continue;
        if (Math.hypot(x - VILLA.x, z - VILLA.z) < 11.8) continue;
        // Keep foreground lakeside lawn breathable
        if (x > -12 && x < 26 && z > 12 && z < 23) continue;

        const isPine = h > 6.5 || z < -22 || rng() < 0.66;
        const sc = 0.85 + rng() * 0.52;
        if (isPine) addPine(x, z, sc);
        else addOak(x, z, sc);
        placed++;
      }
    }

    // -------------------------------------------------------------------------
    // 6. SWAYING WILD MEADOW GRASS & VIBRANT WILDFLOWERS (~3,200 CROSS-TUFTS)
    // -------------------------------------------------------------------------
    _buildMeadowFlora(flora) {
      const RT = global.RealTextures.RTEX;
      const rng = this.rng;

      const addTuft = (x, z, h, w, tile) => {
        const gy = this.getTerrainHeight(x, z) - 0.05;
        const a0 = rng() * Math.PI;
        for (let k = 0; k < 2; k++) {
          const ang = a0 + k * (Math.PI * 0.5 + (rng() - 0.5) * 0.25);
          const dx = Math.cos(ang) * w * 0.5, dz = Math.sin(ang) * w * 0.5;
          const p0 = [x - dx, gy, z - dz];
          const p1 = [x + dx, gy, z + dz];
          const p2 = [x + dx, gy + h, z + dz];
          const p3 = [x - dx, gy + h, z - dz];
          // Upward-biased normal so grass blends smoothly with terrain lighting (zero dark vertical cross seams!)
          const nx = -Math.sin(ang) * 0.22, ny = 0.96, nz = Math.cos(ang) * 0.22;
          flora.vert(p0[0], p0[1], p0[2], 0, 1, nx, ny, nz, tile, 0.58, 2, 0.0);
          flora.vert(p1[0], p1[1], p1[2], 1, 1, nx, ny, nz, tile, 0.58, 2, 0.0);
          flora.vert(p2[0], p2[1], p2[2], 1, 0, nx, ny, nz, tile, 1.0, 2, 1.0);
          flora.vert(p0[0], p0[1], p0[2], 0, 1, nx, ny, nz, tile, 0.58, 2, 0.0);
          flora.vert(p2[0], p2[1], p2[2], 1, 0, nx, ny, nz, tile, 1.0, 2, 1.0);
          flora.vert(p3[0], p3[1], p3[2], 0, 0, nx, ny, nz, tile, 1.0, 2, 1.0);
        }
      };

      // Dense rich meadow grass & wildflower carpet around overlook, shores, and villa lawn
      let count = 0, tries = 0;
      while (count < 3100 && tries < 14000) {
        tries++;
        // Concentrate ~55% within scenic foreground/midground radius for hyper-lush close-up detail
        const near = rng() < 0.58;
        const x = near ? (-6 + (rng() - 0.5) * 84) : ((rng() - 0.5) * 168);
        const z = near ? (6 + (rng() - 0.5) * 76) : ((rng() - 0.5) * 158);
        const y = this.getTerrainHeight(x, z);
        if (y < 0.72 || y > 13.5) continue;
        const n = this.getTerrainNormal(x, z);
        if (n[1] < 0.84) continue;
        if (this.getPathFactor(x, z) > 0.28) continue;
        if (Math.hypot(x - VILLA.x, z - VILLA.z) < 7.2) continue;

        const isFlower = rng() < 0.24;
        const h = isFlower ? (0.48 + rng() * 0.36) : (0.42 + rng() * 0.52);
        const w = 0.52 + rng() * 0.44;
        addTuft(x, z, h, w, isFlower ? RT.WILDFLOWERS : RT.GRASS_TUFT);
        count++;
      }
    }

    // -------------------------------------------------------------------------
    // 7. FLOATING LILY PADS WITH PINK LOTUS BLOSSOMS
    // -------------------------------------------------------------------------
    _buildLilyPads(flora) {
      const RT = global.RealTextures.RTEX;
      const rng = this.rng;
      const clusters = [
        [-11.5, 9.5, 11], [4.5, 9.8, 9], [-18.5, -1.5, 10],
        [23.0, -7.0, 9], [10.5, -15.5, 8], [-6.5, 11.8, 7]
      ];
      for (const [cx, cz, cnt] of clusters) {
        for (let i = 0; i < cnt; i++) {
          const x = cx + (rng() - 0.5) * 6.5;
          const z = cz + (rng() - 0.5) * 5.8;
          if (this.getTerrainHeight(x, z) > -0.18) continue;
          const s = 0.28 + rng() * 0.26;
          const ang = rng() * Math.PI * 2;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const pt = (lx, lz) => [x + lx * ca - lz * sa, WATER_Y + 0.032, z + lx * sa + lz * ca];
          const p0 = pt(-s, -s), p1 = pt(s, -s), p2 = pt(s, s), p3 = pt(-s, s);
          flora.vert(p0[0], p0[1], p0[2], 0, 0, 0, 1, 0, RT.LILY_PAD, 0.95, 5, 1.0);
          flora.vert(p1[0], p1[1], p1[2], 1, 0, 0, 1, 0, RT.LILY_PAD, 0.95, 5, 1.0);
          flora.vert(p2[0], p2[1], p2[2], 1, 1, 0, 1, 0, RT.LILY_PAD, 0.95, 5, 1.0);
          flora.vert(p0[0], p0[1], p0[2], 0, 0, 0, 1, 0, RT.LILY_PAD, 0.95, 5, 1.0);
          flora.vert(p2[0], p2[1], p2[2], 1, 1, 0, 1, 0, RT.LILY_PAD, 0.95, 5, 1.0);
          flora.vert(p3[0], p3[1], p3[2], 0, 1, 0, 1, 0, RT.LILY_PAD, 0.95, 5, 1.0);
        }
      }
    }

    // -------------------------------------------------------------------------
    // 8. ANIMATED WILDLIFE (GRAZING ALPINE DEER & SOARING BIRDS) + PARTICLES
    // -------------------------------------------------------------------------
    _initWildlife() {
      const rng = this.rng;
      this.deer = [
        { x: 16.5, z: 16.2, yaw: -1.1, homeX: 17, homeZ: 16, phase: 0.4, speed: 0.85, state: 'graze', timer: 4.5, stag: true },
        { x: 19.2, z: 14.5, yaw: -1.8, homeX: 19, homeZ: 14, phase: 1.9, speed: 0.78, state: 'walk', timer: 6.2, stag: false },
        { x: -24.5, z: 14.5, yaw: 0.7, homeX: -24, homeZ: 14, phase: 3.1, speed: 0.80, state: 'graze', timer: 5.0, stag: true },
        { x: 31.0, z: 2.5, yaw: 2.1, homeX: 31, homeZ: 2, phase: 4.4, speed: 0.75, state: 'walk', timer: 7.5, stag: false },
        { x: -16.5, z: -29.0, yaw: 0.3, homeX: -16, homeZ: -29, phase: 5.2, speed: 0.82, state: 'graze', timer: 6.0, stag: true }
      ];
      this.birds = [];
      for (let i = 0; i < 14; i++) {
        this.birds.push({
          cx: (rng() - 0.5) * 48,
          cz: -10 + (rng() - 0.5) * 44,
          rad: 16 + rng() * 26,
          alt: 18 + rng() * 19,
          ang: rng() * Math.PI * 2,
          angSpeed: (0.14 + rng() * 0.14) * (rng() < 0.5 ? 1 : -1),
          flapPhase: rng() * Math.PI * 2,
          flapSpeed: 5.5 + rng() * 2.8,
          size: 0.62 + rng() * 0.38
        });
      }
    }

    _initParticles() {
      this.maxParticles = 900;
      this.particles = [];
      this.particleData = new Float32Array(this.maxParticles * 8); // pos3, size1, rgba4
      this.particleCount = 0;
      this.smokeTimer = 0;
      this.moteTimer = 0;
      this.rainTimer = 0;
    }

    spawnWaterSplash(x, y, z, count = 8) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= this.maxParticles) break;
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 1.8;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 0.5,
          y: y + 0.08,
          z: z + (Math.random() - 0.5) * 0.5,
          vx: Math.cos(ang) * spd,
          vy: 1.4 + Math.random() * 2.1,
          vz: Math.sin(ang) * spd,
          life: 0, maxLife: 0.45 + Math.random() * 0.35,
          size: 0.10 + Math.random() * 0.10,
          r: 0.82, g: 0.94, b: 1.0, a: 0.72,
          kind: 'splash'
        });
      }
    }

    // Rebuild dynamic animated geometry (Bobbing Rowboat, Grazing Deer, Soaring Birds, Atmospheric Particles)
    update(dt, weather = 0, timeOfDay = 0.25, playerPos = null) {
      this.time += dt;
      const t = this.time;
      const isNight = timeOfDay < 0.22 || timeOfDay > 0.78;
      const isRain = weather === 2;

      // 1. Rebuild Gently Bobbing Mahogany Rowboat beside the Pier
      this._buildDynamicBoat(t, isRain ? 1.8 : 1.0);

      // 2. Update & Rebuild Grazing Deer + Soaring Alpine Birds
      const eb = this.entityBuilder;
      eb.reset();

      for (let i = 0; i < this.deer.length; i++) {
        const d = this.deer[i];
        d.timer -= dt;
        if (d.timer <= 0) {
          if (d.state === 'graze') {
            d.state = 'walk';
            d.timer = 4.0 + Math.random() * 5.0;
            // Steer smoothly around home meadow
            const toHome = Math.atan2(d.homeX - d.x, d.homeZ - d.z);
            d.yaw = Math.hypot(d.x - d.homeX, d.z - d.homeZ) > 9 ? toHome + (Math.random() - 0.5) * 0.7 : d.yaw + (Math.random() - 0.5) * 1.8;
          } else {
            d.state = 'graze';
            d.timer = 3.5 + Math.random() * 5.5;
          }
        }
        if (d.state === 'walk') {
          const nx = d.x + Math.sin(d.yaw) * d.speed * dt;
          const nz = d.z + Math.cos(d.yaw) * d.speed * dt;
          const nh = this.getTerrainHeight(nx, nz);
          if (nh > 0.9 && nh < 12.0 && Math.hypot(nx - VILLA.x, nz - VILLA.z) > 9.5) {
            d.x = nx; d.z = nz;
            d.phase += dt * 4.8;
          } else {
            d.yaw += 1.6;
          }
        } else {
          d.phase += dt * 0.9;
        }
        this._drawDeer(eb, d, t);
      }

      for (let i = 0; i < this.birds.length; i++) {
        const bd = this.birds[i];
        bd.ang += bd.angSpeed * dt;
        bd.flapPhase += bd.flapSpeed * dt;
        const bx = bd.cx + Math.cos(bd.ang) * bd.rad;
        const bz = bd.cz + Math.sin(bd.ang) * bd.rad;
        const by = bd.alt + Math.sin(bd.ang * 2.0 + i) * 1.8;
        const vx = -Math.sin(bd.ang) * bd.angSpeed;
        const vz = Math.cos(bd.ang) * bd.angSpeed;
        const yaw = Math.atan2(vx, vz);
        // Glide periodically, flap smoothly
        const glide = Math.sin(t * 0.55 + i * 1.7) > 0.25;
        const wingAngle = glide ? 0.14 : Math.sin(bd.flapPhase) * 0.58;
        this._drawBird(eb, bx, by, bz, yaw, wingAngle, bd.size);
      }

      // 3. Update & Spawn Atmospheric Particles (Chimney Smoke, Sunlit Pollen / Night Fireflies, Rain Streaks)
      const cam = playerPos || { x: -10, y: 5, z: 25 };

      // Chimney smoke wisps rising gracefully into alpine breeze
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0 && this.particles.length < this.maxParticles) {
        this.smokeTimer = 0.24;
        this.particles.push({
          x: this.chimneyPos[0] + (Math.random() - 0.5) * 0.25,
          y: this.chimneyPos[1],
          z: this.chimneyPos[2] + (Math.random() - 0.5) * 0.25,
          vx: 0.45 + Math.random() * 0.35,
          vy: 0.85 + Math.random() * 0.45,
          vz: 0.18 + Math.random() * 0.25,
          life: 0, maxLife: 6.5 + Math.random() * 3.0,
          size: 0.42, r: 0.84, g: 0.86, b: 0.90, a: 0.34,
          kind: 'smoke'
        });
      }

      // Sunlit golden pollen / floating forest motes (day) or glowing fireflies (twilight/night)!
      this.moteTimer -= dt;
      if (this.moteTimer <= 0 && !isRain && this.particles.length < this.maxParticles - 120) {
        this.moteTimer = isNight ? 0.08 : 0.14;
        const px = cam.x + (Math.random() - 0.5) * 42;
        const pz = cam.z + (Math.random() - 0.5) * 42;
        const gy = Math.max(WATER_Y + 0.3, this.getTerrainHeight(px, pz));
        if (isNight) {
          this.particles.push({
            x: px, y: gy + 0.5 + Math.random() * 2.8, z: pz,
            vx: (Math.random() - 0.5) * 0.45, vy: (Math.random() - 0.5) * 0.22, vz: (Math.random() - 0.5) * 0.45,
            life: 0, maxLife: 4.0 + Math.random() * 4.0,
            size: 0.14 + Math.random() * 0.08,
            r: 1.75, g: 2.25, b: 0.45, a: 0.95, // HDR glowing emerald-gold fireflies!
            kind: 'firefly'
          });
        } else {
          this.particles.push({
            x: px, y: gy + 0.6 + Math.random() * 5.5, z: pz,
            vx: 0.35 + (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.45) * 0.18, vz: (Math.random() - 0.5) * 0.3,
            life: 0, maxLife: 5.0 + Math.random() * 4.0,
            size: 0.07 + Math.random() * 0.05,
            r: 1.35, g: 1.18, b: 0.72, a: 0.68,
            kind: 'pollen'
          });
        }
      }

      // Dynamic falling rain streaks & splashes in Rainstorm weather
      if (isRain) {
        const spawnCount = Math.min(28, this.maxParticles - this.particles.length);
        for (let i = 0; i < spawnCount; i++) {
          const rx = cam.x + (Math.random() - 0.5) * 44;
          const rz = cam.z + (Math.random() - 0.5) * 44;
          this.particles.push({
            x: rx, y: cam.y + 11 + Math.random() * 14, z: rz,
            vx: -1.4, vy: -18.5 - Math.random() * 4.5, vz: -0.6,
            life: 0, maxLife: 1.5,
            size: 0.095, r: 0.78, g: 0.88, b: 1.0, a: 0.52,
            kind: 'rain'
          });
        }
      }

      // Integrate & pack GPU particle buffer
      let out = 0;
      const pd = this.particleData;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        if (p.kind === 'splash') {
          p.vy -= 9.5 * dt;
        } else if (p.kind === 'smoke') {
          p.size += dt * 0.24;
          p.vx += Math.sin(t * 0.8 + i) * 0.08 * dt;
        } else if (p.kind === 'firefly') {
          p.vx += Math.sin(t * 2.1 + i * 3.1) * 0.4 * dt;
          p.vy += Math.cos(t * 1.7 + i * 2.3) * 0.25 * dt;
          p.vz += Math.cos(t * 1.9 + i * 4.1) * 0.4 * dt;
        } else if (p.kind === 'rain') {
          const ground = Math.max(WATER_Y, this.getTerrainHeight(p.x, p.z));
          if (p.y <= ground + 0.05) {
            // Micro rebound droplet
            p.kind = 'splash';
            p.y = ground + 0.06;
            p.vx = (Math.random() - 0.5) * 1.2;
            p.vy = 1.2 + Math.random() * 1.2;
            p.vz = (Math.random() - 0.5) * 1.2;
            p.life = 0; p.maxLife = 0.22; p.size = 0.07;
          }
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        const frac = p.life / p.maxLife;
        let alpha = p.a * Math.sin(frac * Math.PI);
        if (p.kind === 'firefly') alpha *= 0.55 + 0.45 * Math.sin(t * 5.2 + i * 2.7);
        if (p.kind === 'rain') alpha = p.a;

        const o = out * 8;
        pd[o] = p.x; pd[o + 1] = p.y; pd[o + 2] = p.z; pd[o + 3] = p.size;
        pd[o + 4] = p.r; pd[o + 5] = p.g; pd[o + 6] = p.b; pd[o + 7] = alpha;
        out++;
      }
      this.particleCount = out;
    }

    _buildDynamicBoat(t, waveAmp) {
      const b = this.boatBuilder;
      b.count = 0;
      const RT = global.RealTextures.RTEX;

      const bx = BOAT.x, bz = BOAT.z;
      const by = WATER_Y + 0.08 + Math.sin(t * 1.45) * 0.055 * waveAmp;
      const yaw = BOAT.yaw + Math.sin(t * 0.55) * 0.035;
      const roll = Math.sin(t * 1.25 + 0.6) * 0.045 * waveAmp;
      const pitch = Math.cos(t * 1.05) * 0.03 * waveAmp;

      const cyw = Math.cos(yaw), syw = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      const cr = Math.cos(roll), sr = Math.sin(roll);
      const pt = (lx, ly, lz) => {
        const rx = lx * cr - ly * sr, ry = lx * sr + ly * cr;
        const py = ry * cp - lz * sp, pz = ry * sp + lz * cp;
        return [bx + rx * cyw + pz * syw, by + py, bz - rx * syw + pz * cyw];
      };

      // Sculpted curved wooden rowboat hull (6 longitudinal stations with tapered bow & stern!)
      const zS = [-1.65, -1.15, -0.40, 0.40, 1.15, 1.72];
      const wTop = [0.22, 0.58, 0.72, 0.72, 0.54, 0.06];
      const wBot = [0.10, 0.36, 0.48, 0.48, 0.32, 0.02];
      const yTop = [0.46, 0.42, 0.39, 0.39, 0.44, 0.54];
      const yBot = [0.06, -0.10, -0.14, -0.14, -0.09, 0.14];

      for (let i = 0; i < zS.length - 1; i++) {
        // Right outer & inner planking
        b.quad(pt(wBot[i], yBot[i], zS[i]), pt(wBot[i + 1], yBot[i + 1], zS[i + 1]), pt(wTop[i + 1], yTop[i + 1], zS[i + 1]), pt(wTop[i], yTop[i], zS[i]), 0, 0, 1, 0.6, RT.BOAT_WOOD, 0.72, 0, 0, 0, 0.98);
        b.quad(pt(wTop[i], yTop[i], zS[i]), pt(wTop[i + 1], yTop[i + 1], zS[i + 1]), pt(wBot[i + 1], yBot[i + 1], zS[i + 1]), pt(wBot[i], yBot[i], zS[i]), 0, 0, 1, 0.6, RT.BOAT_WOOD, 0.85, 0, 0, 0, 0.65);
        // Left outer & inner planking
        b.quad(pt(-wBot[i + 1], yBot[i + 1], zS[i + 1]), pt(-wBot[i], yBot[i], zS[i]), pt(-wTop[i], yTop[i], zS[i]), pt(-wTop[i + 1], yTop[i + 1], zS[i + 1]), 0, 0, 1, 0.6, RT.BOAT_WOOD, 0.72, 0, 0, 0, 0.98);
        b.quad(pt(-wTop[i + 1], yTop[i + 1], zS[i + 1]), pt(-wTop[i], yTop[i], zS[i]), pt(-wBot[i], yBot[i], zS[i]), pt(-wBot[i + 1], yBot[i + 1], zS[i + 1]), 0, 0, 1, 0.6, RT.BOAT_WOOD, 0.85, 0, 0, 0, 0.65);
        // Floor deck planking
        b.quad(pt(-wBot[i], yBot[i] + 0.04, zS[i]), pt(wBot[i], yBot[i] + 0.04, zS[i]), pt(wBot[i + 1], yBot[i + 1] + 0.04, zS[i + 1]), pt(-wBot[i + 1], yBot[i + 1] + 0.04, zS[i + 1]), 0, 0, 0.8, 0.8, RT.WOOD, 0.74, 0, 0, 0, 0.74);
      }
      // Stern transom
      b.quad(pt(-wBot[0], yBot[0], zS[0]), pt(wBot[0], yBot[0], zS[0]), pt(wTop[0], yTop[0], zS[0]), pt(-wTop[0], yTop[0], zS[0]), 0, 0, 0.8, 0.6, RT.BOAT_WOOD, 0.78, 0, 0, 0, 0.95);
      // Wooden rowing benches
      for (const bzOff of [-0.65, 0.15, 0.92]) {
        const bw = bzOff > 0.7 ? 0.52 : 0.64;
        b.quad(pt(-bw, 0.28, bzOff - 0.14), pt(bw, 0.28, bzOff - 0.14), pt(bw, 0.28, bzOff + 0.14), pt(-bw, 0.28, bzOff + 0.14), 0, 0, 1, 0.3, RT.WOOD, 0.88, 0, 0, 0, 0.88);
      }
      // Resting wooden oars + mooring rope tied to pier piling!
      b.cylinder(pt(0.45, 0.36, -0.95), pt(0.55, 0.44, 0.85), 0.032, 0.025, 6, RT.WOOD, 0.8, 0.88, 0.96);
      b.cylinder(pt(-0.45, 0.36, -0.95), pt(-0.55, 0.44, 0.85), 0.032, 0.025, 6, RT.WOOD, 0.8, 0.88, 0.96);
      // Soft sagging mooring line from bow to pier piling
      const bowP = pt(0, 0.50, 1.65);
      const pileP = [PIER.x - PIER.halfW + 0.12, PIER.deckY + 0.45, 5.6];
      const midP = [(bowP[0] + pileP[0]) * 0.5, Math.min(bowP[1], pileP[1]) - 0.26, (bowP[2] + pileP[2]) * 0.5];
      b.cylinder(bowP, midP, 0.022, 0.022, 5, RT.SAND, 1.0, 0.8, 0.8);
      b.cylinder(midP, pileP, 0.022, 0.022, 5, RT.SAND, 1.0, 0.8, 0.8);
    }

    _drawDeer(eb, d, t) {
      const gy = this.getTerrainHeight(d.x, d.z);
      const cyw = Math.cos(d.yaw), syw = Math.sin(d.yaw);
      const wPt = (lx, ly, lz) => [d.x + lx * cyw + lz * syw, gy + ly, d.z - lx * syw + lz * cyw];

      // Natural warm chestnut/fawn coat & cream belly/tail
      const r = d.stag ? 0.50 : 0.58, g = d.stag ? 0.33 : 0.40, b = d.stag ? 0.20 : 0.24;
      const stride = d.state === 'walk' ? Math.sin(d.phase) * 0.26 : 0;
      const bob = d.state === 'walk' ? Math.abs(Math.sin(d.phase)) * 0.04 : 0;

      // Smooth sculpted torso & chest
      const torso = wPt(0, 0.96 + bob, 0);
      eb.ellipsoid(torso[0], torso[1], torso[2], 0.25, 0.27, 0.58, d.yaw, 0, r, g, b, 0.85, 5, 8);
      // White fluffy deer tail
      const tail = wPt(0, 1.02 + bob, -0.56);
      eb.ellipsoid(tail[0], tail[1], tail[2], 0.07, 0.11, 0.09, d.yaw, -0.4, 0.92, 0.90, 0.86, 0.9, 4, 6);

      // Graceful neck & head (lowers smoothly when grazing!)
      const grazeAmt = d.state === 'graze' ? (0.78 + 0.16 * Math.sin(d.phase * 1.4)) : 0.0;
      const neckBase = wPt(0, 1.06 + bob, 0.42);
      const neckTop = wPt(0, lerp(1.56, 0.62, grazeAmt) + bob, lerp(0.62, 0.82, grazeAmt));
      eb.limb(neckBase, neckTop, 0.13, 0.09, r * 0.95, g * 0.95, b * 0.95, 0.85, 6);
      // Head & slender muzzle
      eb.ellipsoid(neckTop[0], neckTop[1] + 0.03, neckTop[2], 0.10, 0.11, 0.18, d.yaw, grazeAmt * 0.9, r * 1.05, g * 1.02, b * 1.0, 0.82, 4, 7);
      // Ears
      for (const side of [-1, 1]) {
        const e0 = wPt(side * 0.08, lerp(1.64, 0.70, grazeAmt) + bob, lerp(0.56, 0.74, grazeAmt));
        const e1 = wPt(side * 0.19, lerp(1.78, 0.82, grazeAmt) + bob, lerp(0.52, 0.69, grazeAmt));
        eb.limb(e0, e1, 0.038, 0.015, r * 0.9, g * 0.88, b * 0.85, 0.85, 4);
      }
      // Branching ivory antlers for stags!
      if (d.stag) {
        for (const side of [-1, 1]) {
          const a0 = wPt(side * 0.06, lerp(1.67, 0.72, grazeAmt) + bob, lerp(0.58, 0.76, grazeAmt));
          const a1 = wPt(side * 0.24, lerp(1.94, 0.92, grazeAmt) + bob, lerp(0.50, 0.66, grazeAmt));
          const a2 = wPt(side * 0.34, lerp(2.14, 1.06, grazeAmt) + bob, lerp(0.62, 0.78, grazeAmt));
          const a3 = wPt(side * 0.16, lerp(2.06, 1.02, grazeAmt) + bob, lerp(0.66, 0.80, grazeAmt));
          eb.limb(a0, a1, 0.022, 0.016, 0.82, 0.76, 0.64, 0.65, 4);
          eb.limb(a1, a2, 0.016, 0.008, 0.85, 0.80, 0.68, 0.65, 4);
          eb.limb(a1, a3, 0.014, 0.007, 0.85, 0.80, 0.68, 0.65, 4);
        }
      }

      // 4 slender animated legs
      const legs = [
        [-0.14, 0.36, stride], [0.14, 0.36, -stride],
        [-0.14, -0.36, -stride], [0.14, -0.36, stride]
      ];
      for (const [lx, lz, sw] of legs) {
        const hip = wPt(lx, 0.82 + bob, lz);
        const hoof = wPt(lx, 0.0, lz + sw);
        eb.limb(hip, hoof, 0.055, 0.032, r * 0.82, g * 0.78, b * 0.72, 0.84, 5);
      }
    }

    _drawBird(eb, x, y, z, yaw, wingAng, s) {
      const cyw = Math.cos(yaw), syw = Math.sin(yaw);
      const pt = (lx, ly, lz) => [x + lx * cyw + lz * syw, y + ly, z - lx * syw + lz * cyw];
      // Sleek gull/eagle silhouette (soft snow-white chest & slate-charcoal wingtips)
      const nose = pt(0, 0, 0.55 * s), tail = pt(0, 0.04 * s, -0.52 * s);
      const bodyL = pt(-0.14 * s, 0, 0.05 * s), bodyR = pt(0.14 * s, 0, 0.05 * s);
      const flapY = Math.sin(wingAng) * 0.58 * s;
      const midY = flapY * 0.45;
      const wL1 = pt(-0.68 * s, midY, 0.14 * s), wL2 = pt(-1.35 * s, flapY, -0.18 * s);
      const wR1 = pt(0.68 * s, midY, 0.14 * s), wR2 = pt(1.35 * s, flapY, -0.18 * s);

      // Fuselage + inner & outer wings (double-sided for clean visibility from below & above)
      eb.triFlat(nose, bodyR, tail, 0.90, 0.92, 0.94, 0.75);
      eb.triFlat(nose, tail, bodyL, 0.90, 0.92, 0.94, 0.75);
      eb.triFlat(nose, wR1, bodyR, 0.78, 0.82, 0.86, 0.75);
      eb.triFlat(bodyR, wR1, wR2, 0.28, 0.31, 0.36, 0.78);
      eb.triFlat(bodyR, wR2, tail, 0.34, 0.37, 0.42, 0.78);
      eb.triFlat(nose, bodyL, wL1, 0.78, 0.82, 0.86, 0.75);
      eb.triFlat(bodyL, wL2, wL1, 0.28, 0.31, 0.36, 0.78);
      eb.triFlat(bodyL, tail, wL2, 0.34, 0.37, 0.42, 0.78);
      // Underside faces so sky silhouettes always catch light nicely
      eb.triFlat(bodyR, wR2, wR1, 0.86, 0.88, 0.90, 0.75);
      eb.triFlat(bodyL, wL1, wL2, 0.86, 0.88, 0.90, 0.75);
    }
  }

  global.RealWorld = RealWorld;
  global.REAL_CONSTANTS = { WATER_Y, WORLD_HALF, GRID_N, VILLA, PIER, BOAT };
})(window);
