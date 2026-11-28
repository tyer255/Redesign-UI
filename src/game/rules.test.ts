import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLY_MISSILE_COOLDOWN_SEC,
  BARRAGE_COOLDOWN_SEC,
  BARRAGE_MISSILE_COUNT,
  MAX_ALLY_COUNT,
  MAX_ENEMY_COUNT,
  MIN_ALLY_COUNT,
  MIN_ENEMY_COUNT,
  SAM_REPLAY_TIMING,
  advanceLockProgress,
  blendWeatherNumbers,
  canAllyAttackTarget,
  canTriggerBarrage,
  computeMilitaryBaseObjectiveStatus,
  computeMissionScore,
  computeSamDetectionState,
  computeShipCrashDamage,
  createZeroDefenceConfig,
  evaluateMissionOutcome,
  getBarrageExhaustPalette,
  getTerrainHeight,
  getTotalDefenceCount,
  isFriendlyFireBlocked,
  normalizeAllyCount,
  normalizeDefenceConfig,
  pointHitsShipBox,
  resolveBarrageGuidanceTarget,
  resolvePlayerDestructionCinematic,
  selectIndependentAllyTarget,
  selectRandomAlliedSquadron,
  selectRandomEnemySquadron,
  stepBarrageCooldown,
  stepFlightKinematics,
  type FlightState,
} from './rules';
import {
  AIRCRAFT_CATALOG,
  AIRCRAFT_IDS,
  ALLY_AIRCRAFT_CATALOG,
  DEFENCE_SYSTEMS_CATALOG,
  DEFENCE_SYSTEM_IDS,
  ENEMY_AIRCRAFT_CATALOG,
  SKIN_KEYS,
  STANDARD_SKIN_KEYS,
  getSkinPalette,
  getWeatherOptionsForTheater,
} from './types';

function makeBaseFlight(): FlightState {
  return {
    pitch: 0,
    yaw: 0,
    roll: 0,
    pitchRate: 0,
    yawRate: 0,
    speed: 80,
    baseSpeed: 80,
    boostSpeed: 142,
    boostFuel: 100,
    gForce: 1.0,
  };
}

test('flight kinematics are strictly non-inverted (steerY +1 pitches nose UP)', () => {
  const start = makeBaseFlight();
  let state = start;
  for (let i = 0; i < 15; i++) {
    state = stepFlightKinematics(
      state,
      { steerX: 0, steerY: 1, boosting: false, sensitivity: 1.0, turbulence: 0, time: i * 0.016 },
      0.016
    );
  }
  assert.ok(state.pitch > 0.1, `Expected positive pitch when pulling UP, got ${state.pitch}`);
  assert.ok(state.gForce > 1.2, `Expected positive G-load on climb, got ${state.gForce}`);
});

test('afterburner boosts speed and consumes fuel, then recharges when released', () => {
  let state = makeBaseFlight();
  for (let i = 0; i < 40; i++) {
    state = stepFlightKinematics(
      state,
      { steerX: 0, steerY: 0, boosting: true, sensitivity: 1.0, turbulence: 0, time: i * 0.02 },
      0.02
    );
  }
  assert.ok(state.speed > 110, `Expected boosted speed > 110, got ${state.speed}`);
  assert.ok(state.boostFuel < 90, `Expected boost fuel consumption, got ${state.boostFuel}`);

  const fuelAfterBoost = state.boostFuel;
  state = stepFlightKinematics(
    state,
    { steerX: 0, steerY: 0, boosting: false, sensitivity: 1.0, turbulence: 0, time: 1.0 },
    0.05
  );
  assert.ok(state.boostFuel > fuelAfterBoost, 'Expected boost fuel to recharge when not boosting');
});

test('terrain height returns 0 for naval mode and elevated peaks for snow/desert', () => {
  assert.equal(getTerrainHeight(400, -300, 'naval', 'snow'), 0);
  assert.equal(getTerrainHeight(100, 100, 'air', 'city'), 0);
  const snowPeak = getTerrainHeight(700, 0, 'air', 'snow');
  assert.ok(snowPeak > 35, `Expected elevated snow terrain, got ${snowPeak}`);
});

test('ship bounding box collision and crash damage math', () => {
  assert.equal(pointHitsShipBox(10, 15, -20, 0, 0, 60, 250, 18.8), true);
  assert.equal(pointHitsShipBox(200, 15, 0, 0, 0, 60, 250, 18.8), false);
  assert.equal(computeShipCrashDamage('carrier', 500), 130);
  assert.equal(computeShipCrashDamage('warship', 300), 114);
});

