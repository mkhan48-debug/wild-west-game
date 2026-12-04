import * as THREE from './vendor/three.module.js';
import {
  WORLD3D, LOCATIONS3D, DISTRICTS3D, createWorld3D,
  isBlocked3D, moveWithCollisions3D, lineBlocked3D, districtAt3D, groundHeightAt
} from './js/world3d.js';
import {
  createJane3D, updateJane3D, createHorse3D, updateHorse3D,
  createNPC3D, updateNPC3D, createVampire3D, updateVampire3D,
  createWagon3D, updateWagon3D, disposeActor3D
} from './js/actors3d.js';
import { createAmbientLife3D, updateAmbientLife3D, alertAmbientLife3D } from './js/ambient3d.js';
import { createFrontierFX3D, updateFrontierFX3D, emitGunSmokeFX3D } from './js/frontierfx3d.js';
import { createTombstoneBackdrop3D, updateTombstoneBackdrop3D } from './js/tombstoneBackdrop3d.js';
import { NPC_DEFS, MISSION_DEFS, AMBIENT_LINES } from './js/content.js';

const $ = (id) => document.getElementById(id);
const canvas = $('gameCanvas');
const ui = {
  title: $('titleScreen'), start: $('startBtn'), continue: $('continueBtn'), titleHelp: $('titleHelpBtn'),
  hud: $('hud'), miniMap: $('miniMap'), location: $('locationName'), time: $('timeLabel'),
  mission: $('missionTitle'), objective: $('objectiveText'), health: $('healthFill'), stamina: $('staminaFill'),
  deadeye: $('deadeyeFill'), horseMeter: $('horseMeter'), horse: $('horseFill'), ammo: $('ammoLabel'),
  cash: $('cashLabel'), wanted: $('wantedSpurs'), prompt: $('interactPrompt'), dialogue: $('dialogueBox'),
  dialogueSpeaker: $('dialogueSpeaker'), dialogueText: $('dialogueText'), dialogueChoices: $('dialogueChoices'),
  toast: $('toast'), pause: $('pauseScreen'), resume: $('resumeBtn'), help: $('helpScreen'), helpBtn: $('helpBtn'),
  closeHelp: $('closeHelpBtn'), restartMission: $('restartMissionBtn'), returnTitle: $('returnTitleBtn'),
  map: $('mapScreen'), worldMap: $('worldMap'), closeMap: $('closeMapBtn'), result: $('resultScreen'),
  resultTitle: $('resultTitle'), resultText: $('resultText'), resultBtn: $('resultBtn'), audio: $('audioBtn'),
  touch: $('touchControls'), joystickBase: $('joystickBase'), joystickKnob: $('joystickKnob'),
  touchFire: $('touchFire'), touchInteract: $('touchInteract'), touchDodge: $('touchDodge'),
  touchReload: $('touchReload'), touchWeapon: $('touchWeapon'), touchMap: $('touchMap'), touchPause: $('touchPause'), reticle: $('reticle'),
  damageFlash: $('damageFlash'), cinematic: $('cinematicBars')
};
const miniCtx = ui.miniMap.getContext('2d');
const mapCtx = ui.worldMap.getContext('2d');

const TAU = Math.PI * 2;
const STEP = 1 / 60;
const SAVE_KEY = 'jane-calico:blood-moon-county:v3';
const coarsePointer = matchMedia('(pointer: coarse)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const money = (n) => `$${Math.max(0, Math.floor(n)).toLocaleString()}`;
const uid = (() => { let value = 1; return (prefix = 'entity') => `${prefix}-${value++}`; })();
const distance2D = (a, b) => Math.hypot((a.x ?? a.position?.x) - (b.x ?? b.position?.x), (a.z ?? a.position?.z) - (b.z ?? b.position?.z));
const tempV = new THREE.Vector3();
const tempV2 = new THREE.Vector3();
const tempColor = new THREE.Color();

function showElement(element, visible) {
  if (!element) return;
  element.hidden = !visible;
  element.classList.toggle('is-hidden', !visible);
}

function loc(key) {
  const aliases = { town: 'dustfall', store: 'generalStore', canyon: 'redCanyon', mine: 'silverMine' };
  return LOCATIONS3D[key] || LOCATIONS3D[aliases[key]] || LOCATIONS3D.dustfall;
}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarsePointer.matches ? 1.25 : 1.6));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8b5b43);
scene.fog = new THREE.FogExp2(0x8f654d, .00135);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .08, 2400);
camera.position.set(0, 5, 9);
const raycaster = new THREE.Raycaster();
const centerNDC = new THREE.Vector2(0, 0);
const worldVisual = createWorld3D(scene, renderer);
worldVisual.sun.shadow.mapSize.set(coarsePointer.matches ? 1024 : 2048, coarsePointer.matches ? 1024 : 2048);
const tombstoneBackdrop = createTombstoneBackdrop3D(scene, renderer);
const ambientLife = createAmbientLife3D(scene);
const frontierFX = createFrontierFX3D(scene);

function createDustField() {
  const count = 520; const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = rand(-WORLD3D.width / 2, WORLD3D.width / 2);
    positions[i * 3 + 1] = rand(.05, 3.4);
    positions[i * 3 + 2] = rand(-WORLD3D.depth / 2, WORLD3D.depth / 2);
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color: 0xe6bd86, size: .18, transparent: true, opacity: .26, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geometry, material); scene.add(points); return points;
}
const dustField = createDustField();

function defaultSave() {
  return {
    version: 3, started: false, muted: false, reducedMotion: reducedMotion.matches,
    x: loc('ranch').x + 45, z: loc('ranch').z + 60, heading: Math.PI, cameraYaw: 0, money: 140, worldTime: .43,
    completedMissions: [], unlockedWeapons: ['revolver'], weapon: 'revolver',
    reserve: { revolver: 54, rifle: 30, shotgun: 16 }, campaignComplete: false,
    stats: { shots: 0, hits: 0, vampires: 0, crimes: 0, distance: 0 }
  };
}

function loadSave() {
  const fallback = defaultSave();
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!raw || raw.version !== 3) return fallback;
    const safe = Number.isFinite(raw.x) && Number.isFinite(raw.z) && !isBlocked3D(raw.x, raw.z, .65);
    const heading = Number.isFinite(raw.heading) ? raw.heading : Number.isFinite(raw.yaw) ? raw.yaw : fallback.heading;
    const cameraYaw = Number.isFinite(raw.cameraYaw) ? raw.cameraYaw : heading + Math.PI;
    return {
      ...fallback, ...raw, x: safe ? raw.x : fallback.x, z: safe ? raw.z : fallback.z,
      heading, cameraYaw,
      completedMissions: Array.isArray(raw.completedMissions) ? raw.completedMissions : [],
      unlockedWeapons: Array.isArray(raw.unlockedWeapons) && raw.unlockedWeapons.length ? raw.unlockedWeapons : ['revolver'],
      reserve: { ...fallback.reserve, ...(raw.reserve || {}) }, stats: { ...fallback.stats, ...(raw.stats || {}) }
    };
  } catch { return fallback; }
}

let save = loadSave();

const input = {
  keys: new Set(), pressed: new Set(), mouseDown: false, aim: false,
  stick: { x: 0, y: 0, id: null }, touchFire: false,
  lookTouch: { id: null, x: 0, y: 0 }, pointerLocked: false
};

const WEAPONS = {
  revolver: { name: 'Silver Revolver', chamber: 6, damage: 38, cooldown: .3, range: 190, spread: .004, color: 0xffe0a0 },
  rifle: { name: 'Repeater Rifle', chamber: 10, damage: 56, cooldown: .42, range: 280, spread: .002, color: 0xcceaff },
  shotgun: { name: 'Sawed-Off', chamber: 2, damage: 22, pellets: 7, cooldown: .78, range: 85, spread: .075, color: 0xffbd72 }
};

function newWantedState(lastCrime = -10) {
  return {
    heat: 0, level: 0, seen: false, search: 0, witnesses: [], spawnTimer: 0, lastCrime,
    lastKnown: null, investigate: null, warningCooldown: 0, challenge: 0, challenged: false, roadblockSpawned: false
  };
}

const game = {
  mode: 'title', helpReturn: 'title', runId: 0, time: 0, worldTime: save.worldTime, money: save.money,
  player: null, npcs: [], enemies: [], horses: [], wagons: [], missionObjects: [], effects: [],
  train: null, mission: null, interactTarget: null, activeDialogue: null,
  wanted: newWantedState(),
  stats: { ...save.stats }, spawnTimer: 2, autosaveTimer: 0, toastTimer: 0, hudTimer: 0,
  lastDistrict: '', resultAction: null, damageFlash: 0, recoil: 0, hitMarker: 0,
  camera: { yaw: 0, pitch: .3, distance: 7.2, target: new THREE.Vector3(), position: new THREE.Vector3(), shake: 0, lookHold: 0, occlusionTimer: 0, occlusionDistance: null },
  marker: null, markerLight: null
};

class AudioEngine {
  constructor() { this.ctx = null; this.master = null; this.muted = save.muted; }
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : .14; this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, duration = .1, type = 'sine', gain = .1, slide = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime, osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + duration);
    g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(.001, now + duration);
    osc.connect(g); g.connect(this.master); osc.start(now); osc.stop(now + duration);
  }
  noise(duration = .08, gain = .16, cutoff = 1000) {
    if (!this.ctx || this.muted) return;
    const len = Math.floor(this.ctx.sampleRate * duration), buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    src.buffer = buffer; filter.type = 'lowpass'; filter.frequency.value = cutoff;
    g.gain.setValueAtTime(gain, this.ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, this.ctx.currentTime + duration);
    src.connect(filter); filter.connect(g); g.connect(this.master); src.start();
  }
  shot(weapon) { this.noise(weapon === 'shotgun' ? .22 : .12, weapon === 'shotgun' ? .36 : .24, weapon === 'rifle' ? 1700 : 1050); this.tone(weapon === 'shotgun' ? 62 : 105, .16, 'sawtooth', .1, -45); }
  hit() { this.tone(210, .055, 'square', .05, -100); }
  pickup() { this.tone(520, .09, 'triangle', .08, 320); }
  wanted() { this.tone(170, .23, 'sawtooth', .08, 75); setTimeout(() => this.tone(140, .25, 'sawtooth', .06, 95), 130); }
  complete() { [392, 523, 659].forEach((f, i) => setTimeout(() => this.tone(f, .3, 'triangle', .08, 70), i * 110)); }
  hoof() { this.noise(.06, .045, 300); }
  toggle() { this.muted = !this.muted; save.muted = this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : .14; persist(); updateHud(true); }
}
const audio = new AudioEngine();

function showToast(text, seconds = 2.7) {
  ui.toast.textContent = text; showElement(ui.toast, true); game.toastTimer = seconds;
}

function setMode(mode) {
  game.mode = mode; document.body.dataset.mode = mode;
  showElement(ui.title, mode === 'title');
  showElement(ui.hud, mode !== 'title');
  showElement(ui.pause, mode === 'paused');
  showElement(ui.help, mode === 'help');
  showElement(ui.map, mode === 'map');
  showElement(ui.result, mode === 'result');
  showElement(ui.dialogue, mode === 'dialogue');
  showElement(ui.touch, coarsePointer.matches && mode === 'playing');
  showElement(ui.reticle, mode === 'playing' && !coarsePointer.matches);
  if (mode !== 'playing') {
    input.keys.clear(); input.pressed.clear(); input.mouseDown = false; input.touchFire = false;
    if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  }
}

function persist() {
  const p = game.player;
  if (!p || !save.started) return;
  if (!isBlocked3D(p.x, p.z, .65)) { save.x = p.x; save.z = p.z; }
  save.heading = p.heading; save.cameraYaw = game.camera.yaw; save.money = game.money; save.worldTime = game.worldTime;
  save.weapon = p.weapon; save.reserve = { ...p.reserve }; save.stats = { ...game.stats };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* Browser-local saving is optional. */ }
}

function openSpot3D(x, z, radius = .7) {
  if (!isBlocked3D(x, z, radius)) return { x, z };
  for (let ring = 1; ring < 12; ring++) {
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU, distance = ring * 2.2;
      const px = x + Math.cos(a) * distance, pz = z + Math.sin(a) * distance;
      if (!isBlocked3D(px, pz, radius)) return { x: px, z: pz };
    }
  }
  const ranch = loc('ranch'); return { x: ranch.x, z: ranch.z };
}

function setEntityPosition(entity, x, z) {
  entity.x = x; entity.z = z;
  const y = groundHeightAt(x, z);
  entity.mesh.position.set(x, y, z);
}

function tryMove(entity, dx, dz, radius = entity.radius || .7) {
  let blocked = false;
  if (!isBlocked3D(entity.x + dx, entity.z, radius)) entity.x += dx; else blocked = true;
  if (!isBlocked3D(entity.x, entity.z + dz, radius)) entity.z += dz; else blocked = true;
  entity.mesh.position.set(entity.x, groundHeightAt(entity.x, entity.z), entity.z);
  return blocked;
}

function bindEntity(mesh, entity) {
  mesh.userData.entityRef = entity;
  mesh.traverse((child) => { child.userData.entityRef = entity; });
}

function createLabelSprite(text, color = '#efd27f', small = false) {
  const c = document.createElement('canvas'); c.width = small ? 256 : 420; c.height = 96;
  const cctx = c.getContext('2d');
  cctx.fillStyle = 'rgba(8,6,8,.76)'; cctx.strokeStyle = color; cctx.lineWidth = 4;
  cctx.beginPath(); cctx.roundRect(5, 5, c.width - 10, c.height - 10, 18); cctx.fill(); cctx.stroke();
  cctx.fillStyle = color; cctx.font = `800 ${small ? 30 : 34}px system-ui`; cctx.textAlign = 'center'; cctx.textBaseline = 'middle'; cctx.fillText(text.toUpperCase(), c.width / 2, c.height / 2 + 2);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, sizeAttenuation: true });
  const sprite = new THREE.Sprite(material); sprite.scale.set(small ? 3.2 : 4.8, small ? 1.2 : 1.1, 1); return sprite;
}

