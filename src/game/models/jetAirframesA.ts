import * as THREE from 'three';
import { AIRCRAFT_CATALOG, type AircraftId } from '../types';
import {
  addRealisticUnderwingMissile,
  addRealisticWingtipRail,
  buildDetailedLandingGear,
  buildEngineNozzles,
  buildSculptedCanopy,
  buildSculptedIntakes,
  createAirfoilWing,
  createLoftedFuselage,
  createVerticalTailAirfoil,
  type AirfoilSpanSection,
  type FuselageStation,
} from './jetGeometry';
import type { JetMaterialSet } from './playableJets';

export interface AirframeBuildContext {
  mats: JetMaterialSet;
  isAI?: boolean;
  isNight?: boolean;
  showLandingGear?: boolean;
  afterburnerColor: number;
  afterburnerCore: number;
  hasAfterburner: boolean;
}

export interface AirframeParts {
  root: THREE.Group;
  burners: THREE.Group[];
  nozzles: THREE.Group[];
  leftCanard: THREE.Mesh;
  rightCanard: THREE.Mesh;
  leftFlaperon: THREE.Mesh;
  rightFlaperon: THREE.Mesh;
  rudders: THREE.Mesh[];
  cockpitLight?: THREE.PointLight;
  landingGearGroup?: THREE.Group;
  wingtipPos: [number, number, number];
  muzzlePos: [number, number, number];
  afterburnerLightPos: [number, number, number];
}

export function addSymmetricWings(
  root: THREE.Group,
  sections: AirfoilSpanSection[],
  mat: THREE.Material,
  y = 0,
  z = 0,
  chordSegs = 10
): void {
  const rGeo = createAirfoilWing(sections, { mirrorX: false, chordSegs });
  const lGeo = createAirfoilWing(sections, { mirrorX: true, chordSegs });
  const rMesh = new THREE.Mesh(rGeo, mat);
  rMesh.position.set(0, y, z);
  const lMesh = new THREE.Mesh(lGeo, mat);
  lMesh.position.set(0, y, z);
  root.add(rMesh, lMesh);
}

export function createHingedFlaperons(
  root: THREE.Group,
  mat: THREE.Material,
  spanIn: number,
  spanOut: number,
  chord: number,
  thickness: number,
  y: number,
  hingeZ: number
): { leftFlaperon: THREE.Mesh; rightFlaperon: THREE.Mesh } {
  const sections: AirfoilSpanSection[] = [
    { span: 0, leadZ: 0, trailZ: chord, thickness },
    { span: spanOut - spanIn, leadZ: 0.08, trailZ: chord * 0.84, thickness: thickness * 0.78 },
  ];
  const rGeo = createAirfoilWing(sections, { mirrorX: false, chordSegs: 6 });
  const lGeo = createAirfoilWing(sections, { mirrorX: true, chordSegs: 6 });
  const rightFlaperon = new THREE.Mesh(rGeo, mat);
  rightFlaperon.position.set(spanIn, y, hingeZ);
  const leftFlaperon = new THREE.Mesh(lGeo, mat);
  leftFlaperon.position.set(-spanIn, y, hingeZ);
  root.add(rightFlaperon, leftFlaperon);
  return { leftFlaperon, rightFlaperon };
}

export function createHingedCanards(
  root: THREE.Group,
  mat: THREE.Material,
  sections: AirfoilSpanSection[],
  xOffset: number,
  y: number,
  z: number,
  dihedral = 0
): { leftCanard: THREE.Mesh; rightCanard: THREE.Mesh } {
  const rGeo = createAirfoilWing(sections, { mirrorX: false, chordSegs: 8 });
  const lGeo = createAirfoilWing(sections, { mirrorX: true, chordSegs: 8 });
  const rightCanard = new THREE.Mesh(rGeo, mat);
  rightCanard.position.set(xOffset, y, z);
  rightCanard.rotation.z = dihedral;
  const leftCanard = new THREE.Mesh(lGeo, mat);
  leftCanard.position.set(-xOffset, y, z);
  leftCanard.rotation.z = -dihedral;
  root.add(rightCanard, leftCanard);
  return { leftCanard, rightCanard };
}

export function createDummyCanards(root: THREE.Group, mat: THREE.Material): {
  leftCanard: THREE.Mesh;
  rightCanard: THREE.Mesh;
} {
  const geo = new THREE.BoxGeometry(0.01, 0.01, 0.01);
  const leftCanard = new THREE.Mesh(geo, mat);
  const rightCanard = new THREE.Mesh(geo, mat);
  leftCanard.visible = false;
  rightCanard.visible = false;
  root.add(leftCanard, rightCanard);
  return { leftCanard, rightCanard };
}

export function addPitotAndSensor(
  root: THREE.Group,
  mats: JetMaterialSet,
  noseTipZ: number,
  noseTipY: number,
  irstPos?: [number, number, number],
  probePos?: [number, number, number]
): void {
  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.026, 1.05, 6), mats.titaniumMat);
  pitot.rotation.x = Math.PI / 2;
  pitot.position.set(0, noseTipY, noseTipZ - 0.5);
  root.add(pitot);

  if (irstPos) {
    const irstBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.18, 8), mats.darkCarbonMat);
    irstBase.position.set(irstPos[0], irstPos[1] - 0.04, irstPos[2]);
    const irstBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.canopyMat);
    irstBall.position.set(irstPos[0], irstPos[1] + 0.05, irstPos[2]);
    root.add(irstBase, irstBall);
  }

  if (probePos) {
    const probe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 1.5, 8), mats.titaniumMat);
    probe.rotation.x = Math.PI / 2 + 0.12;
    probe.rotation.z = -0.14;
    probe.position.set(probePos[0], probePos[1], probePos[2]);
    root.add(probe);
  }
}

export function addVerticalFinWithRudder(
  root: THREE.Group,
  mats: JetMaterialSet,
  finSections: AirfoilSpanSection[],
  xOffset: number,
  yOffset: number,
  zOffset: number,
  cantZ: number,
  rudderSpec: { height: number; bottomY: number; chord: number; hingeZ: number; thickness?: number },
  tipTrim?: { y: number; z: number; len: number; height?: number; width?: number },
  symmetric = false
): THREE.Mesh[] {
  const finGeo = createVerticalTailAirfoil(finSections, 8);
  const rudderGeo = createVerticalTailAirfoil(
    [
      { span: 0, leadZ: 0, trailZ: rudderSpec.chord, thickness: rudderSpec.thickness ?? 0.11 },
      { span: rudderSpec.height, leadZ: 0.12, trailZ: rudderSpec.chord * 0.78, thickness: (rudderSpec.thickness ?? 0.11) * 0.72 },
    ],
    5
  );

  const rudders: THREE.Mesh[] = [];
  const xs = symmetric ? [-Math.abs(xOffset), Math.abs(xOffset)] : [xOffset];
  for (const sx of xs) {
    const finGroup = new THREE.Group();
    finGroup.position.set(sx, yOffset, zOffset);
    finGroup.rotation.z = symmetric ? (sx > 0 ? -Math.abs(cantZ) : Math.abs(cantZ)) : cantZ;

    const finMesh = new THREE.Mesh(finGeo, mats.bodyMat);
    finGroup.add(finMesh);

    if (tipTrim) {
      const topSec = finSections[finSections.length - 1];
      const flushW = Math.min(tipTrim.width ?? 0.1, topSec.thickness * 1.15);
      const flushH = Math.min(tipTrim.height ?? 0.14, 0.14);
      const tipCap = new THREE.Mesh(
        new THREE.BoxGeometry(flushW, flushH, tipTrim.len * 0.94),
        mats.trimMat
      );
      tipCap.position.set(0, Math.min(tipTrim.y, topSec.span - flushH * 0.55), tipTrim.z);
      finGroup.add(tipCap);
    }

    const rudder = new THREE.Mesh(rudderGeo, mats.accentMat);
    rudder.position.set(0, rudderSpec.bottomY, rudderSpec.hingeZ);
    finGroup.add(rudder);
    rudders.push(rudder);

    root.add(finGroup);
  }
  return rudders;
}