test('missile lock-on progresses faster with autoLock enabled and caps at 1', () => {
  const autoRes = advanceLockProgress(0.5, true, 0.05);
  const manualRes = advanceLockProgress(0.5, false, 0.05);
  assert.ok(autoRes.progress > manualRes.progress);
  const completed = advanceLockProgress(0.98, true, 0.05);
  assert.equal(completed.progress, 1);
  assert.equal(completed.locked, true);
});

test('mission win and defeat evaluation for Air and Naval modes', () => {
  assert.equal(
    evaluateMissionOutcome({ gameMode: 'air', playerAlive: false, aliveEnemies: 2, aliveShips: 0 }),
    'gameover'
  );
  assert.equal(
    evaluateMissionOutcome({ gameMode: 'air', playerAlive: true, aliveEnemies: 0, aliveShips: 0 }),
    'victory'
  );
  assert.equal(
    evaluateMissionOutcome({ gameMode: 'naval', playerAlive: true, aliveEnemies: 3, aliveShips: 0 }),
    'victory'
  );
  assert.equal(
    evaluateMissionOutcome({ gameMode: 'naval', playerAlive: true, aliveEnemies: 0, aliveShips: 2 }),
    'ongoing'
  );
});

test('weather blending interpolates numeric values smoothly', () => {
  const res = blendWeatherNumbers(
    { fogDensity: 0.0002, rainIntensity: 0, turbulence: 0.1, waveScale: 1.0, sunIntensity: 1.8 },
    { fogDensity: 0.0006, rainIntensity: 1, turbulence: 0.9, waveScale: 2.0, sunIntensity: 0.8 },
    0.5
  );
  assert.ok(Math.abs(res.rainIntensity - 0.5) < 1e-6);
  assert.ok(Math.abs(res.waveScale - 1.5) < 1e-6);
  assert.ok(Math.abs(res.sunIntensity - 1.3) < 1e-6);
});

test('aircraft catalog provides all 16 fighter jets with 4 standard + 1 National Special Edition skin each (80 unique total)', () => {
  assert.deepEqual(AIRCRAFT_IDS, [
    'su30', 'su57', 'f35', 'f22', 'j20', 'a10',
    'mig35', 'rafale', 'tejas', 'su35', 'f15ex', 'kaan', 'gripen', 'f16', 'typhoon', 'j10',
  ]);
  assert.equal(STANDARD_SKIN_KEYS.length, 4);
  assert.equal(SKIN_KEYS.length, 5);
  assert.ok(SKIN_KEYS.includes('national'));
  const allSkinNames = new Set<string>();
  const nationalPatterns = new Set<string>();
  for (const id of AIRCRAFT_IDS) {
    const jet = AIRCRAFT_CATALOG[id];
    for (const key of SKIN_KEYS) {
      const palette = getSkinPalette(id, key);
      assert.ok(palette && palette.name.length > 0, `Expected skin palette for ${id}/${key}`);
      assert.equal(allSkinNames.has(palette.name), false, `Duplicate skin name ${palette.name}`);
      allSkinNames.add(palette.name);
      assert.equal(jet.skins[key], palette);
    }
    const nat = jet.skins.national;
    assert.equal(nat.isNationalSpecial, true);
    assert.ok(nat.flagId && nat.countryLabel);
    nationalPatterns.add(nat.pattern);
  }
  assert.equal(allSkinNames.size, 80);
  // Every single playable jet has its own unique national flag texture pattern
  assert.equal(nationalPatterns.size, 16);

  // Verify exact requested National Special Edition flag assignments for all 10 newly added aircraft
  assert.equal(AIRCRAFT_CATALOG.mig35.skins.national.flagId, 'russia');
  assert.equal(AIRCRAFT_CATALOG.rafale.skins.national.flagId, 'france');
  assert.equal(AIRCRAFT_CATALOG.tejas.skins.national.flagId, 'india');
  assert.equal(AIRCRAFT_CATALOG.su35.skins.national.flagId, 'russia');
  assert.equal(AIRCRAFT_CATALOG.f15ex.skins.national.flagId, 'usa');
  assert.equal(AIRCRAFT_CATALOG.kaan.skins.national.flagId, 'turkey');
  assert.equal(AIRCRAFT_CATALOG.gripen.skins.national.flagId, 'sweden');
  assert.equal(AIRCRAFT_CATALOG.f16.skins.national.flagId, 'usa');
  assert.equal(AIRCRAFT_CATALOG.typhoon.skins.national.flagId, 'eu');
  assert.equal(AIRCRAFT_CATALOG.j10.skins.national.flagId, 'china');
});

