import * as THREE from '../vendor/three.module.js';

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const damp = (from, to, rate, dt) => THREE.MathUtils.lerp(from, to, 1 - Math.exp(-rate * dt));

function material(color, options = {}) {
  const MaterialType = options.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const params = {
    color,
    roughness: options.roughness ?? 0.72,
    metalness: options.metalness ?? 0.02,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    side: options.side ?? THREE.FrontSide,
    transparent: Boolean(options.transparent),
    opacity: options.opacity ?? 1,
  };
  if (options.physical) {
    params.clearcoat = options.clearcoat ?? 0;
    params.clearcoatRoughness = options.clearcoatRoughness ?? 0.45;
  }
  return new MaterialType(params);
}

function mesh(geometry, mat, options = {}) {
  const item = new THREE.Mesh(geometry, mat);
  item.position.set(options.x ?? 0, options.y ?? 0, options.z ?? 0);
  item.rotation.set(options.rx ?? 0, options.ry ?? 0, options.rz ?? 0);
  if (options.scale) item.scale.set(...options.scale);
  item.castShadow = options.castShadow ?? true;
  item.receiveShadow = options.receiveShadow ?? true;
  if (options.name) item.name = options.name;
  return item;
}

function add(parent, geometry, mat, options = {}) {
  const item = mesh(geometry, mat, options);
  parent.add(item);
  return item;
}

function capsule(radius, length, segments = 10) {
  return new THREE.CapsuleGeometry(radius, length, 6, segments);
}

function taperedCylinder(top, bottom, height, segments = 12) {
  return new THREE.CylinderGeometry(top, bottom, height, segments, 1, false);
}

function setActorShadows(root) {
  root.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
  });
}

function makeLeg({ skin, denim, boot, side = 1, shorts = true }) {
  const pivot = new THREE.Group();
  pivot.name = side > 0 ? 'rightLegPivot' : 'leftLegPivot';
  if (shorts) {
    add(pivot, taperedCylinder(.17, .145, .24, 14), denim, { y: -.11, rz: side * -.025, name: 'shortsCuff' });
    add(pivot, capsule(.112, .25, 12), skin, { y: -.35, scale: [1, 1.03, .96], name: 'thigh' });
  } else {
    add(pivot, taperedCylinder(.15, .118, .44, 14), denim, { y: -.24, rz: side * .012, name: 'upperTrouser' });
  }

  // A real knee joint keeps walking and the mounted pose from reading as a rigid toy.
  const knee = new THREE.Group();
  knee.name = 'knee';
  knee.position.y = -.5;
  pivot.add(knee);
  add(knee, new THREE.SphereGeometry(.105, 12, 9), shorts ? skin : denim, { y: .015, scale: [1, .86, .94], name: 'kneeCap' });
  add(knee, taperedCylinder(.105, .09, .25, 12), shorts ? skin : denim, { y: -.15, name: shorts ? 'calf' : 'lowerTrouser' });
  const bootShaft = add(knee, taperedCylinder(.125, .1, .38, 14), boot, { y: -.4, rz: side * .012, name: 'bootShaft' });
  const toe = add(knee, new THREE.BoxGeometry(.23, .13, .38, 2, 2, 3), boot, { y: -.56, z: .11, rz: side * -.01, name: 'bootToe' });
  toe.geometry.translate(0, 0, .08);
  add(knee, new THREE.BoxGeometry(.09, .13, .13), boot, { x: side * .065, y: -.61, z: -.09, name: 'heel' });
  const spurArm = add(knee, new THREE.BoxGeometry(.035, .035, .19), boot, { y: -.56, z: -.16, name: 'spurArm' });
  spurArm.castShadow = false;
  const spur = add(knee, new THREE.TorusGeometry(.055, .012, 5, 10), boot, { y: -.56, z: -.27, rz: side * .15, name: 'spur' });
  spur.castShadow = false;
  pivot.userData.knee = knee;
  pivot.userData.bootShaft = bootShaft;
  return pivot;
}

function makeArm({ skin, sleeve = null, side = 1, handItem = null }) {
  const pivot = new THREE.Group();
  pivot.name = side > 0 ? 'rightArmPivot' : 'leftArmPivot';
  const upperMat = sleeve || skin;
  add(pivot, capsule(.105, .32, 12), upperMat, { y: -.24, rz: side * .018 });
  const elbow = new THREE.Group();
  elbow.name = 'elbow';
  elbow.position.y = -.52;
  pivot.add(elbow);
  add(elbow, capsule(.088, .3, 12), skin, { y: -.2 });
  const hand = add(elbow, new THREE.SphereGeometry(.105, 14, 10), skin, { y: -.44, scale: [1, .9, .85], name: 'hand' });
  if (handItem) hand.add(handItem);
  pivot.userData.elbow = elbow;
  pivot.userData.hand = hand;
  return pivot;
}

function makeRevolver() {
  const gun = new THREE.Group();
  gun.name = 'silverRevolver';
  const steel = material(0x8c969d, { roughness: .25, metalness: .88, physical: true, clearcoat: .35 });
  const darkSteel = material(0x30353a, { roughness: .3, metalness: .8 });
  const walnut = material(0x5a2d21, { roughness: .62, clearcoat: .2, physical: true });
  add(gun, new THREE.CylinderGeometry(.035, .035, .45, 10), steel, { y: -.04, z: .24, rx: Math.PI / 2 });
  add(gun, new THREE.CylinderGeometry(.09, .09, .13, 12), darkSteel, { y: -.04, z: .02, rx: Math.PI / 2 });
  add(gun, new THREE.BoxGeometry(.09, .18, .12), steel, { y: -.07, z: -.09 });
  add(gun, new THREE.BoxGeometry(.11, .26, .1), walnut, { y: -.25, z: -.1, rx: -.18 });
  const sight = add(gun, new THREE.BoxGeometry(.025, .025, .055), darkSteel, { y: .01, z: .43 });
  sight.castShadow = false;
  gun.rotation.x = Math.PI / 2;
  gun.position.set(0, -.04, -.02);
  return gun;
}

function makeHairCurl(hairMaterial, x, y, z, scale = 1, rotation = 0) {
  const curl = new THREE.Group();
  curl.position.set(x, y, z);
  curl.rotation.z = rotation;
  for (let i = 0; i < 4; i++) {
    add(curl, new THREE.SphereGeometry(.073 * scale, 12, 9), hairMaterial, {
      x: Math.sin(i * 1.4) * .04 * scale,
      y: -i * .12 * scale,
      z: Math.cos(i * 1.2) * .025 * scale,
      scale: [1, 1.45, .9],
    });
  }
  return curl;
}

