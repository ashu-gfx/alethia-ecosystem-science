import * as THREE from 'three';
import { fbm3D, ridged3D, seededRandom } from './noise';
import { ProceduralTexturePack } from './proceduralTextures';

export interface RockHotspotAnchor {
  id: 'impact' | 'experience' | 'provenance';
  localPosition: THREE.Vector3;
  title: string;
  subtitle: string;
  metric: string;
  detail: string;
}

export interface RockIslandController {
  root: THREE.Group;
  heroGroup: THREE.Group;
  satelliteGroup: THREE.Group;
  satellites: Array<{
    mesh: THREE.Group;
    basePos: THREE.Vector3;
    driftSpeed: number;
    driftAmp: number;
    rotSpeed: THREE.Vector3;
    phase: number;
  }>;
  hotspotAnchors: RockHotspotAnchor[];
  update: (time: number, scrollProgress: number, pointerX: number, pointerY: number) => void;
  dispose: () => void;
}

function createSculptedRockGeometry(
  radius: number,
  detail: number,
  seedOffset: number,
  flattenTop: boolean
): {
  geometry: THREE.BufferGeometry;
  floraSites: Array<{ pos: THREE.Vector3; normal: THREE.Vector3; ridge: number }>;
} {
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const posAttr = geometry.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const floraSites: Array<{ pos: THREE.Vector3; normal: THREE.Vector3; ridge: number }> = [];

  const v = new THREE.Vector3();
  const dir = new THREE.Vector3();

  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    dir.copy(v).normalize();

    // Multi-scale geological sculpting: broad massing + sharp ridged crags + strata
    const macro = fbm3D(dir.x * 1.45 + seedOffset, dir.y * 1.45 - seedOffset, dir.z * 1.45, 4);
    const ridge = ridged3D(dir.x * 2.6 + seedOffset * 1.7, dir.y * 2.6, dir.z * 2.6 - seedOffset, 4);
    const strata = Math.sin(dir.y * 9.0 + macro * 3.5) * 0.055;

    let disp = 1.0 + macro * 0.34 + (ridge - 0.45) * 0.36 + strata;

    // Sculpt a dramatic craggy shelf/basin near the upper hemisphere like the reference boulder
    if (flattenTop) {
      // Taper bottom slightly into an inverted geological keel
      if (dir.y < -0.1) {
        disp *= 0.88 + 0.14 * (1 + dir.y);
      }
      // Subtle asymmetric central crest & amphitheater basin
      const basin = Math.exp(-((dir.x - 0.12) ** 2 + (dir.z - 0.18) ** 2) * 3.2);
      if (dir.y > 0.15) {
        disp -= basin * 0.14;
      }
      // Broaden horizontally slightly
      v.x *= 1.16;
      v.z *= 1.08;
      v.y *= 0.86;
    }

    v.multiplyScalar(disp);
    posAttr.setXYZ(i, v.x, v.y, v.z);

    // Geological vertex coloring: deep charcoal crevices to cool slate-quartz crests
    const shade = THREE.MathUtils.clamp(0.22 + ridge * 0.52 + (macro + 0.4) * 0.38, 0.12, 0.96);
    colors[i * 3] = shade * 0.92;
    colors[i * 3 + 1] = shade * 0.95;
    colors[i * 3 + 2] = Math.min(1.0, shade * 1.04);
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  // Sample upward & rim-facing vertices for cobalt-blue botanical colonization
  const normAttr = geometry.attributes.normal;
  const rand = seededRandom(Math.round(seedOffset * 1000) + 17);

  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i);
    dir.fromBufferAttribute(normAttr, i);

    const upwardness = dir.y * 0.72 + dir.z * 0.28;
    const patchNoise = fbm3D(v.x * 1.8 + 4.1, v.y * 1.8, v.z * 1.8 - 2.3, 3);

    if (flattenTop && upwardness > 0.24 && patchNoise > -0.14 && rand() > 0.25) {
      floraSites.push({
        pos: v.clone(),
        normal: dir.clone().normalize(),
        ridge: patchNoise,
      });
    } else if (!flattenTop && upwardness > 0.35 && patchNoise > 0.05 && rand() > 0.55) {
      floraSites.push({
        pos: v.clone(),
        normal: dir.clone().normalize(),
        ridge: patchNoise,
      });
    }
  }

  return { geometry, floraSites };
}

function createCurvedBladeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.085, 0.36, 2, 5);
  geo.translate(0, 0.18, 0);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp(y / 0.36, 0, 1); // 0 at base, 1 at tip

    // Taper width smoothly into a sharp botanical tip
    const widthScale = Math.sin(Math.pow(t, 0.65) * Math.PI) * 1.15;
    pos.setX(i, x * Math.max(0.06, widthScale));

    // Graceful outward botanical arch + slight midrib crease
    const arch = Math.pow(t, 1.8) * 0.14;
    const crease = Math.abs(x) * 0.25;
    pos.setZ(i, arch - crease);
  }

  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function createRockIslandSystem(
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean
): RockIslandController {
  const root = new THREE.Group();
  const heroGroup = new THREE.Group();
  const satelliteGroup = new THREE.Group();
  root.add(heroGroup);
  root.add(satelliteGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  // Shared PBR Granite Material
  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.rockAlbedo,
    bumpMap: textures.rockBump,
    bumpScale: 0.09,
    roughnessMap: textures.rockRoughness,
    roughness: 0.88,
    metalness: 0.08,
    vertexColors: true,
    flatShading: false,
  });
  disposables.push(rockMat);

  // Shared Cobalt-Blue Botanical Materials
  const mossMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1358eb'),
    roughness: 0.68,
    metalness: 0.05,
    sheen: 0.75,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#66adff'),
    emissive: new THREE.Color('#041b5c'),
    emissiveIntensity: 0.32,
  });
  disposables.push(mossMat);

  const fernBladeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1e6bff'),
    map: textures.fernLeafMap,
    roughness: 0.3,
    metalness: 0.06,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
    sheen: 0.45,
    sheenColor: new THREE.Color('#80c4ff'),
    emissive: new THREE.Color('#082a7a'),
    emissiveIntensity: 0.36,
    side: THREE.DoubleSide,
  });
  disposables.push(fernBladeMat);

  const sporeTipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#7bc0ff'),
    emissive: new THREE.Color('#2c8cff'),
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.1,
  });
  disposables.push(sporeTipMat);

  const stalkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#1848a8'),
    roughness: 0.6,
  });
  disposables.push(stalkMat);

  // 1. Build Central Hero Rock Island
  const heroDetail = isSoftwareGl ? 4 : 5;
  const { geometry: heroGeo, floraSites } = createSculptedRockGeometry(1.92, heroDetail, 2.35, true);
  disposables.push(heroGeo);

  const heroRock = new THREE.Mesh(heroGeo, rockMat);
  heroRock.castShadow = !isSoftwareGl;
  heroRock.receiveShadow = !isSoftwareGl;
  heroGroup.add(heroRock);

  // 2. Colonize Hero Rock with Cobalt Moss Cushions, Fern Rosettes & Spore Stalks
  const rand = seededRandom(9012);
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  const tmpColor = new THREE.Color();

  // Moss cushions
  const mossCount = Math.min(isSoftwareGl ? 320 : 560, floraSites.length);
  const mossGeo = new THREE.IcosahedronGeometry(0.11, 1);
  disposables.push(mossGeo);
  const mossInst = new THREE.InstancedMesh(mossGeo, mossMat, mossCount);
  mossInst.castShadow = false;
  mossInst.receiveShadow = !isSoftwareGl;

  for (let i = 0; i < mossCount; i++) {
    const site = floraSites[Math.floor((i / mossCount) * floraSites.length)];
    dummy.position.copy(site.pos).addScaledVector(site.normal, 0.015);
    quat.setFromUnitVectors(upVec, site.normal);
    dummy.quaternion.copy(quat);
    dummy.rotateY(rand() * Math.PI * 2);
    const s = 0.65 + rand() * 1.15;
    dummy.scale.set(s * 1.25, s * 0.55, s * 1.25);
    dummy.updateMatrix();
    mossInst.setMatrixAt(i, dummy.matrix);

    tmpColor.setHSL(0.6 + (rand() - 0.5) * 0.035, 0.88, 0.34 + rand() * 0.22);
    mossInst.setColorAt(i, tmpColor);
  }
  mossInst.instanceMatrix.needsUpdate = true;
  if (mossInst.instanceColor) mossInst.instanceColor.needsUpdate = true;
  mossInst.computeBoundingSphere();
  heroGroup.add(mossInst);

  // Fern & succulent rosette blades
  const rosetteSites = floraSites.filter((_, idx) => idx % 3 === 0);
  const bladesPerRosette = 6;
  const maxBlades = Math.min(isSoftwareGl ? 600 : 1080, rosetteSites.length * bladesPerRosette);
  const bladeGeo = createCurvedBladeGeometry();
  disposables.push(bladeGeo);

  const bladeInst = new THREE.InstancedMesh(bladeGeo, fernBladeMat, maxBlades);
  let bladeIdx = 0;

  for (let r = 0; r < rosetteSites.length && bladeIdx < maxBlades; r++) {
    const site = rosetteSites[r];
    const baseTilt = new THREE.Quaternion().setFromUnitVectors(upVec, site.normal);
    const rosetteScale = 0.6 + rand() * 0.95;

    for (let b = 0; b < bladesPerRosette && bladeIdx < maxBlades; b++) {
      dummy.position.copy(site.pos).addScaledVector(site.normal, 0.02);
      dummy.quaternion.copy(baseTilt);
      dummy.rotateY((b / bladesPerRosette) * Math.PI * 2 + rand() * 0.35);
      dummy.rotateX(0.32 + rand() * 0.58);
      const s = rosetteScale * (0.75 + rand() * 0.5);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      bladeInst.setMatrixAt(bladeIdx, dummy.matrix);

      tmpColor.setHSL(0.59 + (rand() - 0.5) * 0.04, 0.92, 0.44 + rand() * 0.2);
      bladeInst.setColorAt(bladeIdx, tmpColor);
      bladeIdx++;
    }
  }
  bladeInst.count = bladeIdx;
  bladeInst.instanceMatrix.needsUpdate = true;
  if (bladeInst.instanceColor) bladeInst.instanceColor.needsUpdate = true;
  bladeInst.computeBoundingSphere();
  heroGroup.add(bladeInst);

  // Delicate slender spore stalks with glowing blue buds along the upper rim (00:00, 00:03)
  const stalkSites = floraSites.filter((s) => s.pos.y > 0.45 && rand() > 0.68).slice(0, 75);
  const stalkGeo = new THREE.CylinderGeometry(0.005, 0.009, 0.24, 5);
  stalkGeo.translate(0, 0.12, 0);
  const budGeo = new THREE.SphereGeometry(0.022, 7, 7);
  disposables.push(stalkGeo, budGeo);

  const stalkInst = new THREE.InstancedMesh(stalkGeo, stalkMat, stalkSites.length);
  const budInst = new THREE.InstancedMesh(budGeo, sporeTipMat, stalkSites.length);

  for (let i = 0; i < stalkSites.length; i++) {
    const site = stalkSites[i];
    const len = 0.75 + rand() * 0.85;
    quat.setFromUnitVectors(upVec, site.normal);

    dummy.position.copy(site.pos).addScaledVector(site.normal, 0.01);
    dummy.quaternion.copy(quat);
    dummy.rotateX((rand() - 0.5) * 0.35);
    dummy.rotateZ((rand() - 0.5) * 0.35);
    dummy.scale.set(1, len, 1);
    dummy.updateMatrix();
    stalkInst.setMatrixAt(i, dummy.matrix);

    const tipPos = new THREE.Vector3(0, 0.24 * len, 0).applyQuaternion(dummy.quaternion).add(dummy.position);
    dummy.position.copy(tipPos);
    dummy.scale.setScalar(0.75 + rand() * 0.6);
    dummy.updateMatrix();
    budInst.setMatrixAt(i, dummy.matrix);
  }
  stalkInst.instanceMatrix.needsUpdate = true;
  budInst.instanceMatrix.needsUpdate = true;
  stalkInst.computeBoundingSphere();
  budInst.computeBoundingSphere();
  heroGroup.add(stalkInst);
  heroGroup.add(budInst);

  // 3. Satellite Floating Rock Fragments (matching 00:00-00:03 composition)
  const satelliteConfigs = [
    { pos: new THREE.Vector3(-3.35, -1.42, 1.95), radius: 0.62, seed: 5.1, speed: 0.55, amp: 0.14 },
    { pos: new THREE.Vector3(3.65, 1.55, -1.65), radius: 0.44, seed: 8.4, speed: 0.42, amp: 0.18 },
    { pos: new THREE.Vector3(3.15, -1.52, 2.25), radius: 0.58, seed: 11.7, speed: 0.62, amp: 0.12 },
    { pos: new THREE.Vector3(-4.1, 1.25, -2.8), radius: 0.36, seed: 15.2, speed: 0.35, amp: 0.15 },
  ];

  const satellites: RockIslandController['satellites'] = [];
  const satMossGeo = new THREE.IcosahedronGeometry(0.06, 1);
  disposables.push(satMossGeo);

  satelliteConfigs.forEach((cfg, idx) => {
    const satGroup = new THREE.Group();
    const { geometry: satGeo, floraSites: satSites } = createSculptedRockGeometry(
      cfg.radius,
      3,
      cfg.seed,
      false
    );
    disposables.push(satGeo);

    const satMesh = new THREE.Mesh(satGeo, rockMat);
    satMesh.castShadow = !isSoftwareGl;
    satMesh.receiveShadow = !isSoftwareGl;
    satGroup.add(satMesh);

    if (satSites.length > 0) {
      const count = Math.min(28, satSites.length);
      const satMoss = new THREE.InstancedMesh(satMossGeo, mossMat, count);
      for (let i = 0; i < count; i++) {
        const s = satSites[i % satSites.length];
        dummy.position.copy(s.pos);
        quat.setFromUnitVectors(upVec, s.normal);
        dummy.quaternion.copy(quat);
        dummy.scale.setScalar(0.6 + rand() * 0.7);
        dummy.updateMatrix();
        satMoss.setMatrixAt(i, dummy.matrix);
      }
      satMoss.instanceMatrix.needsUpdate = true;
      satMoss.computeBoundingSphere();
      satGroup.add(satMoss);
    }

    satGroup.position.copy(cfg.pos);
    satGroup.rotation.set(idx * 0.7, idx * 1.1, idx * 0.4);
    satelliteGroup.add(satGroup);

    satellites.push({
      mesh: satGroup,
      basePos: cfg.pos.clone(),
      driftSpeed: cfg.speed,
      driftAmp: cfg.amp,
      rotSpeed: new THREE.Vector3(0.06 + idx * 0.02, 0.09 - idx * 0.015, 0.04),
      phase: idx * 1.6,
    });
  });

  // 4. Floating Bioluminescent Atmospheric Spores around the island
  const sporeCount = 240;
  const sporePos = new Float32Array(sporeCount * 3);
  for (let i = 0; i < sporeCount; i++) {
    sporePos[i * 3] = (rand() - 0.5) * 11;
    sporePos[i * 3 + 1] = (rand() - 0.5) * 7.5;
    sporePos[i * 3 + 2] = (rand() - 0.5) * 8;
  }
  const sporeGeo = new THREE.BufferGeometry();
  sporeGeo.setAttribute('position', new THREE.BufferAttribute(sporePos, 3));
  const sporeMat = new THREE.PointsMaterial({
    size: 0.085,
    map: textures.sporeSprite,
    color: new THREE.Color('#70b5ff'),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(sporeGeo, sporeMat);
  const sporePoints = new THREE.Points(sporeGeo, sporeMat);
  root.add(sporePoints);

  // Interactive 3D Hotspots anchored onto the Hero Rock Surface (matches 00:01)
  const hotspotAnchors: RockHotspotAnchor[] = [
    {
      id: 'impact',
      localPosition: new THREE.Vector3(0.18, 0.62, 1.38),
      title: 'IMPACT',
      subtitle: 'Ecosystem Baseline',
      metric: '+98.4% Verification Confidence',
      detail: 'High-resolution biodiversity and soil carbon baselines verified against peer-reviewed ecological models.',
    },
    {
      id: 'experience',
      localPosition: new THREE.Vector3(1.18, 0.28, 1.05),
      title: 'EXPERIENCE',
      subtitle: 'Field-to-Ledger Telemetry',
      metric: '14.2M Data Points / km²',
      detail: 'Continuous multi-spectral remote sensing fused with in-situ botanical sampling and immutable audit trails.',
    },
    {
      id: 'provenance',
      localPosition: new THREE.Vector3(-0.78, 0.42, 1.15),
      title: 'PROVENANCE',
      subtitle: 'On-Chain Integrity',
      metric: 'ISO 14064 Ready',
      detail: 'Cryptographic provenance links raw ecological field observations directly to enterprise compliance reporting.',
    },
  ];

  // Initial Hero Framing: slightly right-of-center so left headline breathes cleanly
  heroGroup.position.set(0.65, -0.15, 0);
  heroGroup.rotation.set(0.24, -0.35, -0.06);

  return {
    root,
    heroGroup,
    satelliteGroup,
    satellites,
    hotspotAnchors,
    update: (time: number, scrollProgress: number, pointerX: number, pointerY: number) => {
      // Scene 1 (0.00 -> 0.22): Hero presentation on right-center
      // Scene 2 (0.22 -> 0.48): Rock sweeps center and rotates dynamically to reveal underside & crown
      // Scene 3 Dive (0.48 -> 0.64): Rock scales & opens past camera into portal
      const p12 = THREE.MathUtils.smoothstep(scrollProgress, 0.14, 0.42);
      const pDive = THREE.MathUtils.smoothstep(scrollProgress, 0.46, 0.64);

      const targetX = THREE.MathUtils.lerp(0.68, 0.0, p12);
      const targetY = THREE.MathUtils.lerp(-0.16, 0.04, p12) + Math.sin(time * 0.85) * 0.06;
      const targetZ = THREE.MathUtils.lerp(0, 0.45, p12) + pDive * 4.4;

      heroGroup.position.set(
        targetX + pointerX * 0.12 * (1 - pDive),
        targetY + pointerY * 0.09 * (1 - pDive),
        targetZ
      );

      // Dramatic 3D rotation matching 00:00 -> 00:02 -> 00:03
      const rotX = THREE.MathUtils.lerp(0.26, 2.35, p12) + pointerY * 0.14;
      const rotY = THREE.MathUtils.lerp(-0.32, 1.15, p12) + Math.sin(time * 0.35) * 0.06 + pointerX * 0.18;
      const rotZ = THREE.MathUtils.lerp(-0.06, 0.35, p12);

      heroGroup.rotation.set(rotX, rotY, rotZ);

      const heroScale = 1.0 + pDive * 1.45;
      heroGroup.scale.setScalar(heroScale);

      // Satellite rocks drift gently and sweep outward during Scene 2 & Dive
      const spreadOut = 1.0 + p12 * 0.52 + pDive * 2.1;
      for (let i = 0; i < satellites.length; i++) {
        const s = satellites[i];
        s.mesh.position.set(
          s.basePos.x * spreadOut + pointerX * 0.22,
          s.basePos.y * (1 + pDive * 1.2) + Math.sin(time * s.driftSpeed + s.phase) * s.driftAmp + pointerY * 0.16,
          s.basePos.z + pDive * 3.8
        );
        s.mesh.rotation.x += s.rotSpeed.x * 0.008;
        s.mesh.rotation.y += s.rotSpeed.y * 0.008;
      }

      sporePoints.rotation.y = time * 0.03;
      sporePoints.position.z = pDive * 3.0;
      sporeMat.opacity = Math.max(0, 0.72 * (1 - pDive * 0.85));
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