/**
 * 1. SUKHOI SU-30MKI FLANKER-H (Flagship)
 * Signature: Long graceful drooping ogive radome + pitot + starboard IRST, tandem two-seat raised spine & canopy,
 * sweeping forward canards, huge blended LERX + swept trapezoidal wings, twin widely-spaced underslung wedge intakes,
 * central rear radar stinger, tall twin vertical fins, twin 3D TVC turkey-feather nozzles.
 */
export function buildSculptedSu30MKI(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  // Separate crisp radar-transparent ogive nose radome (z: -11.4 -> -7.5)
  const radomeStations: FuselageStation[] = [
    { z: -11.4, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.26, profile: 'round' },
    { z: -10.5, rx: 0.26, ryTop: 0.24, ryBot: 0.23, yCenter: -0.21, profile: 'round' },
    { z: -9.3, rx: 0.52, ryTop: 0.48, ryBot: 0.45, yCenter: -0.12, profile: 'round' },
    { z: -7.6, rx: 0.78, ryTop: 0.68, ryBot: 0.58, yCenter: -0.02, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  // Continuous sculpted Flanker lifting-body fuselage with raised tandem spine & twin engine tunnels
  const bodyStations: FuselageStation[] = [
    { z: -7.65, rx: 0.78, ryTop: 0.68, ryBot: 0.58, yCenter: -0.02, profile: 'round' },
    { z: -6.0, rx: 1.05, ryTop: 0.92, ryBot: 0.64, yCenter: 0.04, profile: 'flat_belly', spineRidge: 0.22 },
    { z: -4.2, rx: 1.38, ryTop: 1.08, ryBot: 0.68, yCenter: 0.08, profile: 'flat_belly', spineRidge: 0.35 },
    { z: -2.0, rx: 1.95, ryTop: 1.18, ryBot: 0.72, yCenter: 0.06, profile: 'twin_tunnel', spineRidge: 0.42, tunnelDepth: 0.25 },
    { z: 0.6, rx: 2.28, ryTop: 1.02, ryBot: 0.76, yCenter: 0.02, profile: 'twin_tunnel', spineRidge: 0.32, tunnelDepth: 0.38 },
    { z: 3.4, rx: 2.25, ryTop: 0.88, ryBot: 0.74, yCenter: -0.02, profile: 'twin_tunnel', spineRidge: 0.18, tunnelDepth: 0.46 },
    { z: 5.8, rx: 2.02, ryTop: 0.76, ryBot: 0.68, yCenter: -0.06, profile: 'twin_tunnel', spineRidge: 0.08, tunnelDepth: 0.54 },
    { z: 6.75, rx: 1.82, ryTop: 0.64, ryBot: 0.62, yCenter: -0.08, profile: 'twin_tunnel', spineRidge: 0.0, tunnelDepth: 0.58 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 28), mats.bodyMat));

  // Signature central Flanker rear radar tailboom stinger between the twin nozzles
  const stingerStations: FuselageStation[] = [
    { z: 4.5, rx: 0.52, ryTop: 0.44, ryBot: 0.32, yCenter: 0.06, profile: 'round' },
    { z: 6.8, rx: 0.38, ryTop: 0.34, ryBot: 0.24, yCenter: 0.08, profile: 'round' },
    { z: 8.6, rx: 0.22, ryTop: 0.2, ryBot: 0.16, yCenter: 0.1, profile: 'round' },
    { z: 9.25, rx: 0.06, ryTop: 0.06, ryBot: 0.06, yCenter: 0.1, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(stingerStations, 14), mats.accentMat));

  addPitotAndSensor(root, mats, -11.4, -0.26, [0.22, 0.82, -6.9]);

  // Raised tandem two-seat Flanker canopy with windscreen arch & two pilots
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -4.6,
    y: 0.94,
    length: 4.4,
    width: 0.68,
    height: 0.66,
    tandem: true,
    frameless: false,
    isAI,
    isNight,
  });

  // Signature Su-30MKI sweeping forward canards (hinged at root Z = 0)
  const { leftCanard, rightCanard } = createHingedCanards(
    root,
    mats.accentMat,
    [
      { span: 0.0, leadZ: -0.68, trailZ: 0.62, thickness: 0.12 },
      { span: 2.15, leadZ: 0.55, trailZ: 1.05, thickness: 0.06 },
    ],
    1.55,
    0.22,
    -2.95,
    0.04
  );

  // Sweeping blended LERX + tapered supersonic Flanker main wings
  addSymmetricWings(
    root,
    [
      { span: 1.05, leadZ: -5.4, trailZ: 3.6, thickness: 0.34, yOffset: 0.04 },
      { span: 1.95, leadZ: -3.2, trailZ: 3.7, thickness: 0.3, yOffset: 0.02 },
      { span: 2.6, leadZ: -1.6, trailZ: 3.65, thickness: 0.26, yOffset: 0.0 },
      { span: 7.45, leadZ: 2.15, trailZ: 3.35, thickness: 0.1, yOffset: -0.14 },
    ],
    mats.bodyMat,
    0.04,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    2.65,
    6.15,
    0.66,
    0.1,
    -0.02,
    3.52
  );

  // All-moving horizontal stabilators
  addSymmetricWings(
    root,
    [
      { span: 1.65, leadZ: 4.45, trailZ: 6.6, thickness: 0.16, yOffset: -0.05 },
      { span: 4.75, leadZ: 6.1, trailZ: 7.15, thickness: 0.07, yOffset: -0.12 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  // Twin widely-spaced underslung wedge intakes
  buildSculptedIntakes(root, mats, {
    style: 'wedge_underslung',
    x: 1.28,
    y: -0.62,
    frontZ: -3.85,
    length: 5.6,
    width: 1.08,
    height: 0.82,
  });

  // Twin tall upright Flanker vertical stabilizers with angled top caps & ventral strakes
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.25, thickness: 0.18 },
      { span: 2.95, leadZ: 2.25, trailZ: 3.45, thickness: 0.09 },
      { span: 3.25, leadZ: 2.45, trailZ: 3.55, thickness: 0.07 },
    ],
    1.78,
    0.34,
    2.9,
    0.04,
    { height: 2.35, bottomY: 0.25, chord: 0.52, hingeZ: 3.32 },
    { y: 3.12, z: 3.05, len: 1.15, height: 0.22 },
    true
  );

  // Ventral twin stability strakes
  [-1.68, 1.68].forEach((vx) => {
    const vStrake = new THREE.Mesh(
      createVerticalTailAirfoil(
        [
          { span: 0.0, leadZ: 4.1, trailZ: 6.2, thickness: 0.08 },
          { span: 0.55, leadZ: 4.7, trailZ: 6.0, thickness: 0.05 },
        ],
        4
      ),
      mats.accentMat
    );
    vStrake.rotation.z = Math.PI + (vx > 0 ? 0.22 : -0.22);
    vStrake.position.set(vx, -0.58, 0);
    root.add(vStrake);
  });

  // Underwing R-77 / R-73 missiles & wingtip Sorbtsiya EW pods
  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticUnderwingMissile(root, mats, side * 3.35, -0.02, 1.45, 2.85, 0.088);
      addRealisticUnderwingMissile(root, mats, side * 5.2, -0.06, 2.2, 2.4, 0.078);
      addRealisticWingtipRail(root, mats, side * 7.45, -0.1, 2.75, 'ew_pod');
    });
  }

  // Twin widely-spaced 3D TVC turkey-feather nozzles + volumetric Mach-diamond plumes
  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 1.28,
    y: -0.16,
    z: 6.75,
    outerRadius: 0.68,
    plumeLength: 5.8,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -5.6, 1.5, 2.4, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [7.55, -0.1, 2.75],
    muzzlePos: [1.35, 0.18, -5.9],
    afterburnerLightPos: [0, -0.15, 8.5],
  };
}

