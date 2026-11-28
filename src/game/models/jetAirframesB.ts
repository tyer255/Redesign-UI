import * as THREE from 'three';
import {
  addRealisticUnderwingMissile,
  addRealisticWingtipRail,
  buildDetailedLandingGear,
  buildEngineNozzles,
  buildSculptedCanopy,
  buildSculptedIntakes,
  createLoftedFuselage,
  createVerticalTailAirfoil,
  type FuselageStation,
} from './jetGeometry';
import {
  addPitotAndSensor,
  addSymmetricWings,
  addVerticalFinWithRudder,
  createDummyCanards,
  createHingedCanards,
  createHingedFlaperons,
  type AirframeBuildContext,
  type AirframeParts,
} from './jetAirframesA';

/**
 * 11. F-15EX EAGLE II (and AI F-15C Eagle with single-seat option)
 * Signature: Iconic boxy variable-ramp shoulder intakes, broad shoulder fuselage with CFT bulges,
 * high-mounted wide cropped-delta wings, high-visibility tandem/single bubble canopy,
 * tall upright twin vertical tails with EW tip pods, heavy twin exposed turkey-feather nozzles.
 */
export function buildSculptedF15(ctx: AirframeBuildContext, tandem = true): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  // Long pointed Eagle radome
  const radomeStations: FuselageStation[] = [
    { z: -10.85, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.06, profile: 'round' },
    { z: -9.5, rx: 0.38, ryTop: 0.36, ryBot: 0.32, yCenter: -0.02, profile: 'round' },
    { z: -7.7, rx: 0.76, ryTop: 0.68, ryBot: 0.56, yCenter: 0.02, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  // Forward cockpit fuselage transitioning seamlessly into broad flat-backed F-15 twin-engine hull
  const bodyStations: FuselageStation[] = [
    { z: -7.75, rx: 0.76, ryTop: 0.68, ryBot: 0.56, yCenter: 0.02, profile: 'round' },
    { z: -5.2, rx: 0.94, ryTop: 0.84, ryBot: 0.66, yCenter: 0.04, profile: 'box_shoulder' },
    { z: -3.2, rx: 1.56, ryTop: 0.88, ryBot: 0.68, yCenter: 0.04, profile: 'box_shoulder' },
    { z: 0.6, rx: 1.98, ryTop: 0.86, ryBot: 0.72, yCenter: 0.02, profile: 'box_shoulder' },
    { z: 3.8, rx: 1.88, ryTop: 0.78, ryBot: 0.66, yCenter: 0.0, profile: 'box_shoulder' },
    { z: 6.25, rx: 1.58, ryTop: 0.64, ryBot: 0.58, yCenter: -0.04, profile: 'twin_tunnel', tunnelDepth: 0.25 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 26), mats.bodyMat));

  addPitotAndSensor(root, mats, -10.85, -0.06);

  // High-visibility raised Eagle bubble canopy (tandem for F-15EX, single for AI F-15C)
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: tandem ? -5.1 : -5.4,
    y: 0.82,
    length: tandem ? 4.35 : 3.4,
    width: 0.66,
    height: 0.66,
    tandem,
    frameless: false,
    isAI,
    isNight,
  });

  // Iconic boxy variable-ramp shoulder intakes!
  buildSculptedIntakes(root, mats, {
    style: 'box_ramp',
    x: 1.48,
    y: 0.02,
    frontZ: -4.45,
    length: 5.4,
    width: 1.15,
    height: 1.16,
  });

  // Conformal Fuel Tanks (CFT) smoothly blended along flanks of F-15EX
  if (tandem) {
    [-1, 1].forEach((side) => {
      const cft = new THREE.Mesh(
        createLoftedFuselage(
          [
            { z: -3.0, rx: 0.06, ryTop: 0.14, ryBot: 0.14 },
            { z: -1.6, rx: 0.28, ryTop: 0.42, ryBot: 0.36 },
            { z: 2.2, rx: 0.28, ryTop: 0.4, ryBot: 0.34 },
            { z: 3.8, rx: 0.06, ryTop: 0.14, ryBot: 0.14 },
          ],
          10
        ),
        mats.accentMat
      );
      cft.position.set(side * 2.02, -0.14, 0);
      root.add(cft);
    });
  }

  // High-mounted broad cropped-delta F-15 wings
  addSymmetricWings(
    root,
    [
      { span: 1.65, leadZ: -2.6, trailZ: 3.65, thickness: 0.32, yOffset: 0.42 },
      { span: 3.9, leadZ: -0.8, trailZ: 3.45, thickness: 0.22, yOffset: 0.38 },
      { span: 6.95, leadZ: 1.35, trailZ: 2.85, thickness: 0.09, yOffset: 0.32 },
    ],
    mats.bodyMat,
    0,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    2.45,
    5.6,
    0.6,
    0.1,
    0.34,
    3.38
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  // Broad Eagle horizontal stabilators
  addSymmetricWings(
    root,
    [
      { span: 1.45, leadZ: 4.1, trailZ: 6.35, thickness: 0.14, yOffset: -0.02 },
      { span: 4.55, leadZ: 5.65, trailZ: 6.68, thickness: 0.07, yOffset: -0.04 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  // Iconic twin tall upright Eagle vertical tails with top EW antenna booms
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.05, thickness: 0.16 },
      { span: 3.15, leadZ: 1.95, trailZ: 3.25, thickness: 0.08 },
    ],
    1.56,
    0.58,
    2.75,
    0,
    { height: 2.4, bottomY: 0.22, chord: 0.48, hingeZ: 3.15 },
    { y: 3.12, z: 2.55, len: 1.45, height: 0.2, width: 0.2 },
    true
  );

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticUnderwingMissile(root, mats, side * 3.1, 0.26, 1.35, 2.75, 0.088);
      addRealisticUnderwingMissile(root, mats, side * 4.85, 0.24, 2.0, 2.5, 0.082);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0.86,
    y: -0.04,
    z: 6.3,
    outerRadius: 0.68,
    plumeLength: 5.8,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -5.2, 1.4, 2.25, 2.03)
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
    wingtipPos: [7.0, 0.34, 2.1],
    muzzlePos: [1.55, 0.38, -4.6],
    afterburnerLightPos: [0, -0.04, 7.7],
  };
}

