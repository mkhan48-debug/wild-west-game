import * as THREE from '../vendor/three.module.js';
import { WORLD3D, LOCATIONS3D, groundHeightAt, isBlocked3D } from './world3d.js';

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const damp = (from, to, rate, dt) => THREE.MathUtils.lerp(from, to, 1 - Math.exp(-rate * dt));

function dampAngle(from, to, rate, dt) {
  let delta = ((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return from + delta * (1 - Math.exp(-rate * dt));
}

function seededRandom(seed = 0x0ca11c0) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeMaterial(color, roughness = .78, metalness = .01) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function makeAssets() {
  const geometry = {
    sphere: new THREE.SphereGeometry(1, 12, 8),
    sphereLow: new THREE.SphereGeometry(1, 8, 6),
    box: new THREE.BoxGeometry(1, 1, 1),
    cylinder: new THREE.CylinderGeometry(1, 1, 1, 8),
    cone: new THREE.ConeGeometry(1, 1, 8),
    horn: new THREE.ConeGeometry(1, 1, 7),
    torus: new THREE.TorusGeometry(1, .055, 5, 16),
    wing: new THREE.BufferGeometry(),
  };
  geometry.wing.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, 1, .05, -.12, .25, .08, .52,
  ], 3));
  geometry.wing.computeVertexNormals();

  const material = {
    cowRed: makeMaterial(0x7b3d29, .84),
    cowDark: makeMaterial(0x34211b, .9),
    cowCream: makeMaterial(0xe0cda8, .88),
    cowBlack: makeMaterial(0x1f1a19, .88),
    horn: makeMaterial(0xd7c8a5, .66),
    horseBay: makeMaterial(0x6a3828, .76),
    horseChestnut: makeMaterial(0x934928, .76),
    horseBuckskin: makeMaterial(0xb78b54, .78),
    mane: makeMaterial(0x211817, .88),
    deer: makeMaterial(0xa46f45, .86),
    deerLight: makeMaterial(0xd7b583, .9),
    dog: makeMaterial(0x6b4632, .9),
    dogLight: makeMaterial(0xb48761, .9),
    chickenWhite: makeMaterial(0xe8ded0, .94),
    chickenBrown: makeMaterial(0x9a4f30, .9),
    chickenBlack: makeMaterial(0x292626, .88),
    red: makeMaterial(0xa3281e, .82),
    beak: makeMaterial(0xd69b36, .78),
    eye: makeMaterial(0x11100f, .72),
    bird: makeMaterial(0x241f20, .9),
    tumbleweed: makeMaterial(0x80613d, .98),
  };
  material.bird.side = THREE.DoubleSide;
  return { geometry, material };
}

function addMesh(parent, geometry, material, options = {}) {
  const item = new THREE.Mesh(geometry, material);
  const p = options.position || [0, 0, 0];
  const s = options.scale || [1, 1, 1];
  const r = options.rotation || [0, 0, 0];
  item.position.set(p[0], p[1], p[2]);
  item.scale.set(s[0], s[1], s[2]);
  item.rotation.set(r[0], r[1], r[2]);
  item.castShadow = options.castShadow ?? false;
  item.receiveShadow = options.receiveShadow ?? true;
  parent.add(item);
  return item;
}

function addEye(parent, assets, x, y, z) {
  return addMesh(parent, assets.geometry.sphereLow, assets.material.eye, {
    position: [x, y, z], scale: [.045, .045, .025], castShadow: false,
  });
}

function createLeg(assets, material, x, z, length, hoofMaterial = assets.material.mane) {
  const pivot = new THREE.Group();
  pivot.position.set(x, 1.05, z);
  addMesh(pivot, assets.geometry.cylinder, material, {
    position: [0, -length * .5, 0], scale: [.095, length, .095], castShadow: true,
  });
  addMesh(pivot, assets.geometry.box, hoofMaterial, {
    position: [0, -length - .03, .035], scale: [.18, .11, .25], castShadow: true,
  });
  return pivot;
}