test('aircraft agility multiplier scales pitch rate and roll rate distinctly across jets', () => {
  const f22Handling = AIRCRAFT_CATALOG.f22.handling;
  const a10Handling = AIRCRAFT_CATALOG.a10.handling;
  let f22State = makeBaseFlight();
  let a10State = makeBaseFlight();

  for (let i = 0; i < 12; i++) {
    f22State = stepFlightKinematics(
      f22State,
      {
        steerX: 1,
        steerY: 1,
        boosting: false,
        sensitivity: 1.0,
        turbulence: 0,
        time: i * 0.016,
        agilityMul: f22Handling.agilityMul,
        rollMul: f22Handling.rollMul,
      },
      0.016
    );
    a10State = stepFlightKinematics(
      a10State,
      {
        steerX: 1,
        steerY: 1,
        boosting: false,
        sensitivity: 1.0,
        turbulence: 0,
        time: i * 0.016,
        agilityMul: a10Handling.agilityMul,
        rollMul: a10Handling.rollMul,
      },
      0.016
    );
  }
  assert.ok(f22State.pitch > a10State.pitch, 'Expected F-22 to pitch faster than A-10');
});

test('theater weather selector exposes snowfall on snow map and sandstorm on desert map', () => {
  const snowOpts = getWeatherOptionsForTheater('air', 'snow');
  assert.ok(snowOpts.includes('light_snow') && snowOpts.includes('heavy_snow'));

  const desertOpts = getWeatherOptionsForTheater('air', 'desert');
  assert.ok(desertOpts.includes('light_wind') && desertOpts.includes('sandstorm'));

  const navalOpts = getWeatherOptionsForTheater('naval', 'snow');
  assert.ok(navalOpts.includes('storm') && !navalOpts.includes('heavy_snow'));
});

test('military defence catalog contains all 8 realistic air defence systems with valid configs', () => {
  assert.equal(DEFENCE_SYSTEM_IDS.length, 8);
  for (const id of DEFENCE_SYSTEM_IDS) {
    const spec = DEFENCE_SYSTEMS_CATALOG[id];
    assert.ok(spec && spec.name.length > 0 && spec.country.length > 0);
    assert.ok(spec.imagePath.startsWith('/src/assets/images/sam_') && spec.imagePath.endsWith('.jpg'));
    assert.ok(spec.rangeM >= 900 && spec.cooldownSec > 4 && spec.maxHp >= 140);
  }

  const clamped = normalizeDefenceConfig({ s400: 9, akash: -2, patriot: 2.4, nasams: 3 });
  assert.equal(clamped.s400, 3);
  assert.equal(clamped.akash, 0);
  assert.equal(clamped.patriot, 2);
  assert.equal(clamped.nasams, 3);
  assert.equal(getTotalDefenceCount(clamped), 8);

  const zeroed = createZeroDefenceConfig();
  assert.equal(getTotalDefenceCount(zeroed), 0);
});

test('international enemy fighter catalog has all 19 aircraft and randomizes 1..20 squadrons with variety', () => {
  assert.equal(ENEMY_AIRCRAFT_CATALOG.length, 19);
  const uniqueIds = new Set(ENEMY_AIRCRAFT_CATALOG.map((a) => a.id));
  assert.equal(uniqueIds.size, 19);

  // Deterministic LCG rng
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const fullSquad = selectRandomEnemySquadron(19, rng);
  assert.equal(fullSquad.length, 19);
  assert.equal(new Set(fullSquad.map((j) => j.id)).size, 19, '19-jet squadron should include all 19 distinct international jets');

  const maxSquad = selectRandomEnemySquadron(25, rng);
  assert.equal(maxSquad.length, MAX_ENEMY_COUNT);

  const minSquad = selectRandomEnemySquadron(0, rng);
  assert.equal(minSquad.length, MIN_ENEMY_COUNT);
});

test('barrage missile 10-second cooldown and strict target-lock vs unguided launch rules', () => {
  assert.equal(BARRAGE_COOLDOWN_SEC, 10.0);
  assert.equal(BARRAGE_MISSILE_COUNT, 5);
  assert.equal(canTriggerBarrage(0), true);
  assert.equal(canTriggerBarrage(4.2), false);

  let cd = BARRAGE_COOLDOWN_SEC;
  cd = stepBarrageCooldown(cd, 3.5);
  assert.ok(Math.abs(cd - 6.5) < 1e-6);
  cd = stepBarrageCooldown(cd, 10);
  assert.equal(cd, 0);
  assert.equal(canTriggerBarrage(cd), true);

  // Strict target-lock guidance: guided ONLY if confirmed locked AND target alive
  const enemy = { id: 1, alive: true };
  assert.equal(resolveBarrageGuidanceTarget(true, enemy), enemy);
  assert.equal(resolveBarrageGuidanceTarget(false, enemy), null, 'Must fire unguided when NOT locked');
  assert.equal(resolveBarrageGuidanceTarget(true, { id: 1, alive: false }), null, 'Must fire unguided when target is dead');
  assert.equal(resolveBarrageGuidanceTarget(true, null), null, 'Must fire unguided when no target');
});

