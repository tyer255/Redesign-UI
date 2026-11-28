import * as THREE from 'three';
import { AIRCRAFT_CATALOG, getSkinPalette, type AircraftId, type SkinKey } from '../types';
import { getAircraftTextures } from '../textures';
import type { Su30Rig } from './aircraft';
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
  buildSculptedKaan,
  buildSculptedTyphoon,
} from './jetAirframesB';

export interface PlayableJetRig extends Su30Rig {
  afterburnerLight: THREE.PointLight;
  landingGearGroup?: THREE.Group;
  cockpitLight?: THREE.PointLight;
}

export interface PlayableJetOptions {
  showLandingGear?: boolean;
  isNight?: boolean;
}

export interface JetMaterialSet {
  bodyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  bellyMat: THREE.MeshStandardMaterial;
  radomeMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  titaniumMat: THREE.MeshPhysicalMaterial;
  darkCarbonMat: THREE.MeshStandardMaterial;
  canopyMat: THREE.MeshPhysicalMaterial;
  missileMat: THREE.MeshStandardMaterial;
  wheelMat: THREE.MeshStandardMaterial;
  strutMat: THREE.MeshStandardMaterial;
}

/**
 * Generates realistic, physically-calibrated aerospace PBR materials for each aircraft & skin.
 * Balances stealth RAM matte composite sheen, painted military aluminum satin finish,
 * bare brushed/heat-tinted titanium engine shrouds, and multi-layer optical glass canopies.
 */
