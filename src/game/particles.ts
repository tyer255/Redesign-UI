import * as THREE from 'three';
import {
  createCraterDecalTexture,
  createRadialSpriteTexture,
  createVolumetricSmokeTexture,
} from './textures';

export type ParticleKind = 'smoke' | 'fire' | 'ember' | 'water' | 'flare';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startSize: number;
  grow: number;
  gravity: number;
  drag: number;
  turbulence: number;
  r: number;
  g: number;
  b: number;
  baseAlpha: number;
  kind: ParticleKind;
}

interface DebrisSlot {
  active: boolean;
  settled: boolean;
  splashOnWater: boolean;
  trailSmoke: boolean;
  trailTimer: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  sx: number;
  sy: number;
  sz: number;
  groundY: number;
  age: number;
  maxAge: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  scaleSpeed: number;
}

interface DynamicFireLight {
  light: THREE.PointLight;
  age: number;
  life: number;
  baseIntensity: number;
  active: boolean;
}

export interface CraterSite {
  x: number;
  y: number;
  z: number;
  timer: number;
  emberTimer: number;
  age: number;
  intensity: number;
}

export interface OilSlickSite {
  mesh: THREE.Group;
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  fireTimer: number;
}

const MAX_SMOKE = 680;
const MAX_ADDITIVE = 620; // fire, embers, flares
const MAX_WATER = 460;
const MAX_DEBRIS = 260;
const MAX_SHOCKWAVES = 14;
const MAX_FIRE_LIGHTS = 4;

