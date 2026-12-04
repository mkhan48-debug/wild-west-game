import * as THREE from '../vendor/three.module.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const WORLD3D = Object.freeze({
  width: 1800,
  depth: 1400,
  minX: -900,
  maxX: 900,
  minZ: -700,
  maxZ: 700,
  safeInset: 8,
});

export const LOCATIONS3D = Object.freeze({
  town: { x: 0, z: 0, name: 'Tombstone · Allen Street' },
  dustfall: { x: 0, z: 0, name: 'Tombstone · Allen Street' },
  sheriff: { x: -105, z: -36, name: 'Tombstone City Hall & Marshal' },
  saloon: { x: 92, z: -42, name: 'The Oriental Saloon' },
  store: { x: -20, z: 105, name: "Vogan's General Store" },
  stable: { x: 188, z: 116, name: 'Crabtree Livery Stable' },
  ranch: { x: 0, z: 445, name: 'Calico Ranch' },
  chapel: { x: -88, z: -345, name: 'Hollow Chapel' },
  cemetery: { x: -248, z: -348, name: 'Hollow Cemetery' },
  railYard: { x: 460, z: 38, name: 'Rail Yard' },
  depot: { x: 330, z: -16, name: 'Tombstone Freight Depot' },
  canyon: { x: -505, z: 55, name: 'Red Canyon' },
  mine: { x: -535, z: -440, name: 'Argent Mine' },
  manor: { x: 525, z: -405, name: 'Blackthorn Manor' },
  southDesert: { x: 310, z: 500, name: 'South Desert' },
  outlawCamp: { x: -480, z: 430, name: 'Jackrabbit Camp' },
});

export const DISTRICTS3D = Object.freeze([
  { id: 'mine', name: 'Argent Mine', x: -880, z: -690, w: 520, d: 380 },
  { id: 'hollow', name: 'Hollow Cemetery', x: -350, z: -650, w: 510, d: 440 },
  { id: 'blackthorn', name: 'Blackthorn Estate', x: 270, z: -660, w: 580, d: 470 },
  { id: 'canyon', name: 'Red Canyon', x: -890, z: -250, w: 600, d: 520 },
  { id: 'dustfall', name: 'Tombstone · Arizona Territory', x: -285, z: -205, w: 610, d: 440 },
  { id: 'rail-yard', name: 'Tombstone Freight Yard', x: 310, z: -190, w: 550, d: 420 },
  { id: 'outlaw-country', name: 'Outlaw Country', x: -850, z: 275, w: 620, d: 390 },
  { id: 'south-desert', name: 'South Desert', x: -220, z: 255, w: 1060, d: 410 },
]);

const BUILDING_SPECS = [
  { id: 'sheriff', name: 'CITY HALL · MARSHAL', x: -105, z: -66, w: 58, d: 43, h: 30, wall: 0x9b5d3f, roof: 0x46342d, trim: 0xe2c89b, door: 'south', style: 'city-hall', material: 'brick' },
  { id: 'saloon', name: 'ORIENTAL SALOON', x: 92, z: -73, w: 76, d: 52, h: 36, wall: 0x7f372d, roof: 0x332522, trim: 0xd7a45e, door: 'south', balcony: true, style: 'oriental', material: 'pressed-metal' },
  { id: 'hotel', name: 'CRYSTAL PALACE', x: 182, z: -66, w: 57, d: 44, h: 34, wall: 0x9a744f, roof: 0x41342e, trim: 0xe0c492, door: 'south', balcony: true, style: 'crystal', material: 'brick' },
  { id: 'doctor', name: 'WYATT EARP BUILDING', x: -170, z: 92, w: 53, d: 40, h: 27, wall: 0xad8156, roof: 0x554238, trim: 0xead2a7, door: 'north', style: 'commercial' },
  { id: 'general', name: "VOGAN'S GENERAL", x: -20, z: 128, w: 68, d: 43, h: 30, wall: 0x8e6747, roof: 0x46352e, trim: 0xe0bc7c, door: 'north', style: 'commercial' },
  { id: 'gunsmith', name: 'C.S. FLY · PHOTO', x: 78, z: 118, w: 55, d: 42, h: 27, wall: 0x765441, roof: 0x392e2a, trim: 0xd4b178, door: 'north', style: 'fly' },
  { id: 'stable', name: 'CRABTREE LIVERY', x: 205, z: 136, w: 86, d: 58, h: 27, wall: 0x75513b, roof: 0x3a2d29, trim: 0xc08d5b, door: 'north', style: 'livery' },
  { id: 'newspaper', name: 'TOMBSTONE EPITAPH', x: 230, z: 205, w: 52, d: 39, h: 26, wall: 0x9a7b5d, roof: 0x41342d, trim: 0xe0c493, door: 'north', style: 'epitaph' },
  { id: 'assay', name: 'SAN JOSE HOUSE', x: -244, z: 96, w: 47, d: 37, h: 24, wall: 0xa58c70, roof: 0x473a33, trim: 0xd6c1a0, door: 'north', style: 'adobe', material: 'adobe' },
  { id: 'barber', name: 'BIRD CAGE THEATRE', x: 254, z: -69, w: 47, d: 40, h: 28, wall: 0x8f6248, roof: 0x45342d, trim: 0xe2c69b, door: 'south', style: 'bird-cage', material: 'brick' },
  { id: 'boarding-house', name: 'O.K. CORRAL', x: -258, z: -69, w: 51, d: 40, h: 25, wall: 0xb1906e, roof: 0x493b33, trim: 0xead6ad, door: 'south', style: 'ok-corral', material: 'adobe' },
  { id: 'home-west', name: 'COCHISE COURTHOUSE', x: -150, z: 194, w: 78, d: 54, h: 39, wall: 0x9d4d38, roof: 0x49342f, trim: 0xe0c49c, door: 'north', style: 'courthouse', material: 'brick' },
  { id: 'home-east', name: 'SCHIEFFELIN HALL', x: 125, z: 199, w: 70, d: 44, h: 36, wall: 0xb08d68, roof: 0x4b3a32, trim: 0xe1c79e, door: 'north', style: 'schieffelin', material: 'adobe' },
  { id: 'home-doctor', name: 'MINERS EXCHANGE', x: -247, z: 181, w: 44, d: 33, h: 22, wall: 0x8c6c50, roof: 0x45372f, trim: 0xcfb182, door: 'north', style: 'commercial' },
  { id: 'bank', name: 'COCHISE COUNTY BANK', x: -190, z: -67, w: 55, d: 41, h: 31, wall: 0xb09772, roof: 0x50463d, trim: 0xead8b2, door: 'south', style: 'bank', material: 'brick' },
  { id: 'chapel', name: 'HOLLOW CHAPEL', x: -80, z: -380, w: 55, d: 75, h: 39, wall: 0x696a67, roof: 0x2d3034, trim: 0xaaa594, door: 'south', steeple: true },
  { id: 'undertaker', name: 'UNDERTAKER', x: -278, z: -292, w: 49, d: 33, h: 23, wall: 0x5b5048, roof: 0x292725, trim: 0x9d9487, door: 'east' },
  { id: 'mine-office', name: 'ARGENT MINING CO.', x: -588, z: -475, w: 62, d: 39, h: 24, wall: 0x6f5946, roof: 0x39302b, trim: 0xb09262, door: 'south' },
  { id: 'mine-shed', name: '', x: -465, z: -405, w: 38, d: 30, h: 20, wall: 0x5b493a, roof: 0x342b27, trim: 0x8e704e, door: 'west' },
  { id: 'manor', name: 'BLACKTHORN MANOR', x: 535, z: -445, w: 126, d: 84, h: 48, wall: 0x55515d, roof: 0x23252e, trim: 0x98909e, door: 'south', manor: true },
  { id: 'gatehouse', name: '', x: 450, z: -310, w: 40, d: 29, h: 23, wall: 0x4c4853, roof: 0x22232a, trim: 0x817987, door: 'east' },
  { id: 'depot', name: 'TOMBSTONE FREIGHT', x: 330, z: -48, w: 83, d: 46, h: 28, wall: 0x916b4c, roof: 0x41342e, trim: 0xd0ae76, door: 'south' },
  { id: 'freight', name: 'FREIGHT', x: 500, z: -54, w: 101, d: 55, h: 31, wall: 0x6e4d3d, roof: 0x342d2a, trim: 0xa7805c, door: 'south' },
  { id: 'rail-shed', name: '', x: 560, z: 122, w: 78, d: 45, h: 27, wall: 0x61493c, roof: 0x302c2a, trim: 0x8e704f, door: 'west' },
  { id: 'ranch-house', name: 'CALICO RANCH', x: -30, z: 430, w: 87, d: 57, h: 29, wall: 0x986747, roof: 0x49332c, trim: 0xdab57b, door: 'south' },
  { id: 'ranch-barn', name: '', x: 105, z: 455, w: 87, d: 65, h: 34, wall: 0x7f4334, roof: 0x3f2c28, trim: 0xbd8659, door: 'west' },
  { id: 'ranch-bunkhouse', name: 'BUNKHOUSE', x: -93, z: 503, w: 46, d: 29, h: 21, wall: 0x8d6248, roof: 0x44312b, trim: 0xcaa578, door: 'south' },
  { id: 'ranch-shed', name: '', x: 110, z: 526, w: 38, d: 26, h: 19, wall: 0x704536, roof: 0x382a27, trim: 0xa97a54, door: 'west' },
  { id: 'mesa-homestead', name: 'MESA HOMESTEAD', x: 365, z: 425, w: 52, d: 38, h: 23, wall: 0x8c6042, roof: 0x47322b, trim: 0xc99c68, door: 'south' },
  { id: 'canyon-homestead', name: '', x: -352, z: 346, w: 44, d: 32, h: 21, wall: 0x79503d, roof: 0x3d302b, trim: 0xa97c59, door: 'south' },
  { id: 'east-waystation', name: 'WAYSTATION', x: 716, z: 332, w: 57, d: 41, h: 25, wall: 0x806047, roof: 0x42332e, trim: 0xc3a274, door: 'south' },
  { id: 'outlaw-shack', name: 'JACKRABBIT CAMP', x: -480, z: 420, w: 57, d: 39, h: 22, wall: 0x684432, roof: 0x342b27, trim: 0x93704e, door: 'south' },
];

