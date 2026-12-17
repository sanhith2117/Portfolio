import * as THREE from 'three';
import { ASSET_PATHS } from '../../config/assets';
import type { QualityTier } from '../../context/ExperienceContext';
import { assetManager } from '../../engine/AssetManager';
import type { SceneModule, SceneUpdateContext } from '../base/SceneModule';
import { applyFadeAlpha, captureFadeCache, type SceneFadeCache } from '../base/sceneFade';

interface DataCapsule {
  mesh: THREE.Mesh;
  primaryCurve: THREE.CatmullRomCurve3;
  rerouteCurve: THREE.CatmullRomCurve3;
  offset: number;
}

/**
 * SIGNALRELAY — Futuristic Connected City (Conceptual Planned Visualization)
 * Features multi-block GLB skyline, communication relay spires, elevated transit
 * light bridges, moving data capsules, and simulated fault recovery rerouting.
 */
export class SignalRelayScene implements SceneModule {
  public readonly id = 'signalrelay';

  private rootGroup: THREE.Group | null = null;
  private cityGroup: THREE.Group | null = null;
  private primaryTowerGroup: THREE.Group | null = null;
  private antennaBeacons: THREE.Mesh[] = [];
  private capsules: DataCapsule[] = [];
  private primaryLinkMat: THREE.MeshBasicMaterial | null = null;
  private bypassLinkMat: THREE.MeshBasicMaterial | null = null;

  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private fadeCache: SceneFadeCache | null = null;

  private readonly tmpV = new THREE.Vector3();

  public async preload(): Promise<void> {
    await assetManager.preloadBatch([
      ASSET_PATHS.city.buildingLarge,
      ASSET_PATHS.city.building6Story,
      ASSET_PATHS.city.building4Story,
      ASSET_PATHS.city.antenna,
      ASSET_PATHS.city.streetBridge,
      ASSET_PATHS.city.streetlight,
    ]);
  }

