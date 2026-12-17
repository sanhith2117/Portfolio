import * as THREE from 'three';
import { PORTFOLIO_CONFIG } from '../../config/portfolio';
import type { QualityTier } from '../../context/ExperienceContext';
import type {
  SceneInteractionCallbacks,
  SceneModule,
  SceneUpdateContext,
  SkillOrbData,
} from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

interface SkillOrbRig {
  data: SkillOrbData;
  mesh: THREE.Mesh;
  mat: THREE.MeshPhysicalMaterial;
  ringIndex: number;
  orbitRadius: number;
  baseAngle: number;
  orbitSpeed: number;
  tiltMatrix: THREE.Matrix4;
  homePos: THREE.Vector3;
  dragOffset: THREE.Vector3;
  dragVelocity: THREE.Vector3;
}

const liquidNucleusVertexShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float n =
      sin(position.x * 4.2 + uTime * 1.4) * 0.035 +
      cos(position.y * 4.6 - uTime * 1.1) * 0.035 +
      sin(position.z * 3.8 + uTime * 1.6) * 0.035;
    vec3 displaced = position + normal * n;
    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const liquidNucleusFragmentShader = /* glsl */ `
  uniform vec3 uBaseMetal;
  uniform vec3 uHighlight;
  uniform float uFadeAlpha;

  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vViewDir);
    float ndotv = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.2);
    vec3 lightDir = normalize(vec3(-0.5, 0.75, 0.55));
    float spec = pow(max(dot(reflect(-lightDir, n), v), 0.0), 28.0);

    vec3 col = mix(uBaseMetal, uHighlight, fresnel * 0.72) + vec3(0.75, 1.0, 0.92) * spec * 0.65;
    gl_FragColor = vec4(col, uFadeAlpha);
  }
`;

export class SkillsAtomScene implements SceneModule {
  public readonly id = 'atoms';