function makeHairWave(hairMaterial, points, radius = .045) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const strand = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 7, false), hairMaterial);
  strand.castShadow = true;
  strand.receiveShadow = true;
  return strand;
}

function makeConchoBelt(parent, turquoise, silver, leather) {
  add(parent, new THREE.TorusGeometry(.255, .035, 8, 28, Math.PI), leather, { y: 1.085, z: .01, rx: Math.PI / 2, rz: Math.PI / 2 });
  const conchos = [];
  for (let i = -2; i <= 2; i++) {
    const x = i * .13;
    const disc = add(parent, new THREE.CylinderGeometry(.068, .068, .024, 16), silver, { x, y: 1.08, z: .238, rx: Math.PI / 2 });
    const stone = add(parent, new THREE.SphereGeometry(.03, 12, 8), turquoise, { x, y: 1.08, z: .26, scale: [1, .55, 1] });
    conchos.push(disc, stone);
  }
  return conchos;
}

export function createJane3D() {
  const root = new THREE.Group();
  root.name = 'JaneCalico3D';
  const rig = new THREE.Group();
  rig.name = 'JaneRig';
  root.add(rig);

  const skin = material(0x9b5a3d, { roughness: .6, physical: true, clearcoat: .05 });
  const skinWarm = material(0xb76d4a, { roughness: .58 });
  const cream = material(0xe5d8bc, { roughness: .78 });
  const creamEdge = material(0xb69d78, { roughness: .72 });
  const denim = material(0x397899, { roughness: .86 });
  const denimLight = material(0x82adc0, { roughness: .9 });
  const leather = material(0x3a211c, { roughness: .74, physical: true, clearcoat: .12 });
  const paleLeather = material(0xd8cbb5, { roughness: .7 });
  const hair = material(0xa83f25, { roughness: .52, physical: true, clearcoat: .18 });
  const hairHighlight = material(0xd86132, { roughness: .48, physical: true, clearcoat: .22 });
  const turquoise = material(0x22b6ad, { roughness: .3, metalness: .08, emissive: 0x063c3a, emissiveIntensity: .22, physical: true, clearcoat: .7 });
  const silver = material(0xaeb8bc, { roughness: .24, metalness: .86, physical: true, clearcoat: .3 });
  const dark = material(0x21181a, { roughness: .82 });

  // Hips and distressed shorts.
  const hips = new THREE.Group();
  hips.name = 'hips';
  rig.add(hips);
  add(hips, new THREE.BoxGeometry(.62, .28, .4, 3, 2, 2), denim, { y: 1.12, scale: [1, 1, .92], name: 'denimShorts' });
  add(hips, new THREE.BoxGeometry(.63, .035, .41), denimLight, { y: .975, name: 'frayedHem' });
  // Rear pockets, center seam and copper rivets remain readable in the chase camera.
  for (const side of [-1, 1]) {
    add(hips, new THREE.BoxGeometry(.18, .12, .018), denimLight, { x: side * .17, y: 1.12, z: -.195, rx: -.06, rz: side * .04, name: 'backPocket' });
    add(hips, new THREE.SphereGeometry(.012, 7, 5), silver, { x: side * .27, y: 1.19, z: -.211, name: 'rivet' });
  }
  add(hips, new THREE.BoxGeometry(.018, .24, .018), denimLight, { y: 1.1, z: -.2, name: 'rearSeam' });
  for (let i = 0; i < 8; i++) {
    add(hips, new THREE.CylinderGeometry(.008, .005, .08 + (i % 3) * .02, 5), denimLight, {
      x: -.28 + i * .08, y: .91, z: .18, rz: (i - 3.5) * .04,
    });
  }
  makeConchoBelt(hips, turquoise, silver, leather);
  for (let i = -2; i <= 2; i++) {
    const x = i * .13;
    add(hips, new THREE.CylinderGeometry(.055, .055, .02, 14), silver, { x, y: 1.08, z: -.225, rx: Math.PI / 2, name: 'rearConcho' });
    add(hips, new THREE.SphereGeometry(.023, 10, 7), turquoise, { x, y: 1.08, z: -.243, scale: [1, .52, 1] });
  }

  const leftLeg = makeLeg({ skin, denim, boot: leather, side: -1 });
  const rightLeg = makeLeg({ skin, denim, boot: leather, side: 1 });
  leftLeg.position.set(-.18, 1.02, 0);
  rightLeg.position.set(.18, 1.02, 0);
  rig.add(leftLeg, rightLeg);

  // Pale right-thigh holster and strap from the reference.
  add(rightLeg, new THREE.TorusGeometry(.155, .026, 8, 28), paleLeather, { y: -.37, rx: Math.PI / 2, scale: [1, 1.05, 1] });
  const holster = add(rightLeg, new THREE.ConeGeometry(.105, .34, 4), paleLeather, { x: .17, y: -.43, z: .08, rz: -.08, name: 'thighHolster' });
  holster.rotation.y = Math.PI / 4;

  // Fitted cream vest with lapels, pockets, buttons, and stitching.
  const torso = new THREE.Group();
  torso.name = 'torso';
  rig.add(torso);
  const vestCore = add(torso, capsule(.29, .42, 16), cream, { y: 1.48, scale: [1.02, 1, .68], name: 'creamVest' });
  add(torso, new THREE.BoxGeometry(.17, .055, .08), creamEdge, { x: -.16, y: 1.34, z: .215 });
  add(torso, new THREE.BoxGeometry(.17, .055, .08), creamEdge, { x: .16, y: 1.34, z: .215 });
  const lapelGeo = new THREE.BufferGeometry();
  lapelGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, .22, 0, -.2, .07, 0, -.06, -.18, 0,
  ], 3));
  lapelGeo.computeVertexNormals();
  const leftLapel = mesh(lapelGeo, creamEdge, { x: -.015, y: 1.49, z: .205, name: 'lapel' });
  const rightLapel = leftLapel.clone();
  rightLapel.scale.x = -1;
  torso.add(leftLapel, rightLapel);
  for (let i = 0; i < 4; i++) add(torso, new THREE.SphereGeometry(.025, 9, 7), silver, { y: 1.56 - i * .12, z: .232 });

  // Pendant sitting high on the vest.
  add(torso, new THREE.TorusGeometry(.06, .009, 6, 20), silver, { y: 1.69, z: .24 });
  add(torso, new THREE.SphereGeometry(.047, 14, 10), turquoise, { y: 1.67, z: .247, scale: [.82, 1.08, .38], name: 'turquoisePendant' });
  const chain = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-.11, 1.79, .225), new THREE.Vector3(0, 1.69, .245), new THREE.Vector3(.11, 1.79, .225),
    ]),
    new THREE.LineBasicMaterial({ color: 0xb5bec1 }),
  );
  torso.add(chain);

  const revolver = makeRevolver();
  const leftArm = makeArm({ skin: skinWarm, side: -1 });
  const rightArm = makeArm({ skin: skinWarm, side: 1, handItem: revolver });
  leftArm.position.set(-.36, 1.72, 0);
  rightArm.position.set(.36, 1.72, 0);
  leftArm.rotation.z = -.08;
  rightArm.rotation.z = .08;
  rig.add(leftArm, rightArm);

  // Neck and head.
  add(rig, new THREE.CylinderGeometry(.105, .12, .18, 12), skin, { y: 1.84 });
  const head = add(rig, new THREE.SphereGeometry(.19, 24, 18), skinWarm, { y: 2.04, z: .015, scale: [.86, 1.12, .9], name: 'head' });
  for (const side of [-1, 1]) {
    add(rig, new THREE.SphereGeometry(.055, 12, 9), skin, { x: side * .165, y: 2.035, z: .005, scale: [.48, .9, .62], name: 'ear' });
    add(rig, new THREE.SphereGeometry(.029, 12, 8), material(0xe8d6c8, { roughness: .52 }), { x: side * .065, y: 2.075, z: .176, scale: [1.25, .72, .42], name: 'eyeWhite' });
    add(rig, new THREE.SphereGeometry(.015, 10, 8), dark, { x: side * .065, y: 2.075, z: .196, scale: [.82, 1, .55], name: 'iris' });
    add(rig, new THREE.BoxGeometry(.07, .012, .014), hair, { x: side * .067, y: 2.116, z: .184, rz: side * -.08, name: 'eyebrow' });
  }
  add(rig, new THREE.ConeGeometry(.027, .09, 9), skin, { y: 2.035, z: .205, rx: Math.PI / 2, name: 'nose' });
  add(rig, new THREE.BoxGeometry(.09, .014, .012), material(0x7d3030, { roughness: .5 }), { y: 1.982, z: .198, name: 'mouth' });
  add(rig, new THREE.SphereGeometry(.04, 12, 8), skinWarm, { y: 1.965, z: .16, scale: [1.65, .42, .55], name: 'chin' });

  // Long copper-red hair: a substantial back mass plus separate curls for silhouette and motion.
  const hairGroup = new THREE.Group();
  hairGroup.name = 'copperHair';
  rig.add(hairGroup);
  add(hairGroup, new THREE.SphereGeometry(.22, 20, 14), hair, { y: 2.09, z: -.08, scale: [1.1, 1.18, .85] });
  add(hairGroup, new THREE.SphereGeometry(.2, 18, 14), hair, { y: 1.79, z: -.155, scale: [1.04, 1.72, .55], name: 'hairBackMass' });
  const hairCurls = [];
  const curlSpecs = [
    [-.19, 2.04, -.1, 1.15, .08], [.19, 2.04, -.1, 1.15, -.08],
    [-.24, 1.91, -.1, 1.05, .14], [.24, 1.91, -.1, 1.05, -.14],
    [-.12, 1.87, -.18, 1.18, .05], [.12, 1.87, -.18, 1.18, -.05],
  ];
  for (let i = 0; i < curlSpecs.length; i++) {
    const [x, y, z, s, rot] = curlSpecs[i];
    const curl = makeHairCurl(i % 2 ? hairHighlight : hair, x, y, z, s, rot);
    hairGroup.add(curl); hairCurls.push(curl);
  }
  const waveSpecs = [
    [[-.16,2.08,-.12],[-.22,1.91,-.17],[-.14,1.72,-.2],[-.2,1.48,-.19]],
    [[-.07,2.09,-.17],[-.12,1.92,-.22],[-.04,1.69,-.23],[-.1,1.43,-.2]],
    [[.05,2.1,-.18],[.12,1.93,-.22],[.04,1.69,-.24],[.12,1.42,-.2]],
    [[.16,2.07,-.12],[.23,1.9,-.17],[.15,1.72,-.21],[.2,1.5,-.18]],
    [[-.24,2.02,-.03],[-.3,1.86,-.07],[-.24,1.67,-.11],[-.28,1.51,-.09]],
    [[.24,2.02,-.03],[.3,1.86,-.07],[.24,1.67,-.11],[.28,1.51,-.09]],
  ];
  waveSpecs.forEach((points, index) => {
    const strand = makeHairWave(index % 2 ? hairHighlight : hair, points, index < 4 ? .045 : .038);
    strand.userData.baseZ = strand.rotation.z; hairGroup.add(strand); hairCurls.push(strand);
  });

  // Large cream hat with a weathered band and turquoise pin.
  const hat = new THREE.Group();
  hat.name = 'creamCowboyHat';
  hat.position.y = 2.2;
  hat.rotation.z = -.04;
  rig.add(hat);
  add(hat, new THREE.CylinderGeometry(.51, .51, .05, 48), cream, { scale: [1, 1, .74], name: 'hatBrim' });
  add(hat, new THREE.CylinderGeometry(.27, .34, .34, 28), cream, { y: .18, scale: [1, 1, .88], name: 'hatCrown' });
  add(hat, new THREE.TorusGeometry(.49, .013, 6, 42), creamEdge, { y: -.027, rx: Math.PI / 2, scale: [1, 1, .74], name: 'brimEdge' });
  add(hat, new THREE.BoxGeometry(.24, .02, .08), creamEdge, { y: .355, z: 0, rx: .05, name: 'crownCrease' });
  add(hat, new THREE.TorusGeometry(.33, .025, 8, 32), leather, { y: .045, rx: Math.PI / 2, scale: [1, 1, .88], name: 'hatBand' });
  add(hat, new THREE.SphereGeometry(.035, 12, 8), turquoise, { x: .27, y: .05, z: .16, scale: [1, .72, .5] });

  // Subtle muzzle flash is toggled by animation state.
  const muzzleFlash = new THREE.Group();
  muzzleFlash.name = 'muzzleFlash';
  muzzleFlash.visible = false;
  add(muzzleFlash, new THREE.ConeGeometry(.09, .28, 7), material(0xffd56f, { emissive: 0xff7b22, emissiveIntensity: 3 }), { z: .12, rx: Math.PI / 2 });
  muzzleFlash.position.set(0, -.04, .48);
  revolver.add(muzzleFlash);

  setActorShadows(root);
  chain.castShadow = false;
  root.userData = {
    actorType: 'jane',
    forwardAxis: '+z',
    animTime: 0,
    fireTimer: 0,
    bounds: { radius: .46, height: 2.55 },
    parts: { rig, hips, torso, vestCore, leftLeg, rightLeg, leftArm, rightArm, head, hat, hairGroup, hairCurls, revolver, muzzleFlash },
  };
  return root;
}