/**
 * 2. SUKHOI SU-57 FELON
 * Signature: Wide ultra-flat chined stealth pancake lifting-body, articulated forward LEVCONs,
 * clipped stealth trapezoidal delta wings, widely spaced underslung stealth intakes & serrated 3D TVC nozzles,
 * small sharply outward-canted all-moving V-tails, central flat rear radar stinger.
 */
export function buildSculptedSu57(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  // Sharp chined stealth nose radome
  const radomeStations: FuselageStation[] = [
    { z: -10.8, rx: 0.03, ryTop: 0.02, ryBot: 0.02, yCenter: -0.06, profile: 'chine' },
    { z: -9.4, rx: 0.56, ryTop: 0.34, ryBot: 0.24, yCenter: -0.04, profile: 'chine' },
    { z: -7.5, rx: 1.08, ryTop: 0.56, ryBot: 0.38, yCenter: 0.0, profile: 'chine' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  // Wide flat chined stealth lifting-body fuselage
  const bodyStations: FuselageStation[] = [
    { z: -7.55, rx: 1.08, ryTop: 0.56, ryBot: 0.38, yCenter: 0.0, profile: 'chine' },
    { z: -5.4, rx: 1.62, ryTop: 0.72, ryBot: 0.44, yCenter: 0.04, profile: 'chine' },
    { z: -2.6, rx: 2.32, ryTop: 0.76, ryBot: 0.48, yCenter: 0.04, profile: 'chine' },
    { z: 0.8, rx: 2.48, ryTop: 0.72, ryBot: 0.52, yCenter: 0.02, profile: 'twin_tunnel', spineRidge: 0.14, tunnelDepth: 0.44 },
    { z: 4.2, rx: 2.38, ryTop: 0.64, ryBot: 0.5, yCenter: -0.02, profile: 'twin_tunnel', spineRidge: 0.08, tunnelDepth: 0.55 },
    { z: 6.4, rx: 2.1, ryTop: 0.54, ryBot: 0.48, yCenter: -0.06, profile: 'twin_tunnel', spineRidge: 0.0, tunnelDepth: 0.62 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 28), mats.bodyMat));

  // Flat diamond stealth rear radar stinger
  const stingerStations: FuselageStation[] = [
    { z: 4.4, rx: 0.55, ryTop: 0.34, ryBot: 0.2, yCenter: 0.04, profile: 'chine' },
    { z: 7.4, rx: 0.32, ryTop: 0.22, ryBot: 0.14, yCenter: 0.04, profile: 'chine' },
    { z: 8.8, rx: 0.04, ryTop: 0.04, ryBot: 0.04, yCenter: 0.04, profile: 'chine' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(stingerStations, 12), mats.accentMat));

  // Single-seat frameless stealth canopy + IRST ball
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -4.4,
    y: 0.66,
    length: 3.9,
    width: 0.66,
    height: 0.56,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Signature Su-57 articulated LEVCONs (Leading-Edge Vortex Controllers)
  const { leftCanard, rightCanard } = createHingedCanards(
    root,
    mats.accentMat,
    [
      { span: 0.0, leadZ: -1.15, trailZ: 1.0, thickness: 0.13 },
      { span: 1.38, leadZ: 0.2, trailZ: 1.12, thickness: 0.07 },
    ],
    1.62,
    0.1,
    -3.7,
    0.05
  );

  // Broad stealth trapezoidal delta wings
  addSymmetricWings(
    root,
    [
      { span: 1.65, leadZ: -2.4, trailZ: 3.65, thickness: 0.26, yOffset: 0.04 },
      { span: 3.4, leadZ: -0.6, trailZ: 3.85, thickness: 0.2, yOffset: 0.02 },
      { span: 7.55, leadZ: 1.95, trailZ: 3.25, thickness: 0.09, yOffset: -0.05 },
    ],
    mats.bodyMat,
    0.04,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    2.7,
    6.2,
    0.64,
    0.09,
    0.0,
    3.58
  );

  // Stealth all-moving horizontal tailplanes
  addSymmetricWings(
    root,
    [
      { span: 1.85, leadZ: 4.15, trailZ: 6.45, thickness: 0.13, yOffset: -0.02 },
      { span: 4.75, leadZ: 5.75, trailZ: 6.65, thickness: 0.06, yOffset: -0.04 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  // Widely-spaced underslung stealth intakes
  buildSculptedIntakes(root, mats, {
    style: 'wedge_underslung',
    x: 1.42,
    y: -0.44,
    frontZ: -3.95,
    length: 5.5,
    width: 1.12,
    height: 0.7,
  });

  // Iconic small sharply outward-canted Su-57 twin V-tails
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 2.55, thickness: 0.14 },
      { span: 2.45, leadZ: 1.35, trailZ: 2.25, thickness: 0.07 },
    ],
    1.78,
    0.26,
    3.45,
    0.46,
    { height: 1.95, bottomY: 0.2, chord: 0.44, hingeZ: 2.15 },
    { y: 2.34, z: 1.8, len: 0.85, height: 0.18 },
    true
  );

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'stealth_serrated',
    spreadX: 1.42,
    y: -0.12,
    z: 6.45,
    outerRadius: 0.65,
    plumeLength: 5.4,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -5.2, 1.55, 2.35, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [7.6, -0.02, 2.6],
    muzzlePos: [1.55, 0.18, -4.8],
    afterburnerLightPos: [0, -0.08, 8.2],
  };
}

/**
 * 3. F-35 LIGHTNING II
 * Signature: Muscular compact chined stealth fuselage, raised avionics/lift-fan spine,
 * chin sapphire EOTS prism, side DSI compression-bump intakes, clipped stealth trapezoidal wings,
 * outward-canted twin V-tails, single massive serrated Pratt & Whitney F135 exhaust nozzle.
 */
