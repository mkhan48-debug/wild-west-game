import * as THREE from '../vendor/three.module.js';
import { WORLD3D, LOCATIONS3D, groundHeightAt } from './world3d.js';

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const damp = (from, to, rate, dt) => THREE.MathUtils.lerp(from, to, 1 - Math.exp(-rate * dt));

function seededRandom(seed = 0xf20d51) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeRadialTexture(size, stops, seed = 0) {
  const data = new Uint8Array(size * size * 4);
  const random = seededRandom(seed || 0xa11ce);
  const center = (size - 1) * .5;
  const radius = size * .5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - center) / radius;
      const dy = (y - center) / radius;
      const distance = Math.sqrt(dx * dx + dy * dy);
      let alpha = 0;
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i], b = stops[i + 1];
        if (distance >= a[0] && distance <= b[0]) {
          const t = (distance - a[0]) / Math.max(.0001, b[0] - a[0]);
          alpha = THREE.MathUtils.lerp(a[1], b[1], t);
          break;
        }
      }
      alpha *= .82 + random() * .18;
      const index = (y * size + x) * 4;
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = Math.round(clamp(alpha, 0, 1) * 255);
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.needsUpdate = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

function makeSpriteMaterial(texture, color, opacity = 1) {
  return new THREE.SpriteMaterial({
    map: texture,
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    fog: true,
  });
}

function createSpritePool(group, count, texture, color, renderOrder = 2) {
  const pool = [];
  for (let i = 0; i < count; i++) {
    const sprite = new THREE.Sprite(makeSpriteMaterial(texture, color, 0));
    sprite.visible = false;
    sprite.renderOrder = renderOrder;
    sprite.frustumCulled = true;
    group.add(sprite);
    pool.push({
      sprite,
      active: false,
      life: 0,
      maxLife: 1,
      age: 0,
      velocity: new THREE.Vector3(),
      growth: 1,
      baseScaleX: 1,
      baseScaleY: 1,
      spin: 0,
      seed: i * 1.618,
      kind: 'dust',
    });
  }
  return pool;
}

function takeFromPool(pool) {
  let oldest = pool[0];
  for (const item of pool) {
    if (!item.active) return item;
    if (item.life / item.maxLife < oldest.life / oldest.maxLife) oldest = item;
  }
  return oldest;
}

function resetSprite(item, position, color, opacity, scaleX, scaleY, lifetime) {
  item.active = true;
  item.life = lifetime;
  item.maxLife = lifetime;
  item.age = 0;
  item.baseScaleX = scaleX;
  item.baseScaleY = scaleY;
  item.sprite.position.copy(position);
  item.sprite.scale.set(scaleX, scaleY, 1);
  item.sprite.material.color.set(color);
  item.sprite.material.opacity = opacity;
  item.sprite.visible = true;
}

function createMotes(group, count, random) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const heights = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - .5) * 240;
    heights[i] = random() * 18 + .2;
    positions[i * 3 + 1] = heights[i];
    positions[i * 3 + 2] = (random() - .5) * 240;
    phases[i] = random() * TAU;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xe8c18e,
    size: .19,
    opacity: .34,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
    fog: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 1;
  group.add(points);
  return { points, geometry, material, positions, phases, heights, count };
}

function createHeatShimmers(group, count, texture, random) {
  const shimmers = [];
  for (let i = 0; i < count; i++) {
    const material = new THREE.SpriteMaterial({
      map: texture,
      color: i % 3 === 0 ? 0xffd7a4 : 0xf2b777,
      opacity: 0,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      fog: true,
    });
    const sprite = new THREE.Sprite(material);
    sprite.renderOrder = 1;
    sprite.frustumCulled = true;
    group.add(sprite);
    shimmers.push({
      sprite,
      angle: random() * TAU,
      radius: 34 + random() * 96,
      phase: random() * TAU,
      drift: .22 + random() * .38,
      width: 8 + random() * 13,
      height: 2.2 + random() * 3.2,
      strength: .55 + random() * .45,
    });
  }
  return shimmers;
}

function createSmokePlume(group, x, z, count, random, smokeTexture, tint = 0x9b8c7d) {
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const drifts = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    phases[i] = i / count + random() * .08;
    drifts[i * 2] = random() - .5;
    drifts[i * 2 + 1] = random() - .5;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    map: smokeTexture,
    color: tint,
    size: 5.2,
    opacity: .25,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
    blending: THREE.NormalBlending,
    fog: true,
  });
  const points = new THREE.Points(geometry, material);
  points.renderOrder = 1;
  group.add(points);
  return { x, z, baseY: groundHeightAt(x, z), count, phases, drifts, positions, geometry, material, points };
}