export function updateJane3D(group, state = {}, dt = 1 / 60) {
  if (!group?.userData?.parts) return;
  const data = group.userData;
  const p = data.parts;
  const speed = Math.abs(state.speed ?? 0);
  const moving = state.moving ?? speed > .08;
  const running = Boolean(state.running) || speed > .68;
  const mounted = Boolean(state.mounted);
  const aim = Boolean(state.aiming);
  const phaseRate = mounted ? 2.2 : running ? 10.5 : moving ? 7.2 : 2.1;
  data.animTime += dt * phaseRate * Math.max(.35, speed || .35);
  const stride = Math.sin(data.animTime);
  const strideStrength = mounted ? .05 : moving ? (running ? .82 : .5) : .025;

  if (Number.isFinite(state.heading)) group.rotation.y = state.heading;
  p.rig.position.y = damp(p.rig.position.y, mounted ? .03 : Math.abs(Math.sin(data.animTime * 2)) * (moving ? .035 : .008), 14, dt);
  p.rig.rotation.z = damp(p.rig.rotation.z, clamp(state.strafe ?? 0, -1, 1) * -.055, 8, dt);

  const leftLegTarget = mounted ? -.92 : stride * strideStrength;
  const rightLegTarget = mounted ? -.92 : -stride * strideStrength;
  p.leftLeg.rotation.x = damp(p.leftLeg.rotation.x, leftLegTarget, 14, dt);
  p.rightLeg.rotation.x = damp(p.rightLeg.rotation.x, rightLegTarget, 14, dt);
  p.leftLeg.rotation.z = damp(p.leftLeg.rotation.z, mounted ? .33 : 0, 12, dt);
  p.rightLeg.rotation.z = damp(p.rightLeg.rotation.z, mounted ? -.33 : 0, 12, dt);
  if (p.leftLeg.userData.knee && p.rightLeg.userData.knee) {
    const leftKnee = mounted ? 1.22 : Math.max(0, -stride) * strideStrength * .48;
    const rightKnee = mounted ? 1.22 : Math.max(0, stride) * strideStrength * .48;
    p.leftLeg.userData.knee.rotation.x = damp(p.leftLeg.userData.knee.rotation.x, leftKnee, 15, dt);
    p.rightLeg.userData.knee.rotation.x = damp(p.rightLeg.userData.knee.rotation.x, rightKnee, 15, dt);
  }

  const armSwing = moving && !aim && !mounted ? -stride * strideStrength * .62 : 0;
  const rightAim = aim ? -1.46 : mounted ? -.62 : armSwing;
  const leftAim = aim ? -1.18 : mounted ? -.78 : -armSwing;
  p.rightArm.rotation.x = damp(p.rightArm.rotation.x, rightAim, 16, dt);
  p.leftArm.rotation.x = damp(p.leftArm.rotation.x, leftAim, 16, dt);
  p.rightArm.rotation.z = damp(p.rightArm.rotation.z, aim ? -.11 : .08, 12, dt);
  p.leftArm.rotation.z = damp(p.leftArm.rotation.z, aim ? .16 : -.08, 12, dt);
  p.rightArm.userData.elbow.rotation.x = damp(p.rightArm.userData.elbow.rotation.x, aim ? -.08 : mounted ? -.72 : .05, 12, dt);
  p.leftArm.userData.elbow.rotation.x = damp(p.leftArm.userData.elbow.rotation.x, aim ? -.52 : mounted ? -.9 : .05, 12, dt);

  p.torso.rotation.y = damp(p.torso.rotation.y, aim ? clamp(state.aimOffset ?? 0, -.65, .65) : 0, 10, dt);
  p.torso.rotation.x = damp(p.torso.rotation.x, mounted ? -.055 : 0, 10, dt);
  p.hat.rotation.z = -.04 + Math.sin(data.animTime * .52) * (moving ? .025 : .008);
  p.hairCurls.forEach((curl, index) => {
    curl.rotation.z = Math.sin(data.animTime * .64 + index * .75) * (moving ? .09 : .025) + (index % 2 ? -.05 : .05);
    curl.rotation.x = Math.sin(data.animTime * .48 + index) * .035;
  });

  if (state.firing) data.fireTimer = .065;
  data.fireTimer = Math.max(0, data.fireTimer - dt);
  p.muzzleFlash.visible = data.fireTimer > 0;
  p.muzzleFlash.rotation.z += dt * 18;
  p.muzzleFlash.scale.setScalar(.75 + Math.random() * .45);

  if (state.hurt) {
    p.rig.rotation.x = Math.sin(performance.now() * .04) * .045;
  } else {
    p.rig.rotation.x = damp(p.rig.rotation.x, 0, 12, dt);
  }
}