test('Military Base victory requires destroying EVERY enemy fighter jet AND EVERY active ground SAM system', () => {
  // All jets gone, SAMs remain -> ongoing
  assert.equal(
    evaluateMissionOutcome({ gameMode: 'air', map: 'base', playerAlive: true, aliveEnemies: 0, aliveShips: 0, aliveSams: 2 }),
    'ongoing'
  );
  // All SAMs gone, jets remain -> ongoing
  assert.equal(
    evaluateMissionOutcome({ gameMode: 'air', map: 'base', playerAlive: true, aliveEnemies: 1, aliveShips: 0, aliveSams: 0 }),
    'ongoing'
  );
  // Both jets and SAMs completely destroyed -> victory
  assert.equal(
    evaluateMissionOutcome({ gameMode: 'air', map: 'base', playerAlive: true, aliveEnemies: 0, aliveShips: 0, aliveSams: 0 }),
    'victory'
  );

  const midStatus = computeMilitaryBaseObjectiveStatus(3, 2);
  assert.equal(midStatus.totalRemaining, 5);
  assert.equal(midStatus.complete, false);

  const doneStatus = computeMilitaryBaseObjectiveStatus(0, 0);
  assert.equal(doneStatus.totalRemaining, 0);
  assert.equal(doneStatus.complete, true);
  assert.equal(doneStatus.statusText, 'MISSION COMPLETED');

  const score = computeMissionScore({ kills: 6, samsDestroyed: 5, missionTime: 90, victory: true });
  assert.ok(score > 6000);
});

test('allied squadron selection (0..20), 10s missile cooldown, friendly-fire immunity, and Military Base SAM exclusion rules', () => {
  assert.equal(MIN_ALLY_COUNT, 0);
  assert.equal(MAX_ALLY_COUNT, 20);
  assert.equal(ALLY_MISSILE_COOLDOWN_SEC, 10.0);
  assert.equal(normalizeAllyCount(-5), 0);
  assert.equal(normalizeAllyCount(27), 20);
  assert.equal(selectRandomAlliedSquadron(0).length, 0);
  assert.ok(ALLY_AIRCRAFT_CATALOG.some((a) => a.id === 'a10'));

  let seed = 99;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const allies = selectRandomAlliedSquadron(12, rng);
  assert.equal(allies.length, 12);
  assert.equal(new Set(allies.map((a) => a.id)).size, 12, 'Allied squadron should have high visual diversity');

  // Complete friendly-fire protection
  assert.equal(isFriendlyFireBlocked('player', 'ally'), true);
  assert.equal(isFriendlyFireBlocked('ally', 'player'), true);
  assert.equal(isFriendlyFireBlocked('ally', 'ally'), true);
  assert.equal(isFriendlyFireBlocked('player', 'enemy'), false);
  assert.equal(isFriendlyFireBlocked('enemy', 'ally'), false);
  assert.equal(isFriendlyFireBlocked('sam', 'ally'), false);

  // Allied targeting constraints
  assert.equal(canAllyAttackTarget({ targetType: 'sam', gameMode: 'air', map: 'base' }), false, 'Allies must NEVER attack SAM systems');
  assert.equal(canAllyAttackTarget({ targetType: 'jet', gameMode: 'air', map: 'base' }), true);
  assert.equal(canAllyAttackTarget({ targetType: 'ship', gameMode: 'naval', map: 'snow' }), true);
  assert.equal(canAllyAttackTarget({ targetType: 'ship', gameMode: 'air', map: 'snow' }), false);
  assert.equal(canAllyAttackTarget({ targetType: 'player', gameMode: 'air', map: 'snow' }), false);
  assert.equal(canAllyAttackTarget({ targetType: 'ally', gameMode: 'air', map: 'snow' }), false);

  // Independent allied target distribution spreads allies across different targets & excludes SAMs
  const baseCandidates = [
    { key: 'sam_1', targetType: 'sam' as const, alive: true, distance: 120 },
    { key: 'jet_1', targetType: 'jet' as const, alive: true, distance: 500 },
    { key: 'jet_2', targetType: 'jet' as const, alive: true, distance: 560 },
  ];
  const assigned = new Map<string, number>();
  const pick1 = selectIndependentAllyTarget({
    candidates: baseCandidates,
    allyId: 1,
    assignedCounts: assigned,
    gameMode: 'air',
    map: 'base',
  });
  assert.ok(pick1 && pick1.targetType === 'jet', 'Allies on Military Base must skip closer SAMs and pick enemy jet');
  assigned.set(pick1.key, 1);
  const pick2 = selectIndependentAllyTarget({
    candidates: baseCandidates,
    allyId: 2,
    assignedCounts: assigned,
    gameMode: 'air',
    map: 'base',
  });
  assert.ok(pick2 && pick2.key !== pick1.key, 'Second independent ally should spread to another enemy jet');

  // Naval Strike independent targeting includes both jets and ships
  const navalCandidates = [
    { key: 'jet_1', targetType: 'jet' as const, alive: true, distance: 650 },
    { key: 'ship_1', targetType: 'ship' as const, alive: true, distance: 700 },
  ];
  const navalAssigned = new Map<string, number>([['jet_1', 2]]);
  const navalPick = selectIndependentAllyTarget({
    candidates: navalCandidates,
    allyId: 3,
    assignedCounts: navalAssigned,
    gameMode: 'naval',
    map: 'snow',
  });
  assert.equal(navalPick?.key, 'ship_1', 'Allies in Naval Strike should independently attack ships/carriers as well as jets');
});