function createMarker() {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf0c867, transparent: true, opacity: .82, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, .08, 10, 48), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = .08;
  const column = new THREE.Mesh(new THREE.CylinderGeometry(.18, .9, 9, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xf0c867, transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  column.position.y = 4.5; group.add(ring, column); group.visible = false; scene.add(group);
  const light = new THREE.PointLight(0xf0b95d, 0, 12, 2); light.position.y = 1.5; group.add(light);
  return { group, ring, column, light };
}
const missionMarker = createMarker();

function createTrain3D() {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x26242a, roughness: .55, metalness: .48 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x64352b, roughness: .72, metalness: .08 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc08b3e, roughness: .34, metalness: .72, emissive: 0x2a1200 });
  const engine = new THREE.Group();
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 4.6, 20), metal); boiler.rotation.z = Math.PI / 2; boiler.position.set(0, 1.55, 0); engine.add(boiler);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.3, 3), wood); cab.position.set(-2.6, 1.65, 0); engine.add(cab);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(.32, .55, 2.3, 16), metal); stack.position.set(1.3, 3.1, 0); engine.add(stack);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 8), brass); lamp.position.set(2.4, 2, 0); engine.add(lamp);
  group.add(engine);
  for (let i = 1; i <= 3; i++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(6, 2.8, 3.2), i === 3 ? metal : wood); car.position.set(-i * 6.6, 1.5, 0); group.add(car);
    for (let w = -2; w <= 2; w += 2) {
      const windowMesh = new THREE.Mesh(new THREE.PlaneGeometry(.95, .8), new THREE.MeshBasicMaterial({ color: 0xffb95d, transparent: true, opacity: .68 }));
      windowMesh.position.set(-i * 6.6 + w, 1.8, 1.611); group.add(windowMesh);
    }
  }
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x151317, roughness: .5, metalness: .7 });
  for (let i = -3; i < 3; i++) for (const z of [-1.65, 1.65]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .3, 16), wheelMat); wheel.rotation.x = Math.PI / 2; wheel.position.set(i * 3.1, .55, z); group.add(wheel);
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(group); return group;
}

function createPlayer(x, z) {
  const mesh = createJane3D(); scene.add(mesh);
  const weapon = save.unlockedWeapons.includes(save.weapon) ? save.weapon : 'revolver';
  const player = {
    id: 'jane', type: 'player', mesh, x, z, radius: .68, heading: Number.isFinite(save.heading) ? save.heading : Math.PI,
    velocity: new THREE.Vector3(), speed: 0, health: 100, maxHealth: 100, stamina: 100, deadeye: 100,
    invuln: 0, dodge: 0, dodgeCooldown: 0, fireCooldown: 0, reload: 0,
    weapon, clip: { revolver: 6, rifle: 10, shotgun: 2 }, reserve: { ...save.reserve },
    mounted: null, carried: null, aiming: false, recoil: 0, noise: 0, gait: 0
  };
  bindEntity(mesh, player); setEntityPosition(player, x, z); mesh.rotation.y = player.heading; return player;
}

function createNPC(def, x, z, overrides = {}) {
  const mesh = createNPC3D({
    faction: def.faction, color: def.color, accent: def.accent,
    hat: def.faction === 'law' || def.faction === 'outlaw' || overrides.hat,
    female: overrides.female ?? ['rosa', 'doc', 'mercy'].includes(def.id)
  });
  if (coarsePointer.matches && !overrides.important) mesh.traverse((part) => { if (part.isMesh) part.castShadow = false; });
  scene.add(mesh);
  const spot = openSpot3D(x, z, .62);
  const entity = {
    id: overrides.id || uid(def.id), baseId: def.id, type: 'npc', faction: def.faction || 'civilian',
    name: def.shortName || def.name, greeting: def.greeting, mesh, x: spot.x, z: spot.z,
    homeX: spot.x, homeZ: spot.z, radius: .62, heading: rand(0, TAU), speed: rand(1.25, 2.1),
    health: overrides.health || 85, maxHealth: overrides.health || 85, important: Boolean(overrides.important),
    state: 'idle', stateTimer: rand(2, 6), wanderAngle: rand(0, TAU), panic: 0,
    route: overrides.route || null, routeIndex: overrides.routeIndex || 0, routePause: rand(.2, 1.8), role: overrides.role || '',
    witness: false, reportTimer: 0, fireCooldown: rand(.3, 1.3), invuln: 0, marker: null
  };
  bindEntity(mesh, entity); setEntityPosition(entity, spot.x, spot.z); mesh.rotation.y = entity.heading;
  if (entity.important) { entity.marker = createLabelSprite(entity.name, '#efd27f', true); entity.marker.position.y = 3.4; entity.marker.visible = false; mesh.add(entity.marker); }
  return entity;
}

function createEnemy(kind, x, z, missionTag = null) {
  const vampire = kind.includes('vampire') || kind === 'boss' || kind === 'stalker';
  const mountedLaw = kind === 'mounted-deputy';
  const law = kind === 'deputy' || mountedLaw;
  const mesh = vampire ? createVampire3D({ boss: kind === 'boss' }) : mountedLaw
    ? createHorse3D({ color: pick(['#4b342d', '#70503c', '#332b2a']) })
    : createNPC3D({ faction: law ? 'law' : 'outlaw', hat: true });
  let riderMesh = null;
  if (mountedLaw) {
    riderMesh = createNPC3D({ faction: 'law', color: '#314c59', accent: '#d2b35e', hat: true });
    riderMesh.scale.setScalar(.84); riderMesh.position.set(0, 1.25, -.05); mesh.add(riderMesh);
  }
  scene.add(mesh); const spot = openSpot3D(x, z, kind === 'boss' ? 1.1 : mountedLaw ? 1.05 : .68);
  const entity = {
    id: uid(kind), type: 'enemy', kind, mesh, riderMesh, mounted: mountedLaw, faction: vampire ? 'vampire' : law ? 'law' : 'outlaw',
    x: spot.x, z: spot.z, radius: kind === 'boss' ? 1.05 : mountedLaw ? 1.05 : .68, heading: rand(0, TAU),
    speed: kind === 'boss' ? 5.3 : vampire ? rand(4.2, 5.5) : mountedLaw ? 8.2 : rand(2.8, 3.7),
    health: kind === 'boss' ? 820 : vampire ? 95 : mountedLaw ? 165 : kind === 'deputy' ? 125 : 105,
    maxHealth: kind === 'boss' ? 820 : vampire ? 95 : mountedLaw ? 165 : kind === 'deputy' ? 125 : 105,
    fireCooldown: rand(.4, 1.4), attackCooldown: rand(.2, .9), hurt: 0, state: 'patrol',
    stateTimer: rand(1, 4), patrolAngle: rand(0, TAU), missionTag, bossPhase: 1, dead: false, death: 0
  };
  bindEntity(mesh, entity); setEntityPosition(entity, spot.x, spot.z); return entity;
}

function createHorse(x, z, owned = false, special = null) {
  const mesh = createHorse3D({ owned, color: owned ? '#5b3027' : pick(['#6f422d', '#2e2826', '#95613e', '#7c6653']) }); scene.add(mesh);
  if (coarsePointer.matches && !owned) mesh.traverse((part) => { if (part.isMesh) part.castShadow = false; });
  const spot = openSpot3D(x, z, 1.05);
  const entity = { id: special || uid('horse'), type: 'horse', mesh, x: spot.x, z: spot.z, homeX: spot.x, homeZ: spot.z, radius: 1.05, heading: rand(0, TAU),
    speed: 0, stamina: 100, health: 180, owned, stolen: false, rider: null, state: 'idle', stateTimer: rand(2, 7), gait: 0 };
  bindEntity(mesh, entity); setEntityPosition(entity, spot.x, spot.z); mesh.rotation.y = entity.heading; return entity;
}

function createWagon(x, z, special = null, options = {}) {
  const mesh = createWagon3D({ color: options.color || '#6b3828', horseColor: options.horseColor }); scene.add(mesh); const spot = openSpot3D(x, z, 1.55);
  if (coarsePointer.matches) mesh.traverse((part) => { if (part.isMesh) part.castShadow = false; });
  const entity = { id: special || uid('wagon'), type: 'wagon', mesh, x: spot.x, z: spot.z, radius: 1.55, heading: Math.PI,
    speed: 0, stamina: 100, health: 280, owned: false, stolen: false, rider: null, state: 'idle',
    ambient: Boolean(options.route), route: options.route || null, routeIndex: options.routeIndex || 0,
    cruiseSpeed: options.cruiseSpeed || 4.4, driverMesh: null };
  if (entity.ambient) {
    entity.driverMesh = createNPC3D({ faction: 'civilian', color: options.driverColor || '#73513b', accent: '#c7a46f', hat: true });
    entity.driverMesh.scale.setScalar(.78); entity.driverMesh.position.set(0, 1.28, .93); entity.driverMesh.rotation.y = Math.PI;
    mesh.add(entity.driverMesh);
  }
  bindEntity(mesh, entity); setEntityPosition(entity, spot.x, spot.z); return entity;
}

function removeEntity(entity) {
  if (!entity?.mesh) return;
  disposeActor3D(entity.mesh);
}

function clearPopulation() {
  for (const entity of [...game.npcs, ...game.enemies, ...game.horses, ...game.wagons]) removeEntity(entity);
  game.npcs.length = 0; game.enemies.length = 0; game.horses.length = 0; game.wagons.length = 0;
  for (const object of game.missionObjects) object.mesh?.removeFromParent();
  game.missionObjects.length = 0;
  if (game.train) { game.train.group.removeFromParent(); game.train = null; }
}

function populateWorld() {
  clearPopulation();
  for (const def of Object.values(NPC_DEFS)) {
    if (['civilian', 'deputy', 'outlaw', 'vampire'].includes(def.id)) continue;
    const base = loc(def.location);
    game.npcs.push(createNPC(def, base.x + (def.offset?.x || 0) * .12, base.z + (def.offset?.y || 0) * .12, { id: def.id, important: true, health: 220 }));
  }
  const frontierLooks = [
    ['#6c4938', '#d0a66d'], ['#425963', '#d3c08e'], ['#76514f', '#a7d0c4'], ['#8a704f', '#e0bb78'],
    ['#4f6048', '#c99968'], ['#5c4050', '#c7a5ad'], ['#75624e', '#8ebdb0'], ['#3e4f5a', '#d9ad69']
  ];
  const frontierNames = ['Rancher', 'Cowpoke', 'Prospector', 'Drover', 'Homesteader', 'Trader', 'Rail Hand', 'Trail Rider'];
  const townRoutes = [
    [[-255,-18],[-145,-18],[-42,-18],[72,-18],[174,-18],[264,-18]],
    [[258,25],[145,25],[35,25],[-82,25],[-192,25],[-255,25]],
    [[-240,48],[-165,62],[-88,58],[-30,43],[55,47],[148,55],[242,48]],
    [[245,-104],[196,-25],[120,30],[55,78],[38,170],[72,205]]
  ];
  for (let i = 0; i < 24; i++) {
    const route = townRoutes[i % townRoutes.length]; const start = route[(i * 2) % route.length]; const look = frontierLooks[i % frontierLooks.length];
    const def = { ...NPC_DEFS.civilian, shortName: frontierNames[i % frontierNames.length], color: look[0], accent: look[1] };
    game.npcs.push(createNPC(def, start[0] + rand(-3, 3), start[1] + rand(-3, 3), {
      id: `townsperson-${i}`, hat: i % 3 !== 1, female: i % 4 === 1, route, routeIndex: (i * 2 + 1) % route.length, role: 'town'
    }));
  }
  const ranchRoute = [[-22,484],[24,486],[42,510],[170,510],[188,475],[182,405],[35,385],[-95,390],[-92,500]];
  for (let i = 0; i < 8; i++) {
    const start = ranchRoute[i % ranchRoute.length], look = frontierLooks[(i + 3) % frontierLooks.length];
    const def = { ...NPC_DEFS.civilian, shortName: i % 3 === 0 ? 'Calico Ranch Hand' : frontierNames[(i + 1) % frontierNames.length], color: look[0], accent: look[1] };
    game.npcs.push(createNPC(def, start[0], start[1], { id: `ranch-hand-${i}`, hat: true, female: i % 4 === 2, route: ranchRoute, routeIndex: (i + 1) % ranchRoute.length, role: 'ranch' }));
  }
  const depotRoute = [[285,65],[355,72],[435,72],[535,68],[640,62],[705,74]];
  for (let i = 0; i < 5; i++) {
    const start = depotRoute[i % depotRoute.length], look = frontierLooks[(i + 5) % frontierLooks.length];
    const def = { ...NPC_DEFS.civilian, shortName: 'Rail Hand', color: look[0], accent: look[1] };
    game.npcs.push(createNPC(def, start[0], start[1], { id: `rail-hand-${i}`, hat: i % 2 === 0, route: depotRoute, routeIndex: (i + 1) % depotRoute.length, role: 'rail' }));
  }
  const trailRoute = [[46,355],[48,300],[50,242],[55,190],[54,155],[45,72],[35,32]];
  for (let i = 0; i < 4; i++) {
    const start = trailRoute[i], look = frontierLooks[(i + 1) % frontierLooks.length];
    const def = { ...NPC_DEFS.civilian, shortName: 'Trail Traveler', color: look[0], accent: look[1] };
    game.npcs.push(createNPC(def, start[0], start[1], { id: `traveler-${i}`, hat: true, route: trailRoute, routeIndex: (i + 2) % trailRoute.length, role: 'traveler' }));
  }
  const deputyRoute = [[-142,-24],[-72,-22],[-8,18],[70,20],[148,18],[228,14],[145,42],[38,45],[-70,38]];
  for (let i = 0; i < 4; i++) {
    const base = loc('sheriff');
    game.npcs.push(createNPC(NPC_DEFS.deputy, base.x - 18 + i * 13, base.z + 13 + (i % 2) * 6, {
      id: `deputy-town-${i}`, health: 130, route: deputyRoute, routeIndex: (i * 2) % deputyRoute.length, role: 'deputy'
    }));
  }
  for (let i = 0; i < 5; i++) {
    const base = loc('outlawCamp');
    game.npcs.push(createNPC(NPC_DEFS.outlaw, base.x + rand(-45, 45), base.z + rand(-35, 35), { id: `outlaw-${i}`, health: 105 }));
  }

  const ranch = loc('ranch');
  const janeHorse = createHorse(ranch.x + 45, ranch.z + 48, true, 'jane-horse');
  const mareMarker = createLabelSprite('Mare', '#6de0d2', true); mareMarker.position.y = 3.05; mareMarker.scale.set(.82, .28, 1); janeHorse.mesh.add(mareMarker); janeHorse.marker = mareMarker;
  game.horses.push(janeHorse);
  game.horses.push(createHorse(ranch.x - 92, ranch.z + 43));
  game.horses.push(createHorse(ranch.x + 174, ranch.z + 61));
  game.horses.push(createHorse(ranch.x + 188, ranch.z - 36));
  const stable = loc('stable');
  game.horses.push(createHorse(stable.x + 34, stable.z + 18, false, 'ezras_horse'));
  game.horses.push(createHorse(stable.x + 45, stable.z - 4));
  game.horses.push(createHorse(stable.x + 18, stable.z + 34));
  game.horses.push(createHorse(stable.x - 18, stable.z + 42));
  const canyon = loc('canyon'); game.horses.push(createHorse(canyon.x + 62, canyon.z - 35));
  const yard = loc('railYard'); game.wagons.push(createWagon(yard.x + 42, yard.z + 78, 'silver_wagon'));
  const town = loc('town'); game.wagons.push(createWagon(town.x - 255, town.z + 78));
  game.wagons.push(createWagon(-238, -17, 'dustfall-stage', { route: [[-238,-17],[-130,-17],[-28,-17],[92,-17],[210,-17],[270,-17],[210,-17],[92,-17],[-28,-17],[-130,-17]], routeIndex: 1, cruiseSpeed: 4.8, color: '#7c3e2b' }));
  game.wagons.push(createWagon(48, 345, 'ranch-supply', { route: [[48,345],[48,280],[50,220],[55,165],[55,82],[42,34],[55,82],[55,165],[50,220],[48,280]], routeIndex: 1, cruiseSpeed: 4.1, color: '#5e4934', horseColor: '#7b5238' }));
  game.wagons.push(createWagon(300, 78, 'depot-freight', { route: [[300,78],[390,78],[485,76],[590,78],[700,82],[590,78],[485,76],[390,78]], routeIndex: 1, cruiseSpeed: 3.8, color: '#4f3f36', horseColor: '#40312b' }));

  const trainGroup = createTrain3D(); trainGroup.position.set(270, groundHeightAt(270, 35), 35);
  game.train = { id: 'moving_train', group: trainGroup, x: 270, z: 35, speed: 27, active: true };
}