function createCow(assets, variant = 0) {
  const root = new THREE.Group();
  root.name = 'AmbientCattle';
  const coat = variant % 2 ? assets.material.cowRed : assets.material.cowDark;
  const face = variant % 3 ? assets.material.cowCream : coat;
  const body = addMesh(root, assets.geometry.sphere, coat, {
    position: [0, 1.45, 0], scale: [1.38, .73, .74], castShadow: true,
  });
  addMesh(root, assets.geometry.sphereLow, assets.material.cowCream, {
    position: [variant % 2 ? -.42 : .48, 1.53, .66], scale: [.42, .3, .08], castShadow: false,
  });
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.72, .92);
  root.add(headPivot);
  addMesh(headPivot, assets.geometry.box, face, {
    position: [0, -.13, .32], scale: [.62, .58, .62], castShadow: true,
  });
  addMesh(headPivot, assets.geometry.sphereLow, assets.material.cowCream, {
    position: [0, -.28, .64], scale: [.38, .22, .27], castShadow: true,
  });
  addEye(headPivot, assets, -.22, -.02, .64);
  addEye(headPivot, assets, .22, -.02, .64);
  for (const side of [-1, 1]) {
    addMesh(headPivot, assets.geometry.horn, assets.material.horn, {
      position: [side * .34, .15, .3], scale: [.09, .5, .09],
      rotation: [0, 0, side * -.88], castShadow: true,
    });
    addMesh(headPivot, assets.geometry.sphereLow, coat, {
      position: [side * .39, .03, .32], scale: [.24, .1, .15], castShadow: true,
    });
  }
  const legs = [];
  for (const [x, z] of [[-.52, -.48], [.52, -.48], [-.52, .48], [.52, .48]]) {
    const leg = createLeg(assets, coat, x, z, .9, assets.material.cowBlack);
    root.add(leg); legs.push(leg);
  }
  addMesh(root, assets.geometry.sphereLow, assets.material.cowCream, {
    position: [0, .98, .18], scale: [.32, .18, .28], castShadow: false,
  });
  const tail = new THREE.Group();
  tail.position.set(0, 1.65, -.72);
  tail.rotation.x = -.2;
  root.add(tail);
  addMesh(tail, assets.geometry.cylinder, coat, {
    position: [0, -.42, 0], scale: [.035, .82, .035], rotation: [0, 0, .12], castShadow: false,
  });
  addMesh(tail, assets.geometry.sphereLow, assets.material.cowBlack, {
    position: [.05, -.86, 0], scale: [.11, .2, .1], castShadow: false,
  });
  root.scale.setScalar(.86 + variant * .025);
  return { root, parts: { body, head: headPivot, legs, tail } };
}

