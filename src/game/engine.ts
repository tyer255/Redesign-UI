import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AIRCRAFT_CATALOG,
  DEFAULT_CONFIG,
  DEFENCE_SYSTEMS_CATALOG,
  DEFENCE_SYSTEM_IDS,
  DIFFICULTY_PARAMS,
  ENEMY_AIRCRAFT_CATALOG,
  NAVAL_DIFF_PARAMS,
  WEATHER_PRESETS,
  getWeatherOptionsForTheater,
  type AircraftId,
  type AppPhase,
  type CameraMode,
  type CinemaUIState,
  type DefenceSystemId,
  type EnemyAircraftSpec,
  type GameConfig,
  type HudRefs,
  type RunSummary,
  type SkinKey,
  type TimeOfDay,
  type WeatherMode,
} from './types';
import {
  ALLY_MISSILE_COOLDOWN_SEC,
  BARRAGE_COOLDOWN_SEC,
  BARRAGE_MISSILE_COUNT,
  SAM_REPLAY_TIMING,
  advanceLockProgress,
  canAllyAttackTarget,
  clamp,
  computeMilitaryBaseObjectiveStatus,
  computeMissionScore,
  computeSamDetectionState,
  computeShipCrashDamage,
  damp,
  evaluateMissionOutcome,
  getBarrageExhaustPalette,
  getTerrainHeight,
  isFriendlyFireBlocked,
  normalizeAllyCount,
  pointHitsShipBox,
  resolveBarrageGuidanceTarget,
  resolvePlayerDestructionCinematic,
  selectIndependentAllyTarget,
  selectRandomAlliedSquadron,
  selectRandomEnemySquadron,
  stepBarrageCooldown,
  stepFlightKinematics,
  type FlightState,
  type PlayerKillerKind,
} from './rules';
import { SoundEngine } from './sound';
import {
  createBuildingTexture,
  createMoonTexture,
  createNightSkyTexture,
  createRadialSpriteTexture,
  createSandTexture,
  createSkyGradientTexture,
  createSnowflakeTexture,
} from './textures';
import { createEnemyJet, type EnemyJetRig } from './models/aircraft';
import { createPlayableJet, type PlayableJetRig } from './models/playableJets';
import { createCarrierModel, createWarshipModel, type ShipModelRig } from './models/ships';
import { createDefenceSystemModel, type DefenceSystemRig } from './models/defenceSystems';
import { buildMilitaryBaseWorld, getMilitaryDefencePlacementSlots } from './militaryBase';
import { buildDesertMapLandmarks, buildSnowMapLandmarks } from './worldLandmarks';
import { createFluidOcean, type FluidOceanRig } from './ocean';
import { EffectsManager } from './particles';
import { CockpitRainRenderer } from './rainOverlay';
import type {
  AircraftPosePayload,
  CombatActionPayload,
  CoopEnemyDescriptor,
  CoopEnemyPosePayload,
  CoopShipPosePayload,
  MatchOverPayload,
  MatchStartPayload,
  MultiplayerMap,
  MultiplayerMode,
  MultiplayerPlayer,
  TeamId,
} from '../multiplayer/protocol';

export interface MultiplayerEngineHooks {
  onSendPose: (pose: AircraftPosePayload) => void;
  onSendAction: (action: CombatActionPayload) => void;
  onReportHit: (
    targetKind: 'player' | 'enemy' | 'ship',
    targetId: string,
    damage: number,
    weapon: 'cannon' | 'missile' | 'crash'
  ) => void;
  onReportSelfDamage: (damage: number, cause: 'ai' | 'terrain' | 'ship') => void;
  onSendCoopEnemies: (enemies: CoopEnemyPosePayload[]) => void;
  onSendCoopShips: (ships: CoopShipPosePayload[]) => void;
  onSpawnCarrierJet: (jetType: string, spawnPos: [number, number, number]) => void;
}

// Pre-allocated module-scope scratch objects (Zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _col1 = new THREE.Color();
const _col2 = new THREE.Color();

interface EnemyEntity {
  key: string;
  targetType: 'jet';
  id: number;
  type: string;
  fullName?: string;
  country?: string;
  callsign: string;
  rig: EnemyJetRig;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  speed: number;
  targetSpeed: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  takingOff: boolean;
  takeoffTimer: number;
  gunCD: number;
  missileCD: number;
  evadeTimer: number;
  smokeCD: number;
  targetAllyId?: number | null;
  targetEvalTimer?: number;
}

interface AllyEntity {
  key: string;
  targetType: 'ally';
  id: number;
  specId: string;
  type: string;
  fullName: string;
  country: string;
  callsign: string;
  rig: EnemyJetRig;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  speed: number;
  targetSpeed: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  gunCD: number;
  missileCD: number;
  evadeTimer: number;
  smokeCD: number;
  formationSlot: number;
  assignedTargetKey: string | null;
  targetEvalTimer: number;
  patrolAngle: number;
  patrolRadius: number;
  patrolAlt: number;
  patrolDir: number;
  evadeHeading: number;
}

interface SamSiteEntity {
  key: string;
  targetType: 'sam';
  id: number;
  systemId: DefenceSystemId;
  name: string;
  shortName: string;
  country: string;
  callsign: string;
  rig: DefenceSystemRig;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  rangeM: number;
  cooldownSec: number;
  fireTimer: number;
  missileSpeed: number;
  missileDmg: number;
  salvoSize: number;
  launchIdx: number;
  detectedPlayer: boolean;
}

interface ShipEntity {
  key: string;
  mpShipId?: string;
  targetType: 'ship';
  kind: 'carrier' | 'warship';
  id: number;
  callsign: string;
  rig: ShipModelRig;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  sinking: boolean;
  sinkProgress: number;
  length: number;
  width: number;
  deckY: number;
  speed: number;
  aaCD: number;
  samCD: number;
  takeoffTimer: number;
  parkedJets: Array<{ mesh: THREE.Group; spec: EnemyAircraftSpec; slot: { x: number; z: number } }>;
  burnSpots: Array<{ localPos: THREE.Vector3; timer: number }>;
  sprayTimer: number;
}

interface RemotePeerState {
  id: string;
  name: string;
  aircraft: AircraftId;
  skin: SkinKey;
  team: TeamId;
  rig: PlayableJetRig;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  targetPos: THREE.Vector3;
  targetQuat: THREE.Quaternion;
  vel: THREE.Vector3;
  speed: number;
  pitchInput: number;
  rollInput: number;
  boosting: boolean;
  muzzleTimer: number;
  smokeCD: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  kills: number;
}

interface BuildingEntity {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  destroyed: boolean;
}

interface BulletEntity {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  isPlayer: boolean;
  isAlly?: boolean;
  isRemotePeer?: boolean;
  sourceKind?: PlayerKillerKind;
  sourceLabel?: string;
  dmg: number;
  life: number;
}

interface MissileEntity {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  dir: THREE.Vector3;
  speed: number;
  turnRate: number;
  target: { pos: THREE.Vector3; alive?: boolean; targetType?: string; deckY?: number } | null;
  targetAlly?: AllyEntity | null;
  isPlayer: boolean;
  isAlly?: boolean;
  isRemotePeer?: boolean;
  isBarrage?: boolean;
  sourceSam?: SamSiteEntity | null;
  sourceKind?: PlayerKillerKind;
  sourceLabel?: string;
  smokeColor?: number;
  dmg: number;
  decoyed: boolean;
  life: number;
  smokeTimer: number;
  fireTimer?: number;
  plumeMesh?: THREE.Mesh;
  plumeCoreMesh?: THREE.Mesh;
  exhaustPhase?: number;
}

type LockableTarget =
  | EnemyEntity
  | ShipEntity
  | SamSiteEntity
  | { key: string; targetType: 'peer'; peerId: string; pos: THREE.Vector3; alive: boolean; callsign: string };

interface FlareEntity {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  smokeT: number;
}

export interface EngineCallbacks {
  onPhaseChange: (phase: AppPhase) => void;
  onCameraChange: (mode: CameraMode) => void;
  onWeatherChange: (weather: WeatherMode) => void;
  onToast: (msg: string) => void;
  onCinemaChange: (state: CinemaUIState) => void;
  onMissionEnd: (summary: RunSummary) => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class FlightSimEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private hudRefs: () => HudRefs;
  private isSoftwareGl: boolean;
  private maxAniso: number;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;

  private skyGroup: THREE.Group;
  private daySkyMesh: THREE.Mesh;
  private skyMat: THREE.MeshBasicMaterial;
  private nightSkyMesh: THREE.Mesh;
  private starField: THREE.Points;
  private moonSprite: THREE.Sprite;
  private moonHalo: THREE.Sprite;
  private sunSprite: THREE.Sprite;
  private sunCore: THREE.Sprite;
  private cloudGroup: THREE.Group;
  private cloudMat: THREE.MeshLambertMaterial;
  private clouds: THREE.Group[] = [];
  private rainLines: THREE.LineSegments;
  private rainLinePos: Float32Array;
  private rainMat: THREE.LineBasicMaterial;
  private snowPoints: THREE.Points;
  private snowPos: Float32Array;
  private snowMat: THREE.PointsMaterial;
  private sandPoints: THREE.Points;
  private sandPos: Float32Array;
  private sandMat: THREE.PointsMaterial;

  private worldGroup: THREE.Group;
  private oceanRig: FluidOceanRig | null = null;
  private effects: EffectsManager;
  private sfx: SoundEngine;
  private cockpitRain: CockpitRainRenderer;

  private config: GameConfig = { ...DEFAULT_CONFIG };
  private phase: AppPhase = 'title';
  private cameraMode: CameraMode = 'chase';

  private time = 0;
  private missionTime = 0;
  private kills = 0;
  private shipsSunk = 0;
  private samsDestroyed = 0;
  private totalSamsSpawned = 0;
  private barrageKills = 0;
  private defeatedBySam: string | undefined = undefined;
  private missilesFired = 0;
  private selectedTargetKey: string | null = null;
  private nextEnemyId = 1;
  private nextAllyId = 1;
  private alliesSpawned = 0;
  private alliesLost = 0;

  // Hangar showcase state (Hub, Dedicated Jet Selection Turntable, or Twin-Jet Multiplayer Lobby)
  private hangarRig: PlayableJetRig | null = null;
  private hangarPeerRig: PlayableJetRig | null = null;
  private hangarPeerSkin: SkinKey | null = null;
  private hangarPeerAircraft: AircraftId = 'su30';
  private hangarShowcaseMode: 'hub' | 'jet_select' | 'multiplayer' = 'hub';
  private hangarPlatformGroup: THREE.Group;
  private hangarSwitchAnim = 0;
  private hangarOrbitAngle = 2.42;
  private hangarOrbitPitch = 0.16;
  private hangarDragging = false;
  private hangarLastX = 0;
  private hangarLastY = 0;

  // Real-Time Multiplayer Match State (Supports 2–4 Players & Naval Strike Co-op)
  private mpHooks: MultiplayerEngineHooks | null = null;
  private mp = {
    active: false,
    mode: 'duel' as MultiplayerMode,
    myId: '',
    myTeam: 'alpha' as TeamId,
    isLeader: false,
    peers: new Map<string, RemotePeerState>(),
    peerId: '',
    peerName: 'Friend',
    peerSkin: 'iaf' as SkinKey,
    peerPos: new THREE.Vector3(),
    peerHp: 100,
    peerMaxHp: 100,
    peerAlive: true,
    peerKills: 0,
    poseSendAccum: 0,
    coopSyncAccum: 0,
    shipSyncAccum: 0,
    lastSteerX: 0,
    lastSteerY: 0,
    coopTargets: new Map<number, { pos: THREE.Vector3; quat: THREE.Quaternion }>(),
    shipTargets: new Map<string, THREE.Vector3>(),
  };

  // Player state
  private playerRig: PlayableJetRig | null = null;
  private playerPos = new THREE.Vector3();
  private playerQuat = new THREE.Quaternion();
  private flight: FlightState = {
    pitch: 0, yaw: 0, roll: 0, pitchRate: 0, yawRate: 0,
    speed: 82, baseSpeed: 82, boostSpeed: 146, boostFuel: 100, gForce: 1.0,
  };
  private playerHp = 100;
  private playerMaxHp = 100;
  private ghostHp = 100;
  private playerFlares = 6;
  private flareRecharge = 0;
  private gunCooldown = 0;
  private muzzleFlashTimer = 0;
  private barrelRollTimer = 0;
  private playerAlive = true;
  private locking = false;
  private lockTarget: LockableTarget | null = null;
  private lockProgress = 0;
  private locked = false;

  // Barrage Missile Weapon System (5-missile rapid salvo + 10s cooldown on ALL jets)
  private barrageHeld = false;
  private barrageCooldown = 0;
  private barrageQueue: {
    remaining: number;
    timer: number;
    firedIdx: number;
    target: LockableTarget | null;
  } | null = null;
  private samWarnBeepTimer = 0;

  // Juice: hitstop & trauma camera shake
  private hitstopTimer = 0;
  private camTrauma = 0;
  private damageFlash = 0;

  // Entities
  private enemies: EnemyEntity[] = [];
  private allies: AllyEntity[] = [];
  private samSites: SamSiteEntity[] = [];
  private baseRotatingRadars: THREE.Object3D[] = [];
  private ships: ShipEntity[] = [];
  private buildings: BuildingEntity[] = [];
  private bullets: BulletEntity[] = [];
  private missiles: MissileEntity[] = [];
  private flares: FlareEntity[] = [];

  // Shared projectile geometries/materials
  private bulletGeo: THREE.BoxGeometry;
  private playerBulletMat: THREE.MeshBasicMaterial;
  private allyBulletMat: THREE.MeshBasicMaterial;
  private enemyBulletMat: THREE.MeshBasicMaterial;
  private aaBulletMat: THREE.MeshBasicMaterial;
  private missileBodyGeo: THREE.CylinderGeometry;
  private missileMat: THREE.MeshStandardMaterial;
  private buildingTextures: THREE.CanvasTexture[] = [];

  // Input state
  private joyX = 0;
  private joyY = 0;
  private gunHeld = false;
  private missileHeld = false;
  private boostHeld = false;
  private keys: Record<string, boolean> = {};
  private suppressTitleHotkeys = false;

  // Active Weather state
  private activeFogColor = new THREE.Color(0xa2cde8);
  private activeSkyHorizon = new THREE.Color(0xb8dff5);
  private activeFogDensity = 0.00021;
  private activeRainIntensity = 0;
  private activeSnowIntensity = 0;
  private activeSandIntensity = 0;
  private activeTurbulence = 0.12;
  private activeWaveScale = 1.0;
  private sunDir = new THREE.Vector3(950, 1250, -1100).normalize();

  // Directed Cinematic Camera State
  private cinema = {
    active: false,
    type: 'jet' as 'jet' | 'ship' | 'sam_kill' | 'barrage_kill' | 'victory_flyby',
    victimJet: null as EnemyEntity | null,
    victimAlly: null as AllyEntity | null,
    victimShip: null as ShipEntity | null,
    victimSam: null as SamSiteEntity | null,
    killerSam: null as SamSiteEntity | null,
    barrageTarget: null as LockableTarget | null,
    isPlayerVictim: false,
    isOceanImpact: false,
    phase: 'strike' as
      | 'strike'
      | 'falling'
      | 'impact'
      | 'ship_explode'
      | 'sam_focus'
      | 'sam_scene1'
      | 'sam_scene2'
      | 'sam_scene3'
      | 'sam_scene4'
      | 'sam_scene5'
      | 'barrage_scene1'
      | 'barrage_scene2'
      | 'barrage_scene3'
      | 'barrage_scene4'
      | 'victory_pass',
    timer: 0,
    targetBuilding: null as BuildingEntity | null,
    targetShip: null as ShipEntity | null,
    impactPos: new THREE.Vector3(),
    flybyStart: new THREE.Vector3(),
    flybyDir: new THREE.Vector3(),
    flybyDone: false,
    finalPassDone: false,
    savedPlayerPos: new THREE.Vector3(),
    savedPlayerQuat: new THREE.Quaternion(),
    spinVel: new THREE.Vector3(),
    fallVel: new THREE.Vector3(),
    shipBlastCount: 0,
    pendingShipDestruction: null as ShipEntity | null,
    debrisTimer: 0,
    cinematicProps: [] as THREE.Object3D[],
    samOrigin: new THREE.Vector3(),
    samLaunchClearPos: new THREE.Vector3(),
    samTargetAirPos: new THREE.Vector3(),
    barrageOrigin: new THREE.Vector3(),
    barrageTargetPos: new THREE.Vector3(),
    barrageBlastsDone: 0,
  };

  // Loop lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private resizeObserver: ResizeObserver;
  private markerNodes = new Map<string, HTMLDivElement>();
  private shipOceanCache: Array<{ x: number; z: number; halfLength: number; halfWidth: number; active: number; speed: number }> = [];