// Pre-allocated scratch helpers (zero GC in render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function createPointsPool(
  capacity: number,
  texture: THREE.CanvasTexture,
  blending: THREE.Blending
): {
  points: THREE.Points;
  posAttr: THREE.BufferAttribute;
  colAttr: THREE.BufferAttribute;
  sizeAttr: THREE.BufferAttribute;
  alphaAttr: THREE.BufferAttribute;
  slots: ParticleSlot[];
  cursor: number;
} {
  const positions = new Float32Array(capacity * 3);
  const colors = new Float32Array(capacity * 3);
  const sizes = new Float32Array(capacity);
  const alphas = new Float32Array(capacity);

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const colAttr = new THREE.BufferAttribute(colors, 3);
  const sizeAttr = new THREE.BufferAttribute(sizes, 1);
  const alphaAttr = new THREE.BufferAttribute(alphas, 1);

  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  sizeAttr.setUsage(THREE.DynamicDrawUsage);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('position', posAttr);
  geo.setAttribute('aColor', colAttr);
  geo.setAttribute('aSize', sizeAttr);
  geo.setAttribute('aAlpha', alphaAttr);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;

      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float dist = max(-mvPosition.z, 1.0);
        gl_PointSize = clamp((aSize * 340.0 * uPixelRatio) / dist, 0.0, 260.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * vAlpha;
        if (a <= 0.005) discard;
        gl_FragColor = vec4(tex.rgb * vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  const slots: ParticleSlot[] = [];
  for (let i = 0; i < capacity; i++) {
    slots.push({
      active: false,
      x: 0, y: -9999, z: 0,
      vx: 0, vy: 0, vz: 0,
      age: 0, life: 1,
      startSize: 10, grow: 1,
      gravity: 0, drag: 0.98, turbulence: 0,
      r: 1, g: 1, b: 1,
      baseAlpha: 1,
      kind: 'smoke',
    });
  }

  return { points, posAttr, colAttr, sizeAttr, alphaAttr, slots, cursor: 0 };
}

/**
 * High-performance Zero-GC Pooled Effects Manager:
 * - Volumetric billowing smoke plumes (dark diesel/jet fuel smoke with upward thermal buoyancy)
 * - Dynamic multi-stage fire physics (flickering heat core -> orange flame -> ember sparks + point lights)
 * - Ballistic tumbling metal/aircraft/concrete debris via InstancedMesh
 * - Multi-layered ocean water splash plumes & expanding ripples
 * - Persistent burning ground craters & burning ocean oil slicks
 */
export class EffectsManager {
  private scene: THREE.Scene;
  private worldGroup: THREE.Group;

  private smokePool: ReturnType<typeof createPointsPool>;
  private firePool: ReturnType<typeof createPointsPool>;
  private waterPool: ReturnType<typeof createPointsPool>;

  private debrisMesh: THREE.InstancedMesh;
  private debrisSlots: DebrisSlot[] = [];
  private debrisCursor = 0;

  private shockwaves: ShockwaveRing[] = [];
  private shockCursor = 0;

  private fireLights: DynamicFireLight[] = [];
  private lightCursor = 0;

  private craterDecalTex: THREE.CanvasTexture;
  public craters: CraterSite[] = [];
  public oilSlicks: OilSlickSite[] = [];
  private onWaterImpact?: (x: number, z: number, strength: number) => void;

  constructor(
    scene: THREE.Scene,
    worldGroup: THREE.Group,
    onWaterImpact?: (x: number, z: number, strength: number) => void
  ) {
    this.scene = scene;
    this.worldGroup = worldGroup;
    this.onWaterImpact = onWaterImpact;

    const smokeTex = createVolumetricSmokeTexture();
    const fireTex = createRadialSpriteTexture([
      [0.0, 'rgba(255, 252, 210, 1)'],
      [0.32, 'rgba(255, 138, 28, 0.92)'],
      [0.68, 'rgba(195, 38, 6, 0.48)'],
      [1.0, 'rgba(120, 12, 0, 0)'],
    ]);
    const waterTex = createRadialSpriteTexture([
      [0.0, 'rgba(255, 255, 255, 0.96)'],
      [0.45, 'rgba(198, 236, 252, 0.72)'],
      [1.0, 'rgba(135, 206, 238, 0)'],
    ]);
    this.craterDecalTex = createCraterDecalTexture();

    this.smokePool = createPointsPool(MAX_SMOKE, smokeTex, THREE.NormalBlending);
    this.firePool = createPointsPool(MAX_ADDITIVE, fireTex, THREE.AdditiveBlending);
    this.waterPool = createPointsPool(MAX_WATER, waterTex, THREE.NormalBlending);

    this.smokePool.points.renderOrder = 2;
    this.waterPool.points.renderOrder = 3;
    this.firePool.points.renderOrder = 4;

    scene.add(this.smokePool.points);
    scene.add(this.waterPool.points);
    scene.add(this.firePool.points);

    // Instanced tumbling metallic/structural debris pool
    const debrisGeo = new THREE.BoxGeometry(1, 1, 1);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.45,
    });
    this.debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, MAX_DEBRIS);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_DEBRIS; i++) {
      _dummy.position.set(0, -9999, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
      this.debrisMesh.setColorAt(i, _color.setHex(0x3b444e));
      this.debrisSlots.push({
        active: false, settled: false, splashOnWater: false,
        trailSmoke: false, trailTimer: 0,
        x: 0, y: -9999, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        sx: 1, sy: 1, sz: 1,
        groundY: 0, age: 0, maxAge: 14,
      });
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    scene.add(this.debrisMesh);

    // Pooled Shockwave Rings
    const ringGeo = new THREE.RingGeometry(2.2, 5.2, 32);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd28a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.shockwaves.push({ mesh, mat, active: false, age: 0, life: 0.7, scaleSpeed: 90 });
    }

    // Pooled Dynamic Fire PointLights (max 4 unshadowed lights for zero lag)
    for (let i = 0; i < MAX_FIRE_LIGHTS; i++) {
      const light = new THREE.PointLight(0xff7a22, 0, 260, 1.6);
      light.position.set(0, -9999, 0);
      scene.add(light);
      this.fireLights.push({ light, age: 0, life: 1, baseIntensity: 0, active: false });
    }
  }

  public spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    size: number,
    life: number,
    kind: ParticleKind,
    tintHex?: number,
    overrides?: { grow?: number; turbulence?: number; gravity?: number; drag?: number; baseAlpha?: number }
  ): void {
    const pool = kind === 'smoke' ? this.smokePool : kind === 'water' ? this.waterPool : this.firePool;
    const idx = pool.cursor;
    pool.cursor = (pool.cursor + 1) % pool.slots.length;
    const s = pool.slots[idx];

    s.active = true;
    s.x = x; s.y = y; s.z = z;
    s.vx = vx; s.vy = vy; s.vz = vz;
    s.age = 0;
    s.life = Math.max(0.08, life);
    s.startSize = size;
    s.kind = kind;

    if (kind === 'smoke') {
      s.grow = 2.85;
      s.gravity = -5.5; // thermal smoke buoyancy
      s.drag = 0.965;
      s.turbulence = 4.2;
      const shade = tintHex !== undefined ? _color.setHex(tintHex) : _color.setRGB(0.16, 0.17, 0.19);
      s.r = shade.r; s.g = shade.g; s.b = shade.b;
      s.baseAlpha = 0.78;
    } else if (kind === 'fire') {
      s.grow = 1.65;
      s.gravity = -11.5; // buoyant rising fireball
      s.drag = 0.955;
      s.turbulence = 5.5;
      if (tintHex !== undefined) {
        _color.setHex(tintHex);
        s.r = _color.r; s.g = _color.g; s.b = _color.b;
      } else {
        s.r = 1.0; s.g = 0.72 + Math.random() * 0.25; s.b = 0.35;
      }
      s.baseAlpha = 0.96;
    } else if (kind === 'ember') {
      s.grow = -0.35;
      s.gravity = 38;
      s.drag = 0.985;
      s.turbulence = 3.0;
      s.r = 1.0; s.g = 0.68; s.b = 0.22;
      s.baseAlpha = 1.0;
    } else if (kind === 'flare') {
      s.grow = 0.45;
      s.gravity = 8;
      s.drag = 0.98;
      s.turbulence = 0.8;
      s.r = 1.0; s.g = 0.94; s.b = 0.72;
      s.baseAlpha = 1.0;
    } else {
      // ocean water spray plume
      s.grow = 2.05;
      s.gravity = 64;
      s.drag = 0.982;
      s.turbulence = 2.5;
      s.r = 0.92; s.g = 0.97; s.b = 1.0;
      s.baseAlpha = 0.88;
    }

    if (overrides) {
      if (overrides.grow !== undefined) s.grow = overrides.grow;
      if (overrides.turbulence !== undefined) s.turbulence = overrides.turbulence;
      if (overrides.gravity !== undefined) s.gravity = overrides.gravity;
      if (overrides.drag !== undefined) s.drag = overrides.drag;
      if (overrides.baseAlpha !== undefined) s.baseAlpha = overrides.baseAlpha;
    }
  }

  public spawnDynamicFireLight(x: number, y: number, z: number, intensity: number, life: number): void {
    const fl = this.fireLights[this.lightCursor];
    this.lightCursor = (this.lightCursor + 1) % MAX_FIRE_LIGHTS;
    fl.active = true;
    fl.age = 0;
    fl.life = life;
    fl.baseIntensity = intensity;
    fl.light.position.set(x, y, z);
    fl.light.intensity = intensity;
  }

  public spawnShockwave(x: number, y: number, z: number, scaleSpeed: number, life: number, colorHex = 0xffd28a): void {
    const sw = this.shockwaves[this.shockCursor];
    this.shockCursor = (this.shockCursor + 1) % MAX_SHOCKWAVES;
    sw.active = true;
    sw.age = 0;
    sw.life = life;
    sw.scaleSpeed = scaleSpeed;
    sw.mat.color.setHex(colorHex);
    sw.mat.opacity = 0.9;
    sw.mesh.position.set(x, y, z);
    sw.mesh.scale.set(1, 1, 1);
    sw.mesh.visible = true;
  }

  public spawnDebrisChunk(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    sx: number, sy: number, sz: number,
    groundY: number,
    colorHex: number,
    options?: { splashOnWater?: boolean; trailSmoke?: boolean; maxAge?: number }
  ): void {
    const idx = this.debrisCursor;
    this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;
    const d = this.debrisSlots[idx];

    d.active = true;
    d.settled = false;
    d.splashOnWater = Boolean(options?.splashOnWater);
    d.trailSmoke = Boolean(options?.trailSmoke);
    d.trailTimer = 0;
    d.x = x; d.y = y; d.z = z;
    d.vx = vx; d.vy = vy; d.vz = vz;
    d.rx = Math.random() * Math.PI;
    d.ry = Math.random() * Math.PI;
    d.rz = Math.random() * Math.PI;
    d.vrx = (Math.random() - 0.5) * 9;
    d.vry = (Math.random() - 0.5) * 9;
    d.vrz = (Math.random() - 0.5) * 9;
    d.sx = sx; d.sy = sy; d.sz = sz;
    d.groundY = groundY;
    d.age = 0;
    d.maxAge = options?.maxAge ?? 16;

    this.debrisMesh.setColorAt(idx, _color.setHex(colorHex));
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }

  /**
   * Layered realistic explosion: bright fireball core, rolling black smoke plume,
   * ballistic glowing embers, flying structural debris, dynamic firelight, and shockwave ring.
   */
  public spawnExplosion(
    pos: THREE.Vector3,
    scale = 1.0,
    options?: { spawnDebris?: boolean; groundY?: number; isOcean?: boolean }
  ): void {
    const fireCount = Math.min(34, Math.floor(16 * scale));
    const smokeCount = Math.min(32, Math.floor(15 * scale));
    const emberCount = Math.min(28, Math.floor(14 * scale));

    for (let i = 0; i < fireCount; i++) {
      this.spawnParticle(
        pos.x + (Math.random() - 0.5) * 8 * scale,
        pos.y + (Math.random() - 0.5) * 6 * scale,
        pos.z + (Math.random() - 0.5) * 8 * scale,
        (Math.random() - 0.5) * 46 * scale,
        8 + Math.random() * 38 * scale,
        (Math.random() - 0.5) * 46 * scale,
        (16 + Math.random() * 18) * scale,
        0.65 + Math.random() * 0.65,
        'fire'
      );
    }

    for (let i = 0; i < smokeCount; i++) {
      const darkTone = i % 3 === 0 ? 0x16181c : 0x262930;
      this.spawnParticle(
        pos.x + (Math.random() - 0.5) * 12 * scale,
        pos.y + Math.random() * 8 * scale,
        pos.z + (Math.random() - 0.5) * 12 * scale,
        (Math.random() - 0.5) * 32 * scale,
        14 + Math.random() * 34 * scale,
        (Math.random() - 0.5) * 32 * scale,
        (20 + Math.random() * 22) * scale,
        1.8 + Math.random() * 1.9,
        'smoke',
        darkTone
      );
    }

    for (let i = 0; i < emberCount; i++) {
      this.spawnParticle(
        pos.x, pos.y + 2, pos.z,
        (Math.random() - 0.5) * 95 * scale,
        25 + Math.random() * 68 * scale,
        (Math.random() - 0.5) * 95 * scale,
        (3.5 + Math.random() * 4.2) * Math.min(scale, 1.8),
        0.9 + Math.random() * 1.1,
        'ember'
      );
    }

    if (options?.spawnDebris) {
      const debrisCount = Math.min(26, Math.floor(12 * scale));
      const gY = options.groundY ?? 0;
      for (let i = 0; i < debrisCount; i++) {
        const isHot = i % 4 === 0;
        this.spawnDebrisChunk(
          pos.x + (Math.random() - 0.5) * 10 * scale,
          pos.y + Math.random() * 8 * scale,
          pos.z + (Math.random() - 0.5) * 10 * scale,
          (Math.random() - 0.5) * 95 * scale,
          30 + Math.random() * 72 * scale,
          (Math.random() - 0.5) * 95 * scale,
          1.4 + Math.random() * 3.8 * scale,
          0.6 + Math.random() * 1.8 * scale,
          1.6 + Math.random() * 4.4 * scale,
          options.isOcean ? -6 : gY + 1,
          isHot ? 0xff5a18 : i % 2 === 0 ? 0x2b323b : 0x525d69,
          { splashOnWater: options.isOcean, trailSmoke: i % 3 === 0 }
        );
      }
    }

    this.spawnShockwave(pos.x, pos.y + 1.2, pos.z, 82 * scale, 0.72, 0xffd28a);
    this.spawnDynamicFireLight(pos.x, pos.y + 8 * scale, pos.z, 8.5 * scale, 1.45);
  }

  /**
   * Multi-layered ocean water splash eruption with high foam column,
   * outward spray mist, surface foam ring, and ocean shader ripple trigger.
   */
  public spawnWaterSplash(pos: THREE.Vector3, scale = 1.0): void {
    const count = Math.min(44, Math.floor(26 * scale));
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const isCentralPlume = i < count * 0.45;
      const radial = isCentralPlume ? (4 + Math.random() * 16) * scale : (16 + Math.random() * 54) * scale;
      const up = isCentralPlume ? (58 + Math.random() * 78) * scale : (26 + Math.random() * 46) * scale;

      this.spawnParticle(
        pos.x + (Math.random() - 0.5) * 20 * scale,
        1.5,
        pos.z + (Math.random() - 0.5) * 20 * scale,
        Math.cos(angle) * radial,
        up,
        Math.sin(angle) * radial,
        (14 + Math.random() * 18) * scale,
        1.35 + Math.random() * 1.05,
        'water'
      );
    }

    this.spawnShockwave(pos.x, 1.15, pos.z, 62 * scale, 1.65, 0xe0f8ff);
    if (this.onWaterImpact) {
      this.onWaterImpact(pos.x, pos.z, Math.min(2.4, scale * 1.15));
    }
  }

  /**
   * Creates a dramatic persistent burning impact crater on terrain:
   * - Radial charred blast decal with molten glowing core
   * - Displaced raised dirt/rock rim berm + scattered smoking aircraft wreckage
   * - Continuous dynamic fire flames, embers, and rising black smoke column
   */
  public spawnBurningCrater(x: number, y: number, z: number, scale = 1.0): void {
    const group = new THREE.Group();
    group.position.set(x, y + 0.45, z);

    // Charred radial scorch decal (polygonOffset prevents any terrain Z-fighting)
    const decalMat = new THREE.MeshBasicMaterial({
      map: this.craterDecalTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(58 * scale, 58 * scale), decalMat);
    decal.rotation.x = -Math.PI / 2;
    decal.rotation.z = Math.random() * Math.PI * 2;
    group.add(decal);

    // Raised jagged impact berm rim
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(19 * scale, 3.4 * scale, 7, 18),
      new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.95, metalness: 0.05 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.0, 1.0, 0.52);
    group.add(rim);

    // Charred fuselage wreckage hull fragment half-buried in the crater
    const wreckMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.85, metalness: 0.35 });
    const wingStub = new THREE.Mesh(new THREE.BoxGeometry(10 * scale, 1.2 * scale, 5.2 * scale), wreckMat);
    wingStub.position.set(5 * scale, 1.2 * scale, -3 * scale);
    wingStub.rotation.set(0.28, 0.7, 0.35);
    group.add(wingStub);

    const tailStub = new THREE.Mesh(new THREE.BoxGeometry(2.2 * scale, 5.5 * scale, 4.2 * scale), wreckMat);
    tailStub.position.set(-6 * scale, 1.8 * scale, 4 * scale);
    tailStub.rotation.set(-0.35, 1.2, -0.4);
    group.add(tailStub);

    this.worldGroup.add(group);
    this.craters.push({ x, y: y + 1.6, z, timer: 0, emberTimer: 0, age: 0, intensity: scale });
    this.spawnDynamicFireLight(x, y + 10, z, 6.5 * scale, 7.5);
  }

  /**
   * Spawns an iridescent dark expanding oil slick on the ocean surface with
   * persistent burning fuel patches and thick rising black diesel smoke.
   */
  public spawnOilSlick(x: number, z: number, maxRadius: number): void {
    const group = new THREE.Group();
    group.position.set(x, 0.55, z);

    const oilMat = new THREE.MeshPhysicalMaterial({
      color: 0x080a0e,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 1.0,
      iridescence: 0.75,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    const mainDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 24), oilMat);
    mainDisc.rotation.x = -Math.PI / 2;
    group.add(mainDisc);

    for (let i = 0; i < 4; i++) {
      const lobe = new THREE.Mesh(new THREE.CircleGeometry(0.68, 16), oilMat);
      lobe.rotation.x = -Math.PI / 2;
      const a = (i / 4) * Math.PI * 2 + Math.random() * 0.6;
      lobe.position.set(Math.cos(a) * 0.56, 0.02, Math.sin(a) * 0.56);
      group.add(lobe);
    }

    group.scale.set(14, 1, 14);
    this.worldGroup.add(group);
    this.oilSlicks.push({ mesh: group, x, z, radius: 14, maxRadius, fireTimer: 0 });
  }

  /**
   * Resets persistent world hazards (craters, oil slicks, active particles/debris) on world rebuild.
   */
  public clearAll(): void {
    this.craters = [];
    this.oilSlicks = [];
    for (const pool of [this.smokePool, this.firePool, this.waterPool]) {
      for (let i = 0; i < pool.slots.length; i++) {
        pool.slots[i].active = false;
        pool.alphaAttr.setX(i, 0);
      }
      pool.alphaAttr.needsUpdate = true;
    }
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debrisSlots[i].active = false;
      _dummy.position.set(0, -9999, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    for (const sw of this.shockwaves) {
      sw.active = false;
      sw.mesh.visible = false;
    }
    for (const fl of this.fireLights) {
      fl.active = false;
      fl.light.intensity = 0;
    }
  }

  private stepPool(pool: ReturnType<typeof createPointsPool>, dt: number, time: number): void {
    const slots = pool.slots;
    const pos = pool.posAttr;
    const col = pool.colAttr;
    const siz = pool.sizeAttr;
    const alp = pool.alphaAttr;
    let dirty = false;

    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (!s.active) continue;
      dirty = true;
      s.age += dt;
      const t = s.age / s.life;
      if (t >= 1) {
        s.active = false;
        alp.setX(i, 0);
        continue;
      }

      // Physics + slight buoyant swirl
      s.vy -= s.gravity * dt;
      const dragPow = Math.pow(s.drag, dt * 60);
      s.vx *= dragPow;
      s.vz *= dragPow;
      if (s.turbulence > 0) {
        s.vx += Math.sin(time * 2.4 + i * 1.7) * s.turbulence * dt;
        s.vz += Math.cos(time * 2.1 + i * 2.3) * s.turbulence * dt;
      }

      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      pos.setXYZ(i, s.x, s.y, s.z);

      // Fire cools from white-yellow -> deep orange -> crimson ember over its lifetime
      if (s.kind === 'fire') {
        const gCol = Math.max(0.12, s.g * (1 - t * 0.72));
        const bCol = Math.max(0.02, s.b * (1 - t * 0.92));
        col.setXYZ(i, s.r, gCol, bCol);
      } else {
        col.setXYZ(i, s.r, s.g, s.b);
      }

      const curSize = Math.max(1.2, s.startSize * (1 + t * s.grow));
      siz.setX(i, curSize);

      // Smooth fade-in then fade-out
      const fadeIn = Math.min(1, t * 7);
      const fadeOut = 1 - t * t;
      alp.setX(i, s.baseAlpha * fadeIn * fadeOut);
    }

    if (dirty) {
      pos.needsUpdate = true;
      col.needsUpdate = true;
      siz.needsUpdate = true;
      alp.needsUpdate = true;
    }
  }

  public update(dt: number, time: number): void {
    this.stepPool(this.smokePool, dt, time);
    this.stepPool(this.firePool, dt, time);
    this.stepPool(this.waterPool, dt, time);

    // Update burning ground craters (dynamic flames, embers & billowing smoke plumes)
    for (const cr of this.craters) {
      cr.age += dt;
      cr.timer += dt;
      cr.emberTimer += dt;
      if (cr.timer > 0.11) {
        cr.timer = 0;
        const spread = 13 * cr.intensity;
        const fx = cr.x + (Math.random() - 0.5) * spread;
        const fz = cr.z + (Math.random() - 0.5) * spread;
        this.spawnParticle(
          fx, cr.y, fz,
          (Math.random() - 0.5) * 6, 15 + Math.random() * 14, (Math.random() - 0.5) * 6,
          (12 + Math.random() * 8) * cr.intensity,
          0.75 + Math.random() * 0.4,
          'fire'
        );
        this.spawnParticle(
          cr.x + (Math.random() - 0.5) * spread * 1.1,
          cr.y + 4,
          cr.z + (Math.random() - 0.5) * spread * 1.1,
          (Math.random() - 0.5) * 9 + 4, // subtle wind drift
          22 + Math.random() * 18,
          (Math.random() - 0.5) * 9,
          (18 + Math.random() * 12) * cr.intensity,
          2.6 + Math.random() * 1.6,
          'smoke',
          0x181a1f
        );
      }
      if (cr.emberTimer > 0.24) {
        cr.emberTimer = 0;
        this.spawnParticle(
          cr.x + (Math.random() - 0.5) * 10,
          cr.y + 1,
          cr.z + (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 18,
          28 + Math.random() * 24,
          (Math.random() - 0.5) * 18,
          3.4,
          1.1,
          'ember'
        );
      }
    }

    // Update expanding ocean oil slicks + surface oil fires & black diesel smoke
    for (const oil of this.oilSlicks) {
      if (oil.radius < oil.maxRadius) {
        oil.radius = Math.min(oil.maxRadius, oil.radius + 14 * dt);
        oil.mesh.scale.set(oil.radius, 1, oil.radius);
      }
      oil.fireTimer += dt;
      if (oil.fireTimer > 0.14) {
        oil.fireTimer = 0;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * oil.radius * 0.58;
        const fx = oil.x + Math.cos(a) * r;
        const fz = oil.z + Math.sin(a) * r;
        this.spawnParticle(fx, 2.2, fz, (Math.random() - 0.5) * 6, 13 + Math.random() * 12, (Math.random() - 0.5) * 6, 15, 0.85, 'fire');
        this.spawnParticle(fx, 5.5, fz, (Math.random() - 0.5) * 10 + 5, 24 + Math.random() * 18, (Math.random() - 0.5) * 10, 24, 2.8, 'smoke', 0x121418);
      }
    }

    // Update ballistic instanced debris
    let debrisDirty = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debrisSlots[i];
      if (!d.active) continue;
      debrisDirty = true;
      d.age += dt;
      if (d.age >= d.maxAge) {
        d.active = false;
        _dummy.position.set(0, -9999, 0);
        _dummy.scale.set(0.001, 0.001, 0.001);
        _dummy.updateMatrix();
        this.debrisMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      if (!d.settled) {
        d.vy -= 66 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        d.rx += d.vrx * dt;
        d.ry += d.vry * dt;
        d.rz += d.vrz * dt;

        if (d.trailSmoke) {
          d.trailTimer += dt;
          if (d.trailTimer > 0.09) {
            d.trailTimer = 0;
            this.spawnParticle(d.x, d.y, d.z, 0, 4, 0, 7, 0.7, 'smoke', 0x22252b);
          }
        }

        if (d.splashOnWater && d.y <= 1.2 && d.vy < 0) {
          d.splashOnWater = false;
          this.spawnParticle(d.x, 1.8, d.z, 0, 28, 0, 14, 0.9, 'water');
          if (this.onWaterImpact) this.onWaterImpact(d.x, d.z, 0.45);
        }

        if (d.y <= d.groundY) {
          d.y = d.groundY;
          d.vx *= 0.36;
          d.vz *= 0.36;
          d.vy = Math.abs(d.vy) * 0.24;
          d.vrx *= 0.4; d.vry *= 0.4; d.vrz *= 0.4;
          if (d.vx * d.vx + d.vy * d.vy + d.vz * d.vz < 10) {
            d.settled = true;
            d.trailSmoke = false;
          }
        }
      }

      _dummy.position.set(d.x, d.y, d.z);
      _dummy.rotation.set(d.rx, d.ry, d.rz);
      _dummy.scale.set(d.sx, d.sy, d.sz);
      _dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (debrisDirty) this.debrisMesh.instanceMatrix.needsUpdate = true;

    // Update shockwave rings
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.age += dt;
      const t = sw.age / sw.life;
      if (t >= 1) {
        sw.active = false;
        sw.mesh.visible = false;
        continue;
      }
      const s = 1 + sw.age * sw.scaleSpeed;
      sw.mesh.scale.set(s, s, 1);
      sw.mat.opacity = Math.max(0, 0.9 * (1 - t));
    }

    // Update dynamic flickering fire point lights
    for (const fl of this.fireLights) {
      if (!fl.active) continue;
      fl.age += dt;
      const t = fl.age / fl.life;
      if (t >= 1) {
        fl.active = false;
        fl.light.intensity = 0;
        continue;
      }
      const flicker = 0.78 + 0.22 * Math.sin(time * 26 + fl.age * 19);
      fl.light.intensity = fl.baseIntensity * (1 - t) * flicker;
    }
  }

  public dispose(): void {
    this.smokePool.points.geometry.dispose();
    (this.smokePool.points.material as THREE.Material).dispose();
    this.firePool.points.geometry.dispose();
    (this.firePool.points.material as THREE.Material).dispose();
    this.waterPool.points.geometry.dispose();
    (this.waterPool.points.material as THREE.Material).dispose();
    this.debrisMesh.geometry.dispose();
    (this.debrisMesh.material as THREE.Material).dispose();
    this.craterDecalTex.dispose();
  }
}