/**
 * 12. TAI KAAN
 * Signature: Sleek 5th-gen Turkish twin-engine stealth fighter, crisp diamond-chined radome & body,
 * chin EOTS prism, swept caret intakes, gold-tinted stealth canopy, broad trapezoidal stealth wings,
 * twin outward-canted V-tails, twin serrated stealth exhaust nozzles.
 */
export function buildSculptedKaan(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -10.4, rx: 0.03, ryTop: 0.02, ryBot: 0.02, yCenter: -0.04, profile: 'chine' },
    { z: -8.9, rx: 0.56, ryTop: 0.36, ryBot: 0.26, yCenter: -0.02, profile: 'chine' },
    { z: -7.0, rx: 1.08, ryTop: 0.6, ryBot: 0.42, yCenter: 0.02, profile: 'chine' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -7.05, rx: 1.08, ryTop: 0.6, ryBot: 0.42, yCenter: 0.02, profile: 'chine' },
    { z: -4.4, rx: 1.62, ryTop: 0.84, ryBot: 0.5, yCenter: 0.04, profile: 'chine' },
    { z: -1.0, rx: 2.08, ryTop: 0.88, ryBot: 0.56, yCenter: 0.04, profile: 'chine' },
    { z: 2.6, rx: 1.98, ryTop: 0.8, ryBot: 0.54, yCenter: 0.0, profile: 'twin_tunnel', tunnelDepth: 0.24 },
    { z: 6.25, rx: 1.64, ryTop: 0.64, ryBot: 0.5, yCenter: -0.04, profile: 'twin_tunnel', tunnelDepth: 0.38 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 26), mats.bodyMat));

  const eots = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 0), mats.canopyMat);
  eots.position.set(0, -0.46, -6.4);
  root.add(eots);

  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -4.35,
    y: 0.78,
    length: 3.85,
    width: 0.66,
    height: 0.6,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  buildSculptedIntakes(root, mats, {
    style: 'caret_stealth',
    x: 1.44,
    y: -0.14,
    frontZ: -4.15,
    length: 5.1,
    width: 0.94,
    height: 0.78,
    cantZ: 0.22,
  });

  // Broad trapezoidal stealth main wings
  addSymmetricWings(
    root,
    [
      { span: 1.45, leadZ: -2.45, trailZ: 4.05, thickness: 0.28, yOffset: 0.04 },
      { span: 3.8, leadZ: -0.65, trailZ: 3.7, thickness: 0.19, yOffset: 0.02 },
      { span: 6.85, leadZ: 1.35, trailZ: 3.0, thickness: 0.08, yOffset: -0.02 },
    ],
    mats.bodyMat,
    0,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    2.2,
    5.4,
    0.58,
    0.09,
    0.0,
    3.62
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  // Diamond stealth horizontal stabilators
  addSymmetricWings(
    root,
    [
      { span: 1.45, leadZ: 4.3, trailZ: 6.4, thickness: 0.13, yOffset: -0.02 },
      { span: 4.45, leadZ: 5.75, trailZ: 6.65, thickness: 0.06, yOffset: -0.02 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  // Twin outward-canted 5th-gen V-tails
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.05, thickness: 0.15 },
      { span: 2.75, leadZ: 1.85, trailZ: 3.35, thickness: 0.07 },
    ],
    1.62,
    0.36,
    2.9,
    0.42,
    { height: 2.15, bottomY: 0.2, chord: 0.46, hingeZ: 3.25 },
    { y: 2.65, z: 2.6, len: 1.25, height: 0.2 },
    true
  );

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'stealth_serrated',
    spreadX: 0.96,
    y: -0.04,
    z: 6.3,
    outerRadius: 0.64,
    plumeLength: 5.6,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.9, 1.5, 2.25, 2.03)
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
    wingtipPos: [6.88, 0.0, 2.2],
    muzzlePos: [1.4, 0.2, -4.4],
    afterburnerLightPos: [0, -0.04, 7.6],
  };
}