function createCloudShadows(group, count, cloudTexture, random) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const shadows = [];
  for (let i = 0; i < count; i++) {
    const material = new THREE.MeshBasicMaterial({
      map: cloudTexture,
      color: 0x302a34,
      opacity: .035,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(85 + random() * 75, 45 + random() * 45, 1);
    mesh.renderOrder = -1;
    group.add(mesh);
    shadows.push({ mesh, phase: random() * TAU, drift: .7 + random() * .8, offsetX: (random() - .5) * 360, offsetZ: (random() - .5) * 300 });
  }
  return { geometry, shadows };
}

function setWind(state, context, dt) {
  const direction = context.windDirection;
  let targetX = .9, targetZ = .28;
  if (Number.isFinite(direction?.x) && Number.isFinite(direction?.z)) {
    targetX = direction.x; targetZ = direction.z;
  } else if (Number.isFinite(direction?.x) && Number.isFinite(direction?.y)) {
    targetX = direction.x; targetZ = direction.y;
  }
  const length = Math.hypot(targetX, targetZ) || 1;
  targetX /= length; targetZ /= length;
  const meander = Math.sin(state.time * .037) * .16 + Math.sin(state.time * .011 + 2.4) * .09;
  const cos = Math.cos(meander), sin = Math.sin(meander);
  const meanderX = targetX * cos - targetZ * sin;
  const meanderZ = targetX * sin + targetZ * cos;
  state.wind.x = damp(state.wind.x, meanderX, .62, dt);
  state.wind.y = damp(state.wind.y, meanderZ, .62, dt);
  state.windShiftTimer -= dt;
  if (state.windShiftTimer <= 0) {
    state.windShiftTimer = 3.8 + state.random() * 8.5;
    state.windGustTarget = .68 + state.random() * .77;
  }
  state.windGust = damp(state.windGust, state.windGustTarget, state.windGustTarget > state.windGust ? 1.35 : .42, dt);
  const longPulse = .92 + Math.sin(state.time * .19 + .8) * .08 + Math.sin(state.time * .053) * .1;
  const regionalStrength = clamp((context.windStrength ?? 1) * state.windGust * longPulse, .12, 2.65);
  state.windStrength = damp(state.windStrength, regionalStrength, .9, dt);
}

function updateSpritePool(state, pool, dt, playerX, playerZ) {
  const windX = state.wind.x * state.windStrength;
  const windZ = state.wind.y * state.windStrength;
  for (const item of pool) {
    if (!item.active) continue;
    item.life -= dt;
    item.age += dt;
    if (item.life <= 0) {
      item.active = false;
      item.sprite.visible = false;
      item.sprite.material.opacity = 0;
      continue;
    }
    const t = 1 - item.life / item.maxLife;
    item.sprite.position.x += (item.velocity.x + windX * (item.kind === 'smoke' ? .42 : .75)) * dt;
    item.sprite.position.y += item.velocity.y * dt;
    item.sprite.position.z += (item.velocity.z + windZ * (item.kind === 'smoke' ? .42 : .75)) * dt;
    item.velocity.y += (item.kind === 'trail' ? .08 : .19) * dt;
    item.velocity.multiplyScalar(Math.pow(item.kind === 'smoke' ? .76 : .52, dt));
    const growth = 1 + t * item.growth;
    item.sprite.scale.set(item.baseScaleX * growth, item.baseScaleY * growth, 1);
    item.sprite.material.rotation += item.spin * dt;
    const fadeIn = clamp(t / .14, 0, 1);
    const fadeOut = clamp(item.life / Math.min(.48, item.maxLife * .45), 0, 1);
    item.sprite.material.opacity = item.opacity * fadeIn * fadeOut;
    const dx = item.sprite.position.x - playerX, dz = item.sprite.position.z - playerZ;
    item.sprite.visible = dx * dx + dz * dz < 480 * 480;
  }
}

function spawnGust(state, player) {
  const item = takeFromPool(state.gusts);
  const crossX = -state.wind.y;
  const crossZ = state.wind.x;
  const across = (state.random() - .5) * 115;
  const upwind = 35 + state.random() * 75;
  const x = player.x - state.wind.x * upwind + crossX * across;
  const z = player.z - state.wind.y * upwind + crossZ * across;
  state.tempPosition.set(x, groundHeightAt(x, z) + .65 + state.random() * 1.4, z);
  resetSprite(item, state.tempPosition, 0xd3a06b, .07 + state.random() * .055, 14 + state.random() * 18, 3.2 + state.random() * 3, 3 + state.random() * 3.5);
  item.kind = 'gust';
  item.opacity = item.sprite.material.opacity;
  item.growth = .9;
  item.spin = (state.random() - .5) * .14;
  item.velocity.set(state.wind.x * (8 + state.random() * 5), .12 + state.random() * .2, state.wind.y * (8 + state.random() * 5));
}

function updateGusts(state, dt, player) {
  state.gustTimer -= dt * state.windStrength;
  if (state.gustTimer <= 0 && player) {
    spawnGust(state, player);
    state.gustTimer = .55 + state.random() * 1.6;
  }
}

function updateMotes(state, dt, player) {
  if (!player) return;
  const motes = state.motes;
  const half = 120;
  const position = motes.geometry.attributes.position;
  for (let i = 0; i < motes.count; i++) {
    const index = i * 3;
    let x = motes.positions[index] + state.wind.x * state.windStrength * dt * (.5 + (i % 7) * .08);
    let z = motes.positions[index + 2] + state.wind.y * state.windStrength * dt * (.5 + (i % 5) * .07);
    while (x < player.x - half) x += half * 2;
    while (x > player.x + half) x -= half * 2;
    while (z < player.z - half) z += half * 2;
    while (z > player.z + half) z -= half * 2;
    const y = groundHeightAt(x, z) + motes.heights[i] + Math.sin(state.time * .85 + motes.phases[i]) * .18;
    motes.positions[index] = x;
    motes.positions[index + 1] = y;
    motes.positions[index + 2] = z;
    position.setXYZ(i, x, motes.positions[index + 1], z);
  }
  position.needsUpdate = true;
  motes.material.opacity = .18 + state.windStrength * .075;
  motes.material.size = .16 + state.windStrength * .035;
}

function updateHeatShimmers(state, dt, player, context) {
  if (!player) return;
  const worldTime = Number.isFinite(context.worldTime) ? context.worldTime : null;
  const daylight = worldTime === null ? .72 : clamp(Math.sin((worldTime - .25) * TAU) * 2.1 + .14, 0, 1);
  const heat = clamp(context.heatIntensity ?? (.28 + daylight * .72), 0, 1.25);
  const town = context.districtId === 'dustfall' || context.districtId === 'rail-yard';
  for (const shimmer of state.heatShimmers) {
    shimmer.angle += dt * shimmer.drift * (.55 + state.windStrength * .18);
    const windSlip = Math.sin(state.time * .37 + shimmer.phase) * 5.5;
    const x = player.x + Math.cos(shimmer.angle) * shimmer.radius + state.wind.x * windSlip;
    const z = player.z + Math.sin(shimmer.angle) * shimmer.radius + state.wind.y * windSlip;
    const lift = .65 + shimmer.height * .5 + Math.sin(state.time * .68 + shimmer.phase) * .45;
    shimmer.sprite.position.set(x, groundHeightAt(x, z) + lift, z);
    const breathe = 1 + Math.sin(state.time * .92 + shimmer.phase) * .13;
    shimmer.sprite.scale.set(shimmer.width * breathe, shimmer.height * (1.08 + heat * .2), 1);
    shimmer.sprite.material.rotation = Math.sin(state.time * .16 + shimmer.phase) * .08;
    shimmer.sprite.material.opacity = heat * shimmer.strength * (town ? .012 : .017) * (1 + state.windStrength * .1);
    shimmer.sprite.visible = heat > .08;
  }
}

function updateSmokePlumes(state, dt, playerX, playerZ, context) {
  const worldTime = Number.isFinite(context.worldTime) ? context.worldTime : null;
  const night = worldTime === null ? .2 : 1 - clamp(Math.sin((worldTime - .25) * TAU) * 2.1 + .14, 0, 1);
  for (const plume of state.smokePlumes) {
    const dx = plume.x - playerX, dz = plume.z - playerZ;
    plume.points.visible = dx * dx + dz * dz < 650 * 650;
    if (!plume.points.visible) continue;
    const position = plume.geometry.attributes.position;
    for (let i = 0; i < plume.count; i++) {
      const phase = (plume.phases[i] + state.time * .035) % 1;
      const rise = phase * 34;
      const spread = phase * phase * (8 + state.windStrength * 2.2);
      const curl = Math.sin(state.time * .32 + i * 1.37 + plume.x * .01) * phase * 1.25;
      const x = plume.x + state.wind.x * rise * (.38 + state.windStrength * .09) + plume.drifts[i * 2] * spread + curl;
      const y = plume.baseY + 14 + rise + Math.sin(state.time * .47 + i * 1.7) * .62;
      const z = plume.z + state.wind.y * rise * (.38 + state.windStrength * .09) + plume.drifts[i * 2 + 1] * spread - curl * .35;
      plume.positions[i * 3] = x;
      plume.positions[i * 3 + 1] = y;
      plume.positions[i * 3 + 2] = z;
      position.setXYZ(i, x, y, z);
    }
    position.needsUpdate = true;
    plume.material.opacity = .105 + state.windStrength * .027 + night * .035;
    plume.material.size = 4.6 + night * .8 + state.windStrength * .22;
  }
}

function updateCloudShadows(state, dt, player, storm) {
  if (!player) return;
  for (const shadow of state.cloudShadows.shadows) {
    shadow.offsetX += state.wind.x * state.windStrength * shadow.drift * dt * 7;
    shadow.offsetZ += state.wind.y * state.windStrength * shadow.drift * dt * 7;
    if (shadow.offsetX > 250) shadow.offsetX -= 500;
    if (shadow.offsetX < -250) shadow.offsetX += 500;
    if (shadow.offsetZ > 220) shadow.offsetZ -= 440;
    if (shadow.offsetZ < -220) shadow.offsetZ += 440;
    const x = player.x + shadow.offsetX;
    const z = player.z + shadow.offsetZ;
    shadow.mesh.position.set(x, groundHeightAt(x, z) + .055, z);
    shadow.mesh.material.opacity = .022 + storm * .075;
  }
}

function updateLightning(state, dt, player, storm) {
  if (!player || storm <= .05) {
    state.lightningLight.intensity = damp(state.lightningLight.intensity, 0, 16, dt);
    state.lightningTimer = Math.max(.8, state.lightningTimer - dt * .25);
    return;
  }
  state.lightningTimer -= dt * storm;
  if (state.lightningTimer <= 0) {
    state.lightningEnergy = 1;
    state.lightningTimer = 5 + state.random() * 15;
    state.lightningLight.position.set(player.x + (state.random() - .5) * 180, groundHeightAt(player.x, player.z) + 70, player.z + (state.random() - .5) * 180);
  }
  state.lightningEnergy = Math.max(0, state.lightningEnergy - dt * 7.5);
  const flash = state.lightningEnergy > .72 || (state.lightningEnergy > .24 && state.lightningEnergy < .42) ? state.lightningEnergy : 0;
  state.lightningLight.intensity = flash * 8 * storm;
}

function updateAudioMix(state, context, storm) {
  const speed = Math.abs(context.playerSpeed || 0);
  const district = context.districtId || '';
  state.audioMix.wind = clamp(.18 + state.windStrength * .34 + storm * .2, 0, 1);
  state.audioMix.dust = clamp((state.windStrength - .35) * .38, 0, .85);
  state.audioMix.town = district === 'dustfall' || district === 'rail-yard' ? .75 : district === 'south-desert' ? .16 : .04;
  state.audioMix.hooves = context.mounted ? clamp(speed / 16, 0, 1) : 0;
  state.audioMix.footsteps = context.mounted ? 0 : clamp(speed / 7, 0, 1);
  state.audioMix.storm = storm;
  state.audioMix.train = district === 'rail-yard' ? .68 : .04;
}

export function createFrontierFX3D(scene, options = {}) {
  const random = seededRandom(options.seed ?? 0x5f20a);
  const group = new THREE.Group();
  group.name = 'FrontierFX3D';
  scene.add(group);

  const dustTexture = makeRadialTexture(48, [[0, .72], [.28, .5], [.7, .12], [1, 0]], 0xd057);
  const smokeTexture = makeRadialTexture(64, [[0, .72], [.2, .62], [.68, .2], [1, 0]], 0x5a0ce);
  const cloudTexture = makeRadialTexture(64, [[0, .82], [.35, .54], [.72, .16], [1, 0]], 0xc10ad);
  const heatTexture = makeRadialTexture(48, [[0, .38], [.35, .24], [.76, .06], [1, 0]], 0x1881);
  const quality = options.quality || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop');
  const mobile = quality === 'mobile' || quality === 'low';
  const trailPool = createSpritePool(group, options.trailCount ?? (mobile ? 30 : 54), dustTexture, 0xc18a5b, 2);
  const gunSmokePool = createSpritePool(group, options.gunSmokeCount ?? (mobile ? 12 : 22), smokeTexture, 0xb8aea0, 3);
  const gusts = createSpritePool(group, options.gustCount ?? (mobile ? 8 : 16), dustTexture, 0xd3a06b, 1);
  const motes = createMotes(group, options.moteCount ?? (mobile ? 90 : 180), random);
  const heatShimmers = createHeatShimmers(group, options.heatShimmerCount ?? (mobile ? 4 : 8), heatTexture, random);
  const smokeAnchors = options.smokeAnchors || [
    [LOCATIONS3D.saloon.x + 12, LOCATIONS3D.saloon.z - 5, 0x7f746d],
    [LOCATIONS3D.sheriff.x - 8, LOCATIONS3D.sheriff.z - 12, 0x82776d],
    [LOCATIONS3D.store.x - 18, LOCATIONS3D.store.z + 14, 0x8a7667],
    [LOCATIONS3D.stable.x + 10, LOCATIONS3D.stable.z - 10, 0x796b61],
    [LOCATIONS3D.town.x + 178, LOCATIONS3D.town.z - 64, 0x756d67],
    [LOCATIONS3D.ranch.x - 31, LOCATIONS3D.ranch.z - 10, 0x8e7d70],
    [LOCATIONS3D.depot.x + 22, LOCATIONS3D.depot.z, 0x625f60],
    [LOCATIONS3D.mine.x - 20, LOCATIONS3D.mine.z + 12, 0x6b625d],
    [LOCATIONS3D.outlawCamp.x + 8, LOCATIONS3D.outlawCamp.z + 4, 0x88756a],
    [LOCATIONS3D.manor.x + 18, LOCATIONS3D.manor.z - 8, 0x57565f],
  ];
  const smokePlumes = smokeAnchors.map((anchor) => createSmokePlume(group, anchor[0], anchor[1], mobile ? 5 : 8, random, smokeTexture, anchor[2]));
  const cloudShadows = createCloudShadows(group, mobile ? 2 : 4, cloudTexture, random);
  const lightningLight = new THREE.PointLight(0xdbe7ff, 0, 420, 1.45);
  group.add(lightningLight);

  return {
    group,
    random,
    quality,
    time: 0,
    wind: new THREE.Vector2(.96, .28).normalize(),
    windStrength: 1,
    windGust: .9,
    windGustTarget: 1,
    windShiftTimer: 2 + random() * 4,
    trailPool,
    gunSmokePool,
    gusts,
    motes,
    heatShimmers,
    smokePlumes,
    cloudShadows,
    lightningLight,
    lightningTimer: 4 + random() * 7,
    lightningEnergy: 0,
    gustTimer: .4,
    autoTrailTimer: 0,
    tempPosition: new THREE.Vector3(),
    tempDirection: new THREE.Vector3(),
    textures: [dustTexture, smokeTexture, cloudTexture, heatTexture],
    audioMix: { wind: .4, dust: .2, town: 0, hooves: 0, footsteps: 0, storm: 0, train: 0 },
  };
}

export function emitTrailFX3D(state, position, intensity = 1, type = 'foot') {
  if (!state || !position) return;
  const count = type === 'wheel' ? 2 : type === 'hoof' ? Math.ceil(clamp(intensity, .5, 2.2)) : 1;
  const color = type === 'wheel' ? 0x9f704e : type === 'hoof' ? 0xb27b51 : 0xc08a5e;
  for (let i = 0; i < count; i++) {
    const item = takeFromPool(state.trailPool);
    state.tempPosition.set(
      position.x + (state.random() - .5) * (type === 'wheel' ? 1.2 : .65),
      (Number.isFinite(position.y) ? position.y : groundHeightAt(position.x, position.z)) + .08 + state.random() * .18,
      position.z + (state.random() - .5) * (type === 'wheel' ? 1.2 : .65),
    );
    const scale = (.55 + state.random() * .55) * clamp(intensity, .35, 2.4);
    resetSprite(item, state.tempPosition, color, .22 + clamp(intensity, 0, 2) * .07, scale * 1.75, scale, .62 + state.random() * .65);
    item.kind = 'trail';
    item.opacity = item.sprite.material.opacity;
    item.growth = 2.4 + state.random() * 1.5;
    item.spin = (state.random() - .5) * .75;
    item.velocity.set((state.random() - .5) * .55, .16 + state.random() * .22, (state.random() - .5) * .55);
  }
}

export function emitGunSmokeFX3D(state, position, direction = null, intensity = 1) {
  if (!state || !position) return;
  const dirX = Number.isFinite(direction?.x) ? direction.x : 0;
  const dirY = Number.isFinite(direction?.y) ? direction.y : .08;
  const dirZ = Number.isFinite(direction?.z) ? direction.z : 1;
  const count = Math.round(clamp(2 + intensity * 2, 2, 6));
  for (let i = 0; i < count; i++) {
    const item = takeFromPool(state.gunSmokePool);
    state.tempPosition.set(position.x + (state.random() - .5) * .08, position.y + (state.random() - .5) * .08, position.z + (state.random() - .5) * .08);
    const scale = (.28 + state.random() * .24) * clamp(intensity, .4, 2.4);
    resetSprite(item, state.tempPosition, i === 0 ? 0xe3d6c3 : 0xa79d92, .24, scale, scale, .5 + state.random() * .55);
    item.kind = 'smoke';
    item.opacity = item.sprite.material.opacity;
    item.growth = 2.7 + state.random() * 2;
    item.spin = (state.random() - .5) * 1.5;
    item.velocity.set(dirX * (1.4 + state.random()) + (state.random() - .5) * .3, dirY + .35 + state.random() * .32, dirZ * (1.4 + state.random()) + (state.random() - .5) * .3);
  }
}

export function updateFrontierFX3D(state, dt, context = {}) {
  if (!state) return null;
  dt = clamp(dt || 0, 0, .05);
  state.time += dt;
  setWind(state, context, dt);

  const player = context.playerPosition || context.player?.mesh?.position || context.player?.position || context.player || null;
  const playerX = Number.isFinite(player?.x) ? player.x : 1e6;
  const playerZ = Number.isFinite(player?.z) ? player.z : 1e6;
  const storm = clamp(context.stormIntensity ?? (context.weather === 'storm' ? .8 : 0), 0, 1);

  updateGusts(state, dt, player);
  updateSpritePool(state, state.trailPool, dt, playerX, playerZ);
  updateSpritePool(state, state.gunSmokePool, dt, playerX, playerZ);
  updateSpritePool(state, state.gusts, dt, playerX, playerZ);
  updateMotes(state, dt, player);
  updateHeatShimmers(state, dt, player, context);
  updateSmokePlumes(state, dt, playerX, playerZ, context);
  updateCloudShadows(state, dt, player, storm);
  updateLightning(state, dt, player, storm);

  const playerSpeed = Math.abs(context.playerSpeed || 0);
  state.autoTrailTimer -= dt;
  if (player && playerSpeed > 2.2 && state.autoTrailTimer <= 0) {
    const mounted = Boolean(context.mounted);
    emitTrailFX3D(state, player, clamp(playerSpeed / (mounted ? 12 : 6), .35, 1.8), mounted ? (context.vehicleType === 'wagon' ? 'wheel' : 'hoof') : 'foot');
    state.autoTrailTimer = mounted ? clamp(.34 - playerSpeed * .012, .1, .28) : clamp(.42 - playerSpeed * .03, .16, .34);
  }
  updateAudioMix(state, context, storm);
  return state.audioMix;
}

export function getFrontierAudioMix3D(state) {
  return state?.audioMix || null;
}

export function disposeFrontierFX3D(state) {
  if (!state) return;
  state.group.removeFromParent();
  const geometries = new Set();
  const materials = new Set();
  state.group.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    const nodeMaterials = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    for (const material of nodeMaterials) materials.add(material);
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  state.textures.forEach((texture) => texture.dispose());
  state.trailPool.length = 0;
  state.gunSmokePool.length = 0;
  state.gusts.length = 0;
  state.heatShimmers.length = 0;
  state.smokePlumes.length = 0;
  state.cloudShadows.shadows.length = 0;
}