  public enter(parent: THREE.Group, qualityTier: QualityTier): void {
    this.dispose();

    const root = new THREE.Group();
    root.name = 'SignalRelaySceneRoot';
    this.rootGroup = root;
    parent.add(root);

    const city = new THREE.Group();
    city.position.set(-1.1, 0, -0.4);
    root.add(city);
    this.cityGroup = city;

    // 1. Wide Neon-Cyan Cyberpunk Floor Grid
    const floorGeo = new THREE.CircleGeometry(16, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0a1526',
      roughness: 0.25,
      metalness: 0.78,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.02;
    city.add(floor);

    // 2. Network Relay Arcs & Reroute Bypass Paths + Moving Data Capsules
    const pPrimary = [
      new THREE.Vector3(-2.1, 0.75, 0.8),
      new THREE.Vector3(-0.9, 1.35, 0.25),
      new THREE.Vector3(0.15, 2.25, -0.25),
      new THREE.Vector3(1.5, 1.2, 0.55),
      new THREE.Vector3(2.3, 0.65, 1.05),
    ];
    const pBypass = [
      new THREE.Vector3(-2.1, 0.75, 0.8),
      new THREE.Vector3(-1.3, 0.95, 1.45),
      new THREE.Vector3(0.1, 1.05, 1.65),
      new THREE.Vector3(1.55, 0.85, 1.35),
      new THREE.Vector3(2.3, 0.65, 1.05),
    ];

    const primaryCurve = new THREE.CatmullRomCurve3(pPrimary);
    const rerouteCurve = new THREE.CatmullRomCurve3(pBypass);

    const pTubeGeo = new THREE.TubeGeometry(primaryCurve, 44, 0.024, 6, false);
    const pTubeMat = new THREE.MeshBasicMaterial({
      color: '#5ae6ff',
      transparent: true,
      opacity: 0.85,
    });
    this.primaryLinkMat = pTubeMat;
    city.add(new THREE.Mesh(pTubeGeo, pTubeMat));

    const bTubeGeo = new THREE.TubeGeometry(rerouteCurve, 44, 0.024, 6, false);
    const bTubeMat = new THREE.MeshBasicMaterial({
      color: '#ff966b',
      transparent: true,
      opacity: 0.25,
    });
    this.bypassLinkMat = bTubeMat;
    city.add(new THREE.Mesh(bTubeGeo, bTubeMat));

    const capCount = qualityTier === 'LOW' ? 6 : 12;
    const capGeo = new THREE.CapsuleGeometry(0.042, 0.14, 4, 8);
    capGeo.rotateX(Math.PI / 2);
    const capMat = new THREE.MeshBasicMaterial({
      color: '#b5f3ff',
    });
    for (let i = 0; i < capCount; i++) {
      const m = new THREE.Mesh(capGeo, capMat);
      city.add(m);
      this.capsules.push({
        mesh: m,
        primaryCurve,
        rerouteCurve,
        offset: i / capCount,
      });
    }

    this.geometries.push(floorGeo, pTubeGeo, bTubeGeo, capGeo);
    this.materials.push(floorMat, pTubeMat, bTubeMat, capMat);

    void this.populateCityGLBs();
    this.fadeCache = captureFadeCache(root);
  }

  private async populateCityGLBs(): Promise<void> {
    if (!this.cityGroup) return;

    // Tint futuristic city buildings with crisp metallic dark navy + glowing cyan/white trim
    const tintBuilding = (obj: THREE.Object3D, accentHex: string) => {
      obj.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        const oldMat = child.material as THREE.MeshStandardMaterial | undefined;
        const name = (oldMat?.name ?? '').toLowerCase();
        const isGlass = name.includes('yellow') || name.includes('white') || name.includes('glass');
        child.material = new THREE.MeshStandardMaterial({
          color: isGlass ? accentHex : '#142236',
          emissive: isGlass ? accentHex : '#0a1422',
          emissiveIntensity: isGlass ? 0.85 : 0.25,
          roughness: isGlass ? 0.18 : 0.55,
          metalness: isGlass ? 0.3 : 0.72,
        });
      });
    };

