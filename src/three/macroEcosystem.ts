import * as THREE from 'three';
import { fbm3D, seededRandom } from './noise';
import { ProceduralTexturePack } from './proceduralTextures';

export interface MacroHotspotAnchor {
  id: 'biodiversity' | 'carbon' | 'ledger';
  worldPosition: THREE.Vector3;
  code: string;
  title: string;
  metric: string;
  detail: string;
}

export interface MacroEcosystemController {
  root: THREE.Group;
  anchors: MacroHotspotAnchor[];
  update: (time: number, macroProgress: number, pointerX: number, pointerY: number) => void;
  dispose: () => void;
}

function createPinnateLeafletGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.14, 0.42, 3, 6);
  geo.translate(0, 0.21, 0);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / 0.42, 0, 1);

    // Botanical pinnate silhouette: rounded base tapering gracefully to an organic tip
    const envelope = Math.sin(Math.pow(t, 0.58) * Math.PI);
    const serration = 1.0 + Math.sin(t * 28.0) * 0.07;
    pos.setX(i, x * Math.max(0.05, envelope * serration));

    // Curved downward droop + midrib fold
    const droop = Math.pow(t, 1.75) * 0.14;
    const midrib = Math.abs(x) * 0.28;
    pos.setZ(i, droop - midrib);
  }

  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function createMossFilamentGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.018, 0.115, 1, 3);
  geo.translate(0, 0.0575, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / 0.115, 0, 1);
    pos.setX(i, x * (1.0 - t * 0.85));
    pos.setZ(i, Math.pow(t, 1.6) * 0.025);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function createMacroEcosystem(
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean
): MacroEcosystemController {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const rand = seededRandom(5519);

  // 1. Dark Volcanic Soil & Gravel Ground Plane (matches 00:05-00:06)
  const groundGeo = new THREE.PlaneGeometry(28, 26, 84, 84);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;

  const groundHeightAt = (x: number, z: number): number => {
    const n1 = fbm3D(x * 0.35, 0.5, z * 0.35, 3) * 0.28;
    const n2 = fbm3D(x * 1.4, 1.2, z * 1.4, 2) * 0.06;
    return -0.58 + n1 + n2;
  };

  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    gPos.setY(i, groundHeightAt(x, z));
  }
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: textures.soilAlbedo,
    bumpMap: textures.soilBump,
    bumpScale: 0.06,
    roughness: 0.92,
    metalness: 0.05,
    color: new THREE.Color('#6a7180'),
  });
  disposables.push(groundGeo, groundMat);

  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = !isSoftwareGl;
  root.add(groundMesh);

  // Scattered dark basalt pebbles & mineral chips across the foreground
  const pebbleCount = isSoftwareGl ? 220 : 420;
  const pebbleGeo = new THREE.DodecahedronGeometry(0.055, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    map: textures.rockAlbedo,
    roughness: 0.78,
    metalness: 0.12,
    color: new THREE.Color('#3c4352'),
  });
  disposables.push(pebbleGeo, pebbleMat);

  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < pebbleCount; i++) {
    const px = (rand() - 0.5) * 11.5;
    const pz = -5.5 + rand() * 8.2;
    const py = groundHeightAt(px, pz) + 0.012;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    dummy.scale.set(0.5 + rand() * 1.4, 0.35 + rand() * 0.7, 0.5 + rand() * 1.4);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  root.add(pebbleInst);

  // 2. Hero Foreground Left Cobalt Fern Plant (matches 00:05-00:06 left silhouette)
  const fernGroup = new THREE.Group();
  const fernBaseX = -1.52;
  const fernBaseZ = 1.42;
  fernGroup.position.set(fernBaseX, groundHeightAt(fernBaseX, fernBaseZ) - 0.02, fernBaseZ);
  root.add(fernGroup);

  const stemMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0c3bb0'),
    roughness: 0.35,
    metalness: 0.05,
    clearcoat: 0.6,
  });
  const leafletMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1c6cff'),
    map: textures.fernLeafMap,
    roughness: 0.24,
    metalness: 0.05,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
    sheen: 0.7,
    sheenColor: new THREE.Color('#7ec2ff'),
    emissive: new THREE.Color('#082a7a'),
    emissiveIntensity: 0.42,
    side: THREE.DoubleSide,
  });
  const leafletGeo = createPinnateLeafletGeometry();
  disposables.push(stemMat, leafletMat, leafletGeo);

  const frondNodes: Array<{ group: THREE.Group; phase: number; swayAmp: number }> = [];

  const createFernRosette = (
    parent: THREE.Group,
    offset: THREE.Vector3,
    scaleFactor: number,
    frondCount: number
  ) => {
    const rosette = new THREE.Group();
    rosette.position.copy(offset);
    rosette.scale.setScalar(scaleFactor);
    parent.add(rosette);

    for (let f = 0; f < frondCount; f++) {
      const frondGroup = new THREE.Group();
      const yaw = (f / frondCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      frondGroup.rotation.y = yaw;

      const archReach = 0.65 + rand() * 0.45;
      const archHeight = 0.72 + rand() * 0.42;

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(archReach * 0.25, archHeight * 0.65, 0),
        new THREE.Vector3(archReach * 0.68, archHeight * 0.98, 0),
        new THREE.Vector3(archReach * 1.05, archHeight * 0.72, 0),
      ]);

      const stemGeo = new THREE.TubeGeometry(curve, 16, 0.016, 6, false);
      disposables.push(stemGeo);
      const stemMesh = new THREE.Mesh(stemGeo, stemMat);
      stemMesh.castShadow = !isSoftwareGl;
      frondGroup.add(stemMesh);

      // Add paired pinnate leaflets along the upper 75% of each frond curve
      const pairs = 9;
      for (let p = 0; p < pairs; p++) {
        const t = 0.26 + (p / (pairs - 1)) * 0.71;
        const pt = curve.getPoint(t);
        const tangent = curve.getTangent(t);
        const leafScale = Math.sin(((p + 1) / (pairs + 0.5)) * Math.PI) * 0.9 + 0.22;

        [-1, 1].forEach((side) => {
          const leaf = new THREE.Mesh(leafletGeo, leafletMat);
          leaf.position.copy(pt);
          leaf.rotation.set(
            side * 0.88 + (rand() - 0.5) * 0.1,
            side * 0.28 + Math.atan2(-tangent.z, tangent.x),
            -0.32 + (1 - t) * 0.25
          );
          leaf.scale.set(leafScale * 0.75, leafScale, leafScale);
          leaf.castShadow = !isSoftwareGl;
          frondGroup.add(leaf);
        });
      }

      // Terminal tip leaflet
      const tipPt = curve.getPoint(0.99);
      const tipLeaf = new THREE.Mesh(leafletGeo, leafletMat);
      tipLeaf.position.copy(tipPt);
      tipLeaf.rotation.set(0, 0, -Math.PI * 0.42);
      tipLeaf.scale.setScalar(0.55);
      frondGroup.add(tipLeaf);

      rosette.add(frondGroup);
      frondNodes.push({
        group: frondGroup,
        phase: rand() * Math.PI * 2,
        swayAmp: 0.028 + rand() * 0.02,
      });
    }
  };

  // Main hero fern + two low side rosettes
  createFernRosette(fernGroup, new THREE.Vector3(0, 0, 0), 1.15, 7);
  createFernRosette(fernGroup, new THREE.Vector3(-0.78, -0.08, -0.75), 0.65, 5);
  createFernRosette(fernGroup, new THREE.Vector3(0.55, -0.1, 0.55), 0.48, 4);

  // 3. Velvety Cobalt-Blue Moss Mounds (matches 00:05-00:06 right & midground mounds)
  const mossMoundConfigs = [
    { x: 1.38, z: 1.75, rx: 0.95, ry: 0.34, rz: 0.78, filaments: isSoftwareGl ? 620 : 1150 }, // Foreground right
    { x: 2.25, z: -1.45, rx: 1.15, ry: 0.38, rz: 0.9, filaments: isSoftwareGl ? 420 : 800 }, // Midground right
    { x: 0.58, z: -2.05, rx: 0.85, ry: 0.3, rz: 0.72, filaments: isSoftwareGl ? 320 : 620 }, // Midground center
    { x: -0.95, z: -3.15, rx: 1.05, ry: 0.32, rz: 0.85, filaments: isSoftwareGl ? 240 : 480 }, // Background left
    { x: 3.35, z: -2.85, rx: 1.25, ry: 0.36, rz: 0.95, filaments: isSoftwareGl ? 240 : 480 }, // Background far right
  ];

  const moundCoreMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#08236e'),
    roughness: 0.85,
    metalness: 0.04,
    sheen: 0.85,
    sheenColor: new THREE.Color('#3b8eff'),
  });
  const filamentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1f6fff'),
    roughness: 0.42,
    metalness: 0.05,
    sheen: 0.7,
    sheenColor: new THREE.Color('#8ec8ff'),
    emissive: new THREE.Color('#072368'),
    emissiveIntensity: 0.38,
    side: THREE.DoubleSide,
  });
  const filamentGeo = createMossFilamentGeometry();
  disposables.push(moundCoreMat, filamentMat, filamentGeo);

  const totalFilaments = mossMoundConfigs.reduce((acc, m) => acc + m.filaments, 0);
  const filamentInst = new THREE.InstancedMesh(filamentGeo, filamentMat, totalFilaments);
  const tmpColor = new THREE.Color();
  const upVec = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  let fIdx = 0;

  mossMoundConfigs.forEach((m) => {
    const moundGeo = new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const mPos = moundGeo.attributes.position;
    for (let i = 0; i < mPos.count; i++) {
      const vx = mPos.getX(i) * m.rx;
      const vy = mPos.getY(i) * m.ry;
      const vz = mPos.getZ(i) * m.rz;
      const bump = 1.0 + fbm3D(vx * 2.2 + m.x, vy * 2.2, vz * 2.2 + m.z, 2) * 0.18;
      mPos.setXYZ(i, vx * bump, vy * bump, vz * bump);
    }
    moundGeo.computeVertexNormals();
    disposables.push(moundGeo);

    const baseY = groundHeightAt(m.x, m.z) - 0.04;
    const moundMesh = new THREE.Mesh(moundGeo, moundCoreMat);
    moundMesh.position.set(m.x, baseY, m.z);
    moundMesh.receiveShadow = !isSoftwareGl;
    root.add(moundMesh);

    // Populate plush velvety moss filaments over the upper surface of the mound
    for (let k = 0; k < m.filaments && fIdx < totalFilaments; k++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(1 - rand() * 0.88); // concentrate on upper dome
      const nx = Math.sin(phi) * Math.cos(theta);
      const ny = Math.cos(phi);
      const nz = Math.sin(phi) * Math.sin(theta);

      const px = m.x + nx * m.rx * 0.96;
      const py = baseY + ny * m.ry * 0.96;
      const pz = m.z + nz * m.rz * 0.96;

      const normal = new THREE.Vector3(nx / m.rx, ny / m.ry, nz / m.rz).normalize();
      quat.setFromUnitVectors(upVec, normal);

      dummy.position.set(px, py, pz);
      dummy.quaternion.copy(quat);
      dummy.rotateY(rand() * Math.PI * 2);
      dummy.rotateX((rand() - 0.5) * 0.35);
      const s = 0.72 + rand() * 0.78;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      filamentInst.setMatrixAt(fIdx, dummy.matrix);

      tmpColor.setHSL(0.59 + (rand() - 0.5) * 0.035, 0.9, 0.38 + rand() * 0.24);
      filamentInst.setColorAt(fIdx, tmpColor);
      fIdx++;
    }
  });

  filamentInst.instanceMatrix.needsUpdate = true;
  if (filamentInst.instanceColor) filamentInst.instanceColor.needsUpdate = true;
  filamentInst.computeBoundingSphere();
  root.add(filamentInst);

  // 4. Floating Macro Spores / Dust Motes
  const dustCount = 150;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (rand() - 0.5) * 8;
    dustPos[i * 3 + 1] = -0.3 + rand() * 2.4;
    dustPos[i * 3 + 2] = -3.5 + rand() * 6.5;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.055,
    map: textures.sporeSprite,
    color: new THREE.Color('#7ec2ff'),
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(dustGeo, dustMat);
  const dust = new THREE.Points(dustGeo, dustMat);
  root.add(dust);

  // Interactive 3D Anchors for Scene 3 Macro Ecosystem (matches 00:06 pins)
  const anchors: MacroHotspotAnchor[] = [
    {
      id: 'biodiversity',
      worldPosition: new THREE.Vector3(-1.18, 0.08, 1.55),
      code: '01',
      title: 'BIODIVERSITY INDEX',
      metric: '94.2 Species Richness Score',
      detail: 'Canopy structure, vascular fern density, and micro-habitat health quantified via multispectral telemetry.',
    },
    {
      id: 'carbon',
      worldPosition: new THREE.Vector3(1.15, -0.18, 1.72),
      code: '02',
      title: 'SOIL & MOSS CARBON',
      metric: '18.6 tCO₂e / ha / yr',
      detail: 'Direct bryophyte biomass & mineral soil carbon flux verified against longitudinal core samples.',
    },
    {
      id: 'ledger',
      worldPosition: new THREE.Vector3(2.15, -0.05, -1.35),
      code: '03',
      title: 'VERIFIABLE LEDGER',
      metric: 'Audit-Ready Compliance',
      detail: 'Cryptographically signed ecological measurements anchored on-chain for CSRD, TNFD, and ESG disclosure.',
    },
  ];

  return {
    root,
    anchors,
    update: (time: number, macroProgress: number, pointerX: number, pointerY: number) => {
      // Gentle living botanical wind sway
      for (let i = 0; i < frondNodes.length; i++) {
        const f = frondNodes[i];
        f.group.rotation.z = Math.sin(time * 1.15 + f.phase) * f.swayAmp;
        f.group.rotation.x = Math.cos(time * 0.85 + f.phase) * f.swayAmp * 0.6;
      }

      dust.rotation.y = time * 0.025;
      // Subtle scene parallax on mouse hover
      root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, pointerX * 0.045, 0.06);
      root.position.y = THREE.MathUtils.lerp(root.position.y, -pointerY * 0.03 + macroProgress * 0.08, 0.06);
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