export function buildSculptedF35(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  // Sharp diamond-chined stealth radome
  const radomeStations: FuselageStation[] = [
    { z: -9.5, rx: 0.03, ryTop: 0.02, ryBot: 0.02, yCenter: -0.02, profile: 'chine' },
    { z: -8.2, rx: 0.58, ryTop: 0.42, ryBot: 0.34, yCenter: 0.0, profile: 'chine' },
    { z: -6.5, rx: 1.05, ryTop: 0.68, ryBot: 0.52, yCenter: 0.04, profile: 'chine' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  // Muscular compact chined stealth body tapering cleanly to single massive F135 tail shroud
  const bodyStations: FuselageStation[] = [
    { z: -6.55, rx: 1.05, ryTop: 0.68, ryBot: 0.52, yCenter: 0.04, profile: 'chine' },
    { z: -4.2, rx: 1.48, ryTop: 0.94, ryBot: 0.62, yCenter: 0.06, profile: 'chine' },
    { z: -1.4, rx: 1.85, ryTop: 1.06, ryBot: 0.66, yCenter: 0.06, profile: 'chine' },
    { z: 1.6, rx: 1.72, ryTop: 0.96, ryBot: 0.62, yCenter: 0.04, profile: 'chine' },
    { z: 4.2, rx: 1.32, ryTop: 0.84, ryBot: 0.58, yCenter: 0.0, profile: 'round' },
    { z: 5.5, rx: 1.02, ryTop: 0.82, ryBot: 0.74, yCenter: -0.04, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 26), mats.bodyMat));

  // Signature sapphire EOTS faceted chin electro-optical targeting pod
  const eots = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mats.canopyMat);
  eots.scale.set(0.9, 0.7, 1.45);
  eots.position.set(0, -0.52, -6.1);
  root.add(eots);

  // Forward-hinged golden-tinted stealth canopy
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.55,
    y: 0.88,
    length: 3.45,
    width: 0.68,
    height: 0.6,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Side DSI (Diverterless Supersonic Inlet) intakes with sculpted compression bumps
  buildSculptedIntakes(root, mats, {
    style: 'dsi_bump',
    x: 1.38,
    y: 0.04,
    frontZ: -3.85,
    length: 4.9,
    width: 0.82,
    height: 0.76,
  });

  // Clipped trapezoidal stealth main wings
  addSymmetricWings(
    root,
    [
      { span: 1.25, leadZ: -1.8, trailZ: 2.95, thickness: 0.28, yOffset: 0.06 },
      { span: 3.4, leadZ: -0.4, trailZ: 2.85, thickness: 0.2, yOffset: 0.04 },
      { span: 6.45, leadZ: 0.95, trailZ: 2.25, thickness: 0.09, yOffset: 0.0 },
    ],
    mats.bodyMat,
    0.04,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    1.85,
    5.2,
    0.64,
    0.09,
    0.02,
    2.62
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  // Trapezoidal stealth horizontal stabilizers
  addSymmetricWings(
    root,
    [
      { span: 1.1, leadZ: 3.4, trailZ: 5.55, thickness: 0.14, yOffset: -0.02 },
      { span: 3.85, leadZ: 4.75, trailZ: 5.5, thickness: 0.06, yOffset: -0.02 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  // Twin canted stealth vertical tails
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 2.45, thickness: 0.15 },
      { span: 2.75, leadZ: 1.25, trailZ: 2.2, thickness: 0.07 },
    ],
    1.08,
    0.45,
    2.85,
    0.38,
    { height: 2.15, bottomY: 0.22, chord: 0.44, hingeZ: 2.15 },
    { y: 2.65, z: 1.72, len: 0.88, height: 0.2 },
    true
  );

  // Single massive serrated F135 exhaust nozzle
  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'stealth_serrated',
    spreadX: 0,
    y: -0.04,
    z: 5.55,
    outerRadius: 0.96,
    plumeLength: 5.5,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.4, 1.35, 2.05, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [6.5, 0.04, 1.6],
    muzzlePos: [-1.35, 0.35, -3.5],
    afterburnerLightPos: [0, 0, 7.6],
  };
}

/**
 * 4. F-22 RAPTOR
 * Signature: Razor-chined stealth nose & fuselage, swept parallelogram caret intakes,
 * frameless gold-amber teardrop bubble canopy, iconic clipped-diamond wings (swept LE + forward-swept TE!),
 * sharply canted twin vertical tails, unmistakable twin 2D rectangular thrust-vectoring wedge nozzles!
 */
export function buildSculptedF22(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  // Sharp chined diamond stealth radome
  const radomeStations: FuselageStation[] = [
    { z: -10.65, rx: 0.03, ryTop: 0.02, ryBot: 0.02, yCenter: -0.04, profile: 'chine' },
    { z: -9.2, rx: 0.56, ryTop: 0.36, ryBot: 0.24, yCenter: -0.02, profile: 'chine' },
    { z: -7.2, rx: 1.06, ryTop: 0.62, ryBot: 0.4, yCenter: 0.02, profile: 'chine' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  // Sleek chined stealth lifting-body hull tapering to flat twin-engine 2D nozzle deck
  const bodyStations: FuselageStation[] = [
    { z: -7.25, rx: 1.06, ryTop: 0.62, ryBot: 0.4, yCenter: 0.02, profile: 'chine' },
    { z: -4.8, rx: 1.56, ryTop: 0.84, ryBot: 0.48, yCenter: 0.04, profile: 'chine' },
    { z: -1.8, rx: 2.02, ryTop: 0.88, ryBot: 0.54, yCenter: 0.04, profile: 'chine' },
    { z: 1.8, rx: 1.98, ryTop: 0.82, ryBot: 0.52, yCenter: 0.02, profile: 'chine' },
    { z: 4.5, rx: 1.72, ryTop: 0.66, ryBot: 0.46, yCenter: -0.02, profile: 'box_shoulder' },
    { z: 6.0, rx: 1.54, ryTop: 0.52, ryBot: 0.42, yCenter: -0.04, profile: 'box_shoulder' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 28), mats.bodyMat));

  // Iconic frameless gold-tinted teardrop canopy
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.95,
    y: 0.78,
    length: 3.95,
    width: 0.68,
    height: 0.62,
    tandem: false,
    frameless: true,
    isAI,
    isNight,
  });

  // Swept parallelogram caret stealth side intakes
  buildSculptedIntakes(root, mats, {
    style: 'caret_stealth',
    x: 1.56,
    y: -0.04,
    frontZ: -4.3,
    length: 5.4,
    width: 0.9,
    height: 0.78,
    cantZ: -0.22,
  });

  // Iconic F-22 clipped-diamond main wings (42-deg aft LE sweep, -17-deg forward TE sweep!)
  addSymmetricWings(
    root,
    [
      { span: 1.38, leadZ: -2.05, trailZ: 3.45, thickness: 0.28, yOffset: 0.06 },
      { span: 3.6, leadZ: -0.45, trailZ: 3.05, thickness: 0.19, yOffset: 0.03 },
      { span: 7.25, leadZ: 1.3, trailZ: 2.35, thickness: 0.08, yOffset: -0.04 },
    ],
    mats.bodyMat,
    0.04,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    2.1,
    5.6,
    0.6,
    0.09,
    0.02,
    2.82
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  // Diamond all-moving horizontal stabilators
  addSymmetricWings(
    root,
    [
      { span: 1.48, leadZ: 3.65, trailZ: 6.15, thickness: 0.14, yOffset: -0.02 },
      { span: 4.5, leadZ: 5.15, trailZ: 5.85, thickness: 0.06, yOffset: -0.02 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  // Large outward-canted Raptor twin vertical tails
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 2.85, thickness: 0.15 },
      { span: 3.05, leadZ: 1.45, trailZ: 2.55, thickness: 0.07 },
    ],
    1.32,
    0.38,
    3.05,
    0.46,
    { height: 2.3, bottomY: 0.22, chord: 0.48, hingeZ: 2.48 },
    { y: 2.94, z: 2.0, len: 1.0, height: 0.22 },
    true
  );

  // Iconic twin 2D Rectangular Thrust-Vectoring Wedge Nozzles!
  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'f22_2d_tvc',
    spreadX: 0.84,
    y: -0.04,
    z: 6.05,
    outerRadius: 0.58,
    plumeLength: 5.4,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.85, 1.45, 2.15, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [7.3, 0.0, 1.85],
    muzzlePos: [1.55, 0.24, -4.1],
    afterburnerLightPos: [0, -0.04, 7.9],
  };
}

/**
 * 5. CHENGDU J-20 MIGHTY DRAGON
 * Signature: Long slender razor-chined stealth fuselage, prominent dihedral stealth forward canards,
 * side DSI compression-bump intakes, aft-mounted cropped stealth delta wings, compact all-moving canted twin tails,
 * deep canted ventral stability fins, closely-spaced twin serrated stealth nozzles.
 */