function initRun(newGame = false) {
  if (newGame) {
    save = defaultSave(); save.started = true;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* optional */ }
  }
  game.runId++; game.worldTime = save.worldTime; game.money = save.money; game.stats = { ...save.stats };
  game.wanted = newWantedState();
  game.mission = null; game.resultAction = null;
  if (game.player) removeEntity(game.player);
  const spot = openSpot3D(save.x, save.z, .68);
  game.player = createPlayer(spot.x, spot.z);
  populateWorld();
  game.camera.yaw = Number.isFinite(save.cameraYaw) ? save.cameraYaw : 0; game.camera.pitch = .28;
  game.camera.target.set(spot.x, groundHeightAt(spot.x, spot.z) + 1.5, spot.z);
  setMode('playing'); audio.unlock(); updateMissionHUD(); updateHud(true);
  showToast('FREE ROAM · Ride anywhere in Cochise County', 3.8);
}

function setupAttractScene() {
  const ranch = loc('ranch');
  if (game.player) removeEntity(game.player);
  game.player = createPlayer(ranch.x + 45, ranch.z + 60);
  populateWorld();
  game.camera.yaw = .08; game.camera.pitch = .22;
  game.camera.target.set(game.player.x, groundHeightAt(game.player.x, game.player.z) + 1.45, game.player.z);
}

function missionById(id) { return MISSION_DEFS.find((mission) => mission.id === id); }
function currentStep() { return game.mission ? game.mission.def.steps[game.mission.step] : null; }
function availableMissionFor(giver) {
  return MISSION_DEFS.find((mission) => mission.giver === giver
    && !save.completedMissions.includes(mission.id)
    && (!mission.unlockAfter || save.completedMissions.includes(mission.unlockAfter)));
}

function addDialogueButton(label, action, primary = false) {
  const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
  if (primary) button.classList.add('primary');
  button.addEventListener('click', action, { once: true }); ui.dialogueChoices.append(button);
}

function openDialogue(lines, options = {}) {
  const queue = (Array.isArray(lines) ? lines : [{ speaker: options.speaker || 'Jane', text: String(lines) }])
    .map((line) => typeof line === 'string' ? { speaker: options.speaker || 'Jane', text: line } : line);
  game.activeDialogue = { lines: queue, index: 0, choices: options.choices || null, onDone: options.onDone || null };
  setMode('dialogue'); showElement(ui.cinematic, true); renderDialogue();
}

function renderDialogue() {
  const d = game.activeDialogue; if (!d) return closeDialogue();
  const line = d.lines[d.index]; ui.dialogueSpeaker.textContent = line.speaker || 'Jane'; ui.dialogueText.textContent = line.text || '';
  ui.dialogueChoices.replaceChildren();
  if (d.index < d.lines.length - 1) addDialogueButton('Continue', () => { d.index++; renderDialogue(); }, true);
  else if (d.choices?.length) {
    for (const choice of d.choices) addDialogueButton(choice.label, () => {
      const action = choice.action; game.activeDialogue = null; showElement(ui.cinematic, false); setMode('playing'); action?.();
    }, choice.primary);
  } else addDialogueButton('Continue', () => {
    const done = d.onDone; game.activeDialogue = null; showElement(ui.cinematic, false); setMode('playing'); done?.();
  }, true);
}

function closeDialogue() { game.activeDialogue = null; showElement(ui.cinematic, false); setMode('playing'); }

function offerMission(def) {
  openDialogue(def.dialogue?.offer || [{ speaker: 'Jane', text: def.summary }], {
    choices: [
      { label: 'Accept mission', primary: true, action: () => startMission(def.id) },
      { label: 'Keep exploring', action: () => showToast('The mission remains marked in the county.') }
    ]
  });
}

function clearMissionActors() {
  for (const enemy of game.enemies.filter((e) => e.missionTag)) removeEntity(enemy);
  game.enemies = game.enemies.filter((e) => !e.missionTag);
  for (const object of game.missionObjects) {
    object.mesh?.traverse((child) => { child.geometry?.dispose?.(); if (child.material) (Array.isArray(child.material) ? child.material : [child.material]).forEach((m) => m.dispose?.()); });
    object.mesh?.removeFromParent();
  }
  game.missionObjects.length = 0;
}

function stepPoint(step, index = 0, count = 1) {
  const base = loc(step.destination || step.location || step.target);
  if (count === 1) return openSpot3D(base.x, base.z, step.type === 'destroy' ? 1.3 : .7);
  const angle = index / count * TAU + .4, radius = 7 + (index % 3) * 4;
  return openSpot3D(base.x + Math.cos(angle) * radius, base.z + Math.sin(angle) * radius, step.type === 'destroy' ? 1.3 : .7);
}

function createMissionObject(step, index, count) {
  const point = stepPoint(step, index, count), group = new THREE.Group();
  const glow = new THREE.MeshBasicMaterial({ color: step.type === 'destroy' ? 0xd62d54 : step.type === 'inspect' ? 0x51d7c5 : 0xe9c66b, transparent: true, opacity: .78, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(step.type === 'destroy' ? 1.4 : .68, .075, 8, 32), glow); ring.rotation.x = Math.PI / 2; ring.position.y = .08; group.add(ring);
  if (step.type === 'destroy') {
    const stone = new THREE.MeshStandardMaterial({ color: 0x3a2029, roughness: .78, metalness: .16, emissive: 0x3b0714, emissiveIntensity: .45 });
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.25, 2.4, 6), stone); altar.position.y = 1.2; altar.castShadow = true; altar.receiveShadow = true; group.add(altar);
    const heart = new THREE.Mesh(new THREE.IcosahedronGeometry(.42, 1), new THREE.MeshStandardMaterial({ color: 0xc42d4e, emissive: 0x9c0824, emissiveIntensity: 2.2, roughness: .24 })); heart.position.y = 2.7; group.add(heart); group.userData.heart = heart;
    const light = new THREE.PointLight(0xd72b50, 2.2, 10, 2); light.position.y = 2.7; group.add(light);
  } else {
    const symbol = new THREE.Mesh(step.type === 'inspect' ? new THREE.OctahedronGeometry(.42) : new THREE.DodecahedronGeometry(.48), glow); symbol.position.y = 1.05; group.add(symbol); group.userData.symbol = symbol;
  }
  scene.add(group); group.position.set(point.x, groundHeightAt(point.x, point.z), point.z);
  const object = { id: `${step.target}-${index}`, target: step.target, type: step.type === 'destroy' ? 'altar' : step.type,
    mesh: group, x: point.x, z: point.z, radius: step.type === 'destroy' ? 1.35 : .7,
    health: step.type === 'destroy' ? 150 : 1, maxHealth: step.type === 'destroy' ? 150 : 1, active: true, phase: rand(0, TAU), missionTag: game.mission?.def.id };
  bindEntity(group, object); return object;
}

function startMission(id) {
  const def = missionById(id); if (!def) return;
  clearMissionActors();
  const firstStep = def.steps[0];
  game.mission = { def, step: firstStep?.type === 'talk' && firstStep.target === def.giver ? 1 : 0, progress: 0,
    checkpoint: { x: game.player.x, z: game.player.z }, startedAt: game.time };
  beginMissionStep(); showToast(`MISSION START · ${def.title}`, 3.4); persist();
}

function beginMissionStep() {
  const mission = game.mission; if (!mission) return updateMissionHUD();
  const step = currentStep(); mission.progress = 0; clearMissionActors();
  if (!step) return finishMission();
  if (['inspect', 'collect', 'destroy'].includes(step.type)) {
    const count = Math.max(1, step.count || 1);
    for (let i = 0; i < count; i++) game.missionObjects.push(createMissionObject(step, i, count));
  }
  if (step.type === 'eliminate') {
    const count = Math.max(1, step.count || 1), center = loc(step.location);
    for (let i = 0; i < count; i++) {
      const angle = i / count * TAU, radius = 8 + (i % 3) * 3;
      const kind = step.target.includes('vampire') ? 'vampire' : step.target.includes('outlaw') ? 'outlaw' : 'vampire';
      game.enemies.push(createEnemy(kind, center.x + Math.cos(angle) * radius, center.z + Math.sin(angle) * radius, mission.def.id));
    }
  }
  if (step.type === 'boss') {
    const point = stepPoint(step); game.enemies.push(createEnemy('boss', point.x, point.z, mission.def.id));
  }
  if (step.type === 'mount') {
    const all = [...game.horses, ...game.wagons];
    if (!all.some((vehicle) => vehicle.id === step.target) && step.target !== 'horse') {
      const point = stepPoint(step);
      if (step.target.includes('wagon')) game.wagons.push(createWagon(point.x, point.z, step.target));
      else game.horses.push(createHorse(point.x, point.z, step.target.includes('ezra'), step.target));
    }
  }
  if (step.type === 'escape') { setWanted(Math.max(2, game.wanted.level), 'The hunt is on'); game.wanted.search = 10; }
  updateMissionHUD(); showToast(step.objective, 2.8);
}

function advanceMissionStep() {
  if (!game.mission) return;
  game.mission.step++; game.mission.progress = 0;
  game.mission.checkpoint = { x: game.player.x, z: game.player.z };
  audio.pickup(); beginMissionStep(); persist();
}

function finishMission() {
  const mission = game.mission; if (!mission) return;
  const def = mission.def; clearMissionActors();
  if (!save.completedMissions.includes(def.id)) save.completedMissions.push(def.id);
  game.money += def.reward?.cash || 0;
  if (def.reward?.unlock === 'shotgun' && !save.unlockedWeapons.includes('shotgun')) save.unlockedWeapons.push('shotgun');
  if (def.reward?.unlock === 'repeater' && !save.unlockedWeapons.includes('rifle')) save.unlockedWeapons.push('rifle');
  if (def.reward?.unlock === 'postgame') save.campaignComplete = true;
  game.mission = null; audio.complete(); persist(); updateMissionHUD();
  openDialogue(def.dialogue?.complete || [{ speaker: 'Jane', text: 'Job done.' }], { onDone: () => {
    if (def.id === 'blackthorn_rising') showCampaignResult();
    else showToast(`MISSION COMPLETE · +${money(def.reward?.cash || 0)}`, 4);
  }});
}

function restartMission() {
  if (!game.mission) { setMode('playing'); return showToast('No active mission to restart.'); }
  const id = game.mission.def.id, checkpoint = game.mission.checkpoint;
  dismount(true); game.player.health = game.player.maxHealth; game.player.stamina = 100;
  const restartSpot = openSpot3D(checkpoint.x, checkpoint.z, .68);
  setEntityPosition(game.player, restartSpot.x, restartSpot.z);
  clearWanted(true);
  startMission(id); setMode('playing'); showToast('Mission restarted from the last safe checkpoint.');
}

function showCampaignResult() {
  ui.resultTitle.textContent = 'Tombstone sees the sunrise';
  ui.resultText.textContent = `Jane broke the Blackthorn reign. ${money(game.money)} earned · ${game.stats.vampires} vampires put down. The whole county remains open.`;
  ui.resultBtn.textContent = 'Continue free roam';
  game.resultAction = () => { setMode('playing'); showToast('POSTGAME FREE ROAM · Cochise County is yours.'); };
  setMode('result');
}

function updateMissionHUD() {
  if (game.mission) { ui.mission.textContent = game.mission.def.title; ui.objective.dataset.base = currentStep()?.objective || 'Mission complete'; }
  else {
    const next = MISSION_DEFS.find((m) => !save.completedMissions.includes(m.id) && (!m.unlockAfter || save.completedMissions.includes(m.unlockAfter)));
    ui.mission.textContent = 'Free Roam';
    ui.objective.dataset.base = next ? `Meet ${NPC_DEFS[next.giver]?.shortName || 'the contact'} · ${next.title}` : 'Explore the frontier or raise a bounty';
  }
  ui.objective.textContent = ui.objective.dataset.base;
}

function updateObjectiveDistance() {
  const base = ui.objective.dataset.base || ui.objective.textContent;
  const marker = activeMarker();
  if (!marker || !game.player) { ui.objective.textContent = base; return; }
  const distance = Math.round(distance2D(game.player, marker));
  ui.objective.textContent = distance > 10 ? `${base} · ${distance}m` : base;
}