function createHorse(assets, variant = 0) {
  const root = new THREE.Group();
  root.name = 'AmbientWildHorse';
  const coats = [assets.material.horseBay, assets.material.horseChestnut, assets.material.horseBuckskin];
  const coat = coats[variant % coats.length];
  const body = addMesh(root, assets.geometry.sphere, coat, {
    position: [0, 1.55, 0], scale: [1.15, .65, .7], castShadow: true,
  });
  const neck = new THREE.Group();
  neck.position.set(0, 1.62, .62);
  neck.rotation.x = -.42;
  root.add(neck);
  addMesh(neck, assets.geometry.cylinder, coat, {
    position: [0, .45, .12], scale: [.34, 1.05, .34], castShadow: true,
  });
  const head = addMesh(neck, assets.geometry.sphere, coat, {
    position: [0, 1.02, .24], scale: [.34, .42, .62], castShadow: true,
  });
  addMesh(neck, assets.geometry.sphereLow, assets.material.mane, {
    position: [0, 1.03, .69], scale: [.25, .22, .28], castShadow: false,
  });
  addEye(neck, assets, -.23, 1.12, .49);
  addEye(neck, assets, .23, 1.12, .49);
  for (const side of [-1, 1]) {
    addMesh(neck, assets.geometry.cone, coat, {
      position: [side * .2, 1.36, .05], scale: [.1, .42, .1], rotation: [.2, 0, side * -.15], castShadow: true,
    });
  }
  for (let i = 0; i < 5; i++) {
    addMesh(neck, assets.geometry.cone, assets.material.mane, {
      position: [0, .25 + i * .2, -.17], scale: [.13, .35, .07], rotation: [0, 0, Math.PI], castShadow: false,
    });
  }
  const legs = [];
  for (const [x, z] of [[-.42, -.44], [.42, -.44], [-.42, .44], [.42, .44]]) {
    const leg = createLeg(assets, coat, x, z, 1.1);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 1.68, -.72); root.add(tail);
  for (const side of [-.08, 0, .08]) {
    addMesh(tail, assets.geometry.cone, assets.material.mane, {
      position: [side, -.55, -.08], scale: [.13, .92, .13], rotation: [.2, 0, side * 2], castShadow: false,
    });
  }
  root.scale.setScalar(.94 + variant * .02);
  return { root, parts: { body, head, neck, legs, tail } };
}

function createDeer(assets, variant = 0) {
  const root = new THREE.Group();
  root.name = 'AmbientPronghorn';
  const body = addMesh(root, assets.geometry.sphere, assets.material.deer, {
    position: [0, 1.18, 0], scale: [.82, .48, .48], castShadow: true,
  });
  addMesh(root, assets.geometry.sphereLow, assets.material.deerLight, {
    position: [0, 1.03, -.34], scale: [.5, .28, .1], castShadow: false,
  });
  const neck = new THREE.Group();
  neck.position.set(0, 1.3, .38); neck.rotation.x = -.35; root.add(neck);
  addMesh(neck, assets.geometry.cylinder, assets.material.deer, {
    position: [0, .38, .08], scale: [.19, .82, .19], castShadow: true,
  });
  addMesh(neck, assets.geometry.sphere, assets.material.deer, {
    position: [0, .86, .2], scale: [.25, .31, .44], castShadow: true,
  });
  addMesh(neck, assets.geometry.sphereLow, assets.material.deerLight, {
    position: [0, .76, .54], scale: [.2, .14, .2], castShadow: false,
  });
  addEye(neck, assets, -.17, .94, .44); addEye(neck, assets, .17, .94, .44);
  for (const side of [-1, 1]) {
    addMesh(neck, assets.geometry.cone, assets.material.deer, {
      position: [side * .18, 1.16, .08], scale: [.08, .32, .08], rotation: [.18, 0, side * -.22], castShadow: false,
    });
    if (variant % 2 === 0) {
      addMesh(neck, assets.geometry.cylinder, assets.material.horn, {
        position: [side * .14, 1.31, .02], scale: [.025, .48, .025], rotation: [0, 0, side * -.16], castShadow: false,
      });
      addMesh(neck, assets.geometry.cylinder, assets.material.horn, {
        position: [side * .22, 1.46, .01], scale: [.02, .28, .02], rotation: [0, 0, side * -.68], castShadow: false,
      });
    }
  }
  const legs = [];
  for (const [x, z] of [[-.3, -.32], [.3, -.32], [-.3, .32], [.3, .32]]) {
    const leg = createLeg(assets, assets.material.deer, x, z, .85);
    leg.scale.set(.7, 1, .7); root.add(leg); legs.push(leg);
  }
  addMesh(root, assets.geometry.sphereLow, assets.material.deerLight, {
    position: [0, 1.26, -.52], scale: [.18, .2, .15], castShadow: false,
  });
  root.scale.setScalar(.92 + variant * .025);
  return { root, parts: { body, neck, legs } };
}