export function buildSculptedJ20(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  // Elongated razor-chined stealth radome
  const radomeStations: FuselageStation[] = [
    { z: -11.65, rx: 0.03, ryTop: 0.02, ryBot: 0.02, yCenter: -0.04, profile: 'chine' },
    { z: -9.8, rx: 0.56, ryTop: 0.36, ryBot: 0.26, yCenter: -0.02, profile: 'chine' },
    { z: -7.5, rx: 1.02, ryTop: 0.6, ryBot: 0.42, yCenter: 0.02, profile: 'chine' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  // Long slender chined fuselage
  const bodyStations: FuselageStation[] = [
    { z: -7.55, rx: 1.02, ryTop: 0.6, ryBot: 0.42, yCenter: 0.02, profile: 'chine' },
    { z: -4.8, rx: 1.32, ryTop: 0.78, ryBot: 0.5, yCenter: 0.04, profile: 'chine' },
    { z: -1.4, rx: 1.54, ryTop: 0.84, ryBot: 0.54, yCenter: 0.04, profile: 'chine' },
    { z: 2.2, rx: 1.56, ryTop: 0.8, ryBot: 0.52, yCenter: 0.02, profile: 'chine' },
    { z: 5.4, rx: 1.38, ryTop: 0.68, ryBot: 0.48, yCenter: -0.02, profile: 'twin_tunnel', tunnelDepth: 0.22 },
    { z: 6.75, rx: 1.24, ryTop: 0.58, ryBot: 0.46, yCenter: -0.06, profile: 'twin_tunnel', tunnelDepth: 0.28 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 26), mats.bodyMat));

  // Frameless stealth canopy + EOTS chin sensor
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -4.75,
    y: 0.74,
    length: 3.9,
    width: 0.64,
    height: 0.58,
    tandem: false,
    frameless: true,
    isAI,
    isNight,
  });

  const eots = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mats.canopyMat);
  eots.position.set(0, -0.45, -7.2);
  root.add(eots);

  // Side DSI bump intakes
  buildSculptedIntakes(root, mats, {
    style: 'dsi_bump',
    x: 1.34,
    y: -0.02,
    frontZ: -4.35,
    length: 4.9,
    width: 0.72,
    height: 0.72,
  });

  // Prominent high-dihedral stealth forward canards (unmistakable J-20 signature)
  const { leftCanard, rightCanard } = createHingedCanards(
    root,
    mats.accentMat,
    [
      { span: 0.0, leadZ: -0.82, trailZ: 0.92, thickness: 0.13 },
      { span: 2.38, leadZ: 0.25, trailZ: 0.95, thickness: 0.06 },
    ],
    1.22,
    0.22,
    -3.75,
    0.15
  );

  // Aft-mounted cropped stealth delta main wings + LERX strakes
  addSymmetricWings(
    root,
    [
      { span: 1.18, leadZ: -1.4, trailZ: 4.95, thickness: 0.26, yOffset: 0.04 },
      { span: 2.8, leadZ: 0.2, trailZ: 4.95, thickness: 0.18, yOffset: 0.02 },
      { span: 6.75, leadZ: 3.05, trailZ: 4.25, thickness: 0.08, yOffset: -0.02 },
    ],
    mats.bodyMat,
    0.04,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    1.85,
    5.4,
    0.6,
    0.09,
    0.02,
    4.65
  );

  // Compact outward-canted all-moving twin tails + signature deep canted ventral fins
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 2.3, thickness: 0.13 },
      { span: 2.45, leadZ: 1.05, trailZ: 1.95, thickness: 0.06 },
    ],
    1.26,
    0.34,
    4.1,
    0.48,
    { height: 1.88, bottomY: 0.2, chord: 0.42, hingeZ: 1.92 },
    { y: 2.34, z: 1.5, len: 0.82, height: 0.18 },
    true
  );

  [-1.18, 1.18].forEach((vx) => {
    const vFin = new THREE.Mesh(
      createVerticalTailAirfoil(
        [
          { span: 0.0, leadZ: 4.1, trailZ: 6.55, thickness: 0.11 },
          { span: 0.92, leadZ: 4.75, trailZ: 6.1, thickness: 0.05 },
        ],
        5
      ),
      mats.accentMat
    );
    vFin.rotation.z = Math.PI + (vx > 0 ? 0.36 : -0.36);
    vFin.position.set(vx, -0.45, 0);
    root.add(vFin);
  });

  // Closely spaced twin serrated stealth nozzles
  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'stealth_serrated',
    spreadX: 0.66,
    y: -0.06,
    z: 6.75,
    outerRadius: 0.58,
    plumeLength: 5.2,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -5.35, 1.85, 2.0, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [6.8, 0.02, 3.65],
    muzzlePos: [1.28, 0.2, -4.6],
    afterburnerLightPos: [0, -0.04, 8.4],
  };
}

/**
 * 6. A-10 THUNDERBOLT II (WARTHOG)
 * Signature: Rugged armored fuselage, unmistakable 7-barrel GAU-8/A Avenger rotary cannon offset under port nose,
 * wide straight high-aspect thick cambered wings with drooped tips & main gear pods, twin high rear-mounted TF34
 * turbofan nacelles with visible spinning-look fan blades, wide H-tail with twin upright vertical fins, heavy ordnance.
 */