function makeHorseLeg(coat, hoof, side, front) {
  const pivot = new THREE.Group();
  const upper = add(pivot, taperedCylinder(front ? .135 : .15, .09, .58, 12), coat, { y: -.28, z: front ? .02 : -.015, name: 'upperLeg' });
  const knee = new THREE.Group();
  knee.position.y = -.57;
  pivot.add(knee);
  add(knee, new THREE.SphereGeometry(.1, 10, 8), coat, { y: 0, z: front ? .025 : -.02, scale: [.9, 1, .82], name: front ? 'kneeJoint' : 'hockJoint' });
  add(knee, taperedCylinder(.078, .052, .4, 10), coat, { y: -.22, z: front ? .035 : -.025, name: 'cannonBone' });
  add(knee, new THREE.SphereGeometry(.065, 9, 7), coat, { y: -.43, z: .02, scale: [1, .78, .9], name: 'fetlock' });
  add(knee, taperedCylinder(.055, .045, .16, 9), coat, { y: -.51, z: .045, rx: -.08, name: 'pastern' });
  add(knee, new THREE.BoxGeometry(.17, .13, .27, 2, 2, 3), hoof, { y: -.62, z: .09, rx: -.06, name: 'hoof' });
  pivot.userData.upper = upper;
  pivot.userData.knee = knee;
  pivot.userData.phaseOffset = (front ? 0 : Math.PI) + (side > 0 ? Math.PI : 0);
  return pivot;
}