/**
 * 13. SAAB JAS 39 GRIPEN
 * Signature: Slim agile Nordic single-engine fuselage, rectangular cheek intakes,
 * prominent close-coupled forward canards, cropped delta wings with wingtip IRIS-T rails,
 * tall single swept vertical fin, single Volvo RM12/F414 nozzle.
 */
export function buildSculptedGripen(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -8.35, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.06, profile: 'round' },
    { z: -7.1, rx: 0.34, ryTop: 0.32, ryBot: 0.28, yCenter: -0.04, profile: 'round' },
    { z: -5.5, rx: 0.64, ryTop: 0.56, ryBot: 0.46, yCenter: -0.01, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 22), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -5.55, rx: 0.64, ryTop: 0.56, ryBot: 0.46, yCenter: -0.01, profile: 'round' },
    { z: -3.4, rx: 0.82, ryTop: 0.74, ryBot: 0.52, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.3 },
    { z: 0.0, rx: 0.92, ryTop: 0.78, ryBot: 0.56, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.32 },
    { z: 3.4, rx: 0.86, ryTop: 0.72, ryBot: 0.56, yCenter: 0.0, profile: 'round', spineRidge: 0.18 },
    { z: 4.95, rx: 0.74, ryTop: 0.72, ryBot: 0.68, yCenter: 0.0, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 16 : 24), mats.bodyMat));

  addPitotAndSensor(root, mats, -8.35, -0.06);

  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.45,
    y: 0.68,
    length: 3.35,
    width: 0.54,
    height: 0.56,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Prominent close-coupled rectangular-root forward canards
  const { leftCanard, rightCanard } = createHingedCanards(
    root,
    mats.accentMat,
    [
      { span: 0.0, leadZ: -0.62, trailZ: 0.85, thickness: 0.11 },
      { span: 1.92, leadZ: 0.38, trailZ: 1.0, thickness: 0.06 },
    ],
    0.72,
    0.24,
    -2.25,
    0.05
  );

  // Cropped Gripen delta wing
  addSymmetricWings(
    root,
    [
      { span: 0.8, leadZ: -1.85, trailZ: 4.25, thickness: 0.25, yOffset: -0.04 },
      { span: 2.8, leadZ: 0.2, trailZ: 4.15, thickness: 0.16, yOffset: -0.05 },
      { span: 5.35, leadZ: 2.65, trailZ: 3.85, thickness: 0.08, yOffset: -0.06 },
    ],
    mats.bodyMat,
    0,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    1.45,
    4.5,
    0.54,
    0.09,
    -0.06,
    4.12
  );

  // Rectangular cheek intakes
  buildSculptedIntakes(root, mats, {
    style: 'box_ramp',
    x: 0.9,
    y: -0.08,
    frontZ: -3.35,
    length: 3.8,
    width: 0.62,
    height: 0.68,
  });

  // Tall single swept vertical stabilizer
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.25, thickness: 0.15 },
      { span: 2.95, leadZ: 2.38, trailZ: 3.45, thickness: 0.07 },
    ],
    0,
    0.56,
    1.65,
    0,
    { height: 2.25, bottomY: 0.2, chord: 0.46, hingeZ: 3.35 },
    { y: 2.85, z: 2.92, len: 1.0, height: 0.2 },
    false
  );

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticWingtipRail(root, mats, side * 5.38, -0.06, 3.25, 'missile');
      addRealisticUnderwingMissile(root, mats, side * 2.85, -0.1, 2.15, 2.55, 0.082);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0,
    y: 0.0,
    z: 5.0,
    outerRadius: 0.72,
    plumeLength: 5.0,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.1, 1.55, 1.9, 2.03)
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
    wingtipPos: [5.45, -0.06, 3.25],
    muzzlePos: [-0.88, -0.28, -3.45],
    afterburnerLightPos: [0, 0, 6.2],
  };
}

