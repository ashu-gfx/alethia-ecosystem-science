import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createProceduralTextures } from './proceduralTextures';
import { createRockIslandSystem } from './rockIsland';
import { createMacroEcosystem } from './macroEcosystem';
import { createPortalEffect } from './portalEffect';

export interface ProjectedHotspot {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  scene: 'hero' | 'macro';
  code?: string;
  title: string;
  subtitle?: string;
  metric: string;
  detail: string;
}

export interface SceneManagerOptions {
  container: HTMLElement;
  onHotspotsUpdate?: (hotspots: ProjectedHotspot[]) => void;
  onContextStatus?: (lost: boolean) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class AlethiaSceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private isSoftwareGl: boolean;
  private envRT: THREE.WebGLRenderTarget;

  private textures: ReturnType<typeof createProceduralTextures>;
  private rockSystem: ReturnType<typeof createRockIslandSystem>;
  private macroSystem: ReturnType<typeof createMacroEcosystem>;
  private portalSystem: ReturnType<typeof createPortalEffect>;

  private heroRigLights: THREE.Group;
  private macroRigLights: THREE.Group;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private targetScroll = 0;
  private smoothScroll = 0;
  private targetPointerX = 0;
  private targetPointerY = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;

  private width = 1;
  private height = 1;
  private onHotspotsUpdate?: (hotspots: ProjectedHotspot[]) => void;
  private onContextStatus?: (lost: boolean) => void;

  // Reusable math scratch objects (zero GC in render loop)
  private readonly _vec3 = new THREE.Vector3();
  private readonly _lookTarget = new THREE.Vector3();
  private readonly _camPos = new THREE.Vector3();

  private handleResizeBound: () => void;
  private handlePointerMoveBound: (e: PointerEvent) => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(options: SceneManagerOptions) {
    this.container = options.container;
    this.onHotspotsUpdate = options.onHotspotsUpdate;
    this.onContextStatus = options.onContextStatus;

    this.width = Math.max(1, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x03060f, 1);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x03060f);
    this.scene.fog = new THREE.FogExp2(0x03060f, 0.045);

    this.camera = new THREE.PerspectiveCamera(42, this.width / this.height, 0.1, 80);
    this.camera.position.set(0, 0.15, 6.4);

    // Studio Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Procedural Textures & 3D Worlds
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.rockSystem = createRockIslandSystem(this.textures, this.isSoftwareGl);
    this.macroSystem = createMacroEcosystem(this.textures, this.isSoftwareGl);
    this.portalSystem = createPortalEffect(this.textures.sporeSprite);

    this.scene.add(this.rockSystem.root);
    this.scene.add(this.macroSystem.root);
    this.scene.add(this.portalSystem.group);

    this.macroSystem.root.visible = false;
    this.portalSystem.group.visible = false;

    // Lighting Rigs
    this.heroRigLights = this.buildHeroLighting();
    this.macroRigLights = this.buildMacroLighting();
    this.scene.add(this.heroRigLights);
    this.scene.add(this.macroRigLights);
    this.macroRigLights.visible = false;