    try {
      // Center Primary Relay Tower Complex
      const towerGroup = new THREE.Group();
      towerGroup.position.set(0.15, 0, -0.25);
      const centerBldg = await assetManager.loadInstance(ASSET_PATHS.city.buildingLarge, {
        targetHeight: 2.35,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      tintBuilding(centerBldg.scene, '#6be6ff');
      towerGroup.add(centerBldg.scene);

      const topAntenna = await assetManager.loadInstance(ASSET_PATHS.city.antenna, {
        targetHeight: 0.95,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      tintBuilding(topAntenna.scene, '#a887ff');
      topAntenna.scene.position.y = 2.35;
      towerGroup.add(topAntenna.scene);

      const beaconGeo = new THREE.SphereGeometry(0.08, 10, 10);
      const beaconMat = new THREE.MeshBasicMaterial({ color: '#6be6ff' });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.y = 3.35;
      towerGroup.add(beacon);
      this.antennaBeacons.push(beacon);
      this.geometries.push(beaconGeo);
      this.materials.push(beaconMat);

      this.primaryTowerGroup = towerGroup;
      this.cityGroup.add(towerGroup);

      // Surrounding Skyline City Blocks
      const specs = [
        { url: ASSET_PATHS.city.building6Story, x: -2.05, z: -0.9, h: 2.05, c: '#75e8ff' },
        { url: ASSET_PATHS.city.building4Story, x: -1.85, z: 0.95, h: 1.45, c: '#b894ff' },
        { url: ASSET_PATHS.city.building6Story, x: 1.85, z: -0.95, h: 1.95, c: '#75e8ff' },
        { url: ASSET_PATHS.city.building4Story, x: 2.1, z: 1.0, h: 1.4, c: '#6be6ff' },
        { url: ASSET_PATHS.city.buildingLarge, x: -0.95, z: -2.35, h: 2.65, c: '#94dfff' },
        { url: ASSET_PATHS.city.buildingLarge, x: 1.35, z: -2.45, h: 2.55, c: '#b894ff' },
      ];
      for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        const b = await assetManager.loadInstance(s.url, {
          targetHeight: s.h,
          groundAtZeroY: true,
          cloneMaterials: true,
        });
        tintBuilding(b.scene, s.c);
        b.scene.position.set(s.x, 0, s.z);
        b.scene.rotation.y = (i % 4) * (Math.PI * 0.5);
        this.cityGroup.add(b.scene);
      }

      // Elevated Bridge & Streetlights
      const bridge = await assetManager.loadInstance(ASSET_PATHS.city.streetBridge, {
        targetMaxExtent: 3.4,
        groundAtZeroY: true,
        cloneMaterials: true,
      });
      tintBuilding(bridge.scene, '#6be6ff');
      bridge.scene.position.set(0, 0.02, 1.55);
      this.cityGroup.add(bridge.scene);
    } catch {
      // Graceful optional models
    }

    if (this.rootGroup) {
      this.fadeCache = captureFadeCache(this.rootGroup);
    }
  }

  public setTransitionAlpha(alpha: number): void {
    if (this.fadeCache) applyFadeAlpha(this.fadeCache, alpha);
  }

  public update(ctx: SceneUpdateContext): void {
    if (!this.cityGroup) return;

    const motion = ctx.prefersReducedMotion ? 0 : 1;
    const isMobile = ctx.viewportAspect < 0.85;
    const targetX = isMobile ? 0 : ctx.preferredSide === 'left' ? -1.1 : 1.05;
    this.cityGroup.position.x = THREE.MathUtils.lerp(this.cityGroup.position.x, targetX, 0.12);
    this.cityGroup.rotation.y = (ctx.pointerX * 0.14) * motion;

    // Periodic simulated node failure & automated emergency reroute cycle
    const cycle = motion > 0 ? ((ctx.elapsed * 0.14) % 1) : 0.2;
    const isDisrupted = cycle > 0.42 && cycle < 0.78;
    const faultBlend = isDisrupted ? Math.sin(((cycle - 0.42) / 0.36) * Math.PI) : 0;

    if (this.primaryTowerGroup) {
      this.primaryTowerGroup.position.y = -faultBlend * 0.25;
      this.primaryTowerGroup.rotation.z = faultBlend * 0.06;
    }

    if (this.primaryLinkMat && this.bypassLinkMat) {
      this.primaryLinkMat.opacity = (1 - faultBlend * 0.75) * 0.85 * ctx.transitionAlpha;
      this.bypassLinkMat.opacity = (0.2 + faultBlend * 0.8) * ctx.transitionAlpha;
    }

    for (const c of this.capsules) {
      const u = ((ctx.elapsed * 0.22 * motion) + c.offset) % 1;
      const curve = faultBlend > 0.35 ? c.rerouteCurve : c.primaryCurve;
      curve.getPointAt(u, this.tmpV);
      c.mesh.position.copy(this.tmpV);
      curve.getTangentAt(u, this.tmpV);
      c.mesh.lookAt(c.mesh.position.clone().add(this.tmpV));
    }

    for (const b of this.antennaBeacons) {
      const pulse = 0.7 + 0.3 * Math.sin(ctx.elapsed * 5);
      b.scale.setScalar(pulse);
      (b.material as THREE.MeshBasicMaterial).color.set(faultBlend > 0.35 ? '#ff7a66' : '#6be6ff');
    }
  }

  public exit(): void {}

  public dispose(): void {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.geometries = [];
    this.materials = [];
    this.capsules = [];
    this.antennaBeacons = [];
    if (this.rootGroup) {
      this.rootGroup.parent?.remove(this.rootGroup);
      this.rootGroup = null;
    }
    this.cityGroup = null;
    this.fadeCache = null;
  }
}
