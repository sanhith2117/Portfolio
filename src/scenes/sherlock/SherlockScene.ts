import * as THREE from 'three';
import { ASSET_PATHS } from '../../config/assets';
import type { QualityTier } from '../../context/ExperienceContext';
import { assetManager } from '../../engine/AssetManager';
import type {
  SceneInteractionCallbacks,
  SceneModule,
  SceneUpdateContext,
} from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

function createForensicPanelTexture(title: string, accent: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = 'rgba(7, 17, 30, 0.9)';
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 248, 152);

  ctx.fillStyle = accent;
  ctx.font = '600 13px sans-serif';
  ctx.fillText(title, 14, 24);

  ctx.fillStyle = 'rgba(195, 232, 255, 0.55)';
  for (let i = 0; i < 6; i++) {
    const w = 70 + ((i * 53) % 140);
    ctx.fillRect(14, 44 + i * 16, w, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface DroneAgent {
  obj: THREE.Object3D;
  mixer?: THREE.AnimationMixer;
  radius: number;
  speed: number;
  phase: number;
  y: number;
}

interface AttackNode {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  threadIndex: number;
}

export class SherlockScene implements SceneModule {
  public readonly id = 'sherlock';

  private rootGroup: THREE.Group | null = null;
  private stageGroup: THREE.Group | null = null;
  private lensGroup: THREE.Group | null = null;
  private coreSphere: THREE.Mesh | null = null;
  private radarRings: THREE.Mesh[] = [];
  private drones: DroneAgent[] = [];
  private holoPanels: THREE.Mesh[] = [];
  private nodes: AttackNode[] = [];
  private threads: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; index: number }> = [];

  private selectedThread = -1;
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];
  private fadeCache: SceneFadeCache | null = null;

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  public async preload(): Promise<void> {
    await assetManager.preloadBatch([
      ASSET_PATHS.sherlock.computerLarge,
      ASSET_PATHS.sherlock.glassScreen,
      ASSET_PATHS.sherlock.droneSciFi,
      ASSET_PATHS.sherlock.miniDrone,
    ]);
  }

  public onPointerMove(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    callbacks: SceneInteractionCallbacks
  ): void {
    this.ndc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndc, camera);
    const hits = this.raycaster.intersectObjects(this.getEvidenceTargets(), false);
    if (hits.length > 0) {
      const idx = Number(hits[0].object.userData?.threadIndex ?? -1);
      this.selectedThread = idx;
      callbacks.onDiscoverEvidence?.(idx);
    } else {
      this.selectedThread = -1;
    }
  }

  public onPointerDown(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    callbacks: SceneInteractionCallbacks
  ): void {
    this.ndc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndc, camera);
    const hits = this.raycaster.intersectObjects(this.getEvidenceTargets(), false);
    if (hits.length > 0) {
      const idx = Number(hits[0].object.userData?.threadIndex ?? 0);
      this.selectedThread = idx;
      callbacks.onDiscoverEvidence?.(idx);
    }
  }

  private getEvidenceTargets(): THREE.Object3D[] {
    const targets: THREE.Object3D[] = [];
    for (const t of this.threads) targets.push(t.mesh);
    for (const n of this.nodes) targets.push(n.mesh);
    return targets;
  }

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    this.dispose();

    const root = new THREE.Group();
    root.name = 'SherlockSceneRoot';
    this.rootGroup = root;
    parent.add(root);

    const stage = new THREE.Group();
    stage.position.set(1.25, 0.72, 0);
    root.add(stage);
    this.stageGroup = stage;

    // 1. Dark reflective forensic grid chamber floor
    const floorGeo = new THREE.CircleGeometry(14, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#07121e',
      roughness: 0.24,
      metalness: 0.8,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.85;
    stage.add(floor);

    const gridRingGeo = new THREE.RingGeometry(1.78, 1.82, 48);
    gridRingGeo.rotateX(-Math.PI / 2);
    const gridRingMat = new THREE.MeshBasicMaterial({
      color: '#3cd0ff',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    for (let r = 1; r <= 3; r++) {
      const rm = new THREE.Mesh(gridRingGeo, gridRingMat);
      rm.position.y = -0.83;
      rm.scale.setScalar(r * 0.85);
      stage.add(rm);
    }

    // 2. Central Holographic Core Sphere & Rotating Engraved Brass Reconstruction Lens
    const coreGeo = new THREE.IcosahedronGeometry(0.42, 2);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#123e54',
      emissive: '#22b8e6',
      emissiveIntensity: 0.65,
      wireframe: true,
    });
    const coreSphere = new THREE.Mesh(coreGeo, coreMat);
    this.coreSphere = coreSphere;
    stage.add(coreSphere);

    const lensGroup = new THREE.Group();
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d9a45b',
      metalness: 0.9,
      roughness: 0.25,
    });
    const lensRingGeo = new THREE.TorusGeometry(0.76, 0.032, 12, 42);
    const lensOuter = new THREE.Mesh(lensRingGeo, brassMat);
    lensGroup.add(lensOuter);

    const lensInnerGeo = new THREE.TorusGeometry(0.62, 0.018, 10, 36);
    const lensInner = new THREE.Mesh(lensInnerGeo, brassMat);
    lensInner.rotation.y = Math.PI / 2;
    lensGroup.add(lensInner);

    this.lensGroup = lensGroup;
    stage.add(lensGroup);

    // Radar sweep rings
    const ringGeo = new THREE.RingGeometry(1.15, 1.18, 48);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#4de1ff',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(ringGeo, ringMat);
      m.position.y = -0.35 + i * 0.35;
      m.scale.setScalar(0.85 + i * 0.35);
      this.radarRings.push(m);
      stage.add(m);
    }

    // 3. Forensic Attack Reconstruction Nodes + Threads (Illustrative Architecture)
    const nodeCoords = [
      new THREE.Vector3(-1.05, 0.55, 0.35),
      new THREE.Vector3(-0.35, -0.38, 0.72),
      new THREE.Vector3(0.0, 0.12, 0.0),
      new THREE.Vector3(0.82, 0.62, -0.25),
      new THREE.Vector3(1.15, -0.18, 0.42),
    ];
    const nodeGeo = new THREE.OctahedronGeometry(0.075, 0);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: '#FF7A66',
      emissive: '#FF7A66',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    for (let i = 0; i < nodeCoords.length; i++) {
      const n = new THREE.Mesh(nodeGeo, nodeMat);
      n.position.copy(nodeCoords[i]);
      n.userData = { threadIndex: i };
      stage.add(n);
      this.nodes.push({ mesh: n, pos: nodeCoords[i], threadIndex: i });
    }

    for (let i = 0; i < nodeCoords.length - 1; i++) {
      const curve = new THREE.CatmullRomCurve3([
        nodeCoords[i],
        nodeCoords[i].clone().lerp(nodeCoords[i + 1], 0.5).add(new THREE.Vector3(0, 0.22, 0.16)),
        nodeCoords[i + 1],
      ]);
      const tGeo = new THREE.TubeGeometry(curve, 18, 0.015, 6, false);
      const tMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#FF7A66' : '#3cd0ff',
        transparent: true,
        opacity: 0.72,
      });
      const tMesh = new THREE.Mesh(tGeo, tMat);
      tMesh.userData = { threadIndex: i };
      stage.add(tMesh);
      this.threads.push({ mesh: tMesh, mat: tMat, index: i });
      this.geometries.push(tGeo);
      this.materials.push(tMat);
    }

    // 4. Holographic Floating Evidence Panels
    const panelSpecs = [
      { label: 'NETFLOW // PCAP', accent: '#3cd0ff', x: -1.45, y: 0.78, z: -0.45, ry: 0.42 },
      { label: 'MEMORY // VOLATILITY', accent: '#FF7A66', x: 1.48, y: 0.72, z: -0.35, ry: -0.45 },
      { label: 'KNOWLEDGE GRAPH // RAG', accent: '#5CF2B0', x: 0.0, y: 1.25, z: -0.9, ry: 0.0 },
    ];
    const pGeo = new THREE.PlaneGeometry(0.95, 0.58);
    for (const ps of panelSpecs) {
      const tex = createForensicPanelTexture(ps.label, ps.accent);
      const pMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(pGeo, pMat);
      m.position.set(ps.x, ps.y, ps.z);
      m.rotation.y = ps.ry;
      m.userData = { baseY: ps.y };
      this.holoPanels.push(m);
      stage.add(m);
      this.textures.push(tex);
      this.materials.push(pMat);
    }

    this.geometries.push(floorGeo, gridRingGeo, coreGeo, lensRingGeo, lensInnerGeo, ringGeo, nodeGeo, pGeo);
    this.materials.push(floorMat, gridRingMat, coreMat, brassMat, ringMat, nodeMat);

    void this.populateSherlockGLBs(qualityTier);
    this.fadeCache = captureFadeCache(root);
  }

  private async populateSherlockGLBs(qualityTier: QualityTier): Promise<void> {
    if (!this.stageGroup) return;

    // 1. Cyber Forensic Mainframe Servers & Floating Glass Display Prop
    try {
      const serverPositions: Array<[number, number, number]> = [
        [-2.2, -0.82, -1.6],
        [2.25, -0.82, -1.6],
        [0.0, -0.82, -2.5],
      ];
      for (const [x, y, z] of serverPositions) {
        const comp = await assetManager.loadInstance(ASSET_PATHS.sherlock.computerLarge, {
          targetHeight: 1.45,
          groundAtZeroY: true,
        });
        comp.scene.position.set(x, y, z);
        comp.scene.lookAt(this.stageGroup.position.x, y + 0.5, 1.5);
        this.stageGroup.add(comp.scene);
      }

      const glassScreen = await assetManager.loadInstance(ASSET_PATHS.sherlock.glassScreen, {
        targetHeight: 1.25,
      });
      glassScreen.scene.position.set(-1.35, -0.15, 0.35);
      glassScreen.scene.rotation.y = 0.55;
      this.stageGroup.add(glassScreen.scene);
    } catch {
      // Optional architectural props
    }

    if (!this.stageGroup) return;

    // 2. Orbiting Forensic Inspection Drones (SciFi Drone + Mini Drone)
    try {
      const count = qualityTier === 'LOW' ? 2 : 3;
      for (let i = 0; i < count; i++) {
        const useMini = i === 0;
        const d = await assetManager.loadInstance(
          useMini ? ASSET_PATHS.sherlock.miniDrone : ASSET_PATHS.sherlock.droneSciFi,
          { targetMaxExtent: 0.42 }
        );
        let mixer: THREE.AnimationMixer | undefined;
        if (d.animations[0]) {
          mixer = new THREE.AnimationMixer(d.scene);
          mixer.clipAction(d.animations[0]).play();
        }
        this.drones.push({
          obj: d.scene,
          mixer,
          radius: 1.55 + i * 0.28,
          speed: 0.45 + i * 0.14,
          phase: (i / count) * Math.PI * 2,
          y: 0.25 + (i % 2) * 0.42,
        });
        this.stageGroup.add(d.scene);
      }
    } catch {
      // Optional drones
    }

    if (this.rootGroup) {
      this.fadeCache = captureFadeCache(this.rootGroup);
    }
  }

  public setTransitionAlpha(alpha: number): void {
    if (this.fadeCache) applyFadeAlpha(this.fadeCache, alpha);
  }

  public update(ctx: SceneUpdateContext): void {
    if (!this.stageGroup) return;

    const motion = ctx.prefersReducedMotion ? 0 : 1;
    const isMobile = ctx.viewportAspect < 0.85;
    const targetX = isMobile ? 0 : ctx.preferredSide === 'left' ? -1.25 : 1.25;
    this.stageGroup.position.x = THREE.MathUtils.lerp(this.stageGroup.position.x, targetX, 0.12);

    if (this.coreSphere && motion > 0) {
      this.coreSphere.rotation.y += ctx.dt * 0.45;
      this.coreSphere.rotation.x += ctx.dt * 0.22;
    }

    if (this.lensGroup && motion > 0) {
      this.lensGroup.rotation.y = ctx.elapsed * 0.4 + ctx.pointerX * 0.35;
      this.lensGroup.rotation.z = Math.sin(ctx.elapsed * 0.5) * 0.18;
    }

    for (let i = 0; i < this.radarRings.length; i++) {
      const r = this.radarRings[i];
      const pulse = motion > 0 ? 1 + Math.sin(ctx.elapsed * 1.4 + i) * 0.06 : 1;
      r.scale.setScalar((0.85 + i * 0.35) * pulse);
      r.rotation.z += ctx.dt * (0.18 + i * 0.06) * motion;
    }

    for (let i = 0; i < this.holoPanels.length; i++) {
      const p = this.holoPanels[i];
      p.position.y = (p.userData.baseY as number) + Math.sin(ctx.elapsed * 1.1 + i) * 0.06 * motion;
    }

    for (const d of this.drones) {
      if (d.mixer) d.mixer.update(ctx.dt * motion);
      const a = ctx.elapsed * d.speed * motion + d.phase;
      d.obj.position.set(Math.cos(a) * d.radius, d.y + Math.sin(a * 2) * 0.12, Math.sin(a) * d.radius);
      d.obj.lookAt(this.stageGroup.position.x, d.y, this.stageGroup.position.z);
    }

    const cycle = motion > 0 ? ((ctx.elapsed * 0.35) % 4) : 2.5;
    for (const t of this.threads) {
      const activeSeq = Math.max(0.25, 1 - Math.abs(cycle - t.index) * 0.7);
      const highlighted = this.selectedThread === t.index || this.selectedThread === t.index + 1;
      t.mat.opacity = (highlighted ? 1.0 : 0.35 + activeSeq * 0.65) * ctx.transitionAlpha;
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
    for (const d of this.drones) d.mixer?.stopAllAction();
    this.drones = [];
    this.holoPanels = [];
    this.radarRings = [];
    this.nodes = [];
    this.threads = [];
    if (this.rootGroup) {
      this.rootGroup.parent?.remove(this.rootGroup);
      this.rootGroup = null;
    }
    this.stageGroup = null;
    this.fadeCache = null;
  }
}
