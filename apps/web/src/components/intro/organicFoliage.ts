import * as THREE from 'three';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates an organic, non-identical Mediterranean olive tree with
 * irregular forked branches and hundreds of individual instanced leaf blades.
 */
export function createOrganicOliveTree(options: {
  seed: number;
  heightScale?: number;
  trunkMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
}): THREE.Group {
  const rand = seededRand(options.seed);
  const scale = options.heightScale ?? 1.0;
  const tree = new THREE.Group();

  // Tapered slightly curved main trunk
  const trunkH = (2.1 + rand() * 0.5) * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.21 * scale, trunkH, 9),
    options.trunkMat,
  );
  trunk.position.y = trunkH / 2;
  trunk.rotation.z = (rand() - 0.5) * 0.14;
  trunk.rotation.x = (rand() - 0.5) * 0.1;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const canopyTips: THREE.Vector3[] = [];
  const primaryCount = 4 + Math.floor(rand() * 2);

  for (let i = 0; i < primaryCount; i++) {
    const yaw = (i / primaryCount) * Math.PI * 2 + (rand() - 0.5) * 0.6;
    const tilt = 0.45 + rand() * 0.35;
    const limbLen = (1.35 + rand() * 0.55) * scale;

    const limbPivot = new THREE.Group();
    limbPivot.position.set(0, trunkH * (0.76 + rand() * 0.18), 0);
    limbPivot.rotation.y = yaw;

    const limb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045 * scale, 0.09 * scale, limbLen, 7),
      options.trunkMat,
    );
    limb.position.set(Math.sin(tilt) * limbLen * 0.45, Math.cos(tilt) * limbLen * 0.45, 0);
    limb.rotation.z = -tilt;
    limb.castShadow = true;
    limbPivot.add(limb);

    const tipX = Math.sin(tilt) * limbLen * 0.9;
    const tipY = Math.cos(tilt) * limbLen * 0.9;

    // Secondary forks
    for (let sub = 0; sub < 3; sub++) {
      const subLen = (0.65 + rand() * 0.35) * scale;
      const subYaw = (sub - 1) * 0.75 + (rand() - 0.5) * 0.35;
      const subTilt = tilt + 0.18 + (rand() - 0.5) * 0.25;
      const twig = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018 * scale, 0.04 * scale, subLen, 5),
        options.trunkMat,
      );
      const sx = tipX + Math.cos(subYaw) * Math.sin(subTilt) * subLen * 0.45;
      const sy = tipY + Math.cos(subTilt) * subLen * 0.45;
      const sz = Math.sin(subYaw) * Math.sin(subTilt) * subLen * 0.45;
      twig.position.set(sx, sy, sz);
      twig.rotation.z = -subTilt;
      twig.rotation.y = subYaw;
      twig.castShadow = true;
      limbPivot.add(twig);

      // Record world-space-like coordinates relative to tree root
      const wx =
        Math.cos(-yaw) * (tipX + Math.cos(subYaw) * Math.sin(subTilt) * subLen * 0.9) -
        Math.sin(-yaw) * (Math.sin(subYaw) * Math.sin(subTilt) * subLen * 0.9);
      const wz =
        Math.sin(-yaw) * (tipX + Math.cos(subYaw) * Math.sin(subTilt) * subLen * 0.9) +
        Math.cos(-yaw) * (Math.sin(subYaw) * Math.sin(subTilt) * subLen * 0.9);
      canopyTips.push(
        new THREE.Vector3(wx, limbPivot.position.y + tipY + Math.cos(subTilt) * subLen * 0.9, wz),
      );
    }

    tree.add(limbPivot);
  }

  // Tapered botanical elliptical olive leaf diamond geometry (6 triangles, no boxy rectangles)
  const lw = 0.042 * scale;
  const ll = 0.135 * scale;
  const leafGeo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    -ll * 0.5, 0, 0,
    -ll * 0.12, lw * 0.55, 0,
    ll * 0.12, lw * 0.5, 0,
    ll * 0.5, 0, 0,
    ll * 0.12, -lw * 0.5, 0,
    -ll * 0.12, -lw * 0.55, 0,
  ]);
  leafGeo.setIndex([0, 1, 5, 1, 2, 5, 2, 4, 5, 2, 3, 4]);
  leafGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  leafGeo.computeVertexNormals();

  const leavesPerTip = 82;
  const totalLeaves = canopyTips.length * leavesPerTip;
  const leavesInst = new THREE.InstancedMesh(leafGeo, options.leafMat, totalLeaves);
  leavesInst.castShadow = true;
  leavesInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let idx = 0;
  canopyTips.forEach((tip) => {
    for (let l = 0; l < leavesPerTip; l++) {
      const r = (0.06 + Math.pow(rand(), 0.72) * 0.78) * scale;
      const theta = rand() * Math.PI * 2;
      const phi = (rand() - 0.32) * Math.PI * 0.85;
      dummy.position.set(
        tip.x + Math.cos(theta) * Math.cos(phi) * r,
        tip.y + Math.sin(phi) * r * 0.68,
        tip.z + Math.sin(theta) * Math.cos(phi) * r,
      );
      dummy.rotation.set(
        (rand() - 0.5) * 1.6,
        rand() * Math.PI * 2,
        (rand() - 0.5) * 1.6,
      );
      const s = 0.7 + rand() * 0.65;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      leavesInst.setMatrixAt(idx, dummy.matrix);

      // Rich natural silver-olive Mediterranean foliage variation
      color.setHSL(0.24 + (rand() - 0.5) * 0.05, 0.2 + rand() * 0.1, 0.22 + rand() * 0.15);
      leavesInst.setColorAt(idx, color);
      idx++;
    }
  });
  leavesInst.instanceMatrix.needsUpdate = true;
  if (leavesInst.instanceColor) leavesInst.instanceColor.needsUpdate = true;

  tree.add(leavesInst);
  return tree;
}
