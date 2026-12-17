import * as THREE from 'three';
import { PORTFOLIO_CONFIG, type ProjectAccent } from '../../config/portfolio';
import type { QualityTier } from '../../context/ExperienceContext';
import { barkGrowthFragmentShader, barkGrowthVertexShader } from '../../shaders/cellTreeShaders';
import type {
  SceneInteractionCallbacks,
  SceneModule,
  SceneUpdateContext,
} from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

function getAccentHex(accent: ProjectAccent): string {
  switch (accent) {
    case 'gold':
      return '#D9AC63';
    case 'coral':
      return '#FF7A66';
    case 'sage':
      return '#89BDA5';
    case 'emerald':
    default:
      return '#5CF2B0';
  }
}

interface TreeFruitRig {
  projectIndex: number;
  projectId: string;
  slug: string;
  accentColor: THREE.Color;
  group: THREE.Group;
  baseY: number;
  hitTarget: THREE.Mesh;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  petals: Array<{ mesh: THREE.Mesh; angle: number }>;
  rootMaterial: THREE.ShaderMaterial;
  branchMaterial: THREE.ShaderMaterial;
  rootHitMesh: THREE.Mesh;
  openFactor: number;
}

export class ProjectTreeScene implements SceneModule {
  public readonly id = 'root';

  private rootGroup: THREE.Group | null = null;
  private treeGroup: THREE.Group | null = null;
  private trunkMaterials: THREE.ShaderMaterial[] = [];
  private fruits: TreeFruitRig[] = [];
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  private activeHoveredIndex = -1;
  private fadeCache: SceneFadeCache | null = null;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();

  public async preload(): Promise<void> {}

  public syncExternalState(state: {
    hoveredTreeProjectIndex?: number;
  }): void {
    if (typeof state.hoveredTreeProjectIndex === 'number') {
      this.activeHoveredIndex = state.hoveredTreeProjectIndex;
    }
  }

  public onPointerMove(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    callbacks: SceneInteractionCallbacks
  ): void {
    this.ndc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndc, camera);
    const hits = this.raycaster.intersectObjects(this.getRaycastTargets(), false);
    if (hits.length > 0) {
      const idx = Number(hits[0].object.userData?.projectIndex ?? -1);
      this.activeHoveredIndex = idx;
      callbacks.onHoverTreeProject?.(idx);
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
    const hits = this.raycaster.intersectObjects(this.getRaycastTargets(), false);
    if (hits.length > 0) {
      const slug = String(hits[0].object.userData?.slug ?? '');
      const kind = String(hits[0].object.userData?.kind ?? '');
      const idx = Number(hits[0].object.userData?.projectIndex ?? -1);
      if (kind === 'fruit' && slug) {
        callbacks.onSelectTreeProject?.(slug);
      } else {
        this.activeHoveredIndex = idx;
        callbacks.onHoverTreeProject?.(idx);
      }
    }
  }

  public getFocusTarget(out: THREE.Vector3): boolean {
    if (this.activeHoveredIndex < 0) return false;
    return this.getFruitWorldPosition(this.activeHoveredIndex, out);
  }

  public setHoveredProjectIndex(index: number): void {
    this.activeHoveredIndex = index;
  }

  public getRaycastTargets(): THREE.Object3D[] {
    const list: THREE.Object3D[] = [];
    for (const f of this.fruits) {
      list.push(f.hitTarget, f.rootHitMesh);
    }
    return list;
  }

  public getFruitWorldPosition(index: number, out: THREE.Vector3): boolean {
    const fruit = this.fruits[index];
    if (!fruit) return false;
    fruit.group.getWorldPosition(out);
    return true;
  }

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    if (this.rootGroup) return;

    const root = new THREE.Group();
    root.name = 'ProjectTreeSceneRoot';
    this.rootGroup = root;

    const tree = new THREE.Group();
    tree.name = 'LivingGenomeTree';
    tree.position.set(0.55, -1.65, -0.4);
    root.add(tree);
    this.treeGroup = tree;

    // 1. Twisted DNA-to-Trunk twin core strands thickening upward
    const trunkBaseMat = new THREE.ShaderMaterial({
      uniforms: {
        uGrowth: { value: 1 },
        uHighlight: { value: 0.25 },
        uTime: { value: 0 },
        uFadeAlpha: { value: 1 },
        uBarkColor: { value: new THREE.Color('#0c221b') },
        uAccentColor: { value: new THREE.Color('#5CF2B0') },
      },
      vertexShader: barkGrowthVertexShader,
      fragmentShader: barkGrowthFragmentShader,
    });
    this.trunkMaterials.push(trunkBaseMat);
    this.materials.push(trunkBaseMat);

