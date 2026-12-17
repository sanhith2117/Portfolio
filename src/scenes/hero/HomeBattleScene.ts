import * as THREE from 'three';
import { ASSET_PATHS } from '../../config/assets';
import type { QualityTier } from '../../context/ExperienceContext';
import { assetManager } from '../../engine/AssetManager';
import type { SceneModule, SceneUpdateContext } from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

interface SnowStreak {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  len: number;
  phase: number;
}

interface EmberSpark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

interface ShellCasing {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  life: number;
}

function terrainHeightAt(x: number, z: number): number {
  return (
    Math.sin(x * 0.24) * 0.14 +
    Math.cos(z * 0.28) * 0.11 +
    Math.sin((x + z) * 0.15) * 0.09
  );
}

/**
 * Custom snow-capped mountain material: rock basalt below, crisp sunlit ice-snow on upward ridges.
 */
function upgradeToSnowyMountainMaterial(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.material = new THREE.MeshStandardMaterial({
      color: '#4e6375',
      roughness: 0.78,
      metalness: 0.08,
    });
    const mat = obj.material as THREE.MeshStandardMaterial;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vMountWorldPos;
          varying vec3 vMountNormal;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vMountWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vMountNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vMountWorldPos;
          varying vec3 vMountNormal;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float snowSlope = smoothstep(0.28, 0.72, vMountNormal.y);
          float snowAlt = smoothstep(-0.3, 1.4, vMountWorldPos.y);
          float snowMask = clamp(snowSlope * 0.85 + snowAlt * 0.5, 0.0, 1.0);
          diffuseColor.rgb = mix(vec3(0.11, 0.15, 0.21), vec3(0.88, 0.94, 0.99), snowMask);`
        );
    };
  });
}

function upgradeToWinterArmorMaterial(root: THREE.Object3D, primaryColor: string): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const old = obj.material as THREE.MeshStandardMaterial | undefined;
    const name = (old?.name ?? obj.name).toLowerCase();
    const isVisor = name.includes('visor');
    const isBlack = name.includes('black') || name.includes('boot') || name.includes('glove');

    obj.material = new THREE.MeshStandardMaterial({
      color: isVisor ? '#121c24' : isBlack ? '#171d23' : primaryColor,
      roughness: isVisor ? 0.14 : 0.62,
      metalness: isVisor ? 0.88 : 0.28,
      emissive: isVisor ? '#1e3545' : '#000000',
      emissiveIntensity: isVisor ? 0.35 : 0,
    });
  });
}

export class HomeBattleScene implements SceneModule {
  public readonly id = 'seed';

  private root: THREE.Group | null = null;
  private fadeCache: SceneFadeCache | null = null;
  private quality: QualityTier = 'HIGH';

  private soldierGroup: THREE.Group | null = null;
  private soldierMixer: THREE.AnimationMixer | null = null;
  private idleAction: THREE.AnimationAction | null = null;
  private shootAction: THREE.AnimationAction | null = null;
  private wristRBone: THREE.Object3D | null = null;
  private wristLBone: THREE.Object3D | null = null;

  private rifleMount: THREE.Group | null = null;
  private rifleInner: THREE.Group | null = null;
  private muzzleSocket: THREE.Object3D | null = null;
  private muzzleFlashGroup: THREE.Group | null = null;
  private muzzleLight: THREE.PointLight | null = null;
  private tracerMesh: THREE.Mesh | null = null;
  private impactSparkMesh: THREE.Mesh | null = null;
  private muzzleSmokeMesh: THREE.Mesh | null = null;

  private tank1Group: THREE.Group | null = null;
  private tank2Group: THREE.Group | null = null;
  private jet1Group: THREE.Group | null = null;
  private jet2Group: THREE.Group | null = null;
  private heliGroup: THREE.Group | null = null;
  private heliRotor: THREE.Object3D | null = null;

  private snowMesh: THREE.InstancedMesh | null = null;
  private snowData: SnowStreak[] = [];
  private emberMesh: THREE.InstancedMesh | null = null;
  private emberData: EmberSpark[] = [];
  private fireCoreMesh: THREE.Mesh | null = null;
  private fireLight: THREE.PointLight | null = null;

  private shellInstanced: THREE.InstancedMesh | null = null;
  private shells: ShellCasing[] = [];
  private shellWriteIndex = 0;

  private smokeMeshes: THREE.Mesh[] = [];

  // Firing state machine
  private fireCooldown = 2.1;
  private burstRemaining = 0;
  private burstStepTimer = 0;
  private flashIntensity = 0;
  private recoilOffset = 0;
  private tracerProgress = -1;
  private readonly tracerStart = new THREE.Vector3();
  private readonly tracerEnd = new THREE.Vector3();

  // Pre-allocated scratch math (0 allocations per frame)
  private readonly dummy = new THREE.Object3D();
  private readonly tmpV1 = new THREE.Vector3();
  private readonly tmpV2 = new THREE.Vector3();
  private readonly tmpV3 = new THREE.Vector3();
  private readonly tmpMat4 = new THREE.Matrix4();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  private disposables: Array<{ dispose: () => void }> = [];

  public async preload(): Promise<void> {
    await assetManager.preloadBatch([
      ASSET_PATHS.battle.swat,
      ASSET_PATHS.battle.arRifle,
      ASSET_PATHS.battle.sniperRifle,
      ASSET_PATHS.battle.smg,
      ASSET_PATHS.battle.shotgun,
      ASSET_PATHS.battle.pistol,
      ASSET_PATHS.battle.tank1,
      ASSET_PATHS.battle.tank2,
      ASSET_PATHS.battle.f15Jet,
      ASSET_PATHS.battle.helicopter,
      ASSET_PATHS.battle.mountainGroup,
      ASSET_PATHS.battle.mountainSingle,
      ASSET_PATHS.battle.watchtower,
      ASSET_PATHS.battle.bunkerBuilding,
    ]);
  }

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    this.dispose();
    this.quality = qualityTier;
    this.root = new THREE.Group();
    this.root.name = 'HomeBattleScene';
    parent.add(this.root);

    this.buildTerrain();
    this.buildStaticBackdrop();
    this.buildSnowInstancing();
    this.buildEmberAndFire();
    this.buildCombatVFX();
    this.buildSmokeColumns();
    void this.populateGLBModels();

    this.fadeCache = captureFadeCache(this.root);
  }

  private buildTerrain(): void {
    if (!this.root) return;
    const terrainGeo = new THREE.PlaneGeometry(54, 48, 72, 64);
    terrainGeo.rotateX(-Math.PI / 2);

    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const colSnow = new THREE.Color('#c7d9e8');
    const colIce = new THREE.Color('#6a879e');
    const colScorch = new THREE.Color('#1a2229');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = terrainHeightAt(x, z);
      pos.setY(i, y);

      const radial = Math.min(1, Math.hypot(x - 1.35, z) / 14);
      const ridgeNoise = 0.5 + 0.5 * Math.sin(x * 0.65 + z * 0.45);
      tmpCol.copy(colSnow).lerp(colIce, ridgeNoise * 0.45);
      if (radial < 0.25) {
        tmpCol.lerp(colScorch, (1 - radial * 4) * 0.32);
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.06,
    });

    const ground = new THREE.Mesh(terrainGeo, terrainMat);
    ground.position.y = -0.02;
    this.root.add(ground);
    this.disposables.push(terrainGeo, terrainMat);
  }

  private buildStaticBackdrop(): void {
    if (!this.root) return;
    // Supply crate beneath weapon rack
    const crateGeo = new THREE.BoxGeometry(1.45, 0.46, 0.68);
    const crateMat = new THREE.MeshStandardMaterial({
      color: '#202b32',
      roughness: 0.58,
      metalness: 0.45,
    });
    const crate = new THREE.Mesh(crateGeo, crateMat);
    crate.position.set(2.95, terrainHeightAt(2.95, -0.75) + 0.22, -0.75);
    crate.rotation.y = -0.45;
    this.root.add(crate);

    const trimGeo = new THREE.BoxGeometry(1.49, 0.04, 0.72);
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#ff9645',
      emissive: '#ff7020',
      emissiveIntensity: 0.35,
      roughness: 0.4,
      metalness: 0.6,
    });
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.y = 0.21;
    crate.add(trim);

    this.disposables.push(crateGeo, crateMat, trimGeo, trimMat);
  }

  private async populateGLBModels(): Promise<void> {
    if (!this.root) return;

    // 1. Mountains horizon ring
    try {
      const mGroup = await assetManager.loadInstance(ASSET_PATHS.battle.mountainGroup, {
        targetHeight: 7.4,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      upgradeToSnowyMountainMaterial(mGroup.scene);
      mGroup.scene.position.set(-1.5, -0.5, -17.5);
      mGroup.scene.scale.set(2.4, 1.35, 1.6);
      this.root.add(mGroup.scene);

      const mLeft = await assetManager.loadInstance(ASSET_PATHS.battle.mountainSingle, {
        targetHeight: 6.8,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      upgradeToSnowyMountainMaterial(mLeft.scene);
      mLeft.scene.position.set(-13.5, -0.6, -14.5);
      mLeft.scene.scale.set(1.9, 1.4, 1.6);
      mLeft.scene.rotation.y = 0.6;
      this.root.add(mLeft.scene);

      const mRight = await assetManager.loadInstance(ASSET_PATHS.battle.mountainSingle, {
        targetHeight: 7.2,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      upgradeToSnowyMountainMaterial(mRight.scene);
      mRight.scene.position.set(12.2, -0.6, -15.5);
      mRight.scene.scale.set(2.1, 1.45, 1.6);
      mRight.scene.rotation.y = -0.85;
      this.root.add(mRight.scene);
    } catch {
      // Mountain asset fallback handled gracefully
    }

    if (!this.root) return;

    // 2. Ruined outpost buildings & watchtower
    try {
      const watchtower = await assetManager.loadInstance(ASSET_PATHS.battle.watchtower, {
        targetHeight: 3.4,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(watchtower.scene, '#24303a');
      watchtower.scene.position.set(-6.4, terrainHeightAt(-6.4, -7.8) - 0.05, -7.8);
      watchtower.scene.rotation.y = 0.48;
      this.root.add(watchtower.scene);

      const bunker = await assetManager.loadInstance(ASSET_PATHS.battle.bunkerBuilding, {
        targetHeight: 2.8,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(bunker.scene, '#27313b');
      bunker.scene.position.set(6.8, terrainHeightAt(6.8, -8.5) - 0.08, -8.5);
      bunker.scene.rotation.y = -0.55;
      this.root.add(bunker.scene);
    } catch {
      // Ignore if backdrop fails
    }

    if (!this.root) return;

    // 3. Flanking Tanks (matching Reference 2 composition)
    try {
      const t1 = await assetManager.loadInstance(ASSET_PATHS.battle.tank1, {
        targetMaxExtent: 2.95,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(t1.scene, '#2a373f');
      t1.scene.position.set(-3.45, terrainHeightAt(-3.45, -3.5) - 0.02, -3.5);
      t1.scene.rotation.y = 2.65; // barrel points inward-forward
      t1.scene.rotation.z = -0.04;
      this.tank1Group = t1.scene;
      this.root.add(t1.scene);

      const t2 = await assetManager.loadInstance(ASSET_PATHS.battle.tank2, {
        targetMaxExtent: 2.95,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(t2.scene, '#2b363e');
      t2.scene.position.set(4.35, terrainHeightAt(4.35, -4.7) - 0.02, -4.7);
      t2.scene.rotation.y = 0.52;
      t2.scene.rotation.z = 0.04;
      this.tank2Group = t2.scene;
      this.root.add(t2.scene);
    } catch {
      // Ignore tank load issue
    }

    if (!this.root) return;

    // 4. Twin Banking F-15 Jets + Patrolling Helicopter
    try {
      const jet1 = await assetManager.loadInstance(ASSET_PATHS.battle.f15Jet, {
        targetMaxExtent: 2.1,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(jet1.scene, '#6e8396');
      jet1.scene.position.set(-4.6, 3.7, -9.8);
      jet1.scene.rotation.set(0.18, 0.72, -0.34);
      this.jet1Group = jet1.scene;
      this.root.add(jet1.scene);

      const jet2 = await assetManager.loadInstance(ASSET_PATHS.battle.f15Jet, {
        targetMaxExtent: 1.5,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(jet2.scene, '#6a7f92');
      jet2.scene.position.set(5.4, 3.2, -11.5);
      jet2.scene.rotation.set(0.14, -0.68, 0.28);
      this.jet2Group = jet2.scene;
      this.root.add(jet2.scene);

      const heli = await assetManager.loadInstance(ASSET_PATHS.battle.helicopter, {
        targetMaxExtent: 1.85,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(heli.scene, '#2b3944');
      heli.scene.position.set(-7.5, 4.1, -11.0);
      // Add procedural spinning rotor disk on top
      const rotorGeo = new THREE.BoxGeometry(1.75, 0.025, 0.09);
      const rotorMat = new THREE.MeshBasicMaterial({ color: '#d0e2f0', transparent: true, opacity: 0.65 });
      const rotor = new THREE.Mesh(rotorGeo, rotorMat);
      rotor.position.set(0, 0.36, 0);
      heli.scene.add(rotor);
      this.heliRotor = rotor;
      this.heliGroup = heli.scene;
      this.disposables.push(rotorGeo, rotorMat);
      this.root.add(heli.scene);
    } catch {
      // Ignore aircraft fallback
    }

    if (!this.root) return;

    // 5. Main Tactical Soldier + Attached AR Rifle + Weapon Rack
    try {
      const soldier = await assetManager.loadInstance(ASSET_PATHS.battle.swat, {
        targetHeight: 2.08,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(soldier.scene, '#2a3742');
      soldier.scene.position.set(1.38, terrainHeightAt(1.38, 0.25) - 0.01, 0.25);
      soldier.scene.rotation.y = -0.24;

      soldier.scene.traverse((obj) => {
        if (obj.name === 'Wrist.R') this.wristRBone = obj;
        if (obj.name === 'Wrist.L') this.wristLBone = obj;
      });

      this.soldierMixer = new THREE.AnimationMixer(soldier.scene);
      const idleClip =
        THREE.AnimationClip.findByName(soldier.animations, 'CharacterArmature|Idle_Gun_Pointing') ??
        THREE.AnimationClip.findByName(soldier.animations, 'CharacterArmature|Idle_Gun') ??
        THREE.AnimationClip.findByName(soldier.animations, 'CharacterArmature|Idle');
      const shootClip =
        THREE.AnimationClip.findByName(soldier.animations, 'CharacterArmature|Idle_Gun_Shoot') ??
        THREE.AnimationClip.findByName(soldier.animations, 'CharacterArmature|Gun_Shoot');

      if (idleClip) {
        this.idleAction = this.soldierMixer.clipAction(idleClip);
        this.idleAction.play();
      }
      if (shootClip) {
        this.shootAction = this.soldierMixer.clipAction(shootClip);
        this.shootAction.setLoop(THREE.LoopOnce, 1);
      }

      this.soldierGroup = soldier.scene;
      this.root.add(soldier.scene);

      // Attach primary Assault Rifle driven cleanly by Wrist.R -> Wrist.L world vector
      const rifle = await assetManager.loadInstance(ASSET_PATHS.battle.arRifle, {
        targetMaxExtent: 0.78,
        cloneMaterials: true,
      });
      upgradeToWinterArmorMaterial(rifle.scene, '#2c3942');

      // Align AR_4 longest dimension along local +Z so lookAt aims the barrel cleanly
      const rBox = new THREE.Box3().setFromObject(rifle.scene);
      const rSize = new THREE.Vector3();
      rBox.getSize(rSize);
      if (rSize.x > rSize.z) {
        rifle.scene.rotation.y = -Math.PI / 2;
      }

      this.rifleMount = new THREE.Group();
      this.rifleMount.name = 'PrimaryRifleMount';
      this.rifleInner = new THREE.Group();
      this.rifleInner.add(rifle.scene);

      const muzzle = new THREE.Object3D();
      muzzle.position.set(0, 0.04, 0.39);
      this.rifleInner.add(muzzle);
      if (this.muzzleFlashGroup) muzzle.add(this.muzzleFlashGroup);
      if (this.muzzleLight) muzzle.add(this.muzzleLight);
      this.muzzleSocket = muzzle;

      this.rifleMount.add(this.rifleInner);
      this.root.add(this.rifleMount);

      // Curated tactical weapons showcase beside supply crate (Sniper, SMG, Shotgun, Pistol)
      const showcase = new THREE.Group();
      showcase.position.set(2.95, terrainHeightAt(2.95, -0.75) + 0.46, -0.75);
      showcase.rotation.y = -0.45;
      const weaponSpecs = [
        { url: ASSET_PATHS.battle.sniperRifle, size: 0.85, x: -0.42, y: 0.14, rz: 0.25 },
        { url: ASSET_PATHS.battle.shotgun, size: 0.68, x: -0.1, y: 0.11, rz: 0.22 },
        { url: ASSET_PATHS.battle.smg, size: 0.52, x: 0.22, y: 0.1, rz: 0.18 },
        { url: ASSET_PATHS.battle.pistol, size: 0.28, x: 0.48, y: 0.04, rz: 0.02 },
      ];
      for (const spec of weaponSpecs) {
        try {
          const w = await assetManager.loadInstance(spec.url, {
            targetMaxExtent: spec.size,
            cloneMaterials: true,
          });
          upgradeToWinterArmorMaterial(w.scene, '#25313b');
          w.scene.position.set(spec.x, spec.y, 0);
          w.scene.rotation.set(0.12, 0.18, spec.rz);
          showcase.add(w.scene);
        } catch {
          // Optional showcase weapon
        }
      }
      this.root.add(showcase);
    } catch {
      // Fallback safely
    }

    if (this.root) {
      this.fadeCache = captureFadeCache(this.root);
    }
  }

  private buildSnowInstancing(): void {
    if (!this.root) return;
    const count = this.quality === 'LOW' ? 240 : this.quality === 'MEDIUM' ? 420 : 620;
    const geo = new THREE.PlaneGeometry(0.18, 0.015);
    const mat = new THREE.MeshBasicMaterial({
      color: '#f2f8ff',
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      this.snowData.push({
        x: (Math.random() - 0.5) * 18,
        y: Math.random() * 6.5 - 0.2,
        z: (Math.random() - 0.5) * 14,
        vx: 3.8 + Math.random() * 4.5,
        vy: -0.95 - Math.random() * 1.1,
        len: 0.6 + Math.random() * 1.35,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.snowMesh = inst;
    this.root.add(inst);
    this.disposables.push(geo, mat);
  }

  private buildEmberAndFire(): void {
    if (!this.root) return;
    const fireCoreGeo = new THREE.SphereGeometry(0.28, 14, 10);
    const fireCoreMat = new THREE.MeshBasicMaterial({
      color: '#ff6f24',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fireCore = new THREE.Mesh(fireCoreGeo, fireCoreMat);
    fireCore.position.set(2.15, terrainHeightAt(2.15, 0.5) + 0.18, 0.5);
    fireCore.scale.set(1.2, 1.5, 1.1);
    this.fireCoreMesh = fireCore;
    this.root.add(fireCore);

    const fireLight = new THREE.PointLight('#ff7528', 6.5, 7.2, 1.8);
    fireLight.position.set(2.05, 0.72, 0.65);
    this.fireLight = fireLight;
    this.root.add(fireLight);

    const count = this.quality === 'LOW' ? 50 : 120;
    const geo = new THREE.OctahedronGeometry(0.022, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: '#ff9642',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      this.emberData.push({
        x: 1.55 + Math.random() * 1.4,
        y: 0.1 + Math.random() * 2.2,
        z: 0.1 + Math.random() * 1.0,
        vx: 0.55 + Math.random() * 1.15,
        vy: 0.65 + Math.random() * 1.1,
        vz: (Math.random() - 0.5) * 0.4,
        life: Math.random() * 2.4,
        maxLife: 1.8 + Math.random() * 1.6,
        scale: 0.55 + Math.random() * 0.95,
      });
    }

    this.emberMesh = inst;
    this.root.add(inst);
    this.disposables.push(fireCoreGeo, fireCoreMat, geo, mat);
  }

  private buildCombatVFX(): void {
    if (!this.root) return;

    // 1. Muzzle flash star planes attached cleanly to muzzleSocket when rifle loads
    const flashGroup = new THREE.Group();
    const planeGeo = new THREE.PlaneGeometry(0.38, 0.14);
    const flashMat = new THREE.MeshBasicMaterial({
      color: '#ffd782',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(planeGeo, flashMat);
      m.rotation.z = (i * Math.PI) / 3;
      m.position.z = 0.08;
      flashGroup.add(m);
    }
    const coreGeo = new THREE.SphereGeometry(0.06, 8, 8);
    const core = new THREE.Mesh(coreGeo, flashMat);
    flashGroup.add(core);
    flashGroup.visible = false;
    this.muzzleFlashGroup = flashGroup;

    this.muzzleLight = new THREE.PointLight('#ffbb66', 0, 5.5, 2.0);

    // 2. Glowing tracer bolt
    const tracerGeo = new THREE.CylinderGeometry(0.008, 0.014, 0.72, 6);
    tracerGeo.rotateX(Math.PI / 2);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: '#ffe29c',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tracerMesh = new THREE.Mesh(tracerGeo, tracerMat);
    this.tracerMesh.visible = false;
    this.root.add(this.tracerMesh);

    // 3. Distant ridge impact spark
    const impGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const impMat = new THREE.MeshBasicMaterial({
      color: '#ff9640',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.impactSparkMesh = new THREE.Mesh(impGeo, impMat);
    this.impactSparkMesh.visible = false;
    this.root.add(this.impactSparkMesh);

    // 4. Short-lived muzzle smoke wisp
    const smokeGeo = new THREE.SphereGeometry(0.12, 8, 8);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: '#b6c9d9',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.muzzleSmokeMesh = new THREE.Mesh(smokeGeo, smokeMat);
    this.muzzleSmokeMesh.visible = false;
    this.root.add(this.muzzleSmokeMesh);

    // 5. Ejected brass shell casings instanced mesh
    const shellGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.032, 6);
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#d9ac63',
      metalness: 0.92,
      roughness: 0.22,
    });
    this.shellInstanced = new THREE.InstancedMesh(shellGeo, shellMat, 12);
    this.shellInstanced.frustumCulled = false;
    for (let i = 0; i < 12; i++) {
      this.shells.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        spin: new THREE.Vector3(),
        life: 0,
      });
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.shellInstanced.setMatrixAt(i, this.dummy.matrix);
    }
    this.root.add(this.shellInstanced);

    this.disposables.push(
      planeGeo,
      flashMat,
      coreGeo,
      tracerGeo,
      tracerMat,
      impGeo,
      impMat,
      smokeGeo,
      smokeMat,
      shellGeo,
      shellMat
    );
  }

  private buildSmokeColumns(): void {
    if (!this.root) return;
    const smokePositions = [
      new THREE.Vector3(-5.5, 1.4, -8.5),
      new THREE.Vector3(5.6, 1.2, -9.2),
    ];
    const sGeo = new THREE.SphereGeometry(1.15, 10, 8);
    const sMat = new THREE.MeshBasicMaterial({
      color: '#3c4d5e',
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });

    for (let c = 0; c < smokePositions.length; c++) {
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(sGeo, sMat);
        m.position.copy(smokePositions[c]);
        m.position.y += i * 0.85;
        m.position.x += i * 0.45;
        m.scale.setScalar(0.65 + i * 0.32);
        m.userData = { baseX: m.position.x, baseY: smokePositions[c].y, idx: i + c * 5 };
        this.smokeMeshes.push(m);
        this.root.add(m);
      }
    }
    this.disposables.push(sGeo, sMat);
  }

  private triggerShot(): void {
    if (!this.muzzleSocket) return;
    this.flashIntensity = 1.0;
    this.recoilOffset = 0.065;

    this.muzzleSocket.getWorldPosition(this.tracerStart);
    this.tracerEnd
      .copy(this.tracerStart)
      .add(new THREE.Vector3(-7.5 + (Math.random() - 0.5) * 1.4, 0.25 + (Math.random() - 0.5) * 0.4, -10.5));
    this.tracerProgress = 0;

    if (this.muzzleSmokeMesh) {
      this.muzzleSmokeMesh.position.copy(this.tracerStart);
      this.muzzleSmokeMesh.scale.setScalar(0.45);
      (this.muzzleSmokeMesh.material as THREE.MeshBasicMaterial).opacity = 0.36;
      this.muzzleSmokeMesh.visible = true;
    }

    // Spawn spinning shell casing rightwards from breach
    const casing = this.shells[this.shellWriteIndex % this.shells.length];
    this.shellWriteIndex++;
    casing.active = true;
    casing.life = 0;
    casing.pos.copy(this.tracerStart).add(new THREE.Vector3(0.14, 0.02, -0.22));
    casing.vel.set(1.25 + Math.random() * 0.65, 1.4 + Math.random() * 0.5, (Math.random() - 0.5) * 0.5);
    casing.spin.set(14, 18, 12);

    if (this.shootAction && this.idleAction) {
      this.shootAction.reset();
      this.shootAction.crossFadeFrom(this.idleAction, 0.08, false).play();
    }
  }

  public setTransitionAlpha(alpha: number): void {
    if (this.fadeCache) {
      applyFadeAlpha(this.fadeCache, alpha);
    }
  }

  public update(ctx: SceneUpdateContext): void {
    if (!this.root) return;

    const motionScale = ctx.prefersReducedMotion ? 0 : 1;
    const isMobile = ctx.viewportAspect < 0.85;

    // Position soldier cleanly on right on desktop, centered above copy on mobile
    if (this.soldierGroup) {
      const tgtX = isMobile ? 0.0 : 1.38;
      const tgtY = isMobile ? 0.42 : terrainHeightAt(1.38, 0.25) - 0.01;
      this.soldierGroup.position.x = THREE.MathUtils.lerp(this.soldierGroup.position.x, tgtX, 0.12);
      this.soldierGroup.position.y = THREE.MathUtils.lerp(this.soldierGroup.position.y, tgtY, 0.12);

      // Subtle tactical alertness look response to cursor
      const targetYaw = -0.24 + (ctx.pointerX * 0.14) * motionScale;
      this.soldierGroup.rotation.y += (targetYaw - this.soldierGroup.rotation.y) * Math.min(1, ctx.dt * 4);
    }

    if (this.soldierMixer) {
      this.soldierMixer.update(ctx.dt * motionScale);
    }

    // Track Wrist.R -> Wrist.L for attached AR-4 rifle & apply recoil spring
    if (this.rifleMount && this.wristRBone && this.wristLBone) {
      this.wristRBone.getWorldPosition(this.tmpV1);
      this.wristLBone.getWorldPosition(this.tmpV2);
      this.tmpV3.subVectors(this.tmpV2, this.tmpV1);
      if (this.tmpV3.lengthSq() > 0.0001) {
        this.tmpV3.normalize();
        this.rifleMount.position.copy(this.tmpV1).addScaledVector(this.tmpV3, 0.08);
        this.tmpMat4.lookAt(this.tmpV2, this.tmpV1, this.upVec);
        this.tmpQuat.setFromRotationMatrix(this.tmpMat4);
        this.rifleMount.quaternion.copy(this.tmpQuat);
      }
      if (this.rifleInner) {
        this.recoilOffset *= Math.exp(-14 * ctx.dt);
        this.rifleInner.position.z = -this.recoilOffset;
        this.rifleInner.rotation.x = -this.recoilOffset * 1.6;
      }
    }

    // Occasional cinematic firing burst loop (disabled in reduced motion)
    if (!ctx.prefersReducedMotion && ctx.transitionAlpha > 0.72) {
      this.fireCooldown -= ctx.dt;
      if (this.fireCooldown <= 0 && this.burstRemaining === 0) {
        this.burstRemaining = 3;
        this.burstStepTimer = 0;
        this.fireCooldown = 4.6 + Math.random() * 2.2;
      }

      if (this.burstRemaining > 0) {
        this.burstStepTimer -= ctx.dt;
        if (this.burstStepTimer <= 0) {
          this.triggerShot();
          this.burstRemaining--;
          this.burstStepTimer = 0.14;
        }
      }
    }

    // Update muzzle flash, tracer, smoke, and brass shells
    if (this.flashIntensity > 0.01) {
      this.flashIntensity *= Math.exp(-26 * ctx.dt);
      if (this.muzzleFlashGroup) {
        this.muzzleFlashGroup.visible = true;
        this.muzzleFlashGroup.scale.setScalar(0.65 + this.flashIntensity * 0.75);
        this.muzzleFlashGroup.rotation.z = ctx.elapsed * 29;
        this.muzzleFlashGroup.traverse((c) => {
          if (c instanceof THREE.Mesh) {
            (c.material as THREE.MeshBasicMaterial).opacity = Math.min(1, this.flashIntensity * 1.2) * ctx.transitionAlpha;
          }
        });
      }
      if (this.muzzleLight) {
        this.muzzleLight.intensity = this.flashIntensity * 11 * ctx.transitionAlpha;
      }
    } else {
      if (this.muzzleFlashGroup) this.muzzleFlashGroup.visible = false;
      if (this.muzzleLight) this.muzzleLight.intensity = 0;
    }

    if (this.tracerMesh && this.tracerProgress >= 0) {
      this.tracerProgress += ctx.dt * 4.4;
      if (this.tracerProgress >= 1) {
        this.tracerMesh.visible = false;
        this.tracerProgress = -1;
        if (this.impactSparkMesh) {
          this.impactSparkMesh.position.copy(this.tracerEnd);
          (this.impactSparkMesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * ctx.transitionAlpha;
          this.impactSparkMesh.visible = true;
          this.impactSparkMesh.scale.setScalar(1.3);
        }
      } else {
        this.tracerMesh.visible = true;
        this.tmpV1.lerpVectors(this.tracerStart, this.tracerEnd, this.tracerProgress);
        this.tracerMesh.position.copy(this.tmpV1);
        this.tracerMesh.lookAt(this.tracerEnd);
      }
    }

    if (this.impactSparkMesh && this.impactSparkMesh.visible) {
      const m = this.impactSparkMesh.material as THREE.MeshBasicMaterial;
      m.opacity -= ctx.dt * 3.4;
      this.impactSparkMesh.scale.addScalar(ctx.dt * 1.8);
      if (m.opacity <= 0.02) this.impactSparkMesh.visible = false;
    }

    if (this.muzzleSmokeMesh && this.muzzleSmokeMesh.visible) {
      const smMat = this.muzzleSmokeMesh.material as THREE.MeshBasicMaterial;
      smMat.opacity -= ctx.dt * 0.45;
      this.muzzleSmokeMesh.position.y += ctx.dt * 0.55;
      this.muzzleSmokeMesh.position.x += ctx.dt * 0.95;
      this.muzzleSmokeMesh.scale.addScalar(ctx.dt * 0.85);
      if (smMat.opacity <= 0.01) this.muzzleSmokeMesh.visible = false;
    }

    if (this.shellInstanced) {
      let anyShellMoved = false;
      for (let i = 0; i < this.shells.length; i++) {
        const s = this.shells[i];
        if (!s.active) continue;
        anyShellMoved = true;
        s.life += ctx.dt;
        s.vel.y -= 9.2 * ctx.dt;
        s.pos.addScaledVector(s.vel, ctx.dt);
        if (s.pos.y < 0.05) {
          s.pos.y = 0.05;
          s.vel.y *= -0.35;
          s.vel.x *= 0.65;
          s.vel.z *= 0.65;
        }
        s.rot.x += s.spin.x * ctx.dt;
        s.rot.y += s.spin.y * ctx.dt;
        this.dummy.position.copy(s.pos);
        this.dummy.rotation.copy(s.rot);
        const fade = s.life > 1.8 ? Math.max(0, 1 - (s.life - 1.8) * 1.5) : 1;
        this.dummy.scale.setScalar(fade);
        this.dummy.updateMatrix();
        this.shellInstanced.setMatrixAt(i, this.dummy.matrix);
        if (s.life > 2.5) s.active = false;
      }
      if (anyShellMoved) this.shellInstanced.instanceMatrix.needsUpdate = true;
    }

    // Continuous battlefield environment motion: wind snow streaks, jets, heli, smoke, embers
    if (this.snowMesh) {
      for (let i = 0; i < this.snowData.length; i++) {
        const s = this.snowData[i];
        if (motionScale > 0) {
          s.x += s.vx * ctx.dt;
          s.y += s.vy * ctx.dt;
          if (s.x > 9.5) s.x = -9.5;
          if (s.y < -0.5) s.y = 6.2;
        }
        this.dummy.position.set(s.x, s.y, s.z);
        this.dummy.rotation.set(0, 0, -0.26);
        this.dummy.scale.set(s.len, 1, 1);
        this.dummy.updateMatrix();
        this.snowMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.snowMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.emberMesh) {
      for (let i = 0; i < this.emberData.length; i++) {
        const e = this.emberData[i];
        if (motionScale > 0) {
          e.life += ctx.dt;
          e.x += e.vx * ctx.dt;
          e.y += e.vy * ctx.dt;
          e.z += Math.sin(ctx.elapsed * 3 + i) * 0.25 * ctx.dt;
          if (e.life > e.maxLife) {
            e.life = 0;
            e.x = 1.4 + Math.random() * 1.1;
            e.y = 0.08 + Math.random() * 0.35;
            e.z = 0.1 + Math.random() * 0.9;
          }
        }
        const env = Math.sin((e.life / e.maxLife) * Math.PI);
        this.dummy.position.set(e.x, e.y, e.z);
        this.dummy.rotation.set(ctx.elapsed * 2, ctx.elapsed * 1.5, 0);
        this.dummy.scale.setScalar(e.scale * Math.max(0.15, env));
        this.dummy.updateMatrix();
        this.emberMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.emberMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.fireLight && this.fireCoreMesh) {
      const flicker = 0.85 + 0.15 * Math.sin(ctx.elapsed * 14) + 0.1 * Math.cos(ctx.elapsed * 23);
      this.fireLight.intensity = 6.2 * flicker * ctx.transitionAlpha;
      this.fireCoreMesh.scale.set(1.15 * flicker, 1.45 + 0.25 * flicker, 1.1);
    }

    if (this.jet1Group && motionScale > 0) {
      const loopT = ((ctx.elapsed * 0.11) % 1);
      this.jet1Group.position.x = THREE.MathUtils.lerp(-14, 15, loopT);
      this.jet1Group.position.y = 3.6 + Math.sin(loopT * Math.PI) * 0.95;
      this.jet1Group.position.z = THREE.MathUtils.lerp(-10.5, -8.2, loopT);
      this.jet1Group.rotation.z = -0.35 + Math.sin(ctx.elapsed * 0.8) * 0.08;
    }

    if (this.jet2Group && motionScale > 0) {
      const loopT2 = ((ctx.elapsed * 0.085 + 0.48) % 1);
      this.jet2Group.position.x = THREE.MathUtils.lerp(14, -14, loopT2);
      this.jet2Group.position.y = 3.1 + Math.sin(loopT2 * Math.PI) * 0.7;
      this.jet2Group.position.z = -12.5;
    }

    if (this.heliGroup && motionScale > 0) {
      const heliT = ((ctx.elapsed * 0.055 + 0.2) % 1);
      this.heliGroup.position.x = THREE.MathUtils.lerp(-12, 12, heliT);
      this.heliGroup.position.y = 4.35 + Math.sin(ctx.elapsed * 1.1) * 0.18;
      this.heliGroup.rotation.y = Math.PI * 0.45;
      this.heliGroup.rotation.x = 0.08;
      if (this.heliRotor) this.heliRotor.rotation.y += ctx.dt * 24;
    }

    if (this.tank1Group && motionScale > 0) {
      this.tank1Group.position.y = terrainHeightAt(-3.45, -3.5) + Math.sin(ctx.elapsed * 1.8) * 0.008;
    }
    if (this.tank2Group && motionScale > 0) {
      this.tank2Group.position.y = terrainHeightAt(4.35, -4.7) + Math.cos(ctx.elapsed * 1.6) * 0.008;
    }

    if (motionScale > 0) {
      for (const sm of this.smokeMeshes) {
        const idx = sm.userData.idx as number;
        const cycle = ((ctx.elapsed * 0.18 + idx * 0.19) % 1);
        sm.position.y = (sm.userData.baseY as number) + cycle * 4.2;
        sm.position.x = (sm.userData.baseX as number) + cycle * 2.1;
        sm.scale.setScalar(0.75 + cycle * 1.45);
      }
    }
  }

  public exit(): void {
    // State resets seamlessly on next enter
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
    if (this.soldierMixer) {
      this.soldierMixer.stopAllAction();
      this.soldierMixer = null;
    }
    if (this.root) {
      this.root.parent?.remove(this.root);
      this.root = null;
    }
    this.fadeCache = null;
  }
}