    // Post-processing bloom on hardware GPUs
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(this.width, this.height),
        0.34,
        0.55,
        0.78
      );
      this.composer.addPass(this.bloomPass);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.handleResizeBound = this.onResize.bind(this);
    this.handlePointerMoveBound = this.onPointerMove.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.onContextStatus?.(true);
    };
    this.handleContextRestoredBound = () => {
      this.onContextStatus?.(false);
    };

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound, { passive: true });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.tick();
  }

  private buildHeroLighting(): THREE.Group {
    const group = new THREE.Group();

    const hemi = new THREE.HemisphereLight(0x88b4ff, 0x090f20, 0.72);
    group.add(hemi);

    // Crisp cool-white directional key light sculpting rock ridges
    const key = new THREE.DirectionalLight(0xf3f7ff, 2.35);
    key.position.set(4.5, 6.0, 4.8);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 20;
      key.shadow.camera.left = -4.5;
      key.shadow.camera.right = 4.5;
      key.shadow.camera.top = 4.5;
      key.shadow.camera.bottom = -4.5;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    group.add(key);

    // Dramatic cobalt-blue rim light from behind/right to separate island from obsidian void
    const rim = new THREE.DirectionalLight(0x287dff, 2.1);
    rim.position.set(-5.0, 2.4, -4.2);
    group.add(rim);

    // Soft under-fill so rock underside remains legible during Scene 2 rotation
    const underFill = new THREE.DirectionalLight(0x3a64b8, 0.85);
    underFill.position.set(1.5, -5.0, 2.5);
    group.add(underFill);

    // Local sapphire glow over the flora crown
    const floraPoint = new THREE.PointLight(0x2c82ff, 3.2, 8.5, 1.8);
    floraPoint.position.set(0.6, 1.8, 1.4);
    group.add(floraPoint);

    return group;
  }

  private buildMacroLighting(): THREE.Group {
    const group = new THREE.Group();

    const hemi = new THREE.HemisphereLight(0x5292ff, 0x060a14, 0.65);
    group.add(hemi);

    // Low grazing macro key light catching fern leaflets & moss tips
    const key = new THREE.DirectionalLight(0xeef5ff, 2.2);
    key.position.set(3.8, 3.6, 2.6);
    if (!this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 16;
      key.shadow.camera.left = -4;
      key.shadow.camera.right = 4;
      key.shadow.camera.top = 4;
      key.shadow.camera.bottom = -4;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.02;
    }
    group.add(key);

    // Backlight behind the fern & moss mounds for luminous rim edges (matches 00:05-00:06)
    const backRim = new THREE.DirectionalLight(0x247bff, 2.5);
    backRim.position.set(-2.6, 2.2, -4.5);
    group.add(backRim);

    const mossAccent = new THREE.PointLight(0x3a92ff, 2.8, 7.5, 1.6);
    mossAccent.position.set(1.2, 0.8, 2.4);
    group.add(mossAccent);

    return group;
  }

  public setScrollProgress(progress: number): void {
    this.targetScroll = THREE.MathUtils.clamp(progress, 0, 1);
  }

  private onPointerMove(e: PointerEvent): void {
    this.targetPointerX = (e.clientX / window.innerWidth) * 2 - 1;
    this.targetPointerY = -((e.clientY / window.innerHeight) * 2 - 1);
  }

  private onResize(): void {
    if (this.disposed) return;
    this.width = Math.max(1, this.container.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(this.width, this.height);
    if (this.composer) {
      this.composer.setSize(this.width, this.height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(this.width, this.height);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const delta = Math.min(0.1, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Smooth exponential damping for scroll & pointer parallax
    this.smoothScroll = THREE.MathUtils.damp(this.smoothScroll, this.targetScroll, 6.5, delta);
    this.smoothPointerX = THREE.MathUtils.damp(this.smoothPointerX, this.targetPointerX, 5.0, delta);
    this.smoothPointerY = THREE.MathUtils.damp(this.smoothPointerY, this.targetPointerY, 5.0, delta);

    const p = this.smoothScroll;

    // World Visibility & Portal Handoff
    // 0.00 -> 0.56: Hero Rock Island World
    // 0.44 -> 0.65: Volumetric Portal Dive-Through (matches 00:04)
    // 0.56 -> 1.00: Macro Fern & Blue Moss Botanical World (matches 00:05-00:06)
    const isMacroPhase = p >= 0.57;
    this.rockSystem.root.visible = !isMacroPhase;
    this.heroRigLights.visible = !isMacroPhase;
    this.macroSystem.root.visible = isMacroPhase;
    this.macroRigLights.visible = isMacroPhase;

    // Portal intensity bell curve peaking around p = 0.55
    const portalRaw = Math.max(0, 1 - Math.abs(p - 0.555) / 0.115);
    const portalIntensity = Math.pow(portalRaw, 1.35);
    this.portalSystem.update(elapsed, portalIntensity);

    if (!isMacroPhase) {
      // Scene 1 -> Scene 2 -> Dive Camera Choreography
      const diveT = THREE.MathUtils.smoothstep(p, 0.44, 0.57);
      const targetFov = THREE.MathUtils.lerp(42, 62, diveT);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }

      this._camPos.set(
        this.smoothPointerX * 0.18,
        0.12 + this.smoothPointerY * 0.12,
        THREE.MathUtils.lerp(6.35, 3.15, diveT)
      );
      this.camera.position.copy(this._camPos);
      this._lookTarget.set(0, 0, 0);
      this.camera.lookAt(this._lookTarget);

      (this.scene.fog as THREE.FogExp2).density = THREE.MathUtils.lerp(0.032, 0.075, diveT);

      this.rockSystem.update(elapsed, p, this.smoothPointerX, this.smoothPointerY);
    } else {
      // Scene 3 & 4 Macro Camera Choreography (matches 00:05-00:06)
      const macroT = THREE.MathUtils.clamp((p - 0.57) / 0.43, 0, 1);
      const settleT = THREE.MathUtils.smoothstep(macroT, 0, 0.35);
      const outroT = THREE.MathUtils.smoothstep(macroT, 0.65, 1.0);

      const targetFov = THREE.MathUtils.lerp(56, 38, settleT);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }

      this._camPos.set(
        THREE.MathUtils.lerp(-0.15, 0.08, settleT) + this.smoothPointerX * 0.14,
        THREE.MathUtils.lerp(0.28, 0.12, settleT) + outroT * 0.42 + this.smoothPointerY * 0.08,
        THREE.MathUtils.lerp(2.7, 3.65, settleT) + outroT * 0.95
      );
      this.camera.position.copy(this._camPos);

      this._lookTarget.set(
        0.05,
        THREE.MathUtils.lerp(-0.18, -0.08, settleT) - outroT * 0.12,
        -0.45
      );
      this.camera.lookAt(this._lookTarget);

      (this.scene.fog as THREE.FogExp2).density = THREE.MathUtils.lerp(0.11, 0.095, settleT);

      this.macroSystem.update(elapsed, macroT, this.smoothPointerX, this.smoothPointerY);
    }

    // Update World Matrices before projecting 3D Hotspot Pins
    this.camera.updateMatrixWorld();
    this.emitHotspots(p, isMacroPhase);

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private emitHotspots(p: number, isMacroPhase: boolean): void {
    if (!this.onHotspotsUpdate) return;

    const projected: ProjectedHotspot[] = [];
    const showHeroPins = !isMacroPhase && p < 0.22;
    const showMacroPins = isMacroPhase && p > 0.63 && p < 0.89;

    if (showHeroPins) {
      this.rockSystem.heroGroup.updateMatrixWorld();
      for (const anchor of this.rockSystem.hotspotAnchors) {
        this._vec3.copy(anchor.localPosition).applyMatrix4(this.rockSystem.heroGroup.matrixWorld);
        this._vec3.project(this.camera);
        const inFront = this._vec3.z > -1 && this._vec3.z < 1;
        projected.push({
          id: anchor.id,
          scene: 'hero',
          x: (this._vec3.x * 0.5 + 0.5) * this.width,
          y: (-this._vec3.y * 0.5 + 0.5) * this.height,
          visible: inFront,
          title: anchor.title,
          subtitle: anchor.subtitle,
          metric: anchor.metric,
          detail: anchor.detail,
        });
      }
    }

    if (showMacroPins) {
      this.macroSystem.root.updateMatrixWorld();
      for (const anchor of this.macroSystem.anchors) {
        this._vec3.copy(anchor.worldPosition).applyMatrix4(this.macroSystem.root.matrixWorld);
        this._vec3.project(this.camera);
        const inFront = this._vec3.z > -1 && this._vec3.z < 1;
        projected.push({
          id: anchor.id,
          scene: 'macro',
          code: anchor.code,
          x: (this._vec3.x * 0.5 + 0.5) * this.width,
          y: (-this._vec3.y * 0.5 + 0.5) * this.height,
          visible: inFront,
          title: anchor.title,
          metric: anchor.metric,
          detail: anchor.detail,
        });
      }
    }

    this.onHotspotsUpdate(projected);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.rockSystem.dispose();
    this.macroSystem.dispose();
    this.portalSystem.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
