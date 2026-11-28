import {
  ALLY_AIRCRAFT_CATALOG,
  DEFENCE_SYSTEM_IDS,
  ENEMY_AIRCRAFT_CATALOG,
  type AirMap,
  type DefenceConfig,
  type DefenceSystemId,
  type EnemyAircraftSpec,
  type GameMode,
  type WeatherProfile,
} from './types';

export interface FlightInput {
  steerX: number; // -1 (left) to +1 (right)
  steerY: number; // -1 (dive) to +1 (climb) — strictly non-inverted
  boosting: boolean;
  sensitivity: number;
  turbulence: number; // 0..1
  time: number;
  agilityMul?: number; // aircraft pitch/yaw turn multiplier (default 1.0)
  rollMul?: number;    // aircraft banking multiplier (default 1.0)
}

export interface FlightState {
  pitch: number;      // radians, + = nose up
  yaw: number;        // radians
  roll: number;       // radians, banking
  pitchRate: number;  // rad/s
  yawRate: number;    // rad/s
  speed: number;      // units/s
  baseSpeed: number;
  boostSpeed: number;
  boostFuel: number;  // 0..100
  gForce: number;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Deterministic terrain elevation function shared between terrain generation,
 * flight floor clamping, AI navigation, and crash impact detection.
 */
export function getTerrainHeight(x: number, z: number, gameMode: GameMode, map: AirMap): number {
  if (gameMode === 'naval') return 0;

  if (map === 'city' || map === 'base') {
    const dist = Math.hypot(x, z);
    if (dist > 1550) {
      const edge = (dist - 1550) * 0.16;
      const bump = Math.sin(x * 0.004) * Math.cos(z * 0.004) * 90;
      return Math.max(0, edge + Math.abs(bump) * 0.6);
    }
    return 0;
  }

  if (map === 'snow') {
    const n1 = Math.sin(x * 0.0022) * Math.cos(z * 0.0022) * 185;
    const n2 = Math.sin(x * 0.0061 + 1.4) * Math.sin(z * 0.0053) * 85;
    const n3 = Math.abs(Math.sin(x * 0.0011 - z * 0.0013)) * 140;
    return Math.max(0, 35 + n1 + n2 + n3);
  }

  if (map === 'desert') {
    const d1 = Math.sin(x * 0.0025 + z * 0.0012) * 55;
    const d2 = Math.cos(x * 0.0055 - z * 0.0045) * 28;
    const mesaRaw = Math.sin(x * 0.0015) * Math.cos(z * 0.0018);
    const mesa = mesaRaw > 0.62 ? (mesaRaw - 0.62) * 320 : 0;
    return Math.max(0, 35 + d1 + d2 + mesa);
  }

  return 0;
}

/**
 * Realistic fighter flight kinematics with angular momentum, exponential damping,
 * energy bleed in hard turns, gravity climb/dive coupling, and atmospheric turbulence.
 * Strictly non-inverted: positive steerY pitches nose UP (+pitch).
 */
export function stepFlightKinematics(state: FlightState, input: FlightInput, dt: number): FlightState {
  const safeDt = clamp(dt, 0, 0.05);
  const sens = clamp(input.sensitivity, 0.4, 2.0);
  const sx = clamp(input.steerX, -1, 1);
  const sy = clamp(input.steerY, -1, 1);
  const agi = clamp(input.agilityMul ?? 1.0, 0.75, 1.35);
  const rollM = clamp(input.rollMul ?? 1.0, 0.75, 1.35);

  const canBoost = input.boosting && state.boostFuel > 1.5;
  const boostFuel = canBoost
    ? Math.max(0, state.boostFuel - 27 * safeDt)
    : Math.min(100, state.boostFuel + 14.5 * safeDt);

  // Subtle storm/weather atmospheric buffeting
  const gustPitch = input.turbulence > 0.02
    ? Math.sin(input.time * 3.7) * Math.cos(input.time * 2.1) * 0.12 * input.turbulence
    : 0;
  const gustYaw = input.turbulence > 0.02
    ? Math.sin(input.time * 2.9 + 1.3) * 0.09 * input.turbulence
    : 0;

  // Target angular velocities (non-inverted: +sy => +pitchRate)
  const speedAuthority = clamp(state.speed / state.baseSpeed, 0.72, 1.35);
  const targetPitchRate = sy * 1.32 * sens * agi * (0.85 + 0.15 * speedAuthority) + gustPitch;
  const targetYawRate = -sx * 1.48 * sens * agi * (0.85 + 0.15 * speedAuthority) + gustYaw;

  // Angular inertia & smooth exponential damping
  const pitchRate = damp(state.pitchRate, targetPitchRate, 8.2 * agi, safeDt);
  const yawRate = damp(state.yawRate, targetYawRate, 7.6 * agi, safeDt);

  const pitch = clamp(state.pitch + pitchRate * safeDt, -1.16, 1.16);
  const yaw = state.yaw + yawRate * safeDt;

  // Responsive banking tied to yaw rate and horizontal input
  const targetRoll = clamp(-sx * 0.92 * rollM - yawRate * 0.12, -1.18, 1.18);
  const roll = damp(state.roll, targetRoll, 7.2 * rollM, safeDt);

  // Energy bleed on hard turns + gravity dive/climb acceleration
  const turnLoad = Math.hypot(pitchRate, yawRate);
  const gravityAccel = -Math.sin(pitch) * 18.5;
  const turnDrag = turnLoad * turnLoad * 3.8;
  const desiredSpeed = (canBoost ? state.boostSpeed : state.baseSpeed) + gravityAccel * 0.65 - turnDrag;
  const clampedTargetSpeed = clamp(desiredSpeed, state.baseSpeed * 0.68, state.boostSpeed * 1.12);
  const speed = damp(state.speed, clampedTargetSpeed, canBoost ? 4.4 : 2.6, safeDt);

  // Realistic G-load computation (1G level flight + centrifugal turn load)
  const centripetalG = (turnLoad * speed) / 48;
  const targetG = clamp(Math.cos(pitch) + centripetalG + (sy > 0 ? sy * 1.6 : sy * 0.9), -2.5, 9.2);
  const gForce = damp(state.gForce, targetG, 6.5, safeDt);

  return {
    ...state,
    pitch,
    yaw,
    roll,
    pitchRate,
    yawRate,
    speed,
    boostFuel,
    gForce,
  };
}

/**
 * 3D bounding-box hit test for warships and aircraft carriers.
 */
export function pointHitsShipBox(
  px: number,
  py: number,
  pz: number,
  shipX: number,
  shipZ: number,
  width: number,
  length: number,
  deckY: number,
  pad = 6
): boolean {
  return (
    Math.abs(px - shipX) < width * 0.55 + pad &&
    Math.abs(pz - shipZ) < length * 0.52 + pad &&
    py >= -2 &&
    py <= deckY + 28 + pad
  );
}

/**
 * Calculates heavy crash damage dealt when a burning downed fighter jet
 * slams directly onto a warship or aircraft carrier deck.
 */
export function computeShipCrashDamage(kind: 'carrier' | 'warship', maxHp: number): number {
  return kind === 'carrier' ? Math.round(maxHp * 0.26) : Math.round(maxHp * 0.38);
}

/**
 * Computes homing missile lock-on progress rate and completion state.
 */
export function advanceLockProgress(
  current: number,
  autoLock: boolean,
  dt: number
): { progress: number; locked: boolean } {
  const rate = autoLock ? 1.45 : 0.95;
  const next = clamp(current + rate * clamp(dt, 0, 0.05), 0, 1);
  return { progress: next, locked: next >= 1 };
}

/**
 * Evaluates mission completion across Air Combat, Military Base, and Naval Strike modes.
 * Military Base strictly requires destroying EVERY enemy fighter jet AND EVERY active ground SAM system.
 */
export function evaluateMissionOutcome(params: {
  gameMode: GameMode;
  map?: AirMap;
  playerAlive: boolean;
  aliveEnemies: number;
  aliveShips: number;
  aliveSams?: number;
}): 'ongoing' | 'victory' | 'gameover' {
  if (!params.playerAlive) return 'gameover';
  if (params.gameMode === 'naval') {
    return params.aliveShips <= 0 ? 'victory' : 'ongoing';
  }
  if (params.map === 'base') {
    const samsLeft = params.aliveSams ?? 0;
    return params.aliveEnemies <= 0 && samsLeft <= 0 ? 'victory' : 'ongoing';
  }
  return params.aliveEnemies <= 0 ? 'victory' : 'ongoing';
}

export function computeMilitaryBaseObjectiveStatus(aliveEnemies: number, aliveSams: number): {
  enemiesRemaining: number;
  samsRemaining: number;
  totalRemaining: number;
  complete: boolean;
  statusText: string;
} {
  const enemiesRemaining = Math.max(0, Math.round(aliveEnemies));
  const samsRemaining = Math.max(0, Math.round(aliveSams));
  const totalRemaining = enemiesRemaining + samsRemaining;
  const complete = totalRemaining === 0;
  let statusText = 'ACTIVE COMBAT';
  if (complete) {
    statusText = 'MISSION COMPLETED';
  } else if (enemiesRemaining === 0 && samsRemaining > 0) {
    statusText = 'CLEAR GROUND DEFENCES';
  } else if (samsRemaining === 0 && enemiesRemaining > 0) {
    statusText = 'CLEAR HOSTILE JETS';
  }
  return { enemiesRemaining, samsRemaining, totalRemaining, complete, statusText };
}

export function computeMissionScore(params: {
  kills: number;
  samsDestroyed?: number;
  shipsSunk?: number;
  barrageKills?: number;
  alliesSurvived?: number;
  missionTime: number;
  victory: boolean;
}): number {
  const jetPts = Math.max(0, params.kills) * 500;
  const samPts = Math.max(0, params.samsDestroyed ?? 0) * 650;
  const shipPts = Math.max(0, params.shipsSunk ?? 0) * 1200;
  const barrageBonus = Math.max(0, params.barrageKills ?? 0) * 200;
  const allyBonus = Math.max(0, params.alliesSurvived ?? 0) * 150;
  const victoryBonus = params.victory ? 1500 : 0;
  const speedBonus = params.victory ? Math.max(0, Math.round(900 - params.missionTime * 2.5)) : 0;
  return jetPts + samPts + shipPts + barrageBonus + allyBonus + victoryBonus + speedBonus;
}

/**
 * Interpolates numeric parameters between two weather presets.
 */
export function blendWeatherNumbers(
  from: Pick<WeatherProfile, 'fogDensity' | 'rainIntensity' | 'turbulence' | 'waveScale' | 'sunIntensity'>,
  to: Pick<WeatherProfile, 'fogDensity' | 'rainIntensity' | 'turbulence' | 'waveScale' | 'sunIntensity'>,
  alpha: number
) {
  const t = clamp(alpha, 0, 1);
  return {
    fogDensity: from.fogDensity + (to.fogDensity - from.fogDensity) * t,
    rainIntensity: from.rainIntensity + (to.rainIntensity - from.rainIntensity) * t,
    turbulence: from.turbulence + (to.turbulence - from.turbulence) * t,
    waveScale: from.waveScale + (to.waveScale - from.waveScale) * t,
    sunIntensity: from.sunIntensity + (to.sunIntensity - from.sunIntensity) * t,
  };
}

export const BARRAGE_COOLDOWN_SEC = 10.0;
export const BARRAGE_MISSILE_COUNT = 5;
export const MIN_ENEMY_COUNT = 1;
export const MAX_ENEMY_COUNT = 20;
export const MIN_ALLY_COUNT = 0;
export const MAX_ALLY_COUNT = 20;
export const ALLY_MISSILE_COOLDOWN_SEC = 10.0;

export function normalizeAllyCount(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return clamp(Math.round(raw), MIN_ALLY_COUNT, MAX_ALLY_COUNT);
}

/**
 * Randomly selects 0..20 diverse allied fighter aircraft across playable & international models.
 */
export function selectRandomAlliedSquadron(
  requestedCount: number,
  rng: () => number = Math.random
): EnemyAircraftSpec[] {
  const count = normalizeAllyCount(requestedCount);
  if (count <= 0) return [];
  const result: EnemyAircraftSpec[] = [];
  let deck: EnemyAircraftSpec[] = [];

  const refillDeck = () => {
    deck = [...ALLY_AIRCRAFT_CATALOG];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
  };

  refillDeck();
  for (let i = 0; i < count; i++) {
    if (deck.length === 0) refillDeck();
    result.push(deck.pop()!);
  }
  return result;
}

/**
 * Strict Barrage guidance rule:
 * - Guided ONLY when a confirmed target lock is active AND the locked target is alive.
 * - Without confirmed lock, returns null so all 5 Barrage missiles fire unguided straight forward.
 */
export function resolveBarrageGuidanceTarget<T extends { alive: boolean }>(
  locked: boolean,
  lockTarget: T | null
): T | null {
  if (!locked || !lockTarget || !lockTarget.alive) return null;
  return lockTarget;
}

/**
 * Realistic solid-propellant rocket exhaust flame & day/night-balanced smoke palette
 * specifically for the 5-missile Barrage weapon.
 */
export function getBarrageExhaustPalette(timeOfDay: 'day' | 'night'): {
  outerFlameHex: number;
  innerCoreHex: number;
  fireTones: readonly number[];
  smokeTones: readonly number[];
  ignitionSmokeHex: number;
} {
  if (timeOfDay === 'night') {
    return {
      outerFlameHex: 0xf97316,
      innerCoreHex: 0xffb85c,
      fireTones: [0xffc46b, 0xffd180, 0xffb347],
      smokeTones: [0x9aa6b4, 0x8c99a8, 0x7e8c9c],
      ignitionSmokeHex: 0x929fae,
    };
  }
  return {
    outerFlameHex: 0xf97316,
    innerCoreHex: 0xffb85c,
    fireTones: [0xffc46b, 0xffd180, 0xffb347],
    smokeTones: [0xf0f4f8, 0xe4ecf4, 0xd8e2ec],
    ignitionSmokeHex: 0xecf2f8,
  };
}

/**
 * Allied AI targeting rules:
 * - Allies NEVER attack the player or other allied jets.
 * - Allies NEVER attack ground-based air defence (SAM) systems on Military Base (or anywhere).
 * - Allies engage enemy fighter jets in all modes and enemy ships/carriers in Naval Strike mode.
 */
export function canAllyAttackTarget(params: {
  targetType: 'jet' | 'ship' | 'sam' | 'player' | 'ally';
  gameMode: GameMode;
  map: AirMap;
}): boolean {
  if (params.targetType === 'player' || params.targetType === 'ally') return false;
  if (params.targetType === 'sam') return false;
  if (params.targetType === 'jet') return true;
  if (params.targetType === 'ship') return params.gameMode === 'naval';
  return false;
}

/**
 * Independent allied target selector:
 * Evaluates all eligible hostile targets (never SAMs, never friendlies) and balances distance
 * against how many other allies are already assigned to that target so the squadron spreads
 * naturally across enemy jets, carriers, and warships instead of clumping together.
 */
export function selectIndependentAllyTarget<
  T extends { key: string; targetType: 'jet' | 'ship' | 'sam'; alive: boolean; distance: number }
>(params: {
  candidates: readonly T[];
  allyId: number;
  assignedCounts: ReadonlyMap<string, number>;
  currentTargetKey?: string | null;
  gameMode: GameMode;
  map: AirMap;
}): T | null {
  let best: T | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < params.candidates.length; i++) {
    const c = params.candidates[i];
    if (!c.alive) continue;
    if (!canAllyAttackTarget({ targetType: c.targetType, gameMode: params.gameMode, map: params.map })) {
      continue;
    }

    const assigned = params.assignedCounts.get(c.key) ?? 0;
    // Spread penalty keeps allies distributed across different enemies & ships
    const crowdPenalty = assigned * 420;
    // Slight deterministic per-ally tie-break so allies fan out across different targets
    const spreadJitter = ((params.allyId * 73 + i * 37) % 11) * 28;
    // Hysteresis bonus prevents rapid jittery switching when already committed
    const stickyBonus = params.currentTargetKey && c.key === params.currentTargetKey ? -140 : 0;
    // In Naval Strike, allow both airborne enemy jets and carriers/warships to be engaged smoothly
    const typeBias = params.gameMode === 'naval' && c.targetType === 'jet' ? -90 : 0;

    const score = c.distance + crowdPenalty + spreadJitter + stickyBonus + typeBias;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return best;
}

/**
 * Complete friendly-fire protection between player and allied squadron.
 */
export function isFriendlyFireBlocked(
  shooterTeam: 'player' | 'ally' | 'enemy' | 'sam',
  targetTeam: 'player' | 'ally' | 'enemy' | 'sam'
): boolean {
  const shooterFriendly = shooterTeam === 'player' || shooterTeam === 'ally';
  const targetFriendly = targetTeam === 'player' || targetTeam === 'ally';
  return shooterFriendly && targetFriendly;
}

export function normalizeDefenceConfig(
  raw: Partial<Record<DefenceSystemId, number>> | undefined
): DefenceConfig {
  const out = {} as DefenceConfig;
  for (const id of DEFENCE_SYSTEM_IDS) {
    const val = raw?.[id];
    out[id] = typeof val === 'number' && Number.isFinite(val) ? clamp(Math.round(val), 0, 3) : 0;
  }
  return out;
}

export function getTotalDefenceCount(cfg: DefenceConfig): number {
  let total = 0;
  for (const id of DEFENCE_SYSTEM_IDS) {
    total += clamp(Math.round(cfg[id] ?? 0), 0, 3);
  }
  return total;
}

export function createZeroDefenceConfig(): DefenceConfig {
  const out = {} as DefenceConfig;
  for (const id of DEFENCE_SYSTEM_IDS) out[id] = 0;
  return out;
}

/**
 * Randomly selects an international squadron of 1..20 fighter aircraft from all 16
 * real-world platforms, using a Fisher-Yates shuffled deck so missions get strong variety
 * instead of repeating only one or two aircraft types.
 */
export function selectRandomEnemySquadron(
  requestedCount: number,
  rng: () => number = Math.random
): EnemyAircraftSpec[] {
  const count = clamp(Math.round(requestedCount), MIN_ENEMY_COUNT, MAX_ENEMY_COUNT);
  const result: EnemyAircraftSpec[] = [];
  let deck: EnemyAircraftSpec[] = [];

  const refillDeck = () => {
    deck = [...ENEMY_AIRCRAFT_CATALOG];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
  };

  refillDeck();
  for (let i = 0; i < count; i++) {
    if (deck.length === 0) refillDeck();
    result.push(deck.pop()!);
  }
  return result;
}

export function stepBarrageCooldown(remainingSec: number, dt: number): number {
  if (remainingSec <= 0) return 0;
  return Math.max(0, remainingSec - Math.max(0, dt));
}

export function canTriggerBarrage(remainingCooldownSec: number): boolean {
  return remainingCooldownSec <= 0.001;
}

export function computeSamDetectionState(
  distToPlayer: number,
  rangeM: number,
  playerAltitude: number
): 'clear' | 'tracking' | 'firing_envelope' {
  if (distToPlayer > rangeM * 1.18) return 'clear';
  if (distToPlayer <= rangeM && playerAltitude >= 12) return 'firing_envelope';
  return 'tracking';
}

export type PlayerKillerKind = 'jet' | 'warship' | 'carrier' | 'sam' | 'terrain';

/**
 * Timing constants for the Military Base SAM shootdown cinematic:
 * - Opening focus directly on the exact firing SAM defence battery
 * - Crisp booster ignition & rail liftoff directly out of the launcher
 * - Immediate camera switch onto the launched missile chasing the target aircraft
 */
export const SAM_REPLAY_TIMING = {
  focusSec: 0.72,
  launchLiftoffSec: 0.48,
  chaseSec: 1.55,
  impactBeatSec: 0.85,
  craterHoldSec: 2.4,
} as const;

/**
 * Ensures consistent player destruction cinematic routing across all game modes and enemy sources:
 * - Military Base SAM -> 'sam_kill' cinematic with ground burning crater
 * - Naval Strike (Enemy Jet / Warship / Aircraft Carrier) -> 'jet' crash cinematic with ocean water splash
 * - Air Combat & Military Base (Enemy Jet / Terrain) -> 'jet' crash cinematic with ground burning crater
 */
export function resolvePlayerDestructionCinematic(params: {
  gameMode: GameMode;
  killerKind: PlayerKillerKind;
}): {
  cinematicType: 'sam_kill' | 'jet';
  impactSurface: 'ground' | 'ocean';
  killerLabel: string;
} {
  if (params.killerKind === 'sam') {
    return {
      cinematicType: 'sam_kill',
      impactSurface: 'ground',
      killerLabel: 'GROUND AIR DEFENCE',
    };
  }
  const impactSurface: 'ground' | 'ocean' = params.gameMode === 'naval' ? 'ocean' : 'ground';
  let killerLabel = 'ENEMY FIGHTER';
  if (params.killerKind === 'carrier') killerLabel = 'ENEMY AIRCRAFT CARRIER';
  else if (params.killerKind === 'warship') killerLabel = 'ENEMY WARSHIP';
  else if (params.killerKind === 'terrain') killerLabel = 'STRUCTURAL IMPACT';

  return {
    cinematicType: 'jet',
    impactSurface,
    killerLabel,
  };
}