function createDog(assets, variant = 0) {
  const root = new THREE.Group(); root.name = 'AmbientRanchDog';
  const coat = variant % 2 ? assets.material.dogLight : assets.material.dog;
  const body = addMesh(root, assets.geometry.sphere, coat, {
    position: [0, .58, 0], scale: [.62, .35, .36], castShadow: true,
  });
  const head = new THREE.Group(); head.position.set(0, .72, .48); root.add(head);
  addMesh(head, assets.geometry.sphere, coat, { scale: [.35, .38, .38], castShadow: true });
  addMesh(head, assets.geometry.sphereLow, assets.material.dogLight, {
    position: [0, -.06, .35], scale: [.24, .2, .3], castShadow: false,
  });
  addMesh(head, assets.geometry.sphereLow, assets.material.eye, {
    position: [0, -.07, .57], scale: [.07, .06, .05], castShadow: false,
  });
  addEye(head, assets, -.2, .1, .29); addEye(head, assets, .2, .1, .29);
  for (const side of [-1, 1]) addMesh(head, assets.geometry.cone, coat, {
    position: [side * .22, .28, 0], scale: [.12, .32, .13], rotation: [.08, 0, side * -.28], castShadow: false,
  });
  const legs = [];
  for (const [x, z] of [[-.25, -.22], [.25, -.22], [-.25, .22], [.25, .22]]) {
    const leg = createLeg(assets, coat, x, z, .38); leg.position.y = .48; leg.scale.set(.72, 1, .72);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, .69, -.48); tail.rotation.x = -.65; root.add(tail);
  addMesh(tail, assets.geometry.cone, coat, {
    position: [0, .32, 0], scale: [.09, .65, .09], rotation: [0, 0, Math.PI], castShadow: false,
  });
  return { root, parts: { body, head, legs, tail } };
}

function createChicken(assets, variant = 0) {
  const root = new THREE.Group(); root.name = 'AmbientChicken';
  const coats = [assets.material.chickenWhite, assets.material.chickenBrown, assets.material.chickenBlack];
  const coat = coats[variant % coats.length];
  const body = addMesh(root, assets.geometry.sphere, coat, {
    position: [0, .36, 0], scale: [.3, .36, .42], castShadow: true,
  });
  const head = new THREE.Group(); head.position.set(0, .65, .28); root.add(head);
  addMesh(head, assets.geometry.sphereLow, coat, { scale: [.2, .22, .2], castShadow: true });
  addMesh(head, assets.geometry.cone, assets.material.beak, {
    position: [0, -.02, .24], scale: [.09, .22, .09], rotation: [Math.PI / 2, 0, 0], castShadow: false,
  });
  addEye(head, assets, -.13, .04, .15); addEye(head, assets, .13, .04, .15);
  for (let i = -1; i <= 1; i++) addMesh(head, assets.geometry.sphereLow, assets.material.red, {
    position: [i * .07, .22 + Math.abs(i) * -.02, 0], scale: [.07, .12, .07], castShadow: false,
  });
  addMesh(root, assets.geometry.cone, coat, {
    position: [0, .45, -.39], scale: [.25, .45, .16], rotation: [-1.1, 0, 0], castShadow: false,
  });
  const legs = [];
  for (const x of [-.12, .12]) {
    const leg = new THREE.Group(); leg.position.set(x, .18, 0); root.add(leg); legs.push(leg);
    addMesh(leg, assets.geometry.cylinder, assets.material.beak, {
      position: [0, -.15, 0], scale: [.025, .3, .025], castShadow: false,
    });
  }
  root.scale.setScalar(.88 + (variant % 3) * .05);
  return { root, parts: { body, head, legs } };
}

