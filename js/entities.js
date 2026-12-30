/* Mobs (Sheep, Pig, Zombie), Primed TNT, and 3D Voxel Particles */
(function (global) {
  'use strict';

  const { BLOCK, BLOCK_DEF } = global.MCBlocks;

  // Approximate RGB colors per block for debris particles
  const PARTICLE_COLORS = {
    [BLOCK.GRASS]: [0.38, 0.65, 0.22],
    [BLOCK.DIRT]: [0.52, 0.36, 0.24],
    [BLOCK.STONE]: [0.52, 0.54, 0.56],
    [BLOCK.COBBLESTONE]: [0.48, 0.50, 0.52],
    [BLOCK.SAND]: [0.87, 0.81, 0.60],
    [BLOCK.SANDSTONE]: [0.84, 0.77, 0.54],
    [BLOCK.WOOD_OAK]: [0.44, 0.33, 0.21],
    [BLOCK.PLANKS_OAK]: [0.73, 0.57, 0.35],
    [BLOCK.LEAVES_OAK]: [0.24, 0.52, 0.18],
    [BLOCK.GLASS]: [0.80, 0.94, 0.98],
    [BLOCK.BRICKS]: [0.64, 0.30, 0.24],
    [BLOCK.COAL_ORE]: [0.22, 0.22, 0.26],
    [BLOCK.IRON_ORE]: [0.76, 0.60, 0.48],
    [BLOCK.GOLD_ORE]: [0.92, 0.76, 0.20],
    [BLOCK.DIAMOND_ORE]: [0.30, 0.88, 0.94],
    [BLOCK.SNOW_GRASS]: [0.92, 0.96, 0.98],
    [BLOCK.SNOW]: [0.94, 0.97, 1.0],
    [BLOCK.ICE]: [0.55, 0.82, 0.98],
    [BLOCK.WOOD_BIRCH]: [0.88, 0.86, 0.80],
    [BLOCK.LEAVES_SPRUCE]: [0.16, 0.36, 0.24],
    [BLOCK.CACTUS]: [0.24, 0.54, 0.26],
    [BLOCK.TNT]: [0.84, 0.22, 0.18],
    [BLOCK.TORCH]: [1.0, 0.72, 0.20],
    [BLOCK.GLOWSTONE]: [1.0, 0.88, 0.45],
    [BLOCK.WOOL_WHITE]: [0.92, 0.92, 0.90]
  };

  class ParticleSystem {
    constructor(maxParticles = 460) {
      this.max = maxParticles;
      this.list = [];
      this.ambientTimer = 0;
      this.rainTimer = 0;
    }

    // Sparkling water spray droplets when running/jumping/splashing in water or wet puddles!
    spawnWaterSplash(x, y, z, count = 10, intensity = 1.0) {
      for (let i = 0; i < count; i++) {
        if (this.list.length >= this.max) this.list.shift();
        const ang = Math.random() * Math.PI * 2;
        const spd = (1.2 + Math.random() * 2.4) * intensity;
        this.list.push({
          x: x + (Math.random() - 0.5) * 0.5,
          y: y + 0.05 + Math.random() * 0.2,
          z: z + (Math.random() - 0.5) * 0.5,
          vx: Math.cos(ang) * spd,
          vy: (2.2 + Math.random() * 2.8) * intensity,
          vz: Math.sin(ang) * spd,
          size: 0.055 + Math.random() * 0.045,
          r: 0.85, g: 0.96, b: 1.05,
          life: 0.35 + Math.random() * 0.32,
          maxLife: 0.67,
          gravity: 14,
          emissive: false,
          alpha: 0.82
        });
      }
    }

    spawnBlockBreak(x, y, z, blockId, count = 14) {
      const base = PARTICLE_COLORS[blockId] || [0.65, 0.65, 0.65];
      for (let i = 0; i < count; i++) {
        if (this.list.length >= this.max) this.list.shift();
        const jitter = (Math.random() - 0.5) * 0.15;
        this.list.push({
          x: x + 0.15 + Math.random() * 0.7,
          y: y + 0.15 + Math.random() * 0.7,
          z: z + 0.15 + Math.random() * 0.7,
          vx: (Math.random() - 0.5) * 4.4,
          vy: 1.8 + Math.random() * 3.8,
          vz: (Math.random() - 0.5) * 4.4,
          size: 0.08 + Math.random() * 0.09,
          r: Math.min(1, Math.max(0, base[0] + jitter)),
          g: Math.min(1, Math.max(0, base[1] + jitter)),
          b: Math.min(1, Math.max(0, base[2] + jitter)),
          life: 0.42 + Math.random() * 0.38,
          maxLife: 0.8,
          gravity: 16
        });
      }
    }

    spawnExplosion(x, y, z) {
      for (let i = 0; i < 42; i++) {
        if (this.list.length >= this.max) this.list.shift();
        const hot = Math.random() < 0.45;
        this.list.push({
          x: x + (Math.random() - 0.5) * 1.4,
          y: y + (Math.random() - 0.5) * 1.4,
          z: z + (Math.random() - 0.5) * 1.4,
          vx: (Math.random() - 0.5) * 11,
          vy: 2.0 + Math.random() * 8.5,
          vz: (Math.random() - 0.5) * 11,
          size: 0.22 + Math.random() * 0.32,
          r: hot ? 1.0 : 0.78,
          g: hot ? (0.45 + Math.random() * 0.45) : 0.78,
          b: hot ? 0.12 : 0.80,
          life: 0.5 + Math.random() * 0.65,
          maxLife: 1.15,
          gravity: hot ? 3.5 : -1.2
        });
      }
    }

    spawnHitSparks(x, y, z, color) {
      for (let i = 0; i < 8; i++) {
        if (this.list.length >= this.max) this.list.shift();
        this.list.push({
          x, y, z,
          vx: (Math.random() - 0.5) * 4.2,
          vy: 1.5 + Math.random() * 3.0,
          vz: (Math.random() - 0.5) * 4.2,
          size: 0.09 + Math.random() * 0.06,
          r: color[0], g: color[1], b: color[2],
          life: 0.32 + Math.random() * 0.25,
          maxLife: 0.57,
          gravity: 12
        });
      }
    }

    spawnAmbient(dt, world, player, isNight, dayTime, raining = false) {
      // Falling translucent silver-blue rain streaks & surface impact splashes!
      if (raining) {
        this.rainTimer -= dt;
        const dropsToSpawn = Math.min(18, Math.ceil(dt * 260));
        for (let k = 0; k < dropsToSpawn; k++) {
          if (this.list.length >= this.max) break;
          const rx = player.x + (Math.random() - 0.5) * 28;
          const rz = player.z + (Math.random() - 0.5) * 28;
          const ry = player.y + 8 + Math.random() * 10;
          this.list.push({
            x: rx, y: ry, z: rz,
            vx: -1.4,
            vy: -22 - Math.random() * 5,
            vz: -0.6,
            size: 0.032,
            stretchY: 0.58,
            r: 0.78, g: 0.89, b: 1.04,
            life: 0.85,
            maxLife: 0.85,
            gravity: 0,
            isRain: true,
            alpha: 0.52
          });
        }
      }

      this.ambientTimer -= dt;
      if (this.ambientTimer > 0 || this.list.length > this.max - 40) return;
      const twilight = dayTime > 0.44 && dayTime < 0.98;
      this.ambientTimer = twilight ? 0.09 : 0.16;

      const ang = Math.random() * Math.PI * 2;
      const dist = 3 + Math.random() * 17;
      const px = player.x + Math.cos(ang) * dist;
      const pz = player.z + Math.sin(ang) * dist;

      if (twilight) {
        // Glowing golden-emerald Fireflies bobbing softly at sunset & night!
        const py = player.y + 0.3 + Math.random() * 4.5;
        if (!world.isSolid(px, py, pz)) {
          this.list.push({
            x: px, y: py, z: pz,
            vx: (Math.random() - 0.5) * 0.65,
            vy: (Math.random() - 0.5) * 0.35,
            vz: (Math.random() - 0.5) * 0.65,
            size: 0.075 + Math.random() * 0.045,
            r: 1.35, g: 1.55, b: 0.42,
            life: 2.8 + Math.random() * 2.5,
            maxLife: 5.3,
            gravity: 0,
            emissive: true,
            floatPhase: Math.random() * 6.28
          });
        }
      } else {
        // Sunlit golden dust motes & occasional drifting oak leaf petals
        const isLeaf = Math.random() < 0.30;
        const py = player.y + (isLeaf ? 4.5 + Math.random() * 4.5 : 0.5 + Math.random() * 5.0);
        if (!world.isSolid(px, py, pz)) {
          this.list.push({
            x: px, y: py, z: pz,
            vx: 0.35 + (Math.random() - 0.5) * 0.45,
            vy: isLeaf ? -(0.45 + Math.random() * 0.35) : (Math.random() - 0.45) * 0.22,
            vz: (Math.random() - 0.5) * 0.45,
            size: isLeaf ? 0.068 : 0.032,
            r: isLeaf ? 0.44 : 1.28,
            g: isLeaf ? 0.74 : 1.22,
            b: isLeaf ? 0.22 : 0.92,
            life: 2.4 + Math.random() * 2.2,
            maxLife: 4.6,
            gravity: 0,
            emissive: !isLeaf,
            floatPhase: Math.random() * 6.28
          });
        }
      }
    }

    update(dt, world) {
      for (let i = this.list.length - 1; i >= 0; i--) {
        const p = this.list[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.list.splice(i, 1);
          continue;
        }
        if (p.floatPhase !== undefined) {
          p.floatPhase += dt * 2.6;
          p.x += (p.vx + Math.sin(p.floatPhase) * 0.22) * dt;
          p.y += (p.vy + Math.cos(p.floatPhase * 1.3) * 0.18) * dt;
          p.z += (p.vz + Math.cos(p.floatPhase) * 0.22) * dt;
          continue;
        }
        if (p.isRain) {
          const nx = p.x + p.vx * dt;
          const ny = p.y + p.vy * dt;
          const nz = p.z + p.vz * dt;
          const hitId = world.getBlock(Math.floor(nx), Math.floor(ny), Math.floor(nz));
          if (hitId !== BLOCK.AIR) {
            // Spawn crisp micro water-splash rebound when rain hits ground or water!
            if (Math.random() < 0.28 && this.list.length < this.max) {
              this.list.push({
                x: nx, y: Math.floor(ny) + 1.03, z: nz,
                vx: (Math.random() - 0.5) * 1.4,
                vy: 1.6 + Math.random() * 1.2,
                vz: (Math.random() - 0.5) * 1.4,
                size: 0.042,
                r: 0.88, g: 0.96, b: 1.05,
                life: 0.22,
                maxLife: 0.22,
                gravity: 14,
                alpha: 0.72
              });
            }
            this.list.splice(i, 1);
            continue;
          }
          p.x = nx; p.y = ny; p.z = nz;
          continue;
        }
        p.vy -= p.gravity * dt;
        const nx = p.x + p.vx * dt;
        const ny = p.y + p.vy * dt;
        const nz = p.z + p.vz * dt;
        if (world.isSolid(nx, ny, nz)) {
          p.vy = Math.abs(p.vy) * 0.25;
          p.vx *= 0.5;
          p.vz *= 0.5;
        } else {
          p.x = nx;
          p.y = ny;
          p.z = nz;
        }
      }
    }
  }

  class Mob {
    constructor(type, x, y, z) {
      this.type = type; // 'sheep', 'pig', 'zombie'
      this.x = x;
      this.y = y;
      this.z = z;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.yaw = Math.random() * Math.PI * 2;
      this.hp = type === 'zombie' ? 12 : (type === 'cow' ? 8 : 6);
      this.maxHp = this.hp;
      this.hurtTimer = 0;
      this.aiTimer = 0.5 + Math.random() * 2.5;
      this.moveSpeed = type === 'zombie' ? 2.45 : (type === 'cow' ? 1.25 : 1.45);
      this.moving = false;
      this.walkPhase = Math.random() * 6.28;
      this.attackCooldown = 0;
      this.width = type === 'zombie' ? 0.65 : 0.90;
      this.height = type === 'zombie' ? 1.85 : (type === 'cow' ? 1.32 : 1.05);
      this.onGround = false;
      this.sheared = false;
      this.voiceTimer = 2.5 + Math.random() * 8.0;
    }
  }

  class EntityManager {
    constructor() {
      this.mobs = [];
      this.drops = [];
      this.primedTNTs = [];
      this.spawnTimer = 1.5;
    }

    clear() {
      this.mobs.length = 0;
      this.drops.length = 0;
      this.primedTNTs.length = 0;
    }

    spawnDrop(x, y, z, id, count = 1) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 1.8;
      this.drops.push({
        x, y, z,
        vx: Math.cos(ang) * spd,
        vy: 3.8 + Math.random() * 1.6,
        vz: Math.sin(ang) * spd,
        id,
        count,
        age: 0,
        pickupDelay: 0.42,
        life: 120
      });
    }

    spawnInitialMobs(world, player) {
      const types = ['sheep', 'pig', 'cow', 'sheep'];
      for (let i = 0; i < types.length; i++) {
        const angle = (i / types.length) * Math.PI * 2 + 0.4;
        const dist = 6 + i * 2.2;
        const sx = Math.floor(player.x + Math.cos(angle) * dist);
        const sz = Math.floor(player.z + Math.sin(angle) * dist);
        for (let y = 62; y >= 22; y--) {
          const id = world.getBlock(sx, y, sz);
          if (id === BLOCK.GRASS || id === BLOCK.SNOW_GRASS || id === BLOCK.SAND) {
            if (world.getBlock(sx, y + 1, sz) === BLOCK.AIR && world.getBlock(sx, y + 2, sz) === BLOCK.AIR) {
              const mob = new Mob(types[i], sx + 0.5, y + 1.01, sz + 0.5);
              // Face toward player initially so you immediately see their cute faces!
              mob.yaw = Math.atan2(player.x - mob.x, player.z - mob.z);
              this.mobs.push(mob);
            }
            break;
          }
        }
      }
    }

    addPrimedTNT(x, y, z) {
      this.primedTNTs.push({
        x: x + 0.5, y: y + 0.5, z: z + 0.5,
        vy: 2.5,
        fuse: 2.4
      });
    }

    update(dt, world, player, isNight, creativeMode, particles, audio, onPlayerDamage, onMobDrop) {
      // Update Primed TNT
      for (let i = this.primedTNTs.length - 1; i >= 0; i--) {
        const t = this.primedTNTs[i];
        t.fuse -= dt;
        t.vy -= 18 * dt;
        const ny = t.y + t.vy * dt;
        if (!world.isSolid(t.x, ny - 0.5, t.z)) {
          t.y = ny;
        } else {
          t.vy = 0;
        }
        if (t.fuse <= 0) {
          this._explode(t.x, t.y, t.z, world, player, creativeMode, particles, audio, onPlayerDamage);
          this.primedTNTs.splice(i, 1);
        }
      }

      // Spawn Mobs gently around player
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.mobs.length < 14) {
        this.spawnTimer = 3.5;
        this._trySpawnMob(world, player, isNight, creativeMode);
      }

      // Update Mobs
      for (let i = this.mobs.length - 1; i >= 0; i--) {
        const m = this.mobs[i];
        const dist = Math.hypot(m.x - player.x, m.z - player.z);
        if (dist > 64 || m.y < 1) {
          this.mobs.splice(i, 1);
          continue;
        }

        if (m.hurtTimer > 0) m.hurtTimer -= dt;
        if (m.attackCooldown > 0) m.attackCooldown -= dt;

        // Ambient 3D stereo-panned mob vocalizations!
        if (dist < 24 && audio.playMobSound) {
          m.voiceTimer -= dt;
          if (m.voiceTimer <= 0) {
            m.voiceTimer = (m.type === 'zombie' ? 4.5 : 6.0) + Math.random() * 9.0;
            const rx = Math.cos(player.yaw), rz = Math.sin(player.yaw);
            const dxm = (m.x - player.x) / Math.max(0.1, dist);
            const dzm = (m.z - player.z) / Math.max(0.1, dist);
            const pan = dxm * rx + dzm * rz;
            audio.playMobSound(m.type, false, pan, dist);
          }
        }

        // Zombies burn slightly in daytime!
        if (m.type === 'zombie' && !isNight && Math.random() < dt * 0.9) {
          m.hp -= 2;
          m.hurtTimer = 0.25;
          particles.spawnHitSparks(m.x, m.y + 1.5, m.z, [1.0, 0.5, 0.1]);
          if (m.hp <= 0) {
            this.mobs.splice(i, 1);
            continue;
          }
        }

        // AI Behavior
        if (m.type === 'zombie' && !creativeMode && dist < 18) {
          m.yaw = Math.atan2(player.x - m.x, player.z - m.z);
          m.moving = dist > 1.25;
          if (dist < 1.65 && Math.abs(player.y - m.y) < 1.7 && m.attackCooldown <= 0) {
            m.attackCooldown = 1.1;
            onPlayerDamage(2);
          }
        } else {
          m.aiTimer -= dt;
          if (m.aiTimer <= 0) {
            m.aiTimer = 1.6 + Math.random() * 3.0;
            if (Math.random() < 0.65) {
              m.moving = true;
              m.yaw += (Math.random() - 0.5) * 2.2;
            } else {
              m.moving = false;
            }
          }
        }

        // Movement + gravity + 1-block jump
        const targetVx = m.moving ? Math.sin(m.yaw) * m.moveSpeed : 0;
        const targetVz = m.moving ? Math.cos(m.yaw) * m.moveSpeed : 0;
        m.vx += (targetVx - m.vx) * Math.min(1, dt * 7);
        m.vz += (targetVz - m.vz) * Math.min(1, dt * 7);

        const inWater = world.getBlock(Math.floor(m.x), Math.floor(m.y + 0.3), Math.floor(m.z)) === BLOCK.WATER;
        if (inWater) {
          m.vy = Math.min(3.0, m.vy + 14 * dt);
        } else {
          m.vy -= 22 * dt;
        }

        const nx = m.x + m.vx * dt;
        const nz = m.z + m.vz * dt;
        const blockedX = world.isSolid(nx + Math.sign(m.vx) * 0.35, m.y + 0.25, m.z);
        const blockedZ = world.isSolid(m.x, m.y + 0.25, nz + Math.sign(m.vz) * 0.35);
        if (!blockedX) m.x = nx;
        if (!blockedZ) m.z = nz;
        if ((blockedX || blockedZ) && m.onGround && m.moving) {
          // Jump up 1-block ledge
          m.vy = 7.4;
          m.onGround = false;
        }

        const ny = m.y + m.vy * dt;
        if (m.vy <= 0 && world.isSolid(m.x, ny, m.z)) {
          m.y = Math.floor(ny) + 1.001;
          m.vy = 0;
          m.onGround = true;
        } else if (m.vy > 0 && world.isSolid(m.x, ny + m.height, m.z)) {
          m.vy = 0;
        } else {
          m.y = ny;
          m.onGround = false;
        }

        if (m.moving) m.walkPhase += dt * m.moveSpeed * 4.2;
      }

      // Update Physical 3D Dropped Items (gravity, bounce, magnet pickup)
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i];
        d.age += dt;
        d.life -= dt;
        if (d.life <= 0 || d.y < 1) {
          this.drops.splice(i, 1);
          continue;
        }
        if (d.pickupDelay > 0) d.pickupDelay -= dt;

        // Magnetic pull toward player when close
        const px = player.x - d.x;
        const py = (player.y + 0.9) - d.y;
        const pz = player.z - d.z;
        const dist = Math.hypot(px, py, pz);
        if (d.pickupDelay <= 0 && dist < 2.5) {
          if (dist < 0.72) {
            onMobDrop(d.id, d.count);
            this.drops.splice(i, 1);
            continue;
          }
          const pull = 12.5 * dt;
          d.x += (px / dist) * pull;
          d.y += (py / dist) * pull;
          d.z += (pz / dist) * pull;
          d.vx *= 0.85;
          d.vy *= 0.85;
          d.vz *= 0.85;
          continue;
        }

        // Standard item drop physics
        d.vy -= 18 * dt;
        const nx = d.x + d.vx * dt;
        const nz = d.z + d.vz * dt;
        if (!world.isSolid(nx, d.y + 0.15, d.z)) d.x = nx; else d.vx *= -0.35;
        if (!world.isSolid(d.x, d.y + 0.15, nz)) d.z = nz; else d.vz *= -0.35;

        const ny = d.y + d.vy * dt;
        if (d.vy <= 0 && world.isSolid(d.x, ny, d.z)) {
          d.y = Math.floor(ny) + 1.001;
          d.vy = Math.abs(d.vy) > 1.8 ? -d.vy * 0.32 : 0;
          d.vx *= 0.72;
          d.vz *= 0.72;
        } else {
          d.y = ny;
        }
      }
    }

    hitMobByRay(ox, oy, oz, dx, dy, dz, maxDist, damage, particles, audio) {
      let best = null;
      let bestT = maxDist;
      for (const m of this.mobs) {
        const cx = m.x, cy = m.y + m.height * 0.55, cz = m.z;
        const rx = cx - ox, ry = cy - oy, rz = cz - oz;
        const proj = rx * dx + ry * dy + rz * dz;
        if (proj < 0 || proj > bestT) continue;
        const px = ox + dx * proj - cx;
        const py = oy + dy * proj - cy;
        const pz = oz + dz * proj - cz;
        const r = Math.max(m.width * 0.9, m.height * 0.58, 0.75);
        if (px * px + py * py + pz * pz <= r * r) {
          bestT = proj;
          best = m;
        }
      }
      if (!best) return false;
      best.hp -= damage;
      best.hurtTimer = 0.28;
      best.vx += dx * 6.2;
      best.vz += dz * 6.2;
      best.vy = 4.5;
      audio.playHurt();
      if (audio.playMobSound) audio.playMobSound(best.type, true, 0, bestT);
      particles.spawnHitSparks(best.x, best.y + best.height * 0.6, best.z, [0.95, 0.22, 0.22]);

      // Hitting a woolly sheep immediately pops off 1 wool drop!
      if (best.type === 'sheep' && !best.sheared && best.hp > 0) {
        best.sheared = true;
        this.spawnDrop(best.x, best.y + 0.75, best.z, BLOCK.WOOL_WHITE, 1);
      }

      if (best.hp <= 0) {
        const idx = this.mobs.indexOf(best);
        if (idx >= 0) this.mobs.splice(idx, 1);
        // Death smoke puff
        particles.spawnHitSparks(best.x, best.y + 0.6, best.z, [0.92, 0.92, 0.94]);
        // Burst physical 3D loot drops onto the ground!
        if (best.type === 'sheep') {
          if (!best.sheared) this.spawnDrop(best.x, best.y + 0.6, best.z, BLOCK.WOOL_WHITE, 1);
          this.spawnDrop(best.x, best.y + 0.65, best.z, BLOCK.COOKED_MEAT, 1);
        } else if (best.type === 'pig' || best.type === 'cow') {
          this.spawnDrop(best.x, best.y + 0.6, best.z, BLOCK.COOKED_MEAT, 1);
          this.spawnDrop(best.x, best.y + 0.65, best.z, BLOCK.COOKED_MEAT, 1);
        } else if (best.type === 'zombie') {
          this.spawnDrop(best.x, best.y + 0.8, best.z, BLOCK.COAL, 1);
          this.spawnDrop(best.x, best.y + 0.85, best.z, BLOCK.IRON_INGOT, 1);
          if (Math.random() < 0.25) {
            this.spawnDrop(best.x, best.y + 0.9, best.z, BLOCK.DIAMOND, 1);
          }
        }
      }
      return true;
    }

    _trySpawnMob(world, player, isNight, creativeMode) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 14 + Math.random() * 18;
      const sx = Math.floor(player.x + Math.cos(angle) * dist);
      const sz = Math.floor(player.z + Math.sin(angle) * dist);
      for (let y = 62; y >= 22; y--) {
        const id = world.getBlock(sx, y, sz);
        if (id === BLOCK.GRASS || id === BLOCK.SNOW_GRASS || id === BLOCK.SAND) {
          if (world.getBlock(sx, y + 1, sz) === BLOCK.AIR && world.getBlock(sx, y + 2, sz) === BLOCK.AIR) {
            let type;
            if (isNight && !creativeMode && Math.random() < 0.55) type = 'zombie';
            else {
              const mr = Math.random();
              type = mr < 0.38 ? 'sheep' : (mr < 0.72 ? 'pig' : 'cow');
            }
            this.mobs.push(new Mob(type, sx + 0.5, y + 1.01, sz + 0.5));
          }
          break;
        }
      }
    }

    _explode(ex, ey, ez, world, player, creativeMode, particles, audio, onPlayerDamage) {
      audio.playExplosion();
      particles.spawnExplosion(ex, ey, ez);
      const radius = 3.2;
      const cx = Math.floor(ex), cy = Math.floor(ey), cz = Math.floor(ez);
      for (let dx = -3; dx <= 3; dx++) {
        for (let dy = -3; dy <= 3; dy++) {
          for (let dz = -3; dz <= 3; dz++) {
            if (dx * dx + dy * dy + dz * dz <= radius * radius) {
              const bx = cx + dx, by = cy + dy, bz = cz + dz;
              const id = world.getBlock(bx, by, bz);
              if (id !== BLOCK.AIR && id !== BLOCK.BEDROCK) {
                if (id === BLOCK.TNT) {
                  world.setBlock(bx, by, bz, BLOCK.AIR);
                  this.addPrimedTNT(bx, by, bz);
                } else {
                  world.setBlock(bx, by, bz, BLOCK.AIR);
                }
              }
            }
          }
        }
      }
      const pdist = Math.hypot(player.x - ex, player.y - ey, player.z - ez);
      if (pdist < 5.5 && !creativeMode) {
        const dmg = Math.max(1, Math.round((5.5 - pdist) * 2.2));
        onPlayerDamage(dmg);
      }
    }
  }

  global.MCEntities = {
    ParticleSystem,
    EntityManager
  };
})(window);