/**
 * 14. F-16V FIGHTING FALCON (VIPER)
 * Signature: Ultra-sleek blended wing-body fuselage, drooping pointed radome,
 * unmistakable single curved "smiling" ventral chin intake, frameless wraparound bubble canopy,
 * blended LERX + cropped delta wings with wingtip AIM-120 rails, twin canted ventral strake fins,
 * tall single vertical fin with rear parachute/EW base fairing, single F110 turkey-feather nozzle.
 */
export function buildSculptedF16(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  // Sleek drooping F-16 radome
  const radomeStations: FuselageStation[] = [
    { z: -8.85, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.14, profile: 'round' },
    { z: -7.6, rx: 0.36, ryTop: 0.34, ryBot: 0.3, yCenter: -0.08, profile: 'round' },
    { z: -5.9, rx: 0.68, ryTop: 0.6, ryBot: 0.48, yCenter: -0.02, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  // Iconic blended wing-body Viper fuselage
  const bodyStations: FuselageStation[] = [
    { z: -5.95, rx: 0.68, ryTop: 0.6, ryBot: 0.48, yCenter: -0.02, profile: 'round' },
    { z: -3.5, rx: 1.06, ryTop: 0.74, ryBot: 0.52, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.2 },
    { z: 0.0, rx: 1.38, ryTop: 0.78, ryBot: 0.56, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.24 },
    { z: 3.4, rx: 1.12, ryTop: 0.72, ryBot: 0.54, yCenter: 0.0, profile: 'round', spineRidge: 0.16 },
    { z: 5.05, rx: 0.8, ryTop: 0.74, ryBot: 0.7, yCenter: -0.02, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 26), mats.bodyMat));

  addPitotAndSensor(root, mats, -8.85, -0.14);

  // Iconic frameless wraparound 360-degree Viper gold-tinted bubble canopy
  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.8,
    y: 0.68,
    length: 3.8,
    width: 0.58,
    height: 0.64,
    tandem: false,
    frameless: true,
    isAI,
    isNight,
  });

  // Unmistakable single curved "smiling" F-16 ventral chin intake!
  buildSculptedIntakes(root, mats, {
    style: 'chin_scoop',
    x: 0,
    y: -0.66,
    frontZ: -3.65,
    length: 5.4,
    width: 1.12,
    height: 0.68,
  });

  // Blended LERX + cropped delta Viper main wings
  addSymmetricWings(
    root,
    [
      { span: 0.82, leadZ: -4.2, trailZ: 2.85, thickness: 0.26, yOffset: 0.02 },
      { span: 1.68, leadZ: -1.65, trailZ: 2.8, thickness: 0.22, yOffset: 0.0 },
      { span: 5.35, leadZ: 1.15, trailZ: 2.45, thickness: 0.08, yOffset: -0.04 },
    ],
    mats.bodyMat,
    0,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    1.75,
    4.65,
    0.54,
    0.09,
    -0.02,
    2.65
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  // Anhedral swept F-16 horizontal stabilators
  addSymmetricWings(
    root,
    [
      { span: 0.92, leadZ: 3.35, trailZ: 5.15, thickness: 0.13, yOffset: -0.06 },
      { span: 3.45, leadZ: 4.55, trailZ: 5.35, thickness: 0.06, yOffset: -0.18 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  // Tall single swept vertical fin + rear drag-chute/EW base fairing
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.05, thickness: 0.16 },
      { span: 3.1, leadZ: 2.1, trailZ: 3.2, thickness: 0.07 },
    ],
    0,
    0.56,
    1.85,
    0,
    { height: 2.38, bottomY: 0.22, chord: 0.48, hingeZ: 3.1 },
    { y: 3.0, z: 2.65, len: 1.05, height: 0.22 },
    false
  );

  // Rear EW/chute housing fairing at base of vertical tail
  const tailBase = new THREE.Mesh(
    createLoftedFuselage(
      [
        { z: 3.6, rx: 0.24, ryTop: 0.28, ryBot: 0.14 },
        { z: 5.4, rx: 0.22, ryTop: 0.24, ryBot: 0.12 },
        { z: 5.95, rx: 0.06, ryTop: 0.08, ryBot: 0.06 },
      ],
      10
    ),
    mats.accentMat
  );
  tailBase.position.set(0, 0.56, 0);
  root.add(tailBase);

  // Twin canted ventral stability strakes under aft fuselage
  [-0.58, 0.58].forEach((vx) => {
    const vFin = new THREE.Mesh(
      createVerticalTailAirfoil(
        [
          { span: 0.0, leadZ: 2.8, trailZ: 4.7, thickness: 0.08 },
          { span: 0.62, leadZ: 3.45, trailZ: 4.45, thickness: 0.04 },
        ],
        4
      ),
      mats.accentMat
    );
    vFin.rotation.z = Math.PI + (vx > 0 ? 0.34 : -0.34);
    vFin.position.set(vx, -0.52, 0);
    root.add(vFin);
  });

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticWingtipRail(root, mats, side * 5.38, -0.04, 1.85, 'missile');
      addRealisticUnderwingMissile(root, mats, side * 2.95, -0.06, 1.25, 2.55, 0.082);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0,
    y: -0.02,
    z: 5.1,
    outerRadius: 0.76,
    plumeLength: 5.2,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.25, 1.3, 1.75, 2.03)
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
    wingtipPos: [5.45, -0.04, 1.85],
    muzzlePos: [-0.72, 0.25, -4.4],
    afterburnerLightPos: [0, -0.02, 6.4],
  };
}