function createBird(assets, variant = 0) {
  const root = new THREE.Group(); root.name = 'AmbientBird';
  const body = addMesh(root, assets.geometry.sphereLow, assets.material.bird, {
    scale: [.18, .12, .36], castShadow: false, receiveShadow: false,
  });
  const leftWing = addMesh(root, assets.geometry.wing, assets.material.bird, {
    position: [-.04, 0, 0], scale: [.72, .72, .72], rotation: [0, 0, Math.PI], receiveShadow: false,
  });
  const rightWing = addMesh(root, assets.geometry.wing, assets.material.bird, {
    position: [.04, 0, 0], scale: [-.72, .72, .72], receiveShadow: false,
  });
  root.scale.setScalar(.75 + variant * .025);
  return { root, parts: { body, leftWing, rightWing } };
}

function createTumbleweed(assets, variant = 0) {
  const root = new THREE.Group(); root.name = 'AmbientTumbleweed';
  const radius = .52 + variant * .03;
  for (let i = 0; i < 5; i++) addMesh(root, assets.geometry.torus, assets.material.tumbleweed, {
    scale: [radius, radius, radius], rotation: [i * .71, i * 1.13, i * .47], receiveShadow: false,
  });
  root.scale.set(1, .9, 1);
  return { root, parts: {}, radius };
}

function makeActor(state, species, factory, x, z, homeRadius, variant) {
  const built = factory(state.assets, variant);
  const root = built.root;
  root.position.set(x, groundHeightAt(x, z), z);
  root.rotation.y = state.random() * TAU;
  state.group.add(root);
  const actor = {
    species, root, parts: built.parts, homeX: x, homeZ: z, homeRadius,
    targetX: x, targetZ: z, heading: root.rotation.y, desiredHeading: root.rotation.y,
    wanderTimer: state.random() * 3, idleTimer: state.random() * 2,
    fleeTimer: 0, stride: state.random() * TAU, speed: 0, variant,
  };
  state.actors.push(actor);
  chooseTarget(state, actor);
  return actor;
}

function safePoint(state, centerX, centerZ, radius, actorRadius = 1) {
  for (let attempt = 0; attempt < 18; attempt++) {
    const angle = state.random() * TAU;
    const distance = Math.sqrt(state.random()) * radius;
    const x = clamp(centerX + Math.sin(angle) * distance, WORLD3D.minX + 18, WORLD3D.maxX - 18);
    const z = clamp(centerZ + Math.cos(angle) * distance, WORLD3D.minZ + 18, WORLD3D.maxZ - 18);
    if (!isBlocked3D(x, z, actorRadius)) return { x, z };
  }
  return { x: centerX, z: centerZ };
}

function chooseTarget(state, actor) {
  const point = safePoint(state, actor.homeX, actor.homeZ, actor.homeRadius, actor.species === 'cattle' ? 1.2 : .7);
  actor.targetX = point.x; actor.targetZ = point.z;
  actor.wanderTimer = 3 + state.random() * 8;
}

function addCluster(state, species, factory, count, centerX, centerZ, radius, homeRadius = radius) {
  for (let i = 0; i < count; i++) {
    const point = safePoint(state, centerX, centerZ, radius, species === 'cattle' ? 1.2 : .7);
    makeActor(state, species, factory, point.x, point.z, homeRadius, i);
  }
}

function addBirdFlock(state, count, centerX, centerZ, radius, baseHeight) {
  for (let i = 0; i < count; i++) {
    const built = createBird(state.assets, i);
    built.root.position.set(centerX, baseHeight, centerZ);
    state.group.add(built.root);
    state.birds.push({
      root: built.root, parts: built.parts, centerX, centerZ, radius: radius * (.72 + state.random() * .45),
      angle: state.random() * TAU, speed: .13 + state.random() * .12,
      height: baseHeight + state.random() * 9, phase: state.random() * TAU,
    });
  }
}