export function createHorse3D(options = {}) {
  const root = new THREE.Group();
  root.name = options.name || 'Horse3D';
  const coat = material(options.color ?? 0x6f432d, { roughness: .66, physical: true, clearcoat: .12 });
  const coatLight = material(options.muzzleColor ?? 0xa57957, { roughness: .7 });
  const mane = material(options.maneColor ?? 0x241918, { roughness: .82 });
  const hoof = material(0x1d1818, { roughness: .82 });
  const leather = material(0x3c241d, { roughness: .68, physical: true, clearcoat: .15 });
  const saddle = material(options.saddleColor ?? 0x7b3528, { roughness: .56, physical: true, clearcoat: .22 });
  const metal = material(0x9fa4a3, { roughness: .28, metalness: .82 });

  const rig = new THREE.Group();
  root.add(rig);
  add(rig, new THREE.SphereGeometry(.58, 24, 16), coat, { y: 1.28, z: -.05, scale: [1, .78, 1.55], name: 'horseBody' });
  add(rig, new THREE.SphereGeometry(.49, 20, 14), coat, { y: 1.38, z: -.68, scale: [1.05, 1.02, .92], name: 'haunches' });
  add(rig, new THREE.SphereGeometry(.43, 20, 14), coat, { y: 1.42, z: .62, scale: [.9, 1.05, 1.05], name: 'horseChest' });
  add(rig, new THREE.SphereGeometry(.39, 18, 12), coat, { y: 1.5, z: .47, scale: [1, 1.04, .82], name: 'shoulderMuscle' });
  add(rig, new THREE.SphereGeometry(.42, 18, 12), coatLight, { y: 1.05, z: -.05, scale: [.94, .44, 1.45], name: 'belly' });
  const neck = add(rig, taperedCylinder(.25, .39, .88, 18), coat, { y: 1.77, z: .72, rx: -.47, name: 'neck' });
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.12, 1.02);
  rig.add(headPivot);
  add(headPivot, new THREE.SphereGeometry(.28, 20, 14), coat, { z: .18, scale: [.78, .9, 1.38], name: 'head' });
  add(headPivot, new THREE.SphereGeometry(.21, 16, 12), coat, { y: -.12, z: .32, scale: [.76, .72, 1.22], name: 'jaw' });
  add(headPivot, new THREE.SphereGeometry(.21, 16, 12), coatLight, { y: -.08, z: .47, scale: [.82, .75, 1.22], name: 'muzzle' });
  for (const side of [-1, 1]) {
    add(headPivot, new THREE.ConeGeometry(.09, .32, 9), coat, { x: side * .16, y: .21, z: .02, rz: side * -.12 });
    add(headPivot, new THREE.SphereGeometry(.035, 10, 7), material(0x0c0b0c, { roughness: .15, clearcoat: .9, physical: true }), { x: side * .19, y: .08, z: .31 });
    add(headPivot, new THREE.SphereGeometry(.018, 8, 6), hoof, { x: side * .085, y: -.055, z: .66, scale: [1.15, .72, .5], name: 'nostril' });
  }

  // Mane and tail segments.
  const maneParts = [];
  for (let i = 0; i < 7; i++) {
    const m = add(rig, new THREE.ConeGeometry(.11, .32, 7), mane, { y: 2.02 - i * .12, z: .62 - i * .11, rx: -.55, rz: (i % 2 ? .05 : -.05) });
    maneParts.push(m);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 1.42, -1.02);
  rig.add(tail);
  for (let i = 0; i < 5; i++) add(tail, capsule(.075 - i * .006, .26, 8), mane, { y: -.12 - i * .19, z: -.04 - i * .09, rx: -.3 + i * .06 });

  // Saddle, blanket, stirrups, and reins.
  add(rig, new THREE.BoxGeometry(.84, .055, .84), material(0x385f72, { roughness: .84 }), { y: 1.75, z: -.08, rx: -.02, name: 'saddleBlanket' });
  add(rig, new THREE.SphereGeometry(.52, 18, 10), saddle, { y: 1.81, z: -.08, scale: [1, .24, .85], name: 'saddle' });
  add(rig, new THREE.CylinderGeometry(.045, .065, .22, 10), saddle, { y: 2.01, z: .25, rx: -.16, name: 'saddleHorn' });
  add(rig, new THREE.TorusGeometry(.35, .045, 8, 22, Math.PI), saddle, { y: 1.88, z: -.32, rx: Math.PI / 2, ry: Math.PI, name: 'cantle' });
  add(rig, new THREE.TorusGeometry(.5, .025, 8, 28), leather, { y: 1.36, z: -.04, rx: Math.PI / 2, scale: [1, 1, 1.05], name: 'cinch' });
  for (const side of [-1, 1]) add(rig, new THREE.BoxGeometry(.025, .62, .04), leather, { x: side * .54, y: 1.55, z: -.02, name: 'stirrupLeather' });
  add(rig, new THREE.TorusGeometry(.11, .025, 8, 18), metal, { x: -.56, y: 1.28, z: -.02, ry: Math.PI / 2 });
  add(rig, new THREE.TorusGeometry(.11, .025, 8, 18), metal, { x: .56, y: 1.28, z: -.02, ry: Math.PI / 2 });
  const reinPoints = [new THREE.Vector3(-.11, 1.82, -.05), new THREE.Vector3(-.2, 2.2, .9), new THREE.Vector3(-.17, 2.1, 1.38)];
  const reinCurve = new THREE.CatmullRomCurve3(reinPoints);
  add(rig, new THREE.TubeGeometry(reinCurve, 18, .012, 5, false), leather, {});
  const reinCurve2 = new THREE.CatmullRomCurve3(reinPoints.map((p) => new THREE.Vector3(-p.x, p.y, p.z)));
  add(rig, new THREE.TubeGeometry(reinCurve2, 18, .012, 5, false), leather, {});

  const legs = [];
  for (const side of [-1, 1]) {
    for (const front of [false, true]) {
      const leg = makeHorseLeg(coat, hoof, side, front);
      leg.position.set(side * .38, 1.12, front ? .6 : -.62);
      rig.add(leg); legs.push(leg);
    }
  }

  setActorShadows(root);
  root.userData = {
    actorType: 'horse', forwardAxis: '+z', animTime: 0,
    bounds: { radius: 1.08, height: 2.55 },
    parts: { rig, neck, headPivot, legs, maneParts, tail },
  };
  return root;
}