export function buildSculptedA10(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  // Rugged tapered armored nose radome (blunt gunship profile)
  const noseStations: FuselageStation[] = [
    { z: -7.95, rx: 0.14, ryTop: 0.14, ryBot: 0.12, yCenter: -0.1, profile: 'round' },
    { z: -7.1, rx: 0.56, ryTop: 0.52, ryBot: 0.44, yCenter: -0.06, profile: 'round' },
    { z: -5.6, rx: 0.84, ryTop: 0.78, ryBot: 0.66, yCenter: -0.02, profile: 'flat_belly' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(noseStations, isAI ? 14 : 22), mats.radomeMat));

  // Long cylindrical/armored Warthog fuselage tapering smoothly into tailcone
  const bodyStations: FuselageStation[] = [
    { z: -5.65, rx: 0.84, ryTop: 0.78, ryBot: 0.66, yCenter: -0.02, profile: 'flat_belly' },
    { z: -3.0, rx: 0.96, ryTop: 0.9, ryBot: 0.76, yCenter: -0.02, profile: 'flat_belly' },
    { z: 0.5, rx: 0.98, ryTop: 0.9, ryBot: 0.78, yCenter: -0.04, profile: 'round' },
    { z: 3.8, rx: 0.84, ryTop: 0.78, ryBot: 0.66, yCenter: -0.02, profile: 'round' },
    { z: 6.4, rx: 0.58, ryTop: 0.56, ryBot: 0.46, yCenter: 0.04, profile: 'round' },
    { z: 7.45, rx: 0.22, ryTop: 0.24, ryBot: 0.2, yCenter: 0.08, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 16 : 24), mats.bodyMat));

  // Unmistakable GAU-8/A Avenger 30mm 7-barrel rotary cannon protruding slightly port of centerline!
  const gunGroup = new THREE.Group();
  gunGroup.position.set(-0.14, -0.44, -7.85);
  const gunShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 1.35, 12), mats.darkCarbonMat);
  gunShroud.rotation.x = Math.PI / 2;
  gunShroud.position.z = 0.4;
  gunGroup.add(gunShroud);
  // 7 individual rotary barrels (1 center + 6 ring)
  const barrelGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.15, 6);
  barrelGeo.rotateX(Math.PI / 2);
  gunGroup.add(new THREE.Mesh(barrelGeo, mats.titaniumMat));
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const brl = new THREE.Mesh(barrelGeo, mats.titaniumMat);
    brl.position.set(Math.cos(a) * 0.095, Math.sin(a) * 0.095, -0.08);
    gunGroup.add(brl);
  }
  root.add(gunGroup);

  // Armored framed bubble canopy + cockpit
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.95,
    y: 0.82,
    length: 3.35,
    width: 0.64,
    height: 0.64,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Wide straight thick high-aspect cambered Warthog wings with dihedral & signature downturned drooped wingtips!
  addSymmetricWings(
    root,
    [
      { span: 0.88, leadZ: -1.65, trailZ: 1.45, thickness: 0.42, yOffset: -0.28, camber: 0.16 },
      { span: 3.1, leadZ: -1.62, trailZ: 1.4, thickness: 0.36, yOffset: -0.24, camber: 0.15 },
      { span: 7.95, leadZ: -1.32, trailZ: 1.05, thickness: 0.22, yOffset: 0.22, camber: 0.12 },
      { span: 8.65, leadZ: -1.18, trailZ: 0.92, thickness: 0.12, yOffset: -0.18, camber: 0.06 },
    ],
    mats.bodyMat,
    0,
    0,
    isAI ? 8 : 12
  );

  // Signature underwing forward-projecting main landing gear fairing pods + heavy ordnance pylons
  [-1, 1].forEach((side) => {
    const gearPod = new THREE.Mesh(
      createLoftedFuselage(
        [
          { z: -2.45, rx: 0.04, ryTop: 0.04, ryBot: 0.04 },
          { z: -1.7, rx: 0.34, ryTop: 0.3, ryBot: 0.32 },
          { z: 0.6, rx: 0.34, ryTop: 0.28, ryBot: 0.28 },
          { z: 1.55, rx: 0.06, ryTop: 0.06, ryBot: 0.06 },
        ],
        12
      ),
      mats.accentMat
    );
    gearPod.position.set(side * 2.85, -0.5, 0);
    root.add(gearPod);

    if (!isAI) {
      addRealisticUnderwingMissile(root, mats, side * 4.35, -0.12, -0.25, 2.55, 0.11);
      addRealisticUnderwingMissile(root, mats, side * 5.95, 0.02, -0.2, 2.35, 0.09);
    }
  });

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    3.4,
    7.5,
    0.52,
    0.11,
    -0.02,
    1.18
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  // Wide straight horizontal stabilizer (H-tail crossbar)
  addSymmetricWings(
    root,
    [
      { span: 0.45, leadZ: 5.35, trailZ: 7.05, thickness: 0.16, yOffset: 0.22 },
      { span: 3.35, leadZ: 5.42, trailZ: 6.95, thickness: 0.13, yOffset: 0.22 },
    ],
    mats.bodyMat,
    0,
    0,
    6
  );

  // Iconic twin upright H-tail vertical stabilizers mounted at tips of horizontal stabilizer!
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.15, trailZ: 1.65, thickness: 0.14 },
      { span: 0.75, leadZ: 0.0, trailZ: 1.75, thickness: 0.16 },
      { span: 2.55, leadZ: 0.28, trailZ: 1.72, thickness: 0.1 },
    ],
    3.32,
    -0.42,
    5.32,
    0,
    { height: 2.05, bottomY: 0.25, chord: 0.44, hingeZ: 1.68 },
    { y: 2.5, z: 1.0, len: 1.4, height: 0.16 },
    true
  );

  // Iconic Twin High Rear-Mounted GE TF34 High-Bypass Turbofan Engine Pods!
  const nozzles: THREE.Group[] = [];
  const burners: THREE.Group[] = [];
  const fanMat = new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.3, metalness: 0.88 });
  const darkFanBg = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.9, metalness: 0.2 });

  [-1.55, 1.55].forEach((ex) => {
    // Structural aerodynamic pylon joining turbofan pod to upper aft fuselage
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 1.85), mats.accentMat);
    pylon.position.set(ex * 0.62, 0.78, 3.1);
    pylon.rotation.z = ex > 0 ? 0.24 : -0.24;
    root.add(pylon);

    // Lofted sculpted turbofan nacelle cowling
    const podStations: FuselageStation[] = [
      { z: 1.35, rx: 0.64, ryTop: 0.64, ryBot: 0.64 },
      { z: 1.9, rx: 0.78, ryTop: 0.78, ryBot: 0.78 },
      { z: 4.1, rx: 0.76, ryTop: 0.76, ryBot: 0.76 },
      { z: 5.15, rx: 0.56, ryTop: 0.56, ryBot: 0.56 },
    ];
    const nacelle = new THREE.Mesh(createLoftedFuselage(podStations, 18), mats.bodyMat);
    nacelle.position.set(ex, 1.05, 0);
    root.add(nacelle);

    // Metallic intake lip ring + recessed dark fan face + spinner cone + radial blades
    const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.06, 8, 18), mats.titaniumMat);
    intakeRing.position.set(ex, 1.05, 1.38);
    root.add(intakeRing);

    const fanDisc = new THREE.Mesh(new THREE.CircleGeometry(0.6, 16), darkFanBg);
    fanDisc.rotation.y = Math.PI;
    fanDisc.position.set(ex, 1.05, 1.52);
    root.add(fanDisc);

    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 10), fanMat);
    spinner.rotation.x = -Math.PI / 2;
    spinner.position.set(ex, 1.05, 1.42);
    root.add(spinner);

    // Exhaust nozzle + subtle non-afterburning jet heat exhaust
    const nozzleGroup = new THREE.Group();
    nozzleGroup.position.set(ex, 1.05, 5.1);
    const coreExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.82, 14), mats.titaniumMat);
    coreExhaust.rotation.x = Math.PI / 2;
    coreExhaust.position.z = 0.28;
    nozzleGroup.add(coreExhaust);

    const abRes = buildEngineNozzles(new THREE.Group(), mats, {
      style: 'feathered',
      spreadX: 0,
      y: 0,
      z: 0,
      outerRadius: 0.36,
      plumeLength: 2.1,
      afterburnerColor: ctx.afterburnerColor,
      afterburnerCore: ctx.afterburnerCore,
      hasAfterburner: false,
      isAI,
    });
    const plume = abRes.burners[0];
    plume.position.z = 0.65;
    nozzleGroup.add(plume);

    root.add(nozzleGroup);
    nozzles.push(nozzleGroup);
    burners.push(plume);
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -5.2, 0.1, 2.85, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [8.65, -0.18, -0.1],
    muzzlePos: [-0.14, -0.44, -8.5],
    afterburnerLightPos: [0, 1.05, 6.2],
  };
}

/**
 * 7. MiG-35 FULCRUM-F (and AI MiG-29 Fulcrum)
 * Signature: Compact muscular twin-engine lifting-body Fulcrum with broad sweeping curved LERX,
 * starboard IRST ball, twin underslung wedge intakes, slightly outward-canted twin vertical fins,
 * twin closely-spaced RD-33MK turkey-feather nozzles.
 */
