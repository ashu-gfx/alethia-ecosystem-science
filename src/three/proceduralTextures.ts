import * as THREE from 'three';
import { fbm3D, ridged3D, seededRandom } from './noise';

export interface ProceduralTexturePack {
  rockAlbedo: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  rockRoughness: THREE.CanvasTexture;
  soilAlbedo: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  fernLeafMap: THREE.CanvasTexture;
  sporeSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Granite / Slate Rock Albedo, Bump & Roughness
  const rockSize = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = rockSize;
  albedoCanvas.height = rockSize;
  const albedoCtx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = rockSize;
  bumpCanvas.height = rockSize;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = rockSize;
  roughCanvas.height = rockSize;
  const roughCtx = roughCanvas.getContext('2d')!;

  const albedoData = albedoCtx.createImageData(rockSize, rockSize);
  const bumpData = bumpCtx.createImageData(rockSize, rockSize);
  const roughData = roughCtx.createImageData(rockSize, rockSize);

  const rand = seededRandom(4291);

  for (let y = 0; y < rockSize; y++) {
    for (let x = 0; x < rockSize; x++) {
      const idx = (y * rockSize + x) * 4;
      const nx = (x / rockSize) * 7.5;
      const ny = (y / rockSize) * 7.5;

      const base = fbm3D(nx, ny, 1.3, 4) * 0.5 + 0.5;
      const ridge = ridged3D(nx * 1.4, ny * 1.4, 3.7, 4);
      const micro = fbm3D(nx * 6.0, ny * 6.0, 9.2, 2) * 0.5 + 0.5;
      const grain = (rand() - 0.5) * 0.14;

      // Cool mineral slate palette with dark fissures and quartz highlights
      const heightVal = Math.min(1, Math.max(0, base * 0.45 + ridge * 0.45 + micro * 0.18 + grain));
      const shade = 48 + heightVal * 155;

      albedoData.data[idx] = Math.min(255, Math.max(0, shade * 0.94));
      albedoData.data[idx + 1] = Math.min(255, Math.max(0, shade * 0.97));
      albedoData.data[idx + 2] = Math.min(255, Math.max(0, shade * 1.04));
      albedoData.data[idx + 3] = 255;

      const bumpByte = Math.round(heightVal * 255);
      bumpData.data[idx] = bumpByte;
      bumpData.data[idx + 1] = bumpByte;
      bumpData.data[idx + 2] = bumpByte;
      bumpData.data[idx + 3] = 255;

      const roughByte = Math.round((0.58 + (1 - heightVal) * 0.38) * 255);
      roughData.data[idx] = roughByte;
      roughData.data[idx + 1] = roughByte;
      roughData.data[idx + 2] = roughByte;
      roughData.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoData, 0, 0);
  bumpCtx.putImageData(bumpData, 0, 0);
  roughCtx.putImageData(roughData, 0, 0);

  const rockAlbedo = new THREE.CanvasTexture(albedoCanvas);
  rockAlbedo.colorSpace = THREE.SRGBColorSpace;
  rockAlbedo.wrapS = rockAlbedo.wrapT = THREE.RepeatWrapping;
  rockAlbedo.repeat.set(2, 2);
  rockAlbedo.anisotropy = anisotropy;

  const rockBump = new THREE.CanvasTexture(bumpCanvas);
  rockBump.wrapS = rockBump.wrapT = THREE.RepeatWrapping;
  rockBump.repeat.set(2, 2);
  rockBump.anisotropy = anisotropy;

  const rockRoughness = new THREE.CanvasTexture(roughCanvas);
  rockRoughness.wrapS = rockRoughness.wrapT = THREE.RepeatWrapping;
  rockRoughness.repeat.set(2, 2);
  rockRoughness.anisotropy = anisotropy;

  // 2. Macro Volcanic Soil & Pebble Texture
  const soilSize = 512;
  const soilCanvas = document.createElement('canvas');
  soilCanvas.width = soilSize;
  soilCanvas.height = soilSize;
  const soilCtx = soilCanvas.getContext('2d')!;

  const soilBumpCanvas = document.createElement('canvas');
  soilBumpCanvas.width = soilSize;
  soilBumpCanvas.height = soilSize;
  const soilBumpCtx = soilBumpCanvas.getContext('2d')!;

  const soilData = soilCtx.createImageData(soilSize, soilSize);
  const soilBumpData = soilBumpCtx.createImageData(soilSize, soilSize);

  for (let y = 0; y < soilSize; y++) {
    for (let x = 0; x < soilSize; x++) {
      const idx = (y * soilSize + x) * 4;
      const nx = (x / soilSize) * 14.0;
      const ny = (y / soilSize) * 14.0;
      const n = fbm3D(nx, ny, 4.1, 3) * 0.5 + 0.5;
      const grit = (rand() - 0.5) * 0.25;
      const val = Math.min(1, Math.max(0, n * 0.72 + grit + 0.1));

      const c = 14 + val * 44;
      soilData.data[idx] = c * 0.9;
      soilData.data[idx + 1] = c * 0.96;
      soilData.data[idx + 2] = c * 1.15;
      soilData.data[idx + 3] = 255;

      const b = Math.round(val * 255);
      soilBumpData.data[idx] = b;
      soilBumpData.data[idx + 1] = b;
      soilBumpData.data[idx + 2] = b;
      soilBumpData.data[idx + 3] = 255;
    }
  }
  soilCtx.putImageData(soilData, 0, 0);
  soilBumpCtx.putImageData(soilBumpData, 0, 0);

  const soilAlbedo = new THREE.CanvasTexture(soilCanvas);
  soilAlbedo.colorSpace = THREE.SRGBColorSpace;
  soilAlbedo.wrapS = soilAlbedo.wrapT = THREE.RepeatWrapping;
  soilAlbedo.repeat.set(6, 6);
  soilAlbedo.anisotropy = anisotropy;

  const soilBump = new THREE.CanvasTexture(soilBumpCanvas);
  soilBump.wrapS = soilBump.wrapT = THREE.RepeatWrapping;
  soilBump.repeat.set(6, 6);
  soilBump.anisotropy = anisotropy;

  // 3. Cobalt Fern Leaf Texture (botanical gradient + pinnate venation)
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 512;
  const leafCtx = leafCanvas.getContext('2d')!;

  const grad = leafCtx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0, '#071f66');
  grad.addColorStop(0.45, '#0e47d4');
  grad.addColorStop(0.82, '#2274ff');
  grad.addColorStop(1, '#6eb4ff');
  leafCtx.fillStyle = grad;
  leafCtx.fillRect(0, 0, 256, 512);