export function createJetMaterials(
  aircraftId: AircraftId,
  skinKey: SkinKey,
  maxAniso: number,
  isSoftwareGl: boolean,
  isNight: boolean
): JetMaterialSet {
  const palette = getSkinPalette(aircraftId, skinKey);
  const tex = getAircraftTextures(skinKey, maxAniso, aircraftId);
  const isStealthAirframe =
    aircraftId === 'f22' ||
    aircraftId === 'f35' ||
    aircraftId === 'su57' ||
    aircraftId === 'j20' ||
    aircraftId === 'kaan';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.albedo,
    bumpMap: tex.bump,
    bumpScale: isStealthAirframe ? 0.028 : 0.044,
    roughnessMap: tex.roughness,
    roughness: isStealthAirframe ? 0.52 : 0.42,
    metalness: palette.pattern === 'stealth' ? 0.36 : isStealthAirframe ? 0.48 : 0.44,
    envMapIntensity: isNight ? 1.45 : 1.25,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: palette.accent,
    bumpMap: tex.bump,
    bumpScale: 0.026,
    roughness: isStealthAirframe ? 0.58 : 0.48,
    metalness: 0.38,
    envMapIntensity: isNight ? 1.25 : 1.05,
  });

  const bellyMat = new THREE.MeshStandardMaterial({
    color: palette.belly,
    bumpMap: tex.bump,
    bumpScale: 0.024,
    roughness: 0.56,
    metalness: 0.32,
    envMapIntensity: 0.95,
  });

  // Dielectric fiberglass/composite nose radome (distinct matte finish from metal fuselage)
  const radomeMat = new THREE.MeshStandardMaterial({
    color: palette.nose,
    roughness: 0.68,
    metalness: 0.12,
    envMapIntensity: 0.78,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    roughness: 0.34,
    metalness: 0.38,
    envMapIntensity: 1.15,
  });

  // Bare brushed/heat-tempered titanium & inconel engine shrouds
  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x646c78,
    roughness: 0.22,
    metalness: 0.92,
    clearcoat: 0.34,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.55,
  });

  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x161a21,
    roughness: 0.38,
    metalness: 0.76,
    envMapIntensity: 1.2,
  });

  // Realistic tinted optical polycarbonate/gold-ITO stealth fighter canopy glass
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: palette.canopy,
    roughness: 0.05,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: isSoftwareGl ? 0.58 : 0.68,
    ior: 1.56,
    reflectivity: 0.98,
    envMapIntensity: isNight ? 2.0 : 1.85,
    depthWrite: false,
  });

  const missileMat = new THREE.MeshStandardMaterial({
    color: 0xe6ecf2,
    roughness: 0.34,
    metalness: 0.24,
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

  return {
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
}

/**
 * Adds standard wingtip navigation lights (Port Red / Starboard Green), dorsal anti-collision strobe,
 * high-G wingtip condensation vortices, and autocannon muzzle flash assembly.
 */
export function attachCommonFlightFX(
  root: THREE.Group,
  wingtipX: number,
  wingtipY: number,
  wingtipZ: number,
  muzzlePos: [number, number, number],
  afterburnerPos: [number, number, number],
  afterburnerColor: number,
  isNight: boolean
): {
  navStrobes: THREE.Mesh[];
  vortexLeft: THREE.Mesh;
  vortexRight: THREE.Mesh;
  muzzleFlash: THREE.Group;
  muzzleLight: THREE.PointLight;
  afterburnerLight: THREE.PointLight;
} {
  const navStrobes: THREE.Mesh[] = [];

  // Port (Red) & Starboard (Green) navigation lights
  [-wingtipX, wingtipX].forEach((wx, idx) => {
    const navBulb = new THREE.Mesh(
      new THREE.SphereGeometry(isNight ? 0.14 : 0.095, 8, 6),
      new THREE.MeshBasicMaterial({ color: idx === 0 ? 0xef4444 : 0x22c55e })
    );
    navBulb.position.set(wx, wingtipY + 0.05, wingtipZ);
    root.add(navBulb);
    navStrobes.push(navBulb);

    if (isNight) {
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 8, 6),
        new THREE.MeshBasicMaterial({
          color: idx === 0 ? 0xff4d4d : 0x4ade80,
          transparent: true,
          opacity: 0.35,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.copy(navBulb.position);
      root.add(halo);
      navStrobes.push(halo);
    }
  });

  // Dorsal anti-collision strobe beacon
  const dorsalBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(isNight ? 0.13 : 0.085, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  dorsalBeacon.position.set(0, 0.98, 2.2);
  root.add(dorsalBeacon);
  navStrobes.push(dorsalBeacon);

  // High-G Wingtip Condensation Vapor Cones
  const vortexMat = new THREE.MeshBasicMaterial({
    color: 0xf1f5f9,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const vortexGeo = new THREE.ConeGeometry(0.28, 15.5, 8, 1, true);
  vortexGeo.rotateX(-Math.PI / 2);
  const vortexLeft = new THREE.Mesh(vortexGeo, vortexMat);
  vortexLeft.position.set(-wingtipX, wingtipY, wingtipZ + 8.6);
  root.add(vortexLeft);

  const vortexRight = new THREE.Mesh(vortexGeo, vortexMat.clone());
  vortexRight.position.set(wingtipX, wingtipY, wingtipZ + 8.6);
  root.add(vortexRight);

  // Autocannon Muzzle Flash
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(muzzlePos[0], muzzlePos[1], muzzlePos[2]);
  muzzleFlash.visible = false;

  const flashCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.42, 2.8, 6),
    new THREE.MeshBasicMaterial({
      color: 0xfff4c2,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  flashCore.rotation.x = -Math.PI / 2;
  flashCore.position.z = -1.35;
  muzzleFlash.add(flashCore);

  const flashStar = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      color: 0xffa834,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  flashStar.position.z = -0.35;
  muzzleFlash.add(flashStar);
  root.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0xffb44c, 0, 28);
  muzzleLight.position.set(muzzlePos[0], muzzlePos[1] + 0.2, muzzlePos[2] - 0.8);
  root.add(muzzleLight);

  const afterburnerLight = new THREE.PointLight(
    afterburnerColor,
    isNight ? 3.2 : 1.5,
    isNight ? 32 : 18
  );
  afterburnerLight.position.set(afterburnerPos[0], afterburnerPos[1], afterburnerPos[2]);
  root.add(afterburnerLight);

  return { navStrobes, vortexLeft, vortexRight, muzzleFlash, muzzleLight, afterburnerLight };
}

function dispatchPlayableAirframe(
  aircraftId: AircraftId,
  ctx: AirframeBuildContext
): AirframeParts {
  switch (aircraftId) {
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
      return buildSculptedMiG35(ctx);
    case 'rafale':
      return buildSculptedRafale(ctx);
    case 'tejas':
      return buildSculptedTejas(ctx);
    case 'su35':
      return buildSculptedSu35(ctx);
    case 'f15ex':
      return buildSculptedF15(ctx, true);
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
    default:
      return buildSculptedSu30MKI(ctx);
  }
}

/**
 * Unified Playable Aircraft Builder — builds high-precision sculpted 3D fighter jets
 * for ALL 16 playable aircraft with full articulated control surfaces, volumetric afterburners,
 * realistic PBR coatings & 80 unique liveries, detailed cockpits, and retractable landing gear.
 */
export function createPlayableJet(
  aircraftId: AircraftId,
  skinKey: SkinKey,
  maxAniso: number,
  isSoftwareGl: boolean,
  options: PlayableJetOptions = {}
): PlayableJetRig {
  const isNight = Boolean(options.isNight);
  const spec = AIRCRAFT_CATALOG[aircraftId] ?? AIRCRAFT_CATALOG.su30;
  const mats = createJetMaterials(aircraftId, skinKey, maxAniso, isSoftwareGl, isNight);

  const parts = dispatchPlayableAirframe(aircraftId, {
    mats,
    isAI: false,
    isNight,
    showLandingGear: Boolean(options.showLandingGear),
    afterburnerColor: spec.handling.afterburnerColor,
    afterburnerCore: spec.handling.afterburnerCore,
    hasAfterburner: spec.handling.hasAfterburner,
  });

  const fx = attachCommonFlightFX(
    parts.root,
    parts.wingtipPos[0],
    parts.wingtipPos[1],
    parts.wingtipPos[2],
    parts.muzzlePos,
    parts.afterburnerLightPos,
    spec.handling.afterburnerColor,
    isNight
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
    ...fx,
    landingGearGroup: parts.landingGearGroup,
    cockpitLight: parts.cockpitLight,
  };
}
