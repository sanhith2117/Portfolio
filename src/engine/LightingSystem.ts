import * as THREE from 'three';

export interface LightingRig {
  group: THREE.Group;
  ambient: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  coreLight: THREE.PointLight;
  dispose: () => void;
}

export function createLightingRig(): LightingRig {
  const group = new THREE.Group();
  group.name = 'GlobalLightingRig';

  // Soft forest ambient without washing out dark obsidian cavities
  const ambient = new THREE.HemisphereLight('#3b8a6c', '#040a08', 0.65);
  group.add(ambient);

  // Sculpting large soft key light (upper-left-front)
  const keyLight = new THREE.DirectionalLight('#ecfff6', 2.8);
  keyLight.position.set(-4.2, 5.6, 5.2);
  group.add(keyLight);

  // Controlled emerald rim highlight tracing plate bevels
  const rimLight = new THREE.DirectionalLight('#5CF2B0', 2.6);
  rimLight.position.set(5.4, 2.8, -4.6);
  group.add(rimLight);

  // Internal molten seed core light (illuminates inner edges and floor reflection)
  const coreLight = new THREE.PointLight('#5CF2B0', 5.2, 7.5, 2.0);
  coreLight.position.set(0, -0.05, 0.2);
  group.add(coreLight);

  return {
    group,
    ambient,
    keyLight,
    rimLight,
    coreLight,
    dispose: () => {
      group.clear();
    },
  };
}