  // Midrib vein
  leafCtx.strokeStyle = 'rgba(155, 208, 255, 0.65)';
  leafCtx.lineWidth = 4;
  leafCtx.beginPath();
  leafCtx.moveTo(128, 512);
  leafCtx.lineTo(128, 12);
  leafCtx.stroke();

  // Lateral veins
  leafCtx.lineWidth = 1.5;
  leafCtx.strokeStyle = 'rgba(120, 185, 255, 0.35)';
  for (let y = 480; y > 24; y -= 18) {
    const spread = Math.sin((y / 512) * Math.PI) * 115;
    leafCtx.beginPath();
    leafCtx.moveTo(128, y);
    leafCtx.quadraticCurveTo(128 - spread * 0.5, y - 8, 128 - spread, y - 22);
    leafCtx.stroke();

    leafCtx.beginPath();
    leafCtx.moveTo(128, y);
    leafCtx.quadraticCurveTo(128 + spread * 0.5, y - 8, 128 + spread, y - 22);
    leafCtx.stroke();
  }

  const fernLeafMap = new THREE.CanvasTexture(leafCanvas);
  fernLeafMap.colorSpace = THREE.SRGBColorSpace;
  fernLeafMap.anisotropy = anisotropy;

  // 4. Soft Spore / Mist Radial Sprite
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 128;
  spriteCanvas.height = 128;
  const sCtx = spriteCanvas.getContext('2d')!;
  const rad = sCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  rad.addColorStop(0, 'rgba(220, 240, 255, 1.0)');
  rad.addColorStop(0.25, 'rgba(56, 148, 255, 0.85)');
  rad.addColorStop(0.6, 'rgba(18, 86, 235, 0.25)');
  rad.addColorStop(1, 'rgba(5, 20, 80, 0.0)');
  sCtx.fillStyle = rad;
  sCtx.fillRect(0, 0, 128, 128);

  const sporeSprite = new THREE.CanvasTexture(spriteCanvas);
  sporeSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    rockAlbedo,
    rockBump,
    rockRoughness,
    soilAlbedo,
    soilBump,
    fernLeafMap,
    sporeSprite,
    dispose: () => {
      rockAlbedo.dispose();
      rockBump.dispose();
      rockRoughness.dispose();
      soilAlbedo.dispose();
      soilBump.dispose();
      fernLeafMap.dispose();
      sporeSprite.dispose();
    },
  };
}
