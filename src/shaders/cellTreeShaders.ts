export const cellMembraneVertexShader = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    float ripple =
      sin(position.x * 2.8 + uTime * 0.9) * 0.065 +
      cos(position.y * 3.1 - uTime * 0.75) * 0.065 +
      sin((position.x + position.z) * 2.2 + uTime * 0.6) * 0.045;

    vec3 displaced = position + normal * ripple;
    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const cellMembraneFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uFadeAlpha;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.35);
    float wave = 0.5 + 0.5 * sin(vLocalPos.y * 6.0 - uTime * 1.1 + vLocalPos.x * 4.0);

    vec3 col = mix(uSecondaryColor, uPrimaryColor, fresnel * 0.75 + wave * 0.25);
    float alpha = (0.04 + fresnel * 0.52) * uOpacity * uFadeAlpha;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.8));
  }
`;

export const barkGrowthVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const barkGrowthFragmentShader = /* glsl */ `
  uniform float uGrowth;
  uniform float uHighlight;
  uniform float uTime;
  uniform float uFadeAlpha;
  uniform vec3 uBarkColor;
  uniform vec3 uAccentColor;

  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float mask = smoothstep(uGrowth, max(0.0, uGrowth - 0.1), vUv.x);
    if (mask <= 0.005) discard;

    float veinPattern = smoothstep(0.62, 0.92, sin(vUv.x * 32.0 + sin(vUv.y * 18.0) * 1.5) * 0.5 + 0.5);
    float pulse = 0.5 + 0.5 * sin(vUv.x * 12.0 - uTime * 2.4);

    float ndotv = clamp(dot(normalize(vNormal), normalize(vViewDir)), 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 2.5);

    vec3 base = uBarkColor * (0.65 + rim * 0.55);
    float veinEnergy = veinPattern * (0.28 + uHighlight * 0.92 + pulse * 0.18);
    vec3 col = base + uAccentColor * (veinEnergy + rim * uHighlight * 0.55);

    gl_FragColor = vec4(col, mask * uFadeAlpha);
  }
`;