function addTumbleweeds(state, count) {
  const lanes = [
    [-340, 220, 620, 530], [-760, 250, -250, 390], [260, 280, 800, 610], [-270, -230, 260, -170],
  ];
  for (let i = 0; i < count; i++) {
    const lane = lanes[i % lanes.length];
    const built = createTumbleweed(state.assets, i % 4);
    const x = lane[0] + state.random() * (lane[2] - lane[0]);
    const z = lane[1] + state.random() * (lane[3] - lane[1]);
    built.root.position.set(x, groundHeightAt(x, z) + built.radius, z);
    state.group.add(built.root);
    state.tumbleweeds.push({
      root: built.root, radius: built.radius, lane,
      speed: 3.1 + state.random() * 3.4, drift: -.22 + state.random() * .44,
      phase: state.random() * TAU,
    });
  }
}

export function createAmbientLife3D(scene, options = {}) {
  const state = {
    group: new THREE.Group(), assets: makeAssets(), random: seededRandom(options.seed ?? 0x51a1c0),
    actors: [], birds: [], tumbleweeds: [], time: 0,
    alert: { x: 0, z: 0, radius: 0, remaining: 0 }, lastGunshotToken: null,
  };
  state.group.name = 'AmbientLife3D';
  scene.add(state.group);

  const ranch = LOCATIONS3D.ranch;
  const town = LOCATIONS3D.dustfall;
  addCluster(state, 'cattle', createCow, options.cattleCount ?? 6, ranch.x + 190, ranch.z + 78, 68, 82);
  addCluster(state, 'chicken', createChicken, options.chickenCount ?? 10, ranch.x + 12, ranch.z + 64, 38, 48);
  addCluster(state, 'chicken', createChicken, options.townChickenCount ?? 5, town.x + 155, town.z + 42, 48, 62);
  addCluster(state, 'dog', createDog, options.dogCount ?? 3, ranch.x - 42, ranch.z + 54, 42, 80);
  addCluster(state, 'deer', createDeer, options.deerCount ?? 7, 372, 545, 145, 190);
  addCluster(state, 'horse', createHorse, options.wildHorseCount ?? 6, 610, 438, 112, 155);
  addBirdFlock(state, options.ranchBirdCount ?? 8, ranch.x + 70, ranch.z + 20, 58, 24);
  addBirdFlock(state, options.townBirdCount ?? 9, town.x, town.z, 92, 33);
  addTumbleweeds(state, options.tumbleweedCount ?? 9);
  return state;
}

export function alertAmbientLife3D(state, position, radius = 115, duration = 3.5) {
  if (!state || !position) return;
  state.alert.x = position.x ?? position.position?.x ?? 0;
  state.alert.z = position.z ?? position.position?.z ?? 0;
  state.alert.radius = radius;
  state.alert.remaining = Math.max(state.alert.remaining, duration);
}

function speciesTuning(species) {
  switch (species) {
    case 'chicken': return { walk: .75, run: 4.8, notice: 6, turn: 8, stride: 14 };
    case 'dog': return { walk: 1.35, run: 6.8, notice: 9, turn: 7, stride: 11 };
    case 'deer': return { walk: 1.15, run: 10.5, notice: 20, turn: 5.5, stride: 12 };
    case 'horse': return { walk: 1.25, run: 11.2, notice: 18, turn: 4.5, stride: 10 };
    default: return { walk: .72, run: 6.4, notice: 10, turn: 3.6, stride: 8 };
  }
}

function animateActor(actor, dt, moving, fleeing) {
  const tuning = speciesTuning(actor.species);
  actor.stride += dt * (moving ? Math.max(2, actor.speed * tuning.stride) : 1.2);
  const swing = Math.sin(actor.stride) * (fleeing ? .72 : moving ? .38 : .04);
  const parts = actor.parts;
  if (parts.legs) {
    for (let i = 0; i < parts.legs.length; i++) parts.legs[i].rotation.x = swing * (i % 2 ? -1 : 1);
  }
  if (parts.body) parts.body.position.y += (Math.sin(actor.stride * 2) * .018 - (parts.body.userData.lastBob || 0));
  if (parts.body) parts.body.userData.lastBob = Math.sin(actor.stride * 2) * .018;
  if (parts.tail) parts.tail.rotation.z = Math.sin(actor.stride * .65) * .23;
  if (parts.head && actor.species === 'chicken') parts.head.rotation.x = Math.sin(actor.stride * .47) * .42 - .22;
  if (parts.head && actor.species === 'cow' && !moving) parts.head.rotation.x = .5 + Math.sin(actor.stride * .2) * .12;
  if (parts.neck && actor.species === 'deer') parts.neck.rotation.z = Math.sin(actor.stride * .22) * .04;
}

