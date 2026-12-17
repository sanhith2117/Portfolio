import * as THREE from 'three';
import { ASSET_PATHS } from '../../config/assets';
import type { QualityTier } from '../../context/ExperienceContext';
import { assetManager } from '../../engine/AssetManager';
import type { SceneModule, SceneUpdateContext } from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

function createQrTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0d1411';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#D9AC63';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  const cells = 11;
  const pad = 28;
  const cellW = (size - pad * 2) / cells;
  ctx.fillStyle = '#D9AC63';

  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      const inCorner =
        (r < 3 && col < 3) ||
        (r < 3 && col >= cells - 3) ||
        (r >= cells - 3 && col < 3);
      const hash = ((r * 17 + col * 31) % 7) < 4;
      if (inCorner || hash) {
        ctx.fillRect(pad + col * cellW + 1, pad + r * cellW + 1, cellW - 2, cellW - 2);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface MechanicalFeatherBlade {
  mesh: THREE.Mesh;
  wingSide: 'L' | 'R';
  offset: THREE.Vector3;
  baseRot: THREE.Euler;
  gatePos: THREE.Vector3;
}

export class GarudaScene implements SceneModule {
  public readonly id = 'garuda';

  private rootGroup: THREE.Group | null = null;
  private stageGroup: THREE.Group | null = null;

  private hawkGroup: THREE.Group | null = null;
  private hawkMixer: THREE.AnimationMixer | null = null;
  private wingBoneR: THREE.Object3D | null = null;
  private wingBoneL: THREE.Object3D | null = null;
  private eyeBoneR: THREE.Object3D | null = null;
  private eyeBoneL: THREE.Object3D | null = null;

  private eyeGlowMeshes: THREE.Mesh[] = [];
  private gateDoorLeft: THREE.Object3D | null = null;
  private gateDoorRight: THREE.Object3D | null = null;
  private qrPassMesh: THREE.Mesh | null = null;
  private scanBeamMesh: THREE.Mesh | null = null;
  private gateLight: THREE.PointLight | null = null;
  private sparksMesh: THREE.InstancedMesh | null = null;
  private sparkPositions: Array<{ x: number; y: number; z: number; vy: number; speed: number; phase: number }> = [];
  private blades: MechanicalFeatherBlade[] = [];

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private fadeCache: SceneFadeCache | null = null;

  private readonly dummy = new THREE.Object3D();
  private readonly tmpV = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();
  private readonly tmpOffset = new THREE.Vector3();

  public async preload(): Promise<void> {
    await assetManager.preloadBatch([
      ASSET_PATHS.garuda.hawkRigged,
      ASSET_PATHS.garuda.goldenEagle,
      ASSET_PATHS.garuda.pillarSciFi,
      ASSET_PATHS.garuda.doorGate,
      ASSET_PATHS.garuda.archGate,
    ]);
  }

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    this.dispose();

    const root = new THREE.Group();
    root.name = 'GarudaSceneRoot';
    this.rootGroup = root;
    parent.add(root);

    const stage = new THREE.Group();
    stage.position.set(-1.1, 0, 0);
    root.add(stage);
    this.stageGroup = stage;

    // 1. Dark Reflective Bronze/Steel Temple Floor
    const floorGeo = new THREE.CircleGeometry(14, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#121316',
      roughness: 0.2,
      metalness: 0.82,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.02;
    stage.add(floor);

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: '#D9AC63',
      roughness: 0.22,
      metalness: 0.92,
      clearcoat: 0.45,
    });
    const bronzeMat = new THREE.MeshPhysicalMaterial({
      color: '#6e4e2a',
      roughness: 0.34,
      metalness: 0.85,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: '#1b1f26',
      roughness: 0.42,
      metalness: 0.84,
    });
    const amberGlowMat = new THREE.MeshBasicMaterial({
      color: '#ffaa32',
    });

    // 2. Sculpted Mechanical Pinion Blades & Amber Eye Orbs (synced to hawk skeleton)
    const bladeGeo = new THREE.BoxGeometry(0.46, 0.018, 0.14);
    const bladeCount = qualityTier === 'LOW' ? 10 : 18;
    for (let i = 0; i < bladeCount; i++) {
      const side: 'L' | 'R' = i % 2 === 0 ? 'R' : 'L';
      const idx = Math.floor(i / 2);
      const isGold = idx % 2 === 0;
      const mesh = new THREE.Mesh(bladeGeo, isGold ? goldMat : bronzeMat);
      stage.add(mesh);

      const gateX = (side === 'R' ? 1 : -1) * (0.45 + Math.floor(idx / 3) * 0.22);
      const gateY = 0.25 + (idx % 3) * 0.42;
      this.blades.push({
        mesh,
        wingSide: side,
        offset: new THREE.Vector3((side === 'R' ? 1 : -1) * (0.28 + idx * 0.11), 0.02, -0.08 * (idx % 3)),
        baseRot: new THREE.Euler(0.08, (side === 'R' ? -1 : 1) * 0.24, 0),
        gatePos: new THREE.Vector3(gateX, gateY, -1.65),
      });
    }

    const eyeGeo = new THREE.SphereGeometry(0.042, 10, 10);
    for (let i = 0; i < 2; i++) {
      const eyeMesh = new THREE.Mesh(eyeGeo, amberGlowMat);
      stage.add(eyeMesh);
      this.eyeGlowMeshes.push(eyeMesh);
    }

    // 3. Symbolic QR Gate & Laser Scanner
    const qrTex = createQrTexture();
    const qrGeo = new THREE.BoxGeometry(0.84, 0.84, 0.045);
    const qrMat = new THREE.MeshStandardMaterial({
      map: qrTex,
      roughness: 0.35,
      metalness: 0.4,
      emissive: '#3d2a0d',
      emissiveIntensity: 0.5,
    });
    const qrMesh = new THREE.Mesh(qrGeo, qrMat);
    qrMesh.position.set(0, 0.62, 0.95);
    this.qrPassMesh = qrMesh;
    stage.add(qrMesh);

    const beamGeo = new THREE.PlaneGeometry(1.1, 0.045);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#5CF2B0',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const scanBeam = new THREE.Mesh(beamGeo, beamMat);
    scanBeam.position.set(0, 0.62, 1.0);
    this.scanBeamMesh = scanBeam;
    stage.add(scanBeam);

    const gateLight = new THREE.PointLight('#D9AC63', 4.8, 9.5, 1.8);
    gateLight.position.set(0, 1.6, 0.5);
    this.gateLight = gateLight;
    stage.add(gateLight);

    // 4. Forged Golden Sparks rising through atmospheric hall
    const sparkCount = qualityTier === 'LOW' ? 55 : 130;
    const sparkGeo = new THREE.OctahedronGeometry(0.022, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: '#ffc659',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sparks = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    sparks.frustumCulled = false;
    for (let i = 0; i < sparkCount; i++) {
      this.sparkPositions.push({
        x: (Math.random() - 0.5) * 6.5,
        y: Math.random() * 4.2,
        z: (Math.random() - 0.5) * 5.0 - 0.5,
        vy: 0.42 + Math.random() * 0.75,
        speed: 0.8 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.sparksMesh = sparks;
    stage.add(sparks);

    this.geometries.push(floorGeo, bladeGeo, eyeGeo, qrGeo, beamGeo, sparkGeo);
    this.materials.push(floorMat, goldMat, bronzeMat, darkSteelMat, amberGlowMat, qrMat, beamMat, sparkMat);
    this.textures.push(qrTex);

    void this.populateGarudaGLBs(goldMat, bronzeMat, darkSteelMat);
    this.fadeCache = captureFadeCache(root);
  }

  private async populateGarudaGLBs(
    goldMat: THREE.Material,
    bronzeMat: THREE.Material,
    darkSteelMat: THREE.Material
  ): Promise<void> {
    if (!this.stageGroup) return;

    // 1. Monumental Architectural Pillars & Vault Arch
    try {
      const pillarPositions = [
        [-2.75, -1.6],
        [2.75, -1.6],
        [-3.45, -3.8],
        [3.45, -3.8],
      ];
      for (const [px, pz] of pillarPositions) {
        const p = await assetManager.loadInstance(ASSET_PATHS.garuda.pillarSciFi, {
          targetHeight: 4.8,
          groundAtZeroY: true,
          cloneMaterials: true,
        });
        p.scene.traverse((o) => {
          if (o instanceof THREE.Mesh) o.material = darkSteelMat;
        });
        p.scene.position.set(px, 0, pz);
        this.stageGroup.add(p.scene);
      }

      const arch = await assetManager.loadInstance(ASSET_PATHS.garuda.archGate, {
        targetHeight: 4.2,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      arch.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = bronzeMat;
      });
      arch.scene.position.set(0, 0, -2.1);
      this.stageGroup.add(arch.scene);

      // Split Double Gate Doors that slide open cleanly upon QR verification
      const doorL = await assetManager.loadInstance(ASSET_PATHS.garuda.doorGate, {
        targetHeight: 2.8,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      doorL.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = darkSteelMat;
      });
      doorL.scene.scale.set(0.55, 1, 1);
      doorL.scene.position.set(-0.48, 0, -1.9);
      this.gateDoorLeft = doorL.scene;
      this.stageGroup.add(doorL.scene);

      const doorR = await assetManager.loadInstance(ASSET_PATHS.garuda.doorGate, {
        targetHeight: 2.8,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      doorR.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = darkSteelMat;
      });
      doorR.scene.scale.set(0.55, 1, 1);
      doorR.scene.position.set(0.48, 0, -1.9);
      this.gateDoorRight = doorR.scene;
      this.stageGroup.add(doorR.scene);
    } catch {
      // Optional architecture
    }

    if (!this.stageGroup) return;

    // 2. Hero Sculpted Golden Eagle Crest perched above Arch
    try {
      const crest = await assetManager.loadInstance(ASSET_PATHS.garuda.goldenEagle, {
        targetHeight: 1.45,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      crest.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.material = goldMat;
      });
      crest.scene.position.set(0, 3.65, -2.05);
      this.stageGroup.add(crest.scene);
    } catch {
      // Optional crest
    }

    if (!this.stageGroup) return;

    // 3. Rigged Flying Hawk upgraded with Engraved Gold/Bronze Metallic Materials
    try {
      const hawk = await assetManager.loadInstance(ASSET_PATHS.garuda.hawkRigged, {
        targetMaxExtent: 2.95,
        cloneMaterials: true,
      });
      hawk.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.material = new THREE.MeshStandardMaterial({
            color: '#c99346',
            metalness: 0.86,
            roughness: 0.25,
          });
        }
        if (o.name === 'Wing.001.R' || o.name === 'Wing.R') this.wingBoneR = o;
        if (o.name === 'Wing.001.L' || o.name === 'Wing.L') this.wingBoneL = o;
        if (o.name === 'eye.R') this.eyeBoneR = o;
        if (o.name === 'eye.L') this.eyeBoneL = o;
      });

      hawk.scene.position.set(0, 1.85, 0.05);
      hawk.scene.rotation.y = 0.22;

      this.hawkMixer = new THREE.AnimationMixer(hawk.scene);
      if (hawk.animations[0]) {
        const clip = this.hawkMixer.clipAction(hawk.animations[0]);
        clip.setEffectiveTimeScale(0.65);
        clip.play();
      }
      this.hawkGroup = hawk.scene;
      this.stageGroup.add(hawk.scene);
    } catch {
      // Graceful fallback
    }

    if (this.rootGroup) {
      this.fadeCache = captureFadeCache(this.rootGroup);
    }
  }

  public setTransitionAlpha(alpha: number): void {
    if (this.fadeCache) {
      applyFadeAlpha(this.fadeCache, alpha);
    }
  }

  public update(ctx: SceneUpdateContext): void {
    if (!this.stageGroup) return;

    const motion = ctx.prefersReducedMotion ? 0 : 1;
    const isMobile = ctx.viewportAspect < 0.85;
    const targetStageX = isMobile ? 0 : ctx.preferredSide === 'left' ? -1.15 : 1.05;
    this.stageGroup.position.x = THREE.MathUtils.lerp(this.stageGroup.position.x, targetStageX, 0.12);

    if (this.hawkMixer) {
      this.hawkMixer.update(ctx.dt * motion);
    }

    const cycle = motion > 0 ? ((ctx.elapsed * 0.15) % 1) : 0.65;
    const qrScanPhase = THREE.MathUtils.smoothstep(cycle, 0.35, 0.72);
    const gateOpenPhase = THREE.MathUtils.smoothstep(cycle, 0.62, 0.88);
    const bladeDetachPhase = THREE.MathUtils.smoothstep(cycle, 0.2, 0.55) * (1 - THREE.MathUtils.smoothstep(cycle, 0.86, 1.0));

    if (this.hawkGroup) {
      const soarY = 1.85 + Math.sin(ctx.elapsed * 1.45) * 0.14 * motion;
      this.hawkGroup.position.y = soarY;
      this.hawkGroup.rotation.y = 0.22 + (ctx.pointerX * 0.25) * motion;
      this.hawkGroup.rotation.x = 0.08 + (ctx.pointerY * 0.1) * motion;
    }

    // Track skeletal eye bones for glowing amber eyes
    if (this.eyeBoneR && this.eyeGlowMeshes[0]) {
      this.eyeBoneR.getWorldPosition(this.tmpV);
      this.stageGroup.worldToLocal(this.tmpV);
      this.eyeGlowMeshes[0].position.copy(this.tmpV);
    }
    if (this.eyeBoneL && this.eyeGlowMeshes[1]) {
      this.eyeBoneL.getWorldPosition(this.tmpV);
      this.stageGroup.worldToLocal(this.tmpV);
      this.eyeGlowMeshes[1].position.copy(this.tmpV);
    }

    // Sync sculpted mechanical pinion feather blades with wing bones & detach to frame QR gate
    for (const blade of this.blades) {
      const bone = blade.wingSide === 'R' ? this.wingBoneR : this.wingBoneL;
      if (bone) {
        bone.getWorldPosition(this.tmpV);
        this.stageGroup.worldToLocal(this.tmpV);
        bone.getWorldQuaternion(this.tmpQ);
        this.tmpOffset.copy(blade.offset).applyQuaternion(this.tmpQ);
        this.tmpV.add(this.tmpOffset);

        blade.mesh.position.lerpVectors(this.tmpV, blade.gatePos, bladeDetachPhase);
        blade.mesh.quaternion.copy(this.tmpQ);
        blade.mesh.rotateX(blade.baseRot.x);
        blade.mesh.rotateY(blade.baseRot.y);
      } else {
        blade.mesh.visible = false;
      }
    }

    if (this.gateDoorLeft && this.gateDoorRight) {
      const slide = gateOpenPhase * 0.95;
      this.gateDoorLeft.position.x = -0.48 - slide;
      this.gateDoorRight.position.x = 0.48 + slide;
    }

    if (this.qrPassMesh && this.scanBeamMesh) {
      this.qrPassMesh.rotation.y = Math.sin(ctx.elapsed * 0.9) * 0.14 * motion;
      this.scanBeamMesh.position.y = 0.62 + Math.sin(ctx.elapsed * 3.6) * 0.36;
      const bm = this.scanBeamMesh.material as THREE.MeshBasicMaterial;
      bm.opacity = (0.3 + qrScanPhase * 0.65) * ctx.transitionAlpha;
    }

    if (this.gateLight) {
      this.gateLight.intensity = (3.8 + gateOpenPhase * 3.2) * ctx.transitionAlpha;
    }

    if (this.sparksMesh) {
      for (let i = 0; i < this.sparkPositions.length; i++) {
        const s = this.sparkPositions[i];
        if (motion > 0) {
          s.y += s.vy * ctx.dt;
          s.x += Math.sin(ctx.elapsed * s.speed + s.phase) * 0.16 * ctx.dt;
          if (s.y > 4.4) s.y = 0.05;
        }
        this.dummy.position.set(s.x, s.y, s.z);
        this.dummy.rotation.set(ctx.elapsed + s.phase, ctx.elapsed * 1.4, 0);
        this.dummy.scale.setScalar(0.65 + Math.sin(ctx.elapsed * 4 + s.phase) * 0.35);
        this.dummy.updateMatrix();
        this.sparksMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.sparksMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public exit(): void {}

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
    this.geometries = [];
    this.materials = [];
    this.textures = [];
    this.blades = [];
    this.eyeGlowMeshes = [];
    this.sparkPositions = [];
    if (this.hawkMixer) {
      this.hawkMixer.stopAllAction();
      this.hawkMixer = null;
    }
    if (this.rootGroup) {
      this.rootGroup.parent?.remove(this.rootGroup);
      this.rootGroup = null;
    }
    this.stageGroup = null;
    this.fadeCache = null;
  }
}