/**
 * 15. EUROFIGHTER TYPHOON
 * Signature: Long-coupled nose-mounted forward canards (far forward ahead of cockpit!),
 * iconic split twin-duct rectangular ventral chin intake, broad cropped delta wing with DASS wingtip pods,
 * tall single swept vertical fin, twin closely-spaced EJ200 turkey-feather nozzles.
 */
export function buildSculptedTyphoon(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -9.3, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.06, profile: 'round' },
    { z: -8.0, rx: 0.36, ryTop: 0.34, ryBot: 0.3, yCenter: -0.03, profile: 'round' },
    { z: -6.2, rx: 0.68, ryTop: 0.6, ryBot: 0.5, yCenter: 0.0, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 24), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -6.25, rx: 0.68, ryTop: 0.6, ryBot: 0.5, yCenter: 0.0, profile: 'round' },
    { z: -3.6, rx: 0.96, ryTop: 0.78, ryBot: 0.58, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.24 },
    { z: 0.2, rx: 1.28, ryTop: 0.84, ryBot: 0.6, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.26 },
    { z: 3.6, rx: 1.24, ryTop: 0.74, ryBot: 0.58, yCenter: 0.0, profile: 'twin_tunnel', spineRidge: 0.14, tunnelDepth: 0.16 },
    { z: 5.55, rx: 1.12, ryTop: 0.6, ryBot: 0.52, yCenter: -0.04, profile: 'twin_tunnel', spineRidge: 0.0, tunnelDepth: 0.22 },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 18 : 26), mats.bodyMat));

  addPitotAndSensor(root, mats, -9.3, -0.06, [-0.34, 0.36, -6.15]);

  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.55,
    y: 0.74,
    length: 3.65,
    width: 0.6,
    height: 0.6,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Iconic Typhoon long-coupled nose-mounted forward canards (mounted ahead of cockpit!)
  const { leftCanard, rightCanard } = createHingedCanards(
    root,
    mats.accentMat,
    [
      { span: 0.0, leadZ: -0.46, trailZ: 0.56, thickness: 0.1 },
      { span: 1.72, leadZ: 0.32, trailZ: 0.74, thickness: 0.05 },
    ],
    0.72,
    0.1,
    -5.45,
    0.04
  );

  // Iconic Typhoon split twin-duct rectangular ventral chin intake!
  buildSculptedIntakes(root, mats, {
    style: 'chin_split',
    x: 0,
    y: -0.66,
    frontZ: -3.45,
    length: 5.8,
    width: 1.48,
    height: 0.7,
  });

  // Broad cropped European delta wing
  addSymmetricWings(
    root,
    [
      { span: 0.88, leadZ: -1.6, trailZ: 4.55, thickness: 0.28, yOffset: -0.08 },
      { span: 3.2, leadZ: 0.65, trailZ: 4.5, thickness: 0.18, yOffset: -0.08 },
      { span: 6.15, leadZ: 3.15, trailZ: 4.35, thickness: 0.08, yOffset: -0.08 },
    ],
    mats.bodyMat,
    0,
    0,
    isAI ? 6 : 10
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    1.65,
    5.15,
    0.58,
    0.09,
    -0.08,
    4.45
  );

  // Tall single swept vertical stabilizer
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.55, thickness: 0.16 },
      { span: 3.15, leadZ: 2.55, trailZ: 3.68, thickness: 0.07 },
    ],
    0,
    0.56,
    1.85,
    0,
    { height: 2.4, bottomY: 0.22, chord: 0.5, hingeZ: 3.55 },
    { y: 3.05, z: 3.12, len: 1.12, height: 0.22 },
    false
  );

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticWingtipRail(root, mats, side * 6.18, -0.08, 3.75, 'ew_pod');
      addRealisticUnderwingMissile(root, mats, side * 2.95, -0.14, 2.35, 2.7, 0.085);
      addRealisticUnderwingMissile(root, mats, side * 4.55, -0.14, 3.1, 2.3, 0.075);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0.56,
    y: -0.06,
    z: 5.6,
    outerRadius: 0.52,
    plumeLength: 5.3,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.55, 1.85, 2.15, 2.03)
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
    wingtipPos: [6.25, -0.08, 3.75],
    muzzlePos: [0.98, -0.14, -3.55],
    afterburnerLightPos: [0, -0.06, 6.8],
  };
}