function activeMarker() {
  const step = currentStep();
  if (step) {
    if (step.type === 'talk') {
      const npc = game.npcs.find((n) => n.baseId === step.target || n.id === step.target); if (npc) return { x: npc.x, z: npc.z, label: step.objective };
    }
    if (['inspect', 'collect', 'destroy'].includes(step.type)) {
      const object = game.missionObjects.find((o) => o.active); if (object) return { x: object.x, z: object.z, label: step.objective };
    }
    if (step.type === 'mount') {
      const vehicle = [...game.horses, ...game.wagons].find((v) => v.id === step.target) || (step.target === 'horse' ? game.horses[0] : null);
      if (vehicle) return { x: vehicle.x, z: vehicle.z, label: step.objective };
    }
    if (step.target === 'moving_train') return { x: game.train.x, z: game.train.z, label: step.objective };
    const point = loc(step.destination || step.location || step.target); return { x: point.x, z: point.z, label: step.objective };
  }
  const next = MISSION_DEFS.find((m) => !save.completedMissions.includes(m.id) && (!m.unlockAfter || save.completedMissions.includes(m.unlockAfter)));
  if (next) { const npc = game.npcs.find((n) => n.baseId === next.giver); if (npc) return { x: npc.x, z: npc.z, label: next.title }; }
  return null;
}

function cycleWeapon() {
  const list = save.unlockedWeapons.filter((weapon) => WEAPONS[weapon]);
  const index = list.indexOf(game.player.weapon); game.player.weapon = list[(index + 1) % list.length];
  save.weapon = game.player.weapon; showToast(WEAPONS[game.player.weapon].name, 1.5); updateHud(true);
}

function startReload() {
  const p = game.player, spec = WEAPONS[p.weapon];
  if (p.reload > 0 || p.clip[p.weapon] >= spec.chamber || p.reserve[p.weapon] <= 0 || p.dodge > 0) return;
  p.reload = p.weapon === 'shotgun' ? 1.15 : .9; p.aiming = false;
  audio.tone(260, .07, 'triangle', .04, -50); showToast('Reloading…', .85);
}

function finishReload() {
  const p = game.player, spec = WEAPONS[p.weapon], missing = spec.chamber - p.clip[p.weapon];
  const count = Math.min(missing, p.reserve[p.weapon]); p.clip[p.weapon] += count; p.reserve[p.weapon] -= count;
  audio.tone(460, .07, 'triangle', .055, 70); updateHud(true);
}

function addTracer(start, end, color) {
  const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false });
  const line = new THREE.Line(geometry, material); scene.add(line);
  game.effects.push({ kind: 'tracer', object: line, life: .085, maxLife: .085 });
}

function addImpact(point, color = 0xd8b184, count = 10) {
  const positions = new Float32Array(count * 3), velocities = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = point.x; positions[i * 3 + 1] = point.y; positions[i * 3 + 2] = point.z;
    velocities.push(new THREE.Vector3(rand(-1, 1), rand(.2, 1.8), rand(-1, 1)).normalize().multiplyScalar(rand(2, 7)));
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color, size: .12, transparent: true, opacity: .95, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geometry, material); scene.add(points);
  game.effects.push({ kind: 'particles', object: points, velocities, life: .55, maxLife: .55 });
}

function addMuzzleLight(position, color) {
  const light = new THREE.PointLight(color, 8, 12, 2); light.position.copy(position); scene.add(light);
  game.effects.push({ kind: 'light', object: light, life: .055, maxLife: .055 });
}

function findEntityFromObject(object) {
  let node = object;
  while (node) { if (node.userData?.entityRef) return node.userData.entityRef; node = node.parent; }
  return null;
}

function fireWeapon() {
  const p = game.player; if (game.mode !== 'playing' || p.fireCooldown > 0 || p.reload > 0 || p.dodge > 0) return;
  const spec = WEAPONS[p.weapon]; if (p.clip[p.weapon] <= 0) return startReload();
  p.clip[p.weapon]--; p.fireCooldown = spec.cooldown; p.recoil = 1; p.noise = 1; p.firedFrame = true; game.stats.shots++;
  audio.shot(p.weapon); game.camera.shake = Math.max(game.camera.shake, p.weapon === 'shotgun' ? .24 : .11); game.recoil = p.weapon === 'shotgun' ? .22 : .1;
  ui.reticle.classList.add('firing'); setTimeout(() => ui.reticle.classList.remove('firing'), 90);

  camera.updateMatrixWorld(); raycaster.setFromCamera(centerNDC, camera);
  const muzzle = p.mesh.userData?.parts?.muzzleFlash;
  const muzzlePos = muzzle ? muzzle.getWorldPosition(new THREE.Vector3()) : p.mesh.position.clone().add(new THREE.Vector3(0, 1.55, .35));
  addMuzzleLight(muzzlePos, spec.color);
  const targets = [worldVisual.group, ...game.enemies.filter((e) => !e.dead).map((e) => e.mesh), ...game.npcs.filter((n) => n.health > 0).map((n) => n.mesh), ...game.missionObjects.filter((o) => o.active).map((o) => o.mesh)];
  const pellets = spec.pellets || 1;
  const entityHits = new Map();
  let tracerEnd = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(spec.range));
  for (let pellet = 0; pellet < pellets; pellet++) {
    const direction = raycaster.ray.direction.clone();
    direction.x += rand(-spec.spread, spec.spread); direction.y += rand(-spec.spread, spec.spread); direction.z += rand(-spec.spread, spec.spread); direction.normalize();
    const shotRay = new THREE.Raycaster(raycaster.ray.origin, direction, .15, spec.range);
    const hits = shotRay.intersectObjects(targets, true);
    if (hits.length) {
      const hit = hits[0], entity = findEntityFromObject(hit.object);
      if (pellet === 0) tracerEnd.copy(hit.point);
      if (entity && ['enemy', 'npc', 'altar'].includes(entity.type)) {
        const record = entityHits.get(entity) || { damage: 0, point: hit.point };
        record.damage += spec.damage; record.point = hit.point; entityHits.set(entity, record);
      } else addImpact(hit.point, 0xd8b184, 6);
    }
  }
  for (const [entity, hit] of entityHits) {
    if (entity.type === 'enemy') hitEnemy(entity, hit.damage, hit.point);
    else if (entity.type === 'npc') hitNPC(entity, hit.damage, hit.point);
    else hitMissionObject(entity, hit.damage, hit.point);
  }
  addTracer(muzzlePos, tracerEnd, spec.color); updateHud(true);
  alertAmbientLife3D(ambientLife, p.mesh.position, 145, 4.5);
  emitGunSmokeFX3D(frontierFX, muzzlePos, raycaster.ray.direction, p.weapon === 'shotgun' ? 1.8 : 1);
  for (const npc of game.npcs) {
    if (npc.health > 0 && !['law', 'outlaw'].includes(npc.faction) && distance2D(npc, p) < 76) {
      npc.panic = Math.max(npc.panic, rand(5.5, 10)); npc.state = 'flee';
    }
  }
  const district = districtAt3D(p.x, p.z);
  if (district.id === 'dustfall') reportCrime('witnessed gunfire', .55);
}

function hitEnemy(enemy, damage, point) {
  if (enemy.dead || enemy.hurt > 0) return;
  enemy.health -= damage; enemy.hurt = .13; game.stats.hits++; audio.hit(); addImpact(point, enemy.faction === 'vampire' ? 0xe03667 : 0xd47a58, 12);
  game.hitMarker = .13; ui.reticle.classList.add('hit'); setTimeout(() => ui.reticle.classList.remove('hit'), 120);
  if (enemy.health <= 0) killEnemy(enemy);
}

function killEnemy(enemy) {
  enemy.dead = true; enemy.death = 1.1; addImpact(enemy.mesh.position.clone().add(new THREE.Vector3(0, 1.1, 0)), enemy.faction === 'vampire' ? 0xa51d53 : 0x9d4c38, 28);
  if (enemy.faction === 'vampire') game.stats.vampires++;
  if (enemy.faction === 'law') { reportCrime('deputy down', 2); setWanted(Math.min(5, game.wanted.level + 1), 'Deputy down'); }
  const step = currentStep();
  if (game.mission && ['eliminate', 'boss'].includes(step?.type) && enemy.missionTag === game.mission.def.id) {
    game.mission.progress++;
    const remaining = game.enemies.filter((e) => !e.dead && e.missionTag === enemy.missionTag).length;
    if (!remaining) advanceMissionStep(); else showToast(`${step.objective} · ${game.mission.progress}/${step.count || 1}`, 1.4);
  }
  if (Math.random() < .7 || enemy.missionTag) game.money += enemy.kind === 'boss' ? 250 : Math.floor(rand(8, 24));
}

function hitNPC(npc, damage, point) {
  if (npc.invuln > 0) return;
  npc.invuln = .18; npc.health -= damage; npc.panic = 10; addImpact(point, 0xc15f4c, 10);
  reportCrime(npc.faction === 'law' ? 'assaulting the law' : 'assault', npc.faction === 'law' ? 1.6 : 1);
  if (npc.faction === 'law') setWanted(Math.max(2, game.wanted.level), 'Lawman attacked');
  if (npc.important && npc.health <= 0) { npc.health = 1; showToast(`${npc.name} retreats to safety.`); }
  if (npc.health <= 0) { npc.mesh.visible = false; }
}

function hitMissionObject(object, damage, point) {
  if (!object.active || object.type !== 'altar') return;
  object.health -= damage; addImpact(point, 0xd82e58, 9);
  if (object.health <= 0) {
    object.active = false; object.mesh.visible = false; game.mission.progress++; audio.complete();
    const step = currentStep(), total = Math.max(1, step?.count || 1);
    if (game.mission.progress >= total) advanceMissionStep(); else showToast(`${step.objective} · ${game.mission.progress}/${total}`);
  }
}

function fireHostile(enemy, damage = 13) {
  const origin = enemy.mesh.position.clone().add(new THREE.Vector3(0, 1.45, 0));
  const target = game.player.mesh.position.clone().add(new THREE.Vector3(rand(-.24, .24), 1.25 + rand(-.15, .22), rand(-.24, .24)));
  if (lineBlocked3D(enemy.x, enemy.z, game.player.x, game.player.z)) return;
  addTracer(origin, target, enemy.faction === 'vampire' ? 0xe73862 : 0xffae6c); audio.noise(.07, .075, 720);
  if (Math.random() < .76) hurtPlayer(damage, enemy);
}

function hurtPlayer(amount, source) {
  const p = game.player; if (p.invuln > 0 || game.mode !== 'playing') return;
  p.health = Math.max(0, p.health - amount); p.invuln = .72; game.damageFlash = .22; game.camera.shake = Math.max(game.camera.shake, .28); audio.hit();
  ui.damageFlash.classList.add('active'); setTimeout(() => ui.damageFlash.classList.remove('active'), 130); updateHud(true);
  if (p.health <= 0) playerDown(source);
}

function playerDown(source) {
  dismount(true); game.money = Math.max(0, game.money - 40); persist();
  ui.resultTitle.textContent = source?.faction === 'law' ? 'Brought in alive' : 'The night takes its due';
  ui.resultText.textContent = game.mission ? 'Retry the mission from the last safe checkpoint.' : `Jane wakes at Calico Ranch, $40 lighter but still breathing.`;
  ui.resultBtn.textContent = game.mission ? 'Retry mission' : 'Wake at the ranch';
  game.resultAction = () => {
    if (game.mission) restartMission();
    else { const ranch = loc('ranch'), spot = openSpot3D(ranch.x, ranch.z + 55, .68); setEntityPosition(game.player, spot.x, spot.z); game.player.health = 100; clearWanted(); setMode('playing'); }
  };
  setMode('result');
}

function updateEffects(dt) {
  for (const effect of game.effects) {
    effect.life -= dt;
    if (effect.kind === 'tracer') effect.object.material.opacity = clamp(effect.life / effect.maxLife, 0, 1);
    else if (effect.kind === 'particles') {
      const positions = effect.object.geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        const velocity = effect.velocities[i]; positions.setXYZ(i, positions.getX(i) + velocity.x * dt, positions.getY(i) + velocity.y * dt, positions.getZ(i) + velocity.z * dt);
        velocity.y -= 7.5 * dt; velocity.multiplyScalar(Math.pow(.15, dt));
      }
      positions.needsUpdate = true; effect.object.material.opacity = clamp(effect.life / effect.maxLife, 0, 1);
    } else if (effect.kind === 'light') effect.object.intensity *= Math.pow(.001, dt);
    if (effect.life <= 0) { effect.object.geometry?.dispose?.(); effect.object.material?.dispose?.(); effect.object.removeFromParent(); }
  }
  game.effects = game.effects.filter((effect) => effect.life > 0);
}

function reportCrime(kind, severity = 1) {
  if (game.time - game.wanted.lastCrime < .7 && kind.includes('gunfire')) return;
  const p = game.player;
  game.wanted.investigate = { x: p.x, z: p.z, timer: 11, kind };
  const witnesses = game.npcs.filter((npc) => npc.health > 0 && ['civilian', 'law', 'town', 'chapel'].includes(npc.faction)
    && distance2D(npc, p) < 58 && !lineBlocked3D(npc.x, npc.z, p.x, p.z));
  if (!witnesses.length) return showToast(`${kind.toUpperCase()} · No witnesses`, 1.5);
  const witness = witnesses.sort((a, b) => distance2D(a, p) - distance2D(b, p))[0];
  if (witness.witness) return;
  game.wanted.lastCrime = game.time;
  witness.witness = true; witness.reportTimer = witness.faction === 'law' ? .65 : 5; witness.state = 'report'; witness.panic = 12;
  witness.witnessMarker = createLabelSprite('WITNESS !', '#ff5c69', true); witness.witnessMarker.position.y = 3.25; witness.mesh.add(witness.witnessMarker);
  game.wanted.witnesses.push({ id: witness.id, kind, severity, x: p.x, z: p.z }); game.stats.crimes++;
  showToast('WITNESS · Stop them reaching the sheriff', 2.8);
}

function setWanted(level, reason = 'Bounty raised') {
  const previous = game.wanted.level; game.wanted.level = clamp(Math.max(level, previous), 0, 5);
  game.wanted.heat = Math.max(game.wanted.heat, game.wanted.level * 20); game.wanted.search = 11 + game.wanted.level * 2;
  if (game.wanted.level > 0 && !game.wanted.lastKnown && game.player) game.wanted.lastKnown = { x: game.player.x, z: game.player.z };
  if (game.wanted.level > previous) { audio.wanted(); showToast(`${reason} · ${game.wanted.level} Bounty Spur${game.wanted.level > 1 ? 's' : ''}`, 3); }
  updateHud(true);
}

