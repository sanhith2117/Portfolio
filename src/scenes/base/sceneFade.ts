import * as THREE from 'three';

interface CachedMaterialState {
  baseOpacity: number;
  baseTransparent: boolean;
  baseDepthWrite: boolean;
}

export interface SceneFadeCache {
  root: THREE.Object3D;
  materials: Map<THREE.Material, CachedMaterialState>;
  lights: Map<THREE.Light, number>;
}

/**
 * Captures the resting opacity, transparency, and light intensity values of a
 * scene hierarchy so continuous 0 -> 1 crossfades restore exact look without leaks.
 */
export function captureFadeCache(root: THREE.Object3D): SceneFadeCache {
  const materials = new Map<THREE.Material, CachedMaterialState>();
  const lights = new Map<THREE.Light, number>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Light) {
      lights.set(obj, obj.intensity);
    }
    const mesh = obj as THREE.Mesh;
    if (!mesh.material) return;
    const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of matList) {
      if (!materials.has(mat)) {
        materials.set(mat, {
          baseOpacity: mat.opacity,
          baseTransparent: mat.transparent,
          baseDepthWrite: mat.depthWrite,
        });
      }
    }
  });

  return { root, materials, lights };
}

/**
 * Applies a smooth normalized alpha weight (0..1) across root visibility,
 * standard materials, custom ShaderMaterial uFadeAlpha uniforms, and lights.
 */
export function applyFadeAlpha(cache: SceneFadeCache, alpha: number): void {
  const a = Math.max(0, Math.min(1, alpha));
  cache.root.visible = a > 0.004;
  const isFading = a < 0.992;

  for (const [mat, state] of cache.materials.entries()) {
    if (mat instanceof THREE.ShaderMaterial && mat.uniforms) {
      if ('uFadeAlpha' in mat.uniforms) {
        mat.uniforms.uFadeAlpha.value = a;
      }
      if (!state.baseTransparent) {
        mat.transparent = isFading;
        mat.depthWrite = !isFading;
      }
      if ('uOpacity' in mat.uniforms && !('uFadeAlpha' in mat.uniforms)) {
        mat.uniforms.uOpacity.value = state.baseOpacity * a;
      }
      continue;
    }

    mat.opacity = state.baseOpacity * a;
    if (!state.baseTransparent) {
      mat.transparent = isFading;
      mat.depthWrite = !isFading;
    }
  }

  for (const [light, baseIntensity] of cache.lights.entries()) {
    light.intensity = baseIntensity * a;
  }
}