export function buildSculptedMiG35(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -9.8, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.14, profile: 'round' },
    { z: -8.6, rx: 0.34, ryTop: 0.32, ryBot: 0.28, yCenter: -0.08, profile: 'round' },
    { z: -7.1, rx: 0.66, ryTop: 0.58, ryBot: 0.48, yCenter: -0.02, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 22), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -7.15, rx: 0.66, ryTop: 0.58, ryBot: 0.48, yCenter: -0.02, profile: 'round' },
    { z: -5.2, rx: 0.96, ryTop: 0.84, ryBot: 0.56, yCenter: 0.04, profile: 'flat_belly', spineRidge: 0.28 },
    { z: -2.6, rx: 1.54, ryTop: 0.96, ryBot: 0.62, yCenter: 0.04, profile: 'twin_tunnel', spineRidge: 0.35, tunnelDepth: 0.22 },
    { z: 0.8, rx: 1.84, ryTop: 0.86, ryBot: 0.64, yCenter: 0.02, profile: 'twin_tunnel', spineRidge: 0.24, tunnelDepth: 0.36 },
    { z: 3.8, rx: 1.72, ryTop: 0.72, ryBot: 0.6, yCenter: -0.04, profile: 'twin_tunnel', spineRidge: 0.1, tunnelDepth: 0.44 },
    { z: 5.95, rx: 1.48, ryTop: 0.58, ryBot: 0.54, yCenter: -0.08, profile: 'twin_tunnel', spineRidge: 0.0, tunnelDepth: 0.5 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 26), mats.bodyMat));

  addPitotAndSensor(root, mats, -9.8, -0.14, [0.18, 0.74, -5.85]);

  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -4.15,
    y: 0.8,
    length: 3.65,
    width: 0.62,
    height: 0.58,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Broad sweeping Fulcrum LERX + swept trapezoidal wings
  addSymmetricWings(
    root,
    [
      { span: 0.85, leadZ: -4.8, trailZ: 3.45, thickness: 0.3, yOffset: 0.04 },
      { span: 1.72, leadZ: -2.5, trailZ: 3.5, thickness: 0.25, yOffset: 0.02 },
      { span: 6.2, leadZ: 1.75, trailZ: 3.05, thickness: 0.09, yOffset: -0.08 },
    ],
    mats.bodyMat,
    0.04,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    2.1,
    5.2,
    0.58,
    0.09,
    0.0,
    3.3
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  // Horizontal stabilators
  addSymmetricWings(
    root,
    [
      { span: 1.25, leadZ: 4.05, trailZ: 6.0, thickness: 0.14, yOffset: -0.04 },
      { span: 3.95, leadZ: 5.35, trailZ: 6.2, thickness: 0.06, yOffset: -0.08 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  // Underslung Fulcrum wedge intakes
  buildSculptedIntakes(root, mats, {
    style: 'wedge_underslung',
    x: 0.94,
    y: -0.54,
    frontZ: -3.55,
    length: 4.8,
    width: 0.92,
    height: 0.7,
  });

  // Slightly outward-canted twin Fulcrum vertical fins
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 2.8, thickness: 0.15 },
      { span: 2.55, leadZ: 1.85, trailZ: 2.95, thickness: 0.07 },
    ],
    1.52,
    0.34,
    2.65,
    0.14,
    { height: 1.98, bottomY: 0.2, chord: 0.44, hingeZ: 2.82 },
    { y: 2.45, z: 2.4, len: 1.05, height: 0.18 },
    true
  );

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticUnderwingMissile(root, mats, side * 3.15, -0.02, 1.35, 2.55, 0.082);
      addRealisticUnderwingMissile(root, mats, side * 4.75, -0.04, 2.0, 2.2, 0.074);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0.92,
    y: -0.1,
    z: 6.0,
    outerRadius: 0.6,
    plumeLength: 5.2,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.65, 1.25, 2.08, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [6.25, -0.04, 2.4],
    muzzlePos: [-0.95, 0.12, -5.8],
    afterburnerLightPos: [0, -0.1, 7.2],
  };
}

/**
 * 8. DASSAULT RAFALE
 * Signature: Sleek sculpted French semi-blended fuselage, fixed starboard refueling probe,
 * frameless bubble canopy, high-mounted close-coupled all-moving canards, semi-conformal kidney cheek intakes,
 * compound-delta main wings with wingtip MICA rails, tall single swept vertical fin with top SPECTRA pod,
 * twin closely-spaced Snecma M88 nozzles.
 */
export function buildSculptedRafale(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -8.6, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.08, profile: 'round' },
    { z: -7.4, rx: 0.36, ryTop: 0.34, ryBot: 0.3, yCenter: -0.05, profile: 'round' },
    { z: -5.8, rx: 0.68, ryTop: 0.58, ryBot: 0.48, yCenter: -0.01, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 22), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -5.85, rx: 0.68, ryTop: 0.58, ryBot: 0.48, yCenter: -0.01, profile: 'round' },
    { z: -3.6, rx: 0.94, ryTop: 0.78, ryBot: 0.56, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.24 },
    { z: -0.6, rx: 1.28, ryTop: 0.84, ryBot: 0.58, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.26 },
    { z: 2.6, rx: 1.32, ryTop: 0.76, ryBot: 0.56, yCenter: 0.0, profile: 'twin_tunnel', spineRidge: 0.16, tunnelDepth: 0.18 },
    { z: 5.4, rx: 1.12, ryTop: 0.58, ryBot: 0.5, yCenter: -0.04, profile: 'twin_tunnel', spineRidge: 0.0, tunnelDepth: 0.26 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 26), mats.bodyMat));

  // Fixed starboard refueling probe (unmistakable Rafale hallmark)
  addPitotAndSensor(root, mats, -8.6, -0.08, undefined, [0.54, 0.46, -5.65]);

  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.6,
    y: 0.72,
    length: 3.65,
    width: 0.6,
    height: 0.58,
    tandem: false,
    frameless: true,
    isAI,
    isNight,
  });

  // High-mounted close-coupled all-moving canards
  const { leftCanard, rightCanard } = createHingedCanards(
    root,
    mats.accentMat,
    [
      { span: 0.0, leadZ: -0.58, trailZ: 0.78, thickness: 0.12 },
      { span: 1.85, leadZ: 0.32, trailZ: 0.92, thickness: 0.06 },
    ],
    0.76,
    0.34,
    -2.55,
    0.04
  );

  // Compound-delta French main wing
  addSymmetricWings(
    root,
    [
      { span: 0.84, leadZ: -2.4, trailZ: 4.75, thickness: 0.28, yOffset: -0.02 },
      { span: 2.15, leadZ: -0.5, trailZ: 4.72, thickness: 0.21, yOffset: -0.04 },
      { span: 5.95, leadZ: 3.0, trailZ: 4.25, thickness: 0.08, yOffset: -0.06 },
    ],
    mats.bodyMat,
    0,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    1.55,
    4.85,
    0.58,
    0.09,
    -0.04,
    4.62
  );

  // Semi-conformal curved kidney cheek intakes
  buildSculptedIntakes(root, mats, {
    style: 'cheek_kidney',
    x: 0.94,
    y: -0.26,
    frontZ: -3.35,
    length: 4.2,
    width: 0.78,
    height: 0.62,
  });

  // Tall single swept vertical fin with top SPECTRA EW fairing
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.55, thickness: 0.17 },
      { span: 3.1, leadZ: 2.55, trailZ: 3.72, thickness: 0.08 },
    ],
    0,
    0.54,
    1.85,
    0,
    { height: 2.38, bottomY: 0.22, chord: 0.5, hingeZ: 3.58 },
    { y: 3.04, z: 3.22, len: 1.32, height: 0.24, width: 0.22 },
    false
  );

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticWingtipRail(root, mats, side * 5.95, -0.06, 3.65, 'missile');
      addRealisticUnderwingMissile(root, mats, side * 3.1, -0.08, 2.45, 2.65, 0.084);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0.58,
    y: -0.06,
    z: 5.45,
    outerRadius: 0.52,
    plumeLength: 4.9,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.4, 1.75, 2.0, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [6.0, -0.06, 3.65],
    muzzlePos: [0.92, -0.12, -3.55],
    afterburnerLightPos: [0, -0.06, 6.6],
  };
}

/**
 * 9. HAL TEJAS Mk1A
 * Signature: Compact lightweight single-engine pure tailless compound-delta (NO horizontal tail, NO canards),
 * sleek fuselage + raised dorsal spine, starboard IFR probe, bifurcated side intakes, single tall vertical fin & single nozzle.
 */