/**
 * 16. CHENGDU J-10C VIGOROUS DRAGON
 * Signature: Sleek single-engine canard-delta, large close-coupled forward canards,
 * unmistakable ventral rectangular/DSI chin intake with boundary-layer bump,
 * broad cropped delta wing, twin canted ventral fins, tall single vertical fin with EW pod, single nozzle.
 */
export function buildSculptedJ10(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -9.45, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.1, profile: 'round' },
    { z: -8.1, rx: 0.36, ryTop: 0.34, ryBot: 0.28, yCenter: -0.06, profile: 'round' },
    { z: -6.3, rx: 0.66, ryTop: 0.58, ryBot: 0.48, yCenter: -0.02, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, isAI ? 16 : 22), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -6.35, rx: 0.66, ryTop: 0.58, ryBot: 0.48, yCenter: -0.02, profile: 'round' },
    { z: -3.6, rx: 0.88, ryTop: 0.78, ryBot: 0.56, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.3 },
    { z: 0.2, rx: 1.0, ryTop: 0.84, ryBot: 0.6, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.32 },
    { z: 3.6, rx: 0.92, ryTop: 0.76, ryBot: 0.58, yCenter: 0.0, profile: 'round', spineRidge: 0.18 },
    { z: 5.2, rx: 0.78, ryTop: 0.74, ryBot: 0.7, yCenter: -0.02, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, isAI ? 16 : 24), mats.bodyMat));

  addPitotAndSensor(root, mats, -9.45, -0.1);

  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.9,
    y: 0.72,
    length: 3.55,
    width: 0.56,
    height: 0.58,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Prominent close-coupled J-10 forward canards
  const { leftCanard, rightCanard } = createHingedCanards(
    root,
    mats.accentMat,
    [
      { span: 0.0, leadZ: -0.56, trailZ: 0.82, thickness: 0.12 },
      { span: 2.02, leadZ: 0.4, trailZ: 1.0, thickness: 0.06 },
    ],
    0.78,
    0.26,
    -2.95,
    0.06
  );

  // Iconic J-10C ventral DSI bump chin intake
  buildSculptedIntakes(root, mats, {
    style: 'chin_scoop',
    x: 0,
    y: -0.72,
    frontZ: -3.85,
    length: 5.6,
    width: 1.24,
    height: 0.74,
  });

  // Broad cropped J-10 delta wing
  addSymmetricWings(
    root,
    [
      { span: 0.86, leadZ: -1.6, trailZ: 4.55, thickness: 0.27, yOffset: -0.08 },
      { span: 3.1, leadZ: 0.55, trailZ: 4.45, thickness: 0.17, yOffset: -0.08 },
      { span: 5.65, leadZ: 2.95, trailZ: 4.15, thickness: 0.08, yOffset: -0.08 },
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
    4.65,
    0.58,
    0.09,
    -0.08,
    4.38
  );

  // Tall single swept vertical fin with top EW bullet fairing
  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.4, thickness: 0.16 },
      { span: 3.15, leadZ: 2.48, trailZ: 3.55, thickness: 0.07 },
    ],
    0,
    0.58,
    1.6,
    0,
    { height: 2.38, bottomY: 0.22, chord: 0.48, hingeZ: 3.45 },
    { y: 3.06, z: 3.05, len: 1.22, height: 0.22 },
    false
  );

  // Signature J-10 twin canted ventral stability strakes
  [-0.64, 0.64].forEach((vx) => {
    const vFin = new THREE.Mesh(
      createVerticalTailAirfoil(
        [
          { span: 0.0, leadZ: 3.0, trailZ: 4.95, thickness: 0.09 },
          { span: 0.68, leadZ: 3.6, trailZ: 4.65, thickness: 0.05 },
        ],
        4
      ),
      mats.accentMat
    );
    vFin.rotation.z = Math.PI + (vx > 0 ? 0.32 : -0.32);
    vFin.position.set(vx, -0.58, 0);
    root.add(vFin);
  });

  if (!isAI) {
    [-1, 1].forEach((side) => {
      addRealisticUnderwingMissile(root, mats, side * 2.75, -0.14, 2.3, 2.65, 0.084);
      addRealisticUnderwingMissile(root, mats, side * 4.2, -0.14, 3.0, 2.2, 0.074);
    });
  }

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0,
    y: -0.02,
    z: 5.25,
    outerRadius: 0.76,
    plumeLength: 5.2,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.35, 1.65, 2.0, 2.03)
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
    wingtipPos: [5.72, -0.08, 3.55],
    muzzlePos: [-0.82, -0.32, -4.05],
    afterburnerLightPos: [0, -0.02, 6.45],
  };
}