test('Barrage exhaust palette uses natural orange rocket flames and day/night atmospheric smoke', () => {
  const day = getBarrageExhaustPalette('day');
  const night = getBarrageExhaustPalette('night');
  assert.equal(day.outerFlameHex, 0xf97316, 'Barrage flame should be natural rocket orange (not cyan/neon)');
  assert.notEqual(day.outerFlameHex, 0x38bdf8);
  assert.ok(day.fireTones.length >= 3);
  assert.ok(day.smokeTones.length >= 3);
  assert.ok(day.ignitionSmokeHex > night.ignitionSmokeHex, 'Daytime smoke should be brighter than nighttime smoke');
});

test('SAM detection envelope distinguishes clear, tracking, and firing states', () => {
  assert.equal(computeSamDetectionState(2200, 1500, 140), 'clear');
  assert.equal(computeSamDetectionState(1650, 1500, 140), 'tracking');
  assert.equal(computeSamDetectionState(1100, 1500, 140), 'firing_envelope');
  assert.equal(computeSamDetectionState(1100, 1500, 8), 'tracking');
});

test('player destruction cinematic routing is consistent across Air Combat, Military Base, and Naval Strike', () => {
  // Air Combat -> Enemy fighter jet -> jet crash + ground crater
  assert.deepEqual(
    resolvePlayerDestructionCinematic({ gameMode: 'air', killerKind: 'jet' }),
    { cinematicType: 'jet', impactSurface: 'ground', killerLabel: 'ENEMY FIGHTER' }
  );

  // Military Base -> Ground-based SAM defence system -> sam_kill + ground crater
  assert.deepEqual(
    resolvePlayerDestructionCinematic({ gameMode: 'air', killerKind: 'sam' }),
    { cinematicType: 'sam_kill', impactSurface: 'ground', killerLabel: 'GROUND AIR DEFENCE' }
  );

  // Naval Strike -> Enemy fighter jet, Warship, Aircraft Carrier -> jet ocean crash + water splash
  assert.deepEqual(
    resolvePlayerDestructionCinematic({ gameMode: 'naval', killerKind: 'jet' }),
    { cinematicType: 'jet', impactSurface: 'ocean', killerLabel: 'ENEMY FIGHTER' }
  );
  assert.deepEqual(
    resolvePlayerDestructionCinematic({ gameMode: 'naval', killerKind: 'warship' }),
    { cinematicType: 'jet', impactSurface: 'ocean', killerLabel: 'ENEMY WARSHIP' }
  );
  assert.deepEqual(
    resolvePlayerDestructionCinematic({ gameMode: 'naval', killerKind: 'carrier' }),
    { cinematicType: 'jet', impactSurface: 'ocean', killerLabel: 'ENEMY AIRCRAFT CARRIER' }
  );
});

test('SAM shootdown replay switches immediately from crisp launcher liftoff into missile chase', () => {
  assert.ok(SAM_REPLAY_TIMING.focusSec > 0.4 && SAM_REPLAY_TIMING.focusSec <= 0.9);
  assert.ok(SAM_REPLAY_TIMING.launchLiftoffSec > 0.25 && SAM_REPLAY_TIMING.launchLiftoffSec <= 0.6);
  assert.ok(SAM_REPLAY_TIMING.chaseSec >= 1.4);
});



