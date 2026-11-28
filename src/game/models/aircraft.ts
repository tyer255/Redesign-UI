import * as THREE from 'three';
import { AIRCRAFT_CATALOG, type AircraftId, type SkinKey } from '../types';
import { getAircraftTextures } from '../textures';
import {
  attachCommonFlightFX,
  createJetMaterials,
  type JetMaterialSet,
} from './playableJets';
import {
  buildSculptedA10,
  buildSculptedF22,
  buildSculptedF35,
  buildSculptedJ20,
  buildSculptedMiG35,
  buildSculptedRafale,
  buildSculptedSu30MKI,
  buildSculptedSu35,
  buildSculptedSu57,
  buildSculptedTejas,
  type AirframeBuildContext,
  type AirframeParts,
} from './jetAirframesA';
import {
  buildSculptedF15,
  buildSculptedF16,
  buildSculptedGripen,
  buildSculptedJ10,
  buildSculptedJF17,
  buildSculptedKaan,
  buildSculptedTyphoon,
} from './jetAirframesB';

export interface Su30Rig {
  root: THREE.Group;
  burners: THREE.Group[];
  nozzles: THREE.Group[];
  leftCanard: THREE.Mesh;
  rightCanard: THREE.Mesh;
  leftFlaperon: THREE.Mesh;
  rightFlaperon: THREE.Mesh;
  rudders: THREE.Mesh[];
  muzzleFlash: THREE.Group;
  muzzleLight: THREE.PointLight;
  vortexLeft: THREE.Mesh;
  vortexRight: THREE.Mesh;
  navStrobes: THREE.Mesh[];
}

export interface EnemyJetRig {
  root: THREE.Group;
  abFlame: THREE.Group;
}

export interface EnemyJetOptions {
  isAlly?: boolean;
  showLandingGear?: boolean;
}

/**
 * Builds the flagship Sukhoi Su-30MKI Flanker-H using the sculpted realistic aerospace airframe.
 * Preserves the exact Su30Rig contract for all flight animations, weapons, and cinematics.
 */
export function createSu30MKI(
  skinKey: SkinKey,
  maxAniso: number,
  isSoftwareGl: boolean
): Su30Rig {
  const handling = AIRCRAFT_CATALOG.su30.handling;
  const mats = createJetMaterials('su30', skinKey, maxAniso, isSoftwareGl, false);
  const parts = buildSculptedSu30MKI({
    mats,
    isAI: false,
    isNight: false,
    showLandingGear: false,
    afterburnerColor: handling.afterburnerColor,
    afterburnerCore: handling.afterburnerCore,
    hasAfterburner: handling.hasAfterburner,
  });

  const fx = attachCommonFlightFX(
    parts.root,
    parts.wingtipPos[0],
    parts.wingtipPos[1],
    parts.wingtipPos[2],
    parts.muzzlePos,
    parts.afterburnerLightPos,
    handling.afterburnerColor,
    false
  );

  return {
    root: parts.root,
    burners: parts.burners,
    nozzles: parts.nozzles,
    leftCanard: parts.leftCanard,
    rightCanard: parts.rightCanard,
    leftFlaperon: parts.leftFlaperon,
    rightFlaperon: parts.rightFlaperon,
    rudders: parts.rudders,
    muzzleFlash: fx.muzzleFlash,
    muzzleLight: fx.muzzleLight,
    vortexLeft: fx.vortexLeft,
    vortexRight: fx.vortexRight,
    navStrobes: fx.navStrobes,
  };
}

// Cache lightweight PBR material sets for AI / parked aircraft so squadrons share GPU resources cleanly
const aiMaterialCache = new Map<string, JetMaterialSet>();

interface AiSchemePalette {
  body: number;
  accent: number;
  belly: number;
  nose: number;
  trim: number;
  canopy: number;
  skinRef?: { aircraftId: AircraftId; skinKey: SkinKey };
}