function clearWanted(silent = false) {
  game.wanted = newWantedState(game.time);
  for (const npc of game.npcs) { npc.witness = false; npc.reportTimer = 0; npc.witnessMarker?.removeFromParent(); npc.witnessMarker = null; }
  for (const enemy of game.enemies.filter((e) => e.faction === 'law' && !e.missionTag)) removeEntity(enemy);
  game.enemies = game.enemies.filter((e) => e.faction !== 'law' || e.missionTag);
  for (const wagon of game.wagons.filter((item) => item.lawRoadblock)) removeEntity(wagon);
  game.wagons = game.wagons.filter((item) => !item.lawRoadblock);
  if (!silent) showToast('PURSUIT LOST · The county is quiet again', 2.6); updateHud(true);
}

function mountVehicle(vehicle) {
  const p = game.player; if (p.mounted || vehicle.rider) return;
  p.mounted = vehicle; vehicle.rider = p; vehicle.speed = 0;
  vehicle.heading = game.camera.yaw + Math.PI; vehicle.mesh.rotation.y = vehicle.heading;
  if (vehicle.driverMesh) vehicle.driverMesh.visible = false;
  if (vehicle.marker) vehicle.marker.visible = false;
  if (!vehicle.owned && !vehicle.stolen) { vehicle.stolen = true; reportCrime(vehicle.type === 'horse' ? 'horse theft' : 'wagon theft', 1.25); }
  p.x = vehicle.x; p.z = vehicle.z; p.mesh.position.set(vehicle.x, vehicle.mesh.position.y + (vehicle.type === 'horse' ? 1.35 : 1.25), vehicle.z);
  p.heading = vehicle.heading; audio.hoof(); showToast(vehicle.type === 'horse' ? 'Mounted · Shift to gallop' : 'Driving wagon · Heavy steering', 2.1); updateHud(true);
}

function dismount(force = false) {
  const p = game.player, vehicle = p?.mounted; if (!vehicle) return;
  const sideX = vehicle.x + Math.cos(vehicle.heading + Math.PI / 2) * 2.2;
  const sideZ = vehicle.z + Math.sin(vehicle.heading + Math.PI / 2) * 2.2;
  const spot = openSpot3D(sideX, sideZ, .68); vehicle.rider = null; vehicle.speed *= .18; p.mounted = null;
  if (vehicle.marker) vehicle.marker.visible = true;
  setEntityPosition(p, spot.x, spot.z); p.invuln = force ? .8 : .25; showToast('Dismounted', 1.2); updateHud(true);
}

function nearestInteractable() {
  const p = game.player;
  if (p.mounted) return { kind: 'dismount', entity: p.mounted, distance: 0, label: 'Dismount' };
  const candidates = [];
  if (game.wanted.level === 1 && game.wanted.seen) {
    const officer = [...game.npcs, ...game.enemies].filter((entity) => entity.faction === 'law' && entity.health > 0 && !entity.dead)
      .sort((a, b) => distance2D(a, p) - distance2D(b, p))[0];
    if (officer && distance2D(officer, p) < 24) candidates.push({ kind: 'surrender', entity: officer, distance: .25, label: 'Surrender to the law' });
  }
  for (const object of game.missionObjects) if (object.active && object.type !== 'altar') {
    const d = distance2D(p, object); if (d < 3.2) candidates.push({ kind: 'missionObject', entity: object, distance: d, label: object.type === 'inspect' ? 'Inspect clue' : 'Collect' });
  }
  for (const npc of game.npcs) if (npc.health > 0) {
    const d = distance2D(p, npc); if (d < 3.4) candidates.push({ kind: 'npc', entity: npc, distance: d, label: `Talk to ${npc.name}` });
  }
  for (const vehicle of [...game.horses, ...game.wagons]) if (!vehicle.rider) {
    const d = distance2D(p, vehicle); if (d < (vehicle.type === 'horse' ? 4 : 5)) candidates.push({ kind: 'vehicle', entity: vehicle, distance: d, label: vehicle.type === 'horse' ? 'Mount horse' : 'Drive wagon' });
  }
  const ranch = loc('ranch'); if (distance2D(p, { x: ranch.x, z: ranch.z + 55 }) < 11) candidates.push({ kind: 'ranch', distance: 1.8, label: 'Rest, heal & save' });
  const store = loc('store'); if (distance2D(p, { x: store.x, z: store.z - 28 }) < 9) candidates.push({ kind: 'store', distance: 2, label: 'Buy ammunition · $35' });
  return candidates.sort((a, b) => a.distance - b.distance)[0] || null;
}

function handleInteraction() {
  const target = game.interactTarget || nearestInteractable(); if (!target) return;
  if (target.kind === 'dismount') return dismount();
  if (target.kind === 'vehicle') { mountVehicle(target.entity); checkMissionProgress(); return; }
  if (target.kind === 'surrender') {
    const fine = Math.min(game.money, 35 + game.wanted.level * 30); game.money -= fine; clearWanted(true);
    const sheriff = loc('sheriff'), release = openSpot3D(sheriff.x, sheriff.z + 24, .68); setEntityPosition(game.player, release.x, release.z);
    game.player.health = Math.max(game.player.health, 55); updateHud(true); persist(); return showToast(`RELEASED BY THE SHERIFF · Fine ${money(fine)}`, 3.4);
  }
  if (target.kind === 'ranch') {
    game.player.health = 100; game.player.stamina = 100; game.player.deadeye = 100; clearWanted(true); persist(); audio.complete(); updateHud(true); return showToast('Calico Ranch · Rested and saved');
  }
  if (target.kind === 'store') {
    if (game.money < 35) return showToast('Not enough cash.');
    game.money -= 35; game.player.reserve.revolver += 24; game.player.reserve.rifle += 12; game.player.reserve.shotgun += 8; audio.pickup(); persist(); updateHud(true); return showToast('Ammunition restocked · $35');
  }
  if (target.kind === 'missionObject') return interactMissionObject(target.entity);
  const npc = target.entity, step = currentStep();
  if (step?.type === 'talk' && (step.target === npc.baseId || step.target === npc.id)) {
    return openDialogue([{ speaker: npc.name, text: npc.greeting || 'We have work to do.' }], { onDone: advanceMissionStep });
  }
  if (!game.mission) { const mission = availableMissionFor(npc.baseId); if (mission) return offerMission(mission); }
  if (npc.baseId === 'doc' && game.player.health < 100) { game.player.health = 100; updateHud(true); showToast('Doc Inez patched Jane up.'); }
  const pool = AMBIENT_LINES[npc.faction === 'law' ? 'deputy' : npc.faction === 'outlaw' ? 'outlaw' : isNight() ? 'civilianNight' : 'civilianDay'];
  openDialogue([{ speaker: npc.name, text: npc.greeting || pick(pool || ['Evening, Calico.']) }]);
}

function interactMissionObject(object) {
  const step = currentStep(); if (!step || !object.active || !['inspect', 'collect'].includes(step.type)) return;
  object.active = false; object.mesh.visible = false; game.mission.progress++; audio.pickup();
  if (step.type === 'collect') game.player.carried = step.target;
  const total = Math.max(1, step.count || 1);
  if (game.mission.progress >= total) advanceMissionStep(); else showToast(`${step.objective} · ${game.mission.progress}/${total}`);
}

function missionRadius(step) { return clamp((step.radius || 120) * .18, 7, 45); }

function checkMissionProgress() {
  const step = currentStep(); if (!game.mission || !step) return;
  if (step.type === 'goTo') {
    const target = step.target === 'moving_train' ? game.train : loc(step.location || step.target);
    if (distance2D(game.player, target) < missionRadius(step)) advanceMissionStep();
  } else if (step.type === 'mount') {
    const mounted = game.player.mounted;
    if (mounted && (step.target === 'horse' ? mounted.type === 'horse' : mounted.id === step.target)) advanceMissionStep();
  } else if (step.type === 'deliver') {
    const target = loc(step.destination || step.location);
    const vehicle = game.player.mounted && (game.player.mounted.id === step.target || step.target === 'race_time');
    const carrying = game.player.carried === step.target || ['captives', 'vale_signet'].includes(step.target);
    if (distance2D(game.player, target) < missionRadius(step) && (vehicle || carrying || !step.target)) { game.player.carried = null; advanceMissionStep(); }
  } else if (step.type === 'escape') {
    const target = loc(step.location); if (game.wanted.level === 0 && distance2D(game.player, target) < missionRadius(step)) advanceMissionStep();
  }
}

function isNight() { return game.worldTime < .22 || game.worldTime > .72; }

function updatePlayer(dt) {
  const p = game.player;
  p.invuln = Math.max(0, p.invuln - dt); p.fireCooldown = Math.max(0, p.fireCooldown - dt); p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt); p.noise = Math.max(0, p.noise - dt * 1.5);
  if (p.reload > 0) { p.reload -= dt; if (p.reload <= 0) finishReload(); }
  if (input.pressed.has('KeyR')) startReload();
  if (input.pressed.has('Tab')) cycleWeapon();
  if (input.pressed.has('KeyE')) handleInteraction();
  if (p.mounted) updateMountedPlayer(dt);
  else updateOnFoot(dt);
  const deadeye = input.keys.has('KeyQ') && p.deadeye > 0;
  p.deadeye = clamp(p.deadeye + (deadeye ? -25 : 7) * dt, 0, 100);
  if ((input.mouseDown || input.touchFire || input.keys.has('KeyF')) && p.reload <= 0) fireWeapon();
  p.recoil = Math.max(0, p.recoil - dt * 7); p.firedFrame = false;
  updateJane3D(p.mesh, {
    speed: clamp(p.speed / (p.mounted ? 12 : 8.5), 0, 1), moving: p.speed > .2, running: p.speed > 6,
    heading: p.heading, mounted: Boolean(p.mounted), aiming: p.aiming, firing: p.recoil > .78,
    hurt: p.invuln > .45, strafe: p.strafe || 0
  }, dt);
}

function updateOnFoot(dt) {
  const p = game.player;
  let mx = (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0) + input.stick.x;
  let mz = (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0) - (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) - input.stick.y;
  const inputLength = Math.hypot(mx, mz); if (inputLength > 1) { mx /= inputLength; mz /= inputLength; }
  const forwardX = -Math.sin(game.camera.yaw), forwardZ = -Math.cos(game.camera.yaw);
  const rightX = Math.cos(game.camera.yaw), rightZ = -Math.sin(game.camera.yaw);
  let dirX = forwardX * mz + rightX * mx, dirZ = forwardZ * mz + rightZ * mx;
  const dirLength = Math.hypot(dirX, dirZ); if (dirLength > .001) { dirX /= dirLength; dirZ /= dirLength; }
  const sprint = (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) && p.stamina > 0 && inputLength > .08;
  const targetSpeed = inputLength > .08 ? (sprint ? 8.6 : 5.1) : 0;

  if (input.pressed.has('Space') && p.dodgeCooldown <= 0 && p.stamina >= 18) {
    p.dodge = .3; p.dodgeCooldown = .78; p.stamina -= 18; p.invuln = .36;
    const useX = dirLength > .01 ? dirX : forwardX, useZ = dirLength > .01 ? dirZ : forwardZ;
    p.dodgeDir = new THREE.Vector2(useX, useZ); audio.noise(.06, .04, 420); addImpact(p.mesh.position.clone().add(new THREE.Vector3(0,.1,0)), 0xc68c57, 7);
  }
  if (p.dodge > 0) {
    p.dodge -= dt; p.speed = 11.5; dirX = p.dodgeDir.x; dirZ = p.dodgeDir.y;
  } else p.speed = damp(p.speed, targetSpeed, targetSpeed > p.speed ? 10 : 14, dt);
  p.velocity.x = damp(p.velocity.x, dirX * p.speed, 13, dt); p.velocity.z = damp(p.velocity.z, dirZ * p.speed, 13, dt);
  const blocked = tryMove(p, p.velocity.x * dt, p.velocity.z * dt, p.radius);
  if (blocked) { p.velocity.multiplyScalar(.25); p.speed *= .55; }
  if (p.speed > .1) game.stats.distance += p.speed * dt;
  p.aiming = input.aim || input.mouseDown;
  const desiredHeading = p.aiming ? game.camera.yaw + Math.PI : (dirLength > .05 ? Math.atan2(dirX, dirZ) : p.heading);
  p.heading = dampAngle(p.heading, desiredHeading, p.aiming ? 18 : 12, dt); p.mesh.rotation.y = p.heading;
  p.strafe = mx; p.stamina = clamp(p.stamina + (sprint ? -23 : 16) * dt, 0, 100);
}