function updateGroundActor(state, actor, dt, playerX, playerZ, danger) {
  const root = actor.root;
  const tuning = speciesTuning(actor.species);
  const playerDX = root.position.x - playerX;
  const playerDZ = root.position.z - playerZ;
  const playerDistanceSq = playerDX * playerDX + playerDZ * playerDZ;
  const alertDX = root.position.x - state.alert.x;
  const alertDZ = root.position.z - state.alert.z;
  const alarmed = state.alert.remaining > 0 && alertDX * alertDX + alertDZ * alertDZ < state.alert.radius * state.alert.radius;
  if (alarmed || (danger && playerDistanceSq < tuning.notice * tuning.notice * 2.5)
      || playerDistanceSq < tuning.notice * tuning.notice) {
    actor.fleeTimer = Math.max(actor.fleeTimer, alarmed ? 4.5 : 2.2);
  }

  actor.fleeTimer = Math.max(0, actor.fleeTimer - dt);
  actor.wanderTimer -= dt;
  actor.idleTimer -= dt;
  const fleeing = actor.fleeTimer > 0;
  let desiredSpeed = 0;
  if (fleeing) {
    const sourceX = alarmed ? state.alert.x : playerX;
    const sourceZ = alarmed ? state.alert.z : playerZ;
    actor.desiredHeading = Math.atan2(root.position.x - sourceX, root.position.z - sourceZ);
    desiredSpeed = tuning.run;
  } else {
    const dx = actor.targetX - root.position.x;
    const dz = actor.targetZ - root.position.z;
    const targetDistanceSq = dx * dx + dz * dz;
    if (actor.wanderTimer <= 0 || targetDistanceSq < 3) {
      chooseTarget(state, actor);
      actor.idleTimer = state.random() < .38 ? 1.2 + state.random() * 4 : 0;
    }
    if (actor.idleTimer <= 0) {
      actor.desiredHeading = Math.atan2(actor.targetX - root.position.x, actor.targetZ - root.position.z);
      desiredSpeed = tuning.walk;
    }
  }

  actor.heading = dampAngle(actor.heading, actor.desiredHeading, fleeing ? tuning.turn * 1.5 : tuning.turn, dt);
  actor.speed = damp(actor.speed, desiredSpeed, fleeing ? 6 : 3, dt);
  const dx = Math.sin(actor.heading) * actor.speed * dt;
  const dz = Math.cos(actor.heading) * actor.speed * dt;
  const radius = actor.species === 'cattle' || actor.species === 'horse' ? 1.05 : .48;
  if (!isBlocked3D(root.position.x + dx, root.position.z + dz, radius)) {
    root.position.x += dx; root.position.z += dz;
  } else {
    actor.desiredHeading += Math.PI * (.55 + state.random() * .5);
    actor.wanderTimer = 0;
    actor.speed *= .35;
  }
  root.rotation.y = actor.heading;
  root.position.y = groundHeightAt(root.position.x, root.position.z);
  animateActor(actor, dt, actor.speed > .18, fleeing);
}