function getAiPalette(type: string, isAlly: boolean): AiSchemePalette {
  if (isAlly) {
    // Crisp Allied Air Force blue-grey tactical air superiority livery + high-visibility sky-cyan/gold squadron trim
    return {
      body: 0x6c88a4,
      accent: 0x3b5978,
      belly: 0x94aec6,
      nose: 0x263242,
      trim: 0x38bdf8,
      canopy: 0x1d4e89,
    };
  }
  switch (type) {
    case 'f15':
    case 'f15ex':
      return { body: 0x7a8a9c, accent: 0x4c5d70, belly: 0x9aa8b8, nose: 0x2f3a47, trim: 0xdc2626, canopy: 0x1e3a5f, skinRef: { aircraftId: 'f15ex', skinKey: 'iaf' } };
    case 'f22':
      return { body: 0x5c6673, accent: 0x3b4450, belly: 0x6f7a88, nose: 0x363e4a, trim: 0xef4444, canopy: 0xc59a38, skinRef: { aircraftId: 'f22', skinKey: 'iaf' } };
    case 'f35':
      return { body: 0x4d5662, accent: 0x363e48, belly: 0x5d6673, nose: 0x2d343d, trim: 0xef4444, canopy: 0xb98a2c, skinRef: { aircraftId: 'f35', skinKey: 'iaf' } };
    case 'su57':
      return { body: 0x647488, accent: 0x324256, belly: 0x7b8da2, nose: 0x24303e, trim: 0xe11d48, canopy: 0x9e7d32, skinRef: { aircraftId: 'su57', skinKey: 'iaf' } };
    case 'j20':
      return { body: 0x4b535e, accent: 0x323942, belly: 0x5c6572, nose: 0x252b34, trim: 0xdc2626, canopy: 0xa68334, skinRef: { aircraftId: 'j20', skinKey: 'iaf' } };
    case 'su35':
    case 'su27':
    case 'su30':
      return { body: 0x6c8299, accent: 0x3e546b, belly: 0x8ea4ba, nose: 0x273240, trim: 0xdc2626, canopy: 0x1d3b5c, skinRef: { aircraftId: 'su35', skinKey: 'iaf' } };
    case 'mig35':
    case 'mig29':
      return { body: 0x74808e, accent: 0x4a5564, belly: 0x909ca8, nose: 0x2c3440, trim: 0xdc2626, canopy: 0x1c3552, skinRef: { aircraftId: 'mig35', skinKey: 'iaf' } };
    case 'rafale':
      return { body: 0x768290, accent: 0x4e5a68, belly: 0x909ca8, nose: 0x313a45, trim: 0xe11d48, canopy: 0x9e8238, skinRef: { aircraftId: 'rafale', skinKey: 'iaf' } };
    case 'typhoon':
      return { body: 0x7e8a96, accent: 0x53606e, belly: 0x98a4b0, nose: 0x343e48, trim: 0xdc2626, canopy: 0x223d5a, skinRef: { aircraftId: 'typhoon', skinKey: 'iaf' } };
    case 'gripen':
      return { body: 0x707e8c, accent: 0x4b5866, belly: 0x8b99a6, nose: 0x2e3742, trim: 0xe11d48, canopy: 0x203b57, skinRef: { aircraftId: 'gripen', skinKey: 'iaf' } };
    case 'f16':
      return { body: 0x7b8694, accent: 0x4f5a68, belly: 0x98a3b0, nose: 0x333c46, trim: 0xdc2626, canopy: 0xaa8636, skinRef: { aircraftId: 'f16', skinKey: 'iaf' } };
    case 'tejas':
      return { body: 0x7e8c98, accent: 0x52606e, belly: 0x98a6b2, nose: 0x2f3842, trim: 0xdc2626, canopy: 0x1f3a56, skinRef: { aircraftId: 'tejas', skinKey: 'iaf' } };
    case 'kaan':
      return { body: 0x56606e, accent: 0x38424f, belly: 0x6c7786, nose: 0x2a323d, trim: 0xdc2626, canopy: 0xb68d30, skinRef: { aircraftId: 'kaan', skinKey: 'iaf' } };
    case 'j10':
      return { body: 0x768492, accent: 0x4c5b6a, belly: 0x92a0ae, nose: 0x303a45, trim: 0xdc2626, canopy: 0x203b57, skinRef: { aircraftId: 'j10', skinKey: 'iaf' } };
    case 'a10':
      return { body: 0x646e78, accent: 0x444e58, belly: 0x7c8690, nose: 0x2c333b, trim: 0xdc2626, canopy: 0x1e364f, skinRef: { aircraftId: 'a10', skinKey: 'iaf' } };
    case 'jf17':
    default:
      return { body: 0x7a8591, accent: 0x4f5a66, belly: 0x949fa9, nose: 0x2d353e, trim: 0xdc2626, canopy: 0x213a54 };
  }
}