export function updateHorse3D(group, state = {}, dt = 1 / 60) {
  if (!group?.userData?.parts) return;
  const data = group.userData, p = data.parts;
  const speed = Math.abs(state.speed ?? 0);
  const moving = state.moving ?? speed > .05;
  const gait = speed > .72 ? 11 : speed > .35 ? 7.5 : 4.2;
  data.animTime += dt * gait * Math.max(.35, speed);
  if (Number.isFinite(state.heading)) group.rotation.y = state.heading;
  const strideAmount = moving ? clamp(speed, .22, 1) * (speed > .72 ? .78 : .52) : .025;
  p.legs.forEach((leg, index) => {
    const phase = data.animTime + leg.userData.phaseOffset;
    leg.rotation.x = damp(leg.rotation.x, Math.sin(phase) * strideAmount, 15, dt);
    leg.userData.knee.rotation.x = damp(leg.userData.knee.rotation.x, Math.max(0, -Math.sin(phase)) * .55, 14, dt);
  });
  p.rig.position.y = Math.abs(Math.sin(data.animTime * 2)) * (moving ? .055 : .012);
  p.rig.rotation.z = damp(p.rig.rotation.z, clamp(state.turn ?? 0, -1, 1) * -.055, 9, dt);
  p.headPivot.rotation.x = Math.sin(data.animTime * .48) * (moving ? .045 : .025) + (state.alert ? -.12 : 0);
  p.neck.rotation.z = Math.sin(data.animTime * .4) * .015;
  p.tail.rotation.z = Math.sin(data.animTime * .62) * .24;
  p.tail.rotation.x = Math.sin(data.animTime * .8) * .08;
  p.maneParts.forEach((part, i) => { part.rotation.z = Math.sin(data.animTime * .65 + i * .55) * .05; });
}

function createHumanoidRig(options = {}) {
  const root = new THREE.Group();
  const faction = options.faction || 'civilian';
  const female = Boolean(options.female);
  const skin = material(options.skinColor ?? 0x9b6548, { roughness: .64 });
  const cloth = material(options.color ?? (faction === 'law' ? 0x314c5a : faction === 'outlaw' ? 0x6c3a31 : 0x79644e), { roughness: .82 });
  const accent = material(options.accent ?? (faction === 'law' ? 0xc9a34e : 0xc2a37a), { roughness: .67 });
  const pants = material(options.pantsColor ?? 0x3d352f, { roughness: .86 });
  const boot = material(0x28201e, { roughness: .8 });
  const hair = material(options.hairColor ?? 0x33231e, { roughness: .74 });
  const rig = new THREE.Group(); root.add(rig);

  add(rig, capsule(female ? .245 : .27, .42, 13), cloth, { y: 1.36, scale: [female ? .94 : 1, 1, .72], name: 'torso' });
  add(rig, new THREE.SphereGeometry(.27, 14, 10), cloth, { y: 1.15, scale: [female ? 1.08 : 1, .42, .68], name: 'hips' });
  add(rig, new THREE.BoxGeometry(female ? .55 : .58, .11, .37), accent, { y: 1.13, name: 'belt' });
  add(rig, new THREE.TorusGeometry(.275, .018, 6, 24), boot, { y: 1.13, rx: Math.PI / 2, name: 'gunBelt' });
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = makeLeg({ skin, denim: pants, boot, side, shorts: false });
    leg.position.set(side * .17, 1.1, 0); rig.add(leg); legs.push(leg);
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = makeArm({ skin, sleeve: cloth, side });
    arm.position.set(side * .34, 1.61, 0); arm.rotation.z = side * .08; rig.add(arm); arms.push(arm);
  }
  add(rig, new THREE.CylinderGeometry(.1, .115, .16, 10), skin, { y: 1.72 });
  add(rig, new THREE.SphereGeometry(.18, 18, 13), skin, { y: 1.93, z: .005, scale: [.88, 1.08, .9], name: 'head' });
  for (const side of [-1, 1]) {
    add(rig, new THREE.SphereGeometry(.022, 9, 7), material(0x171316, { roughness: .2 }), { x: side * .06, y: 1.965, z: .16, name: 'eye' });
    add(rig, new THREE.SphereGeometry(.045, 9, 7), skin, { x: side * .155, y: 1.93, scale: [.46, .78, .58], name: 'ear' });
  }
  add(rig, new THREE.ConeGeometry(.024, .075, 8), skin, { y: 1.925, z: .19, rx: Math.PI / 2, name: 'nose' });
  add(rig, new THREE.BoxGeometry(.075, .01, .012), material(0x62352e, { roughness: .7 }), { y: 1.88, z: .183, name: 'mouth' });
  add(rig, new THREE.SphereGeometry(.185, 16, 10), hair, { y: 2.02, z: -.02, scale: [1.02, .58, .96], name: 'hair' });
  if (female) {
    for (const side of [-1, 1]) add(rig, capsule(.045, .35, 8), hair, { x: side * .145, y: 1.82, z: -.035, rz: side * .06, name: 'sideHair' });
  } else if (faction === 'law' || faction === 'outlaw') {
    add(rig, new THREE.BoxGeometry(.12, .025, .018), hair, { y: 1.91, z: .182, name: 'moustache' });
  }

  let hat = null;
  if (options.hat !== false) {
    hat = new THREE.Group(); hat.position.y = 2.08; rig.add(hat);
    add(hat, new THREE.CylinderGeometry(.4, .4, .045, 28), accent, { scale: [1, 1, .75], name: 'hatBrim' });
    add(hat, new THREE.CylinderGeometry(.2, .265, .27, 18), accent, { y: .15, scale: [1, 1, .86], name: 'hatCrown' });
    add(hat, new THREE.TorusGeometry(.26, .018, 6, 24), boot, { y: .035, rx: Math.PI / 2, scale: [1, 1, .86], name: 'hatBand' });
  }
  if (faction === 'law') {
    const badge = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .045 : .09; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? badge.lineTo(x, y) : badge.moveTo(x, y); }
    badge.closePath();
    add(rig, new THREE.ShapeGeometry(badge), material(0xd3ad4f, { roughness: .24, metalness: .75 }), { x: .15, y: 1.48, z: .205, scale: [.7, .7, .7], name: 'badge' });
    for (const side of [-1, 1]) add(rig, new THREE.BoxGeometry(.2, .035, .18), accent, { x: side * .22, y: 1.66, z: .02, rz: side * .08, name: 'epaulette' });
    add(rig, new THREE.BoxGeometry(.34, .04, .05), accent, { y: 1.61, z: .205, name: 'sheriffPiping' });
  } else if (faction === 'outlaw') {
    add(rig, new THREE.TorusGeometry(.13, .026, 6, 18, Math.PI), material(0x7d2f2f, { roughness: .86 }), { y: 1.71, z: .12, rx: Math.PI / 2, rz: Math.PI / 2, name: 'bandana' });
  }
  if (faction === 'outlaw' || faction === 'law') {
    const gun = makeRevolver(); gun.scale.setScalar(.82); arms[1].userData.hand.add(gun);
    const holster = add(legs[1], new THREE.ConeGeometry(.09, .3, 5), boot, { x: .14, y: -.28, z: .08, rz: -.08, name: 'holster' });
    holster.rotation.y = Math.PI / 4;
  }
  setActorShadows(root);
  root.userData = {
    actorType: 'npc', faction, animTime: Math.random() * TAU,
    bounds: { radius: .42, height: 2.25 },
    parts: { rig, legs, arms, hat },
  };
  return root;
}