function dampAngle(current, target, lambda, dt) {
  let delta = ((target - current + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return current + delta * (1 - Math.exp(-lambda * dt));
}

function updateMountedPlayer(dt) {
  const p = game.player, vehicle = p.mounted;
  let steer = (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0) + input.stick.x;
  let throttle = (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0) - (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) - input.stick.y;
  steer = clamp(steer, -1, 1); throttle = clamp(throttle, -1, 1);
  game.camera.lookHold = Math.max(0, game.camera.lookHold - dt);
  const gallop = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  if (vehicle.type === 'horse' && input.pressed.has('Space') && (vehicle.jump || 0) <= 0 && Math.abs(vehicle.speed) > 2) {
    vehicle.jump = .68; audio.hoof(); game.camera.shake = Math.max(game.camera.shake, .08);
  }
  const top = vehicle.type === 'wagon' ? (gallop ? 13 : 10) : (gallop && vehicle.stamina > 0 ? 18 : 12.5);
  vehicle.speed = damp(vehicle.speed, throttle * top, vehicle.type === 'wagon' ? 2.5 : 4.5, dt);
  vehicle.heading += steer * (vehicle.type === 'wagon' ? 1.15 : 1.7) * dt * clamp(Math.abs(vehicle.speed) / 5, .18, 1) * Math.sign(vehicle.speed || 1);
  if (Math.abs(throttle) > .08 && game.camera.lookHold <= 0) game.camera.yaw = dampAngle(game.camera.yaw, vehicle.heading - Math.PI, 1.8, dt);
  const blocked = tryMove(vehicle, Math.sin(vehicle.heading) * vehicle.speed * dt, Math.cos(vehicle.heading) * vehicle.speed * dt, vehicle.radius);
  if (blocked) { if (Math.abs(vehicle.speed) > 9) hurtPlayer(Math.min(18, Math.abs(vehicle.speed)), vehicle); vehicle.speed *= -.16; game.camera.shake = .35; }
  if (vehicle.type === 'horse') {
    vehicle.stamina = clamp(vehicle.stamina + (gallop && Math.abs(vehicle.speed) > 13 ? -18 : 11) * dt, 0, 100);
    vehicle.jump = Math.max(0, (vehicle.jump || 0) - dt);
    const jumpHeight = vehicle.jump > 0 ? Math.sin((1 - vehicle.jump / .68) * Math.PI) * 1.05 : 0;
    vehicle.mesh.position.y += jumpHeight;
    updateHorse3D(vehicle.mesh, { speed: Math.abs(vehicle.speed) / 18, moving: Math.abs(vehicle.speed) > .2, heading: vehicle.heading, turn: steer, alert: game.wanted.level > 0 }, dt);
    vehicle.hoofTimer = (vehicle.hoofTimer || 0) - dt;
    if (Math.abs(vehicle.speed) > 3 && vehicle.hoofTimer <= 0) { vehicle.hoofTimer = clamp(.45 - Math.abs(vehicle.speed) * .018, .13, .42); audio.hoof(); addImpact(vehicle.mesh.position.clone(), 0xb87a4c, 2); }
  } else updateWagon3D(vehicle.mesh, { speed: vehicle.speed / 13, heading: vehicle.heading, turn: steer }, dt);
  p.x = vehicle.x; p.z = vehicle.z; p.heading = vehicle.heading; p.speed = Math.abs(vehicle.speed); p.stamina = vehicle.stamina;
  const saddleHeight = vehicle.type === 'horse' ? 1.36 : 1.32;
  const offset = vehicle.type === 'wagon' ? .62 : 0;
  p.mesh.position.set(vehicle.x - Math.sin(vehicle.heading) * offset, vehicle.mesh.position.y + saddleHeight, vehicle.z - Math.cos(vehicle.heading) * offset);
  p.mesh.rotation.y = p.heading; p.aiming = input.aim || input.mouseDown; game.stats.distance += Math.abs(vehicle.speed) * dt;
}

function updateIdleVehicles(dt) {
  for (const horse of game.horses) {
    if (horse.rider) continue;
    horse.stateTimer -= dt;
    if (horse.stateTimer <= 0) { horse.stateTimer = rand(3, 8); horse.state = Math.random() < (horse.owned ? .86 : .6) ? 'idle' : 'wander'; horse.wanderAngle = (horse.wanderAngle || horse.heading) + rand(-1, 1); }
    let speed = 0;
    if (horse.state === 'wander') {
      if (Math.hypot(horse.x - horse.homeX, horse.z - horse.homeZ) > (horse.owned ? 10 : 26)) horse.wanderAngle = Math.atan2(horse.homeX - horse.x, horse.homeZ - horse.z);
      speed = .75; const blocked = tryMove(horse, Math.sin(horse.wanderAngle) * speed * dt, Math.cos(horse.wanderAngle) * speed * dt, horse.radius);
      if (blocked) horse.wanderAngle += rand(1, 2.4); horse.heading = horse.wanderAngle;
    }
    updateHorse3D(horse.mesh, { speed: speed / 18, moving: speed > 0, heading: horse.heading }, dt);
  }
  for (const wagon of game.wagons) if (!wagon.rider) {
    if (wagon.route?.length && !wagon.stolen) {
      const target = wagon.route[wagon.routeIndex % wagon.route.length];
      const dx = target[0] - wagon.x, dz = target[1] - wagon.z, distance = Math.hypot(dx, dz);
      if (distance < 4) wagon.routeIndex = (wagon.routeIndex + 1) % wagon.route.length;
      else {
        const desiredHeading = Math.atan2(dx, dz);
        const avoidJane = distance2D(wagon, game.player) < 8;
        wagon.heading = dampAngle(wagon.heading, desiredHeading, 2.4, dt);
        wagon.speed = damp(wagon.speed, avoidJane ? 1.3 : wagon.cruiseSpeed, 2.2, dt);
        const blocked = tryMove(wagon, Math.sin(wagon.heading) * wagon.speed * dt, Math.cos(wagon.heading) * wagon.speed * dt, wagon.radius);
        if (blocked) { wagon.routeIndex = (wagon.routeIndex + 1) % wagon.route.length; wagon.speed *= .2; }
      }
    } else wagon.speed *= Math.exp(-3 * dt);
    updateWagon3D(wagon.mesh, { speed: wagon.speed / 13, heading: wagon.heading }, dt);
  }
}

function updateNPCs(dt) {
  const sheriff = loc('sheriff');
  for (const npc of game.npcs) {
    if (npc.health <= 0) continue;
    const distanceToPlayer = distance2D(npc, game.player);
    npc.mesh.visible = npc.important || distanceToPlayer < (coarsePointer.matches ? 245 : 390);
    if (!npc.mesh.visible && !npc.witness) continue;
    npc.invuln = Math.max(0, npc.invuln - dt); npc.fireCooldown -= dt;
    let movingSpeed = 0, aiming = false;
    if (npc.witness) {
      npc.reportTimer -= dt; npc.heading = Math.atan2(sheriff.x - npc.x, sheriff.z - npc.z); movingSpeed = 5.2;
      tryMove(npc, Math.sin(npc.heading) * movingSpeed * dt, Math.cos(npc.heading) * movingSpeed * dt, npc.radius);
      if (npc.reportTimer <= 0 || distance2D(npc, sheriff) < 9) {
        const record = game.wanted.witnesses.find((w) => w.id === npc.id);
        if (record) game.wanted.lastKnown = { x: record.x, z: record.z };
        setWanted(Math.min(5, game.wanted.level + Math.ceil(record?.severity || 1)), record?.kind?.includes('theft') ? 'Theft reported' : 'Crime reported');
        npc.witness = false; npc.witnessMarker?.removeFromParent(); npc.witnessMarker = null;
        game.wanted.witnesses = game.wanted.witnesses.filter((w) => w.id !== npc.id);
      }
    } else if (!npc.important && npc.faction === 'law' && game.wanted.level === 0 && game.wanted.investigate?.timer > 0) {
      const target = game.wanted.investigate; const d = Math.hypot(target.x - npc.x, target.z - npc.z);
      if (d > 5) { npc.heading = Math.atan2(target.x - npc.x, target.z - npc.z); movingSpeed = 3.25; tryMove(npc, Math.sin(npc.heading) * movingSpeed * dt, Math.cos(npc.heading) * movingSpeed * dt, npc.radius); }
      else { npc.heading = dampAngle(npc.heading, game.time * .7, 1.2, dt); }
    } else if (npc.faction === 'law' && game.wanted.level > 0) {
      const visible = game.wanted.seen;
      const searchTarget = game.wanted.lastKnown || game.wanted.investigate;
      const target = visible ? game.player : searchTarget;
      const dToPlayer = distance2D(npc, game.player);
      if (target) {
        const searchAngle = (npc.routeIndex || 0) * 1.83;
        const targetX = target.x + (visible ? 0 : Math.sin(searchAngle) * 7);
        const targetZ = target.z + (visible ? 0 : Math.cos(searchAngle) * 7);
        const dToTarget = Math.hypot(targetX - npc.x, targetZ - npc.z);
        npc.heading = Math.atan2(targetX - npc.x, targetZ - npc.z);
        aiming = visible && dToPlayer < 48;
        if (dToTarget > (visible ? 15 : 4) && dToTarget < 145) {
          movingSpeed = game.wanted.level >= 3 ? 4.5 : 3.8;
          tryMove(npc, Math.sin(npc.heading) * movingSpeed * dt, Math.cos(npc.heading) * movingSpeed * dt, npc.radius);
        } else if (!visible && dToTarget <= 4) {
          npc.heading = dampAngle(npc.heading, game.time * .55 + searchAngle, 1.1, dt);
        }
      }
      const canOpenFire = visible && (game.wanted.level >= 2 || game.wanted.challenge <= 0);
      if (canOpenFire && dToPlayer < 55 && !lineBlocked3D(npc.x, npc.z, game.player.x, game.player.z) && npc.fireCooldown <= 0) {
        fireHostile(npc, 12); npc.fireCooldown = rand(1, 1.45);
      }
    } else if (!npc.important) {
      npc.stateTimer -= dt;
      if (npc.panic > 0) {
        npc.panic -= dt; npc.heading = Math.atan2(npc.x - game.player.x, npc.z - game.player.z); movingSpeed = 4.6;
        tryMove(npc, Math.sin(npc.heading) * movingSpeed * dt, Math.cos(npc.heading) * movingSpeed * dt, npc.radius);
      } else if (npc.route?.length) {
        npc.routePause -= dt;
        if (npc.routePause <= 0) {
          const target = npc.route[npc.routeIndex % npc.route.length];
          const dx = target[0] - npc.x, dz = target[1] - npc.z, distance = Math.hypot(dx, dz);
          if (distance < 1.6) {
            npc.routeIndex = (npc.routeIndex + 1) % npc.route.length; npc.routePause = rand(.35, 2.1); npc.state = 'idle';
          } else {
            npc.heading = Math.atan2(dx, dz); movingSpeed = npc.speed * (npc.role === 'traveler' ? 1.15 : 1);
            const blocked = tryMove(npc, Math.sin(npc.heading) * movingSpeed * dt, Math.cos(npc.heading) * movingSpeed * dt, npc.radius);
            if (blocked) { npc.routeIndex = (npc.routeIndex + 1) % npc.route.length; npc.routePause = rand(.3, .8); }
          }
        }
      } else {
        if (npc.stateTimer <= 0) { npc.stateTimer = rand(2.5, 7); npc.state = Math.random() < .38 ? 'idle' : 'wander'; npc.wanderAngle += rand(-1.2, 1.2); }
        if (npc.state === 'wander') {
          if (Math.hypot(npc.x - npc.homeX, npc.z - npc.homeZ) > 38) npc.wanderAngle = Math.atan2(npc.homeX - npc.x, npc.homeZ - npc.z);
          movingSpeed = npc.speed; const blocked = tryMove(npc, Math.sin(npc.wanderAngle) * movingSpeed * dt, Math.cos(npc.wanderAngle) * movingSpeed * dt, npc.radius);
          if (blocked) npc.wanderAngle += rand(.8, 2); npc.heading = npc.wanderAngle;
        }
      }
    }
    if (npc.important && npc.marker) npc.marker.visible = !game.mission && Boolean(availableMissionFor(npc.baseId));
    updateNPC3D(npc.mesh, { speed: movingSpeed / 5.2, moving: movingSpeed > .05, heading: npc.heading, aiming, panicked: npc.panic > 0 || npc.witness }, dt);
  }
}

function updateEnemies(dt) {
  const player = game.player;
  for (const enemy of game.enemies) {
    if (enemy.dead) {
      enemy.death -= dt; enemy.mesh.rotation.y += dt * 2.4; enemy.mesh.scale.multiplyScalar(Math.pow(.045, dt)); enemy.mesh.position.y += dt * .5;
      if (enemy.death <= 0) removeEntity(enemy);
      continue;
    }
    enemy.hurt = Math.max(0, enemy.hurt - dt); enemy.fireCooldown -= dt; enemy.attackCooldown -= dt;
    const d = distance2D(enemy, player);
    const lawSearching = enemy.faction === 'law' && game.wanted.level > 0 && !game.wanted.seen;
    const lawSearchTarget = lawSearching ? (game.wanted.lastKnown || game.wanted.investigate) : null;
    const target = lawSearchTarget || player;
    const targetDistance = Math.hypot(target.x - enemy.x, target.z - enemy.z);
    const engaged = enemy.missionTag || (enemy.faction === 'law' ? game.wanted.level > 0 && (!lawSearching || Boolean(lawSearchTarget)) : d < 82) || enemy.kind === 'boss';
    let movingSpeed = 0, attacking = false, aiming = false;
    if (!engaged) {
      enemy.stateTimer -= dt;
      if (enemy.stateTimer <= 0) { enemy.stateTimer = rand(2, 5); enemy.patrolAngle += rand(-1.2, 1.2); }
      movingSpeed = enemy.speed * .22; tryMove(enemy, Math.sin(enemy.patrolAngle) * movingSpeed * dt, Math.cos(enemy.patrolAngle) * movingSpeed * dt, enemy.radius); enemy.heading = enemy.patrolAngle;
    } else {
      enemy.heading = Math.atan2(target.x - enemy.x, target.z - enemy.z);
      const ranged = enemy.faction === 'law' || enemy.faction === 'outlaw' || enemy.kind === 'boss';
      const desired = ranged ? (enemy.kind === 'boss' ? 12 : 18) : 2.2;
      if (targetDistance > desired) {
        movingSpeed = enemy.speed;
        const weave = enemy.faction === 'vampire' ? Math.sin(game.time * 3 + enemy.x) * .28 : 0;
        const blocked = tryMove(enemy, Math.sin(enemy.heading + weave) * movingSpeed * dt, Math.cos(enemy.heading + weave) * movingSpeed * dt, enemy.radius);
        if (blocked) enemy.heading += rand(.55, 1.2);
      }
      if (!ranged && d < player.radius + enemy.radius + 1.2 && enemy.attackCooldown <= 0) {
        attacking = true; hurtPlayer(enemy.kind === 'boss' ? 24 : 15, enemy); enemy.attackCooldown = enemy.kind === 'boss' ? .72 : 1.05;
      }
      const canAttackPlayer = enemy.faction !== 'law' || (game.wanted.seen && (game.wanted.level >= 2 || game.wanted.challenge <= 0));
      const clearShot = d < 62 && !lineBlocked3D(enemy.x, enemy.z, player.x, player.z);
      if (ranged && canAttackPlayer && clearShot) {
        aiming = true;
        if (enemy.fireCooldown <= 0) { fireHostile(enemy, enemy.kind === 'boss' ? 18 : 12); enemy.fireCooldown = enemy.kind === 'boss' ? .52 : rand(.95, 1.5); }
      }
      if (enemy.kind === 'boss' && enemy.health < enemy.maxHealth * .5 && enemy.bossPhase === 1) {
        enemy.bossPhase = 2; enemy.speed = 8; showToast('SILAS VALE · SHADOW FORM', 3); addImpact(enemy.mesh.position.clone().add(new THREE.Vector3(0,1.3,0)), 0xd82a62, 46);
      }
    }
    if (enemy.faction === 'vampire') updateVampire3D(enemy.mesh, { speed: movingSpeed / Math.max(1, enemy.speed), moving: movingSpeed > .05, heading: enemy.heading, attacking }, dt);
    else if (enemy.mounted) {
      updateHorse3D(enemy.mesh, { speed: movingSpeed / Math.max(1, enemy.speed), moving: movingSpeed > .05, heading: enemy.heading, alert: true }, dt);
      updateNPC3D(enemy.riderMesh, { speed: 0, moving: false, aiming, panicked: false }, dt);
      const riderParts = enemy.riderMesh?.userData?.parts;
      if (riderParts?.legs) for (const leg of riderParts.legs) { leg.rotation.x = -1.08; leg.rotation.z *= .85; }
    } else updateNPC3D(enemy.mesh, { speed: movingSpeed / Math.max(1, enemy.speed), moving: movingSpeed > .05, heading: enemy.heading, aiming, panicked: false }, dt);
  }
  game.enemies = game.enemies.filter((enemy) => !enemy.dead || enemy.death > 0);
}

function spawnIsHidden(x, z) {
  tempV2.set(x, groundHeightAt(x, z) + 1.5, z).project(camera);
  const onScreen = tempV2.z > -1 && tempV2.z < 1 && Math.abs(tempV2.x) < 1.12 && Math.abs(tempV2.y) < 1.12;
  return !onScreen && distance2D({ x, z }, game.player) > 68;
}

function spawnLawResponse() {
  const count = game.enemies.filter((e) => e.faction === 'law' && !e.dead).length;
  if (count >= Math.min(8, game.wanted.level + 2)) return;
  const p = game.player;
  for (let attempt = 0; attempt < 22; attempt++) {
    const angle = rand(0, TAU), distance = rand(68, 100), x = p.x + Math.cos(angle) * distance, z = p.z + Math.sin(angle) * distance;
    const mounted = game.wanted.level >= 3 && (count === 0 || Math.random() < .48);
    if (!isBlocked3D(x, z, mounted ? 1.05 : .7) && spawnIsHidden(x, z)) {
      game.enemies.push(createEnemy(mounted ? 'mounted-deputy' : 'deputy', x, z)); return;
    }
  }
}

function lawCanSee(officer, player, range = 76) {
  const d = distance2D(officer, player);
  if (d > range || lineBlocked3D(officer.x, officer.z, player.x, player.z)) return false;
  if (d < 15) return true;
  const toward = Math.atan2(player.x - officer.x, player.z - officer.z);
  const delta = Math.abs(((toward - officer.heading + Math.PI) % TAU + TAU) % TAU - Math.PI);
  return delta < 1.28;
}

function spawnLawRoadblock() {
  if (game.wanted.roadblockSpawned || game.wanted.level < 4) return;
  const p = game.player;
  const nodes = [[-260, 0], [270, 0], [42, 250], [325, 55], [-310, 300], [350, -230]];
  const node = nodes.filter(([x, z]) => {
    const d = Math.hypot(x - p.x, z - p.z); return d > 72 && d < 260 && !isBlocked3D(x, z, 2) && spawnIsHidden(x, z);
  }).sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))[0];
  if (!node) return;
  const [x, z] = node, headingToJane = Math.atan2(p.x - x, p.z - z);
  const wagon = createWagon(x, z, uid('law-roadblock'), { color: '#31434a', horseColor: '#3e302b' });
  wagon.heading = headingToJane + Math.PI / 2; wagon.mesh.rotation.y = wagon.heading; wagon.lawRoadblock = true; wagon.stolen = true; game.wagons.push(wagon);
  const sideX = Math.cos(headingToJane) * 4.2, sideZ = -Math.sin(headingToJane) * 4.2;
  game.enemies.push(createEnemy('deputy', x + sideX, z + sideZ)); game.enemies.push(createEnemy('deputy', x - sideX, z - sideZ));
  game.wanted.roadblockSpawned = true;
}

