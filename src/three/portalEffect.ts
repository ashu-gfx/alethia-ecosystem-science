import * as THREE from 'three';
import { seededRandom } from './noise';

export interface PortalEffectController {
  group: THREE.Group;
  update: (time: number, intensity: number) => void;
  dispose: () => void;
}

export function createPortalEffect(sporeTexture: THREE.Texture): PortalEffectController {
  const group = new THREE.Group();
  group.position.set(0, 0, 1.4);

  // Volumetric luminous blue portal refraction ring (matches 00:04 transition frame)
  const ringGeo = new THREE.PlaneGeometry(7.2, 7.2, 1, 1);
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        if (uIntensity <= 0.005) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float angle = atan(p.y, p.x);

        // Organic undulating portal edge
        float n1 = noise(vec2(angle * 3.5 + uTime * 0.9, r * 4.0 - uTime * 1.4));
        float n2 = noise(vec2(angle * 7.0 - uTime * 1.1, r * 7.5 + uTime * 0.8));
        float warp = (n1 * 0.65 + n2 * 0.35 - 0.5) * 0.24;

        float radiusTarget = mix(0.18, 0.82, uIntensity);
        float dist = abs((r + warp) - radiusTarget);

        // Bright sapphire/cyan rim + inner volumetric mist
        float ring = exp(-dist * 11.5);
        float innerMist = smoothstep(radiusTarget + 0.22, radiusTarget - 0.28, r + warp) * 0.48;
        float outerHalo = exp(-max(0.0, r - radiusTarget) * 4.2) * 0.65;

        vec3 deepBlue = vec3(0.04, 0.22, 0.72);
        vec3 electricBlue = vec3(0.16, 0.56, 1.0);
        vec3 iceCyan = vec3(0.68, 0.92, 1.0);

        vec3 col = mix(deepBlue, electricBlue, clamp(outerHalo + innerMist, 0.0, 1.0));
        col = mix(col, iceCyan, clamp(ring * 1.15, 0.0, 1.0));

        float alpha = (ring * 0.92 + innerMist * 0.4 + outerHalo * 0.35) * smoothstep(0.0, 0.22, uIntensity);
        alpha *= smoothstep(1.0, 0.78, r);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const portalPlane = new THREE.Mesh(ringGeo, ringMat);
  portalPlane.renderOrder = 20;
  group.add(portalPlane);

  // Secondary offset volumetric depth plane
  const ringMatBack = ringMat.clone();
  const portalBack = new THREE.Mesh(ringGeo, ringMatBack);
  portalBack.position.z = -0.8;
  portalBack.scale.setScalar(1.22);
  portalBack.renderOrder = 19;
  group.add(portalBack);

  // Radial burst spore particles for the dive-through tunnel
  const count = 420;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const rand = seededRandom(8841);

  for (let i = 0; i < count; i++) {
    const theta = rand() * Math.PI * 2;
    const rad = 0.65 + rand() * 2.9;
    const z = (rand() - 0.5) * 4.5;
    positions[i * 3] = Math.cos(theta) * rad;
    positions[i * 3 + 1] = Math.sin(theta) * rad;
    positions[i * 3 + 2] = z;

    const bright = 0.45 + rand() * 0.55;
    colors[i * 3] = 0.15 * bright;
    colors[i * 3 + 1] = 0.58 * bright;
    colors[i * 3 + 2] = 1.0;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const pMat = new THREE.PointsMaterial({
    size: 0.14,
    map: sporeTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  return {
    group,
    update: (time: number, intensity: number) => {
      group.visible = intensity > 0.005;
      if (!group.visible) return;

      ringMat.uniforms.uTime.value = time;
      ringMat.uniforms.uIntensity.value = intensity;

      ringMatBack.uniforms.uTime.value = time * 0.8 + 1.7;
      ringMatBack.uniforms.uIntensity.value = intensity * 0.85;

      pMat.opacity = Math.sin(Math.min(1, intensity) * Math.PI) * 0.9;
      particles.rotation.z = time * 0.15;
      particles.scale.setScalar(0.85 + intensity * 0.65);
    },
    dispose: () => {
      ringGeo.dispose();
      ringMat.dispose();
      ringMatBack.dispose();
      pGeo.dispose();
      pMat.dispose();
    },
  };
}
