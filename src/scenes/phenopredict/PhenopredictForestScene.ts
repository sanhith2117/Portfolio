import * as THREE from 'three';
import { ASSET_PATHS } from '../../config/assets';
import type { QualityTier } from '../../context/ExperienceContext';
import { assetManager } from '../../engine/AssetManager';
import type { SceneModule, SceneUpdateContext } from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

interface ButterflyAgent {
  group: THREE.Group;
  wingBones: THREE.Object3D[];
  meshWings?: THREE.Object3D;
  center: THREE.Vector3;
  rx: number;
  ry: number;
  rz: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

interface PetalAgent {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
  scale: number;
  phase: number;
}

interface FlowerSeedPoint {
  start: THREE.Vector3;
  chartTarget: THREE.Vector3;
}

function meadowHeightAt(x: number, z: number): number {
  const pathClearance = Math.exp(-Math.pow(x * 0.45, 2));
  const banks = (1 - pathClearance) * 0.35;
  return (
    banks +
    Math.sin(x * 0.25) * 0.1 +
    Math.cos(z * 0.22) * 0.08
  );
}

function createCodonTexture(letter: string, bg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 58);
  grad.addColorStop(0, bg);
  grad.addColorStop(0.7, 'rgba(92,242,176,0.28)');
  grad.addColorStop(1, 'rgba(92,242,176,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createChartLabelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(10, 26, 18, 0.72)';
  ctx.beginPath();
  ctx.roundRect(8, 12, 496, 72, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 255, 198, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#eef8f0';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ILLUSTRATIVE VISUALIZATION', 256, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * PHENOPREDICT — Peaceful, colourful, sunlit Living Forest World
 * (visually aligned to Reference 1: framing ancient trees, meadow clearing,
 * colorful wildflowers, swaying grass waves, butterflies, soaring birds,
 * golden sunbeams, and an interactive DNA-to-bloom visualization plant).
 */
export class PhenopredictForestScene implements SceneModule {
  public readonly id = 'phenopredict';

  private root: THREE.Group | null = null;
  private fadeCache: SceneFadeCache | null = null;
  private quality: QualityTier = 'HIGH';

  private heroGroup: THREE.Group | null = null;
  private swayTrees: Array<{ obj: THREE.Object3D; baseRotZ: number; phase: number; amp: number }> = [];
  private grassMesh: THREE.InstancedMesh | null = null;
  private grassBaseMatrices: Array<{ x: number; y: number; z: number; h: number; ry: number; phase: number }> = [];

  private petalMesh: THREE.InstancedMesh | null = null;
  private petalData: PetalAgent[] = [];
  private sunbeamMeshes: THREE.Mesh[] = [];
  private cloudMeshes: THREE.Mesh[] = [];

  private butterflies: ButterflyAgent[] = [];
  private birdMixers: THREE.AnimationMixer[] = [];
  private soaringBirds: Array<{ obj: THREE.Object3D; phase: number; speed: number; radius: number; y: number }> = [];

  // PHENOPREDICT central DNA -> roots -> bloom -> illustrative seed chart props
  private codonSprites: Array<{ sprite: THREE.Sprite; phase: number }> = [];
  private rootVeins: THREE.Mesh[] = [];
  private bloomPetals: Array<{ pivot: THREE.Group; basePitch: number; openPitch: number }> = [];
  private seedPointsMesh: THREE.InstancedMesh | null = null;
  private flowerSeeds: FlowerSeedPoint[] = [];

  private readonly dummy = new THREE.Object3D();
  private disposables: Array<{ dispose: () => void }> = [];

  public async preload(): Promise<void> {
    await assetManager.preloadBatch([
      ASSET_PATHS.nature.treeArt,
      ASSET_PATHS.nature.treeCommon1,
      ASSET_PATHS.nature.treeWillow,
      ASSET_PATHS.nature.branchFlowers,
      ASSET_PATHS.nature.flowersCluster,
      ASSET_PATHS.nature.flower1,
      ASSET_PATHS.nature.flower3,
      ASSET_PATHS.nature.plant1,
      ASSET_PATHS.nature.plant2,
      ASSET_PATHS.nature.rockMoss,
      ASSET_PATHS.nature.bushBerries,
      ASSET_PATHS.nature.butterflyPm,
      ASSET_PATHS.nature.birdParrot,
      ASSET_PATHS.nature.birdGull,
    ]);
  }

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    this.dispose();
    this.quality = qualityTier;
    this.root = new THREE.Group();
    this.root.name = 'PhenopredictForestScene';
    parent.add(this.root);

    this.buildMeadowGround();
    this.buildSunbeamsAndClouds();
    this.buildInstancedGrassMeadow();
    this.buildFloatingPetals();
    this.buildCentralPhenopredictFlowerAndChart();
    void this.populateNatureModels();

    this.fadeCache = captureFadeCache(this.root);
  }

  private buildMeadowGround(): void {
    if (!this.root) return;
    const geo = new THREE.PlaneGeometry(52, 46, 72, 64);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const colSunMeadow = new THREE.Color('#6aa832');
    const colLush = new THREE.Color('#2d6b28');
    const colShade = new THREE.Color('#194121');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = meadowHeightAt(x, z);
      pos.setY(i, y);

      const sunSpot = Math.exp(-((x * x) * 0.08 + ((z + 2) * (z + 2)) * 0.035));
      const shadeNoise = 0.5 + 0.5 * Math.sin(x * 0.45 + z * 0.35);
      tmp.copy(colLush).lerp(colShade, shadeNoise * 0.42).lerp(colSunMeadow, sunSpot * 0.85);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(geo, mat);
    ground.position.y = -0.02;
    this.root.add(ground);
    this.disposables.push(geo, mat);
  }

  private buildSunbeamsAndClouds(): void {
    if (!this.root) return;

    // Warm golden diagonal light shafts entering through center canopy clearing
    const beamGeo = new THREE.ConeGeometry(1.9, 14, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#fff2b8',
      transparent: true,
      opacity: 0.095,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const beamSpecs = [
      { x: 0.4, z: -3.2, rz: -0.22, sx: 1.0 },
      { x: -1.1, z: -4.8, rz: -0.25, sx: 1.3 },
      { x: 1.9, z: -2.4, rz: -0.18, sx: 0.85 },
      { x: 0.1, z: -6.5, rz: -0.2, sx: 1.6 },
    ];
    for (const s of beamSpecs) {
      const m = new THREE.Mesh(beamGeo, beamMat);
      m.position.set(s.x, 4.9, s.z);
      m.rotation.z = s.rz;
      m.scale.set(s.sx, 1, s.sx);
      this.sunbeamMeshes.push(m);
      this.root.add(m);
    }

    // Soft distant drifting cumulus cloud banks
    const cloudGeo = new THREE.SphereGeometry(2.6, 12, 8);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const cl = new THREE.Mesh(cloudGeo, cloudMat);
      cl.position.set(-14 + i * 5.8, 7.6 + (i % 2) * 1.1, -22 - (i % 3) * 2.5);
      cl.scale.set(2.2, 0.55, 0.8);
      cl.userData = { baseY: cl.position.y, idx: i };
      this.cloudMeshes.push(cl);
      this.root.add(cl);
    }

    this.disposables.push(beamGeo, beamMat, cloudGeo, cloudMat);
  }

  private buildInstancedGrassMeadow(): void {
    if (!this.root) return;
    const count = this.quality === 'LOW' ? 500 : this.quality === 'MEDIUM' ? 950 : 1450;
    const geo = new THREE.PlaneGeometry(0.055, 0.48, 1, 3);
    geo.translate(0, 0.24, 0);
    // Taper blade tip
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = y / 0.48;
      pos.setX(i, pos.getX(i) * (1 - t * 0.85));
    }

    const mat = new THREE.MeshStandardMaterial({
      color: '#6ec445',
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;

    const colBright = new THREE.Color('#8ee048');
    const colRich = new THREE.Color('#3b8a2f');
    const colTip = new THREE.Color('#c2ef67');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 17.5;
      const z = -9.5 + Math.random() * 14.0;
      const y = meadowHeightAt(x, z) - 0.02;
      const h = 0.65 + Math.random() * 1.15;
      const ry = Math.random() * Math.PI * 2;
      const phase = x * 0.55 + z * 0.4 + Math.random() * 0.8;

      this.grassBaseMatrices.push({ x, y, z, h, ry, phase });

      tmpCol.copy(colRich).lerp(colBright, Math.random() * 0.75);
      if (Math.abs(x) < 3.0) tmpCol.lerp(colTip, 0.35);
      inst.setColorAt(i, tmpCol);
    }
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

    this.grassMesh = inst;
    this.root.add(inst);
    this.disposables.push(geo, mat);
  }

  private buildFloatingPetals(): void {
    if (!this.root) return;
    const count = this.quality === 'LOW' ? 80 : 180;
    const geo = new THREE.CircleGeometry(0.036, 5);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;

    const palette = ['#ff88b8', '#ffdf6e', '#ffffff', '#ff7066', '#b8ff9e'].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      this.petalData.push({
        x: (Math.random() - 0.5) * 14,
        y: 0.3 + Math.random() * 5.2,
        z: -5 + Math.random() * 9.5,
        vx: 0.25 + Math.random() * 0.35,
        vy: -0.18 - Math.random() * 0.22,
        vz: (Math.random() - 0.5) * 0.16,
        rotSpeed: 1.5 + Math.random() * 2.5,
        scale: 0.65 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
      });
      inst.setColorAt(i, palette[i % palette.length]);
    }
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

    this.petalMesh = inst;
    this.root.add(inst);
    this.disposables.push(geo, mat);
  }

  private buildCentralPhenopredictFlowerAndChart(): void {
    if (!this.root) return;
    const g = new THREE.Group();
    g.name = 'PhenopredictHeroBloom';
    g.position.set(1.55, meadowHeightAt(1.55, -0.35), -0.35);
    this.heroGroup = g;
    this.root.add(g);

    // 1. Glowing organic roots spreading into forest floor
    const rootMat = new THREE.MeshStandardMaterial({
      color: '#4de39c',
      emissive: '#38f0a2',
      emissiveIntensity: 0.85,
      roughness: 0.45,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.25, 0),
        new THREE.Vector3(Math.cos(a) * 0.45, 0.08, Math.sin(a) * 0.45),
        new THREE.Vector3(Math.cos(a) * 1.1, -0.02, Math.sin(a) * 1.1),
      ]);
      const rGeo = new THREE.TubeGeometry(curve, 14, 0.028, 6, false);
      const rMesh = new THREE.Mesh(rGeo, rootMat.clone());
      g.add(rMesh);
      this.rootVeins.push(rMesh);
      this.disposables.push(rGeo, rMesh.material as THREE.Material);
    }