function updateBirds(state, dt, playerX, playerZ) {
  const panic = state.alert.remaining > 0;
  for (const bird of state.birds) {
    bird.angle += dt * bird.speed * (panic ? 2.1 : 1);
    const weave = Math.sin(state.time * .48 + bird.phase) * bird.radius * .12;
    bird.root.position.x = bird.centerX + Math.sin(bird.angle) * bird.radius + weave;
    bird.root.position.z = bird.centerZ + Math.cos(bird.angle) * bird.radius;
    bird.root.position.y = bird.height + Math.sin(state.time * .7 + bird.phase) * 2.2 + (panic ? Math.min(16, (4 - state.alert.remaining) * 2) : 0);
    bird.root.rotation.y = bird.angle + Math.PI * .5;
    const flap = Math.sin(state.time * 9 + bird.phase) * .62;
    bird.parts.leftWing.rotation.z = Math.PI + flap;
    bird.parts.rightWing.rotation.z = -flap;
    const dx = bird.root.position.x - playerX; const dz = bird.root.position.z - playerZ;
    bird.root.visible = dx * dx + dz * dz < 650 * 650;
  }
}

function updateTumbleweeds(state, dt, playerX, playerZ, windStrength) {
  for (const item of state.tumbleweeds) {
    const speed = item.speed * windStrength;
    const dx = speed * dt;
    const dz = item.drift * speed * dt + Math.sin(state.time * .8 + item.phase) * dt * .35;
    let nextX = item.root.position.x + dx;
    let nextZ = item.root.position.z + dz;
    if (nextX > item.lane[2] || nextZ > item.lane[3] || nextZ < item.lane[1]) {
      nextX = item.lane[0]; nextZ = item.lane[1] + state.random() * (item.lane[3] - item.lane[1]);
    }
    if (isBlocked3D(nextX, nextZ, item.radius)) {
      item.drift *= -1; nextX = item.root.position.x; nextZ = item.root.position.z + item.drift * speed * dt * 3;
    }
    item.root.position.x = nextX; item.root.position.z = nextZ;
    item.root.position.y = groundHeightAt(nextX, nextZ) + item.radius + Math.abs(Math.sin(state.time * 3 + item.phase)) * .1;
    item.root.rotation.z -= speed * dt / item.radius;
    item.root.rotation.x += item.drift * dt;
    const px = nextX - playerX; const pz = nextZ - playerZ;
    item.root.visible = px * px + pz * pz < 430 * 430;
  }
}

export function updateAmbientLife3D(state, dt, context = {}) {
  if (!state) return;
  dt = clamp(dt || 0, 0, .05);
  state.time += dt;
  state.alert.remaining = Math.max(0, state.alert.remaining - dt);

  const player = context.playerPosition || context.player?.position || context.player?.mesh?.position || context.player || { x: 1e6, z: 1e6 };
  const playerX = Number.isFinite(player.x) ? player.x : 1e6;
  const playerZ = Number.isFinite(player.z) ? player.z : 1e6;
  const gunshot = context.gunshotPosition || context.gunshot?.position;
  const gunshotToken = context.gunshotToken ?? context.gunshot?.id;
  if (gunshot && (context.gunshotPulse || (gunshotToken != null && gunshotToken !== state.lastGunshotToken))) {
    alertAmbientLife3D(state, gunshot, context.gunshotRadius ?? 135, 4.2);
    state.lastGunshotToken = gunshotToken;
  }
  const danger = Boolean(context.danger || context.wantedLevel > 0);
  for (const actor of state.actors) {
    const dx = actor.root.position.x - playerX; const dz = actor.root.position.z - playerZ;
    actor.root.visible = dx * dx + dz * dz < 510 * 510;
    if (actor.root.visible || actor.fleeTimer > 0) updateGroundActor(state, actor, dt, playerX, playerZ, danger);
  }
  updateBirds(state, dt, playerX, playerZ);
  updateTumbleweeds(state, dt, playerX, playerZ, clamp(context.windStrength ?? 1, .25, 2.2));
}

export function disposeAmbientLife3D(state) {
  if (!state) return;
  state.group.removeFromParent();
  for (const geometry of Object.values(state.assets.geometry)) geometry.dispose();
  for (const material of Object.values(state.assets.material)) material.dispose();
  state.actors.length = 0; state.birds.length = 0; state.tumbleweeds.length = 0;
}

