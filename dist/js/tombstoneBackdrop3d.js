import * as THREE from '../vendor/three.module.js';

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createTombstoneBackdrop3D(scene, renderer) {
  const textureUrl = new URL('../assets/tombstone-horizon.png', import.meta.url).href;
  const texture = new THREE.TextureLoader().load(textureUrl);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    color: 0xffffff,
    side: THREE.BackSide,
    transparent: true,
    opacity: .94,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const geometry = new THREE.CylinderGeometry(1540, 1540, 520, 128, 1, true);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'TombstoneArizonaHorizon';
  mesh.position.y = 68;
  mesh.rotation.y = -.22;
  mesh.renderOrder = -900;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { mesh, material, texture };
}

export function updateTombstoneBackdrop3D(backdrop, worldTime = .5) {
  if (!backdrop?.material) return;
  const angle = (worldTime - .25) * TAU;
  const elevation = Math.sin(angle);
  const day = clamp(elevation * 2.2 + .12, 0, 1);
  const twilight = clamp(1 - Math.abs(elevation) * 4, 0, 1);
  const light = .2 + day * .8;
  backdrop.material.color.setRGB(light, light * (.94 + twilight * .06), light * (.88 + day * .12));
  backdrop.material.opacity = .2 + day * .73 + twilight * .08;
}

export function disposeTombstoneBackdrop3D(backdrop) {
  if (!backdrop) return;
  backdrop.mesh?.removeFromParent();
  backdrop.mesh?.geometry?.dispose();
  backdrop.material?.dispose();
  backdrop.texture?.dispose();
}