function updateWanted(dt) {
  const p = game.player;
  game.wanted.warningCooldown = Math.max(0, game.wanted.warningCooldown - dt);
  game.wanted.challenge = Math.max(0, game.wanted.challenge - dt);
  if (game.wanted.investigate) {
    game.wanted.investigate.timer -= dt;
    if (game.wanted.investigate.timer <= 0) game.wanted.investigate = null;
  }
  const law = [...game.npcs.filter((n) => n.faction === 'law' && n.health > 0), ...game.enemies.filter((e) => e.faction === 'law' && !e.dead)];
  game.wanted.seen = game.wanted.level > 0 && law.some((officer) => lawCanSee(officer, p, officer.mounted ? 92 : 76));
  if (game.wanted.level <= 0) return;
  game.wanted.spawnTimer -= dt;
  if (game.wanted.spawnTimer <= 0) { spawnLawResponse(); game.wanted.spawnTimer = clamp(6 - game.wanted.level * .65, 2.3, 5.5); }
  spawnLawRoadblock();
  if (game.wanted.seen) {
    game.wanted.lastKnown = { x: p.x, z: p.z };
    game.wanted.search = 10 + game.wanted.level * 2;
    if (game.wanted.level === 1 && !game.wanted.challenged && game.wanted.challenge <= 0 && game.wanted.warningCooldown <= 0 && p.noise < .25) {
      game.wanted.challenge = 3.5; game.wanted.warningCooldown = 10; game.wanted.challenged = true;
      showToast('SHERIFF · HOLSTER YOUR WEAPON OR SURRENDER', 3.4);
    }
  }
  else {
    game.wanted.search -= dt;
    const escapedLastKnown = !game.wanted.lastKnown || distance2D(p, game.wanted.lastKnown) > 28;
    if (game.wanted.search <= 0 && escapedLastKnown) {
      game.wanted.heat = Math.max(0, game.wanted.heat - dt * (5 + game.wanted.level));
      const level = Math.ceil(game.wanted.heat / 20);
      if (level < game.wanted.level) {
        game.wanted.level = level; game.wanted.search = level ? 6 : 0;
        if (!level) clearWanted(); else showToast(`Bounty cooling · ${level} Spur${level > 1 ? 's' : ''}`);
      }
    }
  }
}

function spawnAmbientThreat() {
  if (!isNight() || game.enemies.filter((e) => e.faction === 'vampire' && !e.missionTag && !e.dead).length >= 7) return;
  const p = game.player;
  const danger = [loc('cemetery'), loc('manor'), loc('mine'), loc('southDesert')].sort((a, b) => distance2D(p, a) - distance2D(p, b))[0];
  const close = distance2D(p, danger) < 105, center = close ? danger : p;
  for (let attempt = 0; attempt < 14; attempt++) {
    const angle = rand(0, TAU), distance = close ? rand(38, 72) : rand(65, 95);
    const x = center.x + Math.cos(angle) * distance, z = center.z + Math.sin(angle) * distance;
    if (!isBlocked3D(x, z, .7) && distance2D({ x, z }, p) > 45) { game.enemies.push(createEnemy('vampire', x, z)); return; }
  }
}

function updateAmbient(dt) {
  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) { spawnAmbientThreat(); game.spawnTimer = rand(4, 7); }
  if (!isNight()) {
    for (const enemy of game.enemies.filter((e) => !e.missionTag && e.faction === 'vampire' && distance2D(e, game.player) > 32)) { enemy.dead = true; enemy.death = .5; }
  }
}

function updateTrain(dt) {
  if (!game.train?.active) return;
  game.train.x += game.train.speed * dt;
  if (game.train.x > 875) game.train.x = 270;
  game.train.group.position.set(game.train.x, groundHeightAt(game.train.x, game.train.z) + .25, game.train.z);
}

function updateMissionObjects(dt) {
  for (const object of game.missionObjects) if (object.active) {
    object.phase += dt; object.mesh.rotation.y += dt * (object.type === 'altar' ? .2 : .8);
    if (object.mesh.userData.symbol) object.mesh.userData.symbol.position.y = 1.05 + Math.sin(object.phase * 3) * .16;
    if (object.mesh.userData.heart) object.mesh.userData.heart.scale.setScalar(1 + Math.sin(object.phase * 4) * .13);
  }
  const marker = activeMarker();
  if (marker) {
    missionMarker.group.visible = true; missionMarker.group.position.set(marker.x, groundHeightAt(marker.x, marker.z) + .04, marker.z);
    missionMarker.ring.rotation.z += dt * .7; const pulse = 1 + Math.sin(game.time * 3.2) * .12; missionMarker.ring.scale.setScalar(pulse); missionMarker.light.intensity = 1.4 + Math.sin(game.time * 4) * .4;
  } else missionMarker.group.visible = false;
}

function updateCamera(dt) {
  const p = game.player, mounted = Boolean(p.mounted), aiming = p.aiming;
  const targetHeight = mounted ? (p.mounted.type === 'horse' ? 2.65 : 2.8) : 1.48;
  tempV.set(p.x, groundHeightAt(p.x, p.z) + targetHeight, p.z);
  game.camera.target.lerp(tempV, 1 - Math.exp(-16 * dt));
  const desiredDistance = aiming ? 4.7 : mounted ? 9.2 : 7.1;
  game.camera.distance = damp(game.camera.distance, desiredDistance, 5, dt);
  const desiredFov = aiming ? 50 : mounted && p.speed > 12 ? 70 : p.speed > 7 ? 66 : 60;
  camera.fov = damp(camera.fov, desiredFov, 6, dt); camera.updateProjectionMatrix();

  const rightX = Math.cos(game.camera.yaw), rightZ = -Math.sin(game.camera.yaw);
  let distance = game.camera.distance, desired = new THREE.Vector3();
  for (; distance >= 2.2; distance -= .5) {
    const horizontal = Math.cos(game.camera.pitch) * distance;
    desired.set(
      game.camera.target.x + Math.sin(game.camera.yaw) * horizontal + (aiming ? rightX * .85 : 0),
      game.camera.target.y + Math.sin(game.camera.pitch) * distance + .35,
      game.camera.target.z + Math.cos(game.camera.yaw) * horizontal + (aiming ? rightZ * .85 : 0)
    );
    if (!lineBlocked3D(game.camera.target.x, game.camera.target.z, desired.x, desired.z) && !isBlocked3D(desired.x, desired.z, .25)) break;
  }
  const boom = desired.clone().sub(game.camera.target);
  const boomLength = boom.length();
  if (boomLength > 1.4) {
    game.camera.occlusionTimer -= dt;
    if (game.camera.occlusionTimer <= 0) {
      raycaster.set(game.camera.target, boom.clone().normalize()); raycaster.near = .3; raycaster.far = boomLength;
      const obstruction = raycaster.intersectObject(worldVisual.group, true).find((hit) => hit.distance > .48 && hit.distance < boomLength - .12);
      game.camera.occlusionDistance = obstruction ? Math.max(.52, obstruction.distance - .4) : null;
      game.camera.occlusionTimer = .05;
    }
    if (game.camera.occlusionDistance && game.camera.occlusionDistance < boomLength) {
      desired.copy(game.camera.target).add(boom.normalize().multiplyScalar(game.camera.occlusionDistance));
    }
  }
  game.camera.position.lerp(desired, 1 - Math.exp(-11 * dt));
  const shake = reducedMotion.matches || save.reducedMotion ? 0 : game.camera.shake;
  camera.position.copy(game.camera.position);
  if (shake > .001) camera.position.add(new THREE.Vector3(rand(-shake, shake), rand(-shake, shake), rand(-shake, shake)));
  game.camera.shake = Math.max(0, game.camera.shake - dt * 1.8);
  game.recoil = Math.max(0, game.recoil - dt * 4.8);
  const lookTarget = game.camera.target.clone(); lookTarget.y += game.recoil;
  camera.lookAt(lookTarget);
}

function updateTimeAndDistrict(dt) {
  game.worldTime = (game.worldTime + dt / 600) % 1;
  worldVisual.update(game.worldTime, dt); dustField.rotation.y += dt * .0015;
  updateTombstoneBackdrop3D(tombstoneBackdrop, game.worldTime);
  const minutes = Math.floor(game.worldTime * 1440), hour = Math.floor(minutes / 60), minute = minutes % 60;
  const suffix = hour >= 12 ? 'PM' : 'AM', period = isNight() ? 'NIGHT' : game.worldTime > .65 ? 'SUNSET' : game.worldTime < .28 ? 'DAWN' : 'DAY';
  ui.time.textContent = `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${suffix} · ${period}`;
  const district = districtAt3D(game.player.x, game.player.z);
  if (district.name !== game.lastDistrict) { game.lastDistrict = district.name; ui.location.textContent = district.name.toUpperCase(); if (game.mode === 'playing') showToast(district.name, 1.8); }
}

function updateHud(force = false) {
  const p = game.player; if (!p) return;
  ui.health.style.width = `${p.health}%`; ui.stamina.style.width = `${p.stamina}%`; ui.deadeye.style.width = `${p.deadeye}%`;
  showElement(ui.horseMeter, Boolean(p.mounted?.type === 'horse')); ui.horse.style.width = `${p.mounted?.stamina ?? 100}%`;
  ui.ammo.textContent = `${p.clip[p.weapon]} / ${p.reserve[p.weapon]}`;
  const label = ui.ammo.closest('.weapon-panel')?.querySelector('.micro-label'); if (label) label.textContent = WEAPONS[p.weapon].name;
  ui.cash.textContent = money(game.money);
  updateObjectiveDistance();
  [...ui.wanted.children].forEach((spur, index) => spur.classList.toggle('active', index < game.wanted.level));
  ui.wanted.setAttribute('aria-label', game.wanted.level ? `${game.wanted.level} active Bounty Spurs` : 'No active bounty');
  ui.audio.textContent = audio.muted ? 'SOUND · OFF' : 'SOUND · ON'; ui.audio.setAttribute('aria-pressed', String(audio.muted));
}

function mapPoint(x, z, width, height, pad = 12) {
  return {
    x: pad + (x - WORLD3D.minX) / WORLD3D.width * (width - pad * 2),
    y: pad + (z - WORLD3D.minZ) / WORLD3D.depth * (height - pad * 2)
  };
}

