import * as THREE from '../vendor/three/build/three.module.js';
import { BONES, BONE_ORDER, LIMB_VISUAL } from './rig.js';

// Android lite mode draws Pip with a cheaper material. The GLB always gets the standard one.
const lite = !!(window.__arcadeGL && window.__arcadeGL.lite);
const exportMaterials = new Map();

function mat(color, roughness = 0.52) {
  const standard = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.03 });
  const drawn = lite ? new THREE.MeshLambertMaterial({ color }) : standard;
  exportMaterials.set(drawn, standard);
  return drawn;
}

const apricot = mat(0xff8b5a);
const cream = mat(0xffe4c6, 0.45);
const teal = mat(0x2ec4b6);
const blue = mat(0x6d8dff);
const yellow = mat(0xffd34d, 0.42);
const ink = mat(0x24182f, 0.4);
const blush = mat(0xff8eae, 0.4);
const white = mat(0xfff9f4, 0.28);

function capsule(length, radius, material) {
  const straight = Math.max(0.02, length - radius * 2);
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, straight, 4, 10), material);
  mesh.position.y = length * 0.5;
  mesh.castShadow = true;
  return mesh;
}

function addLimb(nodes, name, material) {
  const spec = LIMB_VISUAL[name];
  nodes[name].add(capsule(spec.length, spec.radius, material));
}

function eye(x) {
  const group = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.046, 16, 12), white);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), ink);
  pupil.position.z = 0.03;
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), white);
  shine.position.set(0.012, 0.012, 0.046);
  shine.castShadow = false;
  group.add(ball, pupil, shine);
  group.position.set(x, 0.2, 0.145);
  return group;
}

function shoe() {
  const group = new THREE.Group();
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.06), yellow);
  sole.position.set(0, 0.08, -0.025);
  sole.castShadow = true;
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), yellow);
  toe.scale.set(1, 1.2, 0.72);
  toe.position.set(0, 0.15, -0.02);
  toe.castShadow = true;
  group.add(sole, toe);
  return group;
}

export function createCharacter() {
  const root = new THREE.Group();
  root.name = 'Pip';
  const nodes = {};

  for (const name of BONE_ORDER) {
    const node = new THREE.Group();
    node.name = name;
    const spec = BONES[name];
    node.position.set(spec.position[0], spec.position[1], spec.position[2]);
    nodes[name] = node;
    if (spec.parent) nodes[spec.parent].add(node);
    else root.add(node);
  }

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 20), apricot);
  belly.scale.set(1.2, 0.95, 0.98);
  belly.position.set(0, 0.1, 0);
  belly.castShadow = true;
  nodes.Hips.add(belly);

  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), cream);
  tummy.scale.set(1, 0.85, 0.45);
  tummy.position.set(0, 0.08, 0.16);
  tummy.castShadow = true;
  nodes.Hips.add(tummy);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.21, 28, 20), apricot);
  chest.scale.set(1.28, 1.02, 1.02);
  chest.position.set(0, 0.02, 0);
  chest.castShadow = true;
  nodes.Chest.add(chest);

  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), yellow);
  badge.scale.set(1, 1, 0.45);
  badge.position.set(0, 0.05, 0.2);
  badge.castShadow = true;
  nodes.Chest.add(badge);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 32, 22), apricot);
  head.position.set(0, 0.16, 0);
  head.castShadow = true;
  nodes.Head.add(head);

  nodes.Head.add(eye(0.078));
  nodes.Head.add(eye(-0.078));

  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.05, 2, 6), ink);
    brow.rotation.z = side * -0.35;
    brow.position.set(side * 0.08, 0.27, 0.155);
    nodes.Head.add(brow);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), blush);
    cheek.position.set(side * 0.12, 0.12, 0.15);
    cheek.scale.set(1, 0.75, 0.5);
    nodes.Head.add(cheek);
  }

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 8, 20, Math.PI), ink);
  smile.rotation.z = Math.PI;
  smile.position.set(0, 0.1, 0.195);
  nodes.Head.add(smile);

  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), yellow);
  stick.position.set(0, 0.42, 0);
  stick.castShadow = true;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), yellow);
  star.position.set(0, 0.53, 0);
  star.castShadow = true;
  star.name = 'AntennaStar';
  nodes.Head.add(stick, star);

  addLimb(nodes, 'UpperArmL', teal);
  addLimb(nodes, 'LowerArmL', teal);
  addLimb(nodes, 'UpperArmR', teal);
  addLimb(nodes, 'LowerArmR', teal);
  addLimb(nodes, 'UpperLegL', blue);
  addLimb(nodes, 'LowerLegL', blue);
  addLimb(nodes, 'UpperLegR', blue);
  addLimb(nodes, 'LowerLegR', blue);

  for (const name of ['HandL', 'HandR']) {
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), yellow);
    mitten.scale.set(1, 1.15, 0.82);
    mitten.position.set(0, 0.04, 0);
    mitten.castShadow = true;
    nodes[name].add(mitten);
  }
  nodes.FootL.add(shoe());
  nodes.FootR.add(shoe());

  for (const name of ['LowerArmL', 'LowerArmR', 'LowerLegL', 'LowerLegR']) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(name.includes('Leg') ? 0.06 : 0.048, 12, 10), name.includes('Leg') ? blue : teal);
    cap.castShadow = true;
    nodes[name].add(cap);
  }

  return {
    root,
    nodes,
    star,
    // What the GLB is built from. It is the same on every device.
    exportRoot() {
      if (!lite) return root;
      const copy = root.clone(true);
      copy.traverse((node) => {
        if (node.isMesh) node.material = exportMaterials.get(node.material);
      });
      return copy;
    },
    setPose(local, hipsPosition) {
      for (const name of BONE_ORDER) {
        if (local[name]) nodes[name].quaternion.copy(local[name]);
      }
      if (hipsPosition) nodes.Hips.position.copy(hipsPosition);
    }
  };
}