  constructor(
    container: HTMLElement,
    hudRefs: () => HudRefs,
    callbacks: EngineCallbacks,
    initialConfig?: Partial<GameConfig>,
    autostart = false
  ) {
    this.container = container;
    this.hudRefs = hudRefs;
    this.callbacks = callbacks;
    if (initialConfig) {
      this.config = { ...DEFAULT_CONFIG, ...initialConfig };
    }
    this.isSoftwareGl = detectSoftwareWebGL();
    this.sfx = new SoundEngine();
    this.sfx.enabled = this.config.soundEnabled;
    this.cockpitRain = new CockpitRainRenderer();

    // Renderer configured per Three.js PBR & software-WebGL standards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = false; // Directional + RoomEnv + contact grounding keeps 60fps smooth on mobile & desktop
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const w = Math.max(1, container.clientWidth || window.innerWidth);
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'webgl-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x5aa9e6);
    this.scene.fog = new THREE.FogExp2(0xa2cde8, 0.00021);

    // Mandatory Procedural Studio PBR Environment Reflection Map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.5, 6500);

    // Balanced Warm/Cool 3-Point Sky Lighting Rig for sculpted aerospace reflections
    this.hemiLight = new THREE.HemisphereLight(0xd4ecff, 0x384d64, 1.12);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4de, 2.05);
    this.sunLight.position.set(950, 1250, -1100);
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.58);
    this.fillLight.position.set(-650, 380, 760);
    this.scene.add(this.fillLight);

    // Sky Dome (Day Gradient + Night Milky Way/Nebula) + Sun & Realistic Moon + Starfield
    this.skyGroup = new THREE.Group();
    this.scene.add(this.skyGroup);

    const wp = WEATHER_PRESETS.clear;
    const skyTex = createSkyGradientTexture(wp.skyTop, wp.skyMid, wp.skyHorizon);
    this.skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
    this.daySkyMesh = new THREE.Mesh(new THREE.SphereGeometry(5100, 24, 16), this.skyMat);
    this.skyGroup.add(this.daySkyMesh);

    const nightSkyTex = createNightSkyTexture();
    const nightSkyMat = new THREE.MeshBasicMaterial({
      map: nightSkyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.nightSkyMesh = new THREE.Mesh(new THREE.SphereGeometry(5050, 28, 18), nightSkyMat);
    this.nightSkyMesh.visible = false;
    this.skyGroup.add(this.nightSkyMesh);

    // 3D Starfield (1,600 crisp stars for Night Mode)
    const starCount = 1600;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.92 + 0.02); // upper hemisphere + horizon band
      const r = 4500;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = Math.random();
      if (tint < 0.25) {
        starCol[i * 3] = 0.72; starCol[i * 3 + 1] = 0.86; starCol[i * 3 + 2] = 1.0;
      } else if (tint < 0.42) {
        starCol[i * 3] = 1.0; starCol[i * 3 + 1] = 0.92; starCol[i * 3 + 2] = 0.74;
      } else {
        starCol[i * 3] = 0.95; starCol[i * 3 + 1] = 0.97; starCol[i * 3 + 2] = 1.0;
      }
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starSpriteTex = createRadialSpriteTexture([
      [0.0, 'rgba(255,255,255,1)'],
      [0.32, 'rgba(225,240,255,0.92)'],
      [0.65, 'rgba(165,205,255,0.28)'],
      [1.0, 'rgba(0,0,0,0)'],
    ]);
    this.starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        size: 32,
        map: starSpriteTex,
        alphaTest: 0.01,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        fog: false,
        depthWrite: false,
      })
    );
    this.starField.visible = false;
    this.skyGroup.add(this.starField);

    // Realistic Cratered Moon + Atmospheric Lunar Halo
    const moonHaloTex = createRadialSpriteTexture([
      [0.0, 'rgba(215,232,255,0.68)'],
      [0.35, 'rgba(130,175,240,0.28)'],
      [1.0, 'rgba(55,95,180,0)'],
    ]);
    this.moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moonHaloTex,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.moonHalo.scale.set(1120, 1120, 1);
    this.moonHalo.visible = false;
    this.skyGroup.add(this.moonHalo);

    const moonTex = createMoonTexture();
    this.moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false })
    );
    this.moonSprite.scale.set(360, 360, 1);
    this.moonSprite.visible = false;
    this.skyGroup.add(this.moonSprite);

    const sunGlowTex = createRadialSpriteTexture([
      [0.0, 'rgba(255,255,245,1)'],
      [0.35, 'rgba(255,230,155,0.62)'],
      [1.0, 'rgba(255,190,90,0)'],
    ]);
    this.sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: sunGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    this.sunSprite.scale.set(920, 920, 1);
    this.skyGroup.add(this.sunSprite);

    this.sunCore = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: sunGlowTex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    this.sunCore.scale.set(320, 320, 1);
    this.skyGroup.add(this.sunCore);

    // Layered Atmospheric Clouds
    this.cloudGroup = new THREE.Group();
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.84 });
    this.scene.add(this.cloudGroup);
    this.buildClouds();

    // 3D Atmospheric Storm Rain Streaks (centered dynamically around camera)
    const rainCount = 220;
    this.rainLinePos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 160;
      const ry = (Math.random() - 0.5) * 90;
      const rz = (Math.random() - 0.5) * 160;
      this.rainLinePos[i * 6 + 0] = rx;
      this.rainLinePos[i * 6 + 1] = ry;
      this.rainLinePos[i * 6 + 2] = rz;
      this.rainLinePos[i * 6 + 3] = rx;
      this.rainLinePos[i * 6 + 4] = ry - 6.5;
      this.rainLinePos[i * 6 + 5] = rz + 2.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainLinePos, 3));
    this.rainMat = new THREE.LineBasicMaterial({ color: 0xcbe3f5, transparent: true, opacity: 0, depthWrite: false });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // 3D Active Snowfall Particle System (Snow Map)
    const snowCount = 640;
    this.snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      this.snowPos[i * 3 + 0] = (Math.random() - 0.5) * 210;
      this.snowPos[i * 3 + 1] = (Math.random() - 0.5) * 110;
      this.snowPos[i * 3 + 2] = (Math.random() - 0.5) * 210;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPos, 3));
    this.snowMat = new THREE.PointsMaterial({
      map: createSnowflakeTexture(),
      size: 1.35,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xf4f9ff,
    });
    this.snowPoints = new THREE.Points(snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.snowPoints.visible = false;
    this.scene.add(this.snowPoints);

    // 3D Desert Wind / Sandstorm Dust Particle System (Desert Map)
    const sandCount = 520;
    this.sandPos = new Float32Array(sandCount * 3);
    for (let i = 0; i < sandCount; i++) {
      this.sandPos[i * 3 + 0] = (Math.random() - 0.5) * 220;
      this.sandPos[i * 3 + 1] = (Math.random() - 0.5) * 95;
      this.sandPos[i * 3 + 2] = (Math.random() - 0.5) * 220;
    }
    const sandGeo = new THREE.BufferGeometry();
    sandGeo.setAttribute('position', new THREE.BufferAttribute(this.sandPos, 3));
    this.sandMat = new THREE.PointsMaterial({
      map: createSandTexture(),
      size: 2.75,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      color: 0xe6be84,
    });
    this.sandPoints = new THREE.Points(sandGeo, this.sandMat);
    this.sandPoints.frustumCulled = false;
    this.sandPoints.visible = false;
    this.scene.add(this.sandPoints);

    // Dedicated Aircraft Selection Hangar Turntable Pad (only visible in Jet Selection Screen)
    this.hangarPlatformGroup = this.buildHangarTurntablePlatform();
    this.hangarPlatformGroup.visible = false;
    this.scene.add(this.hangarPlatformGroup);

    // World & Pooled Effects
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.effects = new EffectsManager(this.scene, this.worldGroup, (x, z, str) => {
      this.oceanRig?.addImpactRipple(x, z, str, this.time);
    });

    // Shared projectile resources
    this.bulletGeo = new THREE.BoxGeometry(0.26, 0.26, 6.2);
    this.playerBulletMat = new THREE.MeshBasicMaterial({ color: 0xffe484 });
    this.allyBulletMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    this.enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff5a36 });
    this.aaBulletMat = new THREE.MeshBasicMaterial({ color: 0xffb338 });
    this.missileBodyGeo = new THREE.CylinderGeometry(0.17, 0.22, 4.4, 8);
    this.missileBodyGeo.rotateX(Math.PI / 2);
    this.missileMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.45, roughness: 0.3 });

    this.buildingTextures = [
      createBuildingTexture('#334155', '#93c5fd', this.maxAniso),
      createBuildingTexture('#475569', '#bae6fd', this.maxAniso),
      createBuildingTexture('#3f4854', '#e0f2fe', this.maxAniso),
      createBuildingTexture('#2b3440', '#7dd3fc', this.maxAniso),
    ];

    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.applyWeatherImmediate(this.config.weather);
    if (autostart) {
      this.startMission();
    } else {
      this.buildWorld();
      this.buildHangarShowcase();
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    // Render first frame synchronously so the canvas is never blank on load
    this.tick();
  }

  private buildClouds(): void {
    while (this.cloudGroup.children.length) this.cloudGroup.remove(this.cloudGroup.children[0]);
    this.clouds = [];
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);

    for (let i = 0; i < 42; i++) {
      const cluster = new THREE.Group();
      const puffs = 4 + Math.floor(Math.random() * 4);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(puffGeo, this.cloudMat);
        m.scale.set(30 + Math.random() * 46, 12 + Math.random() * 16, 26 + Math.random() * 38);
        m.position.set((Math.random() - 0.5) * 86, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 68);
        cluster.add(m);
      }
      cluster.position.set((Math.random() - 0.5) * 4400, 390 + Math.random() * 440, (Math.random() - 0.5) * 4400);
      cluster.userData.drift = 2.4 + Math.random() * 4.4;
      this.cloudGroup.add(cluster);
      this.clouds.push(cluster);
    }
  }

  private buildHangarTurntablePlatform(): THREE.Group {
    const g = new THREE.Group();
    g.position.set(0, 417.55, 0);

    // Heavy brushed-steel carrier/hangar turntable deck
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1e2632, roughness: 0.52, metalness: 0.62 });
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 15.6, 0.75, 48), padMat);
    deck.position.y = -0.38;
    g.add(deck);

    // Inner recessed bay disc
    const innerMat = new THREE.MeshStandardMaterial({ color: 0x131922, roughness: 0.68, metalness: 0.45 });
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(11.6, 11.6, 0.08, 40), innerMat);
    inner.position.y = 0.03;
    g.add(inner);

    // Illuminated amber tactical perimeter ring & chevron markers
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(11.65, 12.05, 64), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    g.add(ring);

    const outerRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.42 });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(13.9, 14.15, 64), outerRingMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.09;
    g.add(outerRing);

    // Runway centerline & chock bay lines
    const lineMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.4 });
    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 20), lineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.y = 0.08;
    g.add(centerLine);

    return g;
  }

  private applyWeatherImmediate(mode: WeatherMode): void {
    const wp = WEATHER_PRESETS[mode] ?? WEATHER_PRESETS.clear;
    const isNight = this.config.timeOfDay === 'night';

    this.activeRainIntensity = wp.rainIntensity;
    this.activeSnowIntensity = wp.snowIntensity;
    this.activeSandIntensity = wp.sandIntensity;
    this.activeTurbulence = wp.turbulence;
    this.activeWaveScale = wp.waveScale;

    if (isNight) {
      this.daySkyMesh.visible = false;
      this.nightSkyMesh.visible = true;
      this.starField.visible = mode !== 'storm';
      this.sunSprite.visible = false;
      this.sunCore.visible = false;

      // Position cratered Moon + lunar halo prominently in the upper-right forward sky
      this.sunDir.set(520, 620, -1720).normalize();
      this.moonSprite.position.copy(this.sunDir).multiplyScalar(3250);
      this.moonHalo.position.copy(this.sunDir).multiplyScalar(3320);
      const moonVis = mode === 'storm' ? 0.35 : mode === 'overcast' ? 0.62 : 1.0;
      this.moonSprite.visible = true;
      this.moonHalo.visible = true;
      (this.moonSprite.material as THREE.SpriteMaterial).opacity = moonVis;
      (this.moonHalo.material as THREE.SpriteMaterial).opacity = moonVis * 0.85;

      const nightFogHex =
        mode === 'sandstorm'
          ? 0x241d17
          : mode === 'heavy_snow' || mode === 'light_snow'
            ? 0x162238
            : 0x0d172c;
      const nightFogDensity = Math.max(0.00024, wp.fogDensity * 1.05);
      this.activeFogColor.setHex(nightFogHex);
      this.activeSkyHorizon.setHex(0x162748);
      this.activeFogDensity = nightFogDensity;

      this.scene.background = this.activeFogColor.clone();
      this.scene.fog = new THREE.FogExp2(nightFogHex, nightFogDensity);

      // Cool silvery moonlight + indigo ambient + subtle fill so jets & landscapes stay sharp
      this.sunLight.color.setHex(0xc8deff);
      this.sunLight.intensity = mode === 'storm' ? 0.72 : 1.18;
      this.sunLight.position.copy(this.sunDir).multiplyScalar(1700);
      this.hemiLight.color.setHex(0x3a548c);
      this.hemiLight.groundColor.setHex(0x111a2e);
      this.hemiLight.intensity = 0.82;
      this.fillLight.color.setHex(0x74a9f5);
      this.fillLight.intensity = 0.56;
      this.cloudMat.color.setHex(0x354b6e);
      this.cloudMat.opacity = Math.min(0.74, wp.cloudOpacity * 0.82);
      this.renderer.toneMappingExposure = 1.12;
      return;
    }

    // Standard Day Mode (100% preserved brightness, clarity & warm sunlight)
    this.daySkyMesh.visible = true;
    this.nightSkyMesh.visible = false;
    this.starField.visible = false;
    this.moonSprite.visible = false;
    this.moonHalo.visible = false;
    this.sunSprite.visible = true;
    this.sunCore.visible = true;

    const newSkyTex = createSkyGradientTexture(wp.skyTop, wp.skyMid, wp.skyHorizon);
    if (this.skyMat.map) this.skyMat.map.dispose();
    this.skyMat.map = newSkyTex;
    this.skyMat.needsUpdate = true;

    this.activeFogColor.setHex(wp.fogColor);
    this.activeSkyHorizon.set(wp.skyHorizon);
    this.activeFogDensity = wp.fogDensity;

    this.scene.background = this.activeFogColor.clone();
    this.scene.fog = new THREE.FogExp2(wp.fogColor, wp.fogDensity);
    this.sunLight.color.setHex(wp.sunColor);
    this.sunLight.intensity = wp.sunIntensity;
    this.sunLight.position.set(wp.sunPos[0], wp.sunPos[1], wp.sunPos[2]);
    this.sunDir.set(wp.sunPos[0], wp.sunPos[1], wp.sunPos[2]).normalize();
    this.sunSprite.position.copy(this.sunDir).multiplyScalar(3300);
    this.sunCore.position.copy(this.sunDir).multiplyScalar(3200);
    const sunVis = mode === 'storm' ? 0.25 : mode === 'overcast' || mode === 'heavy_snow' ? 0.52 : mode === 'sandstorm' ? 0.65 : 1.0;
    (this.sunSprite.material as THREE.SpriteMaterial).opacity = sunVis;
    (this.sunCore.material as THREE.SpriteMaterial).opacity = sunVis;

    this.hemiLight.color.setHex(wp.hemiSky);
    this.hemiLight.groundColor.setHex(wp.hemiGround);
    this.hemiLight.intensity = wp.hemiIntensity;
    this.fillLight.color.setHex(0x90caf9);
    this.fillLight.intensity = 0.45;
    this.cloudMat.color.setHex(wp.cloudColor);
    this.cloudMat.opacity = wp.cloudOpacity;
    this.renderer.toneMappingExposure = wp.exposure;
  }

  private updateWeatherSmooth(dt: number): void {
    const wp = WEATHER_PRESETS[this.config.weather] ?? WEATHER_PRESETS.clear;
    const isNight = this.config.timeOfDay === 'night';
    const targetFogDensity = isNight ? Math.max(0.00024, wp.fogDensity * 1.05) : wp.fogDensity;

    this.activeFogDensity = damp(this.activeFogDensity, targetFogDensity, 2.5, dt);
    this.activeRainIntensity = damp(this.activeRainIntensity, wp.rainIntensity, 2.2, dt);
    this.activeSnowIntensity = damp(this.activeSnowIntensity, wp.snowIntensity, 2.2, dt);
    this.activeSandIntensity = damp(this.activeSandIntensity, wp.sandIntensity, 2.2, dt);
    this.activeTurbulence = damp(this.activeTurbulence, wp.turbulence, 2.2, dt);
    this.activeWaveScale = damp(this.activeWaveScale, wp.waveScale, 1.8, dt);

    if (!isNight) {
      _col1.setHex(wp.fogColor);
      this.activeFogColor.lerp(_col1, Math.min(1, dt * 2.5));
      _col2.set(wp.skyHorizon);
      this.activeSkyHorizon.lerp(_col2, Math.min(1, dt * 2.5));
    }

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.activeFogColor);
      this.scene.fog.density = this.activeFogDensity;
    }

    // Subtle twinkling star shimmer in Night Mode
    if (isNight && this.starField.visible) {
      (this.starField.material as THREE.PointsMaterial).opacity = 0.82 + Math.sin(this.time * 1.8) * 0.14;
    }

    // 1. 3D Rain streaks around camera during rain/storm
    this.rainMat.opacity = this.activeRainIntensity * (this.cameraMode === 'cockpit' ? 0.34 : 0.45);
    if (this.activeRainIntensity > 0.04) {
      this.rainLines.visible = true;
      this.rainLines.position.copy(this.camera.position);
      const pos = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const fallSpeed = 145 * dt;
      for (let i = 0; i < this.rainLinePos.length; i += 6) {
        let y = this.rainLinePos[i + 1] - fallSpeed;
        if (y < -45) y += 90;
        this.rainLinePos[i + 1] = y;
        this.rainLinePos[i + 4] = y - 7.5;
      }
      pos.needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }

    // 2. 3D Active Snowfall around camera on Snow Map
    this.snowMat.opacity = this.activeSnowIntensity * (isNight ? 0.68 : 0.8);
    this.snowMat.size = this.activeSnowIntensity > 0.7 ? 1.45 : 1.08;
    if (this.activeSnowIntensity > 0.04) {
      this.snowPoints.visible = true;
      this.snowPoints.position.copy(this.camera.position);
      const pos = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      const fallSpeed = (18 + this.activeSnowIntensity * 16) * dt;
      const windX = (7 + this.activeSnowIntensity * 12) * dt;
      for (let i = 0; i < this.snowPos.length; i += 3) {
        let x = this.snowPos[i] + windX + Math.sin(this.time * 1.8 + i) * 3.5 * dt;
        let y = this.snowPos[i + 1] - fallSpeed;
        let z = this.snowPos[i + 2] + Math.cos(this.time * 1.4 + i * 0.5) * 2.8 * dt;
        if (y < -55) y += 110;
        if (x > 105) x -= 210;
        if (z > 105) z -= 210;
        if (z < -105) z += 210;
        // Keep snowflakes outside immediate camera lens sphere so no giant bokeh circles appear
        if (x * x + y * y + z * z < 360) {
          z += z >= 0 ? 22 : -22;
        }
        this.snowPos[i] = x;
        this.snowPos[i + 1] = y;
        this.snowPos[i + 2] = z;
      }
      pos.needsUpdate = true;
    } else {
      this.snowPoints.visible = false;
    }

    // 3. 3D Blowing Desert Wind / Sandstorm particles on Desert Map (playable visibility preserved)
    this.sandMat.opacity = this.activeSandIntensity * (isNight ? 0.24 : 0.36);
    this.sandMat.color.setHex(isNight ? 0x8a7558 : 0xe4bc84);
    if (this.activeSandIntensity > 0.04) {
      this.sandPoints.visible = true;
      this.sandPoints.position.copy(this.camera.position);
      const pos = this.sandPoints.geometry.attributes.position as THREE.BufferAttribute;
      const gustX = (34 + this.activeSandIntensity * 48) * dt;
      const gustZ = (14 + this.activeSandIntensity * 20) * dt;
      for (let i = 0; i < this.sandPos.length; i += 3) {
        let x = this.sandPos[i] + gustX;
        let y = this.sandPos[i + 1] + Math.sin(this.time * 2.5 + i) * 4.5 * dt;
        let z = this.sandPos[i + 2] + gustZ;
        if (x > 110) x -= 220;
        if (z > 110) z -= 220;
        if (y > 48) y -= 95;
        if (y < -48) y += 95;
        // Keep dust grains outside camera near-plane to maintain sharp tactical visibility
        if (x * x + y * y + z * z < 480) {
          x += x >= 0 ? 26 : -26;
        }
        this.sandPos[i] = x;
        this.sandPos[i + 1] = y;
        this.sandPos[i + 2] = z;
      }
      pos.needsUpdate = true;
    } else {
      this.sandPoints.visible = false;
    }
  }

  public setHangarShowcaseMode(mode: 'hub' | 'jet_select' | 'multiplayer'): void {
    if (this.hangarShowcaseMode === mode) return;
    const prev = this.hangarShowcaseMode;
    this.hangarShowcaseMode = mode;
    this.hangarPlatformGroup.visible = this.phase === 'title' && mode === 'jet_select';
    if (this.phase === 'title') {
      if (mode === 'jet_select') {
        this.hangarOrbitAngle = 2.48;
        this.hangarOrbitPitch = 0.14;
      } else if (prev === 'jet_select') {
        this.hangarOrbitAngle = 2.42;
        this.hangarOrbitPitch = 0.16;
      }
      this.hangarSwitchAnim = 1.0;
      this.buildHangarShowcase();
    }
  }

  public setConfig(patch: Partial<GameConfig>): void {
    const prevMode = this.config.gameMode;
    const prevMap = this.config.map;
    const prevAircraft = this.config.aircraft;
    const prevSkin = this.config.skin;
    const prevWeather = this.config.weather;
    const prevTimeOfDay = this.config.timeOfDay;

    this.config = { ...this.config, ...patch };
    this.sfx.enabled = this.config.soundEnabled;

    if (
      (patch.weather && patch.weather !== prevWeather) ||
      (patch.timeOfDay && patch.timeOfDay !== prevTimeOfDay)
    ) {
      this.applyWeatherImmediate(this.config.weather);
    }

    if (this.phase === 'title') {
      if (
        this.config.gameMode !== prevMode ||
        this.config.map !== prevMap ||
        this.config.timeOfDay !== prevTimeOfDay
      ) {
        this.buildWorld(true);
      }
      if (
        this.config.aircraft !== prevAircraft ||
        this.config.skin !== prevSkin ||
        this.config.timeOfDay !== prevTimeOfDay
      ) {
        if (this.config.aircraft !== prevAircraft) {
          this.hangarSwitchAnim = 1.0;
        }
        this.buildHangarShowcase();
      }
    }
  }

  private clearWorld(): void {
    if (this.oceanRig) {
      this.oceanRig.dispose();
      this.oceanRig = null;
    }
    while (this.worldGroup.children.length) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.buildings = [];
    this.baseRotatingRadars = [];
    this.effects.clearAll();
  }

  private buildWorld(allowPreviewShips = false): void {
    this.clearWorld();

    if (this.config.gameMode === 'naval') {
      this.oceanRig = createFluidOcean(this.isSoftwareGl);
      this.worldGroup.add(this.oceanRig.mesh);
      // Show preview fleet in hangar only when explicitly in title showcase
      if (allowPreviewShips && this.phase === 'title') {
        this.spawnPreviewNavalShips();
      }
      return;
    }

    // Remove any preview ships when switching back to air mode
    this.clearShips();

    const mapType = this.config.map;
    const geo = new THREE.PlaneGeometry(5000, 5000, 96, 96);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors: number[] = [];
    const snowLow = new THREE.Color(0x5b7084);
    const snowMid = new THREE.Color(0xb8cade);
    const snowHigh = new THREE.Color(0xf1f6fc);
    const desLow = new THREE.Color(0xdcb478);
    const desMid = new THREE.Color(0xc88d52);
    const desHigh = new THREE.Color(0x9b5434);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z, 'air', mapType);
      pos.setY(i, y);

      if (mapType === 'snow') {
        const t1 = clamp((y - 55) / 85, 0, 1);
        const t2 = clamp((y - 135) / 85, 0, 1);
        _col1.copy(snowLow).lerp(snowMid, t1).lerp(snowHigh, t2);
      } else if (mapType === 'desert') {
        const t1 = clamp((y - 35) / 55, 0, 1);
        const t2 = clamp((y - 85) / 65, 0, 1);
        _col1.copy(desLow).lerp(desMid, t1).lerp(desHigh, t2);
      } else if (mapType === 'city') {
        _col1.setHex(y > 5 ? 0x4b684e : 0x363d45);
      } else {
        _col1.setHex(y > 10 ? 0x767558 : 0x596650);
      }
      colors.push(_col1.r, _col1.g, _col1.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    this.worldGroup.add(
      new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04 }))
    );

    if (mapType === 'snow') {
      buildSnowMapLandmarks(this.worldGroup, this.config.timeOfDay === 'night');
    } else if (mapType === 'desert') {
      buildDesertMapLandmarks(this.worldGroup, this.config.timeOfDay === 'night');
    } else if (mapType === 'city') {
      const roadMat = new THREE.MeshStandardMaterial({ color: 0x242931, roughness: 0.9 });
      for (let g = -1200; g <= 1200; g += 180) {
        const roadX = new THREE.Mesh(new THREE.PlaneGeometry(2500, 26), roadMat);
        roadX.rotation.x = -Math.PI / 2;
        roadX.position.set(0, 0.35, g);
        this.worldGroup.add(roadX);

        const roadZ = new THREE.Mesh(new THREE.PlaneGeometry(26, 2500), roadMat);
        roadZ.rotation.x = -Math.PI / 2;
        roadZ.position.set(g, 0.38, 0);
        this.worldGroup.add(roadZ);
      }

      const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
      for (let gx = -1100; gx <= 1100; gx += 180) {
        for (let gz = -1100; gz <= 1100; gz += 180) {
          for (let b = 0; b < 2; b++) {
            const bx = gx + (b === 0 ? -42 : 42) + (Math.random() - 0.5) * 18;
            const bz = gz + (b === 0 ? -36 : 36) + (Math.random() - 0.5) * 18;
            const w = 36 + Math.random() * 28;
            const d = 36 + Math.random() * 28;
            const distCenter = Math.hypot(bx, bz);
            const h = (distCenter < 750 ? 112 : 68) + Math.random() * (distCenter < 750 ? 185 : 95);

            const tex = this.buildingTextures[Math.floor(Math.random() * this.buildingTextures.length)];
            const bMat = new THREE.MeshStandardMaterial({
              color: 0xffffff,
              map: tex,
              roughness: 0.34,
              metalness: 0.45,
              emissive: this.config.timeOfDay === 'night' ? new THREE.Color(0x284369) : new THREE.Color(0x000000),
              emissiveIntensity: this.config.timeOfDay === 'night' ? 0.55 : 0,
            });
            const bMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [bMat, bMat, roofMat, roofMat, bMat, bMat]);
            bMesh.position.set(bx, h / 2, bz);
            this.worldGroup.add(bMesh);
            this.buildings.push({ mesh: bMesh, x: bx, z: bz, w, h, d, destroyed: false });
          }
        }
      }
    } else if (mapType === 'base') {
      const baseRes = buildMilitaryBaseWorld(
        this.worldGroup,
        this.config.timeOfDay === 'night',
        this.maxAniso,
        this.isSoftwareGl
      );
      this.baseRotatingRadars = baseRes.rotatingRadars;
    }
  }

  private spawnPreviewNavalShips(): void {
    this.clearShips();
    const carrier = createCarrierModel(this.maxAniso);
    carrier.root.position.set(22, 0, -140);
    this.scene.add(carrier.root);
    this.ships.push({
      key: 'preview_c', targetType: 'ship', kind: 'carrier', id: 1, callsign: 'CARRIER #1',
      rig: carrier, mesh: carrier.root, pos: carrier.root.position,
      hp: 500, maxHp: 500, alive: true, sinking: false, sinkProgress: 0,
      length: 254, width: 62, deckY: 19, speed: 5.5,
      aaCD: 99, samCD: 99, takeoffTimer: 99, parkedJets: [], burnSpots: [], sprayTimer: 0,
    });

    const warship = createWarshipModel(this.maxAniso);
    warship.root.position.set(-125, 0, -40);
    this.scene.add(warship.root);
    this.ships.push({
      key: 'preview_w', targetType: 'ship', kind: 'warship', id: 2, callsign: 'WARSHIP #1',
      rig: warship, mesh: warship.root, pos: warship.root.position,
      hp: 260, maxHp: 260, alive: true, sinking: false, sinkProgress: 0,
      length: 135, width: 22, deckY: 12, speed: 8.0,
      aaCD: 99, samCD: 99, takeoffTimer: 99, parkedJets: [], burnSpots: [], sprayTimer: 0,
    });
  }

  private buildHangarShowcase(): void {
    if (this.hangarRig) {
      this.scene.remove(this.hangarRig.root);
      this.hangarRig = null;
    }
    if (this.hangarPeerRig) {
      this.scene.remove(this.hangarPeerRig.root);
      this.hangarPeerRig = null;
    }

    const isJetSelect = this.hangarShowcaseMode === 'jet_select';
    const isNight = this.config.timeOfDay === 'night';
    this.hangarPlatformGroup.visible = this.phase === 'title' && isJetSelect;

    this.hangarRig = createPlayableJet(
      this.config.aircraft,
      this.config.skin,
      this.maxAniso,
      this.isSoftwareGl,
      { showLandingGear: isJetSelect, isNight }
    );

    if (isJetSelect) {
      // Dedicated Jet Selection turntable showcase: grounded on carrier/hangar deck with landing gear down
      this.hangarRig.root.position.set(0, 419.65, 0);
      this.scene.add(this.hangarRig.root);
    } else if (this.hangarPeerSkin) {
      // Twin-jet wingman showcase in shared multiplayer lobby
      this.hangarRig.root.position.set(1.5, 420, -2.5);
      this.scene.add(this.hangarRig.root);

      this.hangarPeerRig = createPlayableJet(
        this.hangarPeerAircraft,
        this.hangarPeerSkin,
        this.maxAniso,
        this.isSoftwareGl,
        { showLandingGear: false, isNight }
      );
      this.hangarPeerRig.root.position.set(13.5, 420.8, 4.5);
      this.scene.add(this.hangarPeerRig.root);
    } else {
      // Single-player Hub showcase offset slightly right of left configurator
      this.hangarRig.root.position.set(5.5, 420, 0);
      this.scene.add(this.hangarRig.root);
    }
  }

  public setMultiplayerHooks(hooks: MultiplayerEngineHooks): void {
    this.mpHooks = hooks;
  }

  public setSuppressTitleHotkeys(suppress: boolean): void {
    this.suppressTitleHotkeys = suppress;
  }

  public setMultiplayerHangarPreview(
    localSkin: SkinKey,
    peerSkin: SkinKey | null,
    map?: MultiplayerMap,
    weather?: WeatherMode,
    localAircraft?: AircraftId,
    peerAircraft?: AircraftId,
    timeOfDay?: TimeOfDay
  ): void {
    if (this.phase !== 'title') return;
    let rebuildWorld = false;
    let rebuildJets = false;

    if (localAircraft && localAircraft !== this.config.aircraft) {
      this.config.aircraft = localAircraft;
      rebuildJets = true;
    }
    if (peerAircraft && peerAircraft !== this.hangarPeerAircraft) {
      this.hangarPeerAircraft = peerAircraft;
      rebuildJets = true;
    }
    if (localSkin !== this.config.skin) {
      this.config.skin = localSkin;
      rebuildJets = true;
    }
    if (peerSkin !== this.hangarPeerSkin) {
      this.hangarPeerSkin = peerSkin;
      rebuildJets = true;
    }
    if (map) {
      const nextGameMode = map === 'naval' ? 'naval' : 'air';
      const nextAirMap = map === 'naval' ? this.config.map : map;
      if (this.config.gameMode !== nextGameMode || this.config.map !== nextAirMap) {
        this.config.gameMode = nextGameMode;
        this.config.map = nextAirMap;
        rebuildWorld = true;
      }
    }
    if (timeOfDay && timeOfDay !== this.config.timeOfDay) {
      this.config.timeOfDay = timeOfDay;
      this.applyWeatherImmediate(weather ?? this.config.weather);
      rebuildWorld = true;
      rebuildJets = true;
    } else if (weather && weather !== this.config.weather) {
      this.config.weather = weather;
      this.applyWeatherImmediate(weather);
    }

    if (rebuildWorld) this.buildWorld(true);
    if (rebuildJets) this.buildHangarShowcase();
  }

  private clearRemotePeers(): void {
    for (const peer of this.mp.peers.values()) {
      this.scene.remove(peer.rig.root);
    }
    this.mp.peers.clear();
  }

  private syncPrimaryPeerFields(): void {
    const first = this.mp.peers.values().next().value as RemotePeerState | undefined;
    if (first) {
      this.mp.peerId = first.id;
      this.mp.peerName = first.name;
      this.mp.peerSkin = first.skin;
      this.mp.peerPos.copy(first.pos);
      this.mp.peerHp = first.hp;
      this.mp.peerMaxHp = first.maxHp;
      this.mp.peerAlive = first.alive;
      this.mp.peerKills = first.kills;
    } else {
      this.mp.peerId = '';
      this.mp.peerAlive = false;
    }
  }

  private isPeerHostile(peer: RemotePeerState): boolean {
    if (this.mp.mode === 'duel' || this.mp.mode === 'ffa_air') return true;
    if (this.mp.mode === 'team_air') return peer.team !== this.mp.myTeam;
    return false;
  }

  public startMultiplayerMatch(payload: MatchStartPayload, myPlayerId: string): void {
    this.sfx.init();
    this.hangarPlatformGroup.visible = false;
    this.clearCombatEntities();
    if (this.hangarRig) {
      this.scene.remove(this.hangarRig.root);
      this.hangarRig = null;
    }
    if (this.hangarPeerRig) {
      this.scene.remove(this.hangarPeerRig.root);
      this.hangarPeerRig = null;
    }
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig = null;
    }

    const me = payload.players.find((p) => p.id === myPlayerId);
    const others = payload.players.filter((p) => p.id !== myPlayerId);
    const myAircraft: AircraftId = me?.aircraft ?? this.config.aircraft;
    const handling = AIRCRAFT_CATALOG[myAircraft].handling;
    this.sfx.setAircraftProfile(handling.engineBaseFreq, handling.engineBoostFreq, handling.gunProfile);

    this.mp.active = true;
    this.mp.mode = payload.mode;
    this.mp.myId = myPlayerId;
    this.mp.myTeam = me?.team ?? 'alpha';
    this.mp.isLeader = payload.leaderId === myPlayerId;
    this.mp.poseSendAccum = 0;
    this.mp.coopSyncAccum = 0;
    this.mp.shipSyncAccum = 0;
    this.mp.coopTargets.clear();
    this.mp.shipTargets.clear();

    // Synchronize map, timeOfDay, weather, aircraft, and skin identically across all players
    this.config.gameMode = payload.map === 'naval' || payload.mode === 'coop_naval' ? 'naval' : 'air';
    if (payload.map !== 'naval') this.config.map = payload.map;
    this.config.timeOfDay = payload.timeOfDay ?? 'day';
    this.config.weather = payload.weather;
    this.config.difficulty = payload.coopDifficulty;
    this.config.navalDifficulty = payload.navalDifficulty ?? 'normal';
    this.config.aircraft = myAircraft;
    if (me) this.config.skin = me.skin;
    this.applyWeatherImmediate(payload.weather);

    this.kills = 0;
    this.shipsSunk = 0;
    this.missilesFired = 0;
    this.missionTime = 0;
    this.hitstopTimer = 0;
    this.camTrauma = 0;
    this.damageFlash = 0;
    this.cinema.active = false;
    this.callbacks.onCinemaChange({ active: false, badge: '', subtitle: '' });

    this.keys = {};
    this.gunHeld = false;
    this.missileHeld = false;
    this.boostHeld = false;
    this.joyX = 0;
    this.joyY = 0;
    this.cameraMode = 'chase';
    this.callbacks.onCameraChange('chase');

    this.buildWorld(false);

    const isNight = this.config.timeOfDay === 'night';

    // Spawn Local Player Jet with exact chosen aircraft & skin
    const mySpawn = payload.spawns[myPlayerId] ?? { pos: [0, 340, 520] as [number, number, number], yaw: 0 };
    this.playerRig = createPlayableJet(myAircraft, this.config.skin, this.maxAniso, this.isSoftwareGl, { isNight });
    this.playerPos.set(mySpawn.pos[0], mySpawn.pos[1], mySpawn.pos[2]);
    _euler.set(0, mySpawn.yaw, 0, 'YXZ');
    this.playerQuat.setFromEuler(_euler);
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.quaternion.copy(this.playerQuat);
    this.scene.add(this.playerRig.root);

    this.flight = {
      pitch: 0,
      yaw: mySpawn.yaw,
      roll: 0,
      pitchRate: 0,
      yawRate: 0,
      speed: handling.baseSpeed,
      baseSpeed: handling.baseSpeed,
      boostSpeed: handling.boostSpeed,
      boostFuel: 100,
      gForce: 1.0,
    };
    this.playerHp = me?.hp ?? handling.maxHp;
    this.playerMaxHp = me?.maxHp ?? handling.maxHp;
    this.ghostHp = this.playerHp;
    this.playerFlares = 6;
    this.flareRecharge = 0;
    this.gunCooldown = 0;
    this.barrelRollTimer = 0;
    this.playerAlive = true;
    this.locking = false;
    this.lockTarget = null;
    this.lockProgress = 0;
    this.locked = false;

    _v1.set(0, 8, 25).applyQuaternion(this.playerQuat);
    this.camera.position.copy(this.playerPos).add(_v1);
    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat);
    this.camera.lookAt(_v2.copy(this.playerPos).addScaledVector(_fwd, 60));

    // Spawn every remote player using their exact chosen Aircraft & Skin
    for (const peer of others) {
      const pSpawn = payload.spawns[peer.id] ?? { pos: [0, 340, -520] as [number, number, number], yaw: Math.PI };
      const pRig = createPlayableJet(peer.aircraft ?? 'su30', peer.skin, this.maxAniso, this.isSoftwareGl, { isNight });
      const pos = new THREE.Vector3(pSpawn.pos[0], pSpawn.pos[1], pSpawn.pos[2]);
      _euler.set(0, pSpawn.yaw, 0, 'YXZ');
      const quat = new THREE.Quaternion().setFromEuler(_euler);
      pRig.root.position.copy(pos);
      pRig.root.quaternion.copy(quat);
      this.scene.add(pRig.root);

      this.mp.peers.set(peer.id, {
        id: peer.id,
        name: peer.name,
        aircraft: peer.aircraft ?? 'su30',
        skin: peer.skin,
        team: peer.team ?? 'bravo',
        rig: pRig,
        pos: pos.clone(),
        quat: quat.clone(),
        targetPos: pos.clone(),
        targetQuat: quat.clone(),
        vel: new THREE.Vector3(),
        speed: AIRCRAFT_CATALOG[peer.aircraft ?? 'su30'].handling.baseSpeed,
        pitchInput: 0,
        rollInput: 0,
        boosting: false,
        muzzleTimer: 0,
        smokeCD: 0,
        hp: peer.hp,
        maxHp: peer.maxHp,
        alive: peer.alive,
        kills: peer.kills,
      });
    }
    this.syncPrimaryPeerFields();

    // Spawn synchronized naval fleet for Naval Strike Co-op, or ambient fleet on Naval Air Combat maps
    if (payload.mode === 'coop_naval') {
      const nd = NAVAL_DIFF_PARAMS[payload.navalDifficulty ?? 'normal'];
      let shipNum = 1;
      for (const sDesc of payload.coopShips) {
        const rig = sDesc.kind === 'carrier' ? createCarrierModel(this.maxAniso) : createWarshipModel(this.maxAniso);
        rig.root.position.set(sDesc.spawnPos[0], 0, sDesc.spawnPos[2]);
        this.scene.add(rig.root);

        const parkedJets: Array<{ mesh: THREE.Group; spec: EnemyAircraftSpec; slot: { x: number; z: number } }> = [];
        if (sDesc.kind === 'carrier') {
          const deckSlots = [
            { x: -16, z: 76 }, { x: -16, z: 32 }, { x: -16, z: -14 },
          ];
          const randomDeckSquad = selectRandomEnemySquadron(deckSlots.length);
          deckSlots.forEach((slot, idx) => {
            const spec = randomDeckSquad[idx % randomDeckSquad.length];
            const jRig = createEnemyJet(spec.id, this.maxAniso, { showLandingGear: true });
            jRig.root.scale.setScalar(0.84);
            jRig.root.position.set(slot.x, 20.72, slot.z);
            jRig.abFlame.visible = false;
            rig.root.add(jRig.root);
            parkedJets.push({ mesh: jRig.root, spec, slot });
          });
        }

        const id = shipNum++;
        this.ships.push({
          key: `ship_${sDesc.id}`,
          mpShipId: sDesc.id,
          targetType: 'ship',
          kind: sDesc.kind,
          id,
          callsign: sDesc.callsign,
          rig,
          mesh: rig.root,
          pos: rig.root.position,
          hp: sDesc.hp,
          maxHp: sDesc.maxHp,
          alive: sDesc.alive,
          sinking: false,
          sinkProgress: 0,
          length: sDesc.kind === 'carrier' ? 254 : 136,
          width: sDesc.kind === 'carrier' ? 62 : 22,
          deckY: sDesc.kind === 'carrier' ? 19.0 : 12.2,
          speed: sDesc.kind === 'carrier' ? 5.2 : 8.0,
          aaCD: 2.5 + Math.random() * nd.shipAaCD,
          samCD: 6.0 + Math.random() * nd.shipSamCD,
          takeoffTimer: 8.5 + id * 4.5,
          parkedJets,
          burnSpots: [],
          sprayTimer: 0,
        });
        this.mp.shipTargets.set(sDesc.id, rig.root.position.clone());
      }
      this.updateShips(0.016);
      this.updateEnvironment(0.016);
    } else if (payload.map === 'naval') {
      this.spawnPreviewNavalShips();
      this.updateShips(0.016);
      this.updateEnvironment(0.016);
    }

    // Spawn synchronized AI enemies for Co-op Air Combat & Naval Strike Co-op
    if (payload.mode === 'coop' || payload.mode === 'coop_naval') {
      const diff = DIFFICULTY_PARAMS[payload.coopDifficulty];
      for (const desc of payload.coopEnemies) {
        this.spawnSyncedCoopEnemy(desc, diff.speed, false);
      }
      if (payload.mode === 'coop_naval' && this.ships.length > 0) {
        this.selectedTargetKey = this.ships[0].key;
        this.callbacks.onToast(
          `NAVAL STRIKE CO-OP: SINK ${payload.coopShips.length} ENEMY VESSELS WITH SQUADRON`
        );
      } else {
        if (this.enemies.length > 0) this.selectedTargetKey = this.enemies[0].key;
        this.callbacks.onToast(
          `CO-OP SORTIE: NEUTRALIZE ${payload.coopEnemies.length} SHARED HOSTILES`
        );
      }
    } else if (payload.mode === 'team_air') {
      const firstHostile = Array.from(this.mp.peers.values()).find((p) => this.isPeerHostile(p));
      if (firstHostile) this.selectedTargetKey = `peer_${firstHostile.id}`;
      this.callbacks.onToast(`TEAM AIR COMBAT — TEAM ${this.mp.myTeam.toUpperCase()} ENGAGED`);
    } else if (payload.mode === 'ffa_air') {
      const firstPeer = this.mp.peers.values().next().value as RemotePeerState | undefined;
      if (firstPeer) this.selectedTargetKey = `peer_${firstPeer.id}`;
      this.callbacks.onToast('FREE-FOR-ALL AIR COMBAT — WEAPONS FREE');
    } else {
      const firstPeer = this.mp.peers.values().next().value as RemotePeerState | undefined;
      this.selectedTargetKey = firstPeer ? `peer_${firstPeer.id}` : 'peer';
      this.callbacks.onToast(`1V1 DUEL LIVE — ENGAGE ${this.mp.peerName.toUpperCase()}`);
    }

    this.setPhase('playing');
  }

  private spawnSyncedCoopEnemy(desc: CoopEnemyDescriptor, speed: number, takingOff: boolean): void {
    if (this.enemies.some((e) => e.id === desc.id)) return;
    const rig = createEnemyJet(desc.type, this.maxAniso);
    const ex = desc.spawnPos[0];
    const ez = desc.spawnPos[2];
    const ey = takingOff
      ? desc.spawnPos[1]
      : Math.max(getTerrainHeight(ex, ez, this.config.gameMode, this.config.map) + 195, desc.spawnPos[1]);
    rig.root.position.set(ex, ey, ez);
    if (!takingOff) rig.root.lookAt(0, 330, 540);
    this.scene.add(rig.root);

    this.enemies.push({
      key: `jet_${desc.id}`,
      targetType: 'jet',
      id: desc.id,
      type: desc.type,
      callsign: `${desc.type} #${desc.id}`,
      rig,
      mesh: rig.root,
      pos: rig.root.position,
      quat: rig.root.quaternion,
      speed: takingOff ? 40 : speed,
      targetSpeed: speed,
      hp: desc.hp,
      maxHp: desc.maxHp,
      alive: desc.alive,
      takingOff,
      takeoffTimer: takingOff ? 2.6 : 0,
      gunCD: 2.5 + (desc.id % 3) * 0.7,
      missileCD: 6.0 + (desc.id % 4) * 1.6,
      evadeTimer: 0,
      smokeCD: 0,
    });
    this.mp.coopTargets.set(desc.id, { pos: rig.root.position.clone(), quat: rig.root.quaternion.clone() });
  }

  public applyCarrierJetLaunched(desc: CoopEnemyDescriptor): void {
    if (!this.mp.active || this.mp.mode !== 'coop_naval') return;
    const nd = NAVAL_DIFF_PARAMS[this.config.navalDifficulty];
    this.spawnSyncedCoopEnemy(desc, nd.jetSpeed, true);
    this.callbacks.onToast(`${desc.type} LAUNCHED FROM ENEMY CARRIER`);
  }

  public applyRemotePeerPose(playerId: string, pose: AircraftPosePayload): void {
    if (!this.mp.active) return;
    const peer = this.mp.peers.get(playerId) ?? this.mp.peers.values().next().value;
    if (!peer) return;
    peer.targetPos.set(pose.pos[0], pose.pos[1], pose.pos[2]);
    peer.targetQuat.set(pose.quat[0], pose.quat[1], pose.quat[2], pose.quat[3]).normalize();
    peer.vel.set(pose.vel[0], pose.vel[1], pose.vel[2]);
    peer.speed = pose.speed;
    peer.pitchInput = pose.pitchInput;
    peer.rollInput = pose.rollInput;
    peer.boosting = pose.boosting;
    peer.hp = pose.hp;
    peer.alive = pose.alive;
    this.syncPrimaryPeerFields();
  }

  public applyRemotePeerAction(playerId: string, action: CombatActionPayload): void {
    if (!this.mp.active) return;
    const peer = this.mp.peers.get(playerId);
    const hostileShooter = peer ? this.isPeerHostile(peer) : this.mp.mode === 'duel';

    if (action.kind === 'gun_burst') {
      const origin = new THREE.Vector3(action.origin[0], action.origin[1], action.origin[2]);
      const vel = new THREE.Vector3(action.vel[0], action.vel[1], action.vel[2]);
      const mesh = new THREE.Mesh(
        this.bulletGeo,
        hostileShooter ? this.enemyBulletMat : this.playerBulletMat
      );
      mesh.position.copy(origin);
      mesh.lookAt(_v1.copy(origin).add(vel));
      this.scene.add(mesh);
      this.bullets.push({
        mesh,
        vel,
        isPlayer: false,
        isRemotePeer: true,
        dmg: 0,
        life: 2.0,
      });
      if (peer) peer.muzzleTimer = 0.08;
      if (origin.distanceTo(this.playerPos) < 650) this.sfx.playGun();
    } else if (action.kind === 'missile_launch') {
      const origin = new THREE.Vector3(action.origin[0], action.origin[1], action.origin[2]);
      const dir = new THREE.Vector3(action.dir[0], action.dir[1], action.dir[2]).normalize();
      let target: { pos: THREE.Vector3; alive?: boolean; targetType?: string; deckY?: number } | null = null;
      if (action.targetKind === 'player' && action.targetId === this.mp.myId) {
        target = { pos: this.playerPos, alive: this.playerAlive };
      } else if (action.targetKind === 'player') {
        const tgtPeer = this.mp.peers.get(action.targetId);
        if (tgtPeer) target = { pos: tgtPeer.pos, alive: tgtPeer.alive };
      } else if (action.targetKind === 'enemy') {
        const e = this.enemies.find((en) => String(en.id) === action.targetId);
        if (e) target = e;
      } else if (action.targetKind === 'ship') {
        const s = this.ships.find((sh) => sh.mpShipId === action.targetId);
        if (s) target = s;
      }

      const mesh = new THREE.Mesh(this.missileBodyGeo, this.missileMat);
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(0.34, 2.6, 8),
        new THREE.MeshBasicMaterial({ color: 0xffb347, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      plume.rotation.x = Math.PI / 2;
      plume.position.z = 2.8;
      mesh.add(plume);
      mesh.position.copy(origin);
      mesh.lookAt(_v1.copy(origin).add(dir));
      this.scene.add(mesh);

      this.missiles.push({
        mesh,
        pos: mesh.position,
        quat: mesh.quaternion,
        dir,
        speed: 245,
        turnRate: 3.6,
        target,
        isPlayer: false,
        isRemotePeer: true,
        dmg: 0,
        decoyed: false,
        life: 9.0,
        smokeTimer: 0,
      });
      this.effects.spawnParticle(origin.x, origin.y, origin.z, 0, 3, 0, 11, 0.85, 'smoke', 0xcbd5e1);
      if (origin.distanceTo(this.playerPos) < 900) this.sfx.playMissileLaunch();
    } else if (action.kind === 'flare_deploy') {
      const origin = new THREE.Vector3(action.origin[0], action.origin[1], action.origin[2]);
      const baseVel = new THREE.Vector3(action.vel[0], action.vel[1], action.vel[2]);
      for (let i = 0; i < 6; i++) {
        const vel = baseVel.clone().add(new THREE.Vector3((Math.random() - 0.5) * 20, -10 - Math.random() * 8, (Math.random() - 0.5) * 20));
        this.flares.push({ pos: origin.clone(), vel, life: 3.2, smokeT: 0 });
        this.effects.spawnParticle(origin.x, origin.y, origin.z, vel.x * 0.4, vel.y * 0.4, vel.z * 0.4, 9, 0.5, 'flare');
      }
      if (origin.distanceTo(this.playerPos) < 700) this.sfx.playFlare();
    }
  }

  public applyCoopEnemiesSnapshot(enemies: CoopEnemyPosePayload[]): void {
    if (!this.mp.active || (this.mp.mode !== 'coop' && this.mp.mode !== 'coop_naval') || this.mp.isLeader) return;
    for (const snap of enemies) {
      let entry = this.mp.coopTargets.get(snap.id);
      if (!entry) {
        entry = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
        this.mp.coopTargets.set(snap.id, entry);
      }
      entry.pos.set(snap.pos[0], snap.pos[1], snap.pos[2]);
      entry.quat.set(snap.quat[0], snap.quat[1], snap.quat[2], snap.quat[3]).normalize();

      const entity = this.enemies.find((e) => e.id === snap.id);
      if (entity) {
        entity.hp = snap.hp;
        if (!snap.alive && entity.alive) {
          entity.alive = false;
          entity.mesh.visible = false;
        }
      }
    }
  }

  public applyCoopShipsSnapshot(ships: CoopShipPosePayload[]): void {
    if (!this.mp.active || this.mp.mode !== 'coop_naval' || this.mp.isLeader) return;
    for (const snap of ships) {
      let tgt = this.mp.shipTargets.get(snap.id);
      if (!tgt) {
        tgt = new THREE.Vector3();
        this.mp.shipTargets.set(snap.id, tgt);
      }
      tgt.set(snap.pos[0], snap.pos[1], snap.pos[2]);
      const entity = this.ships.find((s) => s.mpShipId === snap.id);
      if (entity) {
        entity.hp = snap.hp;
        if (!snap.alive && entity.alive) {
          entity.alive = false;
          entity.sinking = true;
        }
      }
    }
  }

  public applyRemoteDamage(
    targetKind: 'player' | 'enemy' | 'ship',
    targetId: string,
    hp: number,
    alive: boolean,
    players: MultiplayerPlayer[]
  ): void {
    if (!this.mp.active) return;
    for (const p of players) {
      if (p.id === this.mp.myId) {
        this.kills = p.kills;
      } else {
        const rp = this.mp.peers.get(p.id);
        if (rp) {
          rp.hp = p.hp;
          rp.maxHp = p.maxHp;
          rp.alive = p.alive;
          rp.kills = p.kills;
        }
      }
    }
    this.syncPrimaryPeerFields();

    if (targetKind === 'player' && targetId === this.mp.myId) {
      const tookDamage = hp < this.playerHp;
      this.playerHp = hp;
      this.playerAlive = alive;
      if (tookDamage) {
        this.camTrauma = Math.min(1, this.camTrauma + 0.48);
        this.damageFlash = Math.min(1, this.damageFlash + 0.72);
        this.sfx.playExplosion(false);
      }
      if (!alive && this.playerRig) {
        this.effects.spawnExplosion(this.playerPos, 2.2, {
          spawnDebris: true,
          groundY: getTerrainHeight(this.playerPos.x, this.playerPos.z, this.config.gameMode, this.config.map),
          isOcean: this.config.gameMode === 'naval',
        });
        this.playerRig.root.visible = false;
      }
    } else if (targetKind === 'player') {
      const rp = this.mp.peers.get(targetId);
      if (rp) {
        rp.hp = hp;
        rp.alive = alive;
        this.effects.spawnParticle(rp.pos.x, rp.pos.y, rp.pos.z, 0, 8, 0, 14, 0.45, 'fire');
        if (!alive) {
          this.sfx.playExplosion(true);
          this.effects.spawnExplosion(rp.pos, 2.4, {
            spawnDebris: true,
            groundY: getTerrainHeight(rp.pos.x, rp.pos.z, this.config.gameMode, this.config.map),
            isOcean: this.config.gameMode === 'naval',
          });
          rp.rig.root.visible = false;
        }
      }
    } else if (targetKind === 'enemy') {
      const e = this.enemies.find((en) => String(en.id) === targetId);
      if (e) {
        e.hp = hp;
        e.alive = alive;
        if (alive) {
          this.effects.spawnParticle(e.pos.x, e.pos.y, e.pos.z, 0, 6, 0, 11, 0.35, 'fire');
        }
      }
    } else if (targetKind === 'ship') {
      const s = this.ships.find((sh) => sh.mpShipId === targetId);
      if (s) {
        s.hp = hp;
        s.alive = alive;
        if (alive) {
          this.effects.spawnParticle(s.pos.x, s.deckY + 6, s.pos.z, 0, 14, 0, 16, 0.55, 'fire');
          this.effects.spawnParticle(s.pos.x, s.deckY + 8, s.pos.z, 0, 18, 0, 18, 1.4, 'smoke', 0x1a1c22);
        }
      }
    }
  }

  public applyCoopEnemyDestroyed(enemyId: number, killerName: string, players: MultiplayerPlayer[]): void {
    if (!this.mp.active) return;
    for (const p of players) {
      if (p.id === this.mp.myId) this.kills = p.kills;
      const rp = this.mp.peers.get(p.id);
      if (rp) rp.kills = p.kills;
    }
    this.syncPrimaryPeerFields();

    const e = this.enemies.find((en) => en.id === enemyId);
    if (e) {
      e.alive = false;
      e.mesh.visible = false;
      const gY = getTerrainHeight(e.pos.x, e.pos.z, this.config.gameMode, this.config.map);
      this.sfx.playExplosion(true);
      this.effects.spawnExplosion(e.pos, 2.2, {
        spawnDebris: true,
        groundY: gY,
        isOcean: this.config.gameMode === 'naval',
      });
      if (this.config.gameMode !== 'naval') {
        this.effects.spawnBurningCrater(e.pos.x, gY, e.pos.z, 0.95);
      }
      this.callbacks.onToast(`${killerName.toUpperCase()} SPLASHED ${e.callsign}`);
    }
  }

  public applyCoopShipDestroyed(
    shipId: string,
    shipKind: 'carrier' | 'warship',
    callsign: string,
    killerName: string,
    players: MultiplayerPlayer[]
  ): void {
    if (!this.mp.active) return;
    for (const p of players) {
      if (p.id === this.mp.myId) {
        this.kills = p.kills;
        this.shipsSunk = p.carriersSunk + p.warshipsSunk;
      }
      const rp = this.mp.peers.get(p.id);
      if (rp) rp.kills = p.kills;
    }
    this.syncPrimaryPeerFields();

    const s = this.ships.find((sh) => sh.mpShipId === shipId);
    if (s) {
      s.alive = false;
      s.sinking = true;
      s.sinkProgress = 0;
      this.sfx.playExplosion(true);
      this.sfx.playWaterSplash();
      this.effects.spawnExplosion(
        new THREE.Vector3(s.pos.x, s.deckY + 8, s.pos.z),
        shipKind === 'carrier' ? 3.2 : 2.3,
        { spawnDebris: true, groundY: -6, isOcean: true }
      );
      this.effects.spawnWaterSplash(s.pos, shipKind === 'carrier' ? 2.5 : 1.8);
      this.effects.spawnOilSlick(s.pos.x, s.pos.z, shipKind === 'carrier' ? 145 : 90);
      this.addShipScorchMark(s, new THREE.Vector3(s.pos.x, s.deckY + 1, s.pos.z));
      this.callbacks.onToast(`${killerName.toUpperCase()} SUNK ${callsign}!`);
    }
  }

  public applyMultiplayerMatchOver(_payload: MatchOverPayload): void {
    if (!this.mp.active) return;
    this.sfx.updateEngine(false, false);
    this.sfx.updateLockTone(false, false);
    this.setPhase('gameover');
  }

  public exitMultiplayerMatch(): void {
    this.mp.active = false;
    this.clearRemotePeers();
    this.returnToHangar();
  }

  public updateMultiplayerLeader(leaderId: string): void {
    if (!this.mp.active) return;
    this.mp.isLeader = leaderId === this.mp.myId;
  }

  public getMultiplayerSnapshotForTests(): {
    active: boolean;
    playerPos: [number, number, number];
    peerPos: [number, number, number];
    peerSkin: SkinKey;
    peerAlive: boolean;
    peerHp: number;
    enemiesCount: number;
    alliesCount: number;
    shipsCount: number;
    peersCount: number;
    samsCount: number;
    barrageCooldown: number;
    missilesCount: number;
    enemyTypes: string[];
    allyTypes: string[];
    carrierParkedTypes: string[];
    militaryObjectivesRemaining: number;
    phase: AppPhase;
    cinemaKind: string;
    cinemaPhase: string;
    killerSamName: string | null;
    killerSamPos: [number, number, number] | null;
    cameraPos: [number, number, number];
    allyPositions: Array<[number, number, number]>;
    allyMissileCDs: number[];
    allyAssignedTargets: Array<string | null>;
    cratersCount: number;
    aircraftId: AircraftId;
    playerMeshPos: [number, number, number] | null;
    playerMeshVisible: boolean;
    playerMeshRot: [number, number, number] | null;
    playerPosMeshDelta: number | null;
    camDistToCinematicMissile: number | null;
    isOceanImpact: boolean;
  } {
    const aliveEnemies = this.enemies.filter((e) => e.alive).length;
    const aliveSams = this.samSites.filter((sam) => sam.alive).length;
    const carrierParkedTypes: string[] = [];
    for (const s of this.ships) {
      if (s.kind === 'carrier' && s.alive) {
        for (const pj of s.parkedJets) carrierParkedTypes.push(pj.spec.shortLabel);
      }
    }
    const pRoot = this.playerRig?.root ?? null;
    const pMeshDelta = pRoot ? Number(pRoot.position.distanceTo(this.playerPos).toFixed(3)) : null;
    const cMsl = this.cinema.active && this.cinema.type === 'sam_kill' ? this.cinema.cinematicProps[0] ?? null : null;
    const camDistToMsl = cMsl && cMsl.visible ? Number(this.camera.position.distanceTo(cMsl.position).toFixed(2)) : null;
    return {
      active: this.mp.active,
      playerPos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
      peerPos: [this.mp.peerPos.x, this.mp.peerPos.y, this.mp.peerPos.z],
      peerSkin: this.mp.peerSkin,
      peerAlive: this.mp.peerAlive,
      peerHp: this.mp.peerHp,
      enemiesCount: aliveEnemies,
      alliesCount: this.allies.filter((a) => a.alive).length,
      shipsCount: this.ships.filter((s) => s.alive).length,
      peersCount: this.mp.peers.size,
      samsCount: aliveSams,
      barrageCooldown: this.barrageCooldown,
      missilesCount: this.missiles.length,
      enemyTypes: this.enemies.map((e) => e.type),
      allyTypes: this.allies.map((a) => a.type),
      carrierParkedTypes,
      militaryObjectivesRemaining: aliveEnemies + aliveSams,
      phase: this.phase,
      cinemaKind: this.cinema.active ? this.cinema.type : 'none',
      cinemaPhase: this.cinema.active ? this.cinema.phase : 'none',
      killerSamName: this.cinema.killerSam ? this.cinema.killerSam.name : null,
      killerSamPos: this.cinema.killerSam
        ? [this.cinema.killerSam.pos.x, this.cinema.killerSam.pos.y, this.cinema.killerSam.pos.z]
        : null,
      cameraPos: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      allyPositions: this.allies.filter((a) => a.alive).map((a) => [a.pos.x, a.pos.y, a.pos.z]),
      allyMissileCDs: this.allies.filter((a) => a.alive).map((a) => Number(a.missileCD.toFixed(2))),
      allyAssignedTargets: this.allies.filter((a) => a.alive).map((a) => a.assignedTargetKey),
      cratersCount: this.effects.craters.length,
      aircraftId: this.config.aircraft,
      playerMeshPos: pRoot ? [pRoot.position.x, pRoot.position.y, pRoot.position.z] : null,
      playerMeshVisible: pRoot ? pRoot.visible : false,
      playerMeshRot: pRoot ? [pRoot.rotation.x, pRoot.rotation.y, pRoot.rotation.z] : null,
      playerPosMeshDelta: pMeshDelta,
      camDistToCinematicMissile: camDistToMsl,
      isOceanImpact: this.cinema.isOceanImpact,
    };
  }

  /**
   * Non-visible verification helper used exclusively by automated browser tests to trigger
   * real combat damage paths deterministically without altering normal gameplay.
   */
  public triggerVerificationEventForTests(
    event:
      | 'sam_kill_player'
      | 'sam_kill_ally'
      | 'enemy_kill_player'
      | 'warship_kill_player'
      | 'carrier_kill_player'
      | 'fire_ally_missile'
  ): boolean {
    if (this.phase !== 'playing' || this.mp.active) return false;
    if (event === 'sam_kill_player') {
      const sam = this.samSites.find((s) => s.alive);
      if (!sam) return false;
      this.damagePlayer(999, sam, 'sam', sam.name);
      return true;
    }
    if (event === 'sam_kill_ally') {
      const sam = this.samSites.find((s) => s.alive);
      const ally = this.allies.find((a) => a.alive);
      if (!sam || !ally) return false;
      this.damageAlly(ally, 999, sam);
      return true;
    }
    if (event === 'enemy_kill_player') {
      this.damagePlayer(999, null, 'jet');
      return true;
    }
    if (event === 'warship_kill_player') {
      const ship = this.ships.find((s) => s.alive && s.kind === 'warship');
      this.damagePlayer(999, null, 'warship', ship?.callsign ?? 'ENEMY WARSHIP');
      return true;
    }
    if (event === 'carrier_kill_player') {
      const carrier = this.ships.find((s) => s.alive && s.kind === 'carrier');
      this.damagePlayer(999, null, 'carrier', carrier?.callsign ?? 'ENEMY AIRCRAFT CARRIER');
      return true;
    }
    if (event === 'fire_ally_missile') {
      const ally = this.allies.find((a) => a.alive);
      const target = this.enemies.find((e) => e.alive) ?? (this.config.gameMode === 'naval' ? this.ships.find((s) => s.alive) : null);
      if (!ally || !target) return false;
      this.fireMissile(ally.pos, ally.quat, target, false, 88, { isAlly: true });
      ally.missileCD = ALLY_MISSILE_COOLDOWN_SEC;
      return true;
    }
    return false;
  }

  private clearCombatEntities(): void {
    for (const b of this.bullets) this.scene.remove(b.mesh);
    this.bullets = [];
    for (const m of this.missiles) this.scene.remove(m.mesh);
    this.missiles = [];
    this.flares = [];
    for (const e of this.enemies) this.scene.remove(e.mesh);
    this.enemies = [];
    for (const a of this.allies) this.scene.remove(a.mesh);
    this.allies = [];
    for (const sam of this.samSites) this.scene.remove(sam.mesh);
    this.samSites = [];
    for (const p of this.cinema.cinematicProps) this.scene.remove(p);
    this.cinema.cinematicProps = [];
    this.clearRemotePeers();
    this.clearShips();
    this.clearMarkerNodes();
  }

  private clearShips(): void {
    for (const s of this.ships) this.scene.remove(s.mesh);
    this.ships = [];
  }

  private clearMarkerNodes(): void {
    const layer = this.hudRefs().markersLayer;
    if (layer) layer.innerHTML = '';
    this.markerNodes.clear();
  }

  public startMission(): void {
    this.sfx.init();
    this.mp.active = false;
    this.hangarPeerSkin = null;
    this.hangarPlatformGroup.visible = false;
    this.clearCombatEntities();
    if (this.hangarRig) {
      this.scene.remove(this.hangarRig.root);
      this.hangarRig = null;
    }
    if (this.hangarPeerRig) {
      this.scene.remove(this.hangarPeerRig.root);
      this.hangarPeerRig = null;
    }
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig = null;
    }

    const aircraftDef = AIRCRAFT_CATALOG[this.config.aircraft];
    const handling = aircraftDef.handling;
    this.sfx.setAircraftProfile(handling.engineBaseFreq, handling.engineBoostFreq, handling.gunProfile);

    this.kills = 0;
    this.shipsSunk = 0;
    this.samsDestroyed = 0;
    this.totalSamsSpawned = 0;
    this.barrageKills = 0;
    this.alliesSpawned = 0;
    this.alliesLost = 0;
    this.defeatedBySam = undefined;
    this.missilesFired = 0;
    this.missionTime = 0;
    this.hitstopTimer = 0;
    this.camTrauma = 0;
    this.damageFlash = 0;
    this.cinema.active = false;
    this.cinema.victimAlly = null;
    this.cinema.isOceanImpact = false;
    this.callbacks.onCinemaChange({ active: false, badge: '', subtitle: '' });

    this.keys = {};
    this.gunHeld = false;
    this.missileHeld = false;
    this.barrageHeld = false;
    this.barrageCooldown = 0;
    this.barrageQueue = null;
    this.boostHeld = false;
    this.joyX = 0;
    this.joyY = 0;

    this.cameraMode = 'chase';
    this.callbacks.onCameraChange('chase');

    this.buildWorld(false);

    // Create Player Fighter Jet (Su-30MKI, Su-57, F-35, F-22, J-20, or A-10)
    this.playerRig = createPlayableJet(
      this.config.aircraft,
      this.config.skin,
      this.maxAniso,
      this.isSoftwareGl,
      { isNight: this.config.timeOfDay === 'night' }
    );
    const isNaval = this.config.gameMode === 'naval';
    const spawnZ = isNaval ? 560 : this.config.map === 'base' ? 920 : 520;
    const spawnY = isNaval ? 235 : 325;
    this.playerPos.set(0, spawnY, spawnZ);
    this.playerQuat.identity();
    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.quaternion.copy(this.playerQuat);
    this.scene.add(this.playerRig.root);

    this.flight = {
      pitch: isNaval ? -0.14 : 0,
      yaw: 0,
      roll: 0,
      pitchRate: 0,
      yawRate: 0,
      speed: handling.baseSpeed,
      baseSpeed: handling.baseSpeed,
      boostSpeed: handling.boostSpeed,
      boostFuel: 100,
      gForce: 1.0,
    };
    this.playerHp = handling.maxHp;
    this.playerMaxHp = handling.maxHp;
    this.ghostHp = handling.maxHp;
    this.playerFlares = 6;
    this.flareRecharge = 0;
    this.gunCooldown = 0;
    this.barrelRollTimer = 0;
    this.playerAlive = true;
    this.locking = false;
    this.lockTarget = null;
    this.lockProgress = 0;
    this.locked = false;

    // Position chase camera smoothly behind spawn immediately
    this.camera.position.set(0, spawnY + 9, spawnZ + 25);
    this.camera.lookAt(0, isNaval ? spawnY - 22 : spawnY, spawnZ - 65);

    // Spawn Customizable Allied Fighter Jet Squadron (0..20) across Air Combat, Military Base & Naval Strike
    this.spawnAlliedSquadron();
    const allyMsg = this.alliesSpawned > 0 ? ` · ${this.alliesSpawned} ALLIED WINGMEN` : '';

    if (isNaval) {
      this.spawnNavalFleet();
      this.updateShips(0.016);
      this.updateEnvironment(0.016);
      this.callbacks.onToast(
        `${aircraftDef.designation} AIRBORNE — SINK ${this.config.carrierCount} CARRIER(S) & ${this.config.warshipCount} WARSHIP(S)${allyMsg}`
      );
    } else {
      this.spawnAirEnemies();
      if (this.config.map === 'base') {
        this.spawnMilitaryBaseDefences();
      }
      const samMsg = this.totalSamsSpawned > 0 ? ` · ${this.totalSamsSpawned} ACTIVE SAM DEFENCES` : '';
      this.callbacks.onToast(`${aircraftDef.designation} AIRBORNE — INTERCEPT ${this.config.enemyCount} HOSTILES${samMsg}${allyMsg}`);
    }

    this.setPhase('playing');
  }

  private spawnAlliedSquadron(): void {
    this.nextAllyId = 1;
    this.allies = [];
    this.alliesSpawned = 0;
    this.alliesLost = 0;

    const count = normalizeAllyCount(this.config.allyCount);
    if (count <= 0) return;

    const squadron = selectRandomAlliedSquadron(count);
    const isNaval = this.config.gameMode === 'naval';
    const baseSpeed = isNaval ? 82 : Math.max(76, DIFFICULTY_PARAMS[this.config.difficulty].speed * 1.06);

    for (let i = 0; i < squadron.length; i++) {
      const spec = squadron[i];
      const rig = createEnemyJet(spec.id, this.maxAniso, { isAlly: true });

      // Spread independent allied jets across distinct combat lanes & patrol altitudes (NOT glued to player)
      const lane = Math.floor(i / 2) + 1;
      const side = i % 2 === 0 ? -1 : 1;
      const lateral = side * (95 + (lane - 1) * 78 + (Math.random() - 0.5) * 35);
      const forwardZ = 135 + (lane - 1) * 58 + (Math.random() - 0.5) * 40;
      const altOff = (lane % 2 === 0 ? 34 : -18) + ((i % 4) - 1.5) * 22;

      const ax = this.playerPos.x + lateral;
      const az = this.playerPos.z - forwardZ;
      const minFloor = getTerrainHeight(ax, az, this.config.gameMode, this.config.map) + 115;
      const ay = Math.max(minFloor, this.playerPos.y + altOff);

      rig.root.position.set(ax, ay, az);
      // Give each ally a slightly varied initial combat heading so they fan out independently right away
      const headingYaw = side * (0.14 + (lane % 3) * 0.11);
      rig.root.quaternion.copy(this.playerQuat).multiply(_quat.setFromAxisAngle(_up, headingYaw));
      this.scene.add(rig.root);

      const id = this.nextAllyId++;
      const tunedHp = Math.round(135 * spec.hpMul);
      const tunedSpeed = baseSpeed * spec.speedMul * (0.94 + Math.random() * 0.14);
      this.allies.push({
        key: `ally_${id}`,
        targetType: 'ally',
        id,
        specId: spec.id,
        type: spec.shortLabel,
        fullName: spec.name,
        country: spec.country,
        callsign: `ALLY ${spec.shortLabel} #${id}`,
        rig,
        mesh: rig.root,
        pos: rig.root.position,
        quat: rig.root.quaternion,
        speed: tunedSpeed,
        targetSpeed: tunedSpeed,
        hp: tunedHp,
        maxHp: tunedHp,
        alive: true,
        gunCD: 0.45 + Math.random() * 0.75,
        missileCD: 2.0 + Math.random() * 4.5,
        evadeTimer: 0,
        smokeCD: 0,
        formationSlot: i,
        assignedTargetKey: null,
        targetEvalTimer: Math.random() * 0.6,
        patrolAngle: (i / Math.max(1, squadron.length)) * Math.PI * 2 + Math.random() * 0.5,
        patrolRadius: 680 + (i % 5) * 210,
        patrolAlt: Math.max(260, 310 + (i % 6) * 65),
        patrolDir: i % 2 === 0 ? 1 : -1,
        evadeHeading: (i * 1.37) % (Math.PI * 2),
      });
    }
    this.alliesSpawned = this.allies.length;
  }

  private spawnAirEnemies(): void {
    this.nextEnemyId = 1;
    const diff = DIFFICULTY_PARAMS[this.config.difficulty];
    const squadron = selectRandomEnemySquadron(this.config.enemyCount);

    for (let i = 0; i < squadron.length; i++) {
      const spec = squadron[i];
      const rig = createEnemyJet(spec.id, this.maxAniso);
      const spreadStep = squadron.length > 10 ? 0.16 : 0.22;
      const angle = (i - (squadron.length - 1) / 2) * spreadStep;
      const dist = 680 + (i % 4) * 115;
      const ex = Math.sin(angle) * dist + (Math.random() - 0.5) * 75;
      const ez = (this.config.map === 'base' ? 920 : 520) - Math.cos(angle) * dist;
      const ey = Math.max(getTerrainHeight(ex, ez, 'air', this.config.map) + 215, 310 + (Math.random() - 0.5) * 95);

      rig.root.position.set(ex, ey, ez);
      rig.root.lookAt(0, 325, this.config.map === 'base' ? 920 : 520);
      this.scene.add(rig.root);

      const id = this.nextEnemyId++;
      const tunedHp = Math.round(diff.hp * spec.hpMul);
      const tunedSpeed = diff.speed * spec.speedMul;
      this.enemies.push({
        key: `jet_${id}`,
        targetType: 'jet',
        id,
        type: spec.shortLabel,
        fullName: spec.name,
        country: spec.country,
        callsign: `${spec.shortLabel} #${id}`,
        rig,
        mesh: rig.root,
        pos: rig.root.position,
        quat: rig.root.quaternion,
        speed: tunedSpeed * (0.94 + Math.random() * 0.12),
        targetSpeed: tunedSpeed,
        hp: tunedHp,
        maxHp: tunedHp,
        alive: true,
        takingOff: false,
        takeoffTimer: 0,
        gunCD: 2.2 + Math.random() * 2.2,
        missileCD: 5.5 + Math.random() * diff.missileCD,
        evadeTimer: 0,
        smokeCD: 0,
      });
    }
    if (this.enemies.length > 0) this.selectedTargetKey = this.enemies[0].key;
  }

  private spawnMilitaryBaseDefences(): void {
    const slots = getMilitaryDefencePlacementSlots();
    // Shuffle slot order gently for tactical variation while keeping balanced spread
    const availableSlots = [...slots];
    const isNight = this.config.timeOfDay === 'night';
    let samId = 1;
    let slotCursor = 0;

    for (const sysId of DEFENCE_SYSTEM_IDS) {
      const count = clamp(Math.round(this.config.militaryDefences?.[sysId] ?? 0), 0, 3);
      if (count <= 0) continue;
      const spec = DEFENCE_SYSTEMS_CATALOG[sysId];
      for (let k = 0; k < count; k++) {
        if (slotCursor >= availableSlots.length) break;
        const slot = availableSlots[slotCursor++];
        const rig = createDefenceSystemModel(sysId, isNight);
        const groundY = getTerrainHeight(slot.x, slot.z, 'air', 'base');
        rig.root.position.set(slot.x, groundY, slot.z);
        rig.root.rotation.y = slot.yaw;
        this.scene.add(rig.root);

        const id = samId++;
        this.samSites.push({
          key: `sam_${id}`,
          targetType: 'sam',
          id,
          systemId: sysId,
          name: spec.name,
          shortName: spec.shortName,
          country: spec.country,
          callsign: `${spec.shortName} #${k + 1}`,
          rig,
          mesh: rig.root,
          pos: rig.root.position,
          hp: spec.maxHp,
          maxHp: spec.maxHp,
          alive: true,
          rangeM: spec.rangeM,
          cooldownSec: spec.cooldownSec,
          fireTimer: 3.5 + Math.random() * 4.5,
          missileSpeed: spec.missileSpeed,
          missileDmg: spec.missileDmg,
          salvoSize: spec.salvoSize,
          launchIdx: 0,
          detectedPlayer: false,
        });
      }
    }
    this.totalSamsSpawned = this.samSites.length;
  }

  private spawnNavalFleet(): void {
    this.nextEnemyId = 1;
    const nd = NAVAL_DIFF_PARAMS[this.config.navalDifficulty];
    let shipId = 1;

    for (let c = 0; c < this.config.carrierCount; c++) {
      const rig = createCarrierModel(this.maxAniso);
      const spreadX = (c - (this.config.carrierCount - 1) / 2) * 390;
      const z = -260 - (c % 2) * 195;
      rig.root.position.set(spreadX, 0, z);
      this.scene.add(rig.root);

      const parkedJets: Array<{ mesh: THREE.Group; spec: EnemyAircraftSpec; slot: { x: number; z: number } }> = [];
      const deckSlots = [
        { x: -16, z: 76 }, { x: -16, z: 32 }, { x: -16, z: -14 }, { x: -16, z: -58 },
      ];
      const deckSquadron = selectRandomEnemySquadron(deckSlots.length);
      deckSlots.forEach((slot, idx) => {
        const spec = deckSquadron[idx % deckSquadron.length];
        const jRig = createEnemyJet(spec.id, this.maxAniso, { showLandingGear: true });
        jRig.root.scale.setScalar(0.84);
        jRig.root.position.set(slot.x, 20.72, slot.z);
        jRig.abFlame.visible = false;
        rig.root.add(jRig.root);
        parkedJets.push({ mesh: jRig.root, spec, slot });
      });

      const id = shipId++;
      this.ships.push({
        key: `ship_${id}`,
        targetType: 'ship',
        kind: 'carrier',
        id,
        callsign: `CARRIER #${c + 1}`,
        rig,
        mesh: rig.root,
        pos: rig.root.position,
        hp: nd.carrierHp,
        maxHp: nd.carrierHp,
        alive: true,
        sinking: false,
        sinkProgress: 0,
        length: 254,
        width: 62,
        deckY: 19.0,
        speed: 5.5,
        aaCD: 2.5 + Math.random() * nd.shipAaCD,
        samCD: 6.0 + Math.random() * nd.shipSamCD,
        takeoffTimer: 3.2 + c * 3.8,
        parkedJets,
        burnSpots: [],
        sprayTimer: 0,
      });
    }

    for (let w = 0; w < this.config.warshipCount; w++) {
      const rig = createWarshipModel(this.maxAniso);
      const row = Math.floor(w / 4);
      const colIdx = w % 4;
      const colsInRow = Math.min(4, this.config.warshipCount - row * 4);
      const x = (colIdx - (colsInRow - 1) / 2) * 320 + (row % 2 === 0 ? 0 : 120);
      const z = (row === 0 ? 50 : -560) + (Math.random() - 0.5) * 90;
      rig.root.position.set(x, 0, z);
      this.scene.add(rig.root);

      const id = shipId++;
      this.ships.push({
        key: `ship_${id}`,
        targetType: 'ship',
        kind: 'warship',
        id,
        callsign: `WARSHIP #${w + 1}`,
        rig,
        mesh: rig.root,
        pos: rig.root.position,
        hp: nd.warshipHp,
        maxHp: nd.warshipHp,
        alive: true,
        sinking: false,
        sinkProgress: 0,
        length: 136,
        width: 22,
        deckY: 12.2,
        speed: 8.5,
        aaCD: 2.0 + Math.random() * nd.shipAaCD,
        samCD: 5.0 + Math.random() * nd.shipSamCD,
        takeoffTimer: 999,
        parkedJets: [],
        burnSpots: [],
        sprayTimer: 0,
      });
    }

    if (this.ships.length > 0) this.selectedTargetKey = this.ships[0].key;
  }

  private launchJetFromCarrier(carrier: ShipEntity): void {
    const nd = NAVAL_DIFF_PARAMS[this.config.navalDifficulty];
    const aliveJets = this.enemies.filter((e) => e.alive).length;
    if (aliveJets >= nd.maxAirJets) return;

    let spec: EnemyAircraftSpec =
      ENEMY_AIRCRAFT_CATALOG[Math.floor(Math.random() * ENEMY_AIRCRAFT_CATALOG.length)];
    let freedSlot: { x: number; z: number } | null = null;
    if (carrier.parkedJets.length > 0) {
      const parked = carrier.parkedJets.pop()!;
      spec = parked.spec;
      freedSlot = parked.slot;
      carrier.mesh.remove(parked.mesh);
    }

    const launchPos: [number, number, number] = [carrier.pos.x - 6, carrier.deckY + 2.2, carrier.pos.z + 65];

    // Steam catapult puff along runway
    for (let i = 0; i < 6; i++) {
      this.effects.spawnParticle(
        carrier.pos.x - 6, carrier.deckY + 1.5, carrier.pos.z + 65 - i * 12,
        (Math.random() - 0.5) * 6, 4 + Math.random() * 4, 8,
        9, 1.0, 'smoke', 0xdce8f2
      );
    }

    // Replenish carrier deck slot from hangar elevator with a fresh randomized international fighter
    if (carrier.alive && freedSlot) {
      const nextSpec = ENEMY_AIRCRAFT_CATALOG[Math.floor(Math.random() * ENEMY_AIRCRAFT_CATALOG.length)];
      const nextRig = createEnemyJet(nextSpec.id, this.maxAniso, { showLandingGear: true });
      nextRig.root.scale.setScalar(0.84);
      nextRig.root.position.set(freedSlot.x, 20.72, freedSlot.z);
      nextRig.abFlame.visible = false;
      carrier.mesh.add(nextRig.root);
      carrier.parkedJets.unshift({ mesh: nextRig.root, spec: nextSpec, slot: freedSlot });
    }

    // In Naval Strike Co-op, leader requests server-authoritative launch so every teammate gets the jet
    if (this.mp.active && this.mp.mode === 'coop_naval') {
      if (this.mp.isLeader) {
        this.mpHooks?.onSpawnCarrierJet(spec.shortLabel, launchPos);
      }
      return;
    }

    const rig = createEnemyJet(spec.id, this.maxAniso);
    rig.root.position.set(launchPos[0], launchPos[1], launchPos[2]);
    rig.root.rotation.set(0, 0, 0);
    this.scene.add(rig.root);

    const id = this.nextEnemyId++;
    const tunedHp = Math.round(nd.jetHp * spec.hpMul);
    const tunedSpeed = nd.jetSpeed * spec.speedMul * (0.94 + Math.random() * 0.12);
    this.enemies.push({
      key: `jet_${id}`,
      targetType: 'jet',
      id,
      type: spec.shortLabel,
      fullName: spec.name,
      country: spec.country,
      callsign: `${spec.shortLabel} #${id}`,
      rig,
      mesh: rig.root,
      pos: rig.root.position,
      quat: rig.root.quaternion,
      speed: 36,
      targetSpeed: tunedSpeed,
      hp: tunedHp,
      maxHp: tunedHp,
      alive: true,
      takingOff: true,
      takeoffTimer: 3.1,
      gunCD: 2.2,
      missileCD: 5.0 + Math.random() * nd.jetMslCD,
      evadeTimer: 0,
      smokeCD: 0,
    });

    this.callbacks.onToast(`${spec.shortLabel} (${spec.country.toUpperCase()}) LAUNCHING FROM ${carrier.callsign}`);
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.sfx.updateEngine(false, false);
    this.sfx.updateLockTone(false, false);
    this.setPhase('paused');
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.setPhase('playing');
  }

  public returnToHangar(): void {
    this.cinema.active = false;
    this.callbacks.onCinemaChange({ active: false, badge: '', subtitle: '' });
    this.sfx.updateEngine(false, false);
    this.sfx.updateLockTone(false, false);
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
      this.playerRig = null;
    }
    this.clearCombatEntities();
    this.setPhase('title');
    this.buildWorld(true);
    this.buildHangarShowcase();
  }

  public toggleCamera(): void {
    if (this.phase !== 'playing') return;
    this.cameraMode = this.cameraMode === 'chase' ? 'cockpit' : 'chase';
    this.callbacks.onCameraChange(this.cameraMode);
  }

  public cycleTarget(): void {
    if (this.phase !== 'playing') return;
    const targets = this.getAllAliveTargets();
    if (targets.length === 0) return;
    const idx = targets.findIndex((t) => t.key === this.selectedTargetKey);
    const next = targets[(idx + 1) % targets.length];
    this.selectedTargetKey = next.key;
    this.callbacks.onToast(`LOCK PRIORITY: ${next.callsign}`);
  }

  public cycleWeather(): void {
    const order = getWeatherOptionsForTheater(this.config.gameMode, this.config.map);
    const idx = order.indexOf(this.config.weather);
    const next = order[(idx + 1) % order.length];
    this.config.weather = next;
    this.applyWeatherImmediate(next);
    this.callbacks.onWeatherChange(next);
    this.callbacks.onToast(`WEATHER: ${WEATHER_PRESETS[next].label.toUpperCase()}`);
  }

  public triggerBarrelRoll(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.barrelRollTimer > 0) return;
    this.sfx.init();
    this.barrelRollTimer = 0.72;
    this.sfx.playFlybyWhoosh();
    this.callbacks.onToast('EVASIVE BARREL ROLL');
  }

  public deployFlares(): void {
    if (this.phase !== 'playing' || !this.playerAlive || this.playerFlares <= 0) return;
    this.sfx.init();
    this.playerFlares--;
    this.sfx.playFlare();

    _v1.set(0, 0, 1).applyQuaternion(this.playerQuat); // back
    _right.set(1, 0, 0).applyQuaternion(this.playerQuat);

    for (let i = 0; i < 6; i++) {
      const pos = this.playerPos.clone().addScaledVector(_v1, 5.5);
      const vel = _v1.clone()
        .multiplyScalar(24 + Math.random() * 14)
        .addScaledVector(_right, (i % 2 === 0 ? 1 : -1) * (14 + Math.random() * 16))
        .add(new THREE.Vector3(0, -14 - Math.random() * 10, 0));
      this.flares.push({ pos, vel, life: 3.4, smokeT: 0 });
      this.effects.spawnParticle(pos.x, pos.y, pos.z, vel.x * 0.4, vel.y * 0.4, vel.z * 0.4, 10, 0.55, 'flare');
    }
    this.effects.spawnDynamicFireLight(this.playerPos.x, this.playerPos.y - 2, this.playerPos.z, 3.2, 0.45);

    let deflected = 0;
    for (const m of this.missiles) {
      if (!m.isPlayer && !m.decoyed && m.pos.distanceTo(this.playerPos) < 580) {
        m.decoyed = true;
        m.target = this.flares[this.flares.length - 1];
        deflected++;
      }
    }
    if (this.mp.active) {
      this.mpHooks?.onSendAction({
        kind: 'flare_deploy',
        origin: [this.playerPos.x + _v1.x * 5.5, this.playerPos.y + _v1.y * 5.5, this.playerPos.z + _v1.z * 5.5],
        vel: [_v1.x * 26, -12, _v1.z * 26],
      });
    }

    if (deflected > 0) {
      this.callbacks.onToast(`FLARES DEFLECTED ${deflected} INCOMING MISSILE${deflected > 1 ? 'S' : ''}`);
    }
  }

  public setVirtualJoystick(nx: number, ny: number): void {
    this.joyX = clamp(nx, -1, 1);
    this.joyY = clamp(ny, -1, 1);
  }

  public setHoldAction(action: 'gun' | 'missile' | 'boost' | 'barrage', active: boolean): void {
    this.sfx.init();
    if (action === 'gun') {
      this.gunHeld = active;
    } else if (action === 'boost') {
      this.boostHeld = active;
    } else if (action === 'missile') {
      if (active) this.startMissileLock();
      else this.releaseMissileFire();
    } else if (action === 'barrage') {
      if (active) this.startBarrageLock();
      else this.releaseBarrageFire();
    }
  }

  private startMissileLock(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    this.missileHeld = true;
    this.barrageHeld = false;
    this.locking = true;
    this.lockProgress = 0;
    this.locked = false;
  }

  private releaseMissileFire(): void {
    if (!this.missileHeld) return;
    this.missileHeld = false;
    if (this.phase === 'playing' && this.playerAlive) {
      const tgt = this.locked || this.config.autoLock ? this.lockTarget : null;
      this.fireMissile(this.playerPos, this.playerQuat, tgt, true);
    }
    this.locking = false;
    this.lockProgress = 0;
    this.locked = false;
    this.lockTarget = null;
    this.sfx.updateLockTone(false, false);
  }

  private startBarrageLock(): void {
    if (this.phase !== 'playing' || !this.playerAlive) return;
    if (this.barrageCooldown > 0.05) {
      this.callbacks.onToast(`BARRAGE REARMING — ${this.barrageCooldown.toFixed(1)}S REMAINING`);
      return;
    }
    this.barrageHeld = true;
    this.missileHeld = false;
    this.locking = true;
    this.lockProgress = 0.25;
    this.locked = false;
  }

  private releaseBarrageFire(): void {
    if (!this.barrageHeld) return;
    this.barrageHeld = false;
    if (this.phase === 'playing' && this.playerAlive && this.barrageCooldown <= 0.05) {
      // STRICT TARGET-LOCK MECHANICS:
      // Only home when a confirmed target lock is active. Without confirmed lock,
      // all 5 Barrage missiles fire strictly straight forward unguided (never auto-homing).
      const tgt = resolveBarrageGuidanceTarget(this.locked, this.lockTarget);
      this.barrageCooldown = BARRAGE_COOLDOWN_SEC;
      this.barrageQueue = {
        remaining: BARRAGE_MISSILE_COUNT,
        timer: 0,
        firedIdx: 0,
        target: tgt,
      };
      this.callbacks.onToast(
        tgt
          ? `BARRAGE SALVO LAUNCHED (5x LOCKED) → ${tgt.callsign}`
          : 'BARRAGE SALVO LAUNCHED (5x UNGUIDED — STRAIGHT VECTOR)'
      );
    }
    this.locking = false;
    this.lockProgress = 0;
    this.locked = false;
    this.lockTarget = null;
    this.sfx.updateLockTone(false, false);
  }

  private fireGun(pos: THREE.Vector3, quat: THREE.Quaternion, isPlayer: boolean): void {
    _fwd.set(0, 0, -1).applyQuaternion(quat);
    _right.set(1, 0, 0).applyQuaternion(quat);
    const isWarthog = isPlayer && this.config.aircraft === 'a10';
    const offsets = isPlayer ? (isWarthog ? [-0.35, 0, 0.35] : [-1.15, 1.35]) : [0];
    const acc = this.config.gameMode === 'naval'
      ? NAVAL_DIFF_PARAMS[this.config.navalDifficulty].jetGunAcc
      : DIFFICULTY_PARAMS[this.config.difficulty].gunAcc;
    const playerGunDmg = AIRCRAFT_CATALOG[this.config.aircraft].handling.gunDamage;

    for (const off of offsets) {
      const mesh = new THREE.Mesh(this.bulletGeo, isPlayer ? this.playerBulletMat : this.enemyBulletMat);
      mesh.position.copy(pos).addScaledVector(_fwd, 7.5).addScaledVector(_right, off);
      mesh.quaternion.copy(quat);

      const spread = isPlayer ? (isWarthog ? 0.015 : 0.01) : 0.044 * (1.2 - acc);
      const vel = _fwd.clone();
      vel.x += (Math.random() - 0.5) * spread;
      vel.y += (Math.random() - 0.5) * spread;
      vel.z += (Math.random() - 0.5) * spread;
      vel.normalize().multiplyScalar(isPlayer ? 460 : 315);

      this.scene.add(mesh);
      this.bullets.push({
        mesh,
        vel,
        isPlayer,
        dmg: isPlayer
          ? playerGunDmg
          : this.config.gameMode === 'naval'
            ? NAVAL_DIFF_PARAMS[this.config.navalDifficulty].jetGunDmg
            : DIFFICULTY_PARAMS[this.config.difficulty].gunDmg,
        life: 2.2,
      });
    }

    if (isPlayer) {
      this.muzzleFlashTimer = 0.055;
      this.camTrauma = Math.min(1, this.camTrauma + (isWarthog ? 0.11 : 0.08));
      _v2.copy(pos).addScaledVector(_fwd, 5).addScaledVector(_right, isWarthog ? 0 : 1.4);
      this.effects.spawnParticle(_v2.x, _v2.y, _v2.z, _fwd.x * 20, _fwd.y * 20 + 2, _fwd.z * 20, 4.2, 0.35, 'smoke', 0x8b95a1);
      this.sfx.playGun();
      if (this.mp.active) {
        this.mpHooks?.onSendAction({
          kind: 'gun_burst',
          origin: [pos.x + _fwd.x * 7.5, pos.y + _fwd.y * 7.5, pos.z + _fwd.z * 7.5],
          vel: [_fwd.x * 460, _fwd.y * 460, _fwd.z * 460],
        });
      }
    }
  }

  private fireAllyGun(ally: AllyEntity): void {
    _fwd.set(0, 0, -1).applyQuaternion(ally.quat);
    const mesh = new THREE.Mesh(this.bulletGeo, this.allyBulletMat);
    mesh.position.copy(ally.pos).addScaledVector(_fwd, 7.2);
    mesh.quaternion.copy(ally.quat);

    const spread = 0.022;
    const vel = _fwd.clone();
    vel.x += (Math.random() - 0.5) * spread;
    vel.y += (Math.random() - 0.5) * spread;
    vel.z += (Math.random() - 0.5) * spread;
    vel.normalize().multiplyScalar(420);

    this.scene.add(mesh);
    this.bullets.push({
      mesh,
      vel,
      isPlayer: false,
      isAlly: true,
      dmg: 14,
      life: 2.1,
    });
  }

  private fireShipAA(ship: ShipEntity, targetPos: THREE.Vector3 = this.playerPos): void {
    const nd = NAVAL_DIFF_PARAMS[this.config.navalDifficulty];
    const origin = new THREE.Vector3(ship.pos.x, ship.deckY + 8.5, ship.pos.z - 16);
    const lead = targetPos.clone().sub(origin).normalize();
    const spread = this.config.navalDifficulty === 'easy' ? 0.11 : this.config.navalDifficulty === 'medium' ? 0.062 : 0.034;
    lead.x += (Math.random() - 0.5) * spread;
    lead.y += (Math.random() - 0.5) * spread;
    lead.z += (Math.random() - 0.5) * spread;
    lead.normalize();

    const mesh = new THREE.Mesh(this.bulletGeo, this.aaBulletMat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(lead));
    this.scene.add(mesh);

    // Muzzle flash on warship turret
    this.effects.spawnParticle(origin.x, origin.y, origin.z, lead.x * 15, lead.y * 15 + 3, lead.z * 15, 7, 0.18, 'fire');
    this.bullets.push({
      mesh,
      vel: lead.multiplyScalar(325),
      isPlayer: false,
      sourceKind: ship.kind,
      sourceLabel: ship.callsign,
      dmg: nd.aaDmg,
      life: 3.1,
    });
    if (origin.distanceTo(this.playerPos) < 880) this.sfx.playAAFlak();
  }

  private fireMissile(
    originPos: THREE.Vector3,
    shooterQuat: THREE.Quaternion | null,
    target: { pos: THREE.Vector3; alive?: boolean; targetType?: string; deckY?: number } | null,
    isPlayer: boolean,
    customDmg?: number,
    options?: {
      isBarrage?: boolean;
      isAlly?: boolean;
      barrageIdx?: number;
      sourceSam?: SamSiteEntity | null;
      sourceKind?: PlayerKillerKind;
      sourceLabel?: string;
      targetAlly?: AllyEntity | null;
      customSpeed?: number;
      wingOffset?: number;
    }
  ): void {
    const isBarrage = Boolean(options?.isBarrage);
    const isAlly = Boolean(options?.isAlly);
    const wingOff = options?.wingOffset ?? 0;
    const origin = originPos.clone().add(new THREE.Vector3(0, -1.2, 0));
    if (shooterQuat && wingOff !== 0) {
      _right.set(1, 0, 0).applyQuaternion(shooterQuat);
      origin.addScaledVector(_right, wingOff);
    }

    let forward: THREE.Vector3;
    if (!shooterQuat) {
      forward = target ? target.pos.clone().sub(origin).normalize() : new THREE.Vector3(0, 1, 0);
    } else {
      forward = new THREE.Vector3(0, 0, -1).applyQuaternion(shooterQuat);
    }

    const mesh = new THREE.Mesh(this.missileBodyGeo, this.missileMat);
    const barragePalette = isBarrage ? getBarrageExhaustPalette(this.config.timeOfDay) : null;
    const plumeColor = isBarrage
      ? barragePalette!.outerFlameHex
      : isAlly
        ? 0x34d399
        : options?.sourceSam
          ? 0xf97316
          : 0xffb347;
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(isBarrage ? 0.38 : 0.34, isBarrage ? 3.35 : 2.6, 8),
      new THREE.MeshBasicMaterial({
        color: plumeColor,
        transparent: true,
        opacity: isBarrage ? 0.88 : 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    plume.rotation.x = Math.PI / 2;
    plume.position.z = isBarrage ? 2.95 : 2.8;
    mesh.add(plume);

    let plumeCore: THREE.Mesh | undefined;
    if (isBarrage && barragePalette) {
      // Natural solid-propellant inner hot amber-orange exhaust core
      plumeCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 1.9, 7),
        new THREE.MeshBasicMaterial({
          color: barragePalette.innerCoreHex,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      plumeCore.rotation.x = Math.PI / 2;
      plumeCore.position.z = 2.2;
      mesh.add(plumeCore);
    }

    mesh.position.copy(origin).addScaledVector(forward, options?.sourceSam ? 2.5 : 6.5);
    mesh.lookAt(mesh.position.clone().add(forward));
    this.scene.add(mesh);

    const enemyDmg = customDmg !== undefined
      ? customDmg
      : this.config.gameMode === 'naval'
        ? NAVAL_DIFF_PARAMS[this.config.navalDifficulty].jetMslDmg
        : DIFFICULTY_PARAMS[this.config.difficulty].mslDmg;

    const playerMissileDmg = isBarrage
      ? Math.round(AIRCRAFT_CATALOG[this.config.aircraft].handling.missileDamage * 0.68)
      : AIRCRAFT_CATALOG[this.config.aircraft].handling.missileDamage;

    const allyMissileDmg = customDmg ?? 86;

    this.missiles.push({
      mesh,
      pos: mesh.position,
      quat: mesh.quaternion,
      dir: forward.clone(),
      speed: options?.customSpeed ?? (isBarrage ? 295 : isPlayer ? 255 : isAlly ? 245 : 172),
      turnRate: isBarrage ? 5.6 : isPlayer ? 4.1 : isAlly ? 3.9 : options?.sourceSam ? 2.65 : 2.25,
      target,
      targetAlly: options?.targetAlly ?? null,
      isPlayer,
      isAlly,
      isBarrage,
      sourceSam: options?.sourceSam ?? null,
      sourceKind: options?.sourceKind ?? (options?.sourceSam ? 'sam' : 'jet'),
      sourceLabel: options?.sourceLabel ?? options?.sourceSam?.name,
      smokeColor: isBarrage
        ? barragePalette!.smokeTones[(options?.barrageIdx ?? 0) % barragePalette!.smokeTones.length]
        : isAlly
          ? 0xbbf7d0
          : options?.sourceSam
            ? 0xe2e8f0
            : 0xd5dee8,
      dmg: isPlayer ? playerMissileDmg : isAlly ? allyMissileDmg : enemyDmg,
      decoyed: false,
      life: 11.5,
      smokeTimer: 0,
      fireTimer: 0,
      plumeMesh: isBarrage ? plume : undefined,
      plumeCoreMesh: plumeCore,
      exhaustPhase: Math.random() * Math.PI * 2,
    });

    // Ignition flash & realistic booster smoke puff at rail release
    if (isBarrage && barragePalette) {
      this.effects.spawnParticle(
        mesh.position.x - forward.x * 2.4,
        mesh.position.y - forward.y * 2.4,
        mesh.position.z - forward.z * 2.4,
        -forward.x * 22, -forward.y * 22, -forward.z * 22,
        5.8, 0.22, 'fire', barragePalette.fireTones[0],
        { grow: 0.6, turbulence: 2.0, gravity: -2.5, drag: 0.92, baseAlpha: 0.82 }
      );
      this.effects.spawnParticle(
        mesh.position.x - forward.x * 3.0,
        mesh.position.y - forward.y * 3.0,
        mesh.position.z - forward.z * 3.0,
        -forward.x * 8 + (Math.random() - 0.5) * 4.5,
        1.6,
        -forward.z * 8 + (Math.random() - 0.5) * 4.5,
        5.6, 1.35, 'smoke', barragePalette.ignitionSmokeHex,
        { grow: 3.3, turbulence: 4.5, gravity: -2.0, drag: 0.95, baseAlpha: this.config.timeOfDay === 'night' ? 0.48 : 0.56 }
      );
    } else {
      this.effects.spawnParticle(mesh.position.x, mesh.position.y, mesh.position.z, -forward.x * 18, -forward.y * 18, -forward.z * 18, 9, 0.38, 'fire');
      this.effects.spawnParticle(mesh.position.x, mesh.position.y, mesh.position.z, 0, 3, 0, 11, 0.9, 'smoke', 0xcbd5e1);
    }

    if (isPlayer) {
      this.missilesFired++;
      this.camTrauma = Math.min(1, this.camTrauma + (isBarrage ? 0.16 : 0.28));
      if (isBarrage) {
        this.sfx.playBarrageSalvoShot(options?.barrageIdx ?? 0);
      } else {
        this.sfx.playMissileLaunch();
      }
      if (this.mp.active) {
        let targetKind: 'player' | 'enemy' | 'ship' | 'none' = 'none';
        let targetId = '';
        if (target?.targetType === 'peer' && 'peerId' in target) {
          targetKind = 'player';
          targetId = String((target as { peerId: string }).peerId);
        } else if (target?.targetType === 'jet' && 'id' in target) {
          targetKind = 'enemy';
          targetId = String((target as EnemyEntity).id);
        } else if (target?.targetType === 'ship' && 'mpShipId' in target) {
          targetKind = 'ship';
          targetId = String((target as ShipEntity).mpShipId ?? '');
        }
        this.mpHooks?.onSendAction({
          kind: 'missile_launch',
          missileId: `msl_${Date.now()}_${this.missilesFired}`,
          origin: [mesh.position.x, mesh.position.y, mesh.position.z],
          dir: [forward.x, forward.y, forward.z],
          targetKind,
          targetId,
        });
      }
    }
  }

  private getAllAliveTargets(): LockableTarget[] {
    const list: LockableTarget[] = [];
    if (this.mp.active) {
      if (this.mp.mode === 'duel' || this.mp.mode === 'team_air' || this.mp.mode === 'ffa_air') {
        for (const p of this.mp.peers.values()) {
          if (p.alive && this.isPeerHostile(p)) {
            list.push({
              key: `peer_${p.id}`,
              targetType: 'peer',
              peerId: p.id,
              pos: p.pos,
              alive: p.alive,
              callsign: p.name.toUpperCase(),
            });
          }
        }
      } else if (this.mp.mode === 'coop') {
        for (const e of this.enemies) if (e.alive) list.push(e);
      } else if (this.mp.mode === 'coop_naval') {
        for (const s of this.ships) if (s.alive) list.push(s);
        for (const e of this.enemies) if (e.alive) list.push(e);
      }
      return list;
    }
    for (const e of this.enemies) if (e.alive) list.push(e);
    for (const sam of this.samSites) if (sam.alive) list.push(sam);
    if (this.config.gameMode === 'naval') {
      for (const s of this.ships) if (s.alive) list.push(s);
    }
    return list;
  }

  private findBestLockTarget(): LockableTarget | null {
    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat);
    const targets = this.getAllAliveTargets();
    let best: LockableTarget | null = null;
    let bestScore = Infinity;

    for (const t of targets) {
      if (t.targetType === 'ship') _v1.set(t.pos.x, t.deckY + 8, t.pos.z);
      else if (t.targetType === 'sam') _v1.set(t.pos.x, t.pos.y + 8, t.pos.z);
      else _v1.copy(t.pos);
      _v2.subVectors(_v1, this.playerPos);
      const dist = _v2.length();
      if (dist > 2400) continue;
      const angle = _fwd.angleTo(_v2.normalize());
      if (angle < 0.78) {
        const score = angle * 650 + dist * 0.42 - (t.key === this.selectedTargetKey ? 185 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = t;
        }
      }
    }
    return best;
  }

  private findNearestBuilding(x: number, z: number): BuildingEntity | null {
    let best: BuildingEntity | null = null;
    let bestDist = Infinity;
    for (const b of this.buildings) {
      if (b.destroyed) continue;
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  private findNearestAliveShip(x: number, z: number): ShipEntity | null {
    let best: ShipEntity | null = null;
    let bestDist = Infinity;
    for (const s of this.ships) {
      if (!s.alive) continue;
      const d = Math.hypot(s.pos.x - x, s.pos.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  private collapseBuilding(bldg: BuildingEntity): void {
    if (bldg.destroyed) return;
    bldg.destroyed = true;
    this.worldGroup.remove(bldg.mesh);

    this.sfx.playExplosion(true);
    this.effects.spawnExplosion(new THREE.Vector3(bldg.x, bldg.h * 0.45, bldg.z), 2.5, { spawnDebris: true, groundY: 0 });
    this.effects.spawnExplosion(new THREE.Vector3(bldg.x, bldg.h * 0.78, bldg.z), 1.9);

    for (let i = 0; i < 38; i++) {
      const sx = 5 + Math.random() * 12;
      const sy = 4 + Math.random() * 10;
      const sz = 5 + Math.random() * 12;
      this.effects.spawnDebrisChunk(
        bldg.x + (Math.random() - 0.5) * bldg.w,
        Math.random() * bldg.h,
        bldg.z + (Math.random() - 0.5) * bldg.d,
        (Math.random() - 0.5) * 95,
        18 + Math.random() * 58,
        (Math.random() - 0.5) * 95,
        sx, sy, sz,
        sy * 0.5,
        i % 3 === 0 ? 0x7dd3fc : 0x475569,
        { trailSmoke: i % 4 === 0 }
      );
    }

    this.effects.spawnBurningCrater(bldg.x, 0, bldg.z, 1.35);
    this.effects.spawnBurningCrater(bldg.x + 26, 0, bldg.z - 20, 0.85);
  }

  private addShipScorchMark(ship: ShipEntity, worldImpactPos: THREE.Vector3): void {
    const localPos = ship.mesh.worldToLocal(worldImpactPos.clone());
    localPos.y = ship.deckY + 0.48;
    localPos.x = clamp(localPos.x, -ship.width * 0.36, ship.width * 0.36);
    localPos.z = clamp(localPos.z, -ship.length * 0.36, ship.length * 0.36);

    const markGroup = new THREE.Group();
    markGroup.position.copy(localPos);

    const scorch = new THREE.Mesh(
      new THREE.CircleGeometry(12.5, 18),
      new THREE.MeshBasicMaterial({ color: 0x100e0e, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    scorch.rotation.x = -Math.PI / 2;
    markGroup.add(scorch);

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 14),
      new THREE.MeshBasicMaterial({ color: 0xff4d0a, polygonOffset: true, polygonOffsetFactor: -3 })
    );
    core.rotation.x = -Math.PI / 2;
    core.position.y = 0.16;
    markGroup.add(core);

    ship.mesh.add(markGroup);
    ship.burnSpots.push({ localPos: localPos.clone(), timer: 0 });
    this.effects.spawnDynamicFireLight(worldImpactPos.x, worldImpactPos.y + 8, worldImpactPos.z, 6.0, 5.5);
  }

  private damagePlayer(
    amount: number,
    sourceSam?: SamSiteEntity | null,
    killerKind?: PlayerKillerKind,
    killerLabel?: string
  ): void {
    if (!this.playerAlive || this.phase !== 'playing') return;
    if (this.mp.active) {
      this.camTrauma = Math.min(1, this.camTrauma + 0.42);
      this.damageFlash = Math.min(1, this.damageFlash + 0.65);
      this.mpHooks?.onReportSelfDamage(amount, 'ai');
      return;
    }
    this.playerHp = Math.max(0, this.playerHp - amount);
    this.camTrauma = Math.min(1, this.camTrauma + 0.48);
    this.damageFlash = Math.min(1, this.damageFlash + 0.72);
    if (this.playerHp <= 0) {
      this.playerAlive = false;
      this.sfx.updateEngine(false, false);
      this.sfx.updateLockTone(false, false);
      const resolvedKind: PlayerKillerKind = sourceSam ? 'sam' : (killerKind ?? 'jet');
      const plan = resolvePlayerDestructionCinematic({
        gameMode: this.config.gameMode,
        killerKind: resolvedKind,
      });
      if (plan.cinematicType === 'sam_kill' && sourceSam) {
        this.defeatedBySam = sourceSam.name;
        this.triggerSamKillCinematic(sourceSam);
      } else {
        this.triggerJetCrashCinematic(null, true, null, resolvedKind, killerLabel ?? plan.killerLabel);
      }
    }
  }

  private damageEnemy(enemy: EnemyEntity, amount: number, fromBarrage = false, byAlly = false): void {
    if (!enemy.alive) return;
    enemy.hp -= amount;
    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.kills++;
      if (fromBarrage) this.barrageKills++;
      this.hitstopTimer = byAlly ? 0 : 0.055;
      this.camTrauma = Math.min(1, this.camTrauma + (byAlly ? 0.15 : 0.45));
      if (byAlly && this.cinema.active) {
        this.scene.remove(enemy.mesh);
        this.effects.spawnExplosion(enemy.pos, 1.8, {
          spawnDebris: true,
          groundY: getTerrainHeight(enemy.pos.x, enemy.pos.z, this.config.gameMode, this.config.map),
          isOcean: this.config.gameMode === 'naval',
        });
        this.callbacks.onToast(`ALLIED SQUADRON DOWNED ${enemy.callsign}`);
        this.checkSoloMissionVictory();
        return;
      }
      if (fromBarrage) {
        this.triggerBarrageDestructionCinematic(enemy);
      } else if (byAlly) {
        this.scene.remove(enemy.mesh);
        this.sfx.playExplosion(true);
        const gY = getTerrainHeight(enemy.pos.x, enemy.pos.z, this.config.gameMode, this.config.map);
        this.effects.spawnExplosion(enemy.pos, 2.0, {
          spawnDebris: true,
          groundY: gY,
          isOcean: this.config.gameMode === 'naval',
        });
        this.callbacks.onToast(`ALLIED SQUADRON DOWNED ${enemy.callsign}`);
        this.checkSoloMissionVictory();
      } else {
        this.triggerJetCrashCinematic(enemy, false);
      }
    }
  }

  private damageAlly(ally: AllyEntity, amount: number, sourceSam?: SamSiteEntity | null): void {
    if (!ally.alive || this.phase !== 'playing') return;
    ally.hp = Math.max(0, ally.hp - amount);
    if (ally.hp <= 0) {
      ally.alive = false;
      this.alliesLost++;
      this.camTrauma = Math.min(1, this.camTrauma + 0.25);

      if (!this.cinema.active) {
        if (sourceSam) {
          this.triggerSamKillCinematic(sourceSam, ally);
        } else {
          this.triggerJetCrashCinematic(null, false, ally);
        }
      } else {
        this.scene.remove(ally.mesh);
        this.sfx.playExplosion(true);
        const isNaval = this.config.gameMode === 'naval';
        const gY = getTerrainHeight(ally.pos.x, ally.pos.z, this.config.gameMode, this.config.map);
        this.effects.spawnExplosion(ally.pos, 2.1, { spawnDebris: true, groundY: isNaval ? -6 : gY, isOcean: isNaval });
        if (isNaval) {
          this.effects.spawnWaterSplash(new THREE.Vector3(ally.pos.x, 1, ally.pos.z), 1.6);
        } else {
          this.effects.spawnBurningCrater(ally.pos.x, gY, ally.pos.z, 1.15);
        }
        this.callbacks.onToast(`${ally.callsign} SHOT DOWN`);
      }
    }
  }

  private damageShip(ship: ShipEntity, amount: number, hitPos?: THREE.Vector3, fromBarrage = false, byAlly = false): void {
    if (!ship.alive) return;
    ship.hp = Math.max(0, ship.hp - amount);
    if (hitPos) {
      this.effects.spawnParticle(hitPos.x, hitPos.y, hitPos.z, 0, 12, 0, 15, 0.55, 'fire');
      this.effects.spawnParticle(hitPos.x, hitPos.y + 3, hitPos.z, 0, 16, 0, 14, 1.3, 'smoke', 0x1b1e24);
    }
    if (ship.hp <= 0) {
      ship.alive = false;
      this.shipsSunk++;
      if (fromBarrage) this.barrageKills++;
      this.hitstopTimer = byAlly ? 0 : 0.065;
      if (fromBarrage) {
        this.triggerBarrageDestructionCinematic(ship);
      } else if (!this.cinema.active) {
        this.triggerShipDestructionCinematic(ship, false);
      } else {
        this.sfx.playExplosion(true);
        this.effects.spawnExplosion(new THREE.Vector3(ship.pos.x, ship.deckY + 8, ship.pos.z), 2.5, {
          spawnDebris: true,
          groundY: -6,
          isOcean: true,
        });
        this.checkSoloMissionVictory();
      }
    }
  }

  private damageSamSite(sam: SamSiteEntity, amount: number, hitPos?: THREE.Vector3, fromBarrage = false): void {
    if (!sam.alive) return;
    sam.hp = Math.max(0, sam.hp - amount);
    if (hitPos) {
      this.effects.spawnParticle(hitPos.x, hitPos.y + 2, hitPos.z, 0, 10, 0, 14, 0.5, 'fire');
      this.effects.spawnParticle(hitPos.x, hitPos.y + 5, hitPos.z, 0, 14, 0, 16, 1.4, 'smoke', 0x1e2228);
    }
    if (sam.hp <= 0) {
      sam.alive = false;
      this.samsDestroyed++;
      if (fromBarrage) this.barrageKills++;
      this.hitstopTimer = 0.055;
      this.camTrauma = Math.min(1, this.camTrauma + 0.52);

      if (fromBarrage) {
        this.triggerBarrageDestructionCinematic(sam);
      } else {
        this.destroySamSiteVisuals(sam);
        this.callbacks.onToast(`${sam.callsign} (${sam.country.toUpperCase()}) AIR DEFENCE DESTROYED`);
        this.checkSoloMissionVictory();
      }
    }
  }

  private checkSoloMissionVictory(): void {
    if (this.mp.active || this.phase !== 'playing') return;
    const outcome = evaluateMissionOutcome({
      gameMode: this.config.gameMode,
      map: this.config.map,
      playerAlive: this.playerAlive,
      aliveEnemies: this.enemies.filter((e) => e.alive).length,
      aliveShips: this.ships.filter((s) => s.alive).length,
      aliveSams: this.samSites.filter((sam) => sam.alive).length,
    });
    if (outcome === 'victory') {
      this.triggerVictoryFlybyCinematic();
    }
  }

  private destroySamSiteVisuals(sam: SamSiteEntity): void {
    this.scene.remove(sam.mesh);
    this.sfx.playExplosion(true);
    const groundY = getTerrainHeight(sam.pos.x, sam.pos.z, 'air', this.config.map);
    this.effects.spawnExplosion(new THREE.Vector3(sam.pos.x, groundY + 6, sam.pos.z), 2.4, {
      spawnDebris: true,
      groundY,
    });
    this.effects.spawnBurningCrater(sam.pos.x, groundY, sam.pos.z, 1.35);
    for (let i = 0; i < 12; i++) {
      this.effects.spawnDebrisChunk(
        sam.pos.x + (Math.random() - 0.5) * 14,
        groundY + 5 + Math.random() * 6,
        sam.pos.z + (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 48,
        18 + Math.random() * 26,
        (Math.random() - 0.5) * 48,
        2.6, 1.2, 3.2,
        groundY + 0.8,
        0x2e352b,
        { trailSmoke: i % 2 === 0 }
      );
    }
  }

  // =========================================================================
  // DIRECTED CINEMATIC CAMERA SYSTEM (JET CRASHES & NAVAL SINKINGS)
  // =========================================================================
  private triggerJetCrashCinematic(
    victimJet: EnemyEntity | null,
    isPlayerVictim: boolean,
    victimAlly: AllyEntity | null = null,
    killerKind: PlayerKillerKind = 'jet',
    killerLabel?: string
  ): void {
    if (this.cinema.active) return;

    this.setPhase('cinematic');
    this.cinema.active = true;
    this.cinema.type = 'jet';
    this.cinema.victimJet = victimJet;
    this.cinema.victimAlly = victimAlly;
    this.cinema.victimShip = null;
    this.cinema.isPlayerVictim = isPlayerVictim;
    this.cinema.isOceanImpact = this.config.gameMode === 'naval';
    this.cinema.phase = 'strike';
    this.cinema.timer = 0;
    this.cinema.flybyDone = false;
    this.cinema.finalPassDone = false;
    this.cinema.targetBuilding = null;
    this.cinema.targetShip = null;
    this.cinema.pendingShipDestruction = null;
    this.cinema.debrisTimer = 0;

    const vPos = isPlayerVictim ? this.playerPos : victimAlly ? victimAlly.pos : victimJet!.pos;
    const vQuat = isPlayerVictim ? this.playerQuat : victimAlly ? victimAlly.quat : victimJet!.quat;
    const vMesh = isPlayerVictim
      ? this.playerRig?.root ?? null
      : victimAlly
        ? victimAlly.mesh
        : victimJet!.mesh;
    const playerShort = AIRCRAFT_CATALOG[this.config.aircraft].designation;

    // Ensure enough altitude for dramatic spiraling descent before syncing mesh & camera
    const minFallAlt = getTerrainHeight(vPos.x, vPos.z, this.config.gameMode, this.config.map) + 165;
    if (vPos.y < minFallAlt) vPos.y = minFallAlt;

    if (isPlayerVictim && this.playerRig) {
      // Reveal & explicitly sync the player's actual aircraft mesh (all 6 playable jets, even from cockpit view)
      this.playerRig.root.visible = true;
      this.playerRig.root.position.copy(vPos);
      this.playerRig.root.quaternion.copy(this.playerQuat);
      for (const b of this.playerRig.burners) b.scale.set(0.01, 0.01, 0.01);
      this.playerRig.afterburnerLight.intensity = 0;
      this.playerRig.muzzleFlash.visible = false;
      this.playerRig.muzzleLight.intensity = 0;
      (this.playerRig.vortexLeft.material as THREE.MeshBasicMaterial).opacity = 0;
      (this.playerRig.vortexRight.material as THREE.MeshBasicMaterial).opacity = 0;
    } else if (!isPlayerVictim) {
      this.cinema.savedPlayerPos.copy(this.playerPos);
      this.cinema.savedPlayerQuat.copy(this.playerQuat);
      if (vMesh) {
        vMesh.visible = true;
        vMesh.position.copy(vPos);
      }
    }

    // Position external cinematic camera cleanly around the struck player jet immediately
    if (isPlayerVictim) {
      this.camera.position.set(vPos.x + 40, vPos.y + 15, vPos.z + 40);
      this.camera.lookAt(vPos);
    }

    // Initial violent mid-air strike explosion + flying metallic aircraft fragments
    this.sfx.playExplosion(true);
    this.effects.spawnExplosion(vPos, 1.55, {
      spawnDebris: true,
      groundY: getTerrainHeight(vPos.x, vPos.z, this.config.gameMode, this.config.map),
      isOcean: this.config.gameMode === 'naval',
    });

    _fwd.set(0, 0, -1).applyQuaternion(vQuat);
    this.cinema.fallVel.copy(_fwd).multiplyScalar(68);
    this.cinema.fallVel.y = -34;
    this.cinema.spinVel.set(2.3 + Math.random() * 0.6, 2.5, 5.6);

    const killerText = (killerLabel ?? resolvePlayerDestructionCinematic({
      gameMode: this.config.gameMode,
      killerKind,
    }).killerLabel).toUpperCase();

    let subtitle = '';
    if (victimAlly) {
      subtitle = this.config.gameMode === 'naval'
        ? `${victimAlly.callsign} SHOT DOWN OVER OCEAN — PLUNGING INTO SEA`
        : `${victimAlly.callsign} SHOT DOWN BY HOSTILES — CRASHING TO TERRAIN`;
    } else if (this.config.gameMode === 'naval' && isPlayerVictim) {
      subtitle = `${playerShort} SHOT DOWN BY ${killerText} — SPIRALING INTO OCEAN`;
    } else if (this.config.gameMode === 'naval' && !isPlayerVictim) {
      const ship = this.findNearestAliveShip(vPos.x, vPos.z);
      if (ship) {
        this.cinema.targetShip = ship;
        const aimPoint = new THREE.Vector3(
          ship.pos.x + (Math.random() - 0.5) * ship.width * 0.42,
          ship.deckY + 2,
          ship.pos.z + (Math.random() - 0.5) * ship.length * 0.42
        );
        const toShip = aimPoint.clone().sub(vPos);
        if (toShip.length() > 380 || toShip.length() < 95) {
          toShip.normalize();
          vPos.copy(aimPoint).addScaledVector(toShip, -225);
          vPos.y = Math.max(vPos.y, 145);
        }
        this.cinema.fallVel.copy(aimPoint).sub(vPos).normalize().multiplyScalar(102);
        subtitle = `${victimJet!.callsign} CRIPPLED — ${playerShort} HIGH-SPEED FLYBY ONTO ${ship.callsign}`;
      } else {
        subtitle = `${victimJet!.callsign} DESTROYED — ${playerShort} VICTORY FLYBY OVER OCEAN`;
      }
    } else if (this.config.gameMode === 'air' && this.config.map === 'city' && !isPlayerVictim) {
      const bldg = this.findNearestBuilding(vPos.x + _fwd.x * 165, vPos.z + _fwd.z * 165);
      if (bldg) {
        this.cinema.targetBuilding = bldg;
        const aimPoint = new THREE.Vector3(bldg.x, bldg.h * 0.52, bldg.z);
        const toBldg = aimPoint.clone().sub(vPos);
        if (toBldg.length() > 380 || toBldg.length() < 95) {
          toBldg.normalize();
          vPos.copy(aimPoint).addScaledVector(toBldg, -235);
          vPos.y = Math.max(vPos.y, bldg.h + 100);
        }
        this.cinema.fallVel.copy(aimPoint).sub(vPos).normalize().multiplyScalar(96);
      }
      subtitle = `${victimJet!.callsign} SHOT DOWN — ${playerShort} FLYBY THROUGH SKYLINE`;
    } else {
      subtitle = isPlayerVictim
        ? `${playerShort} SHOT DOWN BY ${killerText} — BURNING & FALLING TO TERRAIN`
        : `${victimJet!.callsign} SPLASHED — ${playerShort} SUPERSONIC FLYBY`;
    }

    if (!isPlayerVictim && !victimAlly) {
      const side = new THREE.Vector3(1, 0.16, 0.3).normalize();
      this.cinema.flybyStart.copy(vPos).addScaledVector(side, -155).add(new THREE.Vector3(0, 12, 42));
      this.cinema.flybyDir.copy(vPos).add(new THREE.Vector3(0, -30, 0)).sub(this.cinema.flybyStart).normalize();
    }

    this.callbacks.onCinemaChange({
      active: true,
      badge: isPlayerVictim
        ? this.config.gameMode === 'naval'
          ? 'MAYDAY — AIRCRAFT DOWN AT SEA'
          : 'MAYDAY — AIRCRAFT SHOT DOWN'
        : victimAlly
          ? 'ALLY DOWN — MAYDAY'
          : 'KILL CAM — TACTICAL FLYBY',
      subtitle,
    });
  }

  private triggerShipDestructionCinematic(ship: ShipEntity, preserveSavedPlayer: boolean): void {
    this.setPhase('cinematic');
    this.cinema.active = true;
    this.cinema.type = 'ship';
    this.cinema.victimShip = ship;
    this.cinema.victimJet = null;
    this.cinema.isPlayerVictim = false;
    this.cinema.phase = 'ship_explode';
    this.cinema.timer = 0;
    this.cinema.shipBlastCount = 0;
    this.cinema.impactPos.copy(ship.pos);

    if (!preserveSavedPlayer) {
      this.cinema.savedPlayerPos.copy(this.playerPos);
      this.cinema.savedPlayerQuat.copy(this.playerQuat);
    }

    ship.sinking = true;
    ship.sinkProgress = 0;

    // Initial magazine detonation, structural steel debris, towering water geyser & burning oil slick
    this.sfx.playExplosion(true);
    this.sfx.playWaterSplash();
    this.effects.spawnExplosion(
      new THREE.Vector3(ship.pos.x, ship.deckY + 8, ship.pos.z),
      ship.kind === 'carrier' ? 3.2 : 2.4,
      { spawnDebris: true, groundY: -6, isOcean: true }
    );
    this.effects.spawnWaterSplash(ship.pos, ship.kind === 'carrier' ? 2.6 : 1.9);
    this.effects.spawnOilSlick(ship.pos.x, ship.pos.z, ship.kind === 'carrier' ? 155 : 95);

    this.callbacks.onCinemaChange({
      active: true,
      badge: ship.kind === 'carrier' ? 'AIRCRAFT CARRIER SUNK' : 'WARSHIP DESTROYED',
      subtitle: `${ship.callsign} MAGAZINE DETONATION — LISTING & SINKING`,
    });
  }

  private clearCinematicProps(): void {
    for (const p of this.cinema.cinematicProps) this.scene.remove(p);
    this.cinema.cinematicProps = [];
  }

  private makeCinematicMissileMesh(plumeHex: number, innerCoreHex?: number): THREE.Mesh {
    const mesh = new THREE.Mesh(this.missileBodyGeo, this.missileMat);
    mesh.scale.setScalar(1.35);
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 3.5, 8),
      new THREE.MeshBasicMaterial({
        color: plumeHex,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    plume.rotation.x = Math.PI / 2;
    plume.position.z = 2.9;
    mesh.add(plume);
    if (innerCoreHex !== undefined) {
      const core = new THREE.Mesh(
        new THREE.ConeGeometry(0.19, 1.95, 7),
        new THREE.MeshBasicMaterial({
          color: innerCoreHex,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      core.rotation.x = Math.PI / 2;
      core.position.z = 2.2;
      mesh.add(core);
    }
    this.scene.add(mesh);
    this.cinema.cinematicProps.push(mesh);
    return mesh;
  }

  /**
   * Ground-Based SAM Destruction Cinematic Replay (Player OR Allied Jet)
   * Opening Focus (sam_focus): Immediate camera focus directly on the exact responsible SAM defence system
   * Scene 1 (sam_scene1): Same ground SAM defence system launching interceptor missile with booster smoke & flame
   * Scene 2 (sam_scene2): Close missile-tracking chase cam visibly following missile hunting the aircraft through the sky
   * Scene 3 (sam_scene3): Dramatic missile impact & mid-air explosion
   * Scene 4 (sam_scene4): Burning, spinning aircraft spiraling down with smoke & debris
   * Scene 5 (sam_scene5): Ground crash with burning crater, flames & rising smoke -> Mission Result / Return to Flight
   */
  private triggerSamKillCinematic(sam: SamSiteEntity, victimAlly: AllyEntity | null = null): void {
    if (this.cinema.active) return;
    this.clearCinematicProps();
    this.setPhase('cinematic');
    this.cinema.active = true;
    this.cinema.type = 'sam_kill';
    this.cinema.killerSam = sam;
    this.cinema.victimJet = null;
    this.cinema.victimAlly = victimAlly;
    this.cinema.victimShip = null;
    this.cinema.victimSam = null;
    this.cinema.isPlayerVictim = !victimAlly;
    this.cinema.phase = 'sam_focus';
    this.cinema.timer = 0;
    this.cinema.debrisTimer = 0;

    // Always preserve safe player restore state
    this.cinema.savedPlayerPos.copy(this.playerPos);
    this.cinema.savedPlayerQuat.copy(this.playerQuat);
    if (!victimAlly && this.playerRig) {
      this.playerRig.root.visible = true;
      (this.playerRig.vortexLeft.material as THREE.MeshBasicMaterial).opacity = 0;
      (this.playerRig.vortexRight.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    const targetPos = victimAlly ? victimAlly.pos : this.playerPos;
    const groundY = getTerrainHeight(targetPos.x, targetPos.z, 'air', this.config.map);
    targetPos.y = Math.max(targetPos.y, groundY + 195);
    this.cinema.samTargetAirPos.copy(targetPos);
    this.cinema.samOrigin.copy(sam.pos).add(new THREE.Vector3(0, 14, 0));

    // Prepare dedicated replay interceptor missile (hidden during opening defence focus; revealed at launch)
    const mMesh = this.makeCinematicMissileMesh(0xf97316, 0xffb85c);
    mMesh.position.copy(this.cinema.samOrigin);
    mMesh.visible = false;

    // Cut camera immediately onto the specific responsible SAM defence battery
    const initAng = 0.42;
    this.camera.position.set(
      sam.pos.x + Math.cos(initAng) * 32,
      sam.pos.y + 11.5,
      sam.pos.z + Math.sin(initAng) * 32
    );
    this.camera.lookAt(sam.pos.x, sam.pos.y + 7.5, sam.pos.z);

    const victimLabel = victimAlly
      ? victimAlly.callsign
      : AIRCRAFT_CATALOG[this.config.aircraft].designation;
    this.callbacks.onCinemaChange({
      active: true,
      badge: `AIR DEFENCE BATTERY · ${sam.shortName}`,
      subtitle: `${sam.name.toUpperCase()} (${sam.country.toUpperCase()}) LOCKED ONTO ${victimLabel}`,
    });
  }

  private triggerVictoryFlybyCinematic(): void {
    if (this.cinema.active) return;
    this.clearCinematicProps();
    this.setPhase('cinematic');
    this.cinema.active = true;
    this.cinema.type = 'victory_flyby';
    this.cinema.victimJet = null;
    this.cinema.victimAlly = null;
    this.cinema.victimShip = null;
    this.cinema.victimSam = null;
    this.cinema.killerSam = null;
    this.cinema.isPlayerVictim = false;
    this.cinema.phase = 'victory_pass';
    this.cinema.timer = 0;

    this.cinema.savedPlayerPos.copy(this.playerPos);
    this.cinema.savedPlayerQuat.copy(this.playerQuat);
    this.sfx.playFlybyWhoosh();

    const playerShort = AIRCRAFT_CATALOG[this.config.aircraft].designation;
    const isBase = this.config.gameMode === 'air' && this.config.map === 'base';
    const isNaval = this.config.gameMode === 'naval';
    this.callbacks.onCinemaChange({
      active: true,
      badge: 'MISSION COMPLETED',
      subtitle: isBase
        ? `ALL ENEMY JETS & AIR DEFENCES DESTROYED — ${playerShort} VICTORY PASS`
        : isNaval
          ? `HOSTILE FLEET NEUTRALIZED — ${playerShort} VICTORY PASS`
          : `AIR SUPERIORITY ACHIEVED — ${playerShort} VICTORY PASS`,
    });
  }

  /**
   * 5-Scene Barrage Missile Destruction Cinematic Replay
   * Scene 1: Player jet launching 5 missiles in rapid sequence
   * Scene 2: 5-missile formation streaking through sky with smoke trails
   * Scene 3: Chained 5-missile target impact explosions
   * Scene 4: Target destruction (SAM crater / Jet crash handoff / Ship sinking handoff)
   * Scene 5: Smooth return to live gameplay
   */
  private triggerBarrageDestructionCinematic(target: EnemyEntity | ShipEntity | SamSiteEntity): void {
    if (this.cinema.active) return;
    this.clearCinematicProps();
    this.setPhase('cinematic');
    this.cinema.active = true;
    this.cinema.type = 'barrage_kill';
    this.cinema.barrageTarget = target;
    this.cinema.victimJet = target.targetType === 'jet' ? target : null;
    this.cinema.victimShip = target.targetType === 'ship' ? target : null;
    this.cinema.victimSam = target.targetType === 'sam' ? target : null;
    this.cinema.isPlayerVictim = false;
    this.cinema.phase = 'barrage_scene1';
    this.cinema.timer = 0;
    this.cinema.barrageBlastsDone = 0;

    this.cinema.savedPlayerPos.copy(this.playerPos);
    this.cinema.savedPlayerQuat.copy(this.playerQuat);
    this.cinema.barrageOrigin.copy(this.playerPos);
    this.cinema.barrageTargetPos.copy(target.pos);
    if (target.targetType === 'ship') this.cinema.barrageTargetPos.y = target.deckY + 8;
    else if (target.targetType === 'sam') this.cinema.barrageTargetPos.y += 8;

    // Create 5 Barrage replay missiles with realistic orange rocket propulsion flames
    const barragePal = getBarrageExhaustPalette(this.config.timeOfDay);
    for (let i = 0; i < BARRAGE_MISSILE_COUNT; i++) {
      const m = this.makeCinematicMissileMesh(barragePal.outerFlameHex, barragePal.innerCoreHex);
      m.visible = false;
    }

    const playerShort = AIRCRAFT_CATALOG[this.config.aircraft].designation;
    this.callbacks.onCinemaChange({
      active: true,
      badge: 'SCENE 1/5 · BARRAGE SALVO LAUNCH',
      subtitle: `${playerShort} RELEASES 5-MISSILE BARRAGE TOWARD ${target.callsign}`,
    });
  }

  private updateCinematic(dt: number): void {
    this.cinema.timer += dt;

    // 0. HEROIC MISSION COMPLETED VICTORY FLYBY CINEMATIC
    if (this.cinema.type === 'victory_flyby') {
      if (this.playerRig) {
        this.playerRig.root.visible = true;
        _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat);
        this.playerPos.addScaledVector(_fwd, 95 * dt);
        this.playerPos.y = Math.max(
          getTerrainHeight(this.playerPos.x, this.playerPos.z, this.config.gameMode, this.config.map) + 185,
          this.playerPos.y + 8 * dt
        );
        this.playerRig.root.position.copy(this.playerPos);
        this.playerRig.root.quaternion.copy(this.playerQuat);
        for (const b of this.playerRig.burners) b.scale.set(1.25, 1.25, 2.0 + Math.random() * 0.3);
        const ang = 0.55 + this.cinema.timer * 0.55;
        _v1.set(
          this.playerPos.x + Math.sin(ang) * 34,
          this.playerPos.y + 8,
          this.playerPos.z + Math.cos(ang) * 34
        );
        this.camera.position.lerp(_v1, 1 - Math.exp(-7 * dt));
        this.camera.lookAt(this.playerPos);
      }
      if (this.cinema.timer >= 2.35) {
        this.finishCinematic();
      }
      return;
    }

    // 0A. 5-SCENE GROUND-BASED SAM DESTRUCTION REPLAY (PLAYER OR ALLIED JET)
    if (this.cinema.type === 'sam_kill' && this.cinema.killerSam) {
      const sam = this.cinema.killerSam;
      const mMesh = this.cinema.cinematicProps[0];
      const vAlly = this.cinema.victimAlly;
      const vPos = vAlly ? vAlly.pos : this.playerPos;
      const vQuat = vAlly ? vAlly.quat : this.playerQuat;
      const vMesh = vAlly ? vAlly.mesh : this.playerRig?.root ?? null;
      const victimLabel = vAlly ? vAlly.callsign : AIRCRAFT_CATALOG[this.config.aircraft].designation;
      const targetAirPos = this.cinema.samTargetAirPos;

      if (this.cinema.phase === 'sam_focus') {
        // Scene 1 (Opening): Immediate clear focus directly on the exact SAM defence system responsible for the kill
        sam.rig.radarDish.rotation.y += dt * 2.8;
        const ang = 0.42 + this.cinema.timer * 0.28;
        const dist = 31 - this.cinema.timer * 3.0;
        _v1.set(
          sam.pos.x + Math.cos(ang) * dist,
          sam.pos.y + 11.2 + this.cinema.timer * 1.4,
          sam.pos.z + Math.sin(ang) * dist
        );
        this.camera.position.lerp(_v1, 1 - Math.exp(-8.5 * dt));
        this.camera.lookAt(sam.pos.x, sam.pos.y + 7.8, sam.pos.z);

        if (this.cinema.timer >= SAM_REPLAY_TIMING.focusSec) {
          this.cinema.phase = 'sam_scene1';
          this.cinema.timer = 0;
          if (mMesh) {
            mMesh.visible = true;
            mMesh.position.copy(this.cinema.samOrigin);
            _v2.copy(targetAirPos).sub(this.cinema.samOrigin).normalize();
            _v2.y = Math.max(0.52, _v2.y);
            _v2.normalize();
            _mat4.lookAt(mMesh.position, _v3.copy(mMesh.position).add(_v2), _up);
            mMesh.quaternion.setFromRotationMatrix(_mat4);
          }
          this.sfx.playSamLaunch(true);
          this.camTrauma = Math.min(1, this.camTrauma + 0.35);
          this.effects.spawnParticle(this.cinema.samOrigin.x, this.cinema.samOrigin.y, this.cinema.samOrigin.z, 0, 14, 0, 18, 0.72, 'fire');
          this.effects.spawnParticle(this.cinema.samOrigin.x, this.cinema.samOrigin.y, this.cinema.samOrigin.z, 0, 8, 0, 24, 1.8, 'smoke', 0xdce4ed);
          this.effects.spawnShockwave(sam.pos.x, sam.pos.y + 2.5, sam.pos.z, 34, 0.42, 0xffd28a);
          this.callbacks.onCinemaChange({
            active: true,
            badge: `MISSILE LAUNCH · ${sam.shortName}`,
            subtitle: `${sam.name.toUpperCase()} (${sam.country.toUpperCase()}) LAUNCHES INTERCEPTOR AT ${victimLabel}`,
          });
        }
        return;
      }

      if (this.cinema.phase === 'sam_scene1') {
        // Launch liftoff animation directly out of the SAM battery; the instant it clears the launcher,
        // immediately switch camera focus onto the launched missile!
        sam.rig.radarDish.rotation.y += dt * 3.0;
        const t = clamp(this.cinema.timer / SAM_REPLAY_TIMING.launchLiftoffSec, 0, 1);
        const eased = t * t * (1.45 - 0.45 * t);
        if (mMesh) {
          _v2.copy(targetAirPos).sub(this.cinema.samOrigin).normalize();
          mMesh.position.copy(this.cinema.samOrigin).addScaledVector(_v2, eased * 44);
          mMesh.position.y += eased * 26;
          _v3.copy(mMesh.position).add(_v2);
          _v3.y += 14 * (1 - t);
          _mat4.lookAt(mMesh.position, _v3, _up);
          mMesh.quaternion.setFromRotationMatrix(_mat4);
          this.effects.spawnParticle(mMesh.position.x, mMesh.position.y, mMesh.position.z, (Math.random() - 0.5) * 5, 5, (Math.random() - 0.5) * 5, 11, 1.2, 'smoke', 0xe2e8f0);
          this.effects.spawnParticle(mMesh.position.x, mMesh.position.y, mMesh.position.z, 0, -4, 0, 7.2, 0.24, 'fire');
        }
        const ang = 0.62 + t * 0.22;
        _v1.set(sam.pos.x + Math.cos(ang) * 34, sam.pos.y + 12.2 + eased * 6, sam.pos.z + Math.sin(ang) * 34);
        this.camera.position.lerp(_v1, 1 - Math.exp(-8.0 * dt));
        this.applyCameraShake(dt);
        if (mMesh) {
          this.camera.lookAt(mMesh.position.x, mMesh.position.y - 2, mMesh.position.z);
        }

        if (this.cinema.timer >= SAM_REPLAY_TIMING.launchLiftoffSec) {
          this.cinema.phase = 'sam_scene2';
          this.cinema.timer = 0;
          if (mMesh) {
            this.cinema.samLaunchClearPos.copy(mMesh.position);
            // Immediately switch camera focus right onto the launched missile travelling toward the aircraft!
            _v2.copy(targetAirPos).sub(mMesh.position).normalize();
            _right.crossVectors(_v2, _up).normalize();
            if (_right.lengthSq() < 0.01) _right.set(1, 0, 0);
            this.camera.position
              .copy(mMesh.position)
              .addScaledVector(_v2, -24)
              .addScaledVector(_right, 11)
              .add(new THREE.Vector3(0, 6, 0));
            _v4.lerpVectors(mMesh.position, targetAirPos, 0.45);
            this.camera.lookAt(_v4);
          } else {
            this.cinema.samLaunchClearPos.copy(this.cinema.samOrigin);
          }
          this.callbacks.onCinemaChange({
            active: true,
            badge: `MISSILE CHASE · ${sam.shortName}`,
            subtitle: `SAM INTERCEPTOR TRACKING ${victimLabel} THROUGH THE SKY`,
          });
        }
        return;
      }

      if (this.cinema.phase === 'sam_scene2') {
        // Scene 2: Dynamic over-the-shoulder missile chase camera tracking the launched missile toward the aircraft
        const t = clamp(this.cinema.timer / SAM_REPLAY_TIMING.chaseSec, 0, 1);
        if (vMesh) {
          vMesh.visible = true;
          vMesh.position.copy(targetAirPos);
        }
        if (mMesh) {
          mMesh.position.lerpVectors(this.cinema.samLaunchClearPos, targetAirPos, t);
          // Slight realistic homing arc
          mMesh.position.y += Math.sin(t * Math.PI) * 16;
          _v2.copy(targetAirPos).sub(mMesh.position).normalize();
          _mat4.lookAt(mMesh.position, _v3.copy(mMesh.position).add(_v2), _up);
          mMesh.quaternion.setFromRotationMatrix(_mat4);
          this.effects.spawnParticle(mMesh.position.x, mMesh.position.y, mMesh.position.z, 0, 2, 0, 11, 1.25, 'smoke', 0xdbe6f2);
          this.effects.spawnParticle(mMesh.position.x, mMesh.position.y, mMesh.position.z, 0, 1, 0, 6.5, 0.22, 'fire');
          // Position camera slightly behind & offset from the missile looking forward toward BOTH missile and aircraft
          _right.crossVectors(_v2, _up).normalize();
          if (_right.lengthSq() < 0.01) _right.set(1, 0, 0);
          _v1.copy(mMesh.position).addScaledVector(_v2, -24).addScaledVector(_right, 11).add(new THREE.Vector3(0, 6, 0));
          this.camera.position.lerp(_v1, 1 - Math.exp(-9.5 * dt));
          _v4.lerpVectors(mMesh.position, targetAirPos, 0.55);
          this.camera.lookAt(_v4);
        }
        if (this.cinema.timer >= SAM_REPLAY_TIMING.chaseSec) {
          if (mMesh) mMesh.visible = false;
          this.cinema.phase = 'sam_scene3';
          this.cinema.timer = 0;
          this.sfx.playExplosion(true);
          this.camTrauma = 0.95;
          vPos.copy(targetAirPos);
          if (vMesh) {
            vMesh.visible = true;
            vMesh.position.copy(vPos);
          }
          if (!vAlly && this.playerRig) {
            for (const b of this.playerRig.burners) b.scale.set(0.01, 0.01, 0.01);
            this.playerRig.afterburnerLight.intensity = 0;
            this.playerRig.muzzleFlash.visible = false;
            this.playerRig.muzzleLight.intensity = 0;
          }
          this.effects.spawnExplosion(vPos, 2.25, {
            spawnDebris: true,
            groundY: getTerrainHeight(vPos.x, vPos.z, 'air', this.config.map),
          });
          _fwd.set(0, 0, -1).applyQuaternion(vQuat);
          this.cinema.fallVel.copy(_fwd).multiplyScalar(64);
          this.cinema.fallVel.y = -34;
          this.cinema.spinVel.set(2.3, 2.6, 5.8);
          this.callbacks.onCinemaChange({
            active: true,
            badge: 'SCENE 3/5 · DIRECT SAM IMPACT',
            subtitle: `${victimLabel} STRUCK BY ${sam.name.toUpperCase()} INTERCEPTOR`,
          });
        }
        return;
      }

      if (this.cinema.phase === 'sam_scene3') {
        // Scene 3: Dramatic slow-mo impact beat on struck fighter jet
        const slowDt = dt * 0.35;
        vPos.addScaledVector(this.cinema.fallVel, slowDt);
        if (vMesh) {
          vMesh.visible = true;
          vMesh.position.copy(vPos);
          vMesh.rotation.x += this.cinema.spinVel.x * slowDt;
          vMesh.rotation.y += this.cinema.spinVel.y * slowDt;
          vMesh.rotation.z += this.cinema.spinVel.z * slowDt;
        }
        this.effects.spawnParticle(vPos.x, vPos.y, vPos.z, 0, 10, 0, 18, 0.55, 'fire');
        this.effects.spawnParticle(vPos.x, vPos.y, vPos.z, 0, 12, 0, 24, 1.8, 'smoke', 0x16181e);

        _v1.copy(vPos).add(new THREE.Vector3(32, 10, 32));
        this.camera.position.lerp(_v1, 1 - Math.exp(-8 * dt));
        this.applyCameraShake(dt);
        this.camera.lookAt(vPos);

        if (this.cinema.timer >= SAM_REPLAY_TIMING.impactBeatSec) {
          this.cinema.phase = 'sam_scene4';
          this.cinema.timer = 0;
          this.callbacks.onCinemaChange({
            active: true,
            badge: 'SCENE 4/5 · AIRCRAFT FALLING',
            subtitle: `${victimLabel} CRITICAL FLIGHT FAILURE — PLUNGING TOWARD TERRAIN`,
          });
        }
        return;
      }

      if (this.cinema.phase === 'sam_scene4') {
        // Scene 4: Falling burning aircraft spiraling down with fire, smoke & debris
        this.cinema.fallVel.y -= 34 * dt;
        vPos.addScaledVector(this.cinema.fallVel, dt);
        if (vMesh) {
          vMesh.visible = true;
          vMesh.position.copy(vPos);
          vMesh.rotation.x += this.cinema.spinVel.x * dt;
          vMesh.rotation.y += this.cinema.spinVel.y * dt;
          vMesh.rotation.z += this.cinema.spinVel.z * dt;
        }
        this.effects.spawnParticle(vPos.x, vPos.y, vPos.z, (Math.random() - 0.5) * 10, 8, (Math.random() - 0.5) * 10, 15, 0.55, 'fire');
        this.effects.spawnParticle(vPos.x, vPos.y, vPos.z, (Math.random() - 0.5) * 12, 14, (Math.random() - 0.5) * 12, 22, 2.2, 'smoke', 0x16181e);
        this.cinema.debrisTimer += dt;
        const gH = getTerrainHeight(vPos.x, vPos.z, 'air', this.config.map);
        if (this.cinema.debrisTimer > 0.22) {
          this.cinema.debrisTimer = 0;
          this.effects.spawnDebrisChunk(
            vPos.x, vPos.y, vPos.z,
            this.cinema.fallVel.x * 0.35 + (Math.random() - 0.5) * 32,
            10 + Math.random() * 14,
            this.cinema.fallVel.z * 0.35 + (Math.random() - 0.5) * 32,
            2.2, 0.7, 3.0, gH + 1, 0x262c34, { trailSmoke: true }
          );
        }

        const camAng = 0.45 + this.cinema.timer * 0.65;
        _v1.set(
          vPos.x + Math.cos(camAng) * 58,
          Math.max(gH + 18, vPos.y + 14),
          vPos.z + Math.sin(camAng) * 58
        );
        this.camera.position.lerp(_v1, 1 - Math.exp(-6.5 * dt));
        this.applyCameraShake(dt);
        this.camera.lookAt(vPos);

        if (vPos.y <= gH + 5) {
          vPos.y = gH + 2;
          this.cinema.impactPos.copy(vPos);
          if (vMesh) vMesh.visible = false;
          this.sfx.playExplosion(true);
          this.camTrauma = 1.0;
          this.effects.spawnExplosion(this.cinema.impactPos, 2.9, { spawnDebris: true, groundY: gH });
          this.effects.spawnBurningCrater(this.cinema.impactPos.x, gH, this.cinema.impactPos.z, 1.45);
          this.cinema.phase = 'sam_scene5';
          this.cinema.timer = 0;
          this.callbacks.onCinemaChange({
            active: true,
            badge: 'SCENE 5/5 · FINAL GROUND CRASH',
            subtitle: `${victimLabel} SHOT DOWN BY ${sam.name.toUpperCase()} — BURNING CRATER & WRECKAGE`,
          });
        }
        return;
      }

      if (this.cinema.phase === 'sam_scene5') {
        // Scene 5: Final crater hold before Mission Result (if player) or return to live flight (if ally)
        const gH = getTerrainHeight(this.cinema.impactPos.x, this.cinema.impactPos.z, 'air', this.config.map);
        _v1.set(
          this.cinema.impactPos.x + Math.sin(this.cinema.timer * 0.45 + 0.5) * 96,
          Math.max(gH + 28, this.cinema.impactPos.y + 44),
          this.cinema.impactPos.z + Math.cos(this.cinema.timer * 0.45 + 0.5) * 96
        );
        this.camera.position.lerp(_v1, 1 - Math.exp(-3.4 * dt));
        this.applyCameraShake(dt);
        this.camera.lookAt(this.cinema.impactPos.x, this.cinema.impactPos.y + 10, this.cinema.impactPos.z);

        if (this.cinema.timer >= 2.4) {
          this.finishCinematic();
        }
        return;
      }
    }

    // 0B. 5-SCENE BARRAGE MISSILE DESTRUCTION CINEMATIC REPLAY
    if (this.cinema.type === 'barrage_kill' && this.cinema.barrageTarget) {
      const target = this.cinema.barrageTarget;
      const tPos = this.cinema.barrageTargetPos;
      const pPos = this.cinema.barrageOrigin;
      const dirToTgt = _v2.copy(tPos).sub(pPos).normalize();
      const rightAxis = _v3.crossVectors(dirToTgt, _up).normalize();
      if (rightAxis.lengthSq() < 0.01) rightAxis.set(1, 0, 0);

      if (this.cinema.phase === 'barrage_scene1') {
        // Scene 1: Dramatic external view on player jet launching 5 missiles in rapid sequence
        if (this.playerRig) {
          this.playerRig.root.visible = true;
          this.playerRig.root.position.copy(pPos);
          _mat4.lookAt(pPos, tPos, _up);
          this.playerRig.root.quaternion.setFromRotationMatrix(_mat4);
        }
        const barragePal = getBarrageExhaustPalette(this.config.timeOfDay);
        const slots = [-4.2, 4.2, -2.5, 2.5, 0];
        for (let i = 0; i < this.cinema.cinematicProps.length; i++) {
          const m = this.cinema.cinematicProps[i];
          const launchT = i * 0.16;
          if (this.cinema.timer >= launchT) {
            if (!m.visible) {
              m.visible = true;
              this.sfx.playBarrageSalvoShot(i);
            }
            const age = this.cinema.timer - launchT;
            m.position.copy(pPos)
              .addScaledVector(rightAxis, slots[i % slots.length])
              .addScaledVector(dirToTgt, 7 + age * 210);
            m.position.y -= 1.2 - age * 2;
            _mat4.lookAt(m.position, _v4.copy(m.position).add(dirToTgt), _up);
            m.quaternion.setFromRotationMatrix(_mat4);
            if (Math.random() < 0.78) {
              const tailX = m.position.x - dirToTgt.x * 3.2;
              const tailY = m.position.y - dirToTgt.y * 3.2;
              const tailZ = m.position.z - dirToTgt.z * 3.2;
              this.effects.spawnParticle(
                tailX, tailY, tailZ,
                (Math.random() - 0.5) * 4.2, 1.4, (Math.random() - 0.5) * 4.2,
                4.2, 1.35, 'smoke', barragePal.smokeTones[i % barragePal.smokeTones.length],
                { grow: 3.4, turbulence: 4.8, gravity: -2.0, drag: 0.95, baseAlpha: this.config.timeOfDay === 'night' ? 0.46 : 0.52 }
              );
              this.effects.spawnParticle(
                tailX, tailY, tailZ,
                -dirToTgt.x * 16, -dirToTgt.y * 16, -dirToTgt.z * 16,
                3.5, 0.16, 'fire', barragePal.fireTones[i % barragePal.fireTones.length],
                { grow: 0.45, turbulence: 1.8, gravity: -1.8, drag: 0.92, baseAlpha: 0.78 }
              );
            }
          }
        }
        _v1.copy(pPos).addScaledVector(dirToTgt, 34).addScaledVector(rightAxis, 22).add(new THREE.Vector3(0, 9, 0));
        this.camera.position.lerp(_v1, 1 - Math.exp(-7 * dt));
        this.camera.lookAt(pPos);

        if (this.cinema.timer >= 1.35) {
          this.cinema.phase = 'barrage_scene2';
          this.cinema.timer = 0;
          this.callbacks.onCinemaChange({
            active: true,
            badge: 'SCENE 2/5 · BARRAGE SALVO FLYBY',
            subtitle: '5 HIGH-VELOCITY MISSILES STREAKING IN TIGHT INTERCEPT FORMATION',
          });
        }
        return;
      }

      if (this.cinema.phase === 'barrage_scene2') {
        // Scene 2: Camera rides alongside the 5-missile barrage streaking through the sky
        const barragePal = getBarrageExhaustPalette(this.config.timeOfDay);
        const frac = clamp(this.cinema.timer / 1.25, 0, 1);
        const leadCenter = _v4.lerpVectors(pPos, tPos, 0.25 + frac * 0.58);
        const formation = [
          [0, 0, 0],
          [-5.5, 1.8, -7],
          [5.5, 1.8, -7],
          [-9.5, -1.6, -14],
          [9.5, -1.6, -14],
        ];
        for (let i = 0; i < this.cinema.cinematicProps.length; i++) {
          const m = this.cinema.cinematicProps[i];
          m.visible = true;
          const [fx, fy, fz] = formation[i % formation.length];
          m.position.copy(leadCenter)
            .addScaledVector(rightAxis, fx)
            .addScaledVector(dirToTgt, fz);
          m.position.y += fy;
          _mat4.lookAt(m.position, _v1.copy(m.position).add(dirToTgt), _up);
          m.quaternion.setFromRotationMatrix(_mat4);
          if (Math.random() < 0.8) {
            const tailX = m.position.x - dirToTgt.x * 3.2;
            const tailY = m.position.y - dirToTgt.y * 3.2;
            const tailZ = m.position.z - dirToTgt.z * 3.2;
            this.effects.spawnParticle(
              tailX, tailY, tailZ,
              (Math.random() - 0.5) * 4.6, 1.6, (Math.random() - 0.5) * 4.6,
              4.5, 1.4, 'smoke', barragePal.smokeTones[i % barragePal.smokeTones.length],
              { grow: 3.4, turbulence: 5.0, gravity: -2.0, drag: 0.95, baseAlpha: this.config.timeOfDay === 'night' ? 0.46 : 0.52 }
            );
            this.effects.spawnParticle(
              tailX, tailY, tailZ,
              -dirToTgt.x * 16, -dirToTgt.y * 16, -dirToTgt.z * 16,
              3.7, 0.16, 'fire', barragePal.fireTones[(i + Math.floor(this.time * 12)) % barragePal.fireTones.length],
              { grow: 0.45, turbulence: 1.8, gravity: -1.8, drag: 0.92, baseAlpha: 0.78 }
            );
          }
        }
        _v1.copy(leadCenter).addScaledVector(rightAxis, 24).addScaledVector(dirToTgt, 18).add(new THREE.Vector3(0, 7, 0));
        this.camera.position.lerp(_v1, 1 - Math.exp(-9 * dt));
        this.camera.lookAt(leadCenter);

        if (this.cinema.timer >= 1.25) {
          this.cinema.phase = 'barrage_scene3';
          this.cinema.timer = 0;
          this.cinema.barrageBlastsDone = 0;
          this.callbacks.onCinemaChange({
            active: true,
            badge: 'SCENE 3/5 · BARRAGE TARGET IMPACT',
            subtitle: `ALL 5 MISSILES SLAMMING INTO ${target.callsign}`,
          });
        }
        return;
      }

      if (this.cinema.phase === 'barrage_scene3') {
        // Scene 3: Camera at target showing 5 missiles slamming in with chained explosions
        const total = this.cinema.cinematicProps.length;
        for (let i = 0; i < total; i++) {
          const m = this.cinema.cinematicProps[i];
          const hitTime = 0.14 + i * 0.17;
          if (this.cinema.timer < hitTime) {
            m.visible = true;
            const rem = hitTime - this.cinema.timer;
            m.position.copy(tPos).addScaledVector(dirToTgt, -rem * 280).addScaledVector(rightAxis, (i - 2) * 3.5);
            _mat4.lookAt(m.position, tPos, _up);
            m.quaternion.setFromRotationMatrix(_mat4);
          } else if (m.visible) {
            m.visible = false;
            this.cinema.barrageBlastsDone++;
            this.sfx.playExplosion(i === total - 1);
            this.camTrauma = Math.min(1, this.camTrauma + 0.36);
            const jitter = new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14);
            this.effects.spawnExplosion(tPos.clone().add(jitter), 1.65 + (i === total - 1 ? 0.8 : 0), {
              spawnDebris: i >= 3,
              groundY: target.targetType === 'ship' ? -4 : getTerrainHeight(tPos.x, tPos.z, this.config.gameMode, this.config.map),
              isOcean: target.targetType === 'ship',
            });
          }
        }
        const camR = target.targetType === 'ship' ? 165 : target.targetType === 'sam' ? 76 : 64;
        const ang = 0.6 + this.cinema.timer * 0.65;
        _v1.set(tPos.x + Math.cos(ang) * camR, Math.max(24, tPos.y + 28), tPos.z + Math.sin(ang) * camR);
        this.camera.position.lerp(_v1, 1 - Math.exp(-6 * dt));
        this.applyCameraShake(dt);
        this.camera.lookAt(tPos);

        if (this.cinema.timer >= 1.15) {
          this.clearCinematicProps();
          // Scene 4: Target-specific destruction handoff!
          if (this.cinema.victimJet) {
            const jet = this.cinema.victimJet;
            this.cinema.active = false;
            this.triggerJetCrashCinematic(jet, false);
            return;
          }
          if (this.cinema.victimShip) {
            const ship = this.cinema.victimShip;
            this.triggerShipDestructionCinematic(ship, true);
            return;
          }
          if (this.cinema.victimSam) {
            this.destroySamSiteVisuals(this.cinema.victimSam);
            this.cinema.impactPos.copy(this.cinema.victimSam.pos);
            this.cinema.phase = 'barrage_scene4';
            this.cinema.timer = 0;
            this.callbacks.onCinemaChange({
              active: true,
              badge: `SCENE 4/5 · ${this.cinema.victimSam.shortName} OBLITERATED`,
              subtitle: `${this.cinema.victimSam.name.toUpperCase()} DESTROYED — CRATER, FIRE & DEBRIS CONFIRMED`,
            });
            return;
          }
          this.finishCinematic();
        }
        return;
      }

      if (this.cinema.phase === 'barrage_scene4') {
        // Scene 4 -> Scene 5: Admire burning SAM crater then return smoothly to live flight
        const gH = getTerrainHeight(this.cinema.impactPos.x, this.cinema.impactPos.z, 'air', this.config.map);
        _v1.set(
          this.cinema.impactPos.x + Math.sin(this.cinema.timer * 0.5 + 0.4) * 92,
          Math.max(gH + 28, this.cinema.impactPos.y + 40),
          this.cinema.impactPos.z + Math.cos(this.cinema.timer * 0.5 + 0.4) * 92
        );
        this.camera.position.lerp(_v1, 1 - Math.exp(-3.6 * dt));
        this.applyCameraShake(dt);
        this.camera.lookAt(this.cinema.impactPos.x, this.cinema.impactPos.y + 8, this.cinema.impactPos.z);

        if (this.cinema.timer >= 2.15) {
          this.finishCinematic();
        }
        return;
      }
    }

    // A. WARSHIP / AIRCRAFT CARRIER DESTRUCTION CINEMATIC
    if (this.cinema.type === 'ship' && this.cinema.victimShip) {
      const ship = this.cinema.victimShip;
      ship.sinkProgress += dt;

      if (this.cinema.shipBlastCount < 5 && this.cinema.timer > (this.cinema.shipBlastCount + 1) * 0.62) {
        this.cinema.shipBlastCount++;
        const offX = (Math.random() - 0.5) * ship.width * 0.9;
        const offZ = (Math.random() - 0.5) * ship.length * 0.78;
        const blastPos = new THREE.Vector3(
          ship.pos.x + offX,
          Math.max(4, ship.deckY - ship.sinkProgress * 4.8),
          ship.pos.z + offZ
        );
        this.sfx.playExplosion(this.cinema.shipBlastCount % 2 === 0);
        this.sfx.playWaterSplash();
        this.effects.spawnExplosion(blastPos, ship.kind === 'carrier' ? 2.2 : 1.7, {
          spawnDebris: true, groundY: -6, isOcean: true,
        });
        this.effects.spawnWaterSplash(blastPos, ship.kind === 'carrier' ? 1.9 : 1.4);
        this.camTrauma = Math.min(1, this.camTrauma + 0.35);
      }

      // Dramatic listing, stern plunge & billowing black diesel smoke
      ship.mesh.rotation.z += 0.17 * dt;
      ship.mesh.rotation.x += 0.055 * dt;
      ship.pos.y -= (ship.kind === 'carrier' ? 5.2 : 4.6) * dt;

      if (Math.random() < 0.65) {
        this.effects.spawnParticle(
          ship.pos.x + (Math.random() - 0.5) * ship.width,
          Math.max(3, ship.deckY - ship.sinkProgress * 4),
          ship.pos.z + (Math.random() - 0.5) * ship.length * 0.6,
          (Math.random() - 0.5) * 14, 24 + Math.random() * 18, (Math.random() - 0.5) * 14,
          26, 2.8, 'smoke', 0x14161b
        );
      }

      // Low cinematic naval sweep camera framing hull displacement, water geysers & fireballs
      const dist = ship.kind === 'carrier' ? 245 : 160;
      const angle = 0.62 + this.cinema.timer * 0.44;
      _v1.set(
        ship.pos.x + Math.cos(angle) * dist,
        48 + Math.sin(this.cinema.timer * 0.65) * 14,
        ship.pos.z + Math.sin(angle) * dist
      );
      this.camera.position.lerp(_v1, 1 - Math.exp(-4.5 * dt));
      this.applyCameraShake(dt);
      this.camera.lookAt(ship.pos.x, 12, ship.pos.z);

      if (this.cinema.timer >= 4.2) {
        this.finishCinematic();
      }
      return;
    }

    // B. FIGHTER JET FALLING, EXPLODING & CRATERING / OCEAN SPLASHING CINEMATIC
    const vPos = this.cinema.isPlayerVictim
      ? this.playerPos
      : this.cinema.victimAlly
        ? this.cinema.victimAlly.pos
        : this.cinema.victimJet!.pos;
    const vMesh = this.cinema.isPlayerVictim
      ? this.playerRig!.root
      : this.cinema.victimAlly
        ? this.cinema.victimAlly.mesh
        : this.cinema.victimJet!.mesh;
    const isAllyVictim = Boolean(this.cinema.victimAlly);

    // Phase 1: Brief dramatic slow-mo strike beat (0.42s)
    if (this.cinema.phase === 'strike') {
      const slowDt = dt * 0.35;
      vPos.addScaledVector(this.cinema.fallVel, slowDt);
      // CRITICAL SYNC: keep the actual aircraft mesh (especially playerRig.root) bound to vPos & visible
      vMesh.visible = true;
      vMesh.position.copy(vPos);
      vMesh.rotation.x += this.cinema.spinVel.x * slowDt;
      vMesh.rotation.y += this.cinema.spinVel.y * slowDt;
      vMesh.rotation.z += this.cinema.spinVel.z * slowDt;

      // Trailing flames & dark smoke around the fuselage so the rotating aircraft remains clearly visible
      const trailX = vPos.x - this.cinema.fallVel.x * 0.05;
      const trailY = vPos.y - this.cinema.fallVel.y * 0.05;
      const trailZ = vPos.z - this.cinema.fallVel.z * 0.05;
      this.effects.spawnParticle(trailX, trailY, trailZ, (Math.random() - 0.5) * 8, 8, (Math.random() - 0.5) * 8, 12, 0.48, 'fire');
      this.effects.spawnParticle(trailX, trailY, trailZ, (Math.random() - 0.5) * 10, 10, (Math.random() - 0.5) * 10, 18, 1.75, 'smoke', 0x181a20);

      _v1.copy(vPos).add(_v2.set(36, 13, 36));
      this.camera.position.lerp(_v1, 1 - Math.exp(-8 * dt));
      this.camera.lookAt(vPos);

      if (this.cinema.timer >= 0.42) {
        this.cinema.phase = 'falling';
        this.cinema.timer = 0;
      }
      return;
    }

    // Phase 2: Kinetic spiraling dive with burning fire physics, smoke plume & shedding debris
    if (this.cinema.phase === 'falling') {
      if (this.cinema.targetShip && this.cinema.targetShip.alive) {
        const s = this.cinema.targetShip;
        _v1.set(s.pos.x, s.deckY + 2, s.pos.z).sub(vPos).normalize().multiplyScalar(110);
        this.cinema.fallVel.lerp(_v1, dt * 3.2);
      } else if (this.cinema.targetBuilding) {
        const b = this.cinema.targetBuilding;
        _v1.set(b.x, b.h * 0.5, b.z).sub(vPos).normalize().multiplyScalar(100);
        this.cinema.fallVel.lerp(_v1, dt * 2.6);
      } else {
        this.cinema.fallVel.y -= 30 * dt;
      }

      vPos.addScaledVector(this.cinema.fallVel, dt);
      // CRITICAL SYNC: bind playerRig.root (and enemy/ally meshes) to vPos & keep visible until impact!
      vMesh.visible = true;
      vMesh.position.copy(vPos);
      vMesh.rotation.x += this.cinema.spinVel.x * dt;
      vMesh.rotation.y += this.cinema.spinVel.y * dt;
      vMesh.rotation.z += this.cinema.spinVel.z * dt;

      // Dense volumetric fire, thick dark smoke trail & glowing embers streaming behind the visibly rotating airframe
      const trailX = vPos.x - this.cinema.fallVel.x * 0.055;
      const trailY = vPos.y - this.cinema.fallVel.y * 0.055;
      const trailZ = vPos.z - this.cinema.fallVel.z * 0.055;
      this.effects.spawnParticle(
        trailX + (Math.random() - 0.5) * 3.5,
        trailY + (Math.random() - 0.5) * 2.5,
        trailZ + (Math.random() - 0.5) * 3.5,
        (Math.random() - 0.5) * 10, 8, (Math.random() - 0.5) * 10,
        13, 0.52, 'fire'
      );
      this.effects.spawnParticle(
        trailX, trailY, trailZ,
        (Math.random() - 0.5) * 12, 13, (Math.random() - 0.5) * 12,
        20, 2.1, 'smoke', 0x16181e
      );
      this.effects.spawnParticle(
        vPos.x, vPos.y, vPos.z,
        (Math.random() - 0.5) * 30, 10 + Math.random() * 14, (Math.random() - 0.5) * 30,
        3.4, 0.72, 'ember'
      );

      // Shed flaming wing/fuselage fragments during descent
      this.cinema.debrisTimer += dt;
      if (this.cinema.debrisTimer > 0.24) {
        this.cinema.debrisTimer = 0;
        const gY = getTerrainHeight(vPos.x, vPos.z, this.config.gameMode, this.config.map);
        this.effects.spawnDebrisChunk(
          vPos.x, vPos.y, vPos.z,
          this.cinema.fallVel.x * 0.4 + (Math.random() - 0.5) * 35,
          12 + Math.random() * 18,
          this.cinema.fallVel.z * 0.4 + (Math.random() - 0.5) * 35,
          2.2, 0.6, 3.0,
          this.config.gameMode === 'naval' ? -6 : gY + 1,
          0x262c34,
          { splashOnWater: this.config.gameMode === 'naval', trailSmoke: true }
        );
      }

      // UPGRADED CINEMATIC FLYBY:
      // Player fighter jet flies STRAIGHT FORWARD at high speed passing EXTREMELY CLOSE
      // directly through/across the falling enemy jet's path, while the CAMERA STAYS
      // FOCUSED PRIMARILY ON THE FALLING ENEMY FIGHTER JET throughout the entire sequence!
      const groundH = getTerrainHeight(vPos.x, vPos.z, this.config.gameMode, this.config.map);
      const heightAbove = Math.max(0, vPos.y - groundH);

      if (!this.cinema.isPlayerVictim && !isAllyVictim && this.playerRig) {
        this.playerRig.root.visible = true;
        const t = this.cinema.timer;
        const handling = AIRCRAFT_CATALOG[this.config.aircraft].handling;
        const abLen = handling.hasAfterburner ? 2.4 + Math.random() * 0.35 : 0.8 + Math.random() * 0.08;
        for (const b of this.playerRig.burners) b.scale.set(1.32, 1.32, abLen);
        this.playerRig.afterburnerLight.intensity = this.config.timeOfDay === 'night' ? 9.5 : 5.0;
        (this.playerRig.vortexLeft.material as THREE.MeshBasicMaterial).opacity = 0.55;
        (this.playerRig.vortexRight.material as THREE.MeshBasicMaterial).opacity = 0.55;

        // Straight high-speed forward vector slicing razor-close (~12m) directly past the falling enemy jet!
        // Peak closest pass occurs right at t = 0.95s so player jet visibly enters frame, slices right across
        // the falling enemy's path, and rockets straight forward out ahead.
        const passTime = t - 0.95;
        const flySpeed = 235;
        // Straight forward trajectory along -Z (with slight clean diagonal offset for dramatic depth)
        const strafeDirX = -0.34;
        const strafeDirY = 0.06;
        const strafeDirZ = -0.94;
        const closeOffsetX = 11.5;
        const closeOffsetY = 4.5;

        _v2.set(
          vPos.x + closeOffsetX + strafeDirX * passTime * flySpeed,
          Math.max(groundH + 26, vPos.y + closeOffsetY + strafeDirY * passTime * flySpeed),
          vPos.z + strafeDirZ * passTime * flySpeed
        );
        // Look-ahead strictly STRAIGHT FORWARD along flight direction (-Z nose-first)
        _v3.set(
          _v2.x + strafeDirX * 80,
          _v2.y + strafeDirY * 80,
          _v2.z + strafeDirZ * 80
        );

        this.playerPos.copy(_v2);
        this.playerRig.root.position.copy(this.playerPos);
        _mat4.lookAt(_v2, _v3, _up);
        this.playerRig.root.quaternion.setFromRotationMatrix(_mat4);
        // Subtle crisp aerodynamic wing bank (~12 deg) while flying dead-straight forward
        this.playerRig.root.rotateZ(-0.22);

        if (!this.cinema.flybyDone && t > 0.72) {
          this.cinema.flybyDone = true;
          this.sfx.playFlybyWhoosh();
          this.camTrauma = Math.min(1, this.camTrauma + 0.32);
          const playerShort = AIRCRAFT_CATALOG[this.config.aircraft].designation;
          this.callbacks.onCinemaChange({
            active: true,
            badge: 'SUPERSONIC CLOSE FLYBY',
            subtitle: `${playerShort} SLICES STRAIGHT PAST FALLING ${this.cinema.victimJet?.callsign ?? 'HOSTILE'}`,
          });
        }

        // Dense afterburner trail & contrail ribbons behind player jet as it blasts through frame
        if (Math.random() < 0.72) {
          this.effects.spawnParticle(
            this.playerPos.x - strafeDirX * 8,
            this.playerPos.y - strafeDirY * 8,
            this.playerPos.z - strafeDirZ * 8,
            (Math.random() - 0.5) * 5, 1.5, (Math.random() - 0.5) * 5,
            7.5, 0.52, 'smoke', 0xe2eef8
          );
        }
      }

      // CAMERA REQUIREMENT: Keep camera focused STRICTLY on the falling enemy fighter jet (vPos)
      // throughout the entire cinematic. Never switch camera focus to the player jet!
      const camAngle = !this.cinema.isPlayerVictim ? 0.62 + this.cinema.timer * 0.42 : 0.4 + this.cinema.timer * 0.72;
      const orbitR = !this.cinema.isPlayerVictim ? 64 : heightAbove < 90 ? 68 : 52;
      _v1.set(
        vPos.x + Math.cos(camAngle) * orbitR,
        Math.max(groundH + 18, vPos.y + (!this.cinema.isPlayerVictim ? 16 : heightAbove < 90 ? 10 : 18)),
        vPos.z + Math.sin(camAngle) * orbitR
      );
      this.camera.position.lerp(_v1, 1 - Math.exp(-6.8 * dt));
      this.applyCameraShake(dt);
      this.camera.lookAt(vPos);

      let impacted = false;

      // 1. Impact onto Warship or Aircraft Carrier Deck
      if (this.cinema.targetShip && this.cinema.targetShip.alive) {
        const s = this.cinema.targetShip;
        if (
          Math.abs(vPos.x - s.pos.x) < s.width * 0.72 &&
          Math.abs(vPos.z - s.pos.z) < s.length * 0.55 &&
          vPos.y <= s.deckY + 12
        ) {
          impacted = true;
          this.cinema.impactPos.copy(vPos);
          this.sfx.playExplosion(true);
          this.effects.spawnExplosion(vPos, 2.4, { spawnDebris: true, groundY: s.deckY, isOcean: true });
          this.addShipScorchMark(s, vPos);
          this.camTrauma = 0.85;

          const crashDmg = computeShipCrashDamage(s.kind, s.maxHp);
          s.hp = Math.max(0, s.hp - crashDmg);

          if (s.hp <= 0) {
            s.alive = false;
            this.shipsSunk++;
            this.cinema.pendingShipDestruction = s;
            this.callbacks.onCinemaChange({
              active: true,
              badge: 'DIRECT DECK IMPACT',
              subtitle: `CRASH ON ${s.callsign} — CRITICAL MAGAZINE DETONATION`,
            });
          } else {
            const remPct = Math.round((s.hp / s.maxHp) * 100);
            this.callbacks.onCinemaChange({
              active: true,
              badge: 'DIRECT DECK IMPACT',
              subtitle: `${s.callsign} BURNING ON DECK (${remPct}% HULL REMAINING)`,
            });
          }
        }
      }

      // 2. Impact onto City Skyscraper
      if (!impacted && this.cinema.targetBuilding) {
        const b = this.cinema.targetBuilding;
        if (Math.hypot(vPos.x - b.x, vPos.z - b.z) < Math.max(b.w, b.d) * 0.66 && vPos.y <= b.h + 8) {
          impacted = true;
          this.cinema.impactPos.copy(vPos);
          this.collapseBuilding(b);
          this.camTrauma = 0.9;
          this.callbacks.onCinemaChange({
            active: true,
            badge: 'STRUCTURAL COLLAPSE',
            subtitle: 'DIRECT TOWER IMPACT — BURNING DEBRIS & CRATERS IGNITED',
          });
        }
      }

      // 3. Impact onto Ground or Ocean Surface
      if (!impacted && vPos.y <= groundH + 4.5) {
        impacted = true;
        vPos.y = groundH + 2;
        this.cinema.impactPos.copy(vPos);
        this.sfx.playExplosion(true);
        this.camTrauma = 0.92;

        const playerShort = AIRCRAFT_CATALOG[this.config.aircraft].designation;
        if (this.config.gameMode === 'naval') {
          this.sfx.playWaterSplash();
          this.effects.spawnExplosion(vPos, 2.5, { spawnDebris: true, groundY: -6, isOcean: true });
          this.effects.spawnWaterSplash(vPos, 2.5);
          this.effects.spawnShockwave(vPos.x, 1.8, vPos.z, 92, 1.05, 0xc8eeff);
          this.effects.spawnOilSlick(vPos.x, vPos.z, 38);
          // Ring of expanding water splash plumes + ocean surface fire/smoke (NO land crater!)
          for (let sp = 0; sp < 6; sp++) {
            const ang = (sp / 6) * Math.PI * 2 + Math.random() * 0.35;
            this.effects.spawnWaterSplash(
              new THREE.Vector3(vPos.x + Math.cos(ang) * 20, 1.5, vPos.z + Math.sin(ang) * 20),
              1.45
            );
          }
          this.callbacks.onCinemaChange({
            active: true,
            badge: this.cinema.isPlayerVictim
              ? 'AIRCRAFT LOST AT SEA'
              : isAllyVictim
                ? 'ALLY LOST AT SEA'
                : 'SPLASH ONE',
            subtitle: this.cinema.isPlayerVictim
              ? `${playerShort} OCEAN IMPACT — WATER EXPLOSION, SPLASHES & SMOKE`
              : isAllyVictim
                ? `${this.cinema.victimAlly!.callsign} OCEAN IMPACT — WATER EXPLOSION & DEBRIS`
                : 'OCEAN SURFACE IMPACT — WATER EXPLOSION & AIRCRAFT DESTROYED',
          });
        } else {
          this.effects.spawnExplosion(vPos, 2.75, { spawnDebris: true, groundY: groundH });
          this.effects.spawnBurningCrater(vPos.x, groundH, vPos.z, 1.35);
          this.callbacks.onCinemaChange({
            active: true,
            badge: this.cinema.isPlayerVictim
              ? 'AIRCRAFT DESTROYED'
              : isAllyVictim
                ? 'ALLY CRASH IMPACT'
                : 'GROUND IMPACT CONFIRMED',
            subtitle: this.cinema.isPlayerVictim
              ? `${playerShort} GROUND IMPACT — BURNING CRATER, FLAMES & SMOKE`
              : isAllyVictim
                ? `${this.cinema.victimAlly!.callsign} GROUND IMPACT — BURNING CRATER & SMOKE COLUMN`
                : 'CRATER IGNITED — BURNING WRECKAGE & SMOKE COLUMN',
          });
        }
      }

      if (impacted) {
        vMesh.visible = false;
        this.cinema.phase = 'impact';
        this.cinema.timer = 0;
      }
    } else if (this.cinema.phase === 'impact') {
      // Phase 3: Dramatic low-angle impact hold admiring the burning crater, smoke plume & debris
      const camDist = this.config.map === 'city' && this.config.gameMode === 'air' ? 148 : 98;
      const gH = getTerrainHeight(this.cinema.impactPos.x, this.cinema.impactPos.z, this.config.gameMode, this.config.map);
      _v1.set(
        this.cinema.impactPos.x + Math.sin(this.cinema.timer * 0.48 + 0.5) * camDist,
        Math.max(gH + 26, this.cinema.impactPos.y + 42),
        this.cinema.impactPos.z + Math.cos(this.cinema.timer * 0.48 + 0.5) * camDist
      );
      this.camera.position.lerp(_v1, 1 - Math.exp(-3.2 * dt));
      this.applyCameraShake(dt);
      this.camera.lookAt(this.cinema.impactPos.x, this.cinema.impactPos.y + 10, this.cinema.impactPos.z);

      // Chain seamlessly into ship sinking cinematic if crashing jet sank the ship
      if (this.cinema.pendingShipDestruction && this.cinema.timer >= 1.15) {
        const deadShip = this.cinema.pendingShipDestruction;
        this.cinema.pendingShipDestruction = null;
        this.triggerShipDestructionCinematic(deadShip, true);
        return;
      }

      if (this.cinema.timer >= 2.75) {
        this.finishCinematic();
      }
    }
  }

  public skipCinematic(): void {
    this.finishCinematic();
  }

  private finishCinematic(): void {
    if (!this.cinema.active) return;
    const finishedType = this.cinema.type;
    this.cinema.active = false;
    this.cinema.victimAlly = null;
    this.clearCinematicProps();
    this.callbacks.onCinemaChange({ active: false, badge: '', subtitle: '' });

    if (this.cinema.isPlayerVictim) {
      this.endMission(false);
      return;
    }

    if (finishedType === 'victory_flyby') {
      this.endMission(true);
      return;
    }

    // Restore player safely in open sky
    this.playerPos.copy(this.cinema.savedPlayerPos);
    this.playerQuat.copy(this.cinema.savedPlayerQuat);
    const minSafeY = getTerrainHeight(this.playerPos.x, this.playerPos.z, this.config.gameMode, this.config.map) + 190;
    this.playerPos.y = Math.max(this.playerPos.y, minSafeY);
    if (this.playerRig) {
      this.playerRig.root.position.copy(this.playerPos);
      this.playerRig.root.quaternion.copy(this.playerQuat);
    }

    const outcome = evaluateMissionOutcome({
      gameMode: this.config.gameMode,
      map: this.config.map,
      playerAlive: this.playerAlive,
      aliveEnemies: this.enemies.filter((e) => e.alive).length,
      aliveShips: this.ships.filter((s) => s.alive).length,
      aliveSams: this.samSites.filter((sam) => sam.alive).length,
    });

    if (outcome === 'victory') {
      this.triggerVictoryFlybyCinematic();
      return;
    }

    this.setPhase('playing');
  }

  private endMission(victory: boolean): void {
    this.sfx.updateEngine(false, false);
    this.sfx.updateLockTone(false, false);
    this.setPhase(victory ? 'victory' : 'gameover');

    const alliesSurvived = this.allies.filter((a) => a.alive).length;
    const missionScore = computeMissionScore({
      kills: this.kills,
      samsDestroyed: this.samsDestroyed,
      shipsSunk: this.shipsSunk,
      barrageKills: this.barrageKills,
      alliesSurvived,
      missionTime: this.missionTime,
      victory,
    });

    this.callbacks.onMissionEnd({
      victory,
      gameMode: this.config.gameMode,
      map: this.config.map,
      kills: this.kills,
      totalEnemies: this.config.enemyCount,
      shipsSunk: this.shipsSunk,
      totalShips: this.config.carrierCount + this.config.warshipCount,
      samsDestroyed: this.samsDestroyed,
      totalSams: this.totalSamsSpawned,
      barrageKills: this.barrageKills,
      missionScore,
      alliesSpawned: this.alliesSpawned,
      alliesLost: this.alliesLost,
      alliesSurvived,
      defeatedBySam: this.defeatedBySam,
      missilesFired: this.missilesFired,
      missionTime: this.missionTime,
      theaterLabel: this.config.gameMode === 'naval' ? 'Open Ocean' : this.config.map.toUpperCase(),
      difficultyLabel:
        this.config.gameMode === 'naval'
          ? NAVAL_DIFF_PARAMS[this.config.navalDifficulty].label
          : DIFFICULTY_PARAMS[this.config.difficulty].label,
      aircraftName: AIRCRAFT_CATALOG[this.config.aircraft].name,
    });
  }

  private setPhase(next: AppPhase): void {
    this.phase = next;
    const bodyState = next === 'victory' ? 'gameover' : next === 'cinematic' ? 'playing' : next;
    document.body.dataset.state = bodyState;
    this.callbacks.onPhaseChange(next);
  }

  private applyCameraShake(dt: number): void {
    if (this.camTrauma <= 0.001) return;
    const shake = this.camTrauma * this.camTrauma;
    this.camera.position.x += (Math.random() - 0.5) * shake * 2.4;
    this.camera.position.y += (Math.random() - 0.5) * shake * 2.4;
    this.camTrauma = Math.max(0, this.camTrauma - dt * 1.9);
  }

  // =========================================================================
  // SIMULATION UPDATES (PLAYER, SHIPS, ENEMIES, PROJECTILES, HUD)
  // =========================================================================
  private updatePlayer(dt: number): void {
    if (!this.playerAlive || !this.playerRig) return;

    let steerX = this.joyX;
    let steerY = this.joyY; // Strictly non-inverted (+1 = UP)

    if (this.keys['ArrowLeft'] || this.keys['KeyA']) steerX = -1;
    if (this.keys['ArrowRight'] || this.keys['KeyD']) steerX = 1;
    if (this.keys['ArrowUp'] || this.keys['KeyW']) steerY = 1;
    if (this.keys['ArrowDown'] || this.keys['KeyS']) steerY = -1;

    this.mp.lastSteerX = steerX;
    this.mp.lastSteerY = steerY;
    const handling = AIRCRAFT_CATALOG[this.config.aircraft].handling;
    const boosting = this.boostHeld && this.flight.boostFuel > 2;
    this.flight = stepFlightKinematics(
      this.flight,
      {
        steerX,
        steerY,
        boosting,
        sensitivity: this.config.sensitivity,
        turbulence: this.activeTurbulence,
        time: this.time,
        agilityMul: handling.agilityMul,
        rollMul: handling.rollMul,
      },
      dt
    );

    // Barrel roll overlay
    let extraRoll = 0;
    if (this.barrelRollTimer > 0) {
      this.barrelRollTimer = Math.max(0, this.barrelRollTimer - dt);
      extraRoll = (1 - this.barrelRollTimer / 0.72) * Math.PI * 2;
    }

    _euler.set(this.flight.pitch, this.flight.yaw, this.flight.roll + extraRoll, 'YXZ');
    this.playerQuat.setFromEuler(_euler);

    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat);
    this.playerPos.addScaledVector(_fwd, this.flight.speed * dt);

    // Smooth boundary pull-back
    const maxDist = 2250;
    if (Math.hypot(this.playerPos.x, this.playerPos.z) > maxDist) {
      this.playerPos.x *= 0.996;
      this.playerPos.z *= 0.996;
    }

    // Terrain / Ocean altitude floor pull-up
    const groundH = getTerrainHeight(this.playerPos.x, this.playerPos.z, this.config.gameMode, this.config.map);
    if (this.playerPos.y < groundH + 22) {
      this.playerPos.y = groundH + 22;
      if (this.flight.pitch < 0) this.flight.pitch = 0.1;
    }
    if (this.playerPos.y > 1180) this.playerPos.y = 1180;

    // City skyscraper collision
    if (this.config.gameMode === 'air' && this.config.map === 'city') {
      for (const b of this.buildings) {
        if (b.destroyed) continue;
        if (
          Math.abs(this.playerPos.x - b.x) < b.w * 0.54 &&
          Math.abs(this.playerPos.z - b.z) < b.d * 0.54 &&
          this.playerPos.y < b.h + 5
        ) {
          this.damagePlayer(100, null, 'terrain', 'SKYSCRAPER COLLISION');
          return;
        }
      }
    }

    this.playerRig.root.position.copy(this.playerPos);
    this.playerRig.root.quaternion.copy(this.playerQuat);

    // Animate Su-30MKI articulated surfaces (canards, flaperons, rudders, 3D TVC nozzles, Mach-diamond burners, high-G vortices)
    const canardDeflect = clamp(-this.flight.pitchRate * 0.24, -0.32, 0.32);
    this.playerRig.leftCanard.rotation.x = canardDeflect;
    this.playerRig.rightCanard.rotation.x = canardDeflect;

    const aileronDeflect = clamp(steerX * 0.32, -0.35, 0.35);
    this.playerRig.leftFlaperon.rotation.x = aileronDeflect;
    this.playerRig.rightFlaperon.rotation.x = -aileronDeflect;

    const rudderDeflect = clamp(-steerX * 0.28, -0.3, 0.3);
    for (const r of this.playerRig.rudders) r.rotation.y = rudderDeflect;

    for (const n of this.playerRig.nozzles) {
      n.rotation.x = clamp(-this.flight.pitchRate * 0.14, -0.22, 0.22);
      n.rotation.y = clamp(this.flight.yawRate * 0.12, -0.18, 0.18);
    }

    const abLen = handling.hasAfterburner
      ? (boosting ? 1.85 + Math.random() * 0.28 : 0.8 + Math.random() * 0.12)
      : (boosting ? 0.72 + Math.random() * 0.08 : 0.42 + Math.random() * 0.05);
    const abRad = handling.hasAfterburner ? (boosting ? 1.22 : 0.88) : (boosting ? 0.75 : 0.62);
    for (const b of this.playerRig.burners) b.scale.set(abRad, abRad, abLen);
    const nightBoost = this.config.timeOfDay === 'night' ? 1.85 : 0.75;
    this.playerRig.afterburnerLight.intensity = (boosting ? 4.2 : 1.4) * nightBoost * (handling.hasAfterburner ? 1 : 0.45);

    // High-G wingtip condensation vapor trails
    const vortexAlpha = clamp((this.flight.gForce - 2.6) * 0.16, 0, 0.42);
    (this.playerRig.vortexLeft.material as THREE.MeshBasicMaterial).opacity = vortexAlpha;
    (this.playerRig.vortexRight.material as THREE.MeshBasicMaterial).opacity = vortexAlpha;

    // Wingtip strobe blink
    const strobeOn = Math.sin(this.time * 7.5) > 0.72;
    for (const st of this.playerRig.navStrobes) st.visible = strobeOn;

    // Muzzle flash decay
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      this.playerRig.muzzleFlash.visible = true;
      this.playerRig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
      this.playerRig.muzzleLight.intensity = 5.5;
    } else {
      this.playerRig.muzzleFlash.visible = false;
      this.playerRig.muzzleLight.intensity = 0;
    }

    this.sfx.updateEngine(true, boosting, this.activeRainIntensity, this.cameraMode === 'cockpit');

    // Flare recharge
    if (this.playerFlares < 6) {
      this.flareRecharge += dt;
      if (this.flareRecharge >= 8.5) {
        this.flareRecharge = 0;
        this.playerFlares++;
      }
    }

    // Gun fire
    this.gunCooldown = Math.max(0, this.gunCooldown - dt);
    if (this.gunHeld && this.gunCooldown <= 0) {
      this.fireGun(this.playerPos, this.playerQuat, true);
      this.gunCooldown = handling.gunCooldown;
    }

    // Barrage Missile 10s Cooldown & 5-Missile Sequential Salvo Queue
    // Strict rule: if locked target dies mid-salvo, remaining missiles fly straight forward (NEVER auto-switch)
    this.barrageCooldown = stepBarrageCooldown(this.barrageCooldown, dt);
    if (this.barrageQueue) {
      this.barrageQueue.timer -= dt;
      if (this.barrageQueue.timer <= 0) {
        const wingOffsets = [-4.2, 4.2, -2.8, 2.8, 0];
        const idx = this.barrageQueue.firedIdx;
        let tgt = this.barrageQueue.target;
        if (tgt && !tgt.alive) {
          tgt = null;
          this.barrageQueue.target = null;
        }
        this.fireMissile(this.playerPos, this.playerQuat, tgt, true, undefined, {
          isBarrage: true,
          barrageIdx: idx,
          wingOffset: wingOffsets[idx % wingOffsets.length],
        });
        this.barrageQueue.firedIdx++;
        this.barrageQueue.remaining--;
        this.barrageQueue.timer = 0.125;
        if (this.barrageQueue.remaining <= 0) {
          this.barrageQueue = null;
        }
      }
    }

    // Missile lock-on
    if (this.locking) {
      const best = this.findBestLockTarget();
      if (best) {
        if (this.lockTarget !== best) {
          this.lockTarget = best;
          this.lockProgress = 0;
          this.locked = false;
        }
        const res = advanceLockProgress(this.lockProgress, this.config.autoLock, dt);
        this.lockProgress = res.progress;
        this.locked = res.locked;
        this.sfx.updateLockTone(true, this.locked);
      } else {
        this.lockTarget = null;
        this.lockProgress = 0;
        this.locked = false;
        this.sfx.updateLockTone(true, false);
      }
    }

    // Dynamic FOV + Spring-Damped Chase or Vibrating Cockpit Camera
    const aspectNow = this.camera.aspect || 1;
    const portraitFlightBoost = aspectNow < 0.85 ? clamp((0.85 - aspectNow) * 28, 0, 12) : 0;
    const targetFov = (boosting ? 73 : 60 + clamp((this.flight.gForce - 1) * 0.85, 0, 5)) + portraitFlightBoost;
    this.camera.fov = damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    if (this.cameraMode === 'chase') {
      this.playerRig.root.visible = true;
      const portraitLagExtra = aspectNow < 0.85 ? clamp((0.85 - aspectNow) * 14, 0, 6.2) : 0;
      const lagZ = (boosting ? 25.5 : 22.8) + portraitLagExtra;
      _v1.set(-this.flight.yawRate * 1.4, 5.8 - this.flight.pitchRate * 1.1, lagZ).applyQuaternion(this.playerQuat);
      _v2.copy(this.playerPos).add(_v1);
      this.camera.position.lerp(_v2, 1 - Math.exp(-9.2 * dt));
      this.applyCameraShake(dt);
      _v3.copy(this.playerPos).addScaledVector(_fwd, 44);
      this.camera.lookAt(_v3);
    } else {
      this.playerRig.root.visible = false;
      // Subtle cockpit vibration from speed, high-G load & storm turbulence
      const vib = (0.04 + this.activeTurbulence * 0.08 + (boosting ? 0.07 : 0)) * (this.camTrauma > 0 ? 2.4 : 1);
      _v1.set(
        (Math.random() - 0.5) * vib,
        1.48 + (Math.random() - 0.5) * vib,
        -2.75
      ).applyQuaternion(this.playerQuat);
      this.camera.position.copy(this.playerPos).add(_v1);
      this.camera.quaternion.copy(this.playerQuat);
    }

    // Trailing ghost health bar smoothly drains down to actual HP
    this.ghostHp = damp(this.ghostHp, this.playerHp, 3.2, dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);

    // Stream authoritative player pose to multiplayer server at ~25Hz
    if (this.mp.active) {
      this.mp.poseSendAccum += dt;
      if (this.mp.poseSendAccum >= 0.04) {
        this.mp.poseSendAccum = 0;
        _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat);
        this.mpHooks?.onSendPose({
          pos: [this.playerPos.x, this.playerPos.y, this.playerPos.z],
          quat: [this.playerQuat.x, this.playerQuat.y, this.playerQuat.z, this.playerQuat.w],
          vel: [_fwd.x * this.flight.speed, _fwd.y * this.flight.speed, _fwd.z * this.flight.speed],
          speed: this.flight.speed,
          pitchInput: this.mp.lastSteerY,
          rollInput: this.mp.lastSteerX,
          boosting,
          barrelRolling: this.barrelRollTimer > 0,
          hp: this.playerHp,
          alive: this.playerAlive,
          t: Date.now(),
        });
      }
    }
  }

  private updateRemotePeer(dt: number): void {
    if (!this.mp.active || this.mp.peers.size === 0) return;

    const alpha = 1 - Math.exp(-12 * dt);
    const nightBoost = this.config.timeOfDay === 'night' ? 1.8 : 0.7;
    let idx = 0;

    for (const peer of this.mp.peers.values()) {
      idx++;
      peer.rig.root.visible = peer.alive;
      if (!peer.alive) continue;

      _v1.copy(peer.targetPos).addScaledVector(peer.vel, Math.min(0.05, dt));
      peer.pos.lerp(_v1, alpha);
      peer.quat.slerp(peer.targetQuat, alpha);

      peer.rig.root.position.copy(peer.pos);
      peer.rig.root.quaternion.copy(peer.quat);

      const canardDeflect = clamp(-peer.pitchInput * 0.25, -0.32, 0.32);
      peer.rig.leftCanard.rotation.x = canardDeflect;
      peer.rig.rightCanard.rotation.x = canardDeflect;

      const aileronDeflect = clamp(peer.rollInput * 0.32, -0.35, 0.35);
      peer.rig.leftFlaperon.rotation.x = aileronDeflect;
      peer.rig.rightFlaperon.rotation.x = -aileronDeflect;

      const rudderDeflect = clamp(-peer.rollInput * 0.28, -0.3, 0.3);
      for (const r of peer.rig.rudders) r.rotation.y = rudderDeflect;

      const hasAB = AIRCRAFT_CATALOG[peer.aircraft].handling.hasAfterburner;
      const abLen = hasAB
        ? (peer.boosting ? 1.85 + Math.random() * 0.25 : 0.8 + Math.random() * 0.12)
        : (peer.boosting ? 0.72 + Math.random() * 0.08 : 0.42 + Math.random() * 0.05);
      const abRad = hasAB ? (peer.boosting ? 1.22 : 0.88) : 0.68;
      for (const b of peer.rig.burners) b.scale.set(abRad, abRad, abLen);
      peer.rig.afterburnerLight.intensity = (peer.boosting ? 3.8 : 1.2) * nightBoost * (hasAB ? 1 : 0.45);

      const strobeOn = Math.sin(this.time * 7.5 + idx * 1.4) > 0.72;
      for (const st of peer.rig.navStrobes) st.visible = strobeOn;

      if (peer.muzzleTimer > 0) {
        peer.muzzleTimer = Math.max(0, peer.muzzleTimer - dt);
        peer.rig.muzzleFlash.visible = true;
        peer.rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
        peer.rig.muzzleLight.intensity = 4.5;
      } else {
        peer.rig.muzzleFlash.visible = false;
        peer.rig.muzzleLight.intensity = 0;
      }

      if (peer.hp < peer.maxHp * 0.55) {
        peer.smokeCD += dt;
        if (peer.smokeCD > 0.08) {
          peer.smokeCD = 0;
          this.effects.spawnParticle(peer.pos.x, peer.pos.y, peer.pos.z, 0, 3, 0, 8, 0.95, 'smoke', 0x262930);
        }
      }
    }

    this.syncPrimaryPeerFields();
  }

  private updateShips(dt: number): void {
    const isCoopNaval = this.mp.active && this.mp.mode === 'coop_naval';
    if (this.config.gameMode !== 'naval' && !isCoopNaval) return;
    const nd = NAVAL_DIFF_PARAMS[this.config.navalDifficulty];

    this.shipOceanCache.length = 0;

    for (const s of this.ships) {
      if (s.alive) {
        s.rig.radarBar.rotation.y += dt * 1.9;
        if (s.rig.secRadar) s.rig.secRadar.rotation.y -= dt * 2.8;
      }

      // Persistent deck burn spots emit dynamic fire & black smoke plumes
      for (const spot of s.burnSpots) {
        spot.timer += dt;
        if (spot.timer > 0.13) {
          spot.timer = 0;
          _v1.copy(spot.localPos).applyMatrix4(s.mesh.matrixWorld);
          if (_v1.y > 0.6) {
            this.effects.spawnParticle(_v1.x, _v1.y, _v1.z, (Math.random() - 0.5) * 6, 16 + Math.random() * 10, (Math.random() - 0.5) * 6, 13, 0.78, 'fire');
            this.effects.spawnParticle(_v1.x, _v1.y + 3, _v1.z, (Math.random() - 0.5) * 9 + 4, 24 + Math.random() * 14, (Math.random() - 0.5) * 9, 20, 2.2, 'smoke', 0x16181e);
          }
        }
      }

      if (!s.alive) {
        if (s.pos.y > -78) {
          s.pos.y -= 3.6 * dt;
          s.mesh.rotation.z += 0.04 * dt;
        }
        continue;
      }

      // Advance hull smoothly through waves (non-leader in coop_naval interpolates from leader)
      if (isCoopNaval && !this.mp.isLeader && s.mpShipId) {
        const snap = this.mp.shipTargets.get(s.mpShipId);
        if (snap) {
          const alpha = 1 - Math.exp(-8 * dt);
          s.pos.x = damp(s.pos.x, snap.x, 8, dt);
          s.pos.z = damp(s.pos.z, snap.z, 8, dt);
          void alpha;
        }
      } else {
        s.pos.z -= s.speed * dt;
        if (s.pos.z < -1500) s.pos.z = 920;
      }

      const swell = this.activeWaveScale;
      s.pos.y = Math.sin(this.time * 1.15 + s.id) * 0.65 * swell;
      s.mesh.rotation.z = Math.sin(this.time * 0.85 + s.id * 1.7) * 0.025 * swell;
      s.mesh.rotation.x = Math.cos(this.time * 0.95 + s.id) * 0.015 * swell;

      // Continuous bow wave white water mist near moving ship bows
      s.sprayTimer += dt;
      if (s.sprayTimer > 0.22) {
        s.sprayTimer = 0;
        const bowZ = s.pos.z - s.length * 0.48;
        const sideSpread = s.width * 0.36;
        this.effects.spawnParticle(s.pos.x - sideSpread, 1.5, bowZ, -9, 10 + Math.random() * 8, 6, 9, 0.85, 'water');
        this.effects.spawnParticle(s.pos.x + sideSpread, 1.5, bowZ, 9, 10 + Math.random() * 8, 6, 9, 0.85, 'water');
      }

      this.shipOceanCache.push({
        x: s.pos.x,
        z: s.pos.z,
        halfLength: s.length * 0.5,
        halfWidth: s.width * 0.5,
        active: 1,
        speed: s.speed,
      });

      if (this.phase !== 'playing') continue;
      if (this.mp.active && (!isCoopNaval || !this.mp.isLeader)) continue;
      if (!this.mp.active && !this.playerAlive) continue;

      // Nearest alive target (player, allied jets, or squadron peers in coop_naval)
      let targetPos = this.playerPos;
      let targetAlive = this.playerAlive;
      let targetAlly: AllyEntity | null = null;
      let bestDist = this.playerAlive ? s.pos.distanceTo(this.playerPos) : Infinity;
      if (isCoopNaval) {
        for (const p of this.mp.peers.values()) {
          if (!p.alive) continue;
          const d = s.pos.distanceTo(p.pos);
          if (d < bestDist) {
            bestDist = d;
            targetPos = p.pos;
            targetAlive = true;
          }
        }
      } else {
        for (const ally of this.allies) {
          if (!ally.alive) continue;
          const d = s.pos.distanceTo(ally.pos);
          if (d < bestDist) {
            bestDist = d;
            targetPos = ally.pos;
            targetAlly = ally;
            targetAlive = true;
          }
        }
      }
      if (!targetAlive) continue;

      if (s.kind === 'carrier') {
        s.takeoffTimer -= dt;
        if (s.takeoffTimer <= 0) {
          s.takeoffTimer = nd.takeoffCD * (0.85 + Math.random() * 0.35);
          this.launchJetFromCarrier(s);
        }
      }

      // Aim warship turret toward target
      if (s.rig.turret) {
        const dx = targetPos.x - s.pos.x;
        const dz = targetPos.z - (s.pos.z - 45);
        s.rig.turret.rotation.y = Math.atan2(-dx, -dz);
      }

      if (this.phase === 'playing' && (targetPos === this.playerPos || targetAlly)) {
        s.aaCD -= dt;
        if (bestDist < 950 && s.aaCD <= 0) {
          this.fireShipAA(s, targetPos);
          s.aaCD = nd.shipAaCD * (0.75 + Math.random() * 0.5);
        }

        s.samCD -= dt;
        if (bestDist > 220 && bestDist < 1380 && s.samCD <= 0) {
          const vlsOrigin = new THREE.Vector3(s.pos.x, s.deckY + 12, s.pos.z - 25);
          this.fireMissile(
            vlsOrigin,
            null,
            targetAlly
              ? { pos: targetAlly.pos, alive: targetAlly.alive, targetType: 'ally' }
              : { pos: this.playerPos, alive: this.playerAlive },
            false,
            nd.samDmg,
            { targetAlly, sourceKind: s.kind, sourceLabel: s.callsign }
          );
          s.samCD = nd.shipSamCD * (0.85 + Math.random() * 0.4);
        }
      }
    }

    // Room leader broadcasts synchronized Naval Co-op ship positions at ~8Hz
    if (isCoopNaval && this.mp.isLeader && this.phase === 'playing') {
      this.mp.shipSyncAccum += dt;
      if (this.mp.shipSyncAccum >= 0.125) {
        this.mp.shipSyncAccum = 0;
        const payload: CoopShipPosePayload[] = this.ships
          .filter((s) => Boolean(s.mpShipId))
          .map((s) => ({
            id: s.mpShipId!,
            pos: [s.pos.x, s.pos.y, s.pos.z],
            hp: s.hp,
            alive: s.alive,
          }));
        this.mpHooks?.onSendCoopShips(payload);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const isMpCoop = this.mp.active && (this.mp.mode === 'coop' || this.mp.mode === 'coop_naval');
    // In Co-op multiplayer, non-leader wingmen interpolate authoritative AI transforms from the room leader
    if (isMpCoop && !this.mp.isLeader) {
      const alpha = 1 - Math.exp(-10 * dt);
      for (const e of this.enemies) {
        if (!e.alive) continue;
        e.rig.abFlame.scale.set(1, 1, 0.9 + Math.random() * 0.25);
        const snap = this.mp.coopTargets.get(e.id);
        if (snap) {
          e.pos.lerp(snap.pos, alpha);
          e.quat.slerp(snap.quat, alpha);
        }
        if (e.hp < e.maxHp * 0.55) {
          e.smokeCD += dt;
          if (e.smokeCD > 0.09) {
            e.smokeCD = 0;
            this.effects.spawnParticle(e.pos.x, e.pos.y, e.pos.z, 0, 3, 0, 8, 0.9, 'smoke', 0x262930);
          }
        }
      }
      return;
    }

    const isNaval = (!this.mp.active && this.config.gameMode === 'naval') || (this.mp.active && this.mp.mode === 'coop_naval');
    const diff = isNaval ? null : DIFFICULTY_PARAMS[this.config.difficulty];
    const nd = isNaval ? NAVAL_DIFF_PARAMS[this.config.navalDifficulty] : null;
    const turnRate = isNaval ? nd!.jetTurn : diff!.turnRate;
    const gunAcc = isNaval ? nd!.jetGunAcc : diff!.gunAcc;
    const mslCD = isNaval ? nd!.jetMslCD : diff!.missileCD;

    for (const e of this.enemies) {
      if (!e.alive) continue;

      // Flickering afterburner
      e.rig.abFlame.scale.set(1, 1, 0.9 + Math.random() * 0.25);

      // Damaged enemies trail warning smoke
      if (e.hp < e.maxHp * 0.55) {
        e.smokeCD += dt;
        if (e.smokeCD > 0.08) {
          e.smokeCD = 0;
          this.effects.spawnParticle(e.pos.x, e.pos.y, e.pos.z, 0, 3, 0, 8, 0.9, 'smoke', 0x262930);
        }
      }

      if (e.takingOff) {
        e.takeoffTimer -= dt;
        e.speed = Math.min(e.targetSpeed || 72, e.speed + 26 * dt);
        e.pos.z -= e.speed * dt;
        if (e.takeoffTimer < 1.8) {
          e.pos.y += 40 * dt;
          e.mesh.rotation.x = 0.28;
        }
        if (e.takeoffTimer <= 0) {
          e.takingOff = false;
          e.mesh.rotation.x = 0;
        }
        continue;
      }

      // Target selection: Co-op targets closest peer/player; Solo dynamically targets player OR alive allies
      let targetPos = this.playerPos;
      let targetIsLocal = true;
      let targetAlly: AllyEntity | null = null;
      if (isMpCoop) {
        let bestD = this.playerAlive ? e.pos.distanceTo(this.playerPos) : Infinity;
        for (const peer of this.mp.peers.values()) {
          if (!peer.alive) continue;
          const dPeer = e.pos.distanceTo(peer.pos);
          if (dPeer < bestD) {
            bestD = dPeer;
            targetPos = peer.pos;
            targetIsLocal = false;
          }
        }
      } else if (this.allies.length > 0) {
        // Dynamically select and periodically switch targets between player and alive allied jets
        e.targetEvalTimer = (e.targetEvalTimer ?? 0) - dt;
        let currentAlly = e.targetAllyId ? this.allies.find((a) => a.id === e.targetAllyId && a.alive) ?? null : null;
        if (e.targetEvalTimer <= 0 || (!currentAlly && e.targetAllyId)) {
          e.targetEvalTimer = 3.8 + Math.random() * 2.8;
          let bestScore = this.playerAlive ? e.pos.distanceTo(this.playerPos) * 1.05 : Infinity;
          let chosenAlly: AllyEntity | null = null;
          for (const ally of this.allies) {
            if (!ally.alive) continue;
            const dAlly = e.pos.distanceTo(ally.pos) * (0.9 + ((e.id + ally.id) % 3) * 0.08);
            if (dAlly < bestScore) {
              bestScore = dAlly;
              chosenAlly = ally;
            }
          }
          currentAlly = chosenAlly;
          e.targetAllyId = chosenAlly ? chosenAlly.id : null;
        }
        if (currentAlly) {
          targetPos = currentAlly.pos;
          targetAlly = currentAlly;
          targetIsLocal = false;
        }
      }

      _v1.subVectors(targetPos, e.pos);
      const dist = _v1.length();

      _v2.copy(targetPos);
      if (dist < 150) e.evadeTimer = 2.4;
      if (e.evadeTimer > 0) {
        e.evadeTimer -= dt;
        _v2.set(
          e.pos.x + Math.sin(this.time + e.id) * 320,
          e.pos.y + 90,
          e.pos.z + Math.cos(this.time + e.id) * 320
        );
      }

      const minH = getTerrainHeight(e.pos.x, e.pos.z, this.config.gameMode, this.config.map) +
        (this.config.gameMode === 'air' && this.config.map === 'city' ? 285 : 125);
      if (e.pos.y < minH) _v2.y = minH + 145;

      _v3.subVectors(_v2, e.pos).normalize();
      _mat4.lookAt(e.pos, _v4.copy(e.pos).add(_v3), _up);
      _quat.setFromRotationMatrix(_mat4);
      e.quat.slerp(_quat, Math.min(1, turnRate * dt));

      _fwd.set(0, 0, -1).applyQuaternion(e.quat);
      e.pos.addScaledVector(_fwd, e.speed * dt);
      if (e.pos.y < minH - 35) e.pos.y = minH - 35;

      const canEngageTarget =
        this.phase === 'playing' &&
        ((targetIsLocal && this.playerAlive) || (targetAlly !== null && targetAlly.alive));

      if (canEngageTarget) {
        const angleToTarget = _fwd.angleTo(_v1.normalize());
        e.gunCD -= dt;
        if (dist < 440 && angleToTarget < 0.24 && e.gunCD <= 0) {
          this.fireGun(e.pos, e.quat, false);
          e.gunCD = 0.24 + (1 - gunAcc) * 0.28;
        }
        e.missileCD -= dt;
        if (dist > 230 && dist < 980 && angleToTarget < 0.42 && e.missileCD <= 0) {
          this.fireMissile(
            e.pos,
            e.quat,
            targetAlly
              ? { pos: targetAlly.pos, alive: targetAlly.alive, targetType: 'ally' }
              : { pos: this.playerPos, alive: this.playerAlive },
            false,
            undefined,
            { targetAlly }
          );
          e.missileCD = mslCD * (0.85 + Math.random() * 0.4);
        }
      }
    }

    // Room leader broadcasts synchronized Co-op enemy positions at ~15Hz
    if (isMpCoop && this.mp.isLeader) {
      this.mp.coopSyncAccum += dt;
      if (this.mp.coopSyncAccum >= 0.066) {
        this.mp.coopSyncAccum = 0;
        const payload: CoopEnemyPosePayload[] = this.enemies.map((e) => ({
          id: e.id,
          pos: [e.pos.x, e.pos.y, e.pos.z],
          quat: [e.quat.x, e.quat.y, e.quat.z, e.quat.w],
          hp: e.hp,
          alive: e.alive,
        }));
        this.mpHooks?.onSendCoopEnemies(payload);
      }
    }
  }

  private updateAllies(dt: number): void {
    if (this.mp.active || this.allies.length === 0) return;

    const allowJets = canAllyAttackTarget({ gameMode: this.config.gameMode, map: this.config.map, targetType: 'jet' });
    const allowShips = canAllyAttackTarget({ gameMode: this.config.gameMode, map: this.config.map, targetType: 'ship' });

    // Track how many alive allies are assigned to each hostile target so allies spread out across the map
    const assignedCounts = new Map<string, number>();
    for (const a of this.allies) {
      if (a.alive && a.assignedTargetKey) {
        assignedCounts.set(a.assignedTargetKey, (assignedCounts.get(a.assignedTargetKey) ?? 0) + 1);
      }
    }

    for (const ally of this.allies) {
      if (!ally.alive) continue;

      ally.rig.abFlame.scale.set(1, 1, 0.92 + Math.random() * 0.24);

      if (ally.hp < ally.maxHp * 0.55) {
        ally.smokeCD += dt;
        if (ally.smokeCD > 0.09) {
          ally.smokeCD = 0;
          this.effects.spawnParticle(ally.pos.x, ally.pos.y, ally.pos.z, 0, 3, 0, 8, 0.9, 'smoke', 0x262930);
        }
      }

      // Independent target selection: evaluate eligible enemy jets & (in Naval Strike) carriers/warships.
      // Military Base strictly excludes SAM systems via canAllyAttackTarget inside selectIndependentAllyTarget.
      let targetEnemy: EnemyEntity | null = null;
      let targetShip: ShipEntity | null = null;

      if (ally.assignedTargetKey) {
        if (allowJets) {
          const curE = this.enemies.find((e) => e.alive && e.key === ally.assignedTargetKey);
          if (curE) targetEnemy = curE;
        }
        if (!targetEnemy && allowShips) {
          const curS = this.ships.find((s) => s.alive && s.key === ally.assignedTargetKey);
          if (curS) targetShip = curS;
        }
      }

      ally.targetEvalTimer -= dt;
      if ((!targetEnemy && !targetShip) || ally.targetEvalTimer <= 0) {
        ally.targetEvalTimer = 1.6 + Math.random() * 1.1;
        if (ally.assignedTargetKey) {
          const prev = assignedCounts.get(ally.assignedTargetKey) ?? 0;
          if (prev > 0) assignedCounts.set(ally.assignedTargetKey, prev - 1);
        }

        const candidates: Array<{
          key: string;
          targetType: 'jet' | 'ship';
          alive: boolean;
          distance: number;
          enemy?: EnemyEntity;
          ship?: ShipEntity;
        }> = [];

        if (allowJets) {
          for (const e of this.enemies) {
            if (!e.alive) continue;
            candidates.push({
              key: e.key,
              targetType: 'jet',
              alive: true,
              distance: ally.pos.distanceTo(e.pos),
              enemy: e,
            });
          }
        }
        if (allowShips) {
          for (const s of this.ships) {
            if (!s.alive) continue;
            candidates.push({
              key: s.key,
              targetType: 'ship',
              alive: true,
              distance: ally.pos.distanceTo(s.pos),
              ship: s,
            });
          }
        }

        const chosen = selectIndependentAllyTarget({
          candidates,
          allyId: ally.id,
          assignedCounts,
          currentTargetKey: ally.assignedTargetKey,
          gameMode: this.config.gameMode,
          map: this.config.map,
        });

        targetEnemy = chosen?.enemy ?? null;
        targetShip = chosen?.ship ?? null;
        ally.assignedTargetKey = chosen ? chosen.key : null;
        if (chosen) {
          assignedCounts.set(chosen.key, (assignedCounts.get(chosen.key) ?? 0) + 1);
        }
      }

      // Completely independent flight & combat maneuvering (NEVER follows or stays in formation with player)
      if (targetEnemy) {
        const distToEnemy = ally.pos.distanceTo(targetEnemy.pos);
        // Lead pursuit with per-ally flank weave so allies attack from distinct angles
        const weaveAngle = this.time * 0.7 + ally.id * 1.9;
        const flankSpread = Math.min(85, distToEnemy * 0.14);
        _v2.set(
          targetEnemy.pos.x + Math.cos(weaveAngle) * flankSpread,
          targetEnemy.pos.y + Math.sin(weaveAngle * 0.8) * 32,
          targetEnemy.pos.z + Math.sin(weaveAngle) * flankSpread
        );
        if (distToEnemy < 135) {
          ally.evadeTimer = 1.9 + Math.random() * 0.8;
          ally.evadeHeading = Math.atan2(ally.pos.x - targetEnemy.pos.x, ally.pos.z - targetEnemy.pos.z) + (ally.id % 2 === 0 ? 0.9 : -0.9);
        }
      } else if (targetShip) {
        const distToShip = ally.pos.distanceTo(targetShip.pos);
        const attackAngle = ally.id * 1.45;
        _v2.set(
          targetShip.pos.x + Math.cos(attackAngle) * 28,
          targetShip.deckY + 82 + (ally.id % 3) * 18,
          targetShip.pos.z + Math.sin(attackAngle) * 28
        );
        if (distToShip < 220) {
          ally.evadeTimer = 2.4 + Math.random() * 0.9;
          ally.evadeHeading = Math.atan2(ally.pos.x - targetShip.pos.x, ally.pos.z - targetShip.pos.z) + (ally.id % 2 === 0 ? 1.15 : -1.15);
        }
      } else {
        // Independent theater-wide Combat Air Patrol (CAP) sweep across varied sectors & altitudes
        ally.patrolAngle += ally.patrolDir * 0.24 * dt;
        _v2.set(
          Math.cos(ally.patrolAngle) * ally.patrolRadius,
          ally.patrolAlt + Math.sin(this.time * 0.55 + ally.id) * 45,
          Math.sin(ally.patrolAngle) * ally.patrolRadius
        );
      }

      if (ally.evadeTimer > 0) {
        ally.evadeTimer -= dt;
        _v2.set(
          ally.pos.x + Math.sin(ally.evadeHeading) * 340,
          ally.pos.y + 95,
          ally.pos.z + Math.cos(ally.evadeHeading) * 340
        );
      }

      // Collision avoidance separation from other allies & player (keeps squadron spread out cleanly)
      const distPlayer = ally.pos.distanceTo(this.playerPos);
      if (distPlayer < 58 && distPlayer > 0.1) {
        _v1.subVectors(ally.pos, this.playerPos).normalize();
        _v2.addScaledVector(_v1, 130);
      }
      for (const other of this.allies) {
        if (other === ally || !other.alive) continue;
        const dOther = ally.pos.distanceTo(other.pos);
        if (dOther < 72 && dOther > 0.1) {
          _v1.subVectors(ally.pos, other.pos).normalize();
          _v2.addScaledVector(_v1, 125 * (1 - dOther / 72));
        }
      }

      const minH = getTerrainHeight(ally.pos.x, ally.pos.z, this.config.gameMode, this.config.map) +
        (this.config.gameMode === 'air' && this.config.map === 'city' ? 285 : 115);
      if (ally.pos.y < minH) _v2.y = minH + 145;

      _v3.subVectors(_v2, ally.pos).normalize();
      _mat4.lookAt(ally.pos, _v4.copy(ally.pos).add(_v3), _up);
      _quat.setFromRotationMatrix(_mat4);
      ally.quat.slerp(_quat, Math.min(1, 2.35 * dt));

      _fwd.set(0, 0, -1).applyQuaternion(ally.quat);
      ally.pos.addScaledVector(_fwd, ally.speed * dt);
      if (ally.pos.y < minH - 30) ally.pos.y = minH - 30;
      if (ally.pos.y > 1120) ally.pos.y = 1120;

      // Keep inside theater radius
      if (Math.hypot(ally.pos.x, ally.pos.z) > 2200) {
        ally.pos.x *= 0.996;
        ally.pos.z *= 0.996;
      }

      // Weapons: continuous autocannon (no cooldown lockout) + independent 10-second homing missile cooldown per jet
      ally.gunCD = Math.max(0, ally.gunCD - dt);
      ally.missileCD = Math.max(0, ally.missileCD - dt);

      if (this.phase === 'playing' && (targetEnemy || targetShip)) {
        const aimPos = targetEnemy
          ? targetEnemy.pos
          : _v4.set(targetShip!.pos.x, targetShip!.deckY + 8, targetShip!.pos.z);
        _v1.subVectors(aimPos, ally.pos);
        const targetDist = _v1.length();
        const aimAngle = _fwd.angleTo(_v1.normalize());

        if (targetDist < 540 && aimAngle < 0.28 && ally.gunCD <= 0) {
          this.fireAllyGun(ally);
          ally.gunCD = 0.22;
        }

        if (targetDist > 190 && targetDist < 1280 && aimAngle < 0.45 && ally.missileCD <= 0) {
          this.fireMissile(
            ally.pos,
            ally.quat,
            targetEnemy ?? targetShip,
            false,
            targetShip ? 95 : 88,
            { isAlly: true }
          );
          ally.missileCD = ALLY_MISSILE_COOLDOWN_SEC;
        }
      }
    }
  }

  private updateSamSites(dt: number): void {
    // Rotate military airbase surveillance radar dishes continuously
    for (const r of this.baseRotatingRadars) {
      r.rotation.y += dt * 1.15;
    }

    const refs = this.hudRefs();
    if (this.samSites.length === 0) {
      if (refs.samWarning) refs.samWarning.classList.add('hidden');
      return;
    }

    let closestTrackingSam: SamSiteEntity | null = null;
    let closestTrackingDist = Infinity;
    let isLockedBySam = false;

    for (const sam of this.samSites) {
      if (!sam.alive) continue;

      // Rotate engagement radar dish
      sam.rig.radarDish.rotation.y += dt * 1.85;

      // Player radar detection state (drives HUD SAM warning banner)
      const distPlayer = this.playerPos.distanceTo(sam.pos);
      const playerDetState = this.playerAlive
        ? computeSamDetectionState(distPlayer, sam.rangeM, this.playerPos.y)
        : 'clear';
      sam.detectedPlayer = playerDetState !== 'clear';

      if (playerDetState !== 'clear' && distPlayer < closestTrackingDist) {
        closestTrackingDist = distPlayer;
        closestTrackingSam = sam;
        if (playerDetState === 'firing_envelope') isLockedBySam = true;
      }

      // Evaluate closest valid aircraft (player OR any alive allied fighter jet) for SAM engagement
      let chosenPos: THREE.Vector3 | null = playerDetState !== 'clear' ? this.playerPos : null;
      let chosenDist = playerDetState !== 'clear' ? distPlayer : Infinity;
      let chosenState = playerDetState;
      let chosenAlly: AllyEntity | null = null;

      for (const ally of this.allies) {
        if (!ally.alive) continue;
        const dAlly = ally.pos.distanceTo(sam.pos);
        const allyDet = computeSamDetectionState(dAlly, sam.rangeM, ally.pos.y);
        if (allyDet !== 'clear' && dAlly < chosenDist) {
          chosenDist = dAlly;
          chosenPos = ally.pos;
          chosenState = allyDet;
          chosenAlly = ally;
        }
      }

      // Pulse status beacon faster when tracking/firing at player or ally
      if (sam.rig.beaconMesh) {
        const pulseRate = chosenState === 'firing_envelope' ? 14 : chosenState === 'tracking' ? 6 : 2;
        sam.rig.beaconMesh.visible = Math.sin(this.time * pulseRate + sam.id) > 0;
      }

      if (chosenPos && chosenState !== 'clear') {
        // Slew launcher turret smoothly toward tracked aircraft
        const dx = chosenPos.x - sam.pos.x;
        const dz = chosenPos.z - sam.pos.z;
        const desiredYaw = Math.atan2(dx, dz);
        let diff = desiredYaw - sam.rig.turretGroup.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        sam.rig.turretGroup.rotation.y += diff * Math.min(1, dt * 2.4);

        if (this.phase === 'playing' && chosenState === 'firing_envelope') {
          sam.fireTimer -= dt;
          if (sam.fireTimer <= 0 && chosenDist > 180) {
            const salvo = sam.salvoSize;
            const heavy = sam.systemId === 's400' || sam.systemId === 'thaad' || sam.systemId === 'patriot' || sam.systemId === 'hq9';
            for (let k = 0; k < salvo; k++) {
              const offsetLocal = sam.rig.launchOffsets[(sam.launchIdx + k) % sam.rig.launchOffsets.length];
              _v1.copy(offsetLocal).applyMatrix4(sam.rig.turretGroup.matrixWorld);
              this.fireMissile(
                _v1.clone(),
                null,
                chosenAlly
                  ? { pos: chosenAlly.pos, alive: chosenAlly.alive, targetType: 'ally' }
                  : { pos: this.playerPos, alive: this.playerAlive },
                false,
                sam.missileDmg,
                {
                  sourceSam: sam,
                  targetAlly: chosenAlly,
                  customSpeed: sam.missileSpeed,
                }
              );
              // Thick ground-launch exhaust smoke plume at launcher pad
              this.effects.spawnParticle(_v1.x, _v1.y, _v1.z, (Math.random() - 0.5) * 14, 14 + Math.random() * 10, (Math.random() - 0.5) * 14, 18, 1.35, 'smoke', 0xdce4ed);
              this.effects.spawnParticle(_v1.x, _v1.y, _v1.z, 0, 12, 0, 14, 0.35, 'fire');
            }
            sam.launchIdx = (sam.launchIdx + salvo) % sam.rig.launchOffsets.length;
            this.sfx.playSamLaunch(heavy);
            sam.fireTimer = sam.cooldownSec * (0.9 + Math.random() * 0.25);
          }
        }
      } else {
        sam.fireTimer = Math.max(1.2, sam.fireTimer - dt * 0.35);
      }
    }

    // Update SAM Radar Detection Warning Banner (strictly for player detection)
    if (refs.samWarning) {
      if (this.phase === 'playing' && closestTrackingSam) {
        refs.samWarning.classList.remove('hidden');
        if (refs.samWarningText) {
          refs.samWarningText.textContent = isLockedBySam
            ? `SAM LOCK · ${closestTrackingSam.shortName} (${Math.round(closestTrackingDist)}M)`
            : `SAM RADAR DETECTED · ${closestTrackingSam.shortName} (${Math.round(closestTrackingDist)}M)`;
        }
        this.samWarnBeepTimer -= dt;
        if (this.samWarnBeepTimer <= 0) {
          this.sfx.playSamRadarWarning();
          this.samWarnBeepTimer = isLockedBySam ? 0.85 : 1.75;
        }
      } else {
        refs.samWarning.classList.add('hidden');
      }
    }
  }

  private updateProjectiles(dt: number): void {
    // 1. Autocannon Tracers & Ship AA Flak
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);

      let hit = false;
      if (b.isPlayer) {
        if (this.mp.active) {
          const isPvp = this.mp.mode === 'duel' || this.mp.mode === 'team_air' || this.mp.mode === 'ffa_air';
          if (isPvp) {
            for (const peer of this.mp.peers.values()) {
              if (peer.alive && this.isPeerHostile(peer) && b.mesh.position.distanceTo(peer.pos) < 16) {
                this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 5, 0, 10, 0.28, 'fire');
                this.mpHooks?.onReportHit('player', peer.id, b.dmg, 'cannon');
                hit = true;
                break;
              }
            }
          } else if (this.mp.mode === 'coop' || this.mp.mode === 'coop_naval') {
            for (const e of this.enemies) {
              if (e.alive && b.mesh.position.distanceTo(e.pos) < 15) {
                this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 5, 0, 9, 0.26, 'fire');
                this.mpHooks?.onReportHit('enemy', String(e.id), b.dmg, 'cannon');
                hit = true;
                break;
              }
            }
            if (!hit && this.mp.mode === 'coop_naval') {
              for (const s of this.ships) {
                if (
                  s.alive &&
                  s.mpShipId &&
                  pointHitsShipBox(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, s.pos.x, s.pos.z, s.width, s.length, s.deckY, 6)
                ) {
                  this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 12, 0, 14, 0.5, 'fire');
                  this.mpHooks?.onReportHit('ship', s.mpShipId, Math.round(b.dmg * 0.9), 'cannon');
                  hit = true;
                  break;
                }
              }
            }
          }
        } else {
          for (const e of this.enemies) {
            if (e.alive && b.mesh.position.distanceTo(e.pos) < 14) {
              this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 5, 0, 9, 0.26, 'fire');
              this.damageEnemy(e, b.dmg);
              hit = true;
              break;
            }
          }
          if (!hit && this.config.gameMode === 'naval') {
            for (const s of this.ships) {
              if (
                s.alive &&
                pointHitsShipBox(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, s.pos.x, s.pos.z, s.width, s.length, s.deckY, 5)
              ) {
                this.damageShip(s, b.dmg * 0.85, b.mesh.position);
                hit = true;
                break;
              }
            }
          }
          if (!hit && this.samSites.length > 0) {
            for (const sam of this.samSites) {
              if (sam.alive && b.mesh.position.distanceTo(sam.pos) < 22) {
                this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 8, 0, 10, 0.3, 'fire');
                this.damageSamSite(sam, b.dmg * 0.9, b.mesh.position, false);
                hit = true;
                break;
              }
            }
          }
        }
      } else if (b.isAlly) {
        // Allied cannon rounds: NEVER hit player, NEVER hit allies, NEVER hit SAM sites
        if (!isFriendlyFireBlocked('ally', 'enemy')) {
          for (const e of this.enemies) {
            if (e.alive && b.mesh.position.distanceTo(e.pos) < 15) {
              this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 5, 0, 9, 0.26, 'fire');
              this.damageEnemy(e, b.dmg, false, true);
              hit = true;
              break;
            }
          }
        }
        if (!hit && canAllyAttackTarget({ gameMode: this.config.gameMode, map: this.config.map, targetType: 'ship' })) {
          for (const s of this.ships) {
            if (
              s.alive &&
              pointHitsShipBox(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, s.pos.x, s.pos.z, s.width, s.length, s.deckY, 5)
            ) {
              this.damageShip(s, b.dmg * 0.7, b.mesh.position, false, true);
              hit = true;
              break;
            }
          }
        }
      } else if (!b.isRemotePeer && this.playerAlive && b.mesh.position.distanceTo(this.playerPos) < 12.5) {
        this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 4, 0, 8, 0.22, 'fire');
        this.damagePlayer(b.dmg, null, b.sourceKind ?? 'jet', b.sourceLabel);
        hit = true;
      } else if (!b.isRemotePeer && this.allies.length > 0) {
        for (const ally of this.allies) {
          if (ally.alive && b.mesh.position.distanceTo(ally.pos) < 13.5) {
            this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 4, 0, 8, 0.22, 'fire');
            this.damageAlly(ally, b.dmg, null);
            hit = true;
            break;
          }
        }
      } else if (
        b.isRemotePeer &&
        (this.mp.mode === 'duel' || this.mp.mode === 'team_air' || this.mp.mode === 'ffa_air') &&
        this.playerAlive &&
        b.mesh.position.distanceTo(this.playerPos) < 14
      ) {
        this.effects.spawnParticle(b.mesh.position.x, b.mesh.position.y, b.mesh.position.z, 0, 4, 0, 8, 0.22, 'fire');
        hit = true;
      }

      if (!hit && this.config.gameMode === 'naval' && b.mesh.position.y <= 0.5) {
        this.effects.spawnParticle(b.mesh.position.x, 1.5, b.mesh.position.z, 0, 18, 0, 7, 0.55, 'water');
        hit = true;
      }

      if (hit || b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }

    // 2. Homing Missiles
    let closestIncoming = Infinity;
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.life -= dt;

      if (m.target && (m.decoyed || m.target.alive !== false)) {
        if (m.target.targetType === 'ship') {
          _v1.set(m.target.pos.x, (m.target.deckY ?? 12) + 6, m.target.pos.z);
        } else if (m.target.targetType === 'sam') {
          _v1.set(m.target.pos.x, m.target.pos.y + 8, m.target.pos.z);
        } else {
          _v1.copy(m.target.pos);
        }
        _v2.subVectors(_v1, m.pos).normalize();
        m.dir.lerp(_v2, Math.min(1, m.turnRate * dt)).normalize();
        _mat4.lookAt(m.pos, _v3.copy(m.pos).add(m.dir), _up);
        m.quat.setFromRotationMatrix(_mat4);
      }

      m.pos.addScaledVector(m.dir, m.speed * dt);

      m.smokeTimer += dt;
      if (m.isBarrage) {
        // Animate realistic flickering orange rocket-propulsion flame per individual Barrage missile
        const pulse = Math.sin(this.time * 34 + (m.exhaustPhase ?? 0)) * 0.16 + (Math.random() - 0.5) * 0.14;
        if (m.plumeMesh) {
          const rScale = 0.92 + pulse * 0.45;
          const lenScale = 0.9 + pulse * 0.85;
          m.plumeMesh.scale.set(rScale, lenScale, rScale);
          (m.plumeMesh.material as THREE.MeshBasicMaterial).opacity = clamp(0.82 + pulse * 0.35, 0.65, 0.96);
        }
        if (m.plumeCoreMesh) {
          const cScale = 0.94 + pulse * 0.55;
          m.plumeCoreMesh.scale.set(cScale, 0.92 + pulse * 0.75, cScale);
        }

        const barragePal = getBarrageExhaustPalette(this.config.timeOfDay);
        const tailX = m.pos.x - m.dir.x * 3.1;
        const tailY = m.pos.y - m.dir.y * 3.1;
        const tailZ = m.pos.z - m.dir.z * 3.1;

        // Warm natural orange rocket exhaust flame particles right behind the nozzle
        m.fireTimer = (m.fireTimer ?? 0) + dt;
        if (m.fireTimer > 0.022) {
          m.fireTimer = 0;
          const fireTone = barragePal.fireTones[Math.floor(Math.random() * barragePal.fireTones.length)];
          this.effects.spawnParticle(
            tailX, tailY, tailZ,
            -m.dir.x * 20 + (Math.random() - 0.5) * 2.8,
            -m.dir.y * 20 + (Math.random() - 0.5) * 2.8,
            -m.dir.z * 20 + (Math.random() - 0.5) * 2.8,
            3.0 + Math.random() * 1.2,
            0.13 + Math.random() * 0.06,
            'fire',
            fireTone,
            { grow: 0.45, turbulence: 1.8, gravity: -1.8, drag: 0.91, baseAlpha: 0.78 }
          );
        }

        // Detailed expanding & naturally dispersing rocket smoke trail (day/night balanced)
        if (m.smokeTimer > 0.02) {
          m.smokeTimer = 0;
          const smokeTone = barragePal.smokeTones[Math.floor(Math.random() * barragePal.smokeTones.length)];
          const drift = Math.sin(this.time * 4.5 + (m.exhaustPhase ?? 0)) * 2.5;
          this.effects.spawnParticle(
            tailX - m.dir.x * 1.1,
            tailY - m.dir.y * 1.1,
            tailZ - m.dir.z * 1.1,
            -m.dir.x * 8 + drift + (Math.random() - 0.5) * 4.2,
            1.5 + (Math.random() - 0.5) * 2.0,
            -m.dir.z * 8 + (Math.random() - 0.5) * 4.2,
            3.8 + Math.random() * 1.1,
            1.35 + Math.random() * 0.35,
            'smoke',
            smokeTone,
            {
              grow: 3.4,
              turbulence: 5.0,
              gravity: -2.0,
              drag: 0.948,
              baseAlpha: this.config.timeOfDay === 'night' ? 0.46 : 0.52,
            }
          );
        }
      } else if (m.smokeTimer > 0.025) {
        m.smokeTimer = 0;
        this.effects.spawnParticle(
          m.pos.x, m.pos.y, m.pos.z,
          (Math.random() - 0.5) * 4, 2, (Math.random() - 0.5) * 4,
          6.2,
          0.85,
          'smoke',
          m.smokeColor ?? 0xd5dee8
        );
      }

      let exploded = false;
      if (m.isPlayer) {
        if (this.mp.active) {
          const isPvp = this.mp.mode === 'duel' || this.mp.mode === 'team_air' || this.mp.mode === 'ffa_air';
          if (isPvp) {
            for (const peer of this.mp.peers.values()) {
              if (peer.alive && this.isPeerHostile(peer) && m.pos.distanceTo(peer.pos) < 24) {
                this.sfx.playExplosion(false);
                this.effects.spawnExplosion(m.pos, 1.55);
                this.mpHooks?.onReportHit('player', peer.id, m.isBarrage ? 26 : 46, 'missile');
                exploded = true;
                break;
              }
            }
          } else if (this.mp.mode === 'coop' || this.mp.mode === 'coop_naval') {
            for (const e of this.enemies) {
              if (e.alive && m.pos.distanceTo(e.pos) < 22) {
                this.sfx.playExplosion(false);
                this.effects.spawnExplosion(m.pos, 1.45);
                this.mpHooks?.onReportHit('enemy', String(e.id), m.isBarrage ? 80 : 115, 'missile');
                exploded = true;
                break;
              }
            }
            if (!exploded && this.mp.mode === 'coop_naval') {
              for (const s of this.ships) {
                if (
                  s.alive &&
                  s.mpShipId &&
                  pointHitsShipBox(m.pos.x, m.pos.y, m.pos.z, s.pos.x, s.pos.z, s.width, s.length, s.deckY, 12)
                ) {
                  this.sfx.playExplosion(true);
                  this.effects.spawnExplosion(m.pos, 1.75, { spawnDebris: true, groundY: -4, isOcean: true });
                  this.mpHooks?.onReportHit('ship', s.mpShipId, m.dmg, 'missile');
                  exploded = true;
                  break;
                }
              }
            }
          }
        } else {
          for (const e of this.enemies) {
            if (e.alive && m.pos.distanceTo(e.pos) < 21) {
              this.sfx.playExplosion(false);
              this.effects.spawnExplosion(m.pos, 1.45);
              this.damageEnemy(e, m.dmg, Boolean(m.isBarrage));
              exploded = true;
              break;
            }
          }
          if (!exploded && this.config.gameMode === 'naval') {
            for (const s of this.ships) {
              if (
                s.alive &&
                pointHitsShipBox(m.pos.x, m.pos.y, m.pos.z, s.pos.x, s.pos.z, s.width, s.length, s.deckY, 10)
              ) {
                this.sfx.playExplosion(true);
                this.effects.spawnExplosion(m.pos, 1.75, { spawnDebris: true, groundY: -4, isOcean: true });
                this.damageShip(s, m.dmg, m.pos, Boolean(m.isBarrage));
                exploded = true;
                break;
              }
            }
          }
          if (!exploded && this.samSites.length > 0) {
            for (const sam of this.samSites) {
              if (sam.alive && m.pos.distanceTo(sam.pos) < 26) {
                this.sfx.playExplosion(true);
                this.effects.spawnExplosion(m.pos, 1.65, { spawnDebris: true, groundY: sam.pos.y });
                this.damageSamSite(sam, m.dmg, m.pos, Boolean(m.isBarrage));
                exploded = true;
                break;
              }
            }
          }
        }
      } else if (m.isAlly) {
        // Allied homing missiles: NEVER hit player, allies, or SAMs
        for (const e of this.enemies) {
          if (e.alive && m.pos.distanceTo(e.pos) < 21) {
            this.sfx.playExplosion(false);
            this.effects.spawnExplosion(m.pos, 1.45);
            this.damageEnemy(e, m.dmg, false, true);
            exploded = true;
            break;
          }
        }
        if (!exploded && canAllyAttackTarget({ gameMode: this.config.gameMode, map: this.config.map, targetType: 'ship' })) {
          for (const s of this.ships) {
            if (
              s.alive &&
              pointHitsShipBox(m.pos.x, m.pos.y, m.pos.z, s.pos.x, s.pos.z, s.width, s.length, s.deckY, 10)
            ) {
              this.sfx.playExplosion(true);
              this.effects.spawnExplosion(m.pos, 1.65, { spawnDebris: true, groundY: -4, isOcean: true });
              this.damageShip(s, m.dmg, m.pos, false, true);
              exploded = true;
              break;
            }
          }
        }
      } else if (!m.decoyed) {
        const isThreatToLocal =
          !m.isRemotePeer ||
          this.mp.mode === 'duel' ||
          this.mp.mode === 'team_air' ||
          this.mp.mode === 'ffa_air';
        if (isThreatToLocal && this.playerAlive && !m.targetAlly) {
          const d = m.pos.distanceTo(this.playerPos);
          if (d < closestIncoming) closestIncoming = d;
          if (d < 16.5) {
            this.sfx.playExplosion(false);
            this.effects.spawnExplosion(m.pos, 1.45);
            if (!m.isRemotePeer) {
              this.damagePlayer(m.dmg, m.sourceSam ?? null, m.sourceKind, m.sourceLabel);
            }
            exploded = true;
          }
        }
        if (!exploded && !m.isRemotePeer && this.allies.length > 0) {
          for (const ally of this.allies) {
            if (ally.alive && m.pos.distanceTo(ally.pos) < 17.5) {
              this.sfx.playExplosion(false);
              this.effects.spawnExplosion(m.pos, 1.45);
              this.damageAlly(ally, m.dmg, m.sourceSam ?? null);
              exploded = true;
              break;
            }
          }
        }
      }

      if (!exploded && m.pos.y <= getTerrainHeight(m.pos.x, m.pos.z, this.config.gameMode, this.config.map) + 2) {
        if (this.config.gameMode === 'naval') {
          this.sfx.playWaterSplash();
          this.effects.spawnWaterSplash(m.pos, 1.15);
        } else {
          this.sfx.playExplosion(false);
          this.effects.spawnExplosion(m.pos, 1.0);
        }
        exploded = true;
      }

      if (exploded || m.life <= 0) {
        this.scene.remove(m.mesh);
        this.missiles.splice(i, 1);
      }
    }

    // Incoming RWR Missile Warning DOM update
    const refs = this.hudRefs();
    if (refs.missileWarning) {
      if (this.phase === 'playing' && closestIncoming < 1180) {
        refs.missileWarning.classList.remove('hidden');
        if (refs.missileDistText) refs.missileDistText.textContent = `INCOMING ${Math.round(closestIncoming)}M — DEPLOY FLARES [Q]`;
        this.sfx.warnTimer -= dt;
        if (this.sfx.warnTimer <= 0) {
          this.sfx.playWarningBeep();
          this.sfx.warnTimer = closestIncoming < 380 ? 0.22 : 0.46;
        }
      } else {
        refs.missileWarning.classList.add('hidden');
      }
    }

    // 3. Flares
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.life -= dt;
      f.vel.y -= 14 * dt;
      f.pos.addScaledVector(f.vel, dt);
      f.smokeT += dt;
      if (f.smokeT > 0.045) {
        f.smokeT = 0;
        this.effects.spawnParticle(f.pos.x, f.pos.y, f.pos.z, 0, 1, 0, 7.5, 0.25, 'flare');
        this.effects.spawnParticle(f.pos.x, f.pos.y, f.pos.z, 0, 3, 0, 5.2, 0.75, 'smoke', 0xdce4ed);
      }
      if (f.life <= 0) this.flares.splice(i, 1);
    }
  }

  private updateHUD(dt: number): void {
    const refs = this.hudRefs();

    // Hull + Delayed Ghost Bar
    const hpPct = Math.round((this.playerHp / this.playerMaxHp) * 100);
    const ghostPct = Math.round((this.ghostHp / this.playerMaxHp) * 100);
    if (refs.hpText) refs.hpText.textContent = `${hpPct}%`;
    if (refs.hpBar) {
      refs.hpBar.style.transform = `scaleX(${hpPct / 100})`;
      refs.hpBar.style.backgroundColor = hpPct > 50 ? '#34d399' : hpPct > 25 ? '#f59e0b' : '#ef4444';
    }
    if (refs.hpGhostBar) refs.hpGhostBar.style.transform = `scaleX(${ghostPct / 100})`;

    if (refs.boostBar) refs.boostBar.style.transform = `scaleX(${this.flight.boostFuel / 100})`;
    if (refs.boostText) refs.boostText.textContent = `${Math.round(this.flight.boostFuel)}%`;

    const knots = Math.round(this.flight.speed * 7.4);
    const mach = (knots / 661).toFixed(2);
    if (refs.speedVal) refs.speedVal.textContent = `${knots}`;
    if (refs.machVal) refs.machVal.textContent = `M ${mach}`;
    if (refs.altVal) refs.altVal.textContent = `${Math.round(this.playerPos.y * 4.2)}`;
    if (refs.gForceVal) refs.gForceVal.textContent = `${this.flight.gForce.toFixed(1)}G`;

    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat);
    const hdgDeg = Math.round(((Math.atan2(_fwd.x, -_fwd.z) * 180) / Math.PI + 360) % 360);
    if (refs.hdgVal) refs.hdgVal.textContent = `${String(hdgDeg).padStart(3, '0')}°`;

    // Attitude Horizon Pitch Ladder transform
    if (refs.horizonGroup) {
      const rollDeg = (-this.flight.roll * 180) / Math.PI;
      const pitchPx = (this.flight.pitch * 180) / Math.PI * 1.45;
      refs.horizonGroup.setAttribute('transform', `translate(0, ${pitchPx.toFixed(1)}) rotate(${rollDeg.toFixed(1)}, 120, 120)`);
    }

    // Critical HP + Hit Vignette
    if (refs.damageVignette) {
      const lowHpPulse = hpPct < 30 ? 0.35 + 0.15 * Math.sin(this.time * 6) : 0;
      refs.damageVignette.style.opacity = String(Math.min(0.82, Math.max(this.damageFlash * 0.65, lowHpPulse)));
    }

    // Cockpit Rain Overlay (only active in Cockpit View)
    if (refs.rainCanvas && this.cameraMode === 'cockpit') {
      const sunGlare = this.config.weather === 'dusk'
        ? 'rgba(255, 175, 105, 0.14)'
        : this.config.weather === 'storm'
          ? 'rgba(180, 205, 225, 0.08)'
          : 'rgba(225, 244, 255, 0.11)';
      this.cockpitRain.updateAndDraw(
        refs.rainCanvas,
        dt,
        this.activeRainIntensity,
        clamp(this.flight.speed / this.flight.boostSpeed, 0.3, 1.2),
        this.flight.roll,
        sunGlare
      );
    }

    // Mission Counters
    const aliveEnemies = this.enemies.filter((e) => e.alive);
    const aliveAllies = this.allies.filter((a) => a.alive);
    const aliveShips = this.ships.filter((s) => s.alive);
    const aliveSams = this.samSites.filter((sam) => sam.alive);
    if (refs.enemiesLeftVal) refs.enemiesLeftVal.textContent = String(aliveEnemies.length);
    if (refs.alliesLeftVal) refs.alliesLeftVal.textContent = String(aliveAllies.length);
    if (refs.killsVal) refs.killsVal.textContent = String(this.kills);
    if (refs.carriersLeftVal) refs.carriersLeftVal.textContent = String(aliveShips.filter((s) => s.kind === 'carrier').length);
    if (refs.warshipsLeftVal) refs.warshipsLeftVal.textContent = String(aliveShips.filter((s) => s.kind === 'warship').length);
    if (refs.navalJetsVal) refs.navalJetsVal.textContent = String(aliveEnemies.length);
    if (refs.samsLeftVal) refs.samsLeftVal.textContent = String(aliveSams.length);
    if (refs.flareCount) refs.flareCount.textContent = String(this.playerFlares);

    // Military Base Live Mission Objectives Panel
    if (!this.mp.active && this.config.gameMode === 'air' && this.config.map === 'base') {
      const obj = computeMilitaryBaseObjectiveStatus(aliveEnemies.length, aliveSams.length);
      if (refs.objEnemiesVal) refs.objEnemiesVal.textContent = String(obj.enemiesRemaining);
      if (refs.objSamsVal) refs.objSamsVal.textContent = String(obj.samsRemaining);
      if (refs.objTotalVal) refs.objTotalVal.textContent = String(obj.totalRemaining);
      if (refs.objStatusVal) {
        refs.objStatusVal.textContent = obj.statusText;
        refs.objStatusVal.style.color = obj.complete ? '#34d399' : '#fbbf24';
      }
    }

    // Barrage Missile 10s Live Cooldown Indicator
    const barrageReady = this.barrageCooldown <= 0.05;
    if (refs.barrageStatusText) {
      refs.barrageStatusText.textContent = this.barrageHeld
        ? this.locked
          ? 'LOCKED 5x'
          : 'STRAIGHT / LOCK'
        : barrageReady
          ? 'READY [B]'
          : `${this.barrageCooldown.toFixed(1)}S`;
    }
    if (refs.barrageCooldownFill) {
      const ratio = barrageReady ? 1 : clamp((BARRAGE_COOLDOWN_SEC - this.barrageCooldown) / BARRAGE_COOLDOWN_SEC, 0, 1);
      refs.barrageCooldownFill.style.transform = `scaleX(${ratio.toFixed(3)})`;
      refs.barrageCooldownFill.style.backgroundColor = barrageReady ? '#38bdf8' : '#f59e0b';
    }
    if (refs.barrageBtn) {
      refs.barrageBtn.style.opacity = barrageReady || this.barrageHeld ? '1' : '0.68';
    }

    // Multiplayer Peer Telemetry HUD
    if (this.mp.active) {
      const peerPct = Math.max(0, Math.round((this.mp.peerHp / this.mp.peerMaxHp) * 100));
      if (refs.peerNameVal) refs.peerNameVal.textContent = this.mp.peerName.toUpperCase();
      if (refs.peerHpText) refs.peerHpText.textContent = `${peerPct}%`;
      if (refs.peerHpBar) {
        refs.peerHpBar.style.transform = `scaleX(${peerPct / 100})`;
        refs.peerHpBar.style.backgroundColor =
          this.mp.mode === 'duel'
            ? peerPct > 50 ? '#ef4444' : '#f97316'
            : peerPct > 50 ? '#38bdf8' : '#f59e0b';
      }
      if (refs.peerKillsVal) refs.peerKillsVal.textContent = String(this.mp.peerKills);
    }

    // 3D-to-2D Target Circles (Red Enemy / Green Ally) & Floating Ship / SAM Health Bars
    this.updateProjectedMarkers(aliveEnemies, aliveAllies, aliveShips, aliveSams, refs);

    // Active Missile Lock Reticle
    if (refs.lockReticle && refs.lockRing && refs.lockLabel) {
      if (this.locking && this.lockTarget && this.lockTarget.alive) {
        if (this.lockTarget.targetType === 'ship') {
          _v1.set(this.lockTarget.pos.x, this.lockTarget.deckY + 12, this.lockTarget.pos.z);
        } else if (this.lockTarget.targetType === 'sam') {
          _v1.set(this.lockTarget.pos.x, this.lockTarget.pos.y + 12, this.lockTarget.pos.z);
        } else {
          _v1.copy(this.lockTarget.pos);
        }
        _v1.project(this.camera);
        if (_v1.z >= -1 && _v1.z <= 1) {
          const w = this.container.clientWidth || window.innerWidth;
          const h = this.container.clientHeight || window.innerHeight;
          const sx = (_v1.x * 0.5 + 0.5) * w;
          const sy = (-_v1.y * 0.5 + 0.5) * h;
          refs.lockReticle.classList.remove('hidden');
          refs.lockReticle.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          const scale = 1.42 - this.lockProgress * 0.52;
          refs.lockRing.style.transform = `scale(${scale.toFixed(2)})`;
          if (this.barrageHeld) {
            refs.lockRing.style.borderColor = this.locked ? '#38bdf8' : '#fbbf24';
            refs.lockLabel.textContent = this.locked
              ? `BARRAGE 5x // ${this.lockTarget.callsign}`
              : `BARRAGE LOCK ${Math.round(this.lockProgress * 100)}%`;
            refs.lockLabel.style.color = this.locked ? '#7dd3fc' : '#fde047';
          } else {
            refs.lockRing.style.borderColor = this.locked ? '#ef4444' : '#f59e0b';
            refs.lockLabel.textContent = this.locked
              ? `LOCKED // ${this.lockTarget.callsign}`
              : `ACQUIRING ${Math.round(this.lockProgress * 100)}%`;
            refs.lockLabel.style.color = this.locked ? '#f87171' : '#fbbf24';
          }
        } else {
          refs.lockReticle.classList.add('hidden');
        }
      } else {
        refs.lockReticle.classList.add('hidden');
      }
    }

    // Tactical Radar Minimap
    if (refs.radarCanvas) {
      this.drawRadar(refs.radarCanvas, aliveEnemies, aliveAllies, aliveShips, aliveSams);
    }
  }

  private updateProjectedMarkers(
    aliveEnemies: EnemyEntity[],
    aliveAllies: AllyEntity[],
    aliveShips: ShipEntity[],
    aliveSams: SamSiteEntity[],
    refs: HudRefs
  ): void {
    const layer = refs.markersLayer;
    if (!layer) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const seen = new Set<string>();

    // Enemy Fighter Jets: Crisp RED CIRCLE HUD identification marker
    for (const e of aliveEnemies) {
      _v1.copy(e.pos).project(this.camera);
      if (_v1.z < -1 || _v1.z > 1) continue;
      const sx = (_v1.x * 0.5 + 0.5) * w;
      const sy = (-_v1.y * 0.5 + 0.5) * h;
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

      seen.add(e.key);
      let el = this.markerNodes.get(e.key);
      if (!el) {
        el = document.createElement('div');
        el.dataset.markerKind = 'enemy';
        el.className = 'absolute top-0 left-0 pointer-events-none flex flex-col items-center';
        el.innerHTML = `<div class="w-7 h-7 rounded-full border-2 border-red-500" style="box-shadow:0 0 0 1px rgba(0,0,0,0.85), inset 0 0 0 1px rgba(0,0,0,0.55)"></div><span class="font-mono-hud text-[9.5px] font-bold bg-black/80 text-red-300 border border-red-500/45 px-1.5 py-0.5 mt-1 whitespace-nowrap"></span>`;
        layer.appendChild(el);
        this.markerNodes.set(e.key, el);
      }

      const dist = Math.round(this.playerPos.distanceTo(e.pos));
      const isSel = e.key === this.selectedTargetKey;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      const ring = el.firstElementChild as HTMLDivElement;
      const label = el.lastElementChild as HTMLSpanElement;
      ring.style.borderColor = isSel ? '#ff3b3b' : '#ef4444';
      ring.style.borderWidth = isSel ? '2.5px' : '2px';
      ring.style.transform = isSel ? 'scale(1.16)' : 'scale(1)';
      label.style.color = isSel ? '#fecaca' : '#fca5a5';
      label.textContent = `${e.type} · ${dist}M`;
    }

    // Allied Fighter Jets: Crisp GREEN CIRCLE HUD identification marker
    for (const ally of aliveAllies) {
      _v1.copy(ally.pos).project(this.camera);
      if (_v1.z < -1 || _v1.z > 1) continue;
      const sx = (_v1.x * 0.5 + 0.5) * w;
      const sy = (-_v1.y * 0.5 + 0.5) * h;
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;

      seen.add(ally.key);
      let el = this.markerNodes.get(ally.key);
      if (!el) {
        el = document.createElement('div');
        el.dataset.markerKind = 'ally';
        el.className = 'absolute top-0 left-0 pointer-events-none flex flex-col items-center';
        el.innerHTML = `<div class="w-7 h-7 rounded-full border-2 border-emerald-400" style="box-shadow:0 0 0 1px rgba(0,0,0,0.85), inset 0 0 0 1px rgba(0,0,0,0.55)"></div><span class="font-mono-hud text-[9.5px] font-bold bg-black/80 text-emerald-300 border border-emerald-500/45 px-1.5 py-0.5 mt-1 whitespace-nowrap"></span>`;
        layer.appendChild(el);
        this.markerNodes.set(ally.key, el);
      }

      const dist = Math.round(this.playerPos.distanceTo(ally.pos));
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      const label = el.lastElementChild as HTMLSpanElement;
      label.textContent = `ALLY ${ally.type} · ${dist}M`;
    }

    // Military Base Active Ground-Based Air Defence (SAM) Tactical Markers
    for (const sam of aliveSams) {
      _v1.set(sam.pos.x, sam.pos.y + 20, sam.pos.z).project(this.camera);
      if (_v1.z < -1 || _v1.z > 1) continue;
      const sx = (_v1.x * 0.5 + 0.5) * w;
      const sy = (-_v1.y * 0.5 + 0.5) * h;
      if (sx < -80 || sx > w + 80 || sy < -55 || sy > h + 55) continue;

      seen.add(sam.key);
      let el = this.markerNodes.get(sam.key);
      if (!el) {
        el = document.createElement('div');
        el.className = 'absolute top-0 left-0 pointer-events-none';
        el.innerHTML = `<div class="bg-[#090d14]/88 border px-2 py-0.5 min-w-[88px]">
          <div class="font-mono-hud text-[9px] font-bold whitespace-nowrap tracking-wide"></div>
          <div class="w-full h-1 bg-slate-800 mt-0.5 overflow-hidden"><div class="h-full origin-left"></div></div>
        </div>`;
        layer.appendChild(el);
        this.markerNodes.set(sam.key, el);
      }

      const dist = Math.round(this.playerPos.distanceTo(sam.pos));
      const pct = Math.max(0, Math.round((sam.hp / sam.maxHp) * 100));
      const isSel = sam.key === this.selectedTargetKey;
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;

      const box = el.firstElementChild as HTMLDivElement;
      const title = box.firstElementChild as HTMLDivElement;
      const barFill = box.lastElementChild!.firstElementChild as HTMLDivElement;
      box.style.borderColor = isSel ? '#ef4444' : sam.detectedPlayer ? '#f97316' : 'rgba(245,158,11,0.55)';
      title.style.color = sam.detectedPlayer ? '#fca5a5' : '#fbbf24';
      title.textContent = `SAM ${sam.shortName} · ${dist}M`;
      barFill.style.transform = `scaleX(${pct / 100})`;
      barFill.style.backgroundColor = pct > 55 ? '#f59e0b' : '#ef4444';
    }

    // Remote Players 3D-to-2D Tactical Markers (supports 2–4 players, Hostile Crimson vs Ally Cyan)
    if (this.mp.active) {
      for (const peer of this.mp.peers.values()) {
        if (!peer.alive) continue;
        _v1.copy(peer.pos).project(this.camera);
        if (_v1.z < -1 || _v1.z > 1) continue;
        const sx = (_v1.x * 0.5 + 0.5) * w;
        const sy = (-_v1.y * 0.5 + 0.5) * h;
        if (sx < -80 || sx > w + 80 || sy < -60 || sy > h + 60) continue;

        const key = `peer_${peer.id}`;
        seen.add(key);
        let el = this.markerNodes.get(key);
        if (!el) {
          el = document.createElement('div');
          el.className = 'absolute top-0 left-0 pointer-events-none flex flex-col items-center';
          el.innerHTML = `<div class="w-7 h-7 border-2 rotate-45"></div>
            <div class="bg-[#090d14]/88 border px-2 py-0.5 mt-2 min-w-[96px]">
              <div class="font-mono-hud text-[9px] font-bold whitespace-nowrap text-center tracking-wide"></div>
              <div class="w-full h-1 bg-slate-800 mt-0.5 overflow-hidden"><div class="h-full origin-left"></div></div>
            </div>`;
          layer.appendChild(el);
          this.markerNodes.set(key, el);
        }
        const hostile = this.isPeerHostile(peer);
        const accent = hostile ? '#ef4444' : '#38bdf8';
        const dist = Math.round(this.playerPos.distanceTo(peer.pos));
        const pct = Math.max(0, Math.round((peer.hp / peer.maxHp) * 100));
        const jetTag = AIRCRAFT_CATALOG[peer.aircraft].designation;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        const diamond = el.firstElementChild as HTMLDivElement;
        const box = el.lastElementChild as HTMLDivElement;
        const label = box.firstElementChild as HTMLDivElement;
        const barFill = box.lastElementChild!.firstElementChild as HTMLDivElement;
        diamond.style.borderColor = accent;
        box.style.borderColor = accent;
        label.style.color = hostile ? '#fca5a5' : '#7dd3fc';
        label.textContent = `${hostile ? 'HOSTILE' : 'ALLY'} ${peer.name.toUpperCase()} (${jetTag}) · ${dist}M`;
        barFill.style.transform = `scaleX(${pct / 100})`;
        barFill.style.backgroundColor = accent;
      }
    }

    const showShipMarkers = (!this.mp.active && this.config.gameMode === 'naval') || (this.mp.active && this.mp.mode === 'coop_naval');
    if (showShipMarkers) {
      for (const s of aliveShips) {
        _v1.set(s.pos.x, s.deckY + (s.kind === 'carrier' ? 50 : 34), s.pos.z).project(this.camera);
        if (_v1.z < -1 || _v1.z > 1) continue;
        const sx = (_v1.x * 0.5 + 0.5) * w;
        const sy = (-_v1.y * 0.5 + 0.5) * h;
        if (sx < -90 || sx > w + 90 || sy < -60 || sy > h + 60) continue;

        seen.add(s.key);
        let el = this.markerNodes.get(s.key);
        if (!el) {
          el = document.createElement('div');
          el.className = 'absolute top-0 left-0 pointer-events-none';
          el.innerHTML = `<div class="bg-[#090d14]/85 border px-2 py-1 min-w-[96px]">
            <div class="font-mono-hud text-[9px] font-bold whitespace-nowrap tracking-wide"></div>
            <div class="w-full h-1 bg-slate-800 mt-1 overflow-hidden"><div class="h-full origin-left"></div></div>
          </div>`;
          layer.appendChild(el);
          this.markerNodes.set(s.key, el);
        }

        const dist = Math.round(this.playerPos.distanceTo(s.pos));
        const pct = Math.max(0, Math.round((s.hp / s.maxHp) * 100));
        const isSel = s.key === this.selectedTargetKey;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;

        const box = el.firstElementChild as HTMLDivElement;
        const title = box.firstElementChild as HTMLDivElement;
        const barFill = box.lastElementChild!.firstElementChild as HTMLDivElement;
        box.style.borderColor = isSel ? '#ef4444' : 'rgba(148,163,184,0.35)';
        title.style.color = s.kind === 'carrier' ? '#fbbf24' : '#38bdf8';
        title.textContent = `${s.callsign} · ${dist}M`;
        barFill.style.transform = `scaleX(${pct / 100})`;
        barFill.style.backgroundColor = pct > 55 ? '#34d399' : pct > 25 ? '#f59e0b' : '#ef4444';
      }
    }

    for (const [key, node] of this.markerNodes) {
      if (!seen.has(key)) {
        node.remove();
        this.markerNodes.delete(key);
      }
    }
  }

  private drawRadar(
    canvas: HTMLCanvasElement,
    aliveEnemies: EnemyEntity[],
    aliveAllies: AllyEntity[],
    aliveShips: ShipEntity[],
    aliveSams: SamSiteEntity[]
  ): void {
    const rctx = canvas.getContext('2d');
    if (!rctx) return;
    const rw = canvas.width;
    const rh = canvas.height;
    const cx = rw / 2;
    const cy = rh / 2;
    const rad = rw * 0.46;

    rctx.clearRect(0, 0, rw, rh);
    rctx.fillStyle = 'rgba(7, 13, 18, 0.88)';
    rctx.beginPath();
    rctx.arc(cx, cy, rad, 0, Math.PI * 2);
    rctx.fill();

    // Range rings & crosshairs
    const themeColor = this.config.hudTheme === 'amber' ? '245,158,11' : this.config.hudTheme === 'cyan' ? '56,189,248' : '52,211,153';
    rctx.strokeStyle = `rgba(${themeColor}, 0.28)`;
    rctx.lineWidth = 1;
    [0.35, 0.7, 1.0].forEach((r) => {
      rctx.beginPath();
      rctx.arc(cx, cy, rad * r, 0, Math.PI * 2);
      rctx.stroke();
    });
    rctx.beginPath();
    rctx.moveTo(cx - rad, cy); rctx.lineTo(cx + rad, cy);
    rctx.moveTo(cx, cy - rad); rctx.lineTo(cx, cy + rad);
    rctx.stroke();

    // Rotating tactical radar sweep wedge
    const sweepAngle = (this.time * 2.1) % (Math.PI * 2);
    rctx.strokeStyle = `rgba(${themeColor}, 0.65)`;
    rctx.beginPath();
    rctx.moveTo(cx, cy);
    rctx.lineTo(cx + Math.cos(sweepAngle) * rad, cy + Math.sin(sweepAngle) * rad);
    rctx.stroke();

    _fwd.set(0, 0, -1).applyQuaternion(this.playerQuat);
    const yaw = Math.atan2(_fwd.x, -_fwd.z);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const radarRange = 1550;

    if ((!this.mp.active && this.config.gameMode === 'naval') || (this.mp.active && this.mp.mode === 'coop_naval')) {
      for (const s of aliveShips) {
        const dx = s.pos.x - this.playerPos.x;
        const dz = s.pos.z - this.playerPos.z;
        const rx = dx * cosY + dz * sinY;
        const rz = -dx * sinY + dz * cosY;
        const px = cx + clamp(rx / radarRange, -0.9, 0.9) * rad;
        const py = cy + clamp(rz / radarRange, -0.9, 0.9) * rad;
        rctx.fillStyle = s.kind === 'carrier' ? '#fbbf24' : '#38bdf8';
        const sz = s.kind === 'carrier' ? 7 : 5;
        rctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
      }
    }

    // Ground-Based SAM Batteries (Amber/Crimson Triangles)
    for (const sam of aliveSams) {
      const dx = sam.pos.x - this.playerPos.x;
      const dz = sam.pos.z - this.playerPos.z;
      const rx = dx * cosY + dz * sinY;
      const rz = -dx * sinY + dz * cosY;
      const px = cx + clamp(rx / radarRange, -0.9, 0.9) * rad;
      const py = cy + clamp(rz / radarRange, -0.9, 0.9) * rad;
      rctx.fillStyle = sam.detectedPlayer ? '#ef4444' : '#f59e0b';
      rctx.beginPath();
      rctx.moveTo(px, py - 4);
      rctx.lineTo(px + 3.8, py + 3.2);
      rctx.lineTo(px - 3.8, py + 3.2);
      rctx.closePath();
      rctx.fill();
    }

    if (this.mp.active) {
      for (const peer of this.mp.peers.values()) {
        if (!peer.alive) continue;
        const dx = peer.pos.x - this.playerPos.x;
        const dz = peer.pos.z - this.playerPos.z;
        const rx = dx * cosY + dz * sinY;
        const rz = -dx * sinY + dz * cosY;
        const px = cx + clamp(rx / radarRange, -0.92, 0.92) * rad;
        const py = cy + clamp(rz / radarRange, -0.92, 0.92) * rad;
        rctx.fillStyle = this.isPeerHostile(peer) ? '#ef4444' : '#38bdf8';
        rctx.beginPath();
        rctx.moveTo(px, py - 4.5);
        rctx.lineTo(px + 4.5, py);
        rctx.lineTo(px, py + 4.5);
        rctx.lineTo(px - 4.5, py);
        rctx.closePath();
        rctx.fill();
      }
    }

    // Allied Squadron Blips (Crisp Green Circles)
    for (const ally of aliveAllies) {
      const dx = ally.pos.x - this.playerPos.x;
      const dz = ally.pos.z - this.playerPos.z;
      const rx = dx * cosY + dz * sinY;
      const rz = -dx * sinY + dz * cosY;
      const px = cx + clamp(rx / radarRange, -0.92, 0.92) * rad;
      const py = cy + clamp(rz / radarRange, -0.92, 0.92) * rad;
      rctx.fillStyle = '#22c55e';
      rctx.beginPath();
      rctx.arc(px, py, 3, 0, Math.PI * 2);
      rctx.fill();
    }

    // Hostile Enemy Fighter Blips (Crisp Red Circles)
    for (const e of aliveEnemies) {
      const dx = e.pos.x - this.playerPos.x;
      const dz = e.pos.z - this.playerPos.z;
      const rx = dx * cosY + dz * sinY;
      const rz = -dx * sinY + dz * cosY;
      const px = cx + clamp(rx / radarRange, -0.92, 0.92) * rad;
      const py = cy + clamp(rz / radarRange, -0.92, 0.92) * rad;
      rctx.fillStyle = e.key === this.selectedTargetKey ? '#ff3b3b' : '#ef4444';
      rctx.beginPath();
      rctx.arc(px, py, 3.1, 0, Math.PI * 2);
      rctx.fill();
    }

    for (const m of this.missiles) {
      if (m.isPlayer || m.decoyed) continue;
      const dx = m.pos.x - this.playerPos.x;
      const dz = m.pos.z - this.playerPos.z;
      const rx = dx * cosY + dz * sinY;
      const rz = -dx * sinY + dz * cosY;
      const px = cx + clamp(rx / radarRange, -0.92, 0.92) * rad;
      const py = cy + clamp(rz / radarRange, -0.92, 0.92) * rad;
      rctx.fillStyle = '#f43f5e';
      rctx.fillRect(px - 2, py - 2, 4, 4);
    }

    // Player chevron
    rctx.fillStyle = '#f8fafc';
    rctx.beginPath();
    rctx.moveTo(cx, cy - 6);
    rctx.lineTo(cx - 4, cy + 4.5);
    rctx.lineTo(cx + 4, cy + 4.5);
    rctx.closePath();
    rctx.fill();
  }

  private updateEnvironment(dt: number): void {
    for (const c of this.clouds) {
      c.position.x += (c.userData.drift as number) * dt;
      if (c.position.x > 2200) c.position.x = -2200;
    }
    this.skyGroup.position.copy(this.camera.position);
    this.updateWeatherSmooth(dt);

    if (this.oceanRig) {
      this.oceanRig.update(
        this.time,
        this.activeWaveScale,
        this.shipOceanCache,
        this.sunDir,
        this.activeFogColor,
        this.activeFogDensity,
        this.activeSkyHorizon
      );
    }
  }

  // =========================================================================
  // MAIN RENDER LOOP (GPU rAF / Software-WebGL afterDraw Pacing)
  // =========================================================================
  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clamp(rawDt || 0.016, 0.001, 0.05);
    this.time += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.applyCameraShake(dt);
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextFrame();
      return;
    }

    if (this.phase === 'title') {
      if (!this.hangarDragging) this.hangarOrbitAngle += dt * (this.hangarShowcaseMode === 'jet_select' ? 0.34 : 0.28);
      if (this.hangarSwitchAnim > 0) {
        this.hangarSwitchAnim = Math.max(0, this.hangarSwitchAnim - dt * 3.2);
      }
      if (this.hangarRig) {
        const nightBoost = this.config.timeOfDay === 'night' ? 2.4 : 0.85;
        const viewW = this.container.clientWidth || window.innerWidth;
        const viewH = this.container.clientHeight || window.innerHeight;
        const aspect = this.camera.aspect || 1;
        const isMobileLandscape = viewW > viewH && (viewW < 1100 || viewH < 640);
        const isPortraitMobile = !isMobileLandscape && viewW <= viewH;
        // Portrait phones have narrow horizontal FOV — pull camera back smoothly so full wingspan fills the upper 3D showcase cleanly
        const portraitDistScale = isPortraitMobile
          ? Math.min(1.88, Math.max(1.06, 0.96 / Math.max(0.46, aspect)))
          : 1;

        if (this.hangarShowcaseMode === 'jet_select') {
          // Dedicated Jet Selection Screen: aircraft seated on turntable with landing gear down
          const slideEase = this.hangarSwitchAnim * this.hangarSwitchAnim;
          this.hangarRig.root.position.set(0, 419.65 + slideEase * 1.4, -slideEase * 6.5);
          this.hangarRig.root.rotation.set(0, slideEase * 0.45, 0);
          for (const b of this.hangarRig.burners) {
            b.scale.set(0.55, 0.55, 0.28 + Math.random() * 0.04);
          }
          this.hangarRig.afterburnerLight.intensity = 1.6 * nightBoost;
          const strobeOn = Math.sin(this.time * 6.5) > 0.65;
          for (const st of this.hangarRig.navStrobes) st.visible = strobeOn;

          const r = 27.2 * (isPortraitMobile ? portraitDistScale * 0.88 : isMobileLandscape ? 0.96 : 1);
          const elev = 420 + (isPortraitMobile ? 7.2 : isMobileLandscape ? 5.6 : 5.2) + Math.sin(this.hangarOrbitPitch) * 5.6;
          this.camera.position.set(
            Math.sin(this.hangarOrbitAngle) * r,
            elev,
            Math.cos(this.hangarOrbitAngle) * r
          );
          const camRightX = Math.cos(this.hangarOrbitAngle);
          const camRightZ = -Math.sin(this.hangarOrbitAngle);
          // Mobile landscape uses a full-stage 3D view with a bottom carousel strip -> keep turntable centered horizontally
          const lateralShift = 0;
          // Shift lookAt slightly downward in mobile landscape & portrait so the aircraft sits cleanly above the bottom dock
          const lookY = isPortraitMobile
            ? 419.8 - (portraitDistScale - 1) * 6.4
            : isMobileLandscape
              ? 419.15
              : 419.9;
          this.camera.lookAt(camRightX * lateralShift, lookY, camRightZ * lateralShift);
        } else {
          // Main Command Hub or Twin-Jet Multiplayer Showcase
          this.hangarRig.root.position.y = 420 + Math.sin(this.time * 1.4) * 0.55;
          this.hangarRig.root.rotation.z = Math.sin(this.time * 0.85) * 0.065;
          this.hangarRig.root.rotation.x = Math.cos(this.time * 0.7) * 0.02;
          for (const b of this.hangarRig.burners) {
            b.scale.set(0.62, 0.62, 0.36 + Math.random() * 0.06);
          }
          this.hangarRig.afterburnerLight.intensity = 1.9 * nightBoost;
          if (this.hangarPeerRig) {
            this.hangarPeerRig.root.position.y = 420.8 + Math.sin(this.time * 1.4 + 1.1) * 0.55;
            this.hangarPeerRig.root.rotation.z = Math.sin(this.time * 0.85 + 0.9) * 0.065;
            this.hangarPeerRig.root.rotation.x = Math.cos(this.time * 0.7 + 0.8) * 0.02;
            for (const b of this.hangarPeerRig.burners) {
              b.scale.set(0.62, 0.62, 0.36 + Math.random() * 0.06);
            }
            this.hangarPeerRig.afterburnerLight.intensity = 1.9 * nightBoost;
          }
          const isMultiplayerView = this.hangarShowcaseMode === 'multiplayer' || Boolean(this.hangarPeerRig);
          const baseR = this.hangarPeerRig ? 33.5 : isMultiplayerView ? 24.0 : 19.6;
          const r = baseR * (isPortraitMobile ? portraitDistScale * 0.9 : isMobileLandscape ? 1.0 : 1);
          const elev = 420 + (isPortraitMobile ? 7.6 : isMultiplayerView ? 6.8 : 6.4) + Math.sin(this.hangarOrbitPitch) * 5.6;
          const targetX = 0;
          const camX = targetX + Math.sin(this.hangarOrbitAngle) * r;
          const camZ = Math.cos(this.hangarOrbitAngle) * r;
          this.camera.position.set(camX, elev, camZ);
          // Center the fighter jet prominently in the landscape gaming Home Screen ('hub');
          // only shift laterally in Multiplayer lobby where the left panel occupies the left edge.
          const camRightX = Math.cos(this.hangarOrbitAngle);
          const camRightZ = -Math.sin(this.hangarOrbitAngle);
          const lateralShift = !isMultiplayerView
            ? 0
            : isPortraitMobile
              ? 0
              : isMobileLandscape
                ? this.hangarPeerRig
                  ? -7.6
                  : -5.2
                : this.hangarPeerRig
                  ? -8.5
                  : -4.4;
          const lookY = isPortraitMobile ? 420.1 - (portraitDistScale - 1) * 7.6 : isMultiplayerView ? 420.2 : 419.6;
          this.camera.lookAt(
            targetX + camRightX * lateralShift,
            lookY,
            camRightZ * lateralShift
          );
        }
      }
      if (this.config.gameMode === 'naval') this.updateShips(dt);
      for (const r of this.baseRotatingRadars) r.rotation.y += dt * 0.9;
      this.updateEnvironment(dt);
      this.effects.update(dt, this.time);
    } else if (this.phase === 'playing') {
      this.missionTime += dt;
      this.updatePlayer(dt);
      this.updateRemotePeer(dt);
      this.updateAllies(dt);
      this.updateShips(dt);
      this.updateEnemies(dt);
      this.updateSamSites(dt);
      this.updateProjectiles(dt);
      this.updateEnvironment(dt);
      this.effects.update(dt, this.time);
      this.updateHUD(dt);
    } else if (this.phase === 'cinematic') {
      this.updateCinematic(dt);
      this.updateShips(dt * 0.35);
      for (const r of this.baseRotatingRadars) r.rotation.y += dt * 0.6;
      this.updateEnvironment(dt);
      this.effects.update(dt, this.time);
    } else {
      // paused / victory / gameover: keep calm atmospheric motion (and keep peer synced in multiplayer)
      if (this.mp.active && this.phase === 'paused') {
        this.updateRemotePeer(dt);
      }
      this.updateEnvironment(dt * 0.25);
      this.effects.update(dt * 0.25, this.time);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(this.tick, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(this.tick, 85);
      }
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  // =========================================================================
  // WINDOW / CANVAS EVENT LISTENERS & CLEANUP
  // =========================================================================
  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
    ) {
      return;
    }
    const k = e.code;
    if (this.keys[k]) return;
    this.keys[k] = true;
    this.sfx.init();

    if (this.phase === 'title') {
      if (!this.suppressTitleHotkeys && (k === 'Enter' || k === 'Space')) {
        e.preventDefault();
        this.startMission();
      }
      return;
    }

    if (k === 'Space') {
      e.preventDefault();
      this.gunHeld = true;
    }
    if (k === 'KeyE' || k === 'KeyF') this.startMissileLock();
    if (k === 'KeyB' || k === 'KeyG') this.startBarrageLock();
    if (k === 'ShiftLeft' || k === 'ShiftRight') this.boostHeld = true;
    if (k === 'KeyQ' && this.phase === 'playing') this.deployFlares();
    if (k === 'KeyR' && this.phase === 'playing') this.triggerBarrelRoll();
    if (k === 'KeyC' && this.phase === 'playing') this.toggleCamera();
    if (k === 'KeyT' && this.phase === 'playing') this.cycleTarget();
    if (k === 'KeyW' && e.altKey && this.phase === 'playing') this.cycleWeather();
    if (k === 'KeyV' && this.phase === 'playing') this.cycleWeather();
    if (k === 'Escape' || k === 'KeyP') {
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const k = e.code;
    this.keys[k] = false;
    if (k === 'Space') this.gunHeld = false;
    if (k === 'KeyE' || k === 'KeyF') this.releaseMissileFire();
    if (k === 'KeyB' || k === 'KeyG') this.releaseBarrageFire();
    if (k === 'ShiftLeft' || k === 'ShiftRight') this.boostHeld = false;
  };

  private onWindowBlur = (): void => {
    this.keys = {};
    this.gunHeld = false;
    this.missileHeld = false;
    this.barrageHeld = false;
    this.boostHeld = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'title') return;
    this.hangarDragging = true;
    this.hangarLastX = e.clientX;
    this.hangarLastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.hangarDragging || this.phase !== 'title') return;
    const dx = e.clientX - this.hangarLastX;
    const dy = e.clientY - this.hangarLastY;
    this.hangarLastX = e.clientX;
    this.hangarLastY = e.clientY;
    this.hangarOrbitAngle -= dx * 0.0075;
    this.hangarOrbitPitch = clamp(this.hangarOrbitPitch + dy * 0.004, -0.35, 0.55);
  };

  private onPointerUp = (): void => {
    this.hangarDragging = false;
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onViewportChange = (): void => {
    this.handleResize();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onViewportChange);
    window.addEventListener('orientationchange', this.onViewportChange);
    document.addEventListener('fullscreenchange', this.onViewportChange);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  public resize(): void {
    this.handleResize();
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (!this.disposed) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onViewportChange);
    window.removeEventListener('orientationchange', this.onViewportChange);
    document.removeEventListener('fullscreenchange', this.onViewportChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.sfx.dispose();
    this.effects.dispose();
    if (this.oceanRig) this.oceanRig.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