    // 2. Sculptural botanical stem + unfolding layered flower
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.08, 0.72, 0.06),
      new THREE.Vector3(-0.04, 1.38, -0.04),
      new THREE.Vector3(0, 1.92, 0),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 20, 0.052, 8, false);
    const stemMat = new THREE.MeshStandardMaterial({
      color: '#3f8c3d',
      emissive: '#256e35',
      emissiveIntensity: 0.35,
      roughness: 0.6,
    });
    g.add(new THREE.Mesh(stemGeo, stemMat));
    this.disposables.push(rootMat, stemGeo, stemMat);

    // Layered unfolding petals around flower receptacle at top
    const bloomHead = new THREE.Group();
    bloomHead.position.set(0, 1.94, 0);
    g.add(bloomHead);

    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(0.18, 0.25, 0, 0.56);
    petalShape.quadraticCurveTo(-0.18, 0.25, 0, 0);
    const petalGeo = new THREE.ShapeGeometry(petalShape, 10);

    const innerPetalMat = new THREE.MeshStandardMaterial({
      color: '#ff96c5',
      emissive: '#ff529a',
      emissiveIntensity: 0.45,
      roughness: 0.35,
      side: THREE.DoubleSide,
    });
    const outerPetalMat = new THREE.MeshStandardMaterial({
      color: '#ffd978',
      emissive: '#f5a623',
      emissiveIntensity: 0.35,
      roughness: 0.4,
      side: THREE.DoubleSide,
    });
    this.disposables.push(petalGeo, innerPetalMat, outerPetalMat);

    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 6 : 8;
      const mat = ring === 0 ? innerPetalMat : outerPetalMat;
      for (let i = 0; i < count; i++) {
        const ringHolder = new THREE.Group();
        ringHolder.rotation.y = (i / count) * Math.PI * 2 + ring * 0.25;
        const pivot = new THREE.Group();
        const mesh = new THREE.Mesh(petalGeo, mat);
        mesh.scale.setScalar(ring === 0 ? 0.72 : 0.92);
        pivot.add(mesh);
        ringHolder.add(pivot);
        bloomHead.add(ringHolder);
        this.bloomPetals.push({
          pivot,
          basePitch: ring === 0 ? 0.32 : 0.55,
          openPitch: ring === 0 ? 0.95 : 1.24,
        });
      }
    }

    // 3. A, T, G, C floating genetic symbols spiraling down toward roots
    const codons: Array<[string, string]> = [
      ['A', 'rgba(92,242,176,0.92)'],
      ['T', 'rgba(255,156,200,0.92)'],
      ['G', 'rgba(255,222,120,0.92)'],
      ['C', 'rgba(130,224,255,0.92)'],
    ];
    for (let i = 0; i < 4; i++) {
      const tex = createCodonTexture(codons[i][0], codons[i][1]);
      const sMat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(sMat);
      sp.scale.set(0.32, 0.32, 0.32);
      g.add(sp);
      this.codonSprites.push({ sprite: sp, phase: (i / 4) * Math.PI * 2 });
      this.disposables.push(tex, sMat);
    }

    // 4. Seeds organizing into floating "ILLUSTRATIVE VISUALIZATION" bar/scatter chart above bloom
    const chartGroup = new THREE.Group();
    chartGroup.position.set(0, 2.75, 0);
    g.add(chartGroup);

    const chartLabelTex = createChartLabelTexture();
    const chartMat = new THREE.SpriteMaterial({
      map: chartLabelTex,
      transparent: true,
      opacity: 0.94,
    });
    const chartBadge = new THREE.Sprite(chartMat);
    chartBadge.position.set(0, 0.62, 0);
    chartBadge.scale.set(1.55, 0.3, 1);
    chartGroup.add(chartBadge);

    const seedCount = 28;
    const sGeo = new THREE.SphereGeometry(0.032, 8, 6);
    const sMat = new THREE.MeshStandardMaterial({
      color: '#5CF2B0',
      emissive: '#38e89e',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const seedInst = new THREE.InstancedMesh(sGeo, sMat, seedCount);
    seedInst.frustumCulled = false;

    const heights = [0.22, 0.45, 0.38, 0.56, 0.49, 0.66, 0.42];
    for (let i = 0; i < seedCount; i++) {
      const colIdx = i % 7;
      const rowIdx = Math.floor(i / 7);
      const tx = (colIdx - 3) * 0.16;
      const ty = -0.15 + rowIdx * 0.12 + heights[colIdx] * 0.22;
      this.flowerSeeds.push({
        start: new THREE.Vector3(0, -0.78, 0),
        chartTarget: new THREE.Vector3(tx, ty, 0),
      });
    }
    chartGroup.add(seedInst);
    this.seedPointsMesh = seedInst;
    this.disposables.push(chartLabelTex, chartMat, sGeo, sMat);
  }

  private async populateNatureModels(): Promise<void> {
    if (!this.root) return;

    // 1. Massive framing Ancient Trees (matching Reference 1 left & right trunks + depth canopy)
    const treePlacements = [
      { url: ASSET_PATHS.nature.treeArt, x: -3.7, z: -1.6, h: 7.4, ry: 0.4 },
      { url: ASSET_PATHS.nature.treeArt, x: 4.5, z: -2.4, h: 7.8, ry: -0.9 },
      { url: ASSET_PATHS.nature.treeCommon1, x: -1.9, z: -7.5, h: 6.4, ry: 1.2 },
      { url: ASSET_PATHS.nature.treeWillow, x: 2.3, z: -8.2, h: 6.6, ry: -0.5 },
      { url: ASSET_PATHS.nature.treeCommon1, x: -5.8, z: -6.2, h: 6.8, ry: 2.1 },
      { url: ASSET_PATHS.nature.treeWillow, x: 6.2, z: -6.8, h: 6.5, ry: -1.8 },
    ];
    for (let i = 0; i < treePlacements.length; i++) {
      const spec = treePlacements[i];
      try {
        const t = await assetManager.loadInstance(spec.url, {
          targetHeight: spec.h,
          groundAtZeroY: true,
        });
        t.scene.position.set(spec.x, meadowHeightAt(spec.x, spec.z) - 0.12, spec.z);
        t.scene.rotation.y = spec.ry;
        this.root.add(t.scene);
        this.swayTrees.push({ obj: t.scene, baseRotZ: 0, phase: i * 1.1, amp: 0.014 });
      } catch {
        // Optional background tree
      }
    }

    if (!this.root) return;

    // 2. Central flowering branch paired beside the Phenopredict hero structure
    if (this.heroGroup) {
      try {
        const bf = await assetManager.loadInstance(ASSET_PATHS.nature.branchFlowers, {
          targetHeight: 2.4,
          groundAtZeroY: true,
        });
        bf.scene.position.set(0.42, -0.04, -0.25);
        bf.scene.rotation.y = -0.55;
        this.heroGroup.add(bf.scene);
      } catch {
        // Ignore optional branch
      }
    }

    // 3. Wildflowers, bushes, and mossy rocks across foreground & clearing edges
    const floraSpecs = [
      { url: ASSET_PATHS.nature.flowersCluster, x: -2.4, z: 1.5, h: 0.55 },
      { url: ASSET_PATHS.nature.flowersCluster, x: 2.9, z: 1.4, h: 0.58 },
      { url: ASSET_PATHS.nature.flower1, x: -1.5, z: 1.9, h: 0.42 },
      { url: ASSET_PATHS.nature.flower3, x: 0.5, z: 1.85, h: 0.46 },
      { url: ASSET_PATHS.nature.flower1, x: 2.2, z: 1.95, h: 0.45 },
      { url: ASSET_PATHS.nature.flower3, x: -2.95, z: 0.3, h: 0.52 },
      { url: ASSET_PATHS.nature.plant1, x: -1.85, z: -2.8, h: 0.9 },
      { url: ASSET_PATHS.nature.plant2, x: 2.8, z: -3.1, h: 0.95 },
      { url: ASSET_PATHS.nature.bushBerries, x: -4.2, z: 0.6, h: 1.15 },
      { url: ASSET_PATHS.nature.rockMoss, x: -2.7, z: -4.5, h: 0.85 },
      { url: ASSET_PATHS.nature.rockMoss, x: 3.1, z: -4.9, h: 0.95 },
    ];
    for (let i = 0; i < floraSpecs.length; i++) {
      const f = floraSpecs[i];
      try {
        const m = await assetManager.loadInstance(f.url, {
          targetHeight: f.h,
          groundAtZeroY: true,
        });
        m.scene.position.set(f.x, meadowHeightAt(f.x, f.z) - 0.04, f.z);
        m.scene.rotation.y = i * 0.95;
        this.root.add(m.scene);
        this.swayTrees.push({ obj: m.scene, baseRotZ: 0, phase: i * 0.7, amp: 0.025 });
      } catch {
        // Skip optional prop
      }
    }

    if (!this.root) return;

    // 4. Fluttering Butterflies along unique organic paths
    const bCount = this.quality === 'LOW' ? 3 : 5;
    for (let i = 0; i < bCount; i++) {
      try {
        const b = await assetManager.loadInstance(ASSET_PATHS.nature.butterflyPm, {
          targetMaxExtent: 0.28,
        });
        const wingBones: THREE.Object3D[] = [];
        b.scene.traverse((obj) => {
          if (/bn_[lr]_(up|down)wing_01$/i.test(obj.name)) {
            wingBones.push(obj);
          }
        });
        this.butterflies.push({
          group: b.scene,
          wingBones,
          center: new THREE.Vector3(i % 2 === 0 ? 1.4 - i * 0.55 : -1.2 + i * 0.3, 1.35 + (i % 3) * 0.38, 0.2 - i * 0.6),
          rx: 1.0 + (i % 3) * 0.45,
          ry: 0.28 + (i % 2) * 0.14,
          rz: 0.85 + (i % 2) * 0.4,
          speed: 0.55 + (i % 3) * 0.18,
          phase: i * 1.45,
          flapSpeed: 10.5 + (i % 3) * 2.1,
        });
        this.root.add(b.scene);
      } catch {
        // Ignore if butterfly fails
      }
    }

    if (!this.root) return;

    // 5. Soaring Sky Birds in distant sunlight opening
    try {
      for (let i = 0; i < 2; i++) {
        const bird = await assetManager.loadInstance(ASSET_PATHS.nature.birdParrot, {
          targetMaxExtent: 0.55,
        });
        const mixer = new THREE.AnimationMixer(bird.scene);
        if (bird.animations[0]) {
          const act = mixer.clipAction(bird.animations[0]);
          act.time = i * 0.7;
          act.play();
        }
        this.birdMixers.push(mixer);
        this.soaringBirds.push({
          obj: bird.scene,
          phase: i * 2.6,
          speed: 0.24 + i * 0.06,
          radius: 4.5 + i * 2.2,
          y: 4.6 + i * 0.9,
        });
        this.root.add(bird.scene);
      }
    } catch {
      // Optional birds
    }

    if (this.root) {
      this.fadeCache = captureFadeCache(this.root);
    }
  }

  public setTransitionAlpha(alpha: number): void {
    if (this.fadeCache) {
      applyFadeAlpha(this.fadeCache, alpha);
    }
  }

  public update(ctx: SceneUpdateContext): void {
    if (!this.root) return;

    const motion = ctx.prefersReducedMotion ? 0 : 1;
    const isMobile = ctx.viewportAspect < 0.85;

    if (this.heroGroup) {
      const tgtX = isMobile ? 0.0 : ctx.preferredSide === 'left' ? -1.45 : 1.55;
      const tgtY = isMobile ? 0.35 : meadowHeightAt(tgtX, -0.35);
      this.heroGroup.position.x = THREE.MathUtils.lerp(this.heroGroup.position.x, tgtX, 0.12);
      this.heroGroup.position.y = THREE.MathUtils.lerp(this.heroGroup.position.y, tgtY, 0.12);
      this.heroGroup.rotation.y = (ctx.pointerX * 0.18) * motion;
    }

    // Wind waves through meadow grass & trees (always alive even when scroll stops)
    if (this.grassMesh) {
      const pointerPushX = ctx.pointerActive ? ctx.pointerX * 2.2 : 99;
      for (let i = 0; i < this.grassBaseMatrices.length; i++) {
        const g = this.grassBaseMatrices[i];
        const wave = motion > 0 ? Math.sin(ctx.elapsed * 2.1 + g.phase) * 0.24 : 0;
        const nearPtr = Math.max(0, 1 - Math.abs(g.x - pointerPushX) * 0.6) * 0.25 * motion;
        this.dummy.position.set(g.x, g.y, g.z);
        this.dummy.rotation.set(wave * 0.6, g.ry, wave + nearPtr);
        this.dummy.scale.set(1, g.h, 1);
        this.dummy.updateMatrix();
        this.grassMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.grassMesh.instanceMatrix.needsUpdate = true;
    }

    if (motion > 0) {
      for (const st of this.swayTrees) {
        st.obj.rotation.z = st.baseRotZ + Math.sin(ctx.elapsed * 0.95 + st.phase) * st.amp;
      }

      for (let i = 0; i < this.sunbeamMeshes.length; i++) {
        const m = this.sunbeamMeshes[i];
        (m.material as THREE.MeshBasicMaterial).opacity =
          (0.08 + 0.03 * Math.sin(ctx.elapsed * 0.7 + i * 1.3)) * ctx.transitionAlpha;
      }

      for (const cl of this.cloudMeshes) {
        cl.position.x += ctx.dt * 0.22;
        if (cl.position.x > 16) cl.position.x = -16;
      }
    }

    // Floating flower petals drifting across sunlit meadow
    if (this.petalMesh) {
      for (let i = 0; i < this.petalData.length; i++) {
        const p = this.petalData[i];
        if (motion > 0) {
          p.x += (p.vx + Math.sin(ctx.elapsed + p.phase) * 0.14) * ctx.dt;
          p.y += p.vy * ctx.dt;
          p.z += p.vz * ctx.dt;
          if (p.y < 0.05) p.y = 4.9;
          if (p.x > 7.5) p.x = -7.5;
        }
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(ctx.elapsed * p.rotSpeed + p.phase, ctx.elapsed * 0.8, p.phase);
        this.dummy.scale.setScalar(p.scale);
        this.dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.petalMesh.instanceMatrix.needsUpdate = true;
    }

    // Butterflies curved paths + bone-driven wing flaps
    for (const b of this.butterflies) {
      const t = ctx.elapsed * b.speed + b.phase;
      if (motion > 0) {
        const nx = b.center.x + Math.sin(t) * b.rx;
        const ny = b.center.y + Math.sin(t * 2.1) * b.ry;
        const nz = b.center.z + Math.cos(t * 0.85) * b.rz;
        const dx = nx - b.group.position.x;
        const dz = nz - b.group.position.z;
        b.group.position.set(nx, ny, nz);
        if (dx * dx + dz * dz > 1e-6) {
          b.group.rotation.y = Math.atan2(dx, dz);
        }
      }
      const flap = Math.sin(ctx.elapsed * b.flapSpeed + b.phase) * 0.72;
      for (const bone of b.wingBones) {
        const sign = bone.name.includes('_r_') ? 1 : -1;
        bone.rotation.z = flap * sign;
      }
    }

    // Soaring sky birds
    for (const m of this.birdMixers) m.update(ctx.dt * motion);
    for (const sb of this.soaringBirds) {
      const a = ctx.elapsed * sb.speed + sb.phase;
      const nx = Math.cos(a) * sb.radius;
      const nz = -7.5 + Math.sin(a) * sb.radius * 0.55;
      const dx = -Math.sin(a) * sb.radius;
      const dz = Math.cos(a) * sb.radius * 0.55;
      sb.obj.position.set(nx, sb.y + Math.sin(a * 2) * 0.3, nz);
      sb.obj.rotation.y = Math.atan2(dx, dz);
    }

    // PHENOPREDICT Signature Loop: A/T/G/C spiral down -> root glow -> flower bloom -> seed chart
    const cycle = motion > 0 ? ((ctx.elapsed * 0.16) % 1) : 0.75;
    for (let i = 0; i < this.codonSprites.length; i++) {
      const cs = this.codonSprites[i];
      const u = (cycle + i * 0.12) % 1;
      const angle = cs.phase + u * Math.PI * 3.5;
      const rad = THREE.MathUtils.lerp(0.88, 0.25, u);
      cs.sprite.position.set(
        Math.cos(angle) * rad,
        THREE.MathUtils.lerp(2.15, 0.18, u),
        Math.sin(angle) * rad
      );
      (cs.sprite.material as THREE.SpriteMaterial).opacity =
        Math.sin(u * Math.PI) * ctx.transitionAlpha;
    }

    const pulse = 0.65 + 0.55 * Math.sin(cycle * Math.PI * 2);
    for (let i = 0; i < this.rootVeins.length; i++) {
      const m = this.rootVeins[i].material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 0.5 + pulse * 0.85;
    }

    const bloomAmt = 0.5 + 0.5 * Math.sin(cycle * Math.PI);
    for (const bp of this.bloomPetals) {
      bp.pivot.rotation.x = THREE.MathUtils.lerp(bp.basePitch, bp.openPitch, bloomAmt);
    }

    if (this.seedPointsMesh) {
      const chartFormation = THREE.MathUtils.smoothstep(cycle, 0.25, 0.75);
      for (let i = 0; i < this.flowerSeeds.length; i++) {
        const fs = this.flowerSeeds[i];
        this.dummy.position.lerpVectors(fs.start, fs.chartTarget, chartFormation);
        this.dummy.position.y += Math.sin(ctx.elapsed * 2 + i) * 0.015 * motion;
        this.dummy.scale.setScalar(0.65 + 0.45 * chartFormation);
        this.dummy.updateMatrix();
        this.seedPointsMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.seedPointsMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public exit(): void {
    // Kept mounted/reused cleanly
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
    for (const m of this.birdMixers) m.stopAllAction();
    this.birdMixers = [];
    this.butterflies = [];
    this.soaringBirds = [];
    this.swayTrees = [];
    this.grassBaseMatrices = [];
    this.petalData = [];
    this.sunbeamMeshes = [];
    this.cloudMeshes = [];
    this.codonSprites = [];
    this.rootVeins = [];
    this.bloomPetals = [];
    this.flowerSeeds = [];
    if (this.root) {
      this.root.parent?.remove(this.root);
      this.root = null;
    }
    this.fadeCache = null;
  }
}