  private rootGroup: THREE.Group | null = null;
  private atomGroup: THREE.Group | null = null;
  private nucleusMat: THREE.ShaderMaterial | null = null;
  private fadeCache: SceneFadeCache | null = null;
  private orbs: SkillOrbRig[] = [];
  private orbitRingMats: THREE.MeshBasicMaterial[] = [];

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];

  private activeCategoryId: string | null = null;
  private hoveredOrbIndex = -1;
  private draggedOrbIndex = -1;
  private readonly dragTarget = new THREE.Vector3();
  private readonly dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly hitPt = new THREE.Vector3();
  private readonly localTarget = new THREE.Vector3();
  private readonly invMat = new THREE.Matrix4();

  public async preload(): Promise<void> {}

  public syncExternalState(state: { selectedSkillCategoryId?: string | null }): void {
    if (state.selectedSkillCategoryId !== undefined) {
      this.activeCategoryId = state.selectedSkillCategoryId;
    }
  }

  public onPointerMove(
    ndcX: number,
    ndcY: number,
    camera: THREE.Camera,
    callbacks: SceneInteractionCallbacks
  ): void {
    if (this.isDragging()) {
      this.updateDrag(ndcX, ndcY, camera);
      return;
    }
    this.ndc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.ndc, camera);
    const hits = this.raycaster.intersectObjects(this.getOrbTargets(), false);
    if (hits.length > 0) {
      const orbIdx = Number(hits[0].object.userData?.orbIndex ?? -1);
      this.setHoveredOrb(orbIdx);
      const orbData = this.getOrbData(orbIdx);
      if (orbData) {
        callbacks.onHoverSkillOrb?.(orbData);
      }
    } else {
      this.setHoveredOrb(-1);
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
    const hits = this.raycaster.intersectObjects(this.getOrbTargets(), false);
    if (hits.length > 0) {
      const orbIdx = Number(hits[0].object.userData?.orbIndex ?? -1);
      const orbData = this.getOrbData(orbIdx);
      this.startDrag(orbIdx, ndcX, ndcY, camera);
      if (orbData) {
        callbacks.onHoverSkillOrb?.(orbData);
        callbacks.onSelectSkillCategory?.(orbData.categoryId);
      }
    }
  }

  public onPointerUp(): void {
    this.endDrag();
  }

  public setSelectedCategory(categoryId: string | null): void {
    this.activeCategoryId = categoryId;
  }

  public getOrbTargets(): THREE.Object3D[] {
    return this.orbs.map((o) => o.mesh);
  }

  public getOrbData(index: number): SkillOrbData | null {
    return this.orbs[index]?.data ?? null;
  }

  public startDrag(orbIndex: number, pointerX: number, pointerY: number, camera: THREE.Camera): void {
    const orb = this.orbs[orbIndex];
    if (!orb || !this.atomGroup) return;

    this.draggedOrbIndex = orbIndex;
    orb.mesh.getWorldPosition(this.hitPt);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    this.dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), this.hitPt);
    this.updateDrag(pointerX, pointerY, camera);
  }

  public updateDrag(pointerX: number, pointerY: number, camera: THREE.Camera): void {
    if (this.draggedOrbIndex < 0 || !this.atomGroup) return;
    const orb = this.orbs[this.draggedOrbIndex];
    if (!orb) return;

    this.ndc.set(pointerX, pointerY);
    this.raycaster.setFromCamera(this.ndc, camera);
    if (this.raycaster.ray.intersectPlane(this.dragPlane, this.hitPt)) {
      this.atomGroup.updateMatrixWorld();
      this.invMat.copy(this.atomGroup.matrixWorld).invert();
      this.localTarget.copy(this.hitPt).applyMatrix4(this.invMat);

      // Clamp offset safely within orbital interaction boundary
      this.dragTarget.subVectors(this.localTarget, orb.homePos);
      if (this.dragTarget.length() > 1.35) {
        this.dragTarget.normalize().multiplyScalar(1.35);
      }
    }
  }

  public endDrag(): void {
    this.draggedOrbIndex = -1;
    this.dragTarget.set(0, 0, 0);
  }

  public setHoveredOrb(orbIndex: number): void {
    this.hoveredOrbIndex = orbIndex;
  }

  public isDragging(): boolean {
    return this.draggedOrbIndex >= 0;
  }

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    if (this.rootGroup) return;

    const root = new THREE.Group();
    root.name = 'SkillsAtomSceneRoot';
    this.rootGroup = root;

    const atom = new THREE.Group();
    atom.position.set(0.72, 0, 0);
    root.add(atom);
    this.atomGroup = atom;

    // Reflective obsidian space floor
    const floorGeo = new THREE.CircleGeometry(14, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#050b0c',
      roughness: 0.14,
      metalness: 0.9,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -1.65;
    root.add(floorMesh);
    this.geometries.push(floorGeo);
    this.materials.push(floorMat);

    // 1. Central Liquid-Metal Nucleus
    const nucGeo = new THREE.SphereGeometry(0.46, qualityTier === 'LOW' ? 24 : 42, qualityTier === 'LOW' ? 18 : 32);
    const nucMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uFadeAlpha: { value: 1 },
        uBaseMetal: { value: new THREE.Color('#27363c') },
        uHighlight: { value: new THREE.Color('#5CF2B0') },
      },
      vertexShader: liquidNucleusVertexShader,
      fragmentShader: liquidNucleusFragmentShader,
    });
    const nucMesh = new THREE.Mesh(nucGeo, nucMat);
    atom.add(nucMesh);
    this.nucleusMat = nucMat;
    this.geometries.push(nucGeo);
    this.materials.push(nucMat);

    // 2. Translucent Glass Orbital Rings (1 per skill category, 7 total)
    const orbGeo = new THREE.SphereGeometry(0.115, qualityTier === 'LOW' ? 14 : 22, qualityTier === 'LOW' ? 12 : 18);
    this.geometries.push(orbGeo);

    const categories = PORTFOLIO_CONFIG.skills;
    let globalOrbIndex = 0;

    categories.forEach((cat, rIdx) => {
      const orbitRadius = 0.88 + rIdx * 0.165;
      const tiltEuler = new THREE.Euler(
        0.55 + rIdx * 0.36,
        rIdx * 0.62,
        rIdx * 0.28
      );
      const tiltMatrix = new THREE.Matrix4().makeRotationFromEuler(tiltEuler);

      const ringGeo = new THREE.TorusGeometry(orbitRadius, 0.011, 8, 72);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#89BDA5',
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.copy(tiltEuler);
      atom.add(ringMesh);
      this.orbitRingMats.push(ringMat);
      this.geometries.push(ringGeo);
      this.materials.push(ringMat);

      // Place 2 representative glass orbs per category ring (covering key technologies interactively)
      const countOnRing = Math.min(2, cat.items.length);
      for (let k = 0; k < countOnRing; k++) {
        const skillLabel = cat.items[k];
        const orbMat = new THREE.MeshPhysicalMaterial({
          color: '#174436',
          emissive: '#5CF2B0',
          emissiveIntensity: 0.32,
          roughness: 0.08,
          metalness: 0.22,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          envMapIntensity: 1.75,
          transparent: true,
          opacity: 0.88,
        });
        const orbMesh = new THREE.Mesh(orbGeo, orbMat);
        const orbIndex = globalOrbIndex++;
        orbMesh.userData = { orbIndex, categoryId: cat.id };
        atom.add(orbMesh);
        this.materials.push(orbMat);

        this.orbs.push({
          data: {
            index: orbIndex,
            categoryId: cat.id,
            categoryName: cat.name,
            skillLabel,
          },
          mesh: orbMesh,
          mat: orbMat,
          ringIndex: rIdx,
          orbitRadius,
          baseAngle: (k * Math.PI) + rIdx * 0.85,
          orbitSpeed: (rIdx % 2 === 0 ? 1 : -1) * (0.16 + (7 - rIdx) * 0.025),
          tiltMatrix,
          homePos: new THREE.Vector3(),
          dragOffset: new THREE.Vector3(),
          dragVelocity: new THREE.Vector3(),
        });
      }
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
    if (!this.rootGroup || !this.atomGroup || !this.rootGroup.visible) return;

    const isMobile = ctx.viewportAspect < 0.85;
    this.atomGroup.position.set(isMobile ? 0 : 1.34, isMobile ? 0.42 : 0, isMobile ? -0.4 : 0);
    this.atomGroup.scale.setScalar(isMobile ? 0.64 : 0.85);

    if (this.nucleusMat) {
      this.nucleusMat.uniforms.uTime.value = ctx.prefersReducedMotion ? 0 : ctx.elapsed;
    }

    if (!ctx.prefersReducedMotion && this.draggedOrbIndex < 0) {
      this.atomGroup.rotation.y = ctx.elapsed * 0.08 + ctx.pointerX * 0.14;
      this.atomGroup.rotation.x = ctx.pointerY * 0.08;
    }

    const dt = Math.min(0.033, Math.max(0.001, ctx.dt));
    const stiffness = 28.0;
    const damping = 9.2;

    this.orbitRingMats.forEach((rm, idx) => {
      const catId = PORTFOLIO_CONFIG.skills[idx]?.id;
      const isActive = this.activeCategoryId === catId;
      rm.opacity = (isActive ? 0.78 : 0.24) * ctx.transitionAlpha;
      rm.color.set(isActive ? '#5CF2B0' : '#89BDA5');
    });

    for (let i = 0; i < this.orbs.length; i++) {
      const orb = this.orbs[i];
      const angle = orb.baseAngle + (ctx.prefersReducedMotion ? 0 : ctx.elapsed * orb.orbitSpeed);
      orb.homePos
        .set(Math.cos(angle) * orb.orbitRadius, Math.sin(angle) * orb.orbitRadius, 0)
        .applyMatrix4(orb.tiltMatrix);

      const isDragged = this.draggedOrbIndex === orb.data.index;
      const target = isDragged ? this.dragTarget : this.localTarget.set(0, 0, 0);

      // Spring-based motion with damping (never leaves interaction bounds)
      const ax = (target.x - orb.dragOffset.x) * stiffness - orb.dragVelocity.x * damping;
      const ay = (target.y - orb.dragOffset.y) * stiffness - orb.dragVelocity.y * damping;
      const az = (target.z - orb.dragOffset.z) * stiffness - orb.dragVelocity.z * damping;

      orb.dragVelocity.x += ax * dt;
      orb.dragVelocity.y += ay * dt;
      orb.dragVelocity.z += az * dt;

      orb.dragOffset.x += orb.dragVelocity.x * dt;
      orb.dragOffset.y += orb.dragVelocity.y * dt;
      orb.dragOffset.z += orb.dragVelocity.z * dt;

      orb.mesh.position.copy(orb.homePos).add(orb.dragOffset);

      const highlighted =
        isDragged ||
        this.hoveredOrbIndex === orb.data.index ||
        this.activeCategoryId === orb.data.categoryId;

      orb.mat.emissiveIntensity = highlighted ? 1.55 : 0.32;
      orb.mesh.scale.setScalar(highlighted ? 1.32 : 1.0);
    }
  }

  public exit(): void {
    this.endDrag();
    if (this.rootGroup) this.rootGroup.visible = false;
  }

  public dispose(): void {
    if (this.rootGroup && this.rootGroup.parent) {
      this.rootGroup.parent.remove(this.rootGroup);
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.orbs = [];
    this.orbitRingMats = [];
    this.geometries = [];
    this.materials = [];
    this.rootGroup = null;
    this.atomGroup = null;
    this.nucleusMat = null;
  }
}