/**
 * 17. JF-17 THUNDER (AI Dedicated Sculpted Lightweight Multirole Fighter)
 * Signature: Sleek compact single-engine airframe, side DSI bump intakes, blended LERX + swept trapezoidal wings,
 * tall single vertical fin, twin ventral strakes, single RD-93 turkey-feather nozzle.
 */
export function buildSculptedJF17(ctx: AirframeBuildContext): AirframeParts {
  const { mats, isAI, isNight } = ctx;
  const root = new THREE.Group();

  const radomeStations: FuselageStation[] = [
    { z: -8.65, rx: 0.03, ryTop: 0.03, ryBot: 0.03, yCenter: -0.08, profile: 'round' },
    { z: -7.4, rx: 0.34, ryTop: 0.32, ryBot: 0.28, yCenter: -0.04, profile: 'round' },
    { z: -5.8, rx: 0.62, ryTop: 0.56, ryBot: 0.46, yCenter: -0.01, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(radomeStations, 16), mats.radomeMat));

  const bodyStations: FuselageStation[] = [
    { z: -5.85, rx: 0.62, ryTop: 0.56, ryBot: 0.46, yCenter: -0.01, profile: 'round' },
    { z: -3.2, rx: 0.86, ryTop: 0.74, ryBot: 0.54, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.28 },
    { z: 0.4, rx: 0.96, ryTop: 0.78, ryBot: 0.58, yCenter: 0.02, profile: 'flat_belly', spineRidge: 0.28 },
    { z: 3.6, rx: 0.84, ryTop: 0.72, ryBot: 0.56, yCenter: 0.0, profile: 'round', spineRidge: 0.14 },
    { z: 4.95, rx: 0.72, ryTop: 0.7, ryBot: 0.66, yCenter: -0.02, profile: 'round' },
  ];
  root.add(new THREE.Mesh(createLoftedFuselage(bodyStations, 16), mats.bodyMat));

  addPitotAndSensor(root, mats, -8.65, -0.08);

  const cockpitLight = buildSculptedCanopy(root, mats, {
    z: -3.65,
    y: 0.68,
    length: 3.35,
    width: 0.54,
    height: 0.56,
    tandem: false,
    frameless: false,
    isAI,
    isNight,
  });

  // Side DSI bump intakes
  buildSculptedIntakes(root, mats, {
    style: 'dsi_bump',
    x: 0.86,
    y: -0.04,
    frontZ: -3.55,
    length: 4.2,
    width: 0.62,
    height: 0.62,
  });

  // Blended LERX + swept trapezoidal wings
  addSymmetricWings(
    root,
    [
      { span: 0.78, leadZ: -3.9, trailZ: 2.85, thickness: 0.25, yOffset: 0.02 },
      { span: 1.55, leadZ: -1.45, trailZ: 2.75, thickness: 0.2, yOffset: 0.0 },
      { span: 5.15, leadZ: 1.25, trailZ: 2.4, thickness: 0.08, yOffset: -0.04 },
    ],
    mats.bodyMat,
    0,
    0,
    6
  );

  const { leftFlaperon, rightFlaperon } = createHingedFlaperons(
    root,
    mats.accentMat,
    1.65,
    4.4,
    0.52,
    0.09,
    -0.02,
    2.58
  );
  const { leftCanard, rightCanard } = createDummyCanards(root, mats.darkCarbonMat);

  addSymmetricWings(
    root,
    [
      { span: 0.86, leadZ: 3.35, trailZ: 4.95, thickness: 0.12, yOffset: -0.04 },
      { span: 3.25, leadZ: 4.45, trailZ: 5.15, thickness: 0.06, yOffset: -0.08 },
    ],
    mats.accentMat,
    0,
    0,
    6
  );

  const rudders = addVerticalFinWithRudder(
    root,
    mats,
    [
      { span: 0.0, leadZ: 0.0, trailZ: 2.95, thickness: 0.14 },
      { span: 2.85, leadZ: 1.95, trailZ: 3.05, thickness: 0.07 },
    ],
    0,
    0.54,
    1.75,
    0,
    { height: 2.18, bottomY: 0.2, chord: 0.44, hingeZ: 2.95 },
    { y: 2.76, z: 2.5, len: 0.95, height: 0.18 },
    false
  );

  const { nozzles, burners } = buildEngineNozzles(root, mats, {
    style: 'feathered',
    spreadX: 0,
    y: -0.02,
    z: 5.0,
    outerRadius: 0.7,
    plumeLength: 4.8,
    afterburnerColor: ctx.afterburnerColor,
    afterburnerCore: ctx.afterburnerCore,
    hasAfterburner: ctx.hasAfterburner,
    isAI,
  });

  const landingGearGroup = ctx.showLandingGear
    ? buildDetailedLandingGear(mats, -4.0, 1.35, 1.75, 2.03)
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
    wingtipPos: [5.2, -0.04, 1.85],
    muzzlePos: [-0.75, -0.2, -4.1],
    afterburnerLightPos: [0, -0.02, 6.2],
  };
}