export function createNPC3D(options = {}) {
  const root = createHumanoidRig(options);
  root.name = options.name || `${options.faction || 'civilian'}NPC3D`;
  return root;
}

export function updateNPC3D(group, state = {}, dt = 1 / 60) {
  if (!group?.userData?.parts) return;
  const data = group.userData, p = data.parts;
  const speed = Math.abs(state.speed ?? 0);
  const moving = state.moving ?? speed > .06;
  data.animTime += dt * (moving ? 7.2 : 1.8) * Math.max(.35, speed);
  if (Number.isFinite(state.heading)) group.rotation.y = state.heading;
  const swing = moving ? Math.sin(data.animTime) * clamp(speed, .25, 1) * .52 : .015;
  p.legs[0].rotation.x = damp(p.legs[0].rotation.x, swing, 12, dt);
  p.legs[1].rotation.x = damp(p.legs[1].rotation.x, -swing, 12, dt);
  if (p.legs[0].userData.knee && p.legs[1].userData.knee) {
    p.legs[0].userData.knee.rotation.x = damp(p.legs[0].userData.knee.rotation.x, moving ? Math.max(0, -swing) * .5 : 0, 12, dt);
    p.legs[1].userData.knee.rotation.x = damp(p.legs[1].userData.knee.rotation.x, moving ? Math.max(0, swing) * .5 : 0, 12, dt);
  }
  p.arms[0].rotation.x = damp(p.arms[0].rotation.x, state.aiming ? -1.1 : -swing * .55, 12, dt);
  p.arms[1].rotation.x = damp(p.arms[1].rotation.x, state.aiming ? -1.4 : swing * .55, 12, dt);
  p.rig.position.y = moving ? Math.abs(Math.sin(data.animTime * 2)) * .025 : Math.sin(data.animTime * .5) * .005;
  p.rig.rotation.z = state.panicked ? Math.sin(data.animTime * 1.4) * .055 : 0;
}

export function createVampire3D(options = {}) {
  const root = new THREE.Group();
  root.name = options.name || 'Vampire3D';
  const skin = material(options.skinColor ?? 0xc4b8bd, { roughness: .46 });
  const coat = material(options.color ?? 0x1f1928, { roughness: .76 });
  const coatInner = material(0x6c1f31, { roughness: .68, side: THREE.DoubleSide });
  const black = material(0x151219, { roughness: .86 });
  const eye = material(0xff1e42, { roughness: .12, emissive: 0xff001f, emissiveIntensity: 3.4 });
  const claw = material(0x6b686b, { roughness: .32, metalness: .25 });
  const rig = new THREE.Group(); root.add(rig);
  add(rig, capsule(.28, .58, 14), coat, { y: 1.45, scale: [.92, 1, .66], name: 'torso' });
  const cape = new THREE.Group(); cape.position.set(0, 1.62, -.14); rig.add(cape);
  const capeGeo = new THREE.BufferGeometry();
  capeGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -.37, .2, 0, .37, .2, 0, -.6, -1.05, -.12,
    .37, .2, 0, .6, -1.05, -.12, -.6, -1.05, -.12,
  ], 3));
  capeGeo.computeVertexNormals();
  add(cape, capeGeo, coatInner, { name: 'cape' });
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = makeLeg({ skin, denim: black, boot: black, side, shorts: false });
    leg.position.set(side * .17, 1.12, 0); rig.add(leg); legs.push(leg);
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = makeArm({ skin, sleeve: coat, side });
    arm.position.set(side * .36, 1.7, 0); arm.rotation.z = side * .15; rig.add(arm); arms.push(arm);
    for (let i = -1; i <= 1; i++) add(arm.userData.hand, new THREE.ConeGeometry(.018, .18, 5), claw, { x: i * .035, y: -.14, z: .06, rx: Math.PI });
  }
  add(rig, new THREE.CylinderGeometry(.1, .12, .2, 10), skin, { y: 1.87 });
  add(rig, new THREE.SphereGeometry(.19, 20, 14), skin, { y: 2.09, scale: [.82, 1.18, .84], name: 'head' });
  add(rig, new THREE.SphereGeometry(.025, 10, 7), eye, { x: -.065, y: 2.13, z: .165 });
  add(rig, new THREE.SphereGeometry(.025, 10, 7), eye, { x: .065, y: 2.13, z: .165 });
  for (const side of [-1, 1]) add(rig, new THREE.ConeGeometry(.018, .12, 5), material(0xf0e6df), { x: side * .045, y: 2.01, z: .178, rx: Math.PI });
  setActorShadows(root);
  root.userData = {
    actorType: 'vampire', faction: 'vampire', animTime: Math.random() * TAU,
    bounds: { radius: .47, height: 2.4 },
    parts: { rig, legs, arms, cape },
  };
  return root;
}