export function buildSculptedTejas(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -7.95, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.08, profile: 'round' },
    { z: -6.8, rx: 0.34, ryTop: 0.32, ryBot: 0.28, yCenter: -0.05, profile: 'round' },
    { z: -5.2, rx: 0.65, ryTop: 0.58, ryBot: 0.48, yCenter: -0.01, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 22), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -5.25, rx: 0.65, ryTop: 0.58, ryBot: 0.48, yCenter: -0.01, profile: 'round' },
    { z: -3.2, rx: 0.84, ryTop: 0.78, ryBot: 0.54, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.34 },
    { z: 0.0, rx: 0.94, ryTop: 0.84, ryBot: 0.58, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.38 },
    { z: 3.0, rx: 0.88, ryTop: 0.76, ryBot: 0.58, yCenter: 0.0, profile: 'round', spineRidge: 0.22 },
    { z: 4.65, rx: 0.74, ryTop: 0.72, ryBot: 0.68, yCenter: 0.0, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 16 : 24), mats.bodyMat));

  addPitotAndSensor(root, mats, -7.95, -0.08, undefined, [0.46, 0.38, -5.0]);

  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.15,
    y: 0.72,
    length: 3.25,
    width: 0.56,
    height: 0.58,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Unmistakable pure tailless compound-delta main wing (double leading-edge sweep)
  addSymmetricWings(
    root,
    [
      { span: 0.72, leadZ: -2.9, trailZ: 4.35, thickness: 0.27, yOffset: -0.06 },
      { span: 1.9, leadZ: -0.65, trailZ: 4.3, thickness: 0.19, yOffset: -0.06 },
      { span: 5.15, leadZ: 2.7, trailZ: 3.9, thickness: 0.08, yOffset: -0.08 },
    ],
    mats.bodyMat,
    0,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    1.35,
    4.35,
    0.54,
    0.09,
    -0.08,
    4.22
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  // Bifurcated Tejas side intakes
  buildSculptedIntakes(root, mats, {
    style: 'cheek_kidney',
    x: 0.88,
    y: -0.2,
    frontZ: -3.15,
    length: 3.8,
    width: 0.64,
    height: 0.62,
  });

  // Single tall swept vertical tail
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.35, thickness: 0.15 },
      { span: 2.95, leadZ: 2.45, trailZ: 3.55, thickness: 0.07 },
    ],
    0,
    0.6,
    1.35,
    0,
    { height: 2.25, bottomY: 0.2, chord: 0.46, hingeZ: 3.42 },
    { y: 2.86, z: 3.0, len: 1.02, height: 0.2 },
    false
  );

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticUnderwingMissile(root, mats, side * 2.55, -0.14, 2.0, 2.45, 0.08);
      addRealisticUnderwingMissile(root, mats, side * 4.0, -0.14, 2.85, 2.05, 0.072);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0,
    y: 0.0,
    z: 4.65,
    outerRadius: 0.72,
    plumeLength: 4.8,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -3.9, 1.45, 1.85, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [5.2, -0.06, 3.3],
    muzzlePos: [0.85, -0.25, -3.25],
    afterburnerLightPos: [0, 0, 6.0],
  };
}

/**
 * 10. SUKHOI SU-35S FLANKER-E (and AI Su-27 Flanker)
 * Signature: Sleek single-seat Flanker lifting-body (NO canards!), longer nose radome,
 * huge sweeping LERX, wide twin upright Flanker vertical fins, rear tailboom radar stinger,
 * Khibiny wingtip ECM pods, widely spaced twin 3D TVC turkey-feather nozzles.
 */
export function buildSculptedSu35(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -11.65, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.22, profile: 'round' },
    { z: -10.5, rx: 0.28, ryTop: 0.26, ryBot: 0.24, yCenter: -0.16, profile: 'round' },
    { z: -9.1, rx: 0.56, ryTop: 0.52, ryBot: 0.46, yCenter: -0.08, profile: 'round' },
    { z: -7.4, rx: 0.82, ryTop: 0.72, ryBot: 0.58, yCenter: 0.0, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -7.45, rx: 0.82, ryTop: 0.72, ryBot: 0.58, yCenter: 0.0, profile: 'round' },
    { z: -5.4, rx: 1.12, ryTop: 0.94, ryBot: 0.64, yCenter: 0.04, profile: 'flat_belly', spineRidge: 0.34 },
    { z: -2.4, rx: 1.98, ryTop: 1.08, ryBot: 0.72, yCenter: 0.04, profile: 'twin_tunnel', spineRidge: 0.38, tunnelDepth: 0.28 },
    { z: 1.0, rx: 2.3, ryTop: 0.96, ryBot: 0.76, yCenter: 0.02, profile: 'twin_tunnel', spineRidge: 0.24, tunnelDepth: 0.42 },
    { z: 4.2, rx: 2.24, ryTop: 0.84, ryBot: 0.72, yCenter: -0.04, profile: 'twin_tunnel', spineRidge: 0.12, tunnelDepth: 0.5 },
    { z: 6.85, rx: 1.84, ryTop: 0.64, ryBot: 0.62, yCenter: -0.08, profile: 'twin_tunnel', spineRidge: 0.0, tunnelDepth: 0.58 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 28), mats.bodyMat));

  // Rear radar tail stinger
  const stingerStations: FuselageStation[] = [
    { z: 4.8, rx: 0.48, ryTop: 0.4, ryBot: 0.28, yCenter: 0.06, profile: 'round' },
    { z: 7.4, rx: 0.32, ryTop: 0.28, ryBot: 0.2, yCenter: 0.08, profile: 'round' },
    { z: 9.25, rx: 0.06, ryTop: 0.06, ryBot: 0.06, yCenter: 0.08, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(stingerStations, 12), mats.accentMat));

  addPitotAndSensor(root, mats, -11.65, -0.22, [0.22, 0.86, -6.55]);

  // Single-seat Flanker-E canopy (distinct from tandem Su-30MKI)
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -4.75,
    y: 0.88,
    length: 3.75,
    width: 0.66,
    height: 0.62,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Broad sweeping Flanker-E wings + blended LERX (no canards)
  addSymmetricWings(
    root,
    [
      { span: 1.05, leadZ: -5.4, trailZ: 3.75, thickness: 0.34, yOffset: 0.04 },
      { span: 2.2, leadZ: -2.45, trailZ: 3.78, thickness: 0.28, yOffset: 0.02 },
      { span: 7.45, leadZ: 2.05, trailZ: 3.35, thickness: 0.1, yOffset: -0.12 },
    ],
    mats.bodyMat,
    0.04,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    2.65,
    6.15,
    0.64,
    0.1,
    0.0,
    3.58
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  addSymmetricWings(
    root,
    [
      { span: 1.65, leadZ: 4.45, trailZ: 6.55, thickness: 0.15, yOffset: -0.04 },
      { span: 4.75, leadZ: 5.95, trailZ: 6.9, thickness: 0.07, yOffset: -0.1 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  buildSculptedIntakes(root, mats, {
    style: 'wedge_underslung',
    x: 1.28,
    y: -0.6,
    frontZ: -4.15,
    length: 5.6,
    width: 1.08,
    height: 0.82,
  });

  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.2, thickness: 0.17 },
      { span: 3.05, leadZ: 2.45, trailZ: 3.55, thickness: 0.08 },
    ],
    1.85,
    0.34,
    3.0,
    0,
    { height: 2.32, bottomY: 0.22, chord: 0.5, hingeZ: 3.4 },
    { y: 2.94, z: 3.02, len: 1.12, height: 0.2 },
    true
  );

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticWingtipRail(root, mats, side * 7.48, -0.08, 2.65, 'ew_pod');
      addRealisticUnderwingMissile(root, mats, side * 3.3, -0.04, 1.5, 2.85, 0.088);
      addRealisticUnderwingMissile(root, mats, side * 5.2, -0.06, 2.15, 2.4, 0.08);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 1.32,
    y: -0.14,
    z: 6.85,
    outerRadius: 0.68,
    plumeLength: 5.8,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -5.4, 1.45, 2.45, 2.03)
    : undefined;
  if (landingGearGroup) root.add(landingGearGroup);

  return {
    root,
    burners,
    nozzles,
    leftCanard,
    rightCanard,
    leftFlaperon,
    rightFlaperon,
    rudders,
    cockpitLight,
    landingGearGroup,
    wingtipPos: [7.55, -0.06, 2.75],
    muzzlePos: [1.25, 0.14, -6.2],
    afterburnerLightPos: [0, -0.1, 8.2],
  };
}

export function getHandlingForAircraft(aircraftId: AircraftId) {
  return AIRCRAFT_CATALOG[aircraftId].handling;
}