function getCachedAiMaterials(type: string, isAlly: boolean, maxAniso: number): JetMaterialSet {
  const key = `${type}_${isAlly ? 'ally' : 'enemy'}`;
  const cached = aiMaterialCache.get(key);
  if (cached) return cached;

  const pal = getAiPalette(type, isAlly);
  const tex =
    !isAlly && pal.skinRef
      ? getAircraftTextures(pal.skinRef.skinKey, maxAniso, pal.skinRef.aircraftId)
      : getAircraftTextures(isAlly ? 'iaf' : 'stealth', maxAniso, 'su30');

  const bodyMat = new THREE.MeshStandardMaterial({
    color: !isAlly && pal.skinRef ? 0xffffff : pal.body,
    map: !isAlly && pal.skinRef ? tex.albedo : null,
    bumpMap: tex.bump,
    bumpScale: 0.032,
    roughnessMap: tex.roughness,
    roughness: 0.46,
    metalness: 0.42,
    envMapIntensity: 1.1,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    roughness: 0.52,
    metalness: 0.36,
  });

  const bellyMat = new THREE.MeshStandardMaterial({
    color: pal.belly,
    roughness: 0.56,
    metalness: 0.3,
  });

  const radomeMat = new THREE.MeshStandardMaterial({
    color: pal.nose,
    roughness: 0.68,
    metalness: 0.12,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: pal.trim,
    roughness: 0.36,
    metalness: 0.35,
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x646c78,
    roughness: 0.24,
    metalness: 0.9,
    clearcoat: 0.26,
    envMapIntensity: 1.4,
  });

  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x161a21,
    roughness: 0.4,
    metalness: 0.72,
  });

  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: pal.canopy,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.74,
    reflectivity: 0.94,
    envMapIntensity: 1.65,
    depthWrite: false,
  });

  const missileMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.38,
    metalness: 0.22,
  });

  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x15181d,
    roughness: 0.92,
    metalness: 0.04,
  });

  const strutMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.28,
    metalness: 0.78,
  });

  const set: JetMaterialSet = {
    bodyMat,
    accentMat,
    bellyMat,
    radomeMat,
    trimMat,
    titaniumMat,
    darkCarbonMat,
    canopyMat,
    missileMat,
    wheelMat,
    strutMat,
  };
  aiMaterialCache.set(key, set);
  return set;
}

function buildSculptedAiAirframe(type: string, ctx: AirframeBuildContext): AirframeParts {
  switch (type) {
    case 'su30':
      return buildSculptedSu30MKI(ctx);
    case 'su57':
      return buildSculptedSu57(ctx);
    case 'f35':
      return buildSculptedF35(ctx);
    case 'f22':
      return buildSculptedF22(ctx);
    case 'j20':
      return buildSculptedJ20(ctx);
    case 'a10':
      return buildSculptedA10(ctx);
    case 'mig35':
    case 'mig29':
      return buildSculptedMiG35(ctx);
    case 'rafale':
      return buildSculptedRafale(ctx);
    case 'tejas':
      return buildSculptedTejas(ctx);
    case 'su35':
    case 'su27':
      return buildSculptedSu35(ctx);
    case 'f15ex':
      return buildSculptedF15(ctx, true);
    case 'f15':
      return buildSculptedF15(ctx, false);
    case 'kaan':
      return buildSculptedKaan(ctx);
    case 'gripen':
      return buildSculptedGripen(ctx);
    case 'f16':
      return buildSculptedF16(ctx);
    case 'typhoon':
      return buildSculptedTyphoon(ctx);
    case 'j10':
      return buildSculptedJ10(ctx);
    case 'jf17':
    default:
      return buildSculptedJF17(ctx);
  }
}