function drawMap(context, width, height, full = false) {
  const pad = full ? 36 : 6;
  context.clearRect(0, 0, width, height);
  const gradient = context.createLinearGradient(0, 0, width, height); gradient.addColorStop(0, '#c79b61'); gradient.addColorStop(1, '#79513d');
  context.fillStyle = gradient; context.fillRect(0, 0, width, height);
  for (const district of DISTRICTS3D) {
    const a = mapPoint(district.x, district.z, width, height, pad), b = mapPoint(district.x + district.w, district.z + district.d, width, height, pad);
    context.fillStyle = district.id === 'dustfall' ? 'rgba(210,161,92,.48)' : district.id === 'hollow' || district.id === 'blackthorn' ? 'rgba(52,49,69,.52)' : 'rgba(117,69,46,.3)';
    context.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  context.strokeStyle = 'rgba(244,213,151,.65)'; context.lineWidth = full ? 9 : 3; context.lineCap = 'round';
  const roadPairs = [['ranch','town'],['town','chapel'],['town','canyon'],['canyon','mine'],['town','depot'],['depot','railYard'],['chapel','manor'],['ranch','southDesert']];
  for (const [from,to] of roadPairs) { const a = mapPoint(loc(from).x,loc(from).z,width,height,pad), b = mapPoint(loc(to).x,loc(to).z,width,height,pad); context.beginPath(); context.moveTo(a.x,a.y); context.lineTo(b.x,b.y); context.stroke(); }
  if (full) {
    context.font = '800 17px system-ui'; context.textAlign = 'center'; context.textBaseline = 'bottom'; context.fillStyle = '#2d1c1a';
    for (const key of ['ranch','town','chapel','cemetery','canyon','mine','depot','railYard','manor']) { const place=loc(key), p=mapPoint(place.x,place.z,width,height,pad); context.fillText(place.name.toUpperCase(),p.x,p.y-9); context.fillStyle='#3b2620'; context.beginPath(); context.arc(p.x,p.y,5,0,TAU); context.fill(); }
  }
  const marker = activeMarker(); if (marker) { const p = mapPoint(marker.x, marker.z, width, height, pad); context.fillStyle='#d52f49'; context.beginPath(); context.arc(p.x,p.y,full?10:5,0,TAU); context.fill(); }
  for (const witness of game.npcs.filter((npc) => npc.witness)) { const p=mapPoint(witness.x,witness.z,width,height,pad); context.fillStyle='#ff445a'; context.fillRect(p.x-3,p.y-3,6,6); }
  const playerPoint = mapPoint(game.player.x, game.player.z, width, height, pad);
  context.save(); context.translate(playerPoint.x, playerPoint.y); context.rotate(-game.player.heading); context.fillStyle='#59d2c1'; context.strokeStyle='#10282b'; context.lineWidth=2; context.beginPath(); context.moveTo(0,-(full?14:8)); context.lineTo(full?10:6,full?10:6); context.lineTo(0,full?6:3); context.lineTo(-(full?10:6),full?10:6); context.closePath(); context.fill(); context.stroke(); context.restore();
  context.strokeStyle='rgba(40,24,23,.75)'; context.lineWidth=full?6:3; context.strokeRect(2,2,width-4,height-4);
}

function renderMiniMap() { drawMap(miniCtx, ui.miniMap.width, ui.miniMap.height, false); }

function renderFullMap() {
  const rect = ui.worldMap.getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, 1.6);
  const width = Math.max(700, Math.round(rect.width * ratio)), height = Math.max(440, Math.round(rect.height * ratio));
  if (ui.worldMap.width !== width || ui.worldMap.height !== height) { ui.worldMap.width = width; ui.worldMap.height = height; }
  drawMap(mapCtx, width, height, true);
}

function updateInteractionPrompt() {
  game.interactTarget = nearestInteractable();
  if (game.interactTarget) {
    ui.prompt.innerHTML = `<kbd>${coarsePointer.matches ? 'USE' : 'E'}</kbd><span>${game.interactTarget.label}</span>`;
    showElement(ui.prompt, true); ui.touchInteract.textContent = game.interactTarget.kind === 'dismount' ? 'EXIT' : 'USE';
  } else showElement(ui.prompt, false);
}

function update(dt) {
  game.time += dt;
  if (game.mode === 'title') {
    game.camera.yaw += dt * .055; game.player.heading = game.camera.yaw + Math.PI;
    updateJane3D(game.player.mesh, { speed: 0, moving: false, heading: game.player.heading }, dt);
    updateCamera(dt); worldVisual.update(game.worldTime, dt); input.pressed.clear(); return;
  }
  if (game.mode !== 'playing') { updateEffects(dt); input.pressed.clear(); return; }
  game.autosaveTimer += dt;
  updatePlayer(dt);
  const slow = input.keys.has('KeyQ') && game.player.deadeye > 0 ? .34 : 1;
  updateIdleVehicles(dt * slow); updateNPCs(dt * slow); updateEnemies(dt * slow); updateWanted(dt); updateAmbient(dt); updateTrain(dt * slow);
  updateAmbientLife3D(ambientLife, dt * slow, { playerPosition: game.player.mesh.position, wantedLevel: game.wanted.level, windStrength: 1.05 });
  updateFrontierFX3D(frontierFX, dt * slow, {
    playerPosition: game.player.mesh.position, playerSpeed: game.player.speed, mounted: Boolean(game.player.mounted),
    vehicleType: game.player.mounted?.type, districtId: districtAt3D(game.player.x, game.player.z).id,
    windStrength: 1.05, worldTime: game.worldTime
  });
  updateMissionObjects(dt); updateEffects(dt); checkMissionProgress(); updateCamera(dt); updateTimeAndDistrict(dt);
  updateInteractionPrompt(); updateHud();
  game.hudTimer -= dt; if (game.hudTimer <= 0) { renderMiniMap(); game.hudTimer = .12; }
  if (game.toastTimer > 0) { game.toastTimer -= dt; if (game.toastTimer <= 0) showElement(ui.toast, false); }
  if (game.autosaveTimer > 14 && !game.mission && game.wanted.level === 0) { game.autosaveTimer = 0; persist(); }
  input.pressed.clear();
}

function render() { renderer.render(scene, camera); }

let lastFrame = performance.now(), accumulator = 0;
function frame(now) {
  const elapsed = Math.min(.1, (now - lastFrame) / 1000 || 0); lastFrame = now; accumulator += elapsed;
  let guard = 0; while (accumulator >= STEP && guard++ < 6) { update(STEP); accumulator -= STEP; }
  render(); requestAnimationFrame(frame);
}

function resize() {
  const width = Math.max(320, innerWidth), height = Math.max(320, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarsePointer.matches ? 1.25 : 1.6)); renderer.setSize(width, height, false);
  camera.aspect = width / height; camera.updateProjectionMatrix();
}

function pauseGame() { if (game.mode === 'playing') setMode('paused'); }
function requestGamePointerLock() {
  try {
    const request = canvas.requestPointerLock?.();
    request?.catch?.(() => { /* Some embedded browsers intentionally deny pointer lock. */ });
  } catch { /* Keyboard and touch camera controls remain available. */ }
}
function resumeGame() {
  if (!['paused','map','help'].includes(game.mode)) return;
  setMode('playing'); lastFrame = performance.now(); accumulator = 0;
  if (!coarsePointer.matches) requestGamePointerLock();
}
function openHelp(returnMode) { game.helpReturn = returnMode; setMode('help'); }
function closeHelp() { setMode(game.helpReturn === 'title' ? 'title' : game.helpReturn === 'paused' ? 'paused' : 'playing'); }
function openMap() { if (game.mode === 'playing') { setMode('map'); requestAnimationFrame(renderFullMap); } }
function closeMap() { if (game.mode === 'map') resumeGame(); }
function returnToTitle() { persist(); setMode('title'); showElement(ui.continue, save.started); setupAttractScene(); }

function keyDown(event) {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab'].includes(event.code)) event.preventDefault();
  audio.unlock(); if (!input.keys.has(event.code)) input.pressed.add(event.code); input.keys.add(event.code);
  if (game.mode === 'dialogue' && ['KeyE','Enter','Space'].includes(event.code)) { event.preventDefault(); ui.dialogueChoices.querySelector('button')?.click(); return; }
  if (event.code === 'Escape') {
    if (game.mode === 'playing') pauseGame(); else if (game.mode === 'paused' || game.mode === 'map') resumeGame(); else if (game.mode === 'help') closeHelp(); return;
  }
  if (event.code === 'KeyP' && game.mode === 'playing') pauseGame();
  if (event.code === 'KeyM' && game.mode === 'playing') openMap(); else if (event.code === 'KeyM' && game.mode === 'map') closeMap();
  if (event.code === 'KeyF' && game.mode === 'playing') fireWeapon();
}
function keyUp(event) { input.keys.delete(event.code); }

function mouseMove(event) {
  if (document.pointerLockElement !== canvas || game.mode !== 'playing') return;
  game.camera.yaw -= event.movementX * .00245; game.camera.pitch = clamp(game.camera.pitch - event.movementY * .0019, -.08, .72); game.camera.lookHold = 1.8;
}
function mouseDown(event) {
  if (game.mode !== 'playing') return; audio.unlock();
  if (event.button === 0) {
    if (!coarsePointer.matches && document.pointerLockElement !== canvas) { requestGamePointerLock(); showToast('Camera captured · ESC to pause', 1.6); return; }
    input.mouseDown = true; fireWeapon();
  }
  if (event.button === 2) input.aim = true;
}
function mouseUp(event) { if (event.button === 0) input.mouseDown = false; if (event.button === 2) input.aim = false; }

function updateStick(event) {
  const rect = ui.joystickBase.getBoundingClientRect();
  const x = event.clientX - (rect.left + rect.width / 2), y = event.clientY - (rect.top + rect.height / 2), max = rect.width * .34;
  const magnitude = Math.hypot(x, y) || 1, scale = Math.min(1, max / magnitude), knobX = x * scale, knobY = y * scale;
  input.stick.x = clamp(x / max, -1, 1); input.stick.y = clamp(y / max, -1, 1);
  ui.joystickKnob.style.transform = `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`;
}
function resetStick() { input.stick = { x: 0, y: 0, id: null }; ui.joystickKnob.style.transform = 'translate(-50%, -50%)'; }

function touchLookStart(event) {
  if (event.pointerType !== 'touch' || game.mode !== 'playing' || event.clientX < innerWidth * .32) return;
  input.lookTouch = { id: event.pointerId, x: event.clientX, y: event.clientY }; canvas.setPointerCapture?.(event.pointerId);
}
function touchLookMove(event) {
  if (event.pointerId !== input.lookTouch.id) return;
  const dx = event.clientX - input.lookTouch.x, dy = event.clientY - input.lookTouch.y;
  game.camera.yaw -= dx * .0065; game.camera.pitch = clamp(game.camera.pitch - dy * .0048, -.08, .72); game.camera.lookHold = 1.8;
  input.lookTouch.x = event.clientX; input.lookTouch.y = event.clientY;
}
function touchLookEnd(event) { if (event.pointerId === input.lookTouch.id) input.lookTouch = { id: null, x: 0, y: 0 }; }

ui.joystickBase.addEventListener('pointerdown', (event) => { event.preventDefault(); audio.unlock(); input.stick.id = event.pointerId; ui.joystickBase.setPointerCapture(event.pointerId); updateStick(event); });
ui.joystickBase.addEventListener('pointermove', (event) => { if (event.pointerId === input.stick.id) updateStick(event); });
ui.joystickBase.addEventListener('pointerup', (event) => { if (event.pointerId === input.stick.id) resetStick(); });
ui.joystickBase.addEventListener('pointercancel', resetStick);
ui.touchFire.addEventListener('pointerdown', (event) => { event.preventDefault(); audio.unlock(); input.touchFire = true; fireWeapon(); });
for (const type of ['pointerup','pointercancel','pointerleave']) ui.touchFire.addEventListener(type, () => { input.touchFire = false; });
ui.touchInteract.addEventListener('click', handleInteraction); ui.touchDodge.addEventListener('click', () => input.pressed.add('Space'));
ui.touchReload.addEventListener('click', startReload); ui.touchWeapon.addEventListener('click', cycleWeapon);
ui.touchMap?.addEventListener('click', openMap); ui.touchPause?.addEventListener('click', pauseGame);

ui.start.addEventListener('click', () => { initRun(true); showToast(coarsePointer.matches ? 'Your mare waits by the ranch gate · use the stick and USE to mount' : 'Your mare waits by the ranch gate · WASD to move · E to mount', 5); });
ui.continue.addEventListener('click', () => { initRun(false); showToast(coarsePointer.matches ? 'Drag the world to look around' : 'Click the world to capture the camera', 3); });
ui.titleHelp.addEventListener('click', () => openHelp('title')); ui.resume.addEventListener('click', resumeGame);
ui.helpBtn.addEventListener('click', () => openHelp('paused')); ui.closeHelp.addEventListener('click', closeHelp);
ui.restartMission.addEventListener('click', restartMission); ui.returnTitle.addEventListener('click', returnToTitle);
ui.closeMap.addEventListener('click', closeMap); ui.resultBtn.addEventListener('click', () => { const action = game.resultAction; game.resultAction = null; action?.(); });
ui.audio.addEventListener('click', () => { audio.unlock(); audio.toggle(); });

canvas.addEventListener('mousedown', mouseDown); window.addEventListener('mouseup', mouseUp); window.addEventListener('mousemove', mouseMove);
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
canvas.addEventListener('wheel', (event) => { if (game.mode === 'playing') { event.preventDefault(); cycleWeapon(); } }, { passive: false });
canvas.addEventListener('pointerdown', touchLookStart); canvas.addEventListener('pointermove', touchLookMove); canvas.addEventListener('pointerup', touchLookEnd); canvas.addEventListener('pointercancel', touchLookEnd);
document.addEventListener('pointerlockchange', () => {
  const wasLocked = input.pointerLocked; input.pointerLocked = document.pointerLockElement === canvas;
  if (wasLocked && !input.pointerLocked && game.mode === 'playing') pauseGame();
});
window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp); window.addEventListener('resize', resize);
window.addEventListener('blur', () => { input.keys.clear(); input.pressed.clear(); input.mouseDown = false; input.aim = false; input.touchFire = false; resetStick(); if (game.mode === 'playing') pauseGame(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game.mode === 'playing') pauseGame(); });
window.addEventListener('beforeunload', persist);

resize(); setupAttractScene(); setMode('title'); showElement(ui.continue, save.started); updateMissionHUD(); updateHud(true);
worldVisual.update(game.worldTime, 0); updateTombstoneBackdrop3D(tombstoneBackdrop, game.worldTime);
requestAnimationFrame(frame);