    for (let strand = 0; strand < 2; strand++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const twist = u * Math.PI * 2.5 + strand * Math.PI;
        const rad = 0.24 * (1 - u * 0.52);
        const y = u * 2.25;
        pts.push(new THREE.Vector3(Math.cos(twist) * rad, y, Math.sin(twist) * rad));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = new THREE.TubeGeometry(curve, qualityTier === 'LOW' ? 24 : 40, 0.14, 8, false);
      const mesh = new THREE.Mesh(geo, trunkBaseMat);
      tree.add(mesh);
      this.geometries.push(geo);
    }

    // 2. Sculpted Petal Geometry shared across the 4 Glass Fruits
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.bezierCurveTo(0.13, 0.11, 0.15, 0.28, 0, 0.39);
    petalShape.bezierCurveTo(-0.15, 0.28, -0.13, 0.11, 0, 0);
    const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
      curveSegments: 8,
    });
    petalGeo.translate(0, -0.04, 0);

    const glassFruitGeo = new THREE.IcosahedronGeometry(0.24, qualityTier === 'LOW' ? 2 : 3);
    const coreGeo = new THREE.OctahedronGeometry(0.11, 2);
    const hitGeo = new THREE.SphereGeometry(0.42, 12, 12);
    this.geometries.push(petalGeo, glassFruitGeo, coreGeo, hitGeo);

    // 3. Four Root -> Branch -> Glass Fruit Systems (1 per project)
    const branchSpecs = [
      { rootAngle: -2.4, branchEnd: new THREE.Vector3(-1.55, 2.72, 0.55) },  // Phenopredict
      { rootAngle: -0.9, branchEnd: new THREE.Vector3(0.48, 3.18, 0.92) },   // Garuda
      { rootAngle: 0.75, branchEnd: new THREE.Vector3(1.62, 2.65, -0.35) },  // Sherlock
      { rootAngle: 2.35, branchEnd: new THREE.Vector3(-0.62, 2.35, -1.12) }, // SignalRelay
    ];

    PORTFOLIO_CONFIG.projects.forEach((project, idx) => {
      const spec = branchSpecs[idx] ?? branchSpecs[0];
      const accentHex = getAccentHex(project.accent);
      const accentColor = new THREE.Color(accentHex);

      // Connected Root Material & Mesh
      const rootMat = new THREE.ShaderMaterial({
        uniforms: {
          uGrowth: { value: 1 },
          uHighlight: { value: 0.2 },
          uTime: { value: 0 },
          uFadeAlpha: { value: 1 },
          uBarkColor: { value: new THREE.Color('#0a1b16') },
          uAccentColor: { value: accentColor.clone() },
        },
        vertexShader: barkGrowthVertexShader,
        fragmentShader: barkGrowthFragmentShader,
      });

      const branchMat = new THREE.ShaderMaterial({
        uniforms: {
          uGrowth: { value: 1 },
          uHighlight: { value: 0.2 },
          uTime: { value: 0 },
          uFadeAlpha: { value: 1 },
          uBarkColor: { value: new THREE.Color('#0f261f') },
          uAccentColor: { value: accentColor.clone() },
        },
        vertexShader: barkGrowthVertexShader,
        fragmentShader: barkGrowthFragmentShader,
      });
      this.materials.push(rootMat, branchMat);

      // Root spline spreading radially outward on the ground
      const rA = spec.rootAngle;
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(rA) * 0.16, 0.35, Math.sin(rA) * 0.16),
        new THREE.Vector3(Math.cos(rA + 0.15) * 0.85, 0.05, Math.sin(rA + 0.15) * 0.85),
        new THREE.Vector3(Math.cos(rA - 0.1) * 1.85, -0.02, Math.sin(rA - 0.1) * 1.85),
        new THREE.Vector3(Math.cos(rA + 0.08) * 2.85, -0.03, Math.sin(rA + 0.08) * 2.85),
      ]);
      const rootGeo = new THREE.TubeGeometry(rootCurve, 28, 0.045, 7, false);
      const rootMesh = new THREE.Mesh(rootGeo, rootMat);
      rootMesh.userData = { projectIndex: idx, kind: 'root', slug: project.slug };
      tree.add(rootMesh);
      this.geometries.push(rootGeo);

      // Branch spline arcing from upper trunk to fruit origin
      const branchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.85, 0),
        new THREE.Vector3(spec.branchEnd.x * 0.45, 2.25, spec.branchEnd.z * 0.45),
        spec.branchEnd.clone(),
      ]);
      const branchGeo = new THREE.TubeGeometry(branchCurve, 24, 0.042, 7, false);
      const branchMesh = new THREE.Mesh(branchGeo, branchMat);
      tree.add(branchMesh);
      this.geometries.push(branchGeo);

      // Fruit group suspended cleanly below branch tip
      const fruitGroup = new THREE.Group();
      fruitGroup.position.copy(spec.branchEnd).add(new THREE.Vector3(0, -0.22, 0));
      tree.add(fruitGroup);

      const glassMat = new THREE.MeshPhysicalMaterial({
        color: '#112a22',
        emissive: accentColor.clone(),
        emissiveIntensity: 0.14,
        roughness: 0.08,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.75,
        transparent: true,
        opacity: 0.56,
      });
      const coreMat = new THREE.MeshStandardMaterial({
        color: accentColor.clone(),
        emissive: accentColor.clone(),
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.2,
      });
      const petalMat = new THREE.MeshPhysicalMaterial({
        color: '#0c1f19',
        emissive: accentColor.clone(),
        emissiveIntensity: 0.18,
        roughness: 0.32,
        metalness: 0.58,
        clearcoat: 0.5,
      });
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      this.materials.push(glassMat, coreMat, petalMat, hitMat);

      const glassMesh = new THREE.Mesh(glassFruitGeo, glassMat);
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      const hitTarget = new THREE.Mesh(hitGeo, hitMat);
      hitTarget.userData = { projectIndex: idx, kind: 'fruit', slug: project.slug };

      fruitGroup.add(glassMesh, coreMesh, hitTarget);

      // 5 enveloping petals per fruit that open on hover/approach
      const petals: Array<{ mesh: THREE.Mesh; angle: number }> = [];
      for (let p = 0; p < 5; p++) {
        const angle = (p / 5) * Math.PI * 2;
        const pMesh = new THREE.Mesh(petalGeo, petalMat);
        pMesh.position.set(Math.cos(angle) * 0.19, -0.14, Math.sin(angle) * 0.19);
        pMesh.rotation.order = 'YXZ';
        pMesh.rotation.y = -angle + Math.PI * 0.5;
        pMesh.rotation.x = 0.24;
        fruitGroup.add(pMesh);
        petals.push({ mesh: pMesh, angle });
      }

      this.fruits.push({
        projectIndex: idx,
        projectId: project.id,
        slug: project.slug,
        accentColor,
        group: fruitGroup,
        baseY: fruitGroup.position.y,
        hitTarget,
        coreMesh,
        coreMat,
        glassMat,
        petals,
        rootMaterial: rootMat,
        branchMaterial: branchMat,
        rootHitMesh: rootMesh,
        openFactor: 0,
      });
    });

    parent.add(root);
    this.fadeCache = captureFadeCache(root);
  }

  public setTransitionAlpha(alpha: number): void {
    if (this.fadeCache) {
      applyFadeAlpha(this.fadeCache, alpha);
    }
  }

  public update(ctx: SceneUpdateContext): void {
    if (!this.rootGroup || !this.treeGroup || !this.rootGroup.visible) return;

    const isMobile = ctx.viewportAspect < 0.85;
    this.treeGroup.position.set(isMobile ? 0 : 1.32, isMobile ? -1.15 : -1.58, isMobile ? -0.9 : -0.35);
    this.treeGroup.scale.setScalar(isMobile ? 0.64 : 0.86);

    if (!ctx.prefersReducedMotion) {
      this.treeGroup.rotation.y = Math.sin(ctx.elapsed * 0.16) * 0.12 + ctx.pointerX * 0.08;
    }

    const growth = Math.min(1, Math.max(0.25, ctx.scrollProgress * 3.5));
    for (const tm of this.trunkMaterials) {
      tm.uniforms.uTime.value = ctx.elapsed;
      tm.uniforms.uGrowth.value = growth;
    }

    const damp = 1 - Math.exp(-7.5 * Math.max(0.001, ctx.dt));

    for (let i = 0; i < this.fruits.length; i++) {
      const f = this.fruits[i];
      const isHovered = this.activeHoveredIndex === f.projectIndex;
      const targetOpen = isHovered ? 1 : 0;
      f.openFactor += (targetOpen - f.openFactor) * damp;

      f.rootMaterial.uniforms.uTime.value = ctx.elapsed;
      f.rootMaterial.uniforms.uHighlight.value = 0.2 + f.openFactor * 1.1;
      f.branchMaterial.uniforms.uTime.value = ctx.elapsed;
      f.branchMaterial.uniforms.uHighlight.value = 0.2 + f.openFactor * 1.15;

      f.coreMat.emissiveIntensity = 0.85 + f.openFactor * 1.7;
      f.glassMat.emissiveIntensity = 0.14 + f.openFactor * 0.42;

      if (!ctx.prefersReducedMotion) {
        f.coreMesh.rotation.y = ctx.elapsed * (0.55 + f.openFactor * 0.9);
        f.group.position.y = f.baseY + Math.sin(ctx.elapsed * 1.2 + i) * 0.035;
      } else {
        f.group.position.y = f.baseY;
      }

      for (const petal of f.petals) {
        petal.mesh.rotation.x = 0.24 + f.openFactor * 0.72;
      }
    }
  }

  public exit(): void {
    if (this.rootGroup) {
      this.rootGroup.visible = false;
    }
  }

  public dispose(): void {
    if (this.rootGroup && this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.fruits = [];
    this.trunkMaterials = [];
    this.geometries = [];
    this.materials = [];
    this.rootGroup = null;
    this.treeGroup = null;
  }
}