/**
 * Creates a clean low-poly aerodynamic LOD silhouette for distant AI fighters (> 680m away),
 * keeping 20+ simultaneous combat aircraft smooth while preserving close-up sculpted detail.
 */
function buildDistantSilhouette(mats: JetMaterialSet, isAlly: boolean): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.ConeGeometry(1.1, 16.5, 6), mats.bodyMat);
  hull.rotation.x = -Math.PI / 2;
  hull.scale.set(1.2, 0.55, 1.0);
  g.add(hull);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.14, 4.2), mats.bodyMat);
  wing.position.set(0, 0, 1.2);
  g.add(wing);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 2.4), mats.accentMat);
  tail.position.set(0, 1.35, 5.2);
  g.add(tail);

  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 6, 6),
    new THREE.MeshBasicMaterial({ color: isAlly ? 0x38bdf8 : 0xff7b29 })
  );
  glow.position.set(0, 0, 8.1);
  g.add(glow);

  return g;
}

/**
 * Builds high-realism sculpted Enemy AI, Allied Squadron, Carrier-Deck, and Military Base Parked aircraft!
 * Uses the exact same sculpted aerospace geometry as playable jets (zero cartoonish proxies),
 * with zero PointLight overhead, shared GPU material caching, optional landing gear, and clean LOD.
 */
export function createEnemyJet(
  type: string,
  maxAniso: number,
  options?: EnemyJetOptions
): EnemyJetRig {
  const isAlly = Boolean(options?.isAlly);
  const showLandingGear = Boolean(options?.showLandingGear);
  const mats = getCachedAiMaterials(type, isAlly, maxAniso);

  const parts = buildSculptedAiAirframe(type, {
    mats,
    isAI: true,
    isNight: false,
    showLandingGear,
    afterburnerColor: isAlly ? 0x38bdf8 : 0xff6b22,
    afterburnerCore: isAlly ? 0xe0f2fe : 0xfff3c4,
    hasAfterburner: type !== 'a10',
  });

  // Unified abFlame group so engine.ts can scale or toggle visibility across single & twin engines identically
  const abFlame = new THREE.Group();
  for (const nozzle of parts.nozzles) {
    // Reparent each nozzle's volumetric burner plume into abFlame keeping exact world-local offset
    for (const burner of parts.burners) {
      if (burner.parent === nozzle) {
        const worldOffset = nozzle.position.clone().add(burner.position);
        nozzle.remove(burner);
        burner.position.copy(worldOffset);
        abFlame.add(burner);
      }
    }
  }
  parts.root.add(abFlame);

  // Subtle allied IFF cyan wingtip nav beacons so friendly wingmen are immediately readable in dogfights
  if (isAlly) {
    [-parts.wingtipPos[0], parts.wingtipPos[0]].forEach((wx) => {
      const iff = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      iff.position.set(wx, parts.wingtipPos[1] + 0.08, parts.wingtipPos[2]);
      parts.root.add(iff);
    });
  }

  // Wrap active flying AI jets in THREE.LOD for crisp close-ups & smooth distant combat performance
  if (!showLandingGear) {
    const lodRoot = new THREE.Group();
    const lod = new THREE.LOD();
    lod.addLevel(parts.root, 0);
    lod.addLevel(buildDistantSilhouette(mats, isAlly), 680);
    lodRoot.add(lod);
    return { root: lodRoot, abFlame };
  }

  return { root: parts.root, abFlame };
}