export const COLLIDERS3D = [
  ...BUILDING_SPECS.map((b) => ({ id: b.id, shape: 'rect', x: b.x, z: b.z, w: b.w + 4, d: b.d + 4 })),
  { id: 'canyon-wall-west', shape: 'rect', x: -755, z: -15, w: 150, d: 500 },
  { id: 'canyon-wall-east', shape: 'rect', x: -355, z: -55, w: 125, d: 360 },
  { id: 'canyon-spur', shape: 'rect', x: -505, z: 230, w: 215, d: 85 },
  { id: 'mine-mouth', shape: 'rect', x: -700, z: -510, w: 78, d: 78 },
  { id: 'manor-fountain', shape: 'circle', x: 535, z: -315, r: 22 },
  { id: 'town-well', shape: 'circle', x: 304, z: 228, r: 13 },
  { id: 'water-tower', shape: 'circle', x: 665, z: 30, r: 17 },
  { id: 'ranch-well', shape: 'circle', x: 25, z: 535, r: 12 },
  { id: 'canyon-rock-a', shape: 'circle', x: -565, z: -180, r: 28 },
  { id: 'canyon-rock-b', shape: 'circle', x: -470, z: 175, r: 30 },
  { id: 'desert-rock-a', shape: 'circle', x: 390, z: 390, r: 20 },
  { id: 'desert-rock-b', shape: 'circle', x: 610, z: 525, r: 25 },
];

function rectHit(x, z, r, c) {
  const nx = Math.max(c.x - c.w / 2, Math.min(x, c.x + c.w / 2));
  const nz = Math.max(c.z - c.d / 2, Math.min(z, c.z + c.d / 2));
  return (x - nx) ** 2 + (z - nz) ** 2 < r * r;
}

export function isBlocked3D(x, z, r = 1) {
  if (x - r < WORLD3D.minX + WORLD3D.safeInset || x + r > WORLD3D.maxX - WORLD3D.safeInset
    || z - r < WORLD3D.minZ + WORLD3D.safeInset || z + r > WORLD3D.maxZ - WORLD3D.safeInset) return true;
  for (const collider of COLLIDERS3D) {
    if (collider.shape === 'circle') {
      if ((x - collider.x) ** 2 + (z - collider.z) ** 2 < (r + collider.r) ** 2) return true;
    } else if (rectHit(x, z, r, collider)) return true;
  }
  return false;
}

export function moveWithCollisions3D(object, dx, dz, r = 1) {
  const p = object.position || object;
  let blockedX = false;
  let blockedZ = false;
  if (!isBlocked3D(p.x + dx, p.z, r)) p.x += dx; else blockedX = true;
  if (!isBlocked3D(p.x, p.z + dz, r)) p.z += dz; else blockedZ = true;
  p.y = groundHeightAt(p.x, p.z);
  return { x: p.x, z: p.z, blockedX, blockedZ };
}

export function lineBlocked3D(x1, z1, x2, z2) {
  const distance = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.ceil(distance / 5));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isBlocked3D(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, .2)) return true;
  }
  return false;
}

export function districtAt3D(x, z) {
  return DISTRICTS3D.find((d) => x >= d.x && x <= d.x + d.w && z >= d.z && z <= d.z + d.d)
    || { id: 'badlands', name: 'Cochise County · Arizona Territory' };
}

export function groundHeightAt(x, z) {
  let y = Math.sin(x * .012) * 1.1 + Math.cos(z * .015) * .8 + Math.sin((x + z) * .005) * 1.2;
  if (x < -300 && z > -250 && z < 310) y += 4 + Math.sin(z * .025) * 2;
  if (x < -380 && z < -280) y += 2.5;
  if (x > 300 && z < -250) y += 1.8;
  if (Math.abs(x) < 300 && Math.abs(z) < 230) y *= .18;
  if (Math.abs(x) < 200 && z > 300 && z < 570) y *= .28;
  return y;
}

const ROAD_PATHS = [
  // Tombstone's 1882 grid: Allen Street is the broad commercial spine,
  // with Fremont to the north, Toughnut to the south, and numbered cross streets.
  { width: 38, points: [[-285, 0], [315, 0]] },
  { width: 25, points: [[-305, -148], [325, -148]] },
  { width: 22, points: [[-305, 258], [325, 258]] },
  { width: 23, points: [[-272, -175], [-272, 282]] },
  { width: 23, points: [[-168, -175], [-168, 282]] },
  { width: 23, points: [[-62, -175], [-62, 282]] },
  { width: 23, points: [[48, -175], [48, 282]] },
  { width: 23, points: [[158, -175], [158, 282]] },
  { width: 23, points: [[268, -175], [268, 282]] },
  { width: 18, points: [[-5, -5], [-18, -210], [-90, -335]] },
  { width: 21, points: [[0, 18], [-5, 245], [0, 445]] },
  { width: 18, points: [[275, 8], [365, 20], [520, 55]] },
  { width: 21, points: [[-280, 0], [-390, 25], [-505, 55], [-680, 25]] },
  { width: 17, points: [[-500, 35], [-525, -200], [-535, -440]] },
  { width: 16, points: [[245, -95], [350, -240], [525, -405]] },
  { width: 19, points: [[0, 445], [250, 500], [520, 470], [760, 350]] },
  { width: 16, points: [[-180, 150], [-330, 310], [-480, 430]] },
];

function seededRandom(seed = 0x6ca11c0) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function setShadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function material(color, roughness = .82, metalness = .02, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function makeGroundTexture(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 768;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 768, 768);
  gradient.addColorStop(0, '#946849');
  gradient.addColorStop(.46, '#b98558');
  gradient.addColorStop(1, '#7e5944');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 768, 768);
  const random = seededRandom(0x51c0ffee);
  for (let i = 0; i < 12000; i++) {
    const tone = random() > .56 ? 28 : -30;
    const alpha = .025 + random() * .07;
    context.fillStyle = tone > 0 ? `rgba(245,220,173,${alpha})` : `rgba(58,39,31,${alpha})`;
    const size = .4 + random() * 2.5;
    context.fillRect(random() * 768, random() * 768, size * 2.3, size);
  }
  context.globalAlpha = .07;
  context.strokeStyle = '#3c241c';
  context.lineWidth = 1;
  for (let y = 0; y < 768; y += 24) {
    context.beginPath();
    context.moveTo(0, y + Math.sin(y) * 3);
    context.bezierCurveTo(200, y - 5, 520, y + 8, 768, y);
    context.stroke();
  }
  context.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 8);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  return texture;
}

function createTerrain(group, renderer) {
  const geometry = new THREE.PlaneGeometry(WORLD3D.width, WORLD3D.depth, 180, 140);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    position.setY(i, groundHeightAt(position.getX(i), position.getZ(i)));
  }
  geometry.computeVertexNormals();
  const ground = setShadow(new THREE.Mesh(geometry, material(0xffffff, .95, 0, { map: makeGroundTexture(renderer) })), false, true);
  group.add(ground);
  return ground;
}

function addSegment(group, a, b, width, mat, yOffset = .08, height = .16) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const length = Math.hypot(dx, dz);
  const x = (a[0] + b[0]) / 2;
  const z = (a[1] + b[1]) / 2;
  const mesh = setShadow(new THREE.Mesh(new THREE.BoxGeometry(length, height, width), mat), false, true);
  mesh.position.set(x, groundHeightAt(x, z) + yOffset, z);
  mesh.rotation.y = -Math.atan2(dz, dx);
  group.add(mesh);
  return mesh;
}

function createRoads(group) {
  const roadMaterial = material(0x8c5a3a, 1, 0);
  const edgeMaterial = material(0xc58b55, .98, 0);
  for (const path of ROAD_PATHS) {
    for (let i = 1; i < path.points.length; i++) {
      addSegment(group, path.points[i - 1], path.points[i], path.width + 4, edgeMaterial, .03, .1);
      addSegment(group, path.points[i - 1], path.points[i], path.width, roadMaterial, .09, .12);
    }
  }
}

