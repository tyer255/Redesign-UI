import * as THREE from 'three';

export const MAX_OCEAN_SHIPS = 12;
export const MAX_OCEAN_RIPPLES = 8;

export interface FluidOceanRig {
  mesh: THREE.Mesh;
  update: (
    time: number,
    waveScale: number,
    shipData: Array<{ x: number; z: number; halfLength: number; halfWidth: number; active: number; speed: number }>,
    sunDir: THREE.Vector3,
    fogColor: THREE.Color,
    fogDensity: number,
    skyHorizon: THREE.Color
  ) => void;
  addImpactRipple: (x: number, z: number, strength: number, time: number) => void;
  dispose: () => void;
}

/**
 * Creates a GPU-accelerated fluid ocean surface with:
 * - Multi-octave Gerstner swells and animated surface chop
 * - Real-time ship hull fluid displacement: bow surge crest, Kelvin V-wake waves,
 *   hull-hugging turbulent white foam, and churning stern propeller wake
 * - Expanding concentric circular shockwave ripples from missile/jet/ship impacts
 * - Physically motivated Fresnel sky reflection, sun specular glint, and exponential fog
 */
export function createFluidOcean(isSoftwareGl = false): FluidOceanRig {
  // Adaptive vertex density: crisp 128x128 on hardware GPU, 64x64 on software WebGL for smooth frame pacing
  const segs = isSoftwareGl ? 64 : 128;
  const geo = new THREE.PlaneGeometry(5800, 5800, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const shipPosArr: THREE.Vector4[] = [];
  const shipDimArr: THREE.Vector4[] = [];
  for (let i = 0; i < MAX_OCEAN_SHIPS; i++) {
    shipPosArr.push(new THREE.Vector4(0, 0, 0, 0)); // x, z, active, speed
    shipDimArr.push(new THREE.Vector4(60, 12, 0, 0)); // halfLen, halfWid, unused, unused
  }

  const rippleArr: THREE.Vector4[] = [];
  for (let i = 0; i < MAX_OCEAN_RIPPLES; i++) {
    rippleArr.push(new THREE.Vector4(0, 0, -100, 0)); // x, z, startTime, strength
  }
  let rippleCursor = 0;

  const uniforms = {
    uTime: { value: 0 },
    uWaveScale: { value: 1.0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, -0.5).normalize() },
    uDeepColor: { value: new THREE.Color(0x042640) },
    uShallowColor: { value: new THREE.Color(0x0a5e8c) },
    uSkyHorizon: { value: new THREE.Color(0xa2cde8) },
    uFogColor: { value: new THREE.Color(0xa2cde8) },
    uFogDensity: { value: 0.00022 },
    uShipPos: { value: shipPosArr },
    uShipDim: { value: shipDimArr },
    uRipples: { value: rippleArr },
  };

  const vertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uWaveScale;
    uniform vec4 uShipPos[${MAX_OCEAN_SHIPS}];
    uniform vec4 uShipDim[${MAX_OCEAN_SHIPS}];
    uniform vec4 uRipples[${MAX_OCEAN_RIPPLES}];

    varying vec3 vWorldPos;
    varying float vFoam;
    varying float vWaveHeight;

    float computeWave(vec2 p, float t, float scale) {
      float w = 0.0;
      w += sin(p.x * 0.011 + p.y * 0.006 + t * 1.65) * 1.45;
      w += cos(p.y * 0.015 - p.x * 0.005 + t * 1.25) * 1.2;
      w += sin((p.x + p.y) * 0.028 - t * 2.35) * 0.55;
      w += cos((p.x * 0.045 - p.y * 0.038) + t * 2.9) * 0.28;
      return w * scale;
    }

    void main() {
      vec3 pos = position;
      vec4 worldPos4 = modelMatrix * vec4(pos, 1.0);
      vec2 wp = worldPos4.xz;

      float h = computeWave(wp, uTime, uWaveScale);
      float foam = smoothstep(1.35 * uWaveScale, 2.75 * uWaveScale, h) * 0.42;

      // Fluid displacement & Kelvin V-wake near every active warship / aircraft carrier hull
      for (int i = 0; i < ${MAX_OCEAN_SHIPS}; i++) {
        vec4 sp = uShipPos[i];
        if (sp.z > 0.5) {
          vec4 sd = uShipDim[i];
          // Ships travel along -Z; local dz < 0 is ahead of bow, dz > 0 is behind stern
          float dx = wp.x - sp.x;
          float dz = wp.y - sp.y;
          float absX = abs(dx);
          float halfL = sd.x;
          float halfW = sd.y;

          // Fast spatial cull for vertices outside this ship's wake envelope
          if (absX > halfW * 3.8 + halfL * 1.65 || dz < -halfL * 1.7 || dz > halfL * 4.5) continue;

          // Distance to ship hull perimeter box
          vec2 q = abs(vec2(dx, dz)) - vec2(halfW, halfL);
          float hullDist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);

          // 1. Displaced bow surge & side hull-line collar foam
          float collar = exp(-max(hullDist, 0.0) * 0.075) * smoothstep(-16.0, 2.5, hullDist);
          float bowFocus = smoothstep(halfL * 0.35, -halfL * 1.05, dz);
          h += collar * (1.35 + 2.65 * bowFocus) * sin(hullDist * 0.35 - uTime * 4.5 + 1.0);
          foam += collar * (0.65 + 0.45 * bowFocus);

          // 2. Kelvin V-wake diverging wave arms trailing behind bow (dz > -halfL)
          float behindBow = dz + halfL * 0.92;
          if (behindBow > 0.0 && behindBow < halfL * 4.2) {
            float armDist = abs(absX - (halfW * 0.82 + behindBow * 0.34));
            float wakeEnv = exp(-armDist * 0.09) * exp(-behindBow * 0.0042);
            float crest = sin(armDist * 0.42 - uTime * 4.2 + behindBow * 0.05);
            h += wakeEnv * (1.8 + crest * 1.15);
            foam += wakeEnv * 0.78;

            // 3. Churning turbulent stern propeller wash
            float behindStern = dz - halfL * 0.85;
            if (behindStern > -8.0 && behindStern < halfL * 2.8) {
              float sternWidth = halfW * (0.78 + max(behindStern, 0.0) * 0.0045);
              float sternMask = exp(-pow(absX / max(sternWidth, 6.0), 2.0)) * exp(-max(behindStern, 0.0) * 0.0075);
              float churn = 0.5 + 0.5 * sin(behindStern * 0.25 - uTime * 6.5 + dx * 0.3);
              h -= sternMask * 0.45;
              foam += sternMask * (0.55 + 0.4 * churn);
            }
          }
        }
      }

      // Dynamic expanding ocean impact ripples (crashes, missiles, sinking hulls)
      for (int r = 0; r < ${MAX_OCEAN_RIPPLES}; r++) {
        vec4 rp = uRipples[r];
        float age = uTime - rp.z;
        if (age > 0.0 && age < 6.5 && rp.w > 0.01) {
          float dist = length(wp - rp.xy);
          float front = age * 46.0;
          float band = exp(-pow((dist - front) * 0.055, 2.0));
          float decay = exp(-age * 0.55) * rp.w;
          float waveVal = sin((dist - front) * 0.26) * band * decay;
          h += waveVal * 4.5;
          foam += band * decay * 0.85;
        }
      }

      pos.y += h;
      vWorldPos = (modelMatrix * vec4(pos, 1.0)).xyz;
      vFoam = clamp(foam, 0.0, 1.0);
      vWaveHeight = h;

      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform float uWaveScale;
    uniform vec3 uSunDir;
    uniform vec3 uDeepColor;
    uniform vec3 uShallowColor;
    uniform vec3 uSkyHorizon;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform vec4 uShipPos[${MAX_OCEAN_SHIPS}];
    uniform vec4 uShipDim[${MAX_OCEAN_SHIPS}];

    varying vec3 vWorldPos;
    varying float vFoam;
    varying float vWaveHeight;

    // Non-periodic multi-directional organic turbulence noise (zero checkerboard grid artifacts)
    float organicNoise(vec2 p, float t) {
      float n = 0.0;
      n += sin(dot(p, vec2(0.083, 0.047)) + t * 1.9) * 0.35;
      n += cos(dot(p, vec2(-0.061, 0.113)) - t * 2.3) * 0.30;
      n += sin(dot(p, vec2(0.171, -0.137)) + t * 3.1) * 0.20;
      n += cos(dot(p, vec2(-0.241, -0.193)) - t * 3.8) * 0.15;
      return 0.5 + 0.5 * n;
    }

    // Fast procedural multi-directional micro-ripple normal perturbation
    vec3 computeWaterNormal(vec2 p, float t, float scale) {
      float eps = 1.4;
      float f0 = sin(dot(p, vec2(0.038, 0.021)) + t * 1.9) * 0.55
               + cos(dot(p, vec2(-0.029, 0.053)) - t * 1.5) * 0.45
               + sin(dot(p, vec2(0.091, -0.074)) + t * 2.7) * 0.22;
      float fx = sin(dot(p + vec2(eps, 0.0), vec2(0.038, 0.021)) + t * 1.9) * 0.55
               + cos(dot(p + vec2(eps, 0.0), vec2(-0.029, 0.053)) - t * 1.5) * 0.45
               + sin(dot(p + vec2(eps, 0.0), vec2(0.091, -0.074)) + t * 2.7) * 0.22;
      float fz = sin(dot(p + vec2(0.0, eps), vec2(0.038, 0.021)) + t * 1.9) * 0.55
               + cos(dot(p + vec2(0.0, eps), vec2(-0.029, 0.053)) - t * 1.5) * 0.45
               + sin(dot(p + vec2(0.0, eps), vec2(0.091, -0.074)) + t * 2.7) * 0.22;
      return normalize(vec3((f0 - fx) * 0.32 * scale, 1.0, (f0 - fz) * 0.32 * scale));
    }

    void main() {
      vec3 viewVec = cameraPosition - vWorldPos;
      float dist = length(viewVec);
      vec3 V = viewVec / max(dist, 0.001);

      // Blend fine ripple normal smoothly at range to prevent shimmering
      float detailFade = exp(-dist * 0.00052);
      vec3 N = normalize(mix(vec3(0.0, 1.0, 0.0), computeWaterNormal(vWorldPos.xz, uTime, uWaveScale), detailFade));

      // Schlick Fresnel sky reflection
      float NoV = max(dot(N, V), 0.0);
      float fresnel = 0.04 + 0.96 * pow(1.0 - NoV, 4.2);

      // Subsurface deep-to-teal scattering near wave crests
      float crestScatter = smoothstep(-0.8, 2.4, vWaveHeight);
      vec3 waterCol = mix(uDeepColor, uShallowColor, 0.35 + crestScatter * 0.52);

      // Reflected sky horizon + crisp sun specular sparkle
      vec3 L = normalize(uSunDir);
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(N, H), 0.0), 140.0) * 1.5;
      float broadSpec = pow(max(dot(N, H), 0.0), 20.0) * 0.14;

      vec3 col = mix(waterCol, uSkyHorizon * 0.94, clamp(fresnel * 0.76, 0.0, 0.84));
      col += vec3(1.0, 0.95, 0.84) * (spec + broadSpec);

      // Crisp pixel-accurate ship hull bow-surge collar, Kelvin V-wake & turbulent stern wash
      float hullWakeFoam = 0.0;
      float turb = organicNoise(vWorldPos.xz * 1.4, uTime);
      for (int i = 0; i < ${MAX_OCEAN_SHIPS}; i++) {
        vec4 sp = uShipPos[i];
        if (sp.z > 0.5) {
          vec4 sd = uShipDim[i];
          float dx = vWorldPos.x - sp.x;
          float dz = vWorldPos.z - sp.y;
          float absX = abs(dx);
          float halfL = sd.x;
          float halfW = sd.y;
          if (absX > halfW * 3.4 + halfL * 1.55 || dz < -halfL * 1.35 || dz > halfL * 3.9) continue;

          // Hull-hugging white water displacement collar
          vec2 q = abs(vec2(dx, dz)) - vec2(halfW, halfL);
          float hullDist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
          float collar = exp(-max(hullDist, 0.0) * 0.16) * smoothstep(-6.0, 1.5, hullDist);
          float bowFocus = smoothstep(halfL * 0.25, -halfL * 1.02, dz);
          hullWakeFoam += collar * (0.55 + 0.55 * bowFocus) * (0.65 + 0.45 * turb);

          // Diverging Kelvin V-wake feather arms behind bow
          float behindBow = dz + halfL * 0.92;
          if (behindBow > 0.0 && behindBow < halfL * 3.6) {
            float armDist = abs(absX - (halfW * 0.84 + behindBow * 0.31));
            float wakeArm = exp(-armDist * 0.14) * exp(-behindBow * 0.0046);
            float rippleBand = 0.65 + 0.35 * sin(armDist * 0.55 - uTime * 4.5 + turb * 3.2);
            hullWakeFoam += wakeArm * rippleBand * 0.85;

            // Churning white stern propeller wash
            float behindStern = dz - halfL * 0.88;
            if (behindStern > -6.0 && behindStern < halfL * 2.5) {
              float sternW = halfW * (0.72 + max(behindStern, 0.0) * 0.004);
              float sternEnv = exp(-pow(absX / max(sternW, 5.0), 2.0)) * exp(-max(behindStern, 0.0) * 0.0082);
              hullWakeFoam += sternEnv * (0.5 + 0.5 * turb) * 0.88;
            }
          }
        }
      }

      // Combine wave-crest foam + pixel-sharp hull wakes with organic breakup
      float totalFoam = clamp(vFoam * 0.45 * turb + hullWakeFoam, 0.0, 0.94);
      vec3 foamCol = mix(vec3(0.76, 0.91, 0.97), vec3(0.97, 0.99, 1.0), totalFoam);
      col = mix(col, foamCol, totalFoam);

      // Exponential squared atmospheric fog matching scene.fog
      float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
      col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    update(time, waveScale, shipData, sunDir, fogColor, fogDensity, skyHorizon) {
      uniforms.uTime.value = time;
      uniforms.uWaveScale.value = waveScale;
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uFogColor.value.copy(fogColor);
      uniforms.uFogDensity.value = fogDensity;
      uniforms.uSkyHorizon.value.copy(skyHorizon);

      for (let i = 0; i < MAX_OCEAN_SHIPS; i++) {
        const s = shipData[i];
        if (s && s.active > 0.5) {
          shipPosArr[i].set(s.x, s.z, 1, s.speed);
          shipDimArr[i].set(s.halfLength, s.halfWidth, 0, 0);
        } else {
          shipPosArr[i].set(0, 0, 0, 0);
        }
      }
    },
    addImpactRipple(x, z, strength, time) {
      rippleArr[rippleCursor].set(x, z, time, strength);
      rippleCursor = (rippleCursor + 1) % MAX_OCEAN_RIPPLES;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