export function updateVampire3D(group, state = {}, dt = 1 / 60) {
  if (!group?.userData?.parts) return;
  const data = group.userData, p = data.parts;
  const speed = Math.abs(state.speed ?? 0);
  const moving = state.moving ?? speed > .04;
  data.animTime += dt * (state.attacking ? 12 : moving ? 8.8 : 2.3) * Math.max(.4, speed || .4);
  if (Number.isFinite(state.heading)) group.rotation.y = state.heading;
  const stride = moving ? Math.sin(data.animTime) * clamp(speed, .3, 1) * .62 : .02;
  p.legs[0].rotation.x = damp(p.legs[0].rotation.x, stride, 14, dt);
  p.legs[1].rotation.x = damp(p.legs[1].rotation.x, -stride, 14, dt);
  if (p.legs[0].userData.knee && p.legs[1].userData.knee) {
    p.legs[0].userData.knee.rotation.x = damp(p.legs[0].userData.knee.rotation.x, Math.max(0, -stride) * .58, 14, dt);
    p.legs[1].userData.knee.rotation.x = damp(p.legs[1].userData.knee.rotation.x, Math.max(0, stride) * .58, 14, dt);
  }
  const lunge = state.attacking ? -1.32 : -stride * .4;
  p.arms[0].rotation.x = damp(p.arms[0].rotation.x, lunge, 16, dt);
  p.arms[1].rotation.x = damp(p.arms[1].rotation.x, lunge, 16, dt);
  p.arms[0].rotation.z = damp(p.arms[0].rotation.z, state.attacking ? -.36 : -.15, 10, dt);
  p.arms[1].rotation.z = damp(p.arms[1].rotation.z, state.attacking ? .36 : .15, 10, dt);
  p.rig.position.y = Math.sin(data.animTime * .52) * .035 + (state.attacking ? .05 : 0);
  p.rig.rotation.x = state.attacking ? -.14 : 0;
  p.cape.rotation.x = -.08 + Math.sin(data.animTime * .7) * (moving ? .16 : .045);
}

function makeWheel(radius, width, wood, iron) {
  const wheel = new THREE.Group();
  add(wheel, new THREE.TorusGeometry(radius, width * .15, 8, 24), iron, { ry: Math.PI / 2 });
  add(wheel, new THREE.CylinderGeometry(radius * .18, radius * .18, width, 12), wood, { rz: Math.PI / 2 });
  for (let i = 0; i < 10; i++) {
    const spoke = add(wheel, new THREE.BoxGeometry(width * .72, radius * 1.72, .035), wood, { rz: i / 10 * TAU });
    spoke.rotation.y = Math.PI / 2;
  }
  return wheel;
}

export function createWagon3D(options = {}) {
  const root = new THREE.Group();
  root.name = options.name || 'Wagon3D';
  const wood = material(options.color ?? 0x704129, { roughness: .78, physical: true, clearcoat: .08 });
  const woodLight = material(0xa56b3f, { roughness: .75 });
  const iron = material(0x3d4042, { roughness: .35, metalness: .78 });
  const canvasMat = material(options.coverColor ?? 0xd8c7a6, { roughness: .92, side: THREE.DoubleSide });
  const rig = new THREE.Group(); root.add(rig);

  add(rig, new THREE.BoxGeometry(1.8, .2, 2.45), wood, { y: .82, z: -.32, name: 'wagonBed' });
  add(rig, new THREE.BoxGeometry(1.88, .62, .12), woodLight, { y: 1.12, z: -1.5 });
  for (const side of [-1, 1]) add(rig, new THREE.BoxGeometry(.12, .66, 2.45), woodLight, { x: side * .94, y: 1.1, z: -.32 });
  add(rig, new THREE.BoxGeometry(1.65, .12, .52), wood, { y: 1.14, z: .95, rx: -.08, name: 'driverBench' });
  const wheels = [];
  for (const side of [-1, 1]) {
    for (const front of [false, true]) {
      const wheel = makeWheel(front ? .62 : .76, .16, wood, iron);
      wheel.position.set(side * 1.03, front ? .67 : .78, front ? .73 : -1.08);
      rig.add(wheel); wheels.push(wheel);
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = -1.34 + i * .56;
    const hoop = add(rig, new THREE.TorusGeometry(1.0, .035, 7, 22, Math.PI), iron, { y: 1.2, z, rx: 0, rz: Math.PI / 2 });
    hoop.scale.y = 1.18;
  }
  const cover = add(rig, new THREE.CylinderGeometry(1.02, 1.02, 2.32, 24, 1, true, 0, Math.PI), canvasMat, { y: 1.2, z: -.32, rz: Math.PI / 2, ry: Math.PI / 2, name: 'canvasCover' });
  cover.scale.y = 1.25;
  for (const side of [-1, 1]) {
    add(rig, new THREE.BoxGeometry(.055, .055, 3.05), wood, { x: side * .52, y: .72, z: 1.6, ry: side * .02 });
  }

  let draftHorse = null;
  if (options.draftHorse !== false) {
    draftHorse = createHorse3D({ color: options.horseColor ?? 0x50352b, maneColor: 0x1e1717, name: 'DraftHorse' });
    draftHorse.scale.setScalar(.86);
    draftHorse.position.set(0, 0, 3.7);
    rig.add(draftHorse);
  }
  setActorShadows(root);
  root.userData = {
    actorType: 'wagon', forwardAxis: '+z', animTime: 0,
    bounds: { radius: 2.8, height: 2.9 },
    parts: { rig, wheels, draftHorse },
  };
  return root;
}

export function updateWagon3D(group, state = {}, dt = 1 / 60) {
  if (!group?.userData?.parts) return;
  const data = group.userData, p = data.parts;
  const speed = state.speed ?? 0;
  data.animTime += dt * Math.abs(speed) * 8;
  if (Number.isFinite(state.heading)) group.rotation.y = state.heading;
  p.wheels.forEach((wheel) => { wheel.rotation.x -= speed * dt * 1.45; });
  p.rig.position.y = Math.abs(Math.sin(data.animTime * 2)) * Math.min(.04, Math.abs(speed) * .03);
  p.rig.rotation.z = damp(p.rig.rotation.z, clamp(state.turn ?? 0, -1, 1) * -.025, 8, dt);
  if (p.draftHorse) updateHorse3D(p.draftHorse, { speed: Math.abs(speed), moving: Math.abs(speed) > .03, turn: state.turn ?? 0 }, dt);
}

export function disposeActor3D(group) {
  if (!group) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  group.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    const mats = Array.isArray(node.material) ? node.material : node.material ? [node.material] : [];
    for (const mat of mats) {
      materials.add(mat);
      for (const value of Object.values(mat)) if (value?.isTexture) textures.add(value);
    }
  });
  textures.forEach((texture) => texture.dispose());
  materials.forEach((mat) => mat.dispose());
  geometries.forEach((geometry) => geometry.dispose());
  group.removeFromParent();
}