function signTexture(text, foreground = '#f2d19a', background = '#38251f') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#a87544';
  context.lineWidth = 12;
  context.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  context.fillStyle = foreground;
  const fontSize = clamp(Math.floor(730 / Math.max(10, text.length)), 28, 58);
  context.font = `800 ${fontSize}px Georgia, serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 256, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function addBoardwalkPlanks(building, spec, frontZ) {
  const points = [];
  const halfWidth = (spec.w + 8) / 2;
  for (let x = -halfWidth + 2.4; x < halfWidth; x += 2.8) {
    points.push(new THREE.Vector3(x, 1.13, frontZ - .2), new THREE.Vector3(x, 1.13, frontZ + 8.15));
  }
  const seams = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: 0x39271f, transparent: true, opacity: .55 }),
  );
  building.add(seams);
}

function addHistoricFacade(building, spec, frontZ, trimMaterial, wallMaterial) {
  const style = spec.style;
  const falseFrontStyles = new Set(['city-hall', 'oriental', 'crystal', 'commercial', 'fly', 'epitaph', 'bird-cage', 'ok-corral', 'bank']);
  if (falseFrontStyles.has(style)) {
    const stepped = style === 'ok-corral';
    const facadeHeight = stepped ? 9 : style === 'city-hall' ? 11 : 8;
    const facade = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w + 1.8, facadeHeight, 1.15), wallMaterial));
    facade.position.set(0, spec.h + facadeHeight * .32, frontZ + .48);
    building.add(facade);
    const cornice = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w + 5, 1.25, 2.05), trimMaterial));
    cornice.position.set(0, spec.h + facadeHeight * .79, frontZ + .72);
    building.add(cornice);
    if (stepped) {
      const crown = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w * .48, 4.4, 1.3), wallMaterial));
      crown.position.set(0, spec.h + facadeHeight + 1.1, frontZ + .5);
      building.add(crown);
    }
  }

  if (spec.material === 'brick') {
    for (const side of [-1, 1]) {
      for (let row = 0; row < 6; row++) {
        const quoin = setShadow(new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.4, 1.5), trimMaterial));
        quoin.position.set(side * (spec.w / 2 + .45), 2.1 + row * 5.2, frontZ + .55);
        building.add(quoin);
      }
    }
    for (let y = 5; y < spec.h; y += 5.2) {
      const course = new THREE.Mesh(new THREE.BoxGeometry(spec.w - 5, .24, .2), trimMaterial);
      course.position.set(0, y, frontZ + .64); course.castShadow = false; building.add(course);
    }
  }

  if (style === 'oriental') {
    for (let x = -spec.w * .38; x <= spec.w * .38; x += spec.w * .19) {
      const pressedPanel = new THREE.Mesh(new THREE.BoxGeometry(.55, 12, .55), trimMaterial);
      pressedPanel.position.set(x, spec.h - 7, frontZ + .95); building.add(pressedPanel);
    }
    const medallion = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, .65, 18), material(0xc18a43, .35, .62));
    medallion.rotation.x = Math.PI / 2; medallion.position.set(0, spec.h + 4, frontZ + 1.25); building.add(medallion);
  }

  if (style === 'city-hall') {
    for (const x of [-spec.w * .43, -spec.w * .15, spec.w * .15, spec.w * .43]) {
      const finial = setShadow(new THREE.Mesh(new THREE.ConeGeometry(1.25, 4.5, 8), trimMaterial));
      finial.position.set(x, spec.h + 11, frontZ + .72); building.add(finial);
    }
    const pediment = setShadow(new THREE.Mesh(new THREE.ConeGeometry(9, 6.5, 3), trimMaterial));
    pediment.position.set(0, spec.h + 8.4, frontZ + 1); pediment.rotation.z = -Math.PI / 2; building.add(pediment);
  }

  if (style === 'bird-cage') {
    for (const x of [-13, 0, 13]) {
      const recess = new THREE.Mesh(new THREE.PlaneGeometry(8, 12), material(0x211b1a, .88, .01));
      recess.position.set(x, 7.2, frontZ + 1.02); building.add(recess);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(4.1, .48, 7, 20, Math.PI), trimMaterial);
      arch.position.set(x, 13.1, frontZ + 1.2); building.add(arch);
    }
  }

  if (style === 'courthouse') {
    const pavilion = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w * .38, spec.h * .9, 7), wallMaterial));
    pavilion.position.set(0, spec.h * .48, frontZ + 3.4); building.add(pavilion);
    for (const x of [-8.5, 8.5]) {
      const column = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.45, 18, 12), trimMaterial));
      column.position.set(x, 9.2, frontZ + 8); building.add(column);
    }
    const belt = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w + 2, 1.2, spec.d + 2), trimMaterial));
    belt.position.y = spec.h * .5; building.add(belt);
    const cupola = setShadow(new THREE.Mesh(new THREE.BoxGeometry(16, 12, 16), wallMaterial));
    cupola.position.set(0, spec.h + 14, -2); building.add(cupola);
    for (const side of [-1, 1]) for (const z of [-1, 1]) {
      const window = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 6), material(0x26353b, .32, .08));
      window.position.set(side * 8.02, spec.h + 14, z * 3.2); window.rotation.y = side * Math.PI / 2; building.add(window);
    }
    const cupolaRoof = setShadow(new THREE.Mesh(new THREE.ConeGeometry(13, 8, 4), material(spec.roof, .68, .12)));
    cupolaRoof.position.set(0, spec.h + 24, -2); cupolaRoof.rotation.y = Math.PI / 4; building.add(cupolaRoof);
    const railMat = material(0x332b28, .48, .55);
    for (let i = 0; i < 12; i++) {
      const angle = i / 12 * TAU;
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 4.5, 6), railMat);
      rail.position.set(Math.cos(angle) * 11, spec.h + 27.4, -2 + Math.sin(angle) * 11); building.add(rail);
    }
  }

  if (style === 'schieffelin') {
    for (const x of [-spec.w * .42, spec.w * .42]) {
      const pilaster = setShadow(new THREE.Mesh(new THREE.BoxGeometry(3.4, spec.h + 3, 3), trimMaterial));
      pilaster.position.set(x, spec.h / 2, frontZ + .4); building.add(pilaster);
    }
    const dateStone = new THREE.Mesh(new THREE.PlaneGeometry(13, 4.5), new THREE.MeshBasicMaterial({ map: signTexture('1881', '#5b392a', '#d6c09b') }));
    dateStone.position.set(0, spec.h - 4, frontZ + .82); building.add(dateStone);
  }
}

function addFacadeWindow(group, x, y, z, side, trimColor, glow = false) {
  const geometry = side === 'z' ? new THREE.BoxGeometry(8, 9, .65) : new THREE.BoxGeometry(.65, 9, 8);
  const windowMaterial = material(glow ? 0xf0a755 : 0x48606b, .35, .12, {
    emissive: glow ? 0xd36c26 : 0x071018,
    emissiveIntensity: glow ? .7 : .18,
  });
  const window = setShadow(new THREE.Mesh(geometry, windowMaterial), false, false);
  window.position.set(x, y, z);
  group.add(window);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: trimColor }));
  frame.position.copy(window.position);
  group.add(frame);
}

function addBuilding(group, spec, lanternAnchors) {
  const y = groundHeightAt(spec.x, spec.z);
  const building = new THREE.Group();
  building.position.set(spec.x, y, spec.z);
  // South-row buildings face north toward Allen Street; the rest retain the
  // original south-facing frontage so gameplay coordinates remain unchanged.
  if (spec.door === 'north') building.rotation.y = Math.PI;
  building.name = spec.id;
  const wallMaterial = material(spec.wall, .87, .01);
  const trimMaterial = material(spec.trim, .68, .02);
  const roofMaterial = material(spec.roof, .72, .08);
  const walls = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h, spec.d), wallMaterial));
  walls.position.y = spec.h / 2 + .2;
  building.add(walls);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-spec.w / 2 - 2.5, 0);
  roofShape.lineTo(spec.w / 2 + 2.5, 0);
  roofShape.lineTo(0, Math.min(15, spec.h * .34));
  roofShape.closePath();
  const roofGeometry = new THREE.ExtrudeGeometry(roofShape, { depth: spec.d + 6, bevelEnabled: true, bevelSize: .65, bevelThickness: .65, bevelSegments: 1 });
  roofGeometry.translate(0, 0, -(spec.d + 6) / 2);
  const roof = setShadow(new THREE.Mesh(roofGeometry, roofMaterial));
  roof.position.y = spec.h + .2;
  building.add(roof);

  const frontZ = spec.d / 2 + .42;
  const doorW = spec.id === 'stable' || spec.id === 'ranch-barn' ? 18 : 9;
  const doorH = spec.id === 'stable' || spec.id === 'ranch-barn' ? 17 : 13;
  const door = setShadow(new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, .9), material(0x38251f, .86, .03)));
  door.position.set(0, doorH / 2, spec.d / 2 + .5);
  building.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.55, 8, 6), material(0xc7a45c, .28, .75));
  knob.position.set(doorW * .31, doorH / 2, spec.d / 2 + 1.05);
  building.add(knob);

  const windowY = Math.min(15, spec.h * .55);
  const windowCount = Math.max(2, Math.floor(spec.w / 25));
  for (let i = 0; i < windowCount; i++) {
    const wx = -spec.w * .34 + (windowCount === 1 ? 0 : i * spec.w * .68 / (windowCount - 1));
    if (Math.abs(wx) < doorW * .8) continue;
    addFacadeWindow(building, wx, windowY, frontZ, 'z', spec.trim, spec.id === 'saloon' || spec.id === 'hotel' || spec.id === 'manor');
  }
  if (spec.d >= 36 && spec.id !== 'stable' && spec.id !== 'ranch-barn') {
    addFacadeWindow(building, spec.w / 2 + .36, windowY, 0, 'x', spec.trim, spec.id === 'hotel' || spec.id === 'manor');
    addFacadeWindow(building, -spec.w / 2 - .36, windowY, 0, 'x', spec.trim, false);
  }

  if (['hotel', 'doctor', 'boarding-house', 'home-west', 'home-east', 'home-doctor', 'ranch-house', 'ranch-bunkhouse', 'mesa-homestead', 'canyon-homestead', 'east-waystation', 'manor'].includes(spec.id)) {
    const chimney = setShadow(new THREE.Mesh(new THREE.BoxGeometry(4.5, 11, 4.5), material(0x51433b, .95, .02)));
    chimney.position.set(-spec.w * .27, spec.h + 7.2, -spec.d * .1);
    building.add(chimney);
    const cap = setShadow(new THREE.Mesh(new THREE.BoxGeometry(5.5, 1, 5.5), material(0x393230, .86, .08)));
    cap.position.set(chimney.position.x, chimney.position.y + 5.6, chimney.position.z);
    building.add(cap);
  }

  const boardwalk = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w + 9, 1.1, 9), material(0x725039, .95, 0)));
  boardwalk.position.set(0, .55, spec.d / 2 + 4.2);
  building.add(boardwalk);
  addBoardwalkPlanks(building, spec, spec.d / 2 + .4);
  if (!['courthouse', 'schieffelin'].includes(spec.style)) {
    const awning = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w + 4, .8, 8), trimMaterial));
    awning.position.set(0, Math.min(spec.h - 3, 17), spec.d / 2 + 3.2);
    awning.rotation.x = -.12;
    building.add(awning);
    for (let x = -spec.w / 2 + 4; x <= spec.w / 2 - 4; x += Math.max(13, spec.w / 4)) {
      const post = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.55, .7, Math.min(spec.h - 3, 17), 8), trimMaterial));
      post.position.set(x, Math.min(spec.h - 3, 17) / 2, spec.d / 2 + 7);
      building.add(post);
    }
  }

  addHistoricFacade(building, spec, frontZ, trimMaterial, wallMaterial);

  if (spec.name) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(spec.w * .82, 56), 10), new THREE.MeshBasicMaterial({ map: signTexture(spec.name), transparent: false }));
    sign.position.set(0, Math.min(spec.h - 4, 20), spec.d / 2 + 4.06);
    building.add(sign);
  }

  if (spec.balcony) {
    const balcony = setShadow(new THREE.Mesh(new THREE.BoxGeometry(spec.w * .88, 1, 11), material(0x5b3c2f, .9, 0)));
    balcony.position.set(0, 20, spec.d / 2 + 5);
    building.add(balcony);
    for (let x = -spec.w * .4; x <= spec.w * .4; x += 6) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(.2, .25, 5.5, 6), trimMaterial);
      rail.position.set(x, 23, spec.d / 2 + 10);
      building.add(rail);
    }
  }

  if (spec.steeple) {
    const tower = setShadow(new THREE.Mesh(new THREE.BoxGeometry(18, 25, 18), wallMaterial));
    tower.position.set(0, spec.h + 15, -5);
    building.add(tower);
    const steeple = setShadow(new THREE.Mesh(new THREE.ConeGeometry(13, 25, 4), roofMaterial));
    steeple.position.set(0, spec.h + 40, -5);
    steeple.rotation.y = Math.PI / 4;
    building.add(steeple);
    const crossMaterial = material(0x2c2726, .5, .2);
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(1.2, 13, 1.2), crossMaterial);
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(7, 1.2, 1.2), crossMaterial);
    crossA.position.set(0, spec.h + 56, -5); crossB.position.set(0, spec.h + 58, -5);
    building.add(crossA, crossB);
  }

  if (spec.manor) {
    const columnMaterial = material(0xa19aa5, .62, .03);
    for (const x of [-45, -15, 15, 45]) {
      const column = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.7, 29, 12), columnMaterial));
      column.position.set(x, 15, spec.d / 2 + 10);
      building.add(column);
    }
    const crest = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(8, 10, 1.2, 20), material(0x692e43, .45, .3)));
    crest.rotation.x = Math.PI / 2;
    crest.position.set(0, 33, spec.d / 2 + 3.6);
    building.add(crest);
  }

  group.add(building);
  const frontage = spec.door === 'north' ? -1 : 1;
  lanternAnchors.push({ x: spec.x - spec.w * .32, z: spec.z + frontage * (spec.d / 2 + 8), y: y + 12 });
  lanternAnchors.push({ x: spec.x + spec.w * .32, z: spec.z + frontage * (spec.d / 2 + 8), y: y + 12 });
  return building;
}

function addFenceLine(group, x1, z1, x2, z2, spacing = 9, height = 2.35) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  const count = Math.max(2, Math.floor(length / spacing));
  const wood = material(0x4c3529, .96, 0);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = x1 + dx * t;
    const z = z1 + dz * t;
    const post = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.35, .48, height, 6), wood));
    post.position.set(x, groundHeightAt(x, z) + height / 2, z);
    group.add(post);
  }
  for (const y of [height * .35, height * .72]) {
    const rail = addSegment(group, [x1, z1], [x2, z2], .58, wood, y, .55);
    rail.castShadow = true;
  }
}

function createFences(group) {
  addFenceLine(group, -125, 365, 155, 365, 11);
  addFenceLine(group, -125, 365, -125, 545, 11);
  addFenceLine(group, -125, 545, 155, 545, 11);
  addFenceLine(group, 155, 365, 155, 545, 11);
  addFenceLine(group, -360, -520, -360, -260, 9);
  addFenceLine(group, -360, -520, -160, -520, 9);
  addFenceLine(group, -360, -260, -160, -260, 9);
  addFenceLine(group, 355, -555, 720, -555, 10, 3.25);
  addFenceLine(group, 720, -555, 720, -250, 10, 3.25);
  addFenceLine(group, 355, -555, 355, -250, 10, 3.25);
  addFenceLine(group, 355, -250, 465, -250, 10, 3.25);
  addFenceLine(group, 600, -250, 720, -250, 10, 3.25);
}

function addHitchingRail(group, x, z, length = 18, rotation = 0) {
  const hitch = new THREE.Group();
  hitch.position.set(x, groundHeightAt(x, z), z);
  hitch.rotation.y = rotation;
  const wood = material(0x4a3227, .97, 0);
  for (const px of [-length / 2, length / 2]) {
    const post = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.42, .55, 5.5, 7), wood));
    post.position.set(px, 2.7, 0);
    hitch.add(post);
  }
  const rail = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.35, .42, length + 1.2, 7), wood));
  rail.rotation.z = Math.PI / 2;
  rail.position.y = 4.1;
  hitch.add(rail);
  group.add(hitch);
}

function addWaterTrough(group, x, z, rotation = 0, length = 15) {
  const trough = new THREE.Group();
  trough.position.set(x, groundHeightAt(x, z), z);
  trough.rotation.y = rotation;
  const wood = material(0x563a2c, .95, .01);
  const waterMaterial = material(0x436b72, .2, .25, { transparent: true, opacity: .82 });
  const floor = setShadow(new THREE.Mesh(new THREE.BoxGeometry(length, .7, 4.4), wood));
  floor.position.y = 1.25;
  trough.add(floor);
  for (const side of [-1, 1]) {
    const wall = setShadow(new THREE.Mesh(new THREE.BoxGeometry(length + .6, 2.7, .55), wood));
    wall.position.set(0, 2.1, side * 2.15);
    trough.add(wall);
  }
  for (const end of [-1, 1]) {
    const wall = setShadow(new THREE.Mesh(new THREE.BoxGeometry(.55, 2.7, 4.8), wood));
    wall.position.set(end * length / 2, 2.1, 0);
    trough.add(wall);
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(length - .8, 3.5), waterMaterial);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 3.25;
  trough.add(water);
  group.add(trough);
}

function addBench(group, x, z, rotation = 0) {
  const bench = new THREE.Group();
  bench.position.set(x, groundHeightAt(x, z), z);
  bench.rotation.y = rotation;
  const wood = material(0x62432f, .92, .01);
  const seat = setShadow(new THREE.Mesh(new THREE.BoxGeometry(9, .65, 2.3), wood));
  seat.position.y = 2.4;
  const back = setShadow(new THREE.Mesh(new THREE.BoxGeometry(9, 3.3, .55), wood));
  back.position.set(0, 3.8, -1);
  bench.add(seat, back);
  for (const xLeg of [-3.4, 3.4]) {
    const leg = setShadow(new THREE.Mesh(new THREE.BoxGeometry(.6, 2.5, .6), wood));
    leg.position.set(xLeg, 1.25, 0);
    bench.add(leg);
  }
  group.add(bench);
}

function createTownClutter(group) {
  const barrelMaterial = material(0x5d3b29, .88, .08);
  const hoopMaterial = material(0x34343a, .4, .72);
  const crateMaterial = material(0x765039, .94, .01);
  const hayMaterial = material(0xb88a42, .98, 0);
  const barrelGeometry = new THREE.CylinderGeometry(2.05, 2.05, 5.2, 12, 1, false);
  const hoopGeometry = new THREE.TorusGeometry(2.08, .16, 5, 12);
  const crateGeometry = new THREE.BoxGeometry(5.3, 5.3, 5.3);
  const hayGeometry = new THREE.BoxGeometry(7.5, 4.2, 5.2);
  const barrels = [
    [-132, -39, 0], [-124, -40, .08], [65, -40, -.1], [70, -41, .06], [118, -40, .1],
    [217, 171, .03], [227, 169, -.12], [-47, 157, .06], [-39, 158, -.06], [316, -19, .1],
    [353, -19, -.1], [69, 481, .06], [77, 483, -.08], [-68, 474, .1], [377, 451, 0],
  ];
  const crates = [
    [-153, -38, .08], [-160, -37, -.04], [146, -41, .05], [155, -40, -.08], [238, 165, .04],
    [243, 165, -.05], [-14, 156, .03], [-7, 157, -.08], [333, -19, .06], [342, -18, -.04],
    [120, 493, .07], [128, 494, -.06], [-111, 528, .08], [705, 359, -.05],
  ];
  const hay = [
    [169, 167, 0], [178, 167, .07], [183, 171, -.05], [84, 499, 0], [94, 501, .08],
    [130, 505, -.06], [142, 505, .04], [339, 455, .02], [-372, 365, .06],
  ];
  const barrelMesh = new THREE.InstancedMesh(barrelGeometry, barrelMaterial, barrels.length);
  const hoopMeshA = new THREE.InstancedMesh(hoopGeometry, hoopMaterial, barrels.length);
  const hoopMeshB = new THREE.InstancedMesh(hoopGeometry, hoopMaterial, barrels.length);
  const crateMesh = new THREE.InstancedMesh(crateGeometry, crateMaterial, crates.length);
  const hayMesh = new THREE.InstancedMesh(hayGeometry, hayMaterial, hay.length);
  const dummy = new THREE.Object3D();
  barrels.forEach(([x, z, tilt], index) => {
    const y = groundHeightAt(x, z);
    dummy.position.set(x, y + 2.6, z); dummy.rotation.set(tilt, index * .37, tilt * .4); dummy.scale.setScalar(1);
    dummy.updateMatrix(); barrelMesh.setMatrixAt(index, dummy.matrix);
    for (const [hoop, yOffset] of [[hoopMeshA, -1.55], [hoopMeshB, 1.55]]) {
      dummy.position.set(x, y + 2.6 + yOffset, z); dummy.rotation.set(Math.PI / 2 + tilt, index * .37, 0);
      dummy.updateMatrix(); hoop.setMatrixAt(index, dummy.matrix);
    }
  });
  crates.forEach(([x, z, ry], index) => {
    dummy.position.set(x, groundHeightAt(x, z) + 2.65, z); dummy.rotation.set(0, ry, index % 3 ? 0 : .025); dummy.scale.setScalar(1);
    dummy.updateMatrix(); crateMesh.setMatrixAt(index, dummy.matrix);
  });
  hay.forEach(([x, z, ry], index) => {
    dummy.position.set(x, groundHeightAt(x, z) + 2.1, z); dummy.rotation.set(0, ry, 0); dummy.scale.setScalar(1);
    dummy.updateMatrix(); hayMesh.setMatrixAt(index, dummy.matrix);
  });
  for (const mesh of [barrelMesh, hoopMeshA, hoopMeshB, crateMesh, hayMesh]) {
    mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  }

  for (const [x, z, length, rotation] of [
    [-103, -36, 22, 0], [90, -37, 25, 0], [193, -36, 18, 0], [-18, 160, 24, 0],
    [197, 170, 28, 0], [-20, 96, 25, 0], [78, 91, 22, 0], [205, 96, 30, 0],
    [-37, 478, 24, 0], [86, 493, 24, 0], [357, 456, 19, 0],
  ]) addHitchingRail(group, x, z, length, rotation);
  addWaterTrough(group, 166, 176, 0, 19);
  addWaterTrough(group, 30, 488, .12, 18);
  addWaterTrough(group, 340, 466, 0, 14);
  for (const [x, z, rotation] of [[-87, -38, 0], [100, -38, 0], [-23, 158, Math.PI], [170, 159, Math.PI], [-52, 477, 0]]) {
    addBench(group, x, z, rotation);
  }

  // A compact produce market gives the secondary street a daily purpose.
  const market = new THREE.Group();
  market.position.set(245, groundHeightAt(245, 51), 51);
  const marketWood = material(0x62432f, .92, .01);
  const canvas = material(0xb85a42, .84, .01, { side: THREE.DoubleSide });
  const counter = setShadow(new THREE.Mesh(new THREE.BoxGeometry(23, 4.8, 6), marketWood)); counter.position.y = 2.4; market.add(counter);
  for (const x of [-10, 10]) {
    const post = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.35, .45, 13, 7), marketWood)); post.position.set(x, 6.5, 0); market.add(post);
  }
  const canopy = setShadow(new THREE.Mesh(new THREE.BoxGeometry(25, .55, 10), canvas)); canopy.position.y = 12; canopy.rotation.x = -.05; market.add(canopy);
  const produceMaterial = material(0xb56f31, .86, .01);
  for (let i = 0; i < 12; i++) {
    const produce = new THREE.Mesh(new THREE.SphereGeometry(.65 + (i % 3) * .09, 7, 5), produceMaterial);
    produce.position.set(-8.5 + (i % 6) * 3.3, 5.25, -1 + Math.floor(i / 6) * 2.1); market.add(produce);
  }
  group.add(market);

  const wanted = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), new THREE.MeshBasicMaterial({ map: signTexture('WANTED', '#3a2018', '#d8b77d') }));
  wanted.position.set(-75.5, groundHeightAt(-75.5, -57) + 11.5, -57); wanted.rotation.y = -Math.PI / 2; group.add(wanted);
}

function createRanchDetails(group) {
  const animated = [];
  const metal = material(0x55545a, .42, .68);
  const darkMetal = material(0x39393d, .46, .7);
  const wood = material(0x50362a, .94, .01);

  // Tall windmill, deliberately placed on the opening vista from Jane's spawn.
  const x = -88; const z = 566; const y = groundHeightAt(x, z);
  const windmill = new THREE.Group(); windmill.position.set(x, y, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.32, .58, 38, 7), darkMetal));
    leg.position.set(sx * 5.5, 18.5, sz * 4.6); leg.rotation.z = sx * -.11; leg.rotation.x = sz * .08; windmill.add(leg);
  }
  for (const hy of [8, 18, 28]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(12, .45, .45), darkMetal); brace.position.y = hy; windmill.add(brace);
    const braceZ = new THREE.Mesh(new THREE.BoxGeometry(.45, .45, 10), darkMetal); braceZ.position.y = hy; windmill.add(braceZ);
  }
  const rotor = new THREE.Group(); rotor.position.set(0, 38, 5.3);
  const hub = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 3, 12), metal)); hub.rotation.x = Math.PI / 2; rotor.add(hub);
  for (let i = 0; i < 12; i++) {
    const bladePivot = new THREE.Group(); bladePivot.rotation.z = i * TAU / 12;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(.38, 14, .35), darkMetal); spoke.position.y = 7.2; bladePivot.add(spoke);
    const blade = setShadow(new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.2, .22), metal)); blade.position.set(1.25, 10.8, 0); blade.rotation.z = -.08; bladePivot.add(blade);
    rotor.add(bladePivot);
  }
  const tail = setShadow(new THREE.Mesh(new THREE.BoxGeometry(8, 5, .3), material(0x8b3f34, .68, .25))); tail.position.set(8, 38, 4.8); windmill.add(tail);
  windmill.add(rotor); group.add(windmill); animated.push(rotor);

  const silo = new THREE.Group(); silo.position.set(154, groundHeightAt(154, 495), 495);
  const siloBody = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11, 32, 18), material(0x756961, .58, .28))); siloBody.position.y = 16; silo.add(siloBody);
  const siloRoof = setShadow(new THREE.Mesh(new THREE.ConeGeometry(11.4, 8, 18), material(0x494344, .48, .48))); siloRoof.position.y = 36; silo.add(siloRoof);
  for (let rung = 0; rung < 10; rung++) { const step = new THREE.Mesh(new THREE.BoxGeometry(3.8, .28, .35), darkMetal); step.position.set(-10.7, 4 + rung * 2.8, 0); silo.add(step); }
  group.add(silo);

  // Working corral and a separate grazing pen make the ranch feel occupied.
  addFenceLine(group, 170, 390, 292, 390, 10);
  addFenceLine(group, 292, 390, 292, 530, 10);
  addFenceLine(group, 170, 530, 292, 530, 10);
  addFenceLine(group, 170, 390, 170, 448, 10);
  addFenceLine(group, 170, 474, 170, 530, 10);

  // Laundry and saddle blankets add small-scale movement and domestic detail.
  const laundry = new THREE.Group(); laundry.position.set(-94, groundHeightAt(-94, 470), 470);
  for (const px of [-12, 12]) { const post = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.3, .42, 8.5, 7), wood)); post.position.set(px, 4.25, 0); laundry.add(post); }
  const linePoints = [new THREE.Vector3(-12, 7.8, 0), new THREE.Vector3(0, 7.25, 0), new THREE.Vector3(12, 7.8, 0)];
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePoints), new THREE.LineBasicMaterial({ color: 0x2d2725 })); laundry.add(line);
  const clothColors = [0xe0c89f, 0x7c3f35, 0x486a73, 0xd6b66e];
  for (let i = 0; i < 4; i++) { const cloth = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 3.5), material(clothColors[i], .9, 0, { side: THREE.DoubleSide })); cloth.position.set(-8 + i * 5.3, 5.6 + (i % 2) * .18, 0); laundry.add(cloth); }
  group.add(laundry);
  return animated;
}

function createTombstoneHistoricCore(group) {
  const adobe = material(0xa98a67, .97, .01);
  const paleAdobe = material(0xc0a17a, .98, 0);
  const timber = material(0x4a3226, .96, .01);
  const iron = material(0x39383a, .42, .7);

  // The O.K. Corral office stood on Allen between Third and Fourth; its long
  // stable yard ran north toward Fremont. The low stepped adobe wall and timber
  // pens make that footprint legible from both streets.
  const corral = new THREE.Group();
  corral.position.set(-258, groundHeightAt(-258, -94), -94);
  const rearWall = setShadow(new THREE.Mesh(new THREE.BoxGeometry(58, 8, 2.2), adobe)); rearWall.position.set(0, 4, -55); corral.add(rearWall);
  for (const side of [-1, 1]) {
    const wall = setShadow(new THREE.Mesh(new THREE.BoxGeometry(2.2, 8, 108), adobe)); wall.position.set(side * 29, 4, -1); corral.add(wall);
    const crown = setShadow(new THREE.Mesh(new THREE.BoxGeometry(4.5, 3.5, 11), paleAdobe)); crown.position.set(side * 29, 9.2, 48); corral.add(crown);
  }
  for (let z = -45; z <= 36; z += 18) {
    const rail = setShadow(new THREE.Mesh(new THREE.BoxGeometry(48, .7, .7), timber)); rail.position.set(0, 4.1, z); corral.add(rail);
    for (const x of [-24, 0, 24]) { const post = setShadow(new THREE.Mesh(new THREE.BoxGeometry(.8, 6, .8), timber)); post.position.set(x, 3, z); corral.add(post); }
  }
  const gate = setShadow(new THREE.Mesh(new THREE.BoxGeometry(18, 6, .8), timber)); gate.position.set(0, 3.2, 47); corral.add(gate);
  group.add(corral);

  // Wagon ruts and hoof-worn tracks keep broad Allen Street from reading like
  // a clean modern plaza.
  const rutMaterial = new THREE.LineBasicMaterial({ color: 0x6e4937, transparent: true, opacity: .5 });
  for (const z of [-10, -5, 7, 12]) {
    const points = [];
    for (let x = -300; x <= 320; x += 22) points.push(new THREE.Vector3(x, groundHeightAt(x, z) + .17, z + Math.sin(x * .035 + z) * 1.1));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), rutMaterial));
  }

  // Courthouse flagstaff and fenced forecourt, based on the 1882 brick
  // courthouse's formal civic frontage.
  const poleX = -128; const poleZ = 156; const poleY = groundHeightAt(poleX, poleZ);
  const pole = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.28, .42, 34, 9), iron)); pole.position.set(poleX, poleY + 17, poleZ); group.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(10, 5.8), material(0x8f342e, .68, .02, { side: THREE.DoubleSide }));
  flag.position.set(poleX + 5.1, poleY + 30.2, poleZ); group.add(flag);
  addHitchingRail(group, -150, 155, 30, 0);

  const addStreetSign = (x, z, a, b) => {
    const post = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.26, .38, 13, 7), iron));
    post.position.set(x, groundHeightAt(x, z) + 6.5, z); group.add(post);
    const first = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.8), new THREE.MeshBasicMaterial({ map: signTexture(a), side: THREE.DoubleSide }));
    first.position.set(x, groundHeightAt(x, z) + 11.7, z); group.add(first);
    const second = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.8), new THREE.MeshBasicMaterial({ map: signTexture(b), side: THREE.DoubleSide }));
    second.position.set(x, groundHeightAt(x, z) + 9.1, z); second.rotation.y = Math.PI / 2; group.add(second);
  };
  addStreetSign(-168, 7, 'ALLEN ST.', 'FOURTH ST.');
  addStreetSign(48, 7, 'ALLEN ST.', 'FIFTH ST.');
  addStreetSign(268, 7, 'ALLEN ST.', 'SIXTH ST.');
}

function createTelegraphNetwork(group) {
  const poleMaterial = material(0x493226, .96, .01);
  const ironMaterial = material(0x36363a, .44, .58);
  const paths = [
    Array.from({ length: 11 }, (_, i) => ({ x: -260 + i * 52, z: -29 })),
    Array.from({ length: 6 }, (_, i) => ({ x: 27, z: 225 + i * 43 })),
    Array.from({ length: 10 }, (_, i) => ({ x: 305 + i * 56, z: -8 })),
    Array.from({ length: 7 }, (_, i) => ({ x: 320 + i * 65, z: 500 - i * 22 })),
  ];
  const points = paths.flat();
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.48, .72, 22, 7), poleMaterial, points.length);
  const crossbars = new THREE.InstancedMesh(new THREE.BoxGeometry(8.5, .55, .65), poleMaterial, points.length);
  const insulators = new THREE.InstancedMesh(new THREE.CylinderGeometry(.25, .32, 1.1, 7), ironMaterial, points.length * 2);
  const dummy = new THREE.Object3D();
  points.forEach((point, index) => {
    const y = groundHeightAt(point.x, point.z);
    dummy.position.set(point.x, y + 11, point.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); poles.setMatrixAt(index, dummy.matrix);
    dummy.position.set(point.x, y + 20, point.z); dummy.updateMatrix(); crossbars.setMatrixAt(index, dummy.matrix);
    for (let side = 0; side < 2; side++) {
      dummy.position.set(point.x + (side ? 3.3 : -3.3), y + 20.8, point.z); dummy.updateMatrix(); insulators.setMatrixAt(index * 2 + side, dummy.matrix);
    }
  });
  for (const mesh of [poles, crossbars, insulators]) { mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); }
  const wireMaterial = new THREE.LineBasicMaterial({ color: 0x242126, transparent: true, opacity: .82 });
  for (const path of paths) {
    for (const offset of [-3.3, 3.3]) {
      const wirePoints = [];
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i]; const b = path[i + 1];
        for (let step = 0; step < 5; step++) {
          const t = step / 4;
          const x = a.x + (b.x - a.x) * t + offset;
          const z = a.z + (b.z - a.z) * t;
          const topA = groundHeightAt(a.x, a.z) + 20.8;
          const topB = groundHeightAt(b.x, b.z) + 20.8;
          const sag = Math.sin(Math.PI * t) * 1.55;
          wirePoints.push(new THREE.Vector3(x, topA + (topB - topA) * t - sag, z));
        }
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wirePoints), wireMaterial));
    }
  }
}

function createSettlementDetails(group) {
  createTownClutter(group);
  createTombstoneHistoricCore(group);
  const animated = createRanchDetails(group);
  createTelegraphNetwork(group);
  return { animated };
}

function createTombstoneHorizon(group) {
  const random = seededRandom(0x1882a11e);
  const distant = material(0x65483f, .99, 0);
  const sunlit = material(0x845943, .98, 0);
  // A softly faceted rock mass reads as the Mule/Dragoon foothills without
  // producing the oversized pyramid silhouettes of a simple cone.
  const mountainGeometry = new THREE.DodecahedronGeometry(1, 1);
  const backRange = new THREE.InstancedMesh(mountainGeometry, distant, 28);
  const frontRange = new THREE.InstancedMesh(mountainGeometry, sunlit, 18);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const north = i < 14;
    const x = -850 + (i % 14) * 130 + (random() - .5) * 42;
    const z = north ? -672 : 672;
    const height = 48 + random() * 68;
    dummy.position.set(x, groundHeightAt(x, z) + height * .3, z);
    dummy.rotation.set(0, random() * .7, 0);
    dummy.scale.set(92 + random() * 82, height * .5, 60 + random() * 58);
    dummy.updateMatrix(); backRange.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < 18; i++) {
    const east = i < 9;
    const x = east ? 875 : -875;
    const z = -610 + (i % 9) * 150 + (random() - .5) * 35;
    const height = 34 + random() * 48;
    dummy.position.set(x, groundHeightAt(x, z) + height * .3, z);
    dummy.rotation.set(0, Math.PI / 4 + random() * .5, 0);
    dummy.scale.set(76 + random() * 70, height * .5, 68 + random() * 62);
    dummy.updateMatrix(); frontRange.setMatrixAt(i, dummy.matrix);
  }
  backRange.receiveShadow = true; frontRange.receiveShadow = true;
  group.add(backRange, frontRange);
}

function createCliffs(group) {
  const rock = material(0x7f3f30, .98, .01);
  const specs = COLLIDERS3D.filter((c) => c.id.startsWith('canyon-wall') || c.id === 'canyon-spur');
  for (const c of specs) {
    const height = c.id === 'canyon-spur' ? 25 : 46;
    const cliff = setShadow(new THREE.Mesh(new THREE.BoxGeometry(c.w, height, c.d, 4, 2, 4), rock));
    cliff.position.set(c.x, groundHeightAt(c.x, c.z) + height / 2 - 2, c.z);
    group.add(cliff);
    const cap = setShadow(new THREE.Mesh(new THREE.BoxGeometry(c.w + 3, 4, c.d + 3), material(0x99513a, .97, 0)));
    cap.position.set(c.x, cliff.position.y + height / 2 - 1, c.z);
    group.add(cap);
  }
}

function createCactiAndRocks(group) {
  const random = seededRandom(0xb10dca11);
  const cactusMaterial = material(0x426c4c, .84, .01);
  const cactusGeometry = new THREE.CylinderGeometry(.75, 1.05, 8, 7);
  const armGeometry = new THREE.CylinderGeometry(.42, .54, 4.8, 7);
  const rockGeometry = new THREE.DodecahedronGeometry(2.7, 0);
  const rockMaterial = material(0x6b4b3c, .98, .01);
  // Tombstone sits at roughly 4,500 feet on a high-desert mesa. Keep the
  // silhouettes sparse and favor low scrub over a dense Sonoran cactus forest.
  const cactusCount = 58;
  const rockCount = 115;
  const cactusBodies = new THREE.InstancedMesh(cactusGeometry, cactusMaterial, cactusCount);
  const cactusArmsA = new THREE.InstancedMesh(armGeometry, cactusMaterial, cactusCount);
  const cactusArmsB = new THREE.InstancedMesh(armGeometry, cactusMaterial, cactusCount);
  const rocks = new THREE.InstancedMesh(rockGeometry, rockMaterial, rockCount);
  const dummy = new THREE.Object3D();
  let placed = 0;
  while (placed < cactusCount) {
    const x = WORLD3D.minX + 30 + random() * (WORLD3D.width - 60);
    const z = WORLD3D.minZ + 30 + random() * (WORLD3D.depth - 60);
    if (isBlocked3D(x, z, 5) || (Math.abs(x) < 320 && Math.abs(z) < 260) || (x > 280 && x < 760 && Math.abs(z) < 240)) continue;
    const scale = .72 + random() * 1.25;
    const y = groundHeightAt(x, z);
    dummy.position.set(x, y + 4 * scale, z);
    dummy.rotation.set(0, random() * TAU, (random() - .5) * .08);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix(); cactusBodies.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(x + 1.35 * scale, y + 5.1 * scale, z);
    dummy.rotation.set(0, 0, -Math.PI / 3.2);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix(); cactusArmsA.setMatrixAt(placed, dummy.matrix);
    dummy.position.set(x - 1.2 * scale, y + 3.9 * scale, z);
    dummy.rotation.set(0, 0, Math.PI / 3.4);
    dummy.updateMatrix(); cactusArmsB.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  for (let i = 0; i < rockCount; i++) {
    let x;
    let z;
    do {
      x = WORLD3D.minX + 24 + random() * (WORLD3D.width - 48);
      z = WORLD3D.minZ + 24 + random() * (WORLD3D.depth - 48);
    } while ((Math.abs(x) < 300 && Math.abs(z) < 230) || isBlocked3D(x, z, 2));
    const scale = .45 + random() * 1.8;
    dummy.position.set(x, groundHeightAt(x, z) + scale * 1.5, z);
    dummy.rotation.set(random(), random() * TAU, random());
    dummy.scale.set(scale * (1 + random() * .5), scale * (.7 + random() * .4), scale);
    dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix);
  }
  for (const instanced of [cactusBodies, cactusArmsA, cactusArmsB, rocks]) {
    instanced.castShadow = true; instanced.receiveShadow = true; group.add(instanced);
  }

  const scrubCount = 170;
  const scrub = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.55, 0),
    material(0x77724c, .96, 0),
    scrubCount,
  );
  for (let i = 0; i < scrubCount; i++) {
    let x; let z;
    do {
      x = WORLD3D.minX + 20 + random() * (WORLD3D.width - 40);
      z = WORLD3D.minZ + 20 + random() * (WORLD3D.depth - 40);
    } while (isBlocked3D(x, z, 1.5) || (Math.abs(x) < 330 && Math.abs(z) < 280));
    const scale = .55 + random() * 1.25;
    dummy.position.set(x, groundHeightAt(x, z) + scale * .8, z);
    dummy.rotation.set(0, random() * TAU, 0);
    dummy.scale.set(scale * 1.45, scale * .65, scale);
    dummy.updateMatrix(); scrub.setMatrixAt(i, dummy.matrix);
  }
  scrub.castShadow = true; scrub.receiveShadow = true; group.add(scrub);
}

function createCemetery(group) {
  const stone = material(0x74716a, .94, .01);
  const graveGeometry = new THREE.BoxGeometry(3.5, 7, 1.4);
  const graves = new THREE.InstancedMesh(graveGeometry, stone, 48);
  const dummy = new THREE.Object3D();
  let index = 0;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 8; col++) {
      const x = -325 + col * 23 + (row % 2) * 5;
      const z = -465 + row * 30;
      dummy.position.set(x, groundHeightAt(x, z) + 3.4, z);
      dummy.rotation.set(0, (col % 3 - 1) * .08, (row % 3 - 1) * .025);
      dummy.scale.set(1, .8 + ((row + col) % 4) * .09, 1);
      dummy.updateMatrix(); graves.setMatrixAt(index++, dummy.matrix);
    }
  }
  graves.castShadow = true; graves.receiveShadow = true; group.add(graves);
  const crypt = setShadow(new THREE.Mesh(new THREE.BoxGeometry(28, 16, 22), material(0x565550, .92, .02)));
  crypt.position.set(-210, groundHeightAt(-210, -485) + 8, -485);
  group.add(crypt);
  const cryptRoof = setShadow(new THREE.Mesh(new THREE.ConeGeometry(21, 9, 4), material(0x292b2d, .8, .08)));
  cryptRoof.position.set(-210, groundHeightAt(-210, -485) + 20.5, -485); cryptRoof.rotation.y = Math.PI / 4; group.add(cryptRoof);
}

function createRailYard(group) {
  const steel = material(0x55555a, .34, .78);
  const timber = material(0x53382c, .96, .01);
  for (const z of [10, 35, 60, 85]) {
    addSegment(group, [270, z - 3.1], [860, z - 3.1], .55, steel, .45, .55);
    addSegment(group, [270, z + 3.1], [860, z + 3.1], .55, steel, .45, .55);
  }
  const sleeperGeometry = new THREE.BoxGeometry(9, .65, 1.25);
  const sleepers = new THREE.InstancedMesh(sleeperGeometry, timber, 4 * 60);
  const dummy = new THREE.Object3D();
  let index = 0;
  for (const z of [10, 35, 60, 85]) {
    for (let i = 0; i < 60; i++) {
      const x = 275 + i * 9.8;
      dummy.position.set(x, groundHeightAt(x, z) + .18, z);
      dummy.updateMatrix(); sleepers.setMatrixAt(index++, dummy.matrix);
    }
  }
  sleepers.castShadow = true; sleepers.receiveShadow = true; group.add(sleepers);
  for (let i = 0; i < 24; i++) {
    const crate = setShadow(new THREE.Mesh(new THREE.BoxGeometry(7, 6, 7), material(i % 3 ? 0x715039 : 0x4e352b, .92, .01)));
    const x = 395 + (i % 8) * 15;
    const z = 125 + Math.floor(i / 8) * 10;
    crate.position.set(x, groundHeightAt(x, z) + 3, z);
    crate.rotation.y = (i % 4) * .11;
    group.add(crate);
  }
}

function createLandmarks(group) {
  const darkWood = material(0x4a3127, .92, .02);
  const iron = material(0x36363a, .4, .72);
  const black = material(0x08080b, 1, 0);

  const mineMouth = setShadow(new THREE.Mesh(new THREE.BoxGeometry(70, 42, 12), material(0x5b3b30, .99, 0)));
  mineMouth.position.set(-700, groundHeightAt(-700, -510) + 18, -510); group.add(mineMouth);
  const mineOpening = new THREE.Mesh(new THREE.PlaneGeometry(45, 31), black);
  mineOpening.position.set(-700, groundHeightAt(-700, -510) + 16, -503.8); group.add(mineOpening);
  for (const x of [-724, -700, -676]) {
    const support = setShadow(new THREE.Mesh(new THREE.BoxGeometry(4, 40, 4), darkWood));
    support.position.set(x, groundHeightAt(x, -502) + 20, -502); group.add(support);
  }
  const mineBeam = setShadow(new THREE.Mesh(new THREE.BoxGeometry(58, 4, 4), darkWood));
  mineBeam.position.set(-700, groundHeightAt(-700, -502) + 38, -502); group.add(mineBeam);

  const tower = new THREE.Group();
  tower.position.set(665, groundHeightAt(665, 30), 30);
  for (const x of [-9, 9]) for (const z of [-9, 9]) {
    const leg = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.7, 1, 43, 8), iron));
    leg.position.set(x, 21, z); leg.rotation.z = x * .0025; tower.add(leg);
  }
  const tank = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(15, 17, 22, 18), material(0x5c4d45, .56, .42)));
  tank.position.y = 48; tower.add(tank);
  const tankRoof = setShadow(new THREE.Mesh(new THREE.ConeGeometry(17, 9, 18), material(0x3a3432, .48, .52)));
  tankRoof.position.y = 63.5; tower.add(tankRoof); group.add(tower);

  for (const [x, z, radius] of [[304, 228, 12], [25, 535, 10], [535, -315, 19]]) {
    const rim = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius + 1.5, 4, 24, 1, true), material(0x77706a, .86, .03)));
    rim.position.set(x, groundHeightAt(x, z) + 2, z); group.add(rim);
    const water = new THREE.Mesh(new THREE.CircleGeometry(radius - 1.5, 32), material(0x315a65, .22, .45, { transparent: true, opacity: .82 }));
    water.rotation.x = -Math.PI / 2; water.position.set(x, groundHeightAt(x, z) + 3.4, z); group.add(water);
  }

  const gallows = new THREE.Group(); gallows.position.set(-115, groundHeightAt(-115, 230), 230);
  for (const x of [-10, 10]) { const post = setShadow(new THREE.Mesh(new THREE.BoxGeometry(2.5, 25, 2.5), darkWood)); post.position.set(x, 12.5, 0); gallows.add(post); }
  const beam = setShadow(new THREE.Mesh(new THREE.BoxGeometry(25, 2.5, 2.5), darkWood)); beam.position.y = 24; gallows.add(beam);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(2, .18, 6, 14), material(0x8f7956, 1, 0)); rope.position.set(5, 15, 0); rope.rotation.x = Math.PI / 2; gallows.add(rope); group.add(gallows);
}

function createRoadSigns(group) {
  const signs = [
    { text: 'TOMBSTONE A.T.', x: -285, z: -18, ry: Math.PI / 2 },
    { text: 'CALICO RANCH', x: -120, z: 320, ry: 0 },
    { text: 'RAIL YARD', x: 300, z: 15, ry: Math.PI / 2 },
    { text: 'BLACKTHORN', x: 320, z: -245, ry: -.62 },
  ];
  const wood = material(0x4a3025, .94, .01);
  for (const s of signs) {
    const signGroup = new THREE.Group(); signGroup.position.set(s.x, groundHeightAt(s.x, s.z), s.z); signGroup.rotation.y = s.ry;
    for (const x of [-8, 8]) { const post = setShadow(new THREE.Mesh(new THREE.BoxGeometry(1.3, 14, 1.3), wood)); post.position.set(x, 7, 0); signGroup.add(post); }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(24, 7), new THREE.MeshBasicMaterial({ map: signTexture(s.text), side: THREE.DoubleSide }));
    board.position.set(0, 11.5, .75); signGroup.add(board); group.add(signGroup);
  }
}

function createLantern(group, anchor, withLight = true) {
  const lantern = new THREE.Group(); lantern.position.set(anchor.x, anchor.y, anchor.z);
  const metal = material(0x272326, .34, .76);
  const pole = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.22, .34, 12, 7), metal)); pole.position.y = -5.7; lantern.add(pole);
  const bulbMaterial = material(0xffad4d, .3, .08, { emissive: 0xff6d21, emissiveIntensity: 1.5 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.25, 10, 8), bulbMaterial); lantern.add(bulb);
  const hood = setShadow(new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.5, 8), metal)); hood.position.y = 1.6; lantern.add(hood);
  let light = null;
  if (withLight) {
    light = new THREE.PointLight(0xff8a42, 0, 52, 1.7);
    light.position.y = .5; light.castShadow = false; lantern.add(light);
  }
  group.add(lantern);
  return { group: lantern, bulb, light };
}

function createSky(scene) {
  const uniforms = {
    topColor: { value: new THREE.Color(0x16213c) },
    bottomColor: { value: new THREE.Color(0xa15f4a) },
    offset: { value: 45 },
    exponent: { value: .72 },
  };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec3 vWorldPosition; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWorldPosition=wp.xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 topColor; uniform vec3 bottomColor; uniform float offset; uniform float exponent; varying vec3 vWorldPosition; void main(){ float h=normalize(vWorldPosition+offset).y; gl_FragColor=vec4(mix(bottomColor,topColor,max(pow(max(h,0.0),exponent),0.0)),1.0); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1250, 32, 16), material);
  sky.renderOrder = -1000;
  scene.add(sky);
  return { sky, uniforms };
}

function createStars(scene) {
  const random = seededRandom(0x51a75);
  const positions = new Float32Array(520 * 3);
  for (let i = 0; i < 520; i++) {
    const theta = random() * TAU;
    const phi = Math.acos(.02 + random() * .98);
    const radius = 1050;
    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    positions[i * 3 + 1] = Math.cos(phi) * radius + 90;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMaterial = new THREE.PointsMaterial({ color: 0xdce6ff, size: 2.2, transparent: true, opacity: 0, sizeAttenuation: true, depthWrite: false });
  const stars = new THREE.Points(geometry, starMaterial);
  scene.add(stars);
  return stars;
}

function createCampfire(group, x, z) {
  const y = groundHeightAt(x, z);
  const fire = new THREE.Group(); fire.position.set(x, y, z);
  const logMaterial = material(0x3d241e, .95, 0);
  for (let i = 0; i < 3; i++) {
    const log = setShadow(new THREE.Mesh(new THREE.CylinderGeometry(.7, .85, 8, 7), logMaterial));
    log.rotation.z = Math.PI / 2; log.rotation.y = i * Math.PI / 3; log.position.y = .9; fire.add(log);
  }
  const flameMaterial = material(0xff8a34, .25, .02, { emissive: 0xff421c, emissiveIntensity: 2.4, transparent: true, opacity: .9 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(2.6, 7, 10), flameMaterial); flame.position.y = 4.2; fire.add(flame);
  const light = new THREE.PointLight(0xff7432, 0, 48, 1.8); light.position.y = 5; fire.add(light);
  group.add(fire);
  return { fire, flame, light, phase: x * .13 + z * .07 };
}

export function createWorld3D(scene, renderer) {
  if (!scene) throw new Error('createWorld3D requires a THREE.Scene');
  const group = new THREE.Group();
  group.name = 'TombstoneArizonaTerritory1882';
  scene.add(group);

  if (renderer) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
  }

  scene.fog = new THREE.FogExp2(0x9b765d, .00115);
  const { sky, uniforms: skyUniforms } = createSky(scene);
  const stars = createStars(scene);
  createTerrain(group, renderer);
  createRoads(group);
  createCliffs(group);
  createTombstoneHorizon(group);

  const lanternAnchors = [];
  for (const spec of BUILDING_SPECS) addBuilding(group, spec, lanternAnchors);
  createFences(group);
  const settlementDetails = createSettlementDetails(group);
  createCactiAndRocks(group);
  createCemetery(group);
  createRailYard(group);
  createLandmarks(group);
  createRoadSigns(group);

  for (let x = -250; x <= 250; x += 48) {
    lanternAnchors.push({ x, z: -22, y: groundHeightAt(x, -22) + 12 });
    lanternAnchors.push({ x, z: 25, y: groundHeightAt(x, 25) + 12 });
  }
  for (const point of [LOCATIONS3D.ranch, LOCATIONS3D.chapel, LOCATIONS3D.depot, LOCATIONS3D.manor]) {
    lanternAnchors.push({ x: point.x - 18, z: point.z + 22, y: groundHeightAt(point.x, point.z) + 12 });
    lanternAnchors.push({ x: point.x + 18, z: point.z + 22, y: groundHeightAt(point.x, point.z) + 12 });
  }
  const lanterns = lanternAnchors.map((anchor, index) => createLantern(group, anchor, index % 4 === 0));
  const campfires = [
    createCampfire(group, -485, 485),
    createCampfire(group, -515, -390),
    createCampfire(group, 620, -340),
  ];

  const hemi = new THREE.HemisphereLight(0x9ebeea, 0x5b3325, 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffcf95, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -220;
  sun.shadow.camera.right = 220;
  sun.shadow.camera.top = 220;
  sun.shadow.camera.bottom = -220;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 1100;
  sun.shadow.bias = -.00035;
  sun.shadow.normalBias = .04;
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  const moon = new THREE.DirectionalLight(0x8ba8e5, .45);
  moon.castShadow = false;
  moon.target.position.set(0, 0, 0);
  scene.add(moon, moon.target);
  const moonDiscMaterial = new THREE.MeshBasicMaterial({ color: 0xd8e3ff, fog: false });
  const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(24, 20, 12), moonDiscMaterial);
  scene.add(moonDisc);

  const dayTop = new THREE.Color(0x76a6c1);
  const dayBottom = new THREE.Color(0xd49a69);
  const duskTop = new THREE.Color(0x3d3155);
  const duskBottom = new THREE.Color(0xd2634b);
  const nightTop = new THREE.Color(0x111a35);
  const nightBottom = new THREE.Color(0x3b3349);
  const fogDay = new THREE.Color(0xb48b6c);
  const fogNight = new THREE.Color(0x252c42);
  const tempTop = new THREE.Color();
  const tempBottom = new THREE.Color();
  const tempFog = new THREE.Color();

  function update(worldTime = .5, dt = 0) {
    const angle = (worldTime - .25) * TAU;
    const elevation = Math.sin(angle);
    const day = clamp(elevation * 2.2 + .12, 0, 1);
    const night = 1 - day;
    const horizon = clamp(1 - Math.abs(elevation) * 4, 0, 1);
    const sunDistance = 650;
    sun.position.set(Math.cos(angle) * sunDistance, Math.max(-80, elevation * 520), Math.sin(angle) * 300);
    moon.position.set(-sun.position.x, Math.max(80, -elevation * 480), -sun.position.z);
    sun.intensity = day * (2.6 + horizon * .9);
    sun.color.set(horizon > .35 ? 0xff9d67 : 0xffd6a3);
    moon.intensity = night * 1.05;
    hemi.intensity = .42 + day * 1.04;
    hemi.color.set(day > .3 ? 0xadcbea : 0x697eb9);
    hemi.groundColor.set(day > .3 ? 0x71442d : 0x231c2d);
    moonDisc.position.copy(moon.position).normalize().multiplyScalar(1050);
    moonDisc.visible = night > .15;

    if (day > .32) {
      tempTop.copy(dayTop).lerp(duskTop, horizon * .65);
      tempBottom.copy(dayBottom).lerp(duskBottom, horizon * .75);
    } else {
      tempTop.copy(nightTop).lerp(duskTop, horizon);
      tempBottom.copy(nightBottom).lerp(duskBottom, horizon);
    }
    skyUniforms.topColor.value.copy(tempTop);
    skyUniforms.bottomColor.value.copy(tempBottom);
    tempFog.copy(fogNight).lerp(fogDay, day);
    scene.fog.color.copy(tempFog);
    scene.fog.density = .00125 + night * .00055;
    if (renderer) renderer.toneMappingExposure = .86 + day * .32 + horizon * .08;
    stars.material.opacity = clamp(night * 1.3 - horizon * .25, 0, .88);
    stars.rotation.y += dt * .006;
    sky.position.set(0, 0, 0);

    for (let i = 0; i < lanterns.length; i++) {
      const lantern = lanterns[i];
      lantern.bulb.material.emissiveIntensity = .25 + night * (1.7 + Math.sin(worldTime * 1000 + i) * .13);
      if (lantern.light) lantern.light.intensity = night * (2.2 + Math.sin(worldTime * 900 + i * 1.7) * .22);
    }
    for (const campfire of campfires) {
      const flicker = 1 + Math.sin(worldTime * 1500 + campfire.phase) * .14 + Math.sin(worldTime * 831 + campfire.phase) * .08;
      campfire.light.intensity = (1.1 + night * 2.2) * flicker;
      campfire.flame.scale.y = flicker;
      campfire.flame.rotation.y += dt * 1.7;
    }
    for (const rotor of settlementDetails.animated) rotor.rotation.z -= dt * (.42 + day * .34);
  }

  update(.48, 0);
  return { group, sun, moon, lanterns, update };
}




