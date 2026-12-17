import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface LoadedModelResult {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

class AssetManagerImpl {
  private readonly loader: GLTFLoader;
  private readonly cache = new Map<string, Promise<GLTF>>();

  constructor() {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/');
    this.loader = new GLTFLoader();
    this.loader.setDRACOLoader(dracoLoader);
  }

  public preload(url: string): Promise<GLTF> {
    const existing = this.cache.get(url);
    if (existing) return existing;

    const promise = this.loader.loadAsync(url).catch((err) => {
      this.cache.delete(url);
      throw err;
    });
    this.cache.set(url, promise);
    return promise;
  }

  public async preloadBatch(urls: readonly string[]): Promise<void> {
    await Promise.allSettled(urls.map((u) => this.preload(u)));
  }

  public async loadInstance(
    url: string,
    options?: {
      targetHeight?: number;
      targetMaxExtent?: number;
      groundAtZeroY?: boolean;
      centerXZ?: boolean;
      cloneMaterials?: boolean;
      hideColliders?: boolean;
    }
  ): Promise<LoadedModelResult> {
    const gltf = await this.preload(url);
    const clonedRoot = SkeletonUtils.clone(gltf.scene) as THREE.Object3D;

    const wrapper = new THREE.Group();
    wrapper.name = `Asset_${url.split('/').pop()?.replace('.glb', '') ?? 'model'}`;
    wrapper.add(clonedRoot);

    const hideColliders = options?.hideColliders ?? true;
    clonedRoot.traverse((obj) => {
      if (hideColliders && /collider/i.test(obj.name)) {
        obj.visible = false;
      }
      if (obj instanceof THREE.Mesh) {
        if (options?.cloneMaterials) {
          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map((m) => m.clone());
          } else if (obj.material) {
            obj.material = obj.material.clone();
          }
        }
        obj.frustumCulled = true;
      }
    });

    wrapper.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clonedRoot);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    let scaleFactor = 1;
    if (options?.targetHeight && size.y > 0.0001) {
      scaleFactor = options.targetHeight / size.y;
    } else if (options?.targetMaxExtent) {
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0.0001) {
        scaleFactor = options.targetMaxExtent / maxDim;
      }
    }

    if (scaleFactor !== 1) {
      clonedRoot.scale.multiplyScalar(scaleFactor);
      wrapper.updateMatrixWorld(true);
      box.setFromObject(clonedRoot);
      box.getCenter(center);
    }

    if (options?.centerXZ ?? true) {
      clonedRoot.position.x -= center.x;
      clonedRoot.position.z -= center.z;
    }
    if (options?.groundAtZeroY) {
      clonedRoot.position.y -= box.min.y;
    }

    wrapper.updateMatrixWorld(true);

    return {
      scene: wrapper,
      animations: gltf.animations,
    };
  }
}

export const assetManager = new AssetManagerImpl();
